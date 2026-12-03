// git cherry-pick: copia els canvis d'uns commits en la branca actual.
//
// L'estat d'una operació aturada per un conflicte es guarda com en Git: CHERRY_PICK_HEAD
// (el commit que s'està aplicant), MERGE_MSG (el seu missatge) i sequencer/ (la resta).

import { GitError, subjectOf } from '../repo.js';
import { parseOpts } from '../args.js';
import { mergeTrees, applyMerge } from '../merge.js';
import { createCommit, askMessage, commitSummary } from './basic.js';
import { ansi } from '../../util/ansi.js';

const SEQ = 'sequencer';

function loadTodo(repo) {
  return repo.hasGitFile(`${SEQ}/todo`) ? JSON.parse(repo.readGitFile(`${SEQ}/todo`)) : [];
}

function saveTodo(repo, todo, origHead) {
  repo.writeGitFile(`${SEQ}/todo`, JSON.stringify(todo));
  if (origHead) repo.writeGitFile(`${SEQ}/head`, origHead + '\n');
}

function clearState(repo) {
  repo.removeGitFile('CHERRY_PICK_HEAD');
  repo.removeGitFile('MERGE_MSG');
  repo.removeGitFile(SEQ);
}

// Llista de commits a aplicar, del més antic al més recent. Admet rangs A..B.
async function expand(repo, revs) {
  const out = [];
  for (const rev of revs) {
    const range = rev.match(/^(.*?)\.\.(.*)$/);
    if (!range) {
      out.push(await repo.resolveOrFail(rev));
      continue;
    }
    const from = await repo.resolveOrFail(range[1] || 'HEAD');
    const to = await repo.resolveOrFail(range[2] || 'HEAD');
    const exclude = await repo.collect([from]);
    const all = await repo.collect([to]);
    const order = [];
    const seen = new Set();
    const visit = (o) => {
      if (seen.has(o) || !all.has(o) || exclude.has(o)) return;
      seen.add(o);
      for (const p of all.get(o).parent) visit(p);
      order.push(o);
    };
    visit(to);
    out.push(...order);
  }
  return out;
}

const CONFLICT_HINT = `hint: After resolving the conflicts, mark them with
hint: "git add/rm <pathspec>", then run
hint: "git cherry-pick --continue".
hint: You can instead skip this commit with "git cherry-pick --skip".
hint: To abort and get back to the state before "git cherry-pick",
hint: run "git cherry-pick --abort".
hint: Disable this message with "git config set advice.mergeConflict false"`;

// Aplica els commits pendents. Torna 0 si acaba, 1 si s'atura.
async function run(ctx, todo, noCommit) {
  const { repo } = ctx;
  while (todo.length) {
    const oid = todo.shift();
    const c = await repo.readCommit(oid);
    const short = `${oid.slice(0, 7)}... ${subjectOf(c.message)}`;
    if (c.parent.length > 1) {
      saveTodo(repo, todo);
      throw new GitError(`error: commit ${oid} is a merge but no -m option was given.\nfatal: cherry-pick failed`);
    }
    const headOid = await repo.headOid();
    const headMap = await repo.commitTreeMap(headOid);
    const baseMap = await repo.commitTreeMap(c.parent[0] || null);
    const theirsMap = await repo.treeMap(c.tree);
    const m = await mergeTrees(repo, baseMap, headMap, theirsMap, 'HEAD', `${oid.slice(0, 7)} (${subjectOf(c.message)})`);
    await applyMerge(repo, headMap, m, 'cherry-pick');
    if (m.messages.length) ctx.out(m.messages.join('\n') + '\n');

    if (m.conflicts.length || noCommit) {
      if (!noCommit) {
        repo.writeGitFile('CHERRY_PICK_HEAD', oid + '\n');
        repo.writeGitFile('MERGE_MSG', c.message);
        saveTodo(repo, todo);
        ctx.err(`error: could not apply ${short}\n` + ansi.yellow(CONFLICT_HINT) + '\n');
        return 1;
      }
      if (todo.length) continue;
      return m.conflicts.length ? 1 : 0;
    }

    const resultTree = await repo.writeTreeFromMap(m.result);
    const headTree = headOid ? (await repo.readCommit(headOid)).tree : null;
    if (resultTree === headTree) {
      repo.writeGitFile('CHERRY_PICK_HEAD', oid + '\n');
      repo.writeGitFile('MERGE_MSG', c.message);
      saveTodo(repo, todo);
      ctx.out(`On branch ${repo.head().branch || 'HEAD'}\nYou are currently cherry-picking commit ${oid.slice(0, 7)}.\n\nnothing to commit, working tree clean\n`);
      ctx.err(`The previous cherry-pick is now empty, possibly due to conflict resolution.
If you wish to commit it anyway, use:

    git commit --allow-empty

Otherwise, please use 'git cherry-pick --skip'
`);
      return 1;
    }
    const newOid = await createCommit(repo, { message: c.message, parents: headOid ? [headOid] : [], author: c.author });
    await repo.updateHead(newOid);
    await commitSummary(ctx, newOid, { amend: true });
  }
  clearState(repo);
  return 0;
}

export async function cherryPick(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['continue', 'abort', 'skip', 'quit', 'n', 'no-commit', 'e', 'edit', 'x', 'allow-empty', 'ff'],
    alias: { 'no-commit': 'n', edit: 'e' },
  });
  const { repo } = ctx;
  const picking = repo.hasGitFile('CHERRY_PICK_HEAD');
  const inProgress = picking || repo.hasGitFile(SEQ);

  if (opts.abort || opts.quit) {
    if (!inProgress) throw new GitError('error: no cherry-pick or revert in progress\nfatal: cherry-pick failed');
    if (opts.abort) {
      const orig = (repo.readGitFile(`${SEQ}/head`) || '').trim() || (await repo.headOid());
      const origMap = await repo.commitTreeMap(orig);
      await repo.checkoutTree(await repo.indexMap(), origMap, { force: true });
      for (const c of repo.conflicts()) if (!origMap.has(c.path)) repo.removeWorkFile(c.path);
      await repo.updateHead(orig);
    }
    repo.setConflicts([]);
    clearState(repo);
    return 0;
  }

  if (opts.continue || opts.skip) {
    if (!inProgress) throw new GitError('error: no cherry-pick or revert in progress\nfatal: cherry-pick failed');
    const todo = loadTodo(repo);
    if (opts.skip) {
      const headOid = await repo.headOid();
      const headMap = await repo.commitTreeMap(headOid);
      await repo.checkoutTree(await repo.indexMap(), headMap, { force: true });
      for (const c of repo.conflicts()) if (!headMap.has(c.path)) repo.removeWorkFile(c.path);
      repo.setConflicts([]);
      repo.removeGitFile('CHERRY_PICK_HEAD');
      repo.removeGitFile('MERGE_MSG');
      return run(ctx, todo, false);
    }
    if (picking) {
      if (repo.conflicts().length) {
        throw new GitError(`error: Committing is not possible because you have unmerged files.
hint: Fix them up in the work tree, and then use 'git add/rm <file>'
hint: as appropriate to mark resolution and make a commit.
fatal: Exiting because of an unresolved conflict.
error: could not commit staged changes.`, 1);
      }
      const st = await repo.status();
      if (st.unstaged.some((u) => st.index.has(u.path))) {
        throw new GitError('error: your local changes would be overwritten by cherry-pick.\nhint: commit your changes or stash them to proceed.\nfatal: cherry-pick failed', 1);
      }
      const original = await repo.readCommit(repo.readGitFile('CHERRY_PICK_HEAD').trim());
      const message = await askMessage(ctx, (repo.readGitFile('MERGE_MSG') || original.message).trim());
      if (!message) {
        ctx.err('Aborting commit due to empty commit message.\nerror: could not commit staged changes.\n');
        return 1;
      }
      const headOid = await repo.headOid();
      const oid = await createCommit(repo, { message, parents: [headOid], author: original.author });
      await repo.updateHead(oid);
      repo.removeGitFile('CHERRY_PICK_HEAD');
      repo.removeGitFile('MERGE_MSG');
      await commitSummary(ctx, oid, { amend: true });
    }
    return run(ctx, todo, false);
  }

  if (inProgress) {
    throw new GitError(`error: cherry-pick is already in progress
hint: try "git cherry-pick (--continue | --skip | --abort | --quit)"
fatal: cherry-pick failed`);
  }
  if (!rest.length) {
    throw new GitError('usage: git cherry-pick [--edit] [-n] [-m <parent-number>] [-s] [-x] [--ff]\n                       [-S[<keyid>]] <commit>...\n   or: git cherry-pick (--continue | --skip | --abort | --quit)', 129);
  }
  if (repo.hasGitFile('MERGE_HEAD') || repo.hasGitFile('rebase-merge')) {
    throw new GitError('error: cherry-pick is not possible because you have unmerged files.\nfatal: cherry-pick failed');
  }
  const headOid = await repo.headOid();
  if (!headOid) throw new GitError("error: your current branch appears to be broken");
  const st = await repo.status();
  if (st.staged.length) {
    throw new GitError('error: your local changes would be overwritten by cherry-pick.\nhint: commit your changes or stash them to proceed.\nfatal: cherry-pick failed', 1);
  }
  repo.identity();
  const todo = await expand(repo, rest);
  if (!todo.length) throw new GitError('error: empty commit set passed\nfatal: cherry-pick failed');
  saveTodo(repo, [], headOid);
  return run(ctx, todo, opts.n);
}
