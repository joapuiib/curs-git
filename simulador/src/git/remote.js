// Repositoris remots simulats.
//
// «GitHub» és un directori del mateix sistema de fitxers (/srv/github.com) amb un repositori
// --bare per a cada repositori remot. Les URL https://github.com/<usuari>/<repo>.git i
// git@github.com:<usuari>/<repo>.git apunten a /srv/github.com/<usuari>/<repo>.git.
// També funcionen els remots locals (una ruta a un altre repositori), com en Git.

import * as git from 'isomorphic-git';
import { GitError } from './repo.js';
import { parseOpts } from './args.js';
import { ansi } from '../util/ansi.js';

export const GITHUB_HOST = 'github.com';
export const GITHUB_ROOT = '/srv/github.com';

const REPO_NOT_FOUND_SSH = `ERROR: Repository not found.
fatal: Could not read from remote repository.

Please make sure you have the correct access rights
and the repository exists.`;

// ---------------------------------------------------------------- URL

// Interpreta una URL o ruta. Torna { url, gitdir, github, owner, name } (sense comprovar que existisca).
export function parseUrl(shell, url, cwd) {
  let m = url.match(/^https?:\/\/(?:[^@/]+@)?([^/]+)\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (!m) m = url.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (m) {
    const [, host, owner, name] = m;
    if (host !== GITHUB_HOST) {
      throw new GitError(url.startsWith('http')
        ? `fatal: unable to access '${url}/': Could not resolve host: ${host}`
        : `ssh: Could not resolve hostname ${host}: Name or service not known\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.`);
    }
    return { url, gitdir: `${GITHUB_ROOT}/${owner}/${name}.git`, github: true, ssh: !url.startsWith('http'), owner, name };
  }
  if (/^[a-z]+:\/\//.test(url) && !url.startsWith('file://')) {
    throw new GitError(`fatal: unable to access '${url}': Unsupported protocol`);
  }
  const path = url.replace(/^file:\/\//, '');
  const abs = shell.resolve(path.startsWith('/') || path.startsWith('~') ? path : `${cwd}/${path}`);
  const gitdir = shell.fs.isDir(`${abs}/.git`) ? `${abs}/.git` : abs;
  return { url, gitdir, github: false, worktree: gitdir !== abs ? abs : null };
}

// Obri el repositori remot. Si no existeix, llança l'error que donaria Git.
export function openRemote(shell, url, cwd) {
  const info = parseUrl(shell, url, cwd);
  const fs = shell.fs;
  const exists = fs.isFile(`${info.gitdir}/HEAD`) && fs.isDir(`${info.gitdir}/objects`);
  if (!exists) {
    if (info.github && info.ssh) throw new GitError(REPO_NOT_FOUND_SSH);
    if (info.github) throw new GitError(`remote: Repository not found.\nfatal: repository '${url.replace(/\/$/, '')}/' not found`);
    throw new GitError(`fatal: '${url}' does not appear to be a git repository
fatal: Could not read from remote repository.

Please make sure you have the correct access rights
and the repository exists.`);
  }
  return new RemoteRepo(fs, info);
}

export class RemoteRepo {
  constructor(fs, info) {
    this.fs = fs;
    this.info = info;
    this.gitdir = info.gitdir;
    this.url = info.url;
  }

  get opts() { return { fs: this.fs, gitdir: this.gitdir }; }

  async heads() {
    const map = new Map();
    for (const b of (await git.listBranches(this.opts)).sort()) {
      map.set(b, await git.resolveRef({ ...this.opts, ref: `refs/heads/${b}` }));
    }
    return map;
  }

  async tags() {
    const map = new Map();
    for (const t of await git.listTags(this.opts)) map.set(t, await git.resolveRef({ ...this.opts, ref: `refs/tags/${t}` }));
    return map;
  }

  headBranch() {
    const raw = this.fs.readFileSync(`${this.gitdir}/HEAD`, 'utf8').trim();
    return raw.startsWith('ref: refs/heads/') ? raw.slice(16) : null;
  }

  setHeadBranch(branch) {
    this.fs.writeFileSync(`${this.gitdir}/HEAD`, `ref: refs/heads/${branch}\n`);
  }

  async writeRef(ref, oid) {
    await git.writeRef({ ...this.opts, ref, value: oid, force: true });
  }

  async deleteRef(ref) {
    await git.deleteRef({ ...this.opts, ref });
  }
}

// ---------------------------------------------------------------- objectes

async function hasObject(fs, gitdir, oid) {
  try {
    await git.readObject({ fs, gitdir, oid, format: 'deflated' });
    return true;
  } catch {
    return false;
  }
}

// Copia els objectes accessibles des de `tips` que falten en el destí. Torna { count, bytes }.
export async function copyObjects(fs, fromGitdir, toGitdir, tips) {
  const stack = [...tips].filter(Boolean);
  const seen = new Set();
  let count = 0;
  let bytes = 0;
  while (stack.length) {
    const oid = stack.pop();
    if (seen.has(oid)) continue;
    seen.add(oid);
    if (await hasObject(fs, toGitdir, oid)) continue; // ja hi és, i també tot el que en depén
    const { type, object } = await git.readObject({ fs, gitdir: fromGitdir, oid, format: 'content' });
    await git.writeObject({ fs, gitdir: toGitdir, type, object, format: 'content' });
    count++;
    bytes += object.length;
    if (type === 'commit') {
      const { commit } = await git.readCommit({ fs, gitdir: fromGitdir, oid });
      stack.push(commit.tree, ...commit.parent);
    } else if (type === 'tree') {
      const { tree } = await git.readTree({ fs, gitdir: fromGitdir, oid });
      for (const e of tree) if (e.type !== 'commit') stack.push(e.oid);
    } else if (type === 'tag') {
      const { tag } = await git.readTag({ fs, gitdir: fromGitdir, oid });
      stack.push(tag.object);
    }
  }
  return { count, bytes };
}

export function humanBytes(n) {
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(2)} KiB`;
  return `${(n / 1024 / 1024).toFixed(2)} MiB`;
}

// ---------------------------------------------------------------- configuració

export function remoteNames(repo) {
  const names = [];
  for (const e of repo.localConfig.read()) {
    if (e.section === 'remote' && e.subsection && !names.includes(e.subsection)) names.push(e.subsection);
  }
  return names;
}

export function remoteUrl(repo, name) {
  return repo.localConfig.get(`remote.${name}.url`);
}

// Branca remota associada (upstream) a una branca local, o null.
export function upstreamOf(repo, branch) {
  if (!branch) return null;
  const remote = repo.localConfig.get(`branch.${branch}.remote`);
  const merge = repo.localConfig.get(`branch.${branch}.merge`);
  if (!remote || !merge) return null;
  const rb = merge.replace(/^refs\/heads\//, '');
  if (remote === '.') return { remote, branch: rb, ref: `refs/heads/${rb}`, name: rb };
  return { remote, branch: rb, ref: `refs/remotes/${remote}/${rb}`, name: `${remote}/${rb}` };
}

export function setUpstream(repo, branch, remote, remoteBranch) {
  repo.localConfig.set(`branch.${branch}.remote`, remote);
  repo.localConfig.set(`branch.${branch}.merge`, `refs/heads/${remoteBranch}`);
}

async function refOid(repo, ref) {
  try {
    return await git.resolveRef({ ...repo.opts, ref });
  } catch {
    return null;
  }
}

// Commits per davant i per darrere de la branca remota associada.
export async function trackingInfo(repo, branch) {
  const up = upstreamOf(repo, branch);
  if (!up) return null;
  const upOid = await refOid(repo, up.ref);
  const localOid = await repo.branchOid(branch);
  if (!upOid) return { ...up, gone: true };
  if (!localOid) return { ...up, ahead: 0, behind: 0 };
  const mine = await repo.collect([localOid]);
  const theirs = await repo.collect([upOid]);
  let ahead = 0;
  let behind = 0;
  for (const o of mine.keys()) if (!theirs.has(o)) ahead++;
  for (const o of theirs.keys()) if (!mine.has(o)) behind++;
  return { ...up, ahead, behind };
}

// Text de `git status` sobre la branca remota associada.
export function trackingStatus(t) {
  const plural = (n) => `${n} commit${n === 1 ? '' : 's'}`;
  if (t.gone) return [`Your branch is based on '${t.name}', but the upstream is gone.`, '  (use "git branch --unset-upstream" to fixup)'];
  if (!t.ahead && !t.behind) return [`Your branch is up to date with '${t.name}'.`];
  if (t.ahead && !t.behind) return [`Your branch is ahead of '${t.name}' by ${plural(t.ahead)}.`, '  (use "git push" to publish your local commits)'];
  if (!t.ahead && t.behind) return [`Your branch is behind '${t.name}' by ${plural(t.behind)}, and can be fast-forwarded.`, '  (use "git pull" to update your local branch)'];
  return [
    `Your branch and '${t.name}' have diverged,`,
    `and have ${t.ahead} and ${t.behind} different commits each, respectively.`,
    '  (use "git pull" if you want to integrate the remote branch with yours)',
  ];
}

// Referències de seguiment d'un remot: Map branca → oid.
export async function remoteTrackingRefs(repo, remote) {
  const map = new Map();
  const base = `${repo.gitdir}/refs/remotes/${remote}`;
  const walk = async (dir, prefix) => {
    if (!repo.fs.isDir(dir)) return;
    for (const n of repo.fs.readdirSync(dir)) {
      const p = `${dir}/${n}`;
      if (repo.fs.isDir(p)) await walk(p, `${prefix}${n}/`);
      else if (`${prefix}${n}` !== 'HEAD') {
        const oid = await refOid(repo, `refs/remotes/${remote}/${prefix}${n}`);
        if (oid) map.set(`${prefix}${n}`, oid);
      }
    }
  };
  await walk(base, '');
  return new Map([...map].sort());
}

// Totes les branques remotes (origin/main, origin/HEAD...) per a llistats i decoracions.
export async function allRemoteRefs(repo) {
  const out = [];
  for (const r of remoteNames(repo)) {
    const headFile = repo.readGitFile(`refs/remotes/${r}/HEAD`);
    const headTarget = headFile && headFile.startsWith('ref: refs/remotes/') ? headFile.trim().slice(18) : null;
    if (headTarget) {
      const oid = await refOid(repo, `refs/remotes/${r}/HEAD`);
      if (oid) out.push({ remote: r, branch: 'HEAD', name: `${r}/HEAD`, oid, symref: headTarget });
    }
    for (const [b, oid] of await remoteTrackingRefs(repo, r)) out.push({ remote: r, branch: b, name: `${r}/${b}`, oid });
  }
  return out;
}

// ---------------------------------------------------------------- fetch

// Columna de resum (" * [new branch]      ") de fetch i push.
function summary(flag, text) {
  return ` ${flag} ${text.padEnd(17)}`;
}

// Porta les branques del remot `name` a refs/remotes/<name>/*. Torna les línies de resum.
export async function fetchRemote(ctx, name, { prune = false, quiet = false } = {}) {
  const { repo, shell } = ctx;
  const url = remoteUrl(repo, name);
  if (!url) {
    throw new GitError(`fatal: '${name}' does not appear to be a git repository
fatal: Could not read from remote repository.

Please make sure you have the correct access rights
and the repository exists.`);
  }
  const remote = openRemote(shell, url, ctx.cwd);
  const heads = await remote.heads();
  const tracking = await remoteTrackingRefs(repo, name);
  const { count, bytes } = await copyObjects(repo.fs, remote.gitdir, repo.gitdir, [...heads.values()]);
  const updates = [];
  for (const [b, oid] of heads) {
    const old = tracking.get(b);
    if (old === oid) continue;
    let line;
    if (!old) line = `${summary('*', '[new branch]')}`;
    else if (await repo.isAncestor(old, oid)) line = `${summary(' ', `${old.slice(0, 7)}..${oid.slice(0, 7)}`)}`;
    else line = `${summary('+', `${old.slice(0, 7)}...${oid.slice(0, 7)}`)}`;
    updates.push({ line, from: b, to: `${name}/${b}`, forced: line.startsWith(' +') });
    await repo.writeRef(`refs/remotes/${name}/${b}`, oid);
  }
  const doPrune = prune || repo.config('fetch.prune') === 'true' || repo.config(`remote.${name}.prune`) === 'true';
  if (doPrune) {
    for (const b of tracking.keys()) {
      if (heads.has(b)) continue;
      await git.deleteRef({ ...repo.opts, ref: `refs/remotes/${name}/${b}` });
      updates.push({ line: summary('-', '[deleted]'), from: '(none)', to: `${name}/${b}` });
    }
  }
  if (!quiet) {
    let out = '';
    if (count) {
      out += `remote: Enumerating objects: ${count}, done.\nremote: Counting objects: 100% (${count}/${count}), done.\n`;
      out += `remote: Total ${count} (delta 0), reused 0 (delta 0), pack-reused 0 (from 0)\n`;
      out += `Unpacking objects: 100% (${count}/${count}), ${humanBytes(bytes)}, done.\n`;
    }
    if (updates.length) {
      const w = Math.max(10, ...updates.map((u) => u.from.length));
      out += `From ${url.replace(/\/+$/, '').replace(/\.git$/, '')}\n`;
      for (const u of updates) out += `${u.line} ${u.from.padEnd(w)} -> ${u.to}${u.forced ? '  (forced update)' : ''}\n`;
    }
    ctx.err(out);
  }
  return { remote, heads, updates };
}

export async function fetch(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['all', 'p', 'prune', 'q', 'quiet', 'v', 'verbose', 'tags'],
    alias: { prune: 'p', quiet: 'q', verbose: 'v' },
  });
  const { repo } = ctx;
  const names = remoteNames(repo);
  let targets;
  if (opts.all) targets = names;
  else if (rest.length) targets = [rest[0]];
  else {
    const up = upstreamOf(repo, repo.head().branch);
    targets = up && up.remote !== '.' ? [up.remote] : names.includes('origin') ? ['origin'] : names.slice(0, 1);
  }
  if (!targets.length) {
    throw new GitError('fatal: No remote repository specified.  Please, specify either a URL or a\nremote name from which new revisions should be fetched.');
  }
  for (const t of targets) await fetchRemote(ctx, t, { prune: opts.p, quiet: opts.q });
  return 0;
}

// ---------------------------------------------------------------- remote

export async function remote(ctx, args) {
  const { repo } = ctx;
  const [sub, ...rest] = args;
  const names = remoteNames(repo);
  const noSuch = (n) => new GitError(`error: No such remote: '${n}'`, 2);

  if (!sub || sub === '-v' || sub === '--verbose') {
    const verbose = sub === '-v' || sub === '--verbose';
    let out = '';
    for (const n of names) {
      if (verbose) {
        const url = remoteUrl(repo, n);
        out += `${n}\t${url} (fetch)\n${n}\t${repo.localConfig.get(`remote.${n}.pushurl`) || url} (push)\n`;
      } else out += `${n}\n`;
    }
    ctx.out(out);
    return 0;
  }

  switch (sub) {
    case 'add': {
      const fetchNow = rest.includes('-f') || rest.includes('--fetch');
      const [name, url] = rest.filter((a) => !a.startsWith('-'));
      if (!name || !url) throw new GitError('usage: git remote add [<options>] <name> <url>', 129);
      if (names.includes(name)) throw new GitError(`error: remote ${name} already exists.`, 3);
      if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new GitError(`fatal: '${name}' is not a valid remote name`);
      repo.localConfig.set(`remote.${name}.url`, url);
      repo.localConfig.set(`remote.${name}.fetch`, `+refs/heads/*:refs/remotes/${name}/*`);
      if (fetchNow) {
        ctx.out(`Updating ${name}\n`);
        await fetchRemote(ctx, name);
      }
      return 0;
    }
    case 'remove': case 'rm': {
      const [name] = rest;
      if (!name) throw new GitError('usage: git remote remove <name>', 129);
      if (!names.includes(name)) throw noSuch(name);
      repo.localConfig.removeSection('remote', name);
      for (const e of repo.localConfig.read()) {
        if (e.section === 'branch' && e.key === 'remote' && e.value === name) {
          repo.localConfig.unset(`branch.${e.subsection}.remote`);
          repo.localConfig.unset(`branch.${e.subsection}.merge`);
        }
      }
      repo.removeGitFile(`refs/remotes/${name}`);
      return 0;
    }
    case 'rename': {
      const [from, to] = rest;
      if (!from || !to) throw new GitError('usage: git remote rename [--[no-]progress] <old> <new>', 129);
      if (!names.includes(from)) throw noSuch(from);
      if (names.includes(to)) throw new GitError(`error: remote ${to} already exists.`, 3);
      const entries = repo.localConfig.read();
      for (const e of entries) {
        if (e.section === 'remote' && e.subsection === from) {
          e.subsection = to;
          if (e.key === 'fetch') e.value = e.value.replace(`refs/remotes/${from}/`, `refs/remotes/${to}/`);
        }
        if (e.section === 'branch' && e.key === 'remote' && e.value === from) e.value = to;
      }
      repo.localConfig.write(entries);
      const refs = await remoteTrackingRefs(repo, from);
      const headFile = repo.readGitFile(`refs/remotes/${from}/HEAD`);
      repo.removeGitFile(`refs/remotes/${from}`);
      for (const [b, oid] of refs) await repo.writeRef(`refs/remotes/${to}/${b}`, oid);
      if (headFile) repo.writeGitFile(`refs/remotes/${to}/HEAD`, headFile.replace(`refs/remotes/${from}/`, `refs/remotes/${to}/`));
      return 0;
    }
    case 'set-url': {
      const pos = rest.filter((a) => !a.startsWith('-'));
      const [name, url] = pos;
      if (!name || !url) throw new GitError('usage: git remote set-url [--push] <name> <newurl> [<oldurl>]', 129);
      if (!names.includes(name)) throw noSuch(name);
      repo.localConfig.set(`remote.${name}.${rest.includes('--push') ? 'pushurl' : 'url'}`, url);
      return 0;
    }
    case 'get-url': {
      const [name] = rest.filter((a) => !a.startsWith('-'));
      if (!names.includes(name)) throw noSuch(name);
      ctx.out(`${remoteUrl(repo, name)}\n`);
      return 0;
    }
    case 'show': {
      const [name] = rest;
      if (!name) return remote(ctx, []);
      if (!names.includes(name)) {
        throw new GitError(`fatal: '${name}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.`);
      }
      const url = remoteUrl(repo, name);
      const r = openRemote(ctx.shell, url, ctx.cwd);
      const heads = await r.heads();
      const tracked = await remoteTrackingRefs(repo, name);
      let out = `* remote ${name}\n  Fetch URL: ${url}\n  Push  URL: ${url}\n`;
      out += `  HEAD branch: ${heads.size ? r.headBranch() || '(unknown)' : '(unknown)'}\n`;
      if (heads.size || tracked.size) {
        const all = [...new Set([...heads.keys(), ...tracked.keys()])].sort();
        const w = Math.max(...all.map((b) => b.length));
        out += `  Remote branch${all.length > 1 ? 'es' : ''}:\n`;
        for (const b of all) {
          const state = !tracked.has(b) ? "new (next fetch will store in remotes/" + name + ")" : !heads.has(b) ? "stale (use 'git remote prune' to remove)" : 'tracked';
          out += `    ${b.padEnd(w)} ${state}\n`;
        }
      }
      const pulls = [];
      const pushes = [];
      for (const b of await repo.listBranches()) {
        const up = upstreamOf(repo, b);
        if (!up || up.remote !== name) continue;
        pulls.push([b, up.branch]);
        const local = await repo.branchOid(b);
        const theirs = heads.get(up.branch);
        let st = 'up to date';
        if (!theirs) st = 'create';
        else if (local !== theirs) {
          const known = await hasObject(repo.fs, repo.gitdir, theirs);
          st = known && (await repo.isAncestor(theirs, local)) ? 'fast-forwardable' : known && (await repo.isAncestor(local, theirs)) ? 'local out of date' : 'local out of date';
        }
        pushes.push([b, up.branch, st]);
      }
      if (pulls.length) {
        const w = Math.max(...pulls.map(([b]) => b.length));
        out += `  Local branch${pulls.length > 1 ? 'es' : ''} configured for 'git pull':\n`;
        for (const [b, rb] of pulls) out += `    ${b.padEnd(w)} merges with remote ${rb}\n`;
        out += `  Local ref${pushes.length > 1 ? 's' : ''} configured for 'git push':\n`;
        for (const [b, rb, st] of pushes) out += `    ${b.padEnd(w)} pushes to ${rb} (${st})\n`;
      }
      ctx.out(out);
      return 0;
    }
    case 'prune': {
      const [name] = rest.filter((a) => !a.startsWith('-'));
      if (!names.includes(name)) throw noSuch(name);
      const r = openRemote(ctx.shell, remoteUrl(repo, name), ctx.cwd);
      const heads = await r.heads();
      const stale = [...(await remoteTrackingRefs(repo, name)).keys()].filter((b) => !heads.has(b));
      if (stale.length) {
        let out = `Pruning ${name}\nURL: ${remoteUrl(repo, name)}\n`;
        for (const b of stale) {
          await git.deleteRef({ ...repo.opts, ref: `refs/remotes/${name}/${b}` });
          out += ` * [pruned] ${name}/${b}\n`;
        }
        ctx.out(out);
      }
      return 0;
    }
    default:
      throw new GitError(`error: unknown subcommand: \`${sub}'\nusage: git remote [-v | --verbose]\n   or: git remote add [-f] <name> <url>\n   or: git remote rename <old> <new>\n   or: git remote remove <name>\n   or: git remote set-url <name> <newurl>\n   or: git remote get-url <name>\n   or: git remote show <name>\n   or: git remote prune <name>`, 129);
  }
}

// ---------------------------------------------------------------- push

const NO_DESTINATION = `fatal: No configured push destination.
Either specify the URL from the command-line or configure a remote repository using

    git remote add <name> <url>

and then push using the remote name

    git push <name>
`;

export async function push(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['u', 'set-upstream', 'f', 'force', 'd', 'delete', 'all', 'tags', 'q', 'quiet', 'v', 'verbose', 'force-with-lease', 'n', 'dry-run'],
    alias: { 'set-upstream': 'u', force: 'f', delete: 'd', quiet: 'q', verbose: 'v', 'dry-run': 'n' },
  });
  const { repo, shell } = ctx;
  const head = repo.head();
  const names = remoteNames(repo);
  const up = upstreamOf(repo, head.branch);

  let remoteName = rest[0];
  if (!remoteName) {
    if (up && up.remote !== '.') remoteName = up.remote;
    else if (!names.length) throw new GitError(NO_DESTINATION);
    else if (!opts.u && !opts.all && !opts.tags && head.branch) {
      if (repo.config('push.autosetupremote') === 'true' && names.includes('origin')) remoteName = 'origin';
      else {
        throw new GitError(`fatal: The current branch ${head.branch} has no upstream branch.
To push the current branch and set the remote as upstream, use

    git push --set-upstream ${names.includes('origin') ? 'origin' : names[0]} ${head.branch}

To have this happen automatically for branches without a tracking
upstream, see 'push.autoSetupRemote' in 'git help config'.
`);
      }
    } else remoteName = names.includes('origin') ? 'origin' : names[0];
  }
  const isNamed = names.includes(remoteName);
  const url = isNamed ? repo.localConfig.get(`remote.${remoteName}.pushurl`) || remoteUrl(repo, remoteName) : remoteName;
  const remote = openRemote(shell, url, ctx.cwd);

  // Referències a publicar: { src, oid, dst, force, del }
  const specs = [];
  const refspecs = rest.slice(1);
  if (opts.all) {
    for (const b of await repo.listBranches()) specs.push({ src: b, dst: b, oid: await repo.branchOid(b) });
  } else if (opts.tags) {
    for (const t of await repo.listTags()) {
      specs.push({ src: t, dst: t, oid: await git.resolveRef({ ...repo.opts, ref: `refs/tags/${t}` }), tag: true });
    }
  } else if (!refspecs.length) {
    if (!head.branch) {
      throw new GitError(`fatal: You are not currently on a branch.
To push the history leading to the current (detached HEAD)
state now, use

    git push ${remoteName} HEAD:<name-of-remote-branch>
`);
    }
    const dst = up && up.remote === remoteName ? up.branch : head.branch;
    if (up && up.remote === remoteName && up.branch !== head.branch && (repo.config('push.default') || 'simple') === 'simple') {
      throw new GitError(`fatal: The upstream branch of your current branch does not match
the name of your current branch.  To push to the upstream branch
on the remote, use

    git push ${remoteName} HEAD:${up.branch}

To push to the branch of the same name on the remote, use

    git push ${remoteName} HEAD

To choose either option permanently, see push.default in 'git help config'.

To avoid automatically configuring an upstream branch when its name
won't match the local branch, see option 'simple' of branch.autoSetupMerge
in 'git help config'.
`);
    }
    specs.push({ src: head.branch, dst, oid: await repo.branchOid(head.branch) });
  } else {
    for (let spec of refspecs) {
      const force = spec.startsWith('+');
      if (force) spec = spec.slice(1);
      if (opts.d) { specs.push({ src: null, dst: spec.replace(/^refs\/heads\//, ''), del: true }); continue; }
      let [src, dst] = spec.includes(':') ? spec.split(':') : [spec, null];
      if (!src) { specs.push({ src: null, dst: dst.replace(/^refs\/heads\//, ''), del: true }); continue; }
      src = src.replace(/^refs\/heads\//, '');
      const isTag = !(await repo.branchOid(src)) && (await repo.listTags()).includes(src);
      if (!dst) dst = src === 'HEAD' ? head.branch : src;
      if (!dst) throw new GitError(`error: The destination you provided is not a full refname (i.e.,\nstarting with "refs/"). We tried to guess what you meant by:\n\n- Looking for a ref that matches 'HEAD' on the remote side.\n\nNeither worked, so we gave up. You must fully qualify the ref.\nhint: Did you mean to create a new branch by pushing to\nhint: 'HEAD:refs/heads/HEAD'?\nerror: failed to push some refs to '${url}'`, 1);
      const oid = isTag ? await git.resolveRef({ ...repo.opts, ref: `refs/tags/${src}` }) : await repo.resolve(src);
      specs.push({ src, dst: dst.replace(/^refs\/heads\//, ''), oid, force, tag: isTag });
    }
  }
  for (const s of specs) {
    if (!s.del && !s.oid) throw new GitError(`error: src refspec ${s.src} does not match any\nerror: failed to push some refs to '${url}'`, 1);
  }

  const heads = await remote.heads();
  const tags = await remote.tags();
  const wasEmpty = heads.size === 0;
  const results = [];
  const toSend = [];
  for (const s of specs) {
    const ref = s.tag ? `refs/tags/${s.dst}` : `refs/heads/${s.dst}`;
    const theirs = s.tag ? tags.get(s.dst) : heads.get(s.dst);
    if (s.del) {
      if (!theirs) {
        results.push({ s, error: `error: unable to delete '${s.dst}': remote ref does not exist` });
        continue;
      }
      results.push({ s, ref, line: `${summary('-', '[deleted]')} ${s.dst}`, apply: 'delete' });
      continue;
    }
    if (theirs === s.oid) { results.push({ s, ref, upToDate: true }); continue; }
    if (!theirs) {
      results.push({ s, ref, line: `${summary('*', s.tag ? '[new tag]' : '[new branch]')} ${s.src} -> ${s.dst}`, apply: 'write', isNew: true });
      toSend.push(s.oid);
      continue;
    }
    // Rebutja la publicació si la branca remota té commits que no són en la local.
    if (remote.info.worktree && remote.headBranch() === s.dst) {
      results.push({ s, ref, line: `${summary('!', '[remote rejected]')} ${s.src} -> ${s.dst} (branch is currently checked out)`, rejected: 'remote' });
      continue;
    }
    const known = await hasObject(repo.fs, repo.gitdir, theirs);
    const ff = known && (await repo.isAncestor(theirs, s.oid));
    if (ff) {
      results.push({ s, ref, line: `${summary(' ', `${theirs.slice(0, 7)}..${s.oid.slice(0, 7)}`)} ${s.src} -> ${s.dst}`, apply: 'write' });
      toSend.push(s.oid);
    } else if (s.force || opts.f || opts['force-with-lease']) {
      results.push({ s, ref, line: `${summary('+', `${theirs.slice(0, 7)}...${s.oid.slice(0, 7)}`)} ${s.src} -> ${s.dst} (forced update)`, apply: 'write' });
      toSend.push(s.oid);
    } else {
      results.push({ s, ref, line: `${summary('!', '[rejected]')} ${s.src} -> ${s.dst} (${known ? 'non-fast-forward' : 'fetch first'})`, rejected: known ? 'nonff' : 'fetch' });
    }
  }

  if (results.every((r) => r.upToDate) && !results.some((r) => r.error)) {
    if (!opts.q) ctx.err('Everything up-to-date\n');
    await setUpstreams(ctx, opts, results, remoteName, isNamed);
    return 0;
  }

  let out = '';
  if (!opts.n) {
    const { count, bytes } = await copyObjects(repo.fs, repo.gitdir, remote.gitdir, toSend);
    if (count && !opts.q) {
      out += `Enumerating objects: ${count}, done.\nCounting objects: 100% (${count}/${count}), done.\n`;
      out += `Writing objects: 100% (${count}/${count}), ${humanBytes(bytes)}, done.\n`;
      out += `Total ${count} (delta 0), reused 0 (delta 0), pack-reused 0 (from 0)\n`;
    }
    for (const r of results) {
      if (r.apply === 'write') await remote.writeRef(r.ref, r.s.oid);
      if (r.apply === 'delete') await remote.deleteRef(r.ref);
      if (isNamed && !r.s.tag && (r.apply || r.upToDate)) {
        const local = `refs/remotes/${remoteName}/${r.s.dst}`;
        if (r.apply === 'delete') { try { await git.deleteRef({ ...repo.opts, ref: local }); } catch { /* no hi era */ } }
        else await repo.writeRef(local, r.s.oid);
      }
    }
    // GitHub pren com a branca per defecte la primera que es publica en un repositori buit.
    const first = results.find((r) => r.apply === 'write' && !r.s.tag);
    if (wasEmpty && first && remote.info.github) remote.setHeadBranch(first.s.dst);
  }

  if (remote.info.github && !opts.q) {
    for (const r of results.filter((x) => x.isNew && !x.s.tag && !wasEmpty)) {
      out += `remote: \nremote: Create a pull request for '${r.s.dst}' on GitHub by visiting:\n`;
      out += `remote:      https://github.com/${remote.info.owner}/${remote.info.name}/pull/new/${r.s.dst}\nremote: \n`;
    }
  }
  const lines = results.filter((r) => r.line && (!r.upToDate || opts.v) && (!opts.q || r.rejected));
  if (lines.length) out += `To ${url}\n` + lines.map((r) => r.line + '\n').join('');
  for (const r of results.filter((x) => x.error)) out += `${r.error}\n`;
  const rejected = results.filter((r) => r.rejected || r.error);
  if (rejected.length) {
    out += `error: failed to push some refs to '${url}'\n`;
    if (rejected.some((r) => r.rejected === 'fetch')) {
      out += ansi.yellow(`hint: Updates were rejected because the remote contains work that you do not
hint: have locally. This is usually caused by another repository pushing to
hint: the same ref. If you want to integrate the remote changes, use
hint: 'git pull' before pushing again.
hint: See the 'Note about fast-forwards' in 'git push --help' for details.`) + '\n';
    } else if (rejected.some((r) => r.rejected === 'nonff')) {
      out += ansi.yellow(`hint: Updates were rejected because the tip of your current branch is behind
hint: its remote counterpart. If you want to integrate the remote changes,
hint: use 'git pull' before pushing again.
hint: See the 'Note about fast-forwards' in 'git push --help' for details.`) + '\n';
    }
  }
  ctx.err(out);
  if (!opts.n) await setUpstreams(ctx, opts, results.filter((r) => !r.rejected && !r.error), remoteName, isNamed);
  return rejected.length ? 1 : 0;
}

async function setUpstreams(ctx, opts, results, remoteName, isNamed) {
  if (!opts.u || !isNamed) return;
  const { repo } = ctx;
  for (const r of results) {
    if (r.s.del || r.s.tag || !(await repo.branchOid(r.s.src))) continue;
    setUpstream(repo, r.s.src, remoteName, r.s.dst);
    if (!opts.q) ctx.out(`branch '${r.s.src}' set up to track '${remoteName}/${r.s.dst}'.\n`);
  }
}

// ---------------------------------------------------------------- pull

export async function pull(ctx, args) {
  const { merge, rebase } = await import('./commands/branch.js');
  const { opts, rest } = parseOpts(args, {
    bool: ['rebase', 'r', 'ff', 'ff-only', 'no-edit', 'edit', 'q', 'quiet', 'v', 'verbose', 'all', 'p', 'prune'],
    alias: { r: 'rebase', quiet: 'q', verbose: 'v', prune: 'p' },
  });
  const { repo } = ctx;
  const head = repo.head();
  if (repo.hasGitFile('MERGE_HEAD')) {
    throw new GitError(`error: Pulling is not possible because you have unmerged files.
hint: Fix them up in the work tree, and then use 'git add/rm <file>'
hint: as appropriate to mark resolution and make a commit.
fatal: Exiting because of an unresolved conflict.`);
  }
  if (repo.hasGitFile('rebase-merge')) throw new GitError('fatal: cannot pull with rebase: You have unstaged changes.\nerror: Please commit or stash them.');
  if (!head.branch) {
    throw new GitError(`You are not currently on a branch.
Please specify which branch you want to merge with.
See git-pull(1) for details.

    git pull <remote> <branch>
`, 1);
  }
  const up = upstreamOf(repo, head.branch);
  let remoteName = rest[0];
  let branchName = rest[1];
  if (!remoteName) {
    if (!up) {
      const names = remoteNames(repo);
      const r = names.includes('origin') ? 'origin' : names[0] || '<remote>';
      throw new GitError(`There is no tracking information for the current branch.
Please specify which branch you want to merge with.
See git-pull(1) for details.

    git pull <remote> <branch>

If you wish to set tracking information for this branch you can do so with:

    git branch --set-upstream-to=${r}/<branch> ${head.branch}
`, 1);
    }
    remoteName = up.remote;
    branchName = up.branch;
  } else if (!branchName) {
    if (up && up.remote === remoteName) branchName = up.branch;
    else {
      throw new GitError(`You asked to pull from the remote '${remoteName}', but did not specify
a branch. Because this is not the default configured remote
for your current branch, you must specify a branch on the command line.`, 1);
    }
  }
  if (!remoteNames(repo).includes(remoteName)) {
    throw new GitError(`fatal: '${remoteName}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.`);
  }
  const { heads, remote } = await fetchRemote(ctx, remoteName, { prune: opts.p, quiet: opts.q });
  if (!heads.has(branchName)) {
    if (rest[1]) throw new GitError(`fatal: couldn't find remote ref ${branchName}`, 1);
    throw new GitError(`Your configuration specifies to merge with the ref 'refs/heads/${branchName}'
from the remote, but no such ref was fetched.`, 1);
  }
  const target = `${remoteName}/${branchName}`;
  const theirs = heads.get(branchName);
  const ours = await repo.headOid();

  const cfgRebase = repo.config(`branch.${head.branch}.rebase`) ?? repo.config('pull.rebase');
  const cfgFF = repo.config('pull.ff');
  let mode;
  if (opts.rebase === true) mode = 'rebase';
  else if (opts.rebase === false) mode = 'merge';
  else if (opts['ff-only']) mode = 'ff-only';
  else if (cfgRebase !== undefined && cfgRebase !== 'false') mode = 'rebase';
  else if (cfgFF === 'only') mode = 'ff-only';
  else if (cfgRebase === 'false' || opts.ff !== undefined || cfgFF !== undefined) mode = 'merge';
  else mode = 'unset';

  if (!ours || ours === theirs || (await repo.isAncestor(theirs, ours))) {
    if (!ours) return merge(ctx, [target]);
    if (!opts.q) ctx.out('Already up to date.\n');
    return 0;
  }
  const canFF = await repo.isAncestor(ours, theirs);
  if (mode === 'rebase') return rebase(ctx, [target]);
  if (canFF && opts.ff !== false) return merge(ctx, ['--ff-only', target]);
  if (mode === 'ff-only') {
    throw new GitError('hint: Diverging branches can\'t be fast-forwarded, you need to either:\nhint:\nhint: \tgit merge --no-ff\nhint:\nhint: or:\nhint:\nhint: \tgit rebase\nhint:\nhint: Disable this message with "git config set advice.diverging false"\nfatal: Not possible to fast-forward, aborting.');
  }
  if (mode === 'unset') {
    throw new GitError(ansi.yellow(`hint: You have divergent branches and need to specify how to reconcile them.
hint: You can do so by running one of the following commands sometime before
hint: your next pull:
hint:
hint:   git config pull.rebase false  # merge
hint:   git config pull.rebase true   # rebase
hint:   git config pull.ff only       # fast-forward only
hint:
hint: You can replace "git config" with "git config --global" to set a default
hint: preference for all repositories. You can also pass --rebase, --no-rebase,
hint: or --ff-only on the command line to override the configured default per
hint: invocation.`) + '\nfatal: Need to specify how to reconcile divergent branches.');
  }
  const mergeArgs = [];
  if (opts.ff === false) mergeArgs.push('--no-ff');
  if (opts['no-edit']) mergeArgs.push('--no-edit');
  const where = remote.info.github ? remote.url.replace(/\.git$/, '') : remote.url;
  return merge(ctx, [...mergeArgs, target], { message: `Merge branch '${branchName}' of ${where}` });
}

// ---------------------------------------------------------------- clone

export async function clone(ctx, args) {
  const { opts, rest } = parseOpts(args, {
    bool: ['q', 'quiet', 'bare'],
    value: ['b', 'branch', 'o', 'origin'],
    alias: { quiet: 'q', branch: 'b', origin: 'o' },
  });
  const { shell } = ctx;
  const [url, dirArg] = rest;
  if (!url) throw new GitError('fatal: You must specify a repository to clone.\n\nusage: git clone [<options>] [--] <repo> [<dir>]', 129);
  const remote = openRemote(shell, url, ctx.cwd);
  const base = url.replace(/\/+$/, '').replace(/\.git$/, '').split(/[/:]/).pop() + (opts.bare ? '.git' : '');
  const dirName = dirArg || base;
  const dir = shell.resolve(dirName.startsWith('/') || dirName.startsWith('~') ? dirName : `${ctx.cwd}/${dirName}`);
  if (shell.fs.exists(dir) && (!shell.fs.isDir(dir) || shell.fs.readdirSync(dir).length)) {
    throw new GitError(`fatal: destination path '${dirName}' already exists and is not an empty directory.`);
  }
  const originName = opts.o ? opts.o[0] : 'origin';
  const heads = await remote.heads();
  const remoteHead = remote.headBranch();
  const wanted = opts.b ? opts.b[0] : (heads.has(remoteHead) ? remoteHead : [...heads.keys()][0]);
  if (opts.b && !heads.has(wanted)) {
    throw new GitError(`fatal: Remote branch ${wanted} not found in upstream ${originName}`);
  }

  if (!opts.q) ctx.err(`Cloning into ${opts.bare ? 'bare repository ' : ''}'${dirName}'...\n`);
  const fs = shell.fs;
  fs.mkdirSync(dir, true);
  const gitdir = opts.bare ? dir : `${dir}/.git`;
  await git.init({ fs, dir: opts.bare ? undefined : dir, gitdir, bare: !!opts.bare, defaultBranch: wanted || remoteHead || 'main' });
  const { count, bytes } = await copyObjects(fs, remote.gitdir, gitdir, [...heads.values()]);
  if (count && !opts.q) {
    ctx.err(`remote: Enumerating objects: ${count}, done.\nremote: Counting objects: 100% (${count}/${count}), done.\n` +
      `remote: Total ${count} (delta 0), reused 0 (delta 0), pack-reused 0 (from 0)\n` +
      `Receiving objects: 100% (${count}/${count}), ${humanBytes(bytes)}, done.\n`);
  }
  if (!heads.size && !opts.q) ctx.err('warning: You appear to have cloned an empty repository.\n');

  const { Repo } = await import('./repo.js');
  if (opts.bare) {
    for (const [b, oid] of heads) await git.writeRef({ fs, gitdir, ref: `refs/heads/${b}`, value: oid, force: true });
    if (wanted) fs.writeFileSync(`${gitdir}/HEAD`, `ref: refs/heads/${wanted}\n`);
    return 0;
  }
  const repo = new Repo(fs, dir, shell.env.HOME);
  // Els remots locals es guarden amb la ruta absoluta, com fa Git.
  const savedUrl = remote.info.github || /^[a-z]+:\/\//.test(url) ? url : remote.info.worktree || remote.gitdir;
  repo.localConfig.set(`remote.${originName}.url`, savedUrl);
  repo.localConfig.set(`remote.${originName}.fetch`, `+refs/heads/*:refs/remotes/${originName}/*`);
  for (const [b, oid] of heads) await repo.writeRef(`refs/remotes/${originName}/${b}`, oid);
  if (heads.size && remoteHead && heads.has(remoteHead)) {
    repo.writeGitFile(`refs/remotes/${originName}/HEAD`, `ref: refs/remotes/${originName}/${remoteHead}\n`);
  }
  if (wanted && heads.has(wanted)) {
    const oid = heads.get(wanted);
    await repo.writeRef(`refs/heads/${wanted}`, oid);
    repo.setHeadSymbolic(wanted);
    setUpstream(repo, wanted, originName, wanted);
    await repo.checkoutTree(new Map(), await repo.commitTreeMap(oid), { force: true });
  } else {
    // Repositori buit: la branca per defecte ja queda associada a la remota.
    const b = remoteHead || 'main';
    repo.setHeadSymbolic(b);
    setUpstream(repo, b, originName, b);
  }
  return 0;
}

// ---------------------------------------------------------------- ls-remote

export async function lsRemote(ctx, args) {
  const { repo, shell } = ctx;
  const pos = args.filter((a) => !a.startsWith('-'));
  const headsOnly = args.includes('--heads') || args.includes('-h') || args.includes('--branches') || args.includes('-b');
  let target = pos[0];
  if (!target) {
    if (!repo) throw new GitError('fatal: No remote configured to list refs from.');
    const up = upstreamOf(repo, repo.head().branch);
    const names = remoteNames(repo);
    target = up ? up.remote : names.includes('origin') ? 'origin' : names[0];
    if (!target) throw new GitError('fatal: No remote configured to list refs from.');
    ctx.err(`From ${remoteUrl(repo, target)}\n`);
  }
  const url = repo && remoteNames(repo).includes(target) ? remoteUrl(repo, target) : target;
  const remote = openRemote(shell, url, ctx.cwd);
  const heads = await remote.heads();
  let out = '';
  const hb = remote.headBranch();
  if (!headsOnly && hb && heads.has(hb)) out += `${heads.get(hb)}\tHEAD\n`;
  for (const [b, oid] of heads) out += `${oid}\trefs/heads/${b}\n`;
  if (!headsOnly) for (const [t, oid] of await remote.tags()) out += `${oid}\trefs/tags/${t}\n`;
  ctx.out(out);
  return 0;
}
