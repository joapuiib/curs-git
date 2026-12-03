// Comprova els punts de control: guarda'n un per pas, torna a diversos passos i
// repeteix l'escenari des d'allí fins al final.
import { MemFS } from '../src/memfs.js';
import { Shell } from '../src/shell/shell.js';
import { buildHelpers, parseRepos, evaluate } from '../src/checks.js';
import { Checkpoints } from '../src/checkpoints.js';
import { readFileSync } from 'node:fs';

const [,, scriptPath, mdPath, repo] = process.argv;
const md = readFileSync(mdPath, 'utf8');
const checks = [...md.matchAll(/data-check="([^"]*)"/g)].map((m) => m[1]);
const raw = readFileSync(scriptPath, 'utf8').split('\n');
const lines = raw.filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('@'));
// @file <destí> <fitxer local>: fitxers que es copien abans de començar
const seed = raw.filter((l) => l.startsWith('@file ')).map((l) => l.split(/\s+/).slice(1));
const home = '/home/alumne';
const dir = ((md.match(/data-repo="([^"]*)"/) || [])[1] || `~/${repo}`).replace(/^~/, home);
// Repositoris addicionals de l'exercici (clon, remot...): també es guarden en els punts de control.
const extra = parseRepos((md.match(/data-repos="([^"]*)"/) || [])[1], home);
const dirs = [dir, ...extra.map(([, p]) => p)];
const treeOf = (f) => JSON.stringify(dirs.map((d) => f.exportTree(d)));
const io = { write() {}, error() {}, clear() {}, editor: async (_p, c) => c };

// Executa les línies des de `from` i marca els passos des de `next`.
async function play(fs, shell, cps, from, next, doneAt) {
  for (let i = from; i < lines.length; i++) {
    await shell.run(lines[i]);
    const h = await buildHelpers(fs, home, dir, extra);
    while (next < checks.length && evaluate(checks[next], h)) {
      cps.save(String(next), fs, dirs, shell.cwd);
      if (doneAt) doneAt[next] = i;
      next++;
    }
  }
  return next;
}

let fail = false;
const fs = new MemFS();
const shell = new Shell({ fs, io });
for (const [dest, src] of seed) fs.writeFileSync(dest.replace(/^~/, home), readFileSync(src));
let cps = new Checkpoints();
const doneAt = [];
const total = await play(fs, shell, cps, 0, 0, doneAt);
const size = JSON.stringify(cps).length;
console.log(`Escenari complet: ${total}/${checks.length} passos, ${Object.keys(cps.blobs).length} fitxers únics, ${(size / 1024).toFixed(0)} KB`);
if (total !== checks.length) fail = true;

// Sobreviu a la serialització (com en localStorage)
cps = new Checkpoints(JSON.parse(JSON.stringify(cps)));
const finalTree = treeOf(fs);

for (const k of [...new Set([0, 5, 18, 30, 44, checks.length - 1])].filter((k) => k < checks.length)) {
  const f = MemFS.fromJSON(fs.toJSON());
  const sh = new Shell({ fs: f, io });
  const c = new Checkpoints(JSON.parse(JSON.stringify(cps)));
  sh.cwd = c.restore(String(k), f, dir);
  const keep = checks.slice(0, k + 1).map((_, i) => String(i));
  c.keepOnly(keep);
  const n = await play(f, sh, c, doneAt[k] + 1, k + 1);
  const same = treeOf(f) === finalTree;
  const ok = n === checks.length;
  console.log(`${ok ? '✔' : '✘'} torna al pas ${k + 1} i completa ${n}/${checks.length}${same ? ' (mateix arbre final)' : ''}`);
  if (!ok) fail = true;
}

// Un pas sense repositori: tornar-hi l'esborra.
const g = MemFS.fromJSON(fs.toJSON());
const empty = new Checkpoints();
empty.save('x', g, `${home}/no-existeix`, home);
g.mkdirSync(`${home}/no-existeix`);
empty.restore('x', g, `${home}/no-existeix`);
console.log(`${g.exists(`${home}/no-existeix`) ? '✘' : '✔'} tornar a un pas sense directori l'esborra`);
if (g.exists(`${home}/no-existeix`)) fail = true;

// keepOnly allibera el contingut que ja no s'usa
const c2 = new Checkpoints(JSON.parse(JSON.stringify(cps)));
c2.keepOnly(['0']);
const before = Object.keys(cps.blobs).length;
const after = Object.keys(c2.blobs).length;
console.log(`${after < before ? '✔' : '✘'} keepOnly: ${before} → ${after} fitxers`);
if (after >= before) fail = true;

process.exit(fail ? 1 : 0);
