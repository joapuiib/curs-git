// Punt d'entrada de l'ordre `git` del simulador.

import { cherryPick } from './commands/cherrypick.js';
import { Repo, GitError } from './repo.js';
import { ConfigFile, formatKey } from './config.js';
import { OptionList } from './args.js';
import { ansi } from '../util/ansi.js';
import * as basic from './commands/basic.js';
import * as branch from './commands/branch.js';
import * as history from './commands/history.js';
import * as remote from './remote.js';

const COMMANDS = {
  init: { fn: basic.init, repo: false },
  config: { fn: basic.config, repo: 'optional' },
  status: { fn: basic.status },
  add: { fn: basic.add },
  rm: { fn: basic.rm },
  mv: { fn: basic.mv },
  commit: { fn: basic.commit },
  restore: { fn: basic.restore },
  reset: { fn: basic.reset },
  diff: { fn: history.diff },
  log: { fn: history.log },
  show: { fn: history.show },
  branch: { fn: branch.branch },
  switch: { fn: branch.switchCmd },
  checkout: { fn: branch.checkout },
  merge: { fn: branch.merge },
  rebase: { fn: branch.rebase },
  tag: { fn: branch.tag },
  'cherry-pick': { fn: cherryPick },
  remote: { fn: remote.remote },
  fetch: { fn: remote.fetch },
  push: { fn: remote.push },
  pull: { fn: remote.pull },
  clone: { fn: remote.clone, repo: false },
  'ls-remote': { fn: remote.lsRemote, repo: 'optional' },
  help: { fn: help, repo: false },
  version: { fn: version, repo: false },
};

const SUMMARY = [
  ['Començar', [['init', 'Crea un repositori buit'], ['config', 'Consulta o modifica la configuració']]],
  ['Treballar amb canvis', [
    ['add', "Afig canvis a l'àrea de preparació"],
    ['mv', 'Mou o reanomena un fitxer'],
    ['restore', 'Restaura fitxers del directori de treball o de l\'índex'],
    ['rm', 'Elimina fitxers del directori de treball i de l\'índex'],
  ]],
  ['Consultar la història i l\'estat', [
    ['diff', 'Mostra les diferències'],
    ['log', 'Mostra la història de commits'],
    ['show', 'Mostra un commit'],
    ['status', "Mostra l'estat del directori de treball"],
  ]],
  ['Fer créixer i modificar la història', [
    ['branch', 'Llista, crea o elimina branques'],
    ['commit', 'Registra els canvis en el repositori'],
    ['merge', 'Fusiona dues o més històries'],
    ['rebase', 'Torna a aplicar commits sobre una altra base'],
    ['reset', 'Mou HEAD a un altre estat'],
    ['switch', 'Canvia de branca'],
    ['checkout', 'Canvia de branca o restaura fitxers'],
    ['tag', 'Crea, llista o elimina etiquetes'],
    ['cherry-pick', "Aplica els canvis d'uns commits existents"],
  ]],
  ['Col·laborar', [
    ['clone', 'Clona un repositori en un directori nou'],
    ['remote', 'Gestiona els repositoris remots'],
    ['fetch', "Descarrega objectes i referències d'un remot"],
    ['pull', "Descarrega i incorpora els canvis d'un remot"],
    ['push', 'Publica les referències locals en un remot'],
    ['ls-remote', "Llista les referències d'un remot"],
  ]],
];

function help(ctx) {
  let out = `usage: git [--version] [--help] [-C <path>] <command> [<args>]\n\n`;
  out += `Ordres que admet el simulador:\n`;
  for (const [title, cmds] of SUMMARY) {
    out += `\n${ansi.bold(title)}\n`;
    for (const [name, desc] of cmds) out += `   ${name.padEnd(13)}${desc}\n`;
  }
  out += `\nTambé es poden definir àlies amb ${ansi.bold('git config --global alias.<nom> "<ordre>"')}.\n`;
  ctx.out(out);
  return 0;
}

function version(ctx) {
  ctx.out('git version 2.47.0 (simulador)\n');
  return 0;
}

export async function gitMain(shell, args, io, depth = 0) {
  const globalConfig = new ConfigFile(shell.fs, `${shell.env.HOME}/.gitconfig`);
  let cwd = shell.cwd;
  let paginate = null;
  args = [...args];

  // Opcions globals
  while (args.length && args[0].startsWith('-')) {
    const a = args.shift();
    if (a === '--version' || a === '-v') return version({ out: io.write });
    if (a === '--help' || a === '-h') return help({ out: io.write });
    if (a === '-C') cwd = shell.resolve(args.shift() || '.');
    else if (a === '--no-pager' || a === '-P') paginate = false;
    else if (a === '--paginate' || a === '-p') paginate = true;
    else {
      io.error(`unknown option: ${a}\nusage: git [--version] [--help] [-C <path>] <command> [<args>]\n`);
      return 129;
    }
  }
  if (!args.length) return help({ out: io.write });

  const [name, ...rest] = args;

  // Àlies
  if (!COMMANDS[name]) {
    const repoDir = shell.findRepo(cwd);
    const local = repoDir ? new ConfigFile(shell.fs, `${repoDir}/.git/config`).get(`alias.${name}`) : undefined;
    const alias = local ?? globalConfig.get(`alias.${name}`);
    if (alias !== undefined) {
      if (depth > 10) { io.error(`fatal: alias loop detected: expansion of '${name}' does not terminate\n`); return 128; }
      if (alias.startsWith('!')) {
        // Àlies de shell: s'executa amb la shell del simulador.
        const cmdline = alias.slice(1).trim() + (rest.length ? ' ' + rest.map(quoteArg).join(' ') : '');
        const prevCwd = shell.cwd;
        shell.cwd = repoDir || cwd;
        try {
          return await shell.run(cmdline);
        } finally {
          shell.cwd = shell.fs.isDir(prevCwd) ? prevCwd : shell.cwd;
          shell.history.pop();
        }
      }
      return gitMain(shell, [...splitAlias(alias), ...rest], io, depth + 1);
    }
    io.error(`git: '${name}' is not a git command. See 'git --help'.\n`);
    const similar = name.length < 3 ? [] : Object.keys(COMMANDS).filter((c) => levenshtein(c, name) <= 2);
    if (similar.length) io.error(`\nThe most similar command${similar.length > 1 ? 's are' : ' is'}\n${similar.map((s) => `\t${s}\n`).join('')}`);
    return 1;
  }

  const def = COMMANDS[name];
  let repo = null;
  if (def.repo !== false) {
    const repoDir = shell.findRepo(cwd);
    if (repoDir) repo = new Repo(shell.fs, repoDir, shell.env.HOME);
    else if (def.repo !== 'optional') {
      io.error('fatal: not a git repository (or any of the parent directories): .git\n');
      return 128;
    }
  }

  const ctx = {
    shell,
    repo,
    cwd,
    io,
    globalConfig,
    out: io.write,
    err: io.error,
    // L'editor de Git segueix l'ordre de Git real: GIT_EDITOR, core.editor, VISUAL, EDITOR.
    // Si no se n'ha configurat cap, s'obri vi, com en Git real.
    editor: (path, content) => {
      const configured = shell.env.GIT_EDITOR || (repo ? repo.config('core.editor') : globalConfig.get('core.editor'))
        || shell.env.VISUAL || shell.env.EDITOR || 'vi';
      const program = String(configured).trim().split(/\s+/)[0].split('/').pop();
      return io.editor(path, content, { mode: ['vi', 'vim', 'nvim'].includes(program) ? 'vim' : 'simple' });
    },
    // Ruta relativa al repositori a partir d'una ruta escrita per l'usuari.
    repoPath(p) {
      const abs = shell.resolve(p.startsWith('/') || p.startsWith('~') ? p : `${cwd}/${p}`);
      if (abs === repo.dir) return '';
      if (!abs.startsWith(repo.dir + '/')) throw new GitError(`fatal: ${p}: '${p}' is outside repository at '${repo.dir}'`);
      return abs.slice(repo.dir.length + 1);
    },
    // Ruta per mostrar a l'usuari, relativa al directori actual.
    displayPath(p) {
      const prefix = cwd === repo.dir ? '' : cwd.slice(repo.dir.length + 1) + '/';
      if (!prefix) return p;
      if (p.startsWith(prefix)) return p.slice(prefix.length);
      const ups = prefix.split('/').filter(Boolean).length;
      return '../'.repeat(ups) + p;
    },
  };

  // Paginació: com Git, l'eixida de log, show, diff... passa per less si no cap.
  let paged = null;
  if (usePager(shell, io, name, paginate, repo, globalConfig)) {
    paged = '';
    ctx.out = (t) => { paged += t; };
    ctx.io = { ...io, write: ctx.out };
  }
  try {
    return (await def.fn(ctx, rest)) ?? 0;
  } catch (e) {
    if (e instanceof GitError) {
      io.error(e.message + '\n');
      return e.exitCode;
    }
    console.error(e);
    io.error(`fatal: ${e.message}\n`);
    return 128;
  } finally {
    if (paged) await io.pager(paged);
  }
}

const PAGED = ['log', 'show', 'diff', 'help', 'branch', 'tag'];

// Git pagina si l'eixida és una terminal, no s'ha desactivat (--no-pager, pager.<ordre>,
// core.pager, GIT_PAGER o PAGER iguals a cat) i l'ordre ho fa per defecte o s'ha demanat amb -p.
function usePager(shell, io, name, paginate, repo, globalConfig) {
  if (paginate === false || !io.pager || io.tty === false) return false;
  const config = (k) => (repo ? repo.config(k) : globalConfig.get(k));
  const per = config(`pager.${name}`);
  if (per !== undefined && /^(false|no|off|0)$/i.test(String(per))) return false;
  const program = shell.env.GIT_PAGER ?? config('core.pager') ?? shell.env.PAGER ?? 'less';
  if (!String(program).trim() || String(program).trim() === 'cat') return false;
  if (paginate || (per !== undefined && /^(true|yes|on|1)$/i.test(String(per)))) return true;
  return PAGED.includes(name);
}

function quoteArg(a) {
  return /^[A-Za-z0-9_./=:@%+-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`;
}

// Separa el valor d'un àlies en arguments respectant les cometes.
export function splitAlias(text) {
  const out = [];
  let cur = '';
  let quote = null;
  let has = false;
  for (const c of text) {
    if (quote) {
      if (c === quote) quote = null;
      else cur += c;
    } else if (c === '"' || c === "'") { quote = c; has = true; }
    else if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ''; has = false; }
    else cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}

function levenshtein(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

export { formatKey };

// Opcions llargues d'una ordre de Git, per a l'autocompletat. Les ordres criden parseOpts
// abans de fer res més, de manera que es poden demanar sense context ni efectes.
const optionCache = new Map();
export async function gitCommandOptions(name) {
  if (optionCache.has(name)) return optionCache.get(name);
  let options = [];
  try {
    await COMMANDS[name]?.fn({}, ['--git-completion-helper']);
  } catch (e) {
    if (e instanceof OptionList) options = e.options;
  }
  optionCache.set(name, options);
  return options;
}
export const GIT_COMMANDS = Object.keys(COMMANDS);
