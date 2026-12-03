// Executa un escenari i avalua els passos d'un exercici (data-check) després de cada ordre.
// Els repositoris es lligen de l'element .gitsim de l'exercici (data-repo i data-repos).
import { MemFS } from '../src/memfs.js';
import { Shell } from '../src/shell/shell.js';
import { buildHelpers, parseRepos, evaluate } from '../src/checks.js';
import { readFileSync } from 'node:fs';

const [,, scriptPath, mdPath, repoArg] = process.argv;
const md = readFileSync(mdPath, 'utf8');
const HOME = '/home/alumne';
const checks = [...md.matchAll(/data-check="([^"]*)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
const repo = (md.match(/data-repo="([^"]*)"/) || [])[1] || `~/${repoArg}`;
const extra = parseRepos((md.match(/data-repos="([^"]*)"/) || [])[1], HOME);
const dir = repo.replace(/^~/, HOME);
const fs = new MemFS();
const io = { write() {}, error() {}, clear() {}, editor: async (_p, c) => c };
const shell = new Shell({ fs, io });
let next = 0;
for (const line of readFileSync(scriptPath, 'utf8').split('\n')) {
  if (line.startsWith('@file ')) { const [, dest, src] = line.split(/\s+/); fs.writeFileSync(dest.replace(/^~/, HOME), readFileSync(src)); continue; }
  if (!line.trim() || line.startsWith('#') || line.startsWith('@')) continue;
  await shell.run(line);
  const h = await buildHelpers(fs, HOME, dir, extra);
  while (next < checks.length && evaluate(checks[next], h)) {
    console.log(`✔ ${String(next + 1).padStart(2)} ${checks[next]}   ← ${line}`);
    next++;
  }
}
console.log(`\n${next}/${checks.length} passos completats`);
if (next < checks.length) console.log('Primer pendent:', checks[next]);
process.exit(next === checks.length ? 0 : 1);
