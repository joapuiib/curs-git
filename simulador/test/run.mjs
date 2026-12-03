// Executa una seqüència d'ordres contra el simulador i mostra l'eixida (sense colors).
import { MemFS } from '../src/memfs.js';
import { Shell, stripAnsi } from '../src/shell/shell.js';
import { readFileSync } from 'node:fs';

const script = readFileSync(process.argv[2], 'utf8');
const fs = new MemFS();
const editorQueue = [];
const io = {
  write: (t) => process.stdout.write(stripAnsi(t)),
  error: (t) => process.stdout.write(stripAnsi(t)),
  clear: () => {},
  editor: async (path, content) => {
    const next = editorQueue.shift();
    process.stdout.write(`[editor ${path}]\n`);
    if (next === undefined) return content;
    if (next === '__CANCEL__') return null;
    return next.replace(/\\n/g, '\n');
  },
};
// Un error intern del simulador (no un error de Git) fa fallar l'escenari.
let internalErrors = 0;
const logError = console.error;
console.error = (...a) => { internalErrors++; logError(...a); };
const shell = new Shell({ fs, io });
for (const line of script.split('\n')) {
  if (!line.trim()) continue;
  if (line.startsWith('@editor ')) { editorQueue.push(line.slice(8)); continue; }
  // @file <destí> <fitxer local>: copia un fitxer en el sistema de fitxers simulat
  if (line.startsWith('@file ')) { const [, dest, src] = line.split(/\s+/); fs.writeFileSync(dest.replace(/^~/, '/home/alumne'), readFileSync(new URL(src, `file://${process.cwd()}/`))); continue; }
  if (line.startsWith('##')) { console.log('\n' + line); continue; }
  process.stdout.write(stripAnsi(shell.prompt()) + line + '\n');
  await shell.run(line);
}
if (internalErrors) { logError(`\n${internalErrors} errors interns del simulador`); process.exit(1); }
