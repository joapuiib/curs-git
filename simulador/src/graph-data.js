// Dades i disposició del visor del graf de commits (sense DOM: es pot provar amb Node).

import * as git from 'isomorphic-git';
import { Repo, subjectOf } from './git/repo.js';
import { topoOrder } from './git/graph.js';
import { allRemoteRefs } from './git/remote.js';

// Repositori que conté `path` (el directori de treball o un repositori --bare), o null.
export function findRepoDir(fs, path) {
  let dir = path;
  while (dir) {
    if (fs.isDir(`${dir}/.git`)) return dir;
    if (fs.isFile(`${dir}/HEAD`) && fs.isDir(`${dir}/objects`) && fs.isDir(`${dir}/refs`)) return dir;
    if (dir === '/') break;
    dir = dir.slice(0, dir.lastIndexOf('/')) || '/';
  }
  return null;
}

// Llig els commits i les referències del repositori `dir`.
export async function loadGraph(fs, dir, home) {
  const bare = !fs.isDir(`${dir}/.git`);
  const repo = new Repo(fs, dir, home);
  if (bare) repo.gitdir = dir;
  const head = repo.head();
  const headOid = await repo.headOid();

  // Referències: { name, kind: 'head' | 'branch' | 'remote' | 'tag', oid }
  const refs = [];
  for (const b of await repo.listBranches()) refs.push({ name: b, kind: 'branch', oid: await repo.branchOid(b) });
  if (!bare) {
    for (const r of await allRemoteRefs(repo)) {
      if (r.name.endsWith('/HEAD')) continue;
      refs.push({ name: r.name, kind: 'remote', oid: r.oid });
    }
  }
  for (const t of await repo.listTags()) {
    const oid = await repo.resolve(`refs/tags/${t}`);
    let annotated = false;
    try {
      const obj = await git.readObject({ ...repo.opts, oid: await git.resolveRef({ ...repo.opts, ref: `refs/tags/${t}` }) });
      annotated = obj.type === 'tag';
    } catch {
      /* etiqueta trencada */
    }
    refs.push({ name: t, kind: 'tag', oid, annotated });
  }

  const tips = [...refs.map((r) => r.oid), headOid].filter(Boolean);
  const commits = await repo.collect(tips);
  const order = topoOrder(commits, tips);
  const byOid = new Map();
  for (const r of refs) {
    if (!r.oid) continue;
    if (!byOid.has(r.oid)) byOid.set(r.oid, []);
    byOid.get(r.oid).push(r);
  }
  return {
    repo,
    bare,
    head: { branch: head.branch, symbolic: head.symbolic, oid: headOid },
    refs,
    refsByOid: byOid,
    commits,
    order,
    state: bare ? null : repoState(repo),
  };
}

function repoState(repo) {
  if (repo.hasGitFile('rebase-merge')) return 'REBASING';
  if (repo.hasGitFile('MERGE_HEAD')) return 'MERGING';
  if (repo.hasGitFile('CHERRY_PICK_HEAD')) return 'CHERRY-PICKING';
  return null;
}

// Assigna una columna a cada commit i calcula les arestes.
// Cada aresta va de (fill) a (pare): canvia de columna en la fila següent al fill i
// després baixa recta fins al pare.
export function layoutGraph(order, commits) {
  const lanes = [];
  const nodes = new Map();
  const edges = [];
  let width = 0;
  const freeLane = () => {
    const i = lanes.indexOf(null);
    if (i >= 0) return i;
    lanes.push(null);
    return lanes.length - 1;
  };
  order.forEach((oid, row) => {
    let lane = lanes.indexOf(oid);
    if (lane < 0) lane = freeLane();
    lanes[lane] = null;
    nodes.set(oid, { row, lane });
    const parents = commits.get(oid).parent.filter((p) => commits.has(p));
    parents.forEach((p, i) => {
      let target = lanes.indexOf(p);
      if (target < 0) {
        // El primer pare continua en la mateixa columna; els altres, en una de lliure.
        target = i === 0 && lanes[lane] === null ? lane : freeLane();
        lanes[target] = p;
      }
      edges.push({ from: oid, to: p, lane: target });
    });
    while (lanes.length && lanes[lanes.length - 1] === null) lanes.pop();
    width = Math.max(width, lane + 1, lanes.length);
  });
  for (const e of edges) {
    const a = nodes.get(e.from);
    const b = nodes.get(e.to);
    Object.assign(e, { fromRow: a.row, fromLane: a.lane, toRow: b.row, toLane: b.lane });
  }
  return { nodes, edges, width };
}

// Fitxers que canvia un commit respecte del primer pare: [{ path, type: 'A' | 'M' | 'D' }]
export async function commitChanges(repo, commits, oid) {
  const c = commits.get(oid);
  const cur = await repo.treeMap(c.tree);
  const par = await repo.commitTreeMap(c.parent[0] || null);
  const out = [];
  for (const p of new Set([...cur.keys(), ...par.keys()])) {
    const a = par.get(p);
    const b = cur.get(p);
    if (!a) out.push({ path: p, type: 'A' });
    else if (!b) out.push({ path: p, type: 'D' });
    else if (a.oid !== b.oid) out.push({ path: p, type: 'M' });
  }
  return out.sort((x, y) => x.path.localeCompare(y.path));
}

export { subjectOf };
