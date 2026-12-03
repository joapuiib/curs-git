// Shell mínima tipus bash sobre MemFS.

import { parse, globToRegExp } from './parse.js';
import { normalize, dirname, basename } from '../memfs.js';
import { gitMain } from '../git/main.js';
import { gh } from './gh.js';
import { ansi } from '../util/ansi.js';
import { tgz } from '../util/tar.js';

export const USER = 'alumne';
export const HOST = 'fp';
export const HOME = `/home/${USER}`;

const HELP = `Ordres disponibles en el simulador:

  ${ansi.bold('Fitxers i directoris')}
    pwd, cd, ls [-a] [-l], tree, mkdir [-p], touch, rm [-r] [-f], rmdir, mv, cp [-r]
  ${ansi.bold('Contingut')}
    cat, less, more, echo [-n] [-e], head [-n N], tail [-n N], sed [-i] 's/a/b/' | '/re/d'
    nano, code, edit  ${ansi.dim('(obrin un editor senzill)')}
    vi, vim  ${ansi.dim("(obrin un editor a l'estil de Vim: i per escriure, Esc i :wq per desar i eixir)")}
  ${ansi.bold('Altres')}
    download ruta  ${ansi.dim('(descarrega un fitxer, o un directori comprimit en .tgz)')}
    bash script.sh, source script.sh  ${ansi.dim('(executen un script: ordres, if [ ... ]; then ... fi)')}
    clear, history, whoami, hostname, date [+%Y%m%d], export VAR=valor, help
  ${ansi.bold('Dreceres de teclat')}
    Tab completa, ↑/↓ recorren l'historial, Ctrl+R busca en l'historial,
    Ctrl+L neteja la pantalla (l'eixida anterior continua amunt; clear l'esborra),
    Ctrl+U esborra la línia, Alt+Retrocés esborra una paraula
  ${ansi.bold('Git')}
    git help  ${ansi.dim("(mostra les ordres de Git que admet el simulador)")}
  ${ansi.bold('GitHub (simulat)')}
    gh repo create <nom>, gh repo list, gh repo view <nom>, gh repo delete <nom> --yes
    ${ansi.dim('URL: https://github.com/alumne/<nom>.git o git@github.com:alumne/<nom>.git')}

Es poden encadenar ordres amb ${ansi.bold('&&')}, ${ansi.bold('||')} i ${ansi.bold(';')}, i redirigir l'eixida amb ${ansi.bold('>')} i ${ansi.bold('>>')}.
`;

export class Shell {
  constructor({ fs, io, history = [] }) {
    this.fs = fs;
    this.io = io; // { write(text), editor(path, content) => Promise<string|null>, clear() }
    this.cwd = HOME;
    this.env = { HOME, USER, PWD: HOME, SHELL: '/bin/bash', '?': '0' };
    this.history = history;
    if (!fs.exists(HOME)) fs.mkdirSync(HOME, true);
  }

  resolve(path) {
    if (!path) return this.cwd;
    if (path === '~' || path.startsWith('~/')) path = HOME + path.slice(1);
    return normalize(path.startsWith('/') ? path : `${this.cwd}/${path}`);
  }

  displayPath(path) {
    if (path === HOME) return '~';
    if (path.startsWith(HOME + '/')) return '~' + path.slice(HOME.length);
    return path;
  }

  // Busca el directori arrel del repositori que conté `path`.
  findRepo(path = this.cwd) {
    let dir = path;
    for (;;) {
      if (this.fs.isDir(`${dir}/.git`)) return dir;
      if (dir === '/') return null;
      dir = dirname(dir);
    }
  }

  currentBranchLabel() {
    const repo = this.findRepo();
    if (!repo) return null;
    try {
      const head = this.fs.readFileSync(`${repo}/.git/HEAD`, 'utf8').trim();
      let label = head.startsWith('ref: refs/heads/') ? head.slice(16) : head.slice(0, 7) + '...';
      if (this.fs.exists(`${repo}/.git/rebase-merge`)) {
        const name = this.fs.readFileSync(`${repo}/.git/rebase-merge/head-name`, 'utf8').trim().replace('refs/heads/', '');
        label = `${name}|REBASE`;
      } else if (this.fs.exists(`${repo}/.git/MERGE_HEAD`)) {
        label += '|MERGING';
      }
      return label;
    } catch {
      return null;
    }
  }

  prompt() {
    const branch = this.currentBranchLabel();
    return (
      ansi.green(`${USER}@${HOST}`) + ':' + ansi.blue(this.displayPath(this.cwd)) +
      (branch ? ' ' + ansi.yellow(`(${branch})`) : '') + ' $ '
    );
  }

  async run(line) {
    const trimmed = line.trim();
    if (!trimmed) return 0;
    this.history.push(trimmed);
    return this.execLine(trimmed);
  }

  // Executa una línia sense afegir-la a l'historial (també les dels scripts).
  async execLine(line) {
    let commands;
    try {
      const expanded = await this.substitute(line);
      commands = parse(expanded, this.env);
    } catch (e) {
      this.io.write(`bash: ${e.message}\n`);
      return this.setStatus(2);
    }
    let status = 0;
    for (const cmd of commands) {
      if (cmd.op === '&&' && status !== 0) continue;
      if (cmd.op === '||' && status === 0) continue;
      status = await this.runCommand(cmd);
    }
    return this.setStatus(status);
  }

  // Substitució d'ordres $(...) (sense niar), fora de les cometes simples.
  async substitute(line) {
    if (!line.includes('$(')) return line;
    let out = '';
    let i = 0;
    let single = false;
    while (i < line.length) {
      const c = line[i];
      if (c === "'") single = !single;
      if (!single && c === '$' && line[i + 1] === '(') {
        const end = line.indexOf(')', i + 2);
        if (end < 0) throw new Error("unexpected EOF while looking for matching `)'");
        out += (await this.capture(line.slice(i + 2, end))).replace(/\n+$/, '');
        i = end + 1;
        continue;
      }
      out += c;
      i++;
    }
    return out;
  }

  // Executa una línia i torna el que escriu, sense mostrar-ho.
  async capture(line) {
    const real = this.io;
    let text = '';
    this.io = { ...real, tty: false, write: (t) => { text += t; } };
    try {
      await this.execLine(line);
    } finally {
      this.io = real;
    }
    return stripAnsi(text);
  }

  // Executa un script línia a línia. Admet comentaris, if/elif/else/fi i exit.
  async runScript(text, args = []) {
    const lines = text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    const savedArgs = { ...this.env };
    args.forEach((a, i) => { this.env[String(i + 1)] = a; });
    this.env['#'] = String(args.length);
    let status = 0;
    // Pila de blocs if: { active: s'executa aquesta branca, done: ja s'ha executat alguna, parent }
    const stack = [];
    const running = () => stack.every((b) => b.active);
    const cond = async (expr) => (await this.execLine(expr)) === 0;
    try {
      for (let raw of lines) {
        // "if cond; then" o "if cond" + "then" en la línia següent
        let m;
        if ((m = raw.match(/^if\s+(.*?)(?:;\s*then)?$/))) {
          const parentRunning = running();
          const ok = parentRunning && (await cond(m[1]));
          stack.push({ active: ok, done: ok, parent: parentRunning });
          continue;
        }
        if ((m = raw.match(/^elif\s+(.*?)(?:;\s*then)?$/))) {
          const b = stack[stack.length - 1];
          if (!b) throw new Error("syntax error near unexpected token `elif'");
          b.active = false;
          if (b.parent && !b.done && (await cond(m[1]))) { b.active = true; b.done = true; }
          continue;
        }
        if (raw === 'then') continue;
        if (raw === 'else') {
          const b = stack[stack.length - 1];
          if (!b) throw new Error("syntax error near unexpected token `else'");
          b.active = b.parent && !b.done;
          continue;
        }
        if (raw === 'fi') {
          if (!stack.pop()) throw new Error("syntax error near unexpected token `fi'");
          continue;
        }
        if (!running()) continue;
        if ((m = raw.match(/^exit(?:\s+(\d+))?$/))) return Number(m[1] || status);
        if (/^set\s+[-+]/.test(raw)) continue;
        status = await this.execLine(raw);
      }
      if (stack.length) throw new Error("syntax error: unexpected end of file");
      return status;
    } finally {
      for (const k of Object.keys(this.env)) if (/^(\d+|#)$/.test(k) && !(k in savedArgs)) delete this.env[k];
    }
  }

  setStatus(s) {
    this.env['?'] = String(s);
    return s;
  }

  expandWords(words) {
    const out = [];
    for (const w of words) {
      if (!w.glob) { out.push(w.text); continue; }
      const matches = this.glob(w.text);
      if (matches.length) out.push(...matches);
      else out.push(w.text);
    }
    return out;
  }

  glob(pattern) {
    const abs = pattern.startsWith('/');
    const parts = pattern.split('/').filter(Boolean);
    let results = [abs ? '/' : ''];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const next = [];
      for (const base of results) {
        const dirAbs = this.resolve(base || '.');
        if (!/[*?]/.test(part)) {
          const candidate = base ? (base.endsWith('/') ? base + part : `${base}/${part}`) : part;
          if (this.fs.exists(this.resolve(candidate))) next.push(candidate);
          continue;
        }
        if (!this.fs.isDir(dirAbs)) continue;
        const re = globToRegExp(part);
        for (const name of this.fs.readdirSync(dirAbs)) {
          if (name.startsWith('.') && !part.startsWith('.')) continue;
          if (re.test(name)) next.push(base ? (base.endsWith('/') ? base + name : `${base}/${name}`) : name);
        }
      }
      results = next;
    }
    return results.sort();
  }

  async runCommand(cmd) {
    const argv = this.expandWords(cmd.words);
    // Assignacions VAR=valor soles
    if (argv.length === 1 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[0]) && !cmd.redirects.length) {
      const [k, ...v] = argv[0].split('=');
      this.env[k] = v.join('=');
      return 0;
    }

    // Redireccions: acumulem l'eixida i l'escrivim al final.
    const outRedirect = cmd.redirects.filter((r) => !r.op.startsWith('2')).pop();
    const errRedirect = cmd.redirects.filter((r) => r.op.startsWith('2')).pop();
    let captured = '';
    let capturedErr = '';
    const realIo = this.io;
    const io = {
      ...realIo,
      // Una eixida redirigida no és una terminal: no es pagina.
      tty: !outRedirect && realIo.tty !== false,
      write: outRedirect ? (t) => { captured += t; } : realIo.write,
      error: errRedirect ? (t) => { capturedErr += t; } : realIo.write,
    };

    let status;
    try {
      status = await this.exec(argv, io);
    } catch (e) {
      io.error(`${argv[0]}: ${e.message}\n`);
      status = 1;
    }

    const flush = (redirect, text) => {
      if (!redirect) return;
      const path = this.resolve(redirect.target);
      if (path === '/dev/null') return;
      try {
        if (this.fs.isDir(path)) throw new Error('Is a directory');
        const prev = redirect.op.endsWith('>>') && this.fs.isFile(path) ? this.fs.readFileSync(path, 'utf8') : '';
        this.fs.writeFileSync(path, prev + stripAnsi(text));
      } catch (e) {
        realIo.write(`bash: ${redirect.target}: ${e.code === 'ENOENT' ? 'No such file or directory' : e.message}\n`);
        status = 1;
      }
    };
    flush(outRedirect, captured);
    flush(errRedirect, capturedErr);
    return status;
  }

  async exec(argv, io) {
    const [name, ...args] = argv;
    const builtin = BUILTINS[name];
    if (builtin) return builtin.call(this, args, io);
    if (name === 'git') return gitMain(this, args, io);
    if (name === 'gh') return gh(this, args, io);
    io.error(`bash: ${name}: command not found\n`);
    return 127;
  }

  // ---- Ajudes per a les ordres ----

  // Escriu `text` amb el paginador si l'eixida és una terminal (com fa Git amb LESS=FRX).
  async page(text, io, opts = {}) {
    if (io.pager && io.tty !== false) await io.pager(text, opts);
    else io.write(text);
    return 0;
  }

  pathError(io, cmd, path, err) {
    const msg = {
      ENOENT: 'No such file or directory',
      EEXIST: 'File exists',
      ENOTDIR: 'Not a directory',
      EISDIR: 'Is a directory',
      ENOTEMPTY: 'Directory not empty',
    }[err.code] || err.message;
    io.error(`${cmd}: ${path}: ${msg}\n`);
    return 1;
  }

  async edit(path, io, mode = 'simple') {
    const abs = this.resolve(path);
    if (this.fs.isDir(abs)) { io.error(`${path} és un directori\n`); return 1; }
    if (!this.fs.isDir(dirname(abs))) { io.error(`${path}: No such file or directory\n`); return 1; }
    const content = this.fs.isFile(abs) ? this.fs.readFileSync(abs, 'utf8') : '';
    const result = await io.editor(this.displayPath(abs), content, { mode });
    if (result !== null && result !== undefined) this.fs.writeFileSync(abs, result);
    return 0;
  }
}

function splitFlags(args, known) {
  const flags = new Set();
  const rest = [];
  let options = true;
  for (const a of args) {
    if (options && a === '--') { options = false; continue; }
    if (options && /^-[A-Za-z]+$/.test(a)) {
      for (const f of a.slice(1)) {
        if (!known.includes(f)) throw new Error(`invalid option -- '${f}'`);
        flags.add(f);
      }
    } else rest.push(a);
  }
  return { flags, rest };
}

async function pagerCmd(name, args, io) {
  const files = args.filter((a) => !a.startsWith('-'));
  if (!files.length) {
    io.error(name === 'less' ? 'Missing filename ("less --help" for help)\n' : 'more: bad usage\n');
    return 1;
  }
  let text = '';
  for (const f of files) {
    const abs = this.resolve(f);
    if (this.fs.isDir(abs)) { io.error(`${f} is a directory\n`); return 1; }
    if (!this.fs.isFile(abs)) { io.error(`${f}: No such file or directory\n`); return 1; }
    if (files.length > 1) text += `::::::::::::::\n${f}\n::::::::::::::\n`;
    text += this.fs.readFileSync(abs, 'utf8');
  }
  return this.page(text, io, name === 'less' ? { always: true, keep: false } : {});
}

// Expressions de test/[: -d -f -e -s -z -n, = != i -eq -ne -lt -le -gt -ge, i ! davant.
function testExpr(args) {
  if (args[0] === '!') return !testExpr.call(this, args.slice(1));
  if (args.length === 0) return false;
  if (args.length === 1) return args[0] !== '';
  if (args.length === 2) {
    const [op, v] = args;
    const p = this.resolve(v);
    switch (op) {
      case '-d': return this.fs.isDir(p);
      case '-f': return this.fs.isFile(p);
      case '-e': return this.fs.exists(p);
      case '-s': return this.fs.isFile(p) && this.fs.readFileSync(p).length > 0;
      case '-z': return v === '';
      case '-n': return v !== '';
      default: throw new Error(`${op}: unary operator expected`);
    }
  }
  const [a, op, b] = args;
  const n = (x) => parseInt(x, 10);
  switch (op) {
    case '=': case '==': return a === b;
    case '!=': return a !== b;
    case '-eq': return n(a) === n(b);
    case '-ne': return n(a) !== n(b);
    case '-lt': return n(a) < n(b);
    case '-le': return n(a) <= n(b);
    case '-gt': return n(a) > n(b);
    case '-ge': return n(a) >= n(b);
    default: throw new Error(`${op}: binary operator expected`);
  }
}

// sed mínim: ordres /re/d, s/re/text/[gi], d i p, separades per ; o salts de línia.
function sedRegex(src, flags = '') {
  // Expressions bàsiques de sed: \( \) \{ \} \+ \? \| són els metacaràcters.
  const js = src.replace(/\\([(){}+?|])|([(){}+?|])/g, (_, esc, lit) => (esc ? esc : `\\${lit}`));
  return new RegExp(js, flags);
}

function parseSed(script) {
  const cmds = [];
  let i = 0;
  const readDelim = (delim) => {
    let out = '';
    while (i < script.length && script[i] !== delim) {
      if (script[i] === '\\' && script[i + 1] === delim) { out += delim; i += 2; continue; }
      if (script[i] === '\\') { out += script[i] + (script[i + 1] ?? ''); i += 2; continue; }
      out += script[i++];
    }
    if (script[i] !== delim) throw new Error(`unterminated address regex`);
    i++;
    return out;
  };
  while (i < script.length) {
    while (/[\s;]/.test(script[i] || '')) i++;
    if (i >= script.length) break;
    let addr = null;
    if (script[i] === '/') { i++; addr = sedRegex(readDelim('/')); }
    while (script[i] === ' ') i++;
    const c = script[i++];
    if (c === 'd' || c === 'p') cmds.push({ addr, op: c });
    else if (c === 's') {
      const delim = script[i++];
      const re = readDelim(delim);
      const rep = readDelim(delim);
      let flags = '';
      while (/[gIi0-9]/.test(script[i] || '')) flags += script[i++];
      cmds.push({ addr, op: 's', re: sedRegex(re, (flags.includes('g') ? 'g' : '') + (/[Ii]/.test(flags) ? 'i' : '')), rep: rep.replace(/\\(\d)/g, '$$$1').replace(/&/g, '$$&') });
    } else throw new Error(`unknown command: \`${c}'`);
  }
  return cmds;
}

function runSed(cmds, text) {
  const trailing = text.endsWith('\n');
  const lines = (trailing ? text.slice(0, -1) : text).split('\n');
  const out = [];
  for (let line of lines) {
    let deleted = false;
    for (const c of cmds) {
      if (c.addr) { c.addr.lastIndex = 0; if (!c.addr.test(line)) continue; }
      if (c.op === 'd') { deleted = true; break; }
      if (c.op === 'p') out.push(line);
      if (c.op === 's') line = line.replace(c.re, c.rep);
    }
    if (!deleted) out.push(line);
  }
  return out.length ? out.join('\n') + (trailing ? '\n' : '') : '';
}

export function stripAnsi(text) {
  return text.replace(/\x1b\[[0-9;]*m/g, '');
}

const EDITORS = ['nano', 'vim', 'vi', 'nvim', 'code', 'edit', 'gedit', 'notepad'];
const VIM_EDITORS = ['vi', 'vim', 'nvim'];

const BUILTINS = {
  help(_args, io) { return this.page(HELP, io); },

  // less i more: mostren fitxers amb el paginador. less sempre l'obri i, en eixir,
  // la terminal queda com estava; more només pagina si no cap i deixa el text escrit.
  async less(args, io) { return pagerCmd.call(this, 'less', args, io); },
  async more(args, io) { return pagerCmd.call(this, 'more', args, io); },
  clear(_args, io) { io.clear(); return 0; },
  whoami(_args, io) { io.write(USER + '\n'); return 0; },
  hostname(_args, io) { io.write(HOST + '\n'); return 0; },
  date(args, io) {
    const d = new Date();
    const fmt = args.find((a) => a.startsWith('+'));
    if (!fmt) { io.write(d.toString() + '\n'); return 0; }
    const pad = (n, w = 2) => String(n).padStart(w, '0');
    const map = {
      Y: d.getFullYear(), m: pad(d.getMonth() + 1), d: pad(d.getDate()), H: pad(d.getHours()),
      M: pad(d.getMinutes()), S: pad(d.getSeconds()), y: pad(d.getFullYear() % 100), s: Math.floor(d / 1000),
      F: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, T: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`, '%': '%',
    };
    io.write(fmt.slice(1).replace(/%(.)/g, (all, c) => (c in map ? String(map[c]) : all)) + '\n');
    return 0;
  },

  // Executa un script en una subshell: el directori actual i les variables no canvien.
  async bash(args, io) {
    if (!args.length || args[0] === '-c' && !args[1]) {
      io.error('bash: el simulador només pot executar scripts. Exemple: bash script.sh\n');
      return 2;
    }
    if (args[0] === '-c') {
      const cwd = this.cwd;
      const env = { ...this.env };
      try { return await this.execLine(args[1]); } finally { this.cwd = cwd; this.env = env; }
    }
    const path = this.resolve(args[0]);
    if (!this.fs.isFile(path)) { io.error(`bash: ${args[0]}: No such file or directory\n`); return 127; }
    const cwd = this.cwd;
    const env = { ...this.env };
    try {
      return await this.runScript(this.fs.readFileSync(path, 'utf8'), args.slice(1));
    } catch (e) {
      io.error(`${args[0]}: ${e.message}\n`);
      return 2;
    } finally {
      this.cwd = cwd;
      this.env = env;
    }
  },

  // Executa un script en la shell actual (cd i variables es conserven).
  async source(args, io) {
    if (!args.length) { io.error('bash: source: filename argument required\n'); return 2; }
    const path = this.resolve(args[0]);
    if (!this.fs.isFile(path)) { io.error(`bash: ${args[0]}: No such file or directory\n`); return 1; }
    try {
      return await this.runScript(this.fs.readFileSync(path, 'utf8'), args.slice(1));
    } catch (e) {
      io.error(`${args[0]}: ${e.message}\n`);
      return 2;
    }
  },

  test(args) {
    return testExpr.call(this, args) ? 0 : 1;
  },

  '['(args, io) {
    if (args[args.length - 1] !== ']') { io.error("bash: [: missing `]'\n"); return 2; }
    return testExpr.call(this, args.slice(0, -1)) ? 0 : 1;
  },

  sed(args, io) {
    let inPlace = false;
    const scripts = [];
    const files = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-i' || a.startsWith('-i')) inPlace = true;
      else if (a === '-e') scripts.push(args[++i]);
      else if (a === '-E' || a === '-r') { /* les expressions ja són esteses */ }
      else if (!scripts.length && !a.startsWith('-')) scripts.push(a);
      else files.push(a);
    }
    if (!scripts.length) { io.error('Usage: sed [OPTION]... {script-only-if-no-other-script} [input-file]...\n'); return 1; }
    let program;
    try {
      program = parseSed(scripts.join(';'));
    } catch (e) {
      io.error(`sed: -e expression #1, char 1: ${e.message}\n`);
      return 1;
    }
    if (!files.length) { io.error('sed: el simulador necessita un fitxer d\'entrada\n'); return 1; }
    let status = 0;
    for (const f of files) {
      const abs = this.resolve(f);
      let text;
      try { text = this.fs.readFileSync(abs, 'utf8'); } catch (e) { status = this.pathError(io, 'sed', `can't read ${f}`, e); continue; }
      const result = runSed(program, text);
      if (inPlace) this.fs.writeFileSync(abs, result);
      else io.write(result);
    }
    return status;
  },
  true() { return 0; },
  false() { return 1; },

  pwd(_args, io) { io.write(this.cwd + '\n'); return 0; },

  cd(args, io) {
    const target = args[0] === '-' ? this.env.OLDPWD || this.cwd : this.resolve(args[0] || HOME);
    if (!this.fs.exists(target)) { io.error(`bash: cd: ${args[0]}: No such file or directory\n`); return 1; }
    if (!this.fs.isDir(target)) { io.error(`bash: cd: ${args[0]}: Not a directory\n`); return 1; }
    this.env.OLDPWD = this.cwd;
    this.cwd = target;
    this.env.PWD = target;
    return 0;
  },

  export(args) {
    for (const a of args) {
      const [k, ...v] = a.split('=');
      if (v.length) this.env[k] = v.join('=');
    }
    return 0;
  },

  history(_args, io) {
    this.history.forEach((h, i) => io.write(`${String(i + 1).padStart(5)}  ${h}\n`));
    return 0;
  },

  echo(args, io) {
    let newline = true;
    let escapes = false;
    while (args.length && /^-[neE]+$/.test(args[0])) {
      if (args[0].includes('n')) newline = false;
      if (args[0].includes('e')) escapes = true;
      args = args.slice(1);
    }
    let text = args.join(' ');
    if (escapes) text = text.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    io.write(text + (newline ? '\n' : ''));
    return 0;
  },

  ls(args, io) {
    const { flags, rest } = splitFlags(args, ['a', 'l', 'A', '1']);
    const paths = rest.length ? rest : ['.'];
    let status = 0;
    const show = (name) => this.fs.isDir(this.resolve(name)) ? ansi.blue(basename(name) || name) : basename(name);
    const files = paths.filter((p) => this.fs.isFile(this.resolve(p)));
    const dirs = paths.filter((p) => this.fs.isDir(this.resolve(p)));
    for (const p of paths) {
      if (!this.fs.exists(this.resolve(p))) {
        io.error(`ls: cannot access '${p}': No such file or directory\n`);
        status = 2;
      }
    }
    const render = (base, names) => {
      if (flags.has('l')) {
        for (const n of names) {
          const abs = this.resolve(base ? `${base}/${n}` : n);
          const isDir = this.fs.isDir(abs);
          const size = isDir ? 4096 : this.fs.readFileSync(abs).length;
          const label = isDir ? ansi.blue(n) : n;
          io.write(`${isDir ? 'drwxr-xr-x' : '-rw-r--r--'} 1 ${USER} ${USER} ${String(size).padStart(5)} ${label}\n`);
        }
      } else if (names.length) {
        const labels = names.map((n) => (this.fs.isDir(this.resolve(base ? `${base}/${n}` : n)) ? ansi.blue(n) : n));
        io.write(labels.join(flags.has('1') ? '\n' : '  ') + '\n');
      }
    };
    if (files.length) render('', files);
    dirs.forEach((d, idx) => {
      if (paths.length > 1) io.write(`${idx || files.length ? '\n' : ''}${d}:\n`);
      let names = this.fs.readdirSync(this.resolve(d));
      if (flags.has('a')) names = ['.', '..', ...names];
      else if (!flags.has('A')) names = names.filter((n) => !n.startsWith('.'));
      render(d, names);
    });
    void show;
    return status;
  },

  tree(args, io) {
    const root = args[0] || '.';
    const abs = this.resolve(root);
    if (!this.fs.isDir(abs)) { io.error(`${root} [error opening dir]\n`); return 2; }
    let dirs = 0;
    let files = 0;
    io.write(ansi.blue(root) + '\n');
    const walk = (dir, prefix) => {
      const names = this.fs.readdirSync(dir).filter((n) => !n.startsWith('.'));
      names.forEach((n, i) => {
        const last = i === names.length - 1;
        const p = `${dir}/${n}`;
        const isDir = this.fs.isDir(p);
        io.write(`${prefix}${last ? '└── ' : '├── '}${isDir ? ansi.blue(n) : n}\n`);
        if (isDir) { dirs++; walk(p, prefix + (last ? '    ' : '│   ')); } else files++;
      });
    };
    walk(abs, '');
    io.write(`\n${dirs} director${dirs === 1 ? 'y' : 'ies'}, ${files} file${files === 1 ? '' : 's'}\n`);
    return 0;
  },

  cat(args, io) {
    let status = 0;
    for (const p of args) {
      try {
        io.write(this.fs.readFileSync(this.resolve(p), 'utf8'));
      } catch (e) {
        status = this.pathError(io, 'cat', p, e);
      }
    }
    return status;
  },

  // Descarrega un fitxer tal com és, o un directori comprimit en .tgz.
  download(args, io) {
    const paths = args.filter((a) => a !== '--');
    if (!paths.length) {
      io.error('download: cal indicar un fitxer o un directori. Exemple: download bloc2_exercici\n');
      return 1;
    }
    if (!io.download) {
      io.error('download: no es pot descarregar en aquest entorn\n');
      return 1;
    }
    let status = 0;
    for (const p of paths) {
      const abs = this.resolve(p);
      try {
        const name = basename(abs) || 'arrel';
        if (this.fs.isDir(abs)) {
          io.download(`${name}.tgz`, tgz(this.fs, abs, name), 'application/gzip');
          io.write(`S'ha descarregat el directori ${p} com a ${name}.tgz\n`);
        } else {
          io.download(name, this.fs.readFileSync(abs), 'application/octet-stream');
          io.write(`S'ha descarregat el fitxer ${name}\n`);
        }
      } catch (e) {
        status = this.pathError(io, 'download', p, e);
      }
    }
    return status;
  },

  head(args, io) { return headTail.call(this, 'head', args, io); },
  tail(args, io) { return headTail.call(this, 'tail', args, io); },

  touch(args, io) {
    let status = 0;
    for (const p of args) {
      const abs = this.resolve(p);
      try {
        if (this.fs.isFile(abs)) this.fs.writeFileSync(abs, this.fs.readFileSync(abs));
        else if (!this.fs.exists(abs)) this.fs.writeFileSync(abs, '');
      } catch (e) {
        status = this.pathError(io, 'touch', `cannot touch '${p}'`, e);
      }
    }
    return status;
  },

  mkdir(args, io) {
    const { flags, rest } = splitFlags(args, ['p']);
    if (!rest.length) { io.error('mkdir: missing operand\n'); return 1; }
    let status = 0;
    for (const p of rest) {
      try {
        this.fs.mkdirSync(this.resolve(p), flags.has('p'));
      } catch (e) {
        status = this.pathError(io, 'mkdir', `cannot create directory '${p}'`, e);
      }
    }
    return status;
  },

  rmdir(args, io) {
    let status = 0;
    for (const p of args) {
      try { this.fs.rmdirSync(this.resolve(p)); } catch (e) { status = this.pathError(io, 'rmdir', `failed to remove '${p}'`, e); }
    }
    return status;
  },

  rm(args, io) {
    const { flags, rest } = splitFlags(args, ['r', 'f', 'R', 'v', 'i']);
    const recursive = flags.has('r') || flags.has('R');
    if (!rest.length && !flags.has('f')) { io.error('rm: missing operand\n'); return 1; }
    let status = 0;
    for (const p of rest) {
      const abs = this.resolve(p);
      if (!this.fs.exists(abs)) {
        if (!flags.has('f')) { io.error(`rm: cannot remove '${p}': No such file or directory\n`); status = 1; }
        continue;
      }
      if (this.fs.isDir(abs)) {
        if (!recursive) { io.error(`rm: cannot remove '${p}': Is a directory\n`); status = 1; continue; }
        if (abs === '/' || abs === HOME) { io.error(`rm: refusing to remove '${p}'\n`); status = 1; continue; }
        this.fs.rmRecursive(abs);
        if (this.cwd === abs || this.cwd.startsWith(abs + '/')) this.cwd = dirname(abs);
      } else {
        this.fs.unlinkSync(abs);
      }
    }
    return status;
  },

  mv(args, io) {
    if (args.length < 2) { io.error('mv: missing destination file operand\n'); return 1; }
    const dest = this.resolve(args[args.length - 1]);
    const sources = args.slice(0, -1);
    if (sources.length > 1 && !this.fs.isDir(dest)) { io.error(`mv: target '${args[args.length - 1]}' is not a directory\n`); return 1; }
    let status = 0;
    for (const s of sources) {
      const src = this.resolve(s);
      if (!this.fs.exists(src)) { io.error(`mv: cannot stat '${s}': No such file or directory\n`); status = 1; continue; }
      const target = this.fs.isDir(dest) ? `${dest}/${basename(src)}` : dest;
      try { this.fs.rename(src, target); } catch (e) { status = this.pathError(io, 'mv', s, e); }
    }
    return status;
  },

  cp(args, io) {
    const { flags, rest } = splitFlags(args, ['r', 'R', 'v', 'f']);
    if (rest.length < 2) { io.error('cp: missing destination file operand\n'); return 1; }
    const dest = this.resolve(rest[rest.length - 1]);
    const sources = rest.slice(0, -1);
    if (sources.length > 1 && !this.fs.isDir(dest)) { io.error(`cp: target '${rest[rest.length - 1]}' is not a directory\n`); return 1; }
    let status = 0;
    for (const s of sources) {
      const src = this.resolve(s);
      if (!this.fs.exists(src)) { io.error(`cp: cannot stat '${s}': No such file or directory\n`); status = 1; continue; }
      if (this.fs.isDir(src) && !(flags.has('r') || flags.has('R'))) { io.error(`cp: -r not specified; omitting directory '${s}'\n`); status = 1; continue; }
      const target = this.fs.isDir(dest) ? `${dest}/${basename(src)}` : dest;
      try { this.fs.copy(src, target); } catch (e) { status = this.pathError(io, 'cp', s, e); }
    }
    return status;
  },
};

for (const e of EDITORS) {
  BUILTINS[e] = async function (args, io) {
    const files = args.filter((a) => !a.startsWith('-'));
    if (!files.length) { io.error(`${e}: cal indicar el fitxer que vols editar. Exemple: ${e} fitxer.txt\n`); return 1; }
    return this.edit(files[0], io, VIM_EDITORS.includes(e) ? 'vim' : 'simple');
  };
}

function headTail(cmd, args, io) {
  let n = 10;
  const files = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-n') n = parseInt(args[++i], 10);
    else if (/^-\d+$/.test(args[i])) n = parseInt(args[i].slice(1), 10);
    else files.push(args[i]);
  }
  let status = 0;
  for (const p of files) {
    try {
      const lines = this.fs.readFileSync(this.resolve(p), 'utf8').split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      const sel = cmd === 'head' ? lines.slice(0, n) : lines.slice(-n);
      if (sel.length) io.write(sel.join('\n') + '\n');
    } catch (e) {
      status = this.pathError(io, cmd, p, e);
    }
  }
  return status;
}

BUILTINS.sh = BUILTINS.bash;
BUILTINS['.'] = BUILTINS.source;

export const COMMAND_NAMES = [...Object.keys(BUILTINS), 'git', 'gh'];
