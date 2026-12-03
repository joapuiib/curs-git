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
    cat, echo [-n] [-e], head [-n N], tail [-n N]
    nano, code, edit  ${ansi.dim('(obrin un editor senzill)')}
    vi, vim  ${ansi.dim("(obrin un editor a l'estil de Vim: i per escriure, Esc i :wq per desar i eixir)")}
  ${ansi.bold('Altres')}
    download ruta  ${ansi.dim('(descarrega un fitxer, o un directori comprimit en .tgz)')}
    clear, history, whoami, hostname, date, export VAR=valor, help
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
    let commands;
    try {
      commands = parse(trimmed, this.env);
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

export function stripAnsi(text) {
  return text.replace(/\x1b\[[0-9;]*m/g, '');
}

const EDITORS = ['nano', 'vim', 'vi', 'nvim', 'code', 'edit', 'gedit', 'notepad'];
const VIM_EDITORS = ['vi', 'vim', 'nvim'];

const BUILTINS = {
  help(_args, io) { io.write(HELP); return 0; },
  clear(_args, io) { io.clear(); return 0; },
  whoami(_args, io) { io.write(USER + '\n'); return 0; },
  hostname(_args, io) { io.write(HOST + '\n'); return 0; },
  date(_args, io) { io.write(new Date().toString() + '\n'); return 0; },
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

export const COMMAND_NAMES = [...Object.keys(BUILTINS), 'git', 'gh'];
