// Ordres bàsiques: init, config, status, add, rm, mv, commit, restore i reset.

import * as git from 'isomorphic-git';
import { gitDate } from './history.js';
import { Repo, GitError, subjectOf } from '../repo.js';
import { ConfigFile, formatKey } from '../config.js';
import { parseOpts } from '../args.js';
import { treeDiffStat } from '../diff.js';
import { ansi } from '../../util/ansi.js';
import { trackingInfo, trackingStatus } from '../remote.js';

// ---------------------------------------------------------------- init

export async function init(ctx, args) {
  const { opts, rest } = parseOpts(args, { bool: ['q', 'quiet', 'bare'], value: ['b', 'initial-branch'], alias: { quiet: 'q', 'initial-branch': 'b' } });
  const { shell } = ctx;
  const dir = shell.resolve(rest[0] ? (rest[0].startsWith('/') ? rest[0] : `${ctx.cwd}/${rest[0]}`) : ctx.cwd);
  shell.fs.mkdirSync(dir, true);
  if (shell.fs.isDir(`${dir}/.git`)) {
    if (!opts.q) ctx.out(`Reinitialized existing Git repository in ${dir}/.git/\n`);
    return 0;
  }
  const configured = ctx.globalConfig.get('init.defaultbranch');
  const defaultBranch = (opts.b && opts.b[0]) || configured || 'master';
  await git.init({ fs: shell.fs, dir, defaultBranch });
  if (!configured && !opts.b && !opts.q) {
    ctx.out(ansi.yellow(`hint: Using 'master' as the name for the initial branch. This default branch name
hint: is subject to change. To configure the initial branch name to use in all
hint: of your new repositories, which will suppress this warning, call:
hint:
hint: \tgit config --global init.defaultBranch <name>
hint:
hint: Names commonly chosen instead of 'master' are 'main', 'trunk' and
hint: 'development'. The just-created branch can be renamed via this command:
hint:
hint: \tgit branch -m <name>`) + '\n');
  }
  if (!opts.q) ctx.out(`Initialized empty Git repository in ${dir}/.git/\n`);
  return 0;
}

// ---------------------------------------------------------------- config

export async function config(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['global', 'local', 'list', 'l', 'unset', 'get', 'edit', 'e', 'show-origin', 'add', 'system'],
    alias: { l: 'list', e: 'edit' },
  });
  const { repo } = ctx;
  if (opts.system) throw new GitError("error: el simulador no té configuració de sistema; utilitza --global o --local");
  let file;
  if (opts.global) file = ctx.globalConfig;
  else if (opts.local || (!opts.list && rest.length >= 2) || opts.unset || opts.edit) {
    if (!repo) throw new GitError('fatal: not in a git directory');
    file = repo.localConfig;
  }

  if (opts.edit) {
    const path = file.path;
    const content = ctx.shell.fs.isFile(path) ? ctx.shell.fs.readFileSync(path, 'utf8') : '';
    const result = await ctx.editor(ctx.shell.displayPath(path), content);
    if (result !== null) ctx.shell.fs.writeFileSync(path, result);
    return 0;
  }

  if (opts.list) {
    const files = file ? [file] : [ctx.globalConfig, ...(repo ? [repo.localConfig] : [])];
    for (const f of files) {
      for (const e of f.read()) {
        const origin = opts['show-origin'] ? `file:${ctx.shell.displayPath(f.path)}\t` : '';
        ctx.out(`${origin}${formatKey(e)}=${e.value}\n`);
      }
    }
    return 0;
  }

  if (opts.unset) {
    if (!rest[0]) throw new GitError('error: wrong number of arguments, should be 1', 129);
    return file.unset(rest[0]) ? 0 : 5;
  }

  if (!rest.length) {
    throw new GitError(`usage: git config [<options>]

Config file location
    --global              use global config file
    --local               use repository config file

Action
    --get                 get value: name
    --unset               remove a variable: name
    -l, --list            list all
    -e, --edit            open an editor`, 129);
  }

  const key = rest[0];
  if (!/^[A-Za-z][A-Za-z0-9-]*\..+/.test(key) || key.endsWith('.')) {
    throw new GitError(`error: key does not contain a section: ${key}`, 1);
  }
  if (rest.length === 1 || opts.get) {
    let value;
    if (file) value = file.get(key);
    else {
      const local = repo ? repo.localConfig.get(key) : undefined;
      value = local !== undefined ? local : ctx.globalConfig.get(key);
    }
    if (value === undefined) return 1;
    ctx.out(value + '\n');
    return 0;
  }
  if (rest.length > 2) throw new GitError('error: wrong number of arguments, should be from 1 to 2', 129);
  (file || repo.localConfig).set(key, rest[1]);
  return 0;
}

// ---------------------------------------------------------------- status

async function stateInfo(repo) {
  const head = repo.head();
  const info = {
    head,
    merging: repo.hasGitFile('MERGE_HEAD'),
    rebasing: repo.hasGitFile('rebase-merge'),
    picking: repo.hasGitFile('CHERRY_PICK_HEAD'),
    squashing: repo.hasGitFile('SQUASH_MSG'),
  };
  if (info.rebasing) {
    info.rebaseHead = repo.readGitFile('rebase-merge/head-name').trim().replace('refs/heads/', '');
    info.rebaseOnto = repo.readGitFile('rebase-merge/onto').trim();
  }
  return info;
}

export async function status(ctx, args) {
  const { opts } = parseOpts(args, { bool: ['s', 'short', 'b', 'branch', 'porcelain', 'long'], alias: { short: 's', branch: 'b' } });
  const { repo } = ctx;
  const st = await repo.status();
  const info = await stateInfo(repo);
  const dp = (p) => ctx.displayPath(p);

  // Directoris sense cap fitxer seguit es mostren com "dir/".
  const trackedDirs = new Set();
  for (const p of st.index.keys()) {
    const parts = p.split('/');
    for (let i = 1; i < parts.length; i++) trackedDirs.add(parts.slice(0, i).join('/'));
  }
  const untracked = [];
  for (const p of st.untracked) {
    const parts = p.split('/');
    let shown = p;
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join('/');
      if (!trackedDirs.has(d)) { shown = d + '/'; break; }
    }
    if (!untracked.includes(shown)) untracked.push(shown);
  }

  if (opts.s || opts.porcelain) {
    if (opts.b) {
      const label = info.head.branch || 'HEAD (no branch)';
      const t = info.head.branch && st.headOid ? await trackingInfo(repo, info.head.branch) : null;
      let track = '';
      if (t) {
        track = `...${ansi.red(t.name)}`;
        const parts = [];
        if (t.gone) parts.push('gone');
        if (t.ahead) parts.push(`ahead ${ansi.green(String(t.ahead))}`);
        if (t.behind) parts.push(`behind ${ansi.red(String(t.behind))}`);
        if (parts.length) track += ` [${parts.join(', ')}]`;
      }
      ctx.out(`## ${st.headOid ? '' : 'No commits yet on '}${ansi.green(label)}${track}\n`);
    }
    const codes = new Map();
    const code = (p) => codes.get(p) || [' ', ' '];
    const short = { 'new file': 'A', modified: 'M', deleted: 'D' };
    for (const s of st.staged) codes.set(s.path, [short[s.type], code(s.path)[1]]);
    for (const s of st.unstaged) codes.set(s.path, [code(s.path)[0], short[s.type]]);
    const lines = [];
    for (const u of st.unmerged) {
      const c = { 'both modified': 'UU', 'both added': 'AA', 'deleted by us': 'DU', 'deleted by them': 'UD' }[u.type];
      lines.push([u.path, ansi.red(c) + ' ' + dp(u.path)]);
    }
    for (const [p, [x, y]] of codes) lines.push([p, `${x === ' ' ? ' ' : ansi.green(x)}${y === ' ' ? ' ' : ansi.red(y)} ${dp(p)}`]);
    lines.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    for (const [, l] of lines) ctx.out(l + '\n');
    for (const u of untracked) ctx.out(`${ansi.red('??')} ${dp(u)}\n`);
    return 0;
  }

  const out = [];
  if (info.rebasing) {
    out.push(`rebase in progress; onto ${info.rebaseOnto.slice(0, 7)}`);
    out.push(`You are currently rebasing branch '${info.rebaseHead}' on '${info.rebaseOnto.slice(0, 7)}'.`);
    if (st.unmerged.length) {
      out.push('  (fix conflicts and then run "git rebase --continue")');
      out.push('  (use "git rebase --skip" to skip this patch)');
      out.push('  (use "git rebase --abort" to check out the original branch)');
    } else {
      out.push('  (all conflicts fixed: run "git rebase --continue")');
    }
  } else if (info.head.branch) {
    out.push(`On branch ${info.head.branch}`);
    const t = st.headOid ? await trackingInfo(repo, info.head.branch) : null;
    if (t) out.push(...trackingStatus(t));
  } else {
    out.push(ansi.red(`HEAD detached at ${(st.headOid || '').slice(0, 7)}`));
  }
  if (!st.headOid) out.push('', 'No commits yet');
  if (info.picking) {
    out.push(`You are currently cherry-picking commit ${repo.readGitFile('CHERRY_PICK_HEAD').trim().slice(0, 7)}.`);
    if (st.unmerged.length) {
      out.push('  (fix conflicts and run "git cherry-pick --continue")', '  (use "git cherry-pick --skip" to skip this patch)', '  (use "git cherry-pick --abort" to cancel the cherry-pick operation)');
    } else {
      out.push('  (all conflicts fixed: run "git cherry-pick --continue")', '  (use "git cherry-pick --skip" to skip this patch)', '  (use "git cherry-pick --abort" to cancel the cherry-pick operation)');
    }
  }
  if (info.merging) {
    if (st.unmerged.length) {
      out.push('You have unmerged paths.', '  (fix conflicts and run "git commit")', '  (use "git merge --abort" to abort the merge)');
    } else {
      out.push('All conflicts fixed but you are still merging.', '  (use "git commit" to conclude merge)');
    }
  }

  const section = (title, hints, items, color) => {
    if (!items.length) return;
    out.push('', title, ...hints.map((h) => `  (${h})`));
    for (const i of items) out.push('\t' + color(i));
  };
  const fmt = (s) => `${(s.type + ':').padEnd(12)}${dp(s.path)}`;
  section(
    'Changes to be committed:',
    [st.headOid ? 'use "git restore --staged <file>..." to unstage' : 'use "git rm --cached <file>..." to unstage'],
    st.staged.map(fmt),
    ansi.green,
  );
  section(
    'Unmerged paths:',
    [st.headOid ? 'use "git restore --staged <file>..." to unstage' : 'use "git rm --cached <file>..." to unstage', 'use "git add <file>..." to mark resolution'],
    st.unmerged.map((u) => `${(u.type + ':').padEnd(17)}${dp(u.path)}`),
    ansi.red,
  );
  section(
    'Changes not staged for commit:',
    [
      st.unstaged.some((u) => u.type === 'deleted') ? 'use "git add/rm <file>..." to update what will be committed' : 'use "git add <file>..." to update what will be committed',
      'use "git restore <file>..." to discard changes in working directory',
    ],
    st.unstaged.map(fmt),
    ansi.red,
  );
  section('Untracked files:', ['use "git add <file>..." to include in what will be committed'], untracked.map(dp), ansi.red);
  out.push('');

  if (!st.staged.length) {
    if (st.unstaged.length || st.unmerged.length) out.push('no changes added to commit (use "git add" and/or "git commit -a")');
    else if (untracked.length) out.push('nothing added to commit but untracked files present (use "git add" to track)');
    else if (!st.headOid) out.push('nothing to commit (create/copy files and use "git add" to track)');
    else if (!info.merging) out.push('nothing to commit, working tree clean');
  }
  ctx.out(out.join('\n').replace(/^\n/, '') + (out[out.length - 1] === '' ? '' : '\n'));
  return 0;
}

// ---------------------------------------------------------------- add

// Expandeix rutes (fitxers o directoris) a una llista de rutes del repositori.
// `known` és un conjunt de rutes (seguides o del directori de treball) que es poden triar.
function expandPathspecs(ctx, specs, known, { cmd = 'add', errorIfNone = true } = {}) {
  const selected = new Set();
  for (const spec of specs) {
    const rel = ctx.repoPath(spec);
    let matched = false;
    for (const p of known) {
      if (rel === '' || p === rel || p.startsWith(rel + '/')) { selected.add(p); matched = true; }
    }
    if (!matched && errorIfNone) {
      const abs = ctx.repo.abs(rel);
      if (rel !== '' && !ctx.shell.fs.isDir(abs)) throw new GitError(`fatal: pathspec '${spec}' did not match any files`);
    }
  }
  return [...selected].sort();
}

export async function add(ctx, args) {
  const { opts, rest, paths } = parseOpts(args, {
    bool: ['A', 'all', 'u', 'update', 'f', 'force', 'v', 'verbose', 'n', 'dry-run'],
    alias: { all: 'A', update: 'u', force: 'f', verbose: 'v', 'dry-run': 'n' },
  });
  const { repo } = ctx;
  let specs = [...rest, ...paths];
  if (!specs.length && !opts.A && !opts.u) {
    ctx.out(`Nothing specified, nothing added.\n${ansi.yellow("hint: Maybe you wanted to say 'git add .'?")}\n${ansi.yellow('hint: Disable this message with "git config set advice.addEmptyPathspec false"')}\n`);
    return 0;
  }
  if (!specs.length) specs = [repo.dir];

  const index = await repo.indexMap();
  const work = await repo.workdirMap({ includeIgnored: true });
  const known = new Set([...index.keys(), ...work.keys()]);
  const selected = expandPathspecs(ctx, specs, known);

  const ignoredExplicit = [];
  for (const p of selected) {
    const inWork = repo.fs.isFile(repo.abs(p));
    const inIndex = index.has(p);
    if (opts.u && !inIndex) continue;
    if (!inWork) {
      if (inIndex) {
        await repo.indexRemove(p);
        repo.resolveConflict(p);
        if (opts.v) ctx.out(`remove '${p}'\n`);
      }
      continue;
    }
    if (!inIndex && !opts.f && (await repo.isIgnored(p))) {
      // Només avisa si el fitxer s'ha indicat explícitament.
      if (specs.some((s) => ctx.repoPath(s) === p)) ignoredExplicit.push(p);
      continue;
    }
    const oid = await repo.writeBlob(repo.fs.readFileSync(repo.abs(p)));
    const prev = index.get(p);
    if (!prev || prev.oid !== oid || repo.conflicts().some((c) => c.path === p)) {
      await repo.indexSet(p, oid);
      if (opts.v) ctx.out(`add '${p}'\n`);
    }
    repo.resolveConflict(p);
  }
  if (ignoredExplicit.length) {
    ctx.err(
      'The following paths are ignored by one of your .gitignore files:\n' +
        ignoredExplicit.map((p) => ctx.displayPath(p)).join('\n') + '\n' +
        ansi.yellow('hint: Use -f if you really want to add them.\nhint: Disable this message with "git config set advice.addIgnoredFile false"') + '\n',
    );
    return 1;
  }
  return 0;
}

// ---------------------------------------------------------------- rm

export async function rm(ctx, args) {
  const { opts, rest, paths } = parseOpts(args, {
    bool: ['cached', 'r', 'f', 'force', 'q', 'quiet', 'n', 'dry-run'],
    alias: { force: 'f', quiet: 'q', 'dry-run': 'n' },
  });
  const { repo } = ctx;
  const specs = [...rest, ...paths];
  if (!specs.length) throw new GitError('usage: git rm [<options>] [--] <file>...', 129);
  const index = await repo.indexMap();
  const headMap = await repo.commitTreeMap(await repo.headOid());
  const selected = [];
  for (const spec of specs) {
    const rel = ctx.repoPath(spec);
    const matches = [...index.keys()].filter((p) => p === rel || rel === '' || p.startsWith(rel + '/'));
    if (!matches.length) throw new GitError(`fatal: pathspec '${spec}' did not match any files`);
    if (matches.some((p) => p !== rel) && !opts.r) throw new GitError(`fatal: not removing '${spec}' recursively without -r`);
    selected.push(...matches);
  }
  if (!opts.f) {
    const problems = [];
    for (const p of selected) {
      const i = index.get(p);
      const h = headMap.get(p);
      const w = await repo.workdirOid(p);
      const stagedDiff = !h || h.oid !== i.oid;
      const workDiff = w && w !== i.oid;
      if (opts.cached ? stagedDiff && workDiff : stagedDiff || workDiff) problems.push([p, stagedDiff, workDiff]);
    }
    if (problems.length) {
      const [p, staged, work] = problems[0];
      const what = staged && work ? 'staged content different from both the\nfile and the HEAD' : staged ? 'changes staged in the index' : 'local modifications';
      throw new GitError(
        `error: the following file has ${what}:\n    ${ctx.displayPath(p)}\n(use ${staged && !work ? '--cached to keep the file, or -f to force removal' : '-f to force removal'})`,
        1,
      );
    }
  }
  for (const p of selected) {
    if (!opts.q) ctx.out(`rm '${p}'\n`);
    if (opts.n) continue;
    await repo.indexRemove(p);
    repo.resolveConflict(p);
    if (!opts.cached) repo.removeWorkFile(p);
  }
  return 0;
}

// ---------------------------------------------------------------- mv

export async function mv(ctx, args) {
  const { opts, rest } = parseOpts(args, { bool: ['f', 'force', 'v', 'n'], alias: { force: 'f' } });
  const { repo } = ctx;
  if (rest.length < 2) throw new GitError('usage: git mv [<options>] <source>... <destination>', 129);
  const index = await repo.indexMap();
  const destRel = ctx.repoPath(rest[rest.length - 1]);
  const destIsDir = repo.fs.isDir(repo.abs(destRel));
  const sources = rest.slice(0, -1);
  if (sources.length > 1 && !destIsDir) throw new GitError(`fatal: destination '${rest[rest.length - 1]}' is not a directory`);
  for (const s of sources) {
    const src = ctx.repoPath(s);
    const name = src.split('/').pop();
    const dst = destIsDir ? (destRel ? `${destRel}/${name}` : name) : destRel;
    if (!repo.fs.exists(repo.abs(src))) throw new GitError(`fatal: bad source, source=${src}, destination=${dst}`);
    const tracked = [...index.keys()].filter((p) => p === src || p.startsWith(src + '/'));
    if (!tracked.length) throw new GitError(`fatal: not under version control, source=${src}, destination=${dst}`);
    if (repo.fs.exists(repo.abs(dst)) && !opts.f) throw new GitError(`fatal: destination exists, source=${src}, destination=${dst}`);
    repo.fs.rename(repo.abs(src), repo.abs(dst));
    for (const p of tracked) {
      const np = dst + p.slice(src.length);
      const e = index.get(p);
      await repo.indexRemove(p);
      await repo.indexSet(np, e.oid, e.mode);
    }
  }
  return 0;
}

// ---------------------------------------------------------------- commit

export function cleanMessage(text) {
  const lines = text.split('\n').filter((l) => !l.startsWith('#'));
  return lines.join('\n').replace(/[ \t]+$/gm, '').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').trim();
}

async function commitTemplate(ctx, base) {
  const { repo } = ctx;
  const st = await repo.status();
  const info = await stateInfo(repo);
  const lines = [base, ''];
  lines.push("# Please enter the commit message for your changes. Lines starting");
  lines.push("# with '#' will be ignored, and an empty message aborts the commit.");
  lines.push('#');
  if (info.merging) {
    lines.splice(1, 0, '', '# Conflicts:', ...st.unmerged.map((u) => `#\t${u.path}`), '#', '# It looks like you may be committing a merge.', '#');
  }
  if (info.rebasing) lines.push(`# interactive rebase in progress; onto ${info.rebaseOnto.slice(0, 7)}`);
  else if (info.head.branch) lines.push(`# On branch ${info.head.branch}`);
  else lines.push(`# HEAD detached at ${(st.headOid || '').slice(0, 7)}`);
  if (st.staged.length) {
    lines.push('# Changes to be committed:');
    for (const s of st.staged) lines.push(`#\t${(s.type + ':').padEnd(12)}${s.path}`);
    lines.push('#');
  }
  if (st.unstaged.length) {
    lines.push('# Changes not staged for commit:');
    for (const s of st.unstaged) lines.push(`#\t${(s.type + ':').padEnd(12)}${s.path}`);
    lines.push('#');
  }
  if (st.untracked.length) {
    lines.push('# Untracked files:');
    for (const p of st.untracked) lines.push(`#\t${p}`);
    lines.push('#');
  }
  return lines.join('\n') + '\n';
}

// Demana un missatge amb l'editor. Torna null si l'usuari cancel·la o el deixa buit.
export async function askMessage(ctx, base, title = 'COMMIT_EDITMSG') {
  const template = await commitTemplate(ctx, base);
  const result = await ctx.editor(`.git/${title}`, template);
  if (result === null || result === undefined) return null;
  const msg = cleanMessage(result);
  return msg || null;
}

// Crea un commit amb el contingut de l'índex. Torna l'oid.
export async function createCommit(repo, { message, parents, author, amend = false }) {
  const identity = repo.identity();
  const oid = await git.commit({
    ...repo.opts,
    message: message.endsWith('\n') ? message : message + '\n',
    author: author || identity,
    committer: identity,
    parent: parents,
    noUpdateBranch: true,
    amend,
  });
  return oid;
}

export async function commitSummary(ctx, oid, { root = false, amend = false } = {}) {
  const { repo } = ctx;
  const head = repo.head();
  const c = await repo.readCommit(oid);
  const where = head.branch ? head.branch : 'detached HEAD';
  const flags = root ? ' (root-commit)' : '';
  ctx.out(`[${where}${flags} ${oid.slice(0, 7)}] ${subjectOf(c.message)}\n`);
  if (amend) ctx.out(` Date: ${gitDate(c.author)}\n`);
  if (c.parent.length > 1) return;
  const parentMap = await repo.commitTreeMap(c.parent[0]);
  const map = await repo.treeMap(c.tree);
  ctx.out(await treeDiffStat(repo, parentMap, map) || ' 0 files changed\n');
}

export async function commit(ctx, args) {
  const { opts, rest, paths } = parseOpts(args, {
    bool: ['a', 'all', 'amend', 'allow-empty', 'no-edit', 'q', 'quiet', 'v', 'allow-empty-message'],
    value: ['m', 'message', 'F', 'file'],
    alias: { all: 'a', message: 'm', quiet: 'q', file: 'F' },
  });
  const { repo } = ctx;
  if (rest.length || paths.length) {
    throw new GitError("error: el simulador no admet fer commit de fitxers concrets.\nhint: Afig els fitxers amb 'git add' i després executa 'git commit'.", 128);
  }
  const info = await stateInfo(repo);
  if (opts.amend && info.merging) throw new GitError('fatal: You are in the middle of a merge -- cannot amend.');

  if (opts.a) {
    const st = await repo.status();
    for (const u of st.unstaged) {
      if (u.type === 'deleted') await repo.indexRemove(u.path);
      else await repo.indexSet(u.path, await repo.writeBlob(repo.fs.readFileSync(repo.abs(u.path))));
    }
    for (const u of st.unmerged) {
      if (repo.fs.isFile(repo.abs(u.path))) await repo.indexSet(u.path, await repo.writeBlob(repo.fs.readFileSync(repo.abs(u.path))));
      repo.resolveConflict(u.path);
    }
  }
  if (repo.conflicts().length) {
    throw new GitError(`error: Committing is not possible because you have unmerged files.
hint: Fix them up in the work tree, and then use 'git add/rm <file>'
hint: as appropriate to mark resolution and make a commit.
fatal: Exiting because of an unresolved conflict.`);
  }

  repo.identity(); // Comprova la identitat abans d'obrir l'editor.
  const st = await repo.status();
  const headOid = st.headOid;
  let parents = headOid ? [headOid] : [];
  if (info.merging) parents.push(repo.readGitFile('MERGE_HEAD').trim());
  if (opts.amend) {
    if (!headOid) throw new GitError('fatal: You have nothing to amend.');
    parents = (await repo.readCommit(headOid)).parent;
  }

  if (opts.amend && info.picking) throw new GitError('fatal: You are in the middle of a cherry-pick -- cannot amend.');
  if (!st.staged.length && !info.merging && !opts['allow-empty'] && !opts.amend) {
    // Mateixos missatges que git status
    if (info.rebasing) {
      ctx.out('No changes\n');
      return 1;
    }
    if (st.unstaged.length) ctx.out('no changes added to commit (use "git add" and/or "git commit -a")\n');
    else if (st.untracked.length) ctx.out('nothing added to commit but untracked files present (use "git add" to track)\n');
    else if (!headOid) ctx.out('nothing to commit (create/copy files and use "git add" to track)\n');
    else ctx.out(`On branch ${info.head.branch || 'HEAD'}\nnothing to commit, working tree clean\n`);
    return 1;
  }

  let message;
  if (opts.m) message = opts.m.join('\n\n');
  else if (opts.F) message = repo.fs.readFileSync(ctx.shell.resolve(opts.F[0]), 'utf8');
  else if (opts.amend && opts['no-edit']) message = (await repo.readCommit(headOid)).message;
  else {
    let base = '';
    if (info.merging || info.picking) base = (repo.readGitFile('MERGE_MSG') || '').trim();
    else if (info.squashing) base = repo.readGitFile('SQUASH_MSG').trim();
    else if (opts.amend) base = (await repo.readCommit(headOid)).message.trim();
    else if (info.rebasing && repo.hasGitFile('rebase-merge/message')) base = repo.readGitFile('rebase-merge/message').trim();
    if (info.merging && opts['no-edit']) message = base;
    else {
      message = await askMessage(ctx, base);
      if (!message) {
        ctx.err('Aborting commit due to empty commit message.\n');
        return 1;
      }
    }
  }
  message = message.trim();
  if (!message && !opts['allow-empty-message']) {
    ctx.err('Aborting commit due to empty commit message.\n');
    return 1;
  }

  let author;
  if (opts.amend) author = { ...(await repo.readCommit(headOid)).author };
  // Un cherry-pick aturat per un conflicte conserva l'autoria del commit original.
  if (info.picking) author = { ...(await repo.readCommit(repo.readGitFile('CHERRY_PICK_HEAD').trim())).author };
  const oid = await createCommit(repo, { message, parents, author });
  await repo.updateHead(oid);
  if (info.picking) {
    repo.removeGitFile('CHERRY_PICK_HEAD');
    repo.removeGitFile('MERGE_MSG');
  }
  repo.removeGitFile('SQUASH_MSG');
  if (info.merging) {
    repo.removeGitFile('MERGE_HEAD');
    repo.removeGitFile('MERGE_MSG');
    repo.removeGitFile('MERGE_MODE');
  }
  if (!opts.q) await commitSummary(ctx, oid, { root: !parents.length, amend: opts.amend });
  return 0;
}

// ---------------------------------------------------------------- restore

export async function restore(ctx, args) {
  const { opts, rest, paths } = parseOpts(args, {
    bool: ['S', 'staged', 'W', 'worktree', 'q'],
    value: ['s', 'source'],
    alias: { staged: 'S', worktree: 'W', source: 's' },
  });
  const { repo } = ctx;
  const specs = [...rest, ...paths];
  if (!specs.length) throw new GitError('fatal: you must specify path(s) to restore');
  const staged = !!opts.S;
  const worktree = !!opts.W || !staged;
  const headOid = await repo.headOid();
  const sourceRev = opts.s ? opts.s[0] : staged ? 'HEAD' : null;
  let sourceMap;
  if (sourceRev) {
    const oid = await repo.resolve(sourceRev);
    if (!oid) {
      if (sourceRev === 'HEAD' && !headOid) sourceMap = new Map();
      else throw new GitError(`fatal: could not resolve ${sourceRev}`);
    } else sourceMap = await repo.commitTreeMap(oid);
  }
  const index = await repo.indexMap();
  const known = new Set([...index.keys(), ...(sourceMap ? sourceMap.keys() : [])]);
  for (const spec of specs) {
    const rel = ctx.repoPath(spec);
    if (![...known].some((p) => p === rel || rel === '' || p.startsWith(rel + '/'))) {
      throw new GitError(`error: pathspec '${spec}' did not match any file(s) known to git`, 1);
    }
  }
  const selected = expandPathspecs(ctx, specs, known, { errorIfNone: false });
  for (const p of selected) {
    if (staged) {
      const s = sourceMap.get(p);
      if (s) await repo.indexSet(p, s.oid, s.mode);
      else if (index.has(p)) await repo.indexRemove(p);
    }
    if (worktree) {
      const src = sourceMap && !staged ? sourceMap.get(p) : staged ? sourceMap.get(p) : index.get(p);
      if (repo.conflicts().some((c) => c.path === p) && !sourceMap) {
        throw new GitError(`error: path '${p}' is unmerged`, 1);
      }
      if (src) repo.writeWorkFile(p, await repo.readBlob(src.oid));
      else if (staged || sourceMap) repo.removeWorkFile(p);
    }
  }
  return 0;
}

// ---------------------------------------------------------------- reset

export async function reset(ctx, args) {
  const { opts, rest, paths } = parseOpts(args, {
    bool: ['soft', 'mixed', 'hard', 'q', 'quiet', 'merge', 'keep'],
    alias: { quiet: 'q' },
  });
  const { repo } = ctx;
  let rev = 'HEAD';
  let pathspecs = [...paths];
  if (rest.length) {
    if (await repo.resolve(rest[0])) {
      rev = rest[0];
      pathspecs.push(...rest.slice(1));
    } else pathspecs.push(...rest);
  }
  const headOid = await repo.headOid();
  const targetOid = rev === 'HEAD' && !headOid ? null : await repo.resolveOrFail(rev);
  const targetMap = await repo.commitTreeMap(targetOid);

  if (pathspecs.length) {
    if (opts.soft || opts.hard) throw new GitError(`fatal: Cannot do ${opts.soft ? 'soft' : 'hard'} reset with paths.`);
    const index = await repo.indexMap();
    const selected = expandPathspecs(ctx, pathspecs, new Set([...index.keys(), ...targetMap.keys()]), { errorIfNone: false });
    for (const p of selected) {
      const t = targetMap.get(p);
      if (t) await repo.indexSet(p, t.oid, t.mode);
      else await repo.indexRemove(p);
      repo.resolveConflict(p);
    }
    const st = await repo.status();
    if (st.unstaged.length && !opts.q) {
      ctx.out('Unstaged changes after reset:\n' + st.unstaged.map((u) => `${u.type === 'deleted' ? 'D' : 'M'}\t${u.path}\n`).join(''));
    }
    return 0;
  }

  if (headOid) repo.writeGitFile('ORIG_HEAD', headOid + '\n');
  if (opts.hard) {
    const index = await repo.indexMap();
    await repo.checkoutTree(index, targetMap, { force: true });
  } else if (!opts.soft) {
    await repo.setIndexTo(targetMap);
  }
  if (targetOid) await repo.updateHead(targetOid);
  repo.setConflicts([]);
  // Com Git, reset descarta l'estat d'una fusió, un squash o un cherry-pick a mitges.
  for (const f of ['MERGE_HEAD', 'MERGE_MSG', 'MERGE_MODE', 'SQUASH_MSG', 'CHERRY_PICK_HEAD']) repo.removeGitFile(f);

  if (opts.hard && targetOid && !opts.q) {
    const c = await repo.readCommit(targetOid);
    ctx.out(`HEAD is now at ${targetOid.slice(0, 7)} ${subjectOf(c.message)}\n`);
  } else if (!opts.soft && !opts.q) {
    const st = await repo.status();
    if (st.unstaged.length) {
      ctx.out('Unstaged changes after reset:\n' + st.unstaged.map((u) => `${u.type === 'deleted' ? 'D' : 'M'}\t${u.path}\n`).join(''));
    }
  }
  return 0;
}

export { Repo, ConfigFile };
