// Branques: branch, switch, checkout, merge, rebase i tag.

import * as git from 'isomorphic-git';
import { GitError, subjectOf } from '../repo.js';
import { parseOpts } from '../args.js';
import { mergeTrees, applyMerge } from '../merge.js';
import { treeDiffStat } from '../diff.js';
import { createCommit, askMessage, cleanMessage, restore } from './basic.js';
import { ansi } from '../../util/ansi.js';
import { upstreamOf, setUpstream, remoteNames, trackingInfo, allRemoteRefs } from '../remote.js';

// ---------------------------------------------------------------- utilitats

function validBranchName(name) {
  return (
    name &&
    !name.startsWith('-') &&
    !name.endsWith('/') &&
    !name.endsWith('.lock') &&
    !name.endsWith('.') &&
    !/(\.\.|[\s~^:?*[\\]|@\{|\/\/|\/\.)/.test(name) &&
    name !== 'HEAD' &&
    !name.startsWith('.')
  );
}

function assertBranchName(name) {
  if (!validBranchName(name)) throw new GitError(`fatal: '${name}' is not a valid branch name`);
}

// Si `start` és una branca remota (origin/main), la nova branca la segueix (branch.autoSetupMerge).
async function autoTrack(ctx, name, start, { track } = {}) {
  const { repo } = ctx;
  if (!start || track === false || repo.config('branch.autosetupmerge') === 'false') return;
  const r = (await allRemoteRefs(repo)).find((x) => x.name === start.replace(/^(refs\/)?remotes\//, '') && x.branch !== 'HEAD');
  if (!r) return;
  setUpstream(repo, name, r.remote, r.branch);
  ctx.out(`branch '${name}' set up to track '${r.name}'.\n`);
}

// `git switch x` quan només existeix origin/x: crea la branca local que la segueix.
async function remoteGuess(repo, name) {
  if (repo.config('checkout.guess') === 'false') return null;
  const matches = (await allRemoteRefs(repo)).filter((r) => r.branch === name);
  return matches.length === 1 ? matches[0] : null;
}

function inProgress(repo) {
  if (repo.hasGitFile('rebase-merge')) return 'rebase';
  if (repo.hasGitFile('MERGE_HEAD')) return 'merge';
  return null;
}

async function currentTree(repo) {
  return repo.commitTreeMap(await repo.headOid());
}

// Mou HEAD a una branca o commit actualitzant el directori de treball.
async function moveTo(ctx, { branch = null, oid, create = false, detach = false }) {
  const { repo } = ctx;
  const state = inProgress(repo);
  if (state === 'merge') throw new GitError('fatal: cannot switch branch while merging\nConsider "git merge --quit" or "git worktree add".');
  if (state === 'rebase') throw new GitError('fatal: cannot switch branch while rebasing\nConsider "git rebase --quit" or "git worktree add".');

  const head = repo.head();
  const fromOid = await repo.headOid();
  const fromMap = await repo.commitTreeMap(fromOid);
  const toMap = await repo.commitTreeMap(oid);
  if (oid !== fromOid) await repo.checkoutTree(fromMap, toMap, { action: 'checkout' });

  if (create) await repo.writeRef(`refs/heads/${branch}`, oid);
  const prev = head.branch || fromOid;
  if (prev) repo.writeGitFile('gitsim/prev-branch', prev);

  if (branch && !detach) repo.setHeadSymbolic(branch);
  else repo.setHeadDetached(oid);

  // Canvis locals que es mantenen
  const st = await repo.status();
  const carried = [
    ...st.staged.map((s) => [s.type === 'new file' ? 'A' : s.type === 'deleted' ? 'D' : 'M', s.path]),
    ...st.unstaged.filter((u) => !st.staged.some((s) => s.path === u.path)).map((u) => [u.type === 'deleted' ? 'D' : 'M', u.path]),
  ];
  for (const [c, p] of carried) ctx.out(`${c}\t${p}\n`);

  if (!head.branch && fromOid && fromOid !== oid && !branch) {
    const c = await repo.readCommit(fromOid);
    ctx.err(`Previous HEAD position was ${fromOid.slice(0, 7)} ${subjectOf(c.message)}\n`);
  } else if (!head.branch && fromOid && branch) {
    const c = await repo.readCommit(fromOid);
    ctx.err(`Previous HEAD position was ${fromOid.slice(0, 7)} ${subjectOf(c.message)}\n`);
  }
}

const DETACHED_ADVICE = (rev) => `Note: switching to '${rev}'.

You are in 'detached HEAD' state. You can look around, make experimental
changes and commit them, and you can discard any commits you make in this
state without impacting any branches by switching back to a branch.

If you want to create a new branch to retain commits you create, you may
do so (now or later) by using -c with the switch command. Example:

  git switch -c <new-branch-name>

Or undo this operation with:

  git switch -

Turn off this advice by setting config variable advice.detachedHead to false
`;

// ---------------------------------------------------------------- branch

export async function branch(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['d', 'D', 'delete', 'm', 'M', 'move', 'f', 'force', 'a', 'all', 'r', 'remotes', 'v', 'verbose', 'l', 'list', 'show-current', 'c', 'C', 'copy', 'merged', 'no-merged', 'q', 'unset-upstream', 't', 'track'],
    value: ['u', 'set-upstream-to'],
    alias: { delete: 'd', move: 'm', force: 'f', all: 'a', remotes: 'r', verbose: 'v', list: 'l', copy: 'c', 'set-upstream-to': 'u', track: 't' },
  });
  const { repo } = ctx;
  const head = repo.head();
  const headOid = await repo.headOid();
  const vv = args.includes('-vv') || args.filter((a) => a === '-v' || a === '--verbose').length > 1;

  if (opts.u) {
    const target = opts.u[0];
    const name = rest[0] || head.branch;
    if (!name) throw new GitError('fatal: could not set upstream of HEAD to ' + target + ' when it does not point to any branch.');
    if (!(await repo.branchOid(name))) throw new GitError(`fatal: branch '${name}' does not exist`);
    const r = (await allRemoteRefs(repo)).find((x) => x.name === target && x.branch !== 'HEAD');
    if (r) {
      setUpstream(repo, name, r.remote, r.branch);
      ctx.out(`branch '${name}' set up to track '${r.name}'.\n`);
    } else if (await repo.branchOid(target)) {
      setUpstream(repo, name, '.', target);
      ctx.out(`branch '${name}' set up to track local branch '${target}'.\n`);
    } else {
      throw new GitError(`error: the requested upstream branch '${target}' does not exist
hint:
hint: If you are planning on basing your work on an upstream
hint: branch that already exists at the remote, you may need to
hint: run "git fetch" to retrieve it.
hint:
hint: If you are planning to push out a new local branch that
hint: will track its remote counterpart, you may want to use
hint: "git push -u" to set the upstream config as you push.
hint: Disable this message with "git config set advice.setUpstreamFailure false"`);
    }
    return 0;
  }

  if (opts['unset-upstream']) {
    const name = rest[0] || head.branch;
    if (!upstreamOf(repo, name)) throw new GitError(`fatal: branch '${name}' has no upstream information`);
    repo.localConfig.unset(`branch.${name}.remote`);
    repo.localConfig.unset(`branch.${name}.merge`);
    return 0;
  }

  if (opts['show-current']) {
    if (head.branch) ctx.out(head.branch + '\n');
    return 0;
  }

  if ((opts.d || opts.D) && opts.r) {
    if (!rest.length) throw new GitError('fatal: branch name required');
    let status = 0;
    const remotes = await allRemoteRefs(repo);
    for (const name of rest) {
      const r = remotes.find((x) => x.name === name && x.branch !== 'HEAD');
      if (!r) { ctx.err(`error: remote-tracking branch '${name}' not found\n`); status = 1; continue; }
      await git.deleteRef({ ...repo.opts, ref: `refs/remotes/${name}` });
      ctx.out(`Deleted remote-tracking branch ${name} (was ${r.oid.slice(0, 7)}).\n`);
    }
    return status;
  }

  if (opts.d || opts.D) {
    if (!rest.length) throw new GitError('fatal: branch name required');
    const force = opts.D || (opts.d && opts.f);
    let status = 0;
    for (const name of rest) {
      const oid = await repo.branchOid(name);
      if (!oid) { ctx.err(`error: branch '${name}' not found\n`); status = 1; continue; }
      if (name === head.branch) {
        ctx.err(`error: cannot delete branch '${name}' used by worktree at '${repo.dir}'\n`);
        status = 1;
        continue;
      }
      // Una branca està fusionada si ho està en HEAD o en la seua branca remota.
      const up = upstreamOf(repo, name);
      const upOid = up ? await repo.resolve(up.ref) : null;
      const mergedUp = upOid && (await repo.isAncestor(oid, upOid));
      if (!force && headOid && !mergedUp && !(await repo.isAncestor(oid, headOid))) {
        ctx.err(`error: the branch '${name}' is not fully merged\n` +
          ansi.yellow(`hint: If you are sure you want to delete it, run 'git branch -D ${name}'\nhint: Disable this message with "git config set advice.forceDeleteBranch false"`) + '\n');
        status = 1;
        continue;
      }
      await git.deleteBranch({ ...repo.opts, ref: name });
      repo.localConfig.removeSection('branch', name);
      ctx.out(`Deleted branch ${name} (was ${oid.slice(0, 7)}).\n`);
    }
    return status;
  }

  if (opts.m || opts.M) {
    let [from, to] = rest;
    if (rest.length === 1) { to = from; from = head.branch; }
    if (!from) throw new GitError('fatal: cannot rename the current branch while not on any');
    if (!to) throw new GitError('fatal: branch name required');
    assertBranchName(to);
    const fromOid = await repo.branchOid(from);
    const unbornCurrent = from === head.branch && !fromOid;
    if (!fromOid && !unbornCurrent) throw new GitError(`error: refname refs/heads/${from} not found\nfatal: no branch named '${from}'`);
    if (from !== to && (await repo.branchOid(to)) && !opts.M) throw new GitError(`fatal: a branch named '${to}' already exists`);
    if (fromOid) {
      await repo.writeRef(`refs/heads/${to}`, fromOid);
      if (from !== to) await git.deleteBranch({ ...repo.opts, ref: from });
    }
    if (head.branch === from) repo.setHeadSymbolic(to);
    repo.localConfig.renameSection('branch', from, to);
    return 0;
  }

  if (opts.c || opts.C) {
    let [from, to] = rest;
    if (rest.length === 1) { to = from; from = head.branch; }
    assertBranchName(to);
    const oid = await repo.resolveOrFail(from);
    if ((await repo.branchOid(to)) && !opts.C) throw new GitError(`fatal: a branch named '${to}' already exists`);
    await repo.writeRef(`refs/heads/${to}`, oid);
    return 0;
  }

  if (rest.length && !opts.l && !opts.merged && !opts['no-merged']) {
    const [name, start] = rest;
    assertBranchName(name);
    const exists = await repo.branchOid(name);
    if (exists && !opts.f) throw new GitError(`fatal: a branch named '${name}' already exists`);
    if (exists && name === head.branch) throw new GitError(`fatal: cannot force update the branch '${name}' used by worktree at '${repo.dir}'`);
    const oid = start ? await repo.resolve(start) : headOid;
    if (!oid) throw new GitError(`fatal: not a valid object name: '${start || head.branch || 'HEAD'}'`);
    await repo.writeRef(`refs/heads/${name}`, oid);
    await autoTrack(ctx, name, start, { track: opts.t });
    return 0;
  }

  // Llistat
  let branches = await repo.listBranches();
  if (opts.merged || opts['no-merged']) {
    const filtered = [];
    for (const b of branches) {
      const merged = headOid ? await repo.isAncestor(await repo.branchOid(b), headOid) : false;
      if (opts.merged ? merged : !merged) filtered.push(b);
    }
    branches = filtered;
  }
  if (opts.r) branches = [];
  const remotes = opts.r || opts.a ? await allRemoteRefs(repo) : [];
  const remoteLabel = (r) => (opts.a ? `remotes/${r.name}` : r.name);
  const lines = [];
  const width = Math.max(0, ...branches.map((b) => b.length), ...remotes.filter((r) => r.branch !== 'HEAD').map((r) => remoteLabel(r).length));
  const describe = async (oid) => {
    const c = await repo.readCommit(oid);
    return `${oid.slice(0, 7)} ${subjectOf(c.message)}`;
  };
  if (!head.branch && headOid && !opts.r) {
    const label = `(HEAD detached at ${headOid.slice(0, 7)})`;
    lines.push(`* ${ansi.green(label)}${opts.v ? ' ' + (await describe(headOid)) : ''}`);
  }
  const rebasing = repo.hasGitFile('rebase-merge');
  for (const b of branches) {
    const current = b === head.branch && !rebasing;
    const name = current ? ansi.green(b) : b;
    let line = `${current ? '*' : ' '} ${name}`;
    if (opts.v) {
      const oid = await repo.branchOid(b);
      const c = await repo.readCommit(oid);
      line += ' '.repeat(width - b.length) + ' ' + oid.slice(0, 7) + ' ';
      if (vv) {
        const t = await trackingInfo(repo, b);
        if (t) {
          const parts = [];
          if (t.gone) parts.push('gone');
          if (t.ahead) parts.push(`ahead ${t.ahead}`);
          if (t.behind) parts.push(`behind ${t.behind}`);
          line += `[${ansi.blue(t.name)}${parts.length ? ': ' + parts.join(', ') : ''}] `;
        }
      } else {
        const t = await trackingInfo(repo, b);
        if (t && (t.gone || t.ahead || t.behind)) {
          const parts = [];
          if (t.gone) parts.push('gone');
          if (t.ahead) parts.push(`ahead ${t.ahead}`);
          if (t.behind) parts.push(`behind ${t.behind}`);
          line += `[${parts.join(', ')}] `;
        }
      }
      line += subjectOf(c.message);
    }
    lines.push(line);
  }
  for (const r of remotes) {
    if (r.branch === 'HEAD') {
      lines.push(`  ${ansi.red(remoteLabel(r))} -> ${r.symref}`);
      continue;
    }
    let line = `  ${ansi.red(remoteLabel(r))}`;
    if (opts.v) line += ' '.repeat(width - remoteLabel(r).length) + ' ' + (await describe(r.oid));
    lines.push(line);
  }
  if (rebasing) {
    const name = repo.readGitFile('rebase-merge/head-name').trim().replace('refs/heads/', '');
    lines.unshift(`* ${ansi.green(`(no branch, rebasing ${name})`)}`);
  }
  if (lines.length) ctx.out(lines.join('\n') + '\n');
  return 0;
}

// ---------------------------------------------------------------- switch

export async function switchCmd(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['d', 'detach', 'f', 'force', 'discard-changes', 'q', 't', 'track', 'guess'],
    value: ['c', 'create', 'C', 'force-create'],
    alias: { create: 'c', 'force-create': 'C', detach: 'd', 'discard-changes': 'f', force: 'f', t: 'track' },
  });
  const { repo } = ctx;
  const headOid = await repo.headOid();

  if (opts.c || opts.C) {
    const name = (opts.c || opts.C)[0];
    assertBranchName(name);
    if ((await repo.branchOid(name)) && !opts.C) throw new GitError(`fatal: a branch named '${name}' already exists`);
    const start = rest[0];
    const oid = start ? await repo.resolve(start) : headOid;
    if (start && !oid) throw new GitError(`fatal: invalid reference: ${start}`);
    if (!oid) {
      // Branca nova sense commits: només canvia HEAD.
      repo.setHeadSymbolic(name);
      ctx.err(`Switched to a new branch '${name}'\n`);
      return 0;
    }
    await moveTo(ctx, { branch: name, oid, create: true });
    await autoTrack(ctx, name, start, { track: opts.track });
    ctx.err(`Switched to a new branch '${name}'\n`);
    return 0;
  }

  if (!rest.length) throw new GitError('fatal: missing branch or commit argument', 128);
  let target = rest[0];
  if (target === '-') {
    target = repo.readGitFile('gitsim/prev-branch');
    if (!target) throw new GitError('fatal: invalid reference: @{-1}');
    target = target.trim();
  }
  const branchOid = await repo.branchOid(target);
  if (opts.d) {
    const oid = await repo.resolve(target);
    if (!oid) throw new GitError(`fatal: invalid reference: ${target}`);
    await moveTo(ctx, { oid, detach: true });
    const c = await repo.readCommit(oid);
    ctx.err(`HEAD is now at ${oid.slice(0, 7)} ${subjectOf(c.message)}\n`);
    return 0;
  }
  if (!branchOid && !opts.d) {
    const guess = await remoteGuess(repo, target);
    if (guess) {
      await moveTo(ctx, { branch: target, oid: guess.oid, create: true });
      setUpstream(repo, target, guess.remote, guess.branch);
      ctx.out(`branch '${target}' set up to track '${guess.name}'.\n`);
      ctx.err(`Switched to a new branch '${target}'\n`);
      return 0;
    }
  }
  if (!branchOid) {
    const oid = await repo.resolve(target);
    if (oid && (await allRemoteRefs(repo)).some((r) => r.name === target)) {
      throw new GitError(`fatal: a branch is expected, got remote branch '${target}'`);
    }
    if (oid) throw new GitError(`fatal: a branch is expected, got commit '${target}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.`);
    throw new GitError(`fatal: invalid reference: ${target}`);
  }
  if (repo.head().branch === target) {
    ctx.err(`Already on '${target}'\n`);
    return 0;
  }
  await moveTo(ctx, { branch: target, oid: branchOid });
  ctx.err(`Switched to branch '${target}'\n`);
  return 0;
}

// ---------------------------------------------------------------- checkout

export async function checkout(ctx, args) {
  const { opts, rest, paths, afterDashDash } = parseOpts(args, {
    bool: ['f', 'force', 'q', 'detach'],
    value: ['b', 'B'],
    alias: { force: 'f' },
  });
  const { repo } = ctx;

  if (opts.b || opts.B) {
    const name = (opts.b || opts.B)[0];
    const sw = ['-' + (opts.b ? 'c' : 'C'), name, ...rest];
    return switchCmd(ctx, sw);
  }

  // checkout [rev] -- paths  o bé  checkout fitxer
  if (afterDashDash || (rest.length && !(await repo.resolve(rest[0])) && !(await repo.branchOid(rest[0])))) {
    const files = afterDashDash ? paths : rest;
    const rev = afterDashDash ? rest[0] : null;
    if (!files.length) throw new GitError(`error: pathspec '${rest[0]}' did not match any file(s) known to git`, 1);
    if (!afterDashDash) {
      // Comprova que és un fitxer conegut abans de tractar-lo com a ruta.
      const index = await repo.indexMap();
      const rel = ctx.repoPath(files[0]);
      if (![...index.keys()].some((p) => p === rel || p.startsWith(rel + '/') || rel === '')) {
        throw new GitError(`error: pathspec '${files[0]}' did not match any file(s) known to git`, 1);
      }
    }
    const restoreArgs = rev ? ['--source', rev, '--staged', '--worktree', ...files] : files;
    return restore(ctx, restoreArgs);
  }

  if (!rest.length) return 0;
  let target = rest[0];
  if (target === '-') {
    target = (repo.readGitFile('gitsim/prev-branch') || '').trim();
    if (!target) throw new GitError("error: pathspec '-' did not match any file(s) known to git", 1);
  }
  if (!opts.detach && !(await repo.branchOid(target)) && !(await repo.resolve(target))) {
    const guess = await remoteGuess(repo, target);
    if (guess) {
      await moveTo(ctx, { branch: target, oid: guess.oid, create: true });
      setUpstream(repo, target, guess.remote, guess.branch);
      ctx.out(`branch '${target}' set up to track '${guess.name}'.\n`);
      ctx.err(`Switched to a new branch '${target}'\n`);
      return 0;
    }
  }
  const branchOid = await repo.branchOid(target);
  if (branchOid && !opts.detach) {
    if (repo.head().branch === target) { ctx.err(`Already on '${target}'\n`); return 0; }
    await moveTo(ctx, { branch: target, oid: branchOid });
    ctx.err(`Switched to branch '${target}'\n`);
    return 0;
  }
  const oid = await repo.resolve(target);
  if (!oid) throw new GitError(`error: pathspec '${target}' did not match any file(s) known to git`, 1);
  await moveTo(ctx, { oid, detach: true });
  const c = await repo.readCommit(oid);
  ctx.err(DETACHED_ADVICE(target) + `\nHEAD is now at ${oid.slice(0, 7)} ${subjectOf(c.message)}\n`);
  return 0;
}

// ---------------------------------------------------------------- merge

async function defaultMergeMessage(repo, name) {
  const head = repo.head();
  const into = head.branch && !['main', 'master'].includes(head.branch) ? ` into ${head.branch}` : '';
  const isRemote = !(await repo.branchOid(name)) && (await allRemoteRefs(repo)).some((r) => r.name === name);
  return `Merge ${isRemote ? 'remote-tracking branch' : 'branch'} '${name}'${into}`;
}

// `internal.message`: missatge per defecte (el posa git pull).
export async function merge(ctx, args, internal = {}) {
  const { opts, rest } = parseOpts(args, {
    bool: ['no-ff', 'ff', 'ff-only', 'abort', 'continue', 'quit', 'squash', 'no-edit', 'edit', 'no-commit', 'commit', 'q', 'quiet', 'stat', 'no-stat', 'e'],
    value: ['m', 'message'],
    alias: { message: 'm', quiet: 'q', e: 'edit' },
  });
  const { repo } = ctx;
  // Sense --ff, --no-ff ni --ff-only, s'aplica merge.ff (false o only), com en Git.
  if (!opts.ff && !opts['no-ff'] && !opts['ff-only'] && !internal.ignoreConfig) {
    const cfg = String(repo.config('merge.ff') ?? '').toLowerCase();
    if (cfg === 'false') opts['no-ff'] = true;
    else if (cfg === 'only') opts['ff-only'] = true;
  }
  if (opts['no-ff']) opts.ff = false;

  if (opts.abort) {
    if (!repo.hasGitFile('MERGE_HEAD')) throw new GitError('fatal: There is no merge to abort (MERGE_HEAD missing).');
    const headOid = await repo.headOid();
    const index = await repo.indexMap();
    await repo.checkoutTree(index, await repo.commitTreeMap(headOid), { force: true });
    // Fitxers en conflicte que no estaven en l'índex
    for (const c of repo.conflicts()) {
      if (!(await repo.commitTreeMap(headOid)).has(c.path)) repo.removeWorkFile(c.path);
    }
    repo.setConflicts([]);
    repo.removeGitFile('MERGE_HEAD');
    repo.removeGitFile('MERGE_MSG');
    return 0;
  }
  if (opts.quit) {
    repo.removeGitFile('MERGE_HEAD');
    repo.removeGitFile('MERGE_MSG');
    repo.setConflicts([]);
    return 0;
  }
  if (opts.continue) {
    if (!repo.hasGitFile('MERGE_HEAD')) throw new GitError('fatal: There is no merge in progress (MERGE_HEAD missing).');
    const { commit } = await import('./basic.js');
    return commit(ctx, opts.m ? ['-m', opts.m.join('\n\n')] : []);
  }

  if (repo.hasGitFile('MERGE_HEAD')) {
    throw new GitError(`error: Merging is not possible because you have unmerged files.
hint: Fix them up in the work tree, and then use 'git add/rm <file>'
hint: as appropriate to mark resolution and make a commit.
fatal: Exiting because of an unresolved conflict.`);
  }
  if (repo.hasGitFile('rebase-merge')) throw new GitError('fatal: cannot merge while rebasing');
  if (!rest.length) {
    // Sense arguments es fusiona la branca remota associada.
    const up = upstreamOf(repo, repo.head().branch);
    if (!up) throw new GitError('fatal: No remote for the current branch.');
    if (!(await repo.resolve(up.ref))) throw new GitError(`fatal: No remote-tracking branch for ${up.branch} from ${up.remote}`);
    rest.push(up.name);
  }
  if (rest.length > 1) throw new GitError("error: el simulador només admet fusionar una branca cada vegada");

  const name = rest[0];
  const theirs = await repo.resolve(name);
  if (!theirs) throw new GitError(`merge: ${name} - not something we can merge`, 1);
  const ours = await repo.headOid();
  const head = repo.head();

  if (!ours) {
    // Branca sense commits: avança directament
    await repo.checkoutTree(new Map(), await repo.commitTreeMap(theirs));
    await repo.updateHead(theirs);
    return 0;
  }
  if (await repo.isAncestor(theirs, ours)) {
    ctx.out('Already up to date.\n');
    return 0;
  }

  const oursMap = await repo.commitTreeMap(ours);
  const theirsMap = await repo.commitTreeMap(theirs);
  const canFF = await repo.isAncestor(ours, theirs);

  if (opts['ff-only'] && !canFF) throw new GitError('hint: Diverging branches can\'t be fast-forwarded, you need to either:\nhint:\nhint: \tgit merge --no-ff\nhint:\nhint: or:\nhint:\nhint: \tgit rebase\nhint:\nfatal: Not possible to fast-forward, aborting.');
  if (opts.squash) {
    if (opts.ff === false) throw new GitError("fatal: options '--squash' and '--no-ff.' cannot be used together");
    const base = await repo.mergeBase(ours, theirs);
    const m = await mergeTrees(repo, await repo.commitTreeMap(base), oursMap, theirsMap, 'HEAD', name);
    if (!canFF) ctx.out(m.messages.join('\n') + (m.messages.length ? '\n' : ''));
    await applyMerge(repo, oursMap, m);
    const log = [];
    for (const [oid, c] of await repo.collect([theirs])) if (!(await repo.isAncestor(oid, ours))) log.push([oid, c]);
    repo.writeGitFile('SQUASH_MSG', `Squashed commit of the following:\n\n${log.map(([o, c]) => `commit ${o}\nAuthor: ${c.author.name} <${c.author.email}>\n\n    ${subjectOf(c.message)}\n`).join('\n')}`);
    if (m.conflicts.length) {
      ctx.out('Squash commit -- not updating HEAD\nAutomatic merge failed; fix conflicts and then commit the result.\n');
      return 1;
    }
    ctx.out(`${canFF ? `Updating ${ours.slice(0, 7)}..${theirs.slice(0, 7)}\nFast-forward\n` : ''}Squash commit -- not updating HEAD\n`);
    ctx.out(await treeDiffStat(repo, oursMap, m.result));
    return 0;
  }

  if (canFF && opts.ff !== false) {
    await repo.checkoutTree(oursMap, theirsMap, { action: 'merge' });
    await repo.updateHead(theirs);
    repo.writeGitFile('ORIG_HEAD', ours + '\n');
    ctx.out(`Updating ${ours.slice(0, 7)}..${theirs.slice(0, 7)}\nFast-forward\n`);
    ctx.out(await treeDiffStat(repo, oursMap, theirsMap));
    return 0;
  }
  if (opts['ff-only']) throw new GitError('hint: Diverging branches can\'t be fast-forwarded, you need to either:\nhint:\nhint: \tgit merge --no-ff\nhint:\nhint: or:\nhint:\nhint: \tgit rebase\nhint:\nfatal: Not possible to fast-forward, aborting.');

  repo.identity();
  const base = await repo.mergeBase(ours, theirs);
  const baseMap = await repo.commitTreeMap(base);
  const m = await mergeTrees(repo, baseMap, oursMap, theirsMap, 'HEAD', name);
  await applyMerge(repo, oursMap, m);
  repo.writeGitFile('ORIG_HEAD', ours + '\n');

  const message = opts.m ? opts.m.join('\n\n') : internal.message || (await defaultMergeMessage(repo, name));
  if (m.messages.length) ctx.out(m.messages.join('\n') + '\n');

  if (m.conflicts.length) {
    repo.writeGitFile('MERGE_HEAD', theirs + '\n');
    repo.writeGitFile('MERGE_MSG', `${message}\n\n# Conflicts:\n${m.conflicts.map((c) => `#\t${c.path}\n`).join('')}`);
    ctx.out('Automatic merge failed; fix conflicts and then commit the result.\n');
    return 1;
  }

  if (opts['no-commit']) {
    repo.writeGitFile('MERGE_HEAD', theirs + '\n');
    repo.writeGitFile('MERGE_MSG', message + '\n');
    ctx.out('Automatic merge went well; stopped before committing as requested\n');
    return 0;
  }

  let finalMessage = message;
  if (!opts.m && !opts['no-edit']) {
    repo.writeGitFile('MERGE_HEAD', theirs + '\n');
    repo.writeGitFile('MERGE_MSG', message + '\n');
    const edited = await askMessage(ctx, `${message}\n# Please enter a commit message to explain why this merge is necessary,\n# especially if it merges an updated upstream into a topic branch.\n#`, 'MERGE_MSG');
    if (!edited) {
      ctx.err('Not committing merge; use \'git commit\' to complete the merge.\n');
      return 1;
    }
    finalMessage = edited;
    repo.removeGitFile('MERGE_HEAD');
    repo.removeGitFile('MERGE_MSG');
  }
  const oid = await createCommit(repo, { message: finalMessage, parents: [ours, theirs] });
  await repo.updateHead(oid);
  void head;
  ctx.out("Merge made by the 'ort' strategy.\n");
  ctx.out(await treeDiffStat(repo, oursMap, m.result));
  return 0;
}

// ---------------------------------------------------------------- rebase

const RB = 'rebase-merge';

function rebaseState(repo) {
  if (!repo.hasGitFile(RB)) return null;
  return {
    headName: repo.readGitFile(`${RB}/head-name`).trim(),
    onto: repo.readGitFile(`${RB}/onto`).trim(),
    origHead: repo.readGitFile(`${RB}/orig-head`).trim(),
    todo: JSON.parse(repo.readGitFile(`${RB}/todo`)),
    current: (repo.readGitFile(`${RB}/stopped-sha`) || '').trim() || null,
  };
}

function saveRebaseState(repo, s) {
  repo.writeGitFile(`${RB}/head-name`, s.headName + '\n');
  repo.writeGitFile(`${RB}/onto`, s.onto + '\n');
  repo.writeGitFile(`${RB}/orig-head`, s.origHead + '\n');
  repo.writeGitFile(`${RB}/todo`, JSON.stringify(s.todo));
  if (s.current) repo.writeGitFile(`${RB}/stopped-sha`, s.current + '\n');
  else repo.removeGitFile(`${RB}/stopped-sha`);
}

// Aplica els commits pendents un a un. Torna 0 si acaba, 1 si s'atura per un conflicte.
async function runRebase(ctx, s) {
  const { repo } = ctx;
  while (s.todo.length) {
    const oid = s.todo.shift();
    const c = await repo.readCommit(oid);
    const headOid = await repo.headOid();
    const headMap = await repo.commitTreeMap(headOid);
    const baseMap = await repo.commitTreeMap(c.parent[0]);
    const theirsMap = await repo.treeMap(c.tree);
    const label = `${oid.slice(0, 7)} (${subjectOf(c.message)})`;
    const m = await mergeTrees(repo, baseMap, headMap, theirsMap, 'HEAD', label);
    await applyMerge(repo, headMap, m, 'rebase');

    if (m.conflicts.length) {
      s.current = oid;
      saveRebaseState(repo, s);
      repo.writeGitFile(`${RB}/message`, c.message);
      ctx.out(m.messages.join('\n') + '\n');
      ctx.err(`error: could not apply ${oid.slice(0, 7)}... ${subjectOf(c.message)}\n` +
        ansi.yellow(`hint: Resolve all conflicts manually, mark them as resolved with
hint: "git add/rm <conflicted_files>", then run "git rebase --continue".
hint: You can instead skip this commit: run "git rebase --skip".
hint: To abort and get back to the state before "git rebase", run "git rebase --abort".
hint: Disable this message with "git config set advice.mergeConflict false"`) + '\n' +
        `Could not apply ${oid.slice(0, 7)}... ${subjectOf(c.message)}\n`);
      return 1;
    }
    // Si el commit no aporta canvis (ja està en la base), es descarta.
    const resultTree = await repo.writeTreeFromMap(m.result);
    const headTree = headOid ? (await repo.readCommit(headOid)).tree : null;
    if (resultTree === headTree) continue;
    const newOid = await createCommit(repo, { message: c.message, parents: headOid ? [headOid] : [], author: c.author });
    repo.setHeadDetached(newOid);
    saveRebaseState(repo, s);
  }
  return finishRebase(ctx, s);
}

async function finishRebase(ctx, s) {
  const { repo } = ctx;
  const headOid = await repo.headOid();
  if (s.headName.startsWith('refs/heads/')) {
    await repo.writeRef(s.headName, headOid);
    repo.setHeadSymbolic(s.headName.slice(11));
  }
  repo.writeGitFile('ORIG_HEAD', s.origHead + '\n');
  repo.removeGitFile(RB);
  repo.setConflicts([]);
  ctx.err(`Successfully rebased and updated ${s.headName}.\n`);
  return 0;
}

export async function rebase(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['continue', 'abort', 'skip', 'quit', 'i', 'interactive', 'q', 'quiet', 'no-edit'],
    value: ['onto'],
    alias: { interactive: 'i', quiet: 'q' },
  });
  const { repo } = ctx;
  const state = rebaseState(repo);

  if (opts.abort || opts.quit) {
    if (!state) throw new GitError('fatal: No rebase in progress?');
    if (opts.abort) {
      const index = await repo.indexMap();
      const origMap = await repo.commitTreeMap(state.origHead);
      await repo.checkoutTree(index, origMap, { force: true });
      for (const c of repo.conflicts()) if (!origMap.has(c.path)) repo.removeWorkFile(c.path);
      if (state.headName.startsWith('refs/heads/')) {
        await repo.writeRef(state.headName, state.origHead);
        repo.setHeadSymbolic(state.headName.slice(11));
      } else repo.setHeadDetached(state.origHead);
    }
    repo.setConflicts([]);
    repo.removeGitFile(RB);
    return 0;
  }

  if (opts.continue || opts.skip) {
    if (!state) throw new GitError('fatal: No rebase in progress?');
    if (opts.skip) {
      const headOid = await repo.headOid();
      const index = await repo.indexMap();
      const headMap = await repo.commitTreeMap(headOid);
      await repo.checkoutTree(index, headMap, { force: true });
      for (const c of repo.conflicts()) if (!headMap.has(c.path)) repo.removeWorkFile(c.path);
      repo.setConflicts([]);
      state.current = null;
      return runRebase(ctx, state);
    }
    if (repo.conflicts().length) {
      const list = repo.conflicts().map((c) => `${c.path}: needs merge`).join('\n');
      throw new GitError(`${list}\nYou must edit all merge conflicts and then\nmark them as resolved using git add`, 1);
    }
    const st = await repo.status();
    if (st.unstaged.length) {
      throw new GitError(`error: cannot rebase: You have unstaged changes.\nerror: Please commit or stash them.`, 1);
    }
    if (state.current) {
      const original = await repo.readCommit(state.current);
      if (st.staged.length) {
        let message = original.message;
        if (!opts['no-edit']) {
          const edited = await askMessage(ctx, original.message.trim());
          if (!edited) {
            ctx.err('Aborting commit due to empty commit message.\n');
            return 1;
          }
          message = edited;
        }
        const headOid = await repo.headOid();
        const oid = await createCommit(repo, { message, parents: [headOid], author: original.author });
        repo.setHeadDetached(oid);
        ctx.out(`[detached HEAD ${oid.slice(0, 7)}] ${subjectOf(message)}\n`);
      }
      state.current = null;
      repo.removeGitFile(`${RB}/message`);
    }
    return runRebase(ctx, state);
  }

  if (state) {
    throw new GitError(`fatal: It seems that there is already a rebase-merge directory, and
I wonder if you are in the middle of another rebase.  If that is the
case, please try
\tgit rebase (--continue | --abort | --skip)
If that is not the case, please
\trm -fr ".git/rebase-merge"
and run me again.  I am stopping in case you still have something
valuable there.`);
  }
  if (opts.i) {
    throw new GitError("error: el simulador encara no admet el rebase interactiu (git rebase -i).", 1);
  }
  if (repo.hasGitFile('MERGE_HEAD')) throw new GitError('error: cannot rebase: You have unmerged files.', 1);

  let upstreamName = rest[0];
  if (!upstreamName) {
    const up = upstreamOf(repo, repo.head().branch);
    if (!up) {
      throw new GitError(`There is no tracking information for the current branch.
Please specify which branch you want to rebase against.
See git-rebase(1) for details.

    git rebase '<branch>'

If you wish to set tracking information for this branch you can do so with:

    git branch --set-upstream-to=${remoteNames(repo).includes('origin') ? 'origin' : '<remote>'}/<branch> ${repo.head().branch || '<branch>'}
`, 1);
    }
    upstreamName = up.name;
  }
  const upstream = await repo.resolve(upstreamName);
  if (!upstream) throw new GitError(`fatal: invalid upstream '${upstreamName}'`);
  if (rest[1]) {
    // git rebase <upstream> <branch>: primer canvia a la branca
    const r = await switchCmd(ctx, [rest[1]]);
    if (r) return r;
  }
  const onto = opts.onto ? await repo.resolveOrFail(opts.onto[0]) : upstream;
  const head = repo.head();
  const headOid = await repo.headOid();
  if (!headOid) throw new GitError("fatal: invalid upstream 'HEAD'");

  const st = await repo.status();
  if (st.unstaged.length) throw new GitError('error: cannot rebase: You have unstaged changes.\nerror: Please commit or stash them.', 1);
  if (st.staged.length) throw new GitError('error: cannot rebase: Your index contains uncommitted changes.\nerror: Please commit or stash them.', 1);
  repo.identity();

  const headName = head.branch ? `refs/heads/${head.branch}` : 'detached HEAD';
  if (await repo.isAncestor(headOid, onto) && onto === upstream) {
    if (headOid === onto) {
      ctx.out(`Current branch ${head.branch || 'HEAD'} is up to date.\n`);
      return 0;
    }
    // Avançament ràpid
    await repo.checkoutTree(await repo.commitTreeMap(headOid), await repo.commitTreeMap(onto), { action: 'rebase' });
    await repo.updateHead(onto);
    repo.writeGitFile('ORIG_HEAD', headOid + '\n');
    ctx.err(`Successfully rebased and updated ${headName}.\n`);
    return 0;
  }

  // Commits de HEAD que no són en upstream (sense fusions), del més antic al més recent.
  const mine = await repo.collect([headOid]);
  const theirs = await repo.collect([upstream]);
  const candidates = [...mine.keys()].filter((o) => !theirs.has(o) && mine.get(o).parent.length < 2);
  const all = await repo.collect([headOid]);
  const order = [];
  const visited = new Set();
  const visit = (o) => {
    if (visited.has(o) || !all.has(o)) return;
    visited.add(o);
    for (const p of all.get(o).parent) visit(p);
    if (candidates.includes(o)) order.push(o);
  };
  visit(headOid);

  if (!order.length && (await repo.isAncestor(onto, headOid))) {
    ctx.out(`Current branch ${head.branch || 'HEAD'} is up to date.\n`);
    return 0;
  }

  const s = { headName, onto, origHead: headOid, todo: order, current: null };
  // Separa HEAD sobre la nova base
  await repo.checkoutTree(await repo.commitTreeMap(headOid), await repo.commitTreeMap(onto), { action: 'rebase' });
  repo.setHeadDetached(onto);
  saveRebaseState(repo, s);
  return runRebase(ctx, s);
}

// ---------------------------------------------------------------- tag

export async function tag(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['a', 'annotate', 'd', 'delete', 'l', 'list', 'f', 'force', 'n'],
    value: ['m', 'message'],
    alias: { annotate: 'a', delete: 'd', list: 'l', force: 'f', message: 'm' },
  });
  const { repo } = ctx;
  if (opts.d) {
    for (const t of rest) {
      const oid = await repo.resolve(`refs/tags/${t}`);
      if (!oid) { ctx.err(`error: tag '${t}' not found.\n`); return 1; }
      await git.deleteTag({ ...repo.opts, ref: t });
      ctx.out(`Deleted tag '${t}' (was ${oid.slice(0, 7)})\n`);
    }
    return 0;
  }
  if (!rest.length || opts.l) {
    const tags = await repo.listTags();
    if (tags.length) ctx.out(tags.join('\n') + '\n');
    return 0;
  }
  const [name, rev] = rest;
  const oid = await repo.resolveOrFail(rev || 'HEAD');
  if ((await repo.listTags()).includes(name) && !opts.f) throw new GitError(`fatal: tag '${name}' already exists`);
  if (opts.a || opts.m) {
    let message = opts.m ? opts.m.join('\n\n') : null;
    if (!message) {
      const r = await ctx.editor('.git/TAG_EDITMSG', `\n#\n# Write a message for tag:\n#   ${name}\n# Lines starting with '#' will be ignored.\n`);
      message = r === null ? '' : cleanMessage(r);
      if (!message) throw new GitError('fatal: no tag message?');
    }
    await git.annotatedTag({ ...repo.opts, ref: name, object: oid, message, tagger: repo.identity(), force: !!opts.f });
  } else {
    await git.tag({ ...repo.opts, ref: name, object: oid, force: !!opts.f });
  }
  return 0;
}
