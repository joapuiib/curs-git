// Comprova la disposició del visor del graf: cap commit comparteix columna i fila,
// les arestes connecten fill i pare i el graf de l'exercici de branques es carrega sencer.
import { MemFS } from '../src/memfs.js';
import { Shell } from '../src/shell/shell.js';
import { loadGraph, layoutGraph, findRepoDir, commitChanges } from '../src/graph-data.js';
import { readFileSync } from 'node:fs';

const [,, scriptPath, repo] = process.argv;
const fs = new MemFS();
const io = { write() {}, error() {}, clear() {}, editor: async (_p, c) => c };
const shell = new Shell({ fs, io });
for (const line of readFileSync(scriptPath, 'utf8').split('\n')) {
  if (line.startsWith('@file ')) { const [, d, src] = line.split(/\s+/); fs.writeFileSync(d.replace(/^~/, '/home/alumne'), readFileSync(src)); continue; }
  if (!line.trim() || line.startsWith('#') || line.startsWith('@')) continue;
  await shell.run(line);
}
let fail = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✔' : '✘'} ${msg}`); if (!cond) fail++; };
const dir = findRepoDir(fs, `/home/alumne/${repo}`);
ok(dir === `/home/alumne/${repo}`, `findRepoDir troba ${dir}`);
const g = await loadGraph(fs, dir, '/home/alumne');
const { nodes, edges, width } = layoutGraph(g.order, g.commits);
ok(nodes.size === g.commits.size, `${nodes.size} commits col·locats, amplària ${width}`);
const cells = new Set([...nodes.values()].map((n) => `${n.row}:${n.lane}`));
ok(cells.size === nodes.size, 'cap commit comparteix posició');
ok(edges.every((e) => e.toRow > e.fromRow), 'totes les arestes baixen del fill al pare');
// Una aresta baixa recta per la columna `lane` entre fromRow+1 i toRow: cap commit hi ha d'estar.
const blocked = edges.filter((e) => [...nodes.values()].some((n) => n.lane === e.lane && n.row > e.fromRow && n.row < e.toRow));
ok(blocked.length === 0, `cap aresta travessa un altre commit (${blocked.length})`);
ok(edges.every((e) => e.lane === e.toLane), 'cada aresta arriba al pare per la seua columna');
const merges = [...g.commits.values()].filter((c) => c.parent.length > 1).length;
ok(edges.length === [...g.commits.values()].reduce((n, c) => n + c.parent.length, 0), `${edges.length} arestes (${merges} fusions)`);
ok(g.refs.some((r) => r.kind === 'branch'), `referències: ${g.refs.map((r) => r.name).join(', ')}`);
const changes = await commitChanges(g.repo, g.commits, g.order[g.order.length - 1]);
ok(changes.length > 0 && changes.every((c) => c.type === 'A'), `primer commit: ${changes.map((c) => c.type + ' ' + c.path).join(', ')}`);
process.exit(fail ? 1 : 0);
