// Comprovacions de l'estat del repositori per marcar els passos dels exercicis.
//
// Cada pas porta una expressió JavaScript que s'avalua amb les funcions de `helpers`.
// Exemple: <i data-check="onBranch('musica') && ahead('musica', 'main') >= 1"></i>
//
// Un exercici pot comprovar més repositoris (data-repos="clone=~/b3_clone;github=/srv/..."):
// les seues funcions s'usen amb el nom davant, per exemple clone.onBranch('main').

import * as git from 'isomorphic-git';
import { Repo } from './git/repo.js';
import { allRemoteRefs, upstreamOf } from './git/remote.js';
import { normalize } from './memfs.js';

// Captura l'estat del repositori de `dir` (ruta absoluta) per avaluar les comprovacions.
// Un directori sense .git però amb HEAD i objects és un repositori --bare (un remot).
export async function snapshot(fs, dir, home) {
  const bare = !fs.isDir(`${dir}/.git`) && fs.isFile(`${dir}/HEAD`) && fs.isDir(`${dir}/objects`);
  const snap = { dir, exists: fs.isDir(dir), isRepo: fs.isDir(`${dir}/.git`) || bare, bare, fs };
  if (!snap.isRepo) return snap;
  const repo = new Repo(fs, dir, home);
  if (bare) repo.gitdir = dir;
  snap.repo = repo;
  snap.head = repo.head();
  snap.headOid = await repo.headOid();
  snap.branches = new Map();
  for (const b of await repo.listBranches()) snap.branches.set(b, await repo.branchOid(b));
  snap.tags = new Map();
  snap.tagMessages = new Map();
  for (const t of await repo.listTags()) {
    snap.tags.set(t, await repo.resolve(`refs/tags/${t}`));
    try {
      const obj = await git.readObject({ ...repo.opts, oid: await git.resolveRef({ ...repo.opts, ref: `refs/tags/${t}` }) });
      if (obj.type === 'tag') snap.tagMessages.set(t, obj.object.message.trim());
    } catch {
      /* etiqueta trencada */
    }
  }
  snap.remoteRefs = new Map();
  if (!bare) for (const r of await allRemoteRefs(repo)) snap.remoteRefs.set(r.name, r.oid);
  const tips = [...snap.branches.values(), ...snap.tags.values(), ...snap.remoteRefs.values(), snap.headOid].filter(Boolean);
  snap.commits = await repo.collect(tips);
  snap.trees = new Map();
  for (const [oid, c] of snap.commits) snap.trees.set(oid, await repo.treeMap(c.tree));
  if (!bare) {
    snap.status = await repo.status();
    snap.ignored = new Set();
    for (const p of repo.workdirFiles()) if (await repo.isIgnored(p)) snap.ignored.add(p);
    snap.conflicts = repo.conflicts();
  } else {
    snap.status = { staged: [], unstaged: [], untracked: [], index: new Map() };
    snap.ignored = new Set();
    snap.conflicts = [];
  }
  snap.merging = repo.hasGitFile('MERGE_HEAD');
  snap.rebasing = repo.hasGitFile('rebase-merge');
  snap.config = (k) => repo.config(k);
  snap.upstream = (b) => upstreamOf(repo, b);
  return snap;
}

// Interpreta data-repos: "clone=~/b3_clone;github=/srv/..." → [[nom, ruta absoluta], ...]
export function parseRepos(spec, home) {
  if (!spec) return [];
  return spec.split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
    const [name, path] = p.split('=').map((x) => x.trim());
    return [name, normalize(path.replace(/^~/, home))];
  });
}

// Funcions per avaluar les comprovacions: les del repositori principal i, amb el seu nom,
// les dels altres repositoris de l'exercici.
export async function buildHelpers(fs, home, dir, extra = []) {
  const helpers = makeHelpers(await snapshot(fs, dir, home));
  for (const [name, path] of extra) helpers[name] = makeHelpers(await snapshot(fs, path, home));
  return helpers;
}

const dec = new TextDecoder();

export function makeHelpers(snap) {
  const fs = snap.fs;
  const abs = (p) => `${snap.dir}/${p}`;
  const resolve = (ref = 'HEAD') => {
    if (!snap.isRepo) return null;
    if (ref === 'HEAD') return snap.headOid;
    if (snap.branches.has(ref)) return snap.branches.get(ref);
    if (snap.tags.has(ref)) return snap.tags.get(ref);
    if (snap.remoteRefs.has(ref)) return snap.remoteRefs.get(ref);
    const m = ref.match(/^(.*)~(\d+)$/);
    if (m) {
      let oid = resolve(m[1]);
      for (let i = 0; i < Number(m[2]) && oid; i++) oid = snap.commits.get(oid)?.parent[0] || null;
      return oid;
    }
    for (const oid of snap.commits.keys()) if (oid.startsWith(ref) && ref.length >= 4) return oid;
    return null;
  };
  const ancestors = (oid) => {
    const seen = new Set();
    const stack = oid ? [oid] : [];
    while (stack.length) {
      const o = stack.pop();
      if (seen.has(o) || !snap.commits.has(o)) continue;
      seen.add(o);
      stack.push(...snap.commits.get(o).parent);
    }
    return seen;
  };
  const commitOf = (ref) => snap.commits.get(resolve(ref));
  const tree = (ref) => snap.trees.get(resolve(ref)) || new Map();
  const blobText = (ref, path) => {
    // El contingut dels blobs no es precarrega: es llig directament dels objectes solts.
    const e = tree(ref).get(path);
    return e ? e.oid : null;
  };

  const h = {
    // Directoris i fitxers del directori de treball (rutes relatives al repositori)
    exists: () => snap.exists,
    repo: () => snap.isRepo,
    dir: (p) => fs.isDir(abs(p)),
    file: (p) => fs.isFile(abs(p)),
    content: (p) => (fs.isFile(abs(p)) ? dec.decode(fs.readFileSync(abs(p))) : ''),
    contains: (p, text) => h.content(p).includes(text),
    lines: (p) => h.content(p).split('\n').filter((l) => l.trim()).length,
    files: (pattern) => {
      if (!snap.exists) return [];
      const re = new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '.') + '$');
      return snap.isRepo ? snap.repo.workdirFiles().filter((p) => re.test(p)) : [];
    },

    // Estat de l'índex i del directori de treball
    clean: () => snap.isRepo && !snap.status.staged.length && !snap.status.unstaged.length && !snap.status.untracked.length && !snap.conflicts.length,
    staged: (p) => snap.isRepo && snap.status.staged.some((s) => !p || s.path === p),
    modified: (p) => snap.isRepo && snap.status.unstaged.some((s) => !p || s.path === p),
    untracked: (p) => snap.isRepo && snap.status.untracked.some((s) => !p || s === p || s.startsWith(p + '/')),
    // El fitxer té canvis sense confirmar (preparats o no) o és nou
    dirty: (p) => snap.isRepo && (snap.status.unstaged.some((s) => s.path === p) || snap.status.staged.some((s) => s.path === p) || snap.status.untracked.some((s) => s === p)),
    tracked: (p) => snap.isRepo && snap.status.index.has(p),
    ignored: (p) => snap.isRepo && [...snap.ignored].some((s) => s === p || s.startsWith(p + '/')),
    conflict: (p) => snap.isRepo && snap.conflicts.some((c) => !p || c.path === p),
    merging: () => snap.isRepo && snap.merging,
    rebasing: () => snap.isRepo && snap.rebasing,
    config: (k) => (snap.isRepo ? snap.config(k) : undefined),

    // Remots
    remoteUrl: (name) => (snap.isRepo ? snap.config(`remote.${name}.url`) : undefined),
    // El remot `name` apunta al repositori de GitHub `owner/repo` (amb https o ssh)
    remoteIs: (name, full) => {
      const url = h.remoteUrl(name) || '';
      const m = url.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
      return !!m && `${m[1]}/${m[2]}` === full;
    },
    // Branca remota associada: upstream('main') === 'origin/main'
    upstream: (b) => (snap.isRepo && !snap.bare ? snap.upstream(b)?.name || null : null),
    remoteBranch: (name) => snap.isRepo && snap.remoteRefs.has(name),

    // Branques i referències
    head: () => (snap.isRepo ? snap.head.branch : null),
    onBranch: (name) => snap.isRepo && snap.head.branch === name && !snap.rebasing,
    detached: () => snap.isRepo && !snap.head.symbolic,
    branch: (name) => snap.isRepo && snap.branches.has(name),
    branches: () => (snap.isRepo ? [...snap.branches.keys()] : []),
    tag: (name) => snap.isRepo && snap.tags.has(name),
    // Missatge d'una etiqueta anotada ('' si és lleugera o no existeix)
    tagMessage: (name) => (snap.isRepo && snap.tagMessages.get(name)) || '',
    oid: (ref) => resolve(ref),
    same: (a, b) => !!resolve(a) && resolve(a) === resolve(b),

    // Història
    commits: (ref = 'HEAD') => ancestors(resolve(ref)).size,
    ahead: (a, b) => {
      const A = ancestors(resolve(a));
      const B = ancestors(resolve(b));
      return [...A].filter((o) => !B.has(o)).length;
    },
    // `a` conté `b` (b és avantpassat de a)
    includes: (a, b) => !!resolve(b) && ancestors(resolve(a)).has(resolve(b)),
    isMerge: (ref = 'HEAD') => (commitOf(ref)?.parent.length || 0) > 1,
    parents: (ref = 'HEAD') => commitOf(ref)?.parent.length || 0,
    message: (ref = 'HEAD') => commitOf(ref)?.message.trim() || '',
    // Nombre de commits de fusió entre els avantpassats de `ref`
    merges: (ref = 'HEAD') => [...ancestors(resolve(ref))].filter((o) => snap.commits.get(o).parent.length > 1).length,
    // `ref` és lineal respecte de `base`: cap fusió entre tots dos
    linear: (ref, base) => {
      const B = ancestors(resolve(base));
      return [...ancestors(resolve(ref))].filter((o) => !B.has(o)).every((o) => snap.commits.get(o).parent.length < 2);
    },
    inTree: (ref, p) => tree(ref).has(p),
    // El commit `ref` modifica `p` respecte del primer pare
    changes: (ref, p) => {
      const c = commitOf(ref);
      if (!c) return false;
      const cur = tree(ref).get(p);
      const par = c.parent[0] ? snap.trees.get(c.parent[0])?.get(p) : null;
      return (cur ? cur.oid : null) !== (par ? par.oid : null);
    },
    // Algun commit de `ref` que no és en `base` modifica `p`
    changedSince: (ref, base, p) => {
      const B = ancestors(resolve(base));
      return [...ancestors(resolve(ref))].filter((o) => !B.has(o)).some((o) => h.changes(o, p));
    },
    // Algun commit en tota la història té exactament els fitxers `paths` modificats
    commitWith: (...paths) => [...snap.commits.keys()].some((o) => {
      const c = snap.commits.get(o);
      if (c.parent.length > 1) return false;
      const cur = snap.trees.get(o);
      const par = c.parent[0] ? snap.trees.get(c.parent[0]) : new Map();
      const changed = [...new Set([...cur.keys(), ...par.keys()])].filter((p) => cur.get(p)?.oid !== par.get(p)?.oid);
      return changed.length === paths.length && paths.every((p) => changed.includes(p));
    }),
    blob: blobText,
  };
  return h;
}

export function evaluate(expr, helpers) {
  try {
    const fn = new Function(...Object.keys(helpers), `"use strict"; return (${expr});`);
    return !!fn(...Object.values(helpers));
  } catch (e) {
    console.warn('[gitsim] error en la comprovació', expr, e);
    return false;
  }
}
