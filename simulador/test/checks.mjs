// Executa un escenari i avalua els passos d'un exercici (data-check) després de cada ordre.
import { MemFS } from '../src/memfs.js';
import { Shell } from '../src/shell/shell.js';
import { snapshot, makeHelpers, evaluate } from '../src/checks.js';
import { readFileSync } from 'node:fs';

const [,, scriptPath, mdPath, repo] = process.argv;
const checks = [...readFileSync(mdPath, 'utf8').matchAll(/data-check="([^"]*)"/g)].map((m) => m[1]);
const fs = new MemFS();
const io = { write() {}, error() {}, clear() {}, editor: async (_p, c) => c };
const shell = new Shell({ fs, io });
let next = 0;
for (const line of readFileSync(scriptPath, 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#') || line.startsWith('@')) continue;
  await shell.run(line);
  const h = makeHelpers(await snapshot(fs, `/home/alumne/${repo}`, '/home/alumne'));
  while (next < checks.length && evaluate(checks[next], h)) {
    console.log(`✔ ${String(next + 1).padStart(2)} ${checks[next]}   ← ${line}`);
    next++;
  }
}
console.log(`\n${next}/${checks.length} passos completats`);
if (next < checks.length) console.log('Primer pendent:', checks[next]);
process.exit(next === checks.length ? 0 : 1);
