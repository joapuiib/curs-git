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
const shell = new Shell({ fs, io });
for (const line of script.split('\n')) {
  if (!line.trim()) continue;
  if (line.startsWith('@editor ')) { editorQueue.push(line.slice(8)); continue; }
  if (line.startsWith('##')) { console.log('\n' + line); continue; }
  process.stdout.write(stripAnsi(shell.prompt()) + line + '\n');
  await shell.run(line);
}
