// Diferències entre fitxers: format unificat i estadístiques (diffstat).

import { diffIndices } from 'node-diff3';
import { ansi } from '../util/ansi.js';

function splitLines(text) {
  if (text === '') return { lines: [], noEol: false };
  const lines = text.split('\n');
  const noEol = lines[lines.length - 1] !== '';
  if (!noEol) lines.pop();
  return { lines, noEol };
}

export function countChanges(oldText, newText) {
  const a = splitLines(oldText).lines;
  const b = splitLines(newText).lines;
  let ins = 0;
  let del = 0;
  for (const d of diffIndices(a, b)) {
    del += d.buffer1[1];
    ins += d.buffer2[1];
  }
  return { ins, del };
}

// Genera els trossos (hunks) d'un diff unificat amb 3 línies de context.
export function unifiedHunks(oldText, newText, context = 3) {
  const A = splitLines(oldText);
  const B = splitLines(newText);
  const a = A.lines;
  const b = B.lines;
  const diffs = diffIndices(a, b).sort((x, y) => x.buffer1[0] - y.buffer1[0]);
  if (!diffs.length) return [];

  // Agrupa canvis propers
  const groups = [];
  for (const d of diffs) {
    const last = groups[groups.length - 1];
    if (last && d.buffer1[0] - (last[last.length - 1].buffer1[0] + last[last.length - 1].buffer1[1]) <= context * 2) last.push(d);
    else groups.push([d]);
  }

  return groups.map((group) => {
    const first = group[0];
    const lastD = group[group.length - 1];
    const aStart = Math.max(0, first.buffer1[0] - context);
    const aEnd = Math.min(a.length, lastD.buffer1[0] + lastD.buffer1[1] + context);
    const offset = first.buffer2[0] - first.buffer1[0];
    const bStart = Math.max(0, aStart + offset);
    const lines = [];
    let ai = aStart;
    let bi = bStart;
    for (const d of group) {
      while (ai < d.buffer1[0]) { lines.push(' ' + a[ai]); ai++; bi++; }
      for (let k = 0; k < d.buffer1[1]; k++) lines.push('-' + a[ai++]);
      if (A.noEol && ai === a.length && d.buffer1[1]) lines.push('\\ No newline at end of file');
      for (let k = 0; k < d.buffer2[1]; k++) lines.push('+' + b[bi++]);
      if (B.noEol && bi === b.length && d.buffer2[1]) lines.push('\\ No newline at end of file');
    }
    while (ai < aEnd) { lines.push(' ' + a[ai]); ai++; bi++; }
    const aLen = aEnd - aStart;
    const bLen = bi - bStart;
    const range = (start, len) => (len === 1 ? `${start + 1}` : `${len === 0 ? start : start + 1},${len}`);
    return { header: `@@ -${range(aStart, aLen)} +${range(bStart, bLen)} @@`, lines };
  });
}

// Escriu un diff unificat d'un fitxer amb colors.
export function formatFileDiff({ path, oldOid, newOid, oldText, newText, mode = '100644' }) {
  const out = [];
  const short = (oid) => (oid ? oid.slice(0, 7) : '0000000');
  out.push(ansi.bold(`diff --git a/${path} b/${path}`));
  if (!oldOid) out.push(ansi.bold(`new file mode ${mode}`));
  if (!newOid) out.push(ansi.bold(`deleted file mode ${mode}`));
  out.push(ansi.bold(`index ${short(oldOid)}..${short(newOid)}${oldOid && newOid ? ' ' + mode : ''}`));
  const hunks = unifiedHunks(oldText, newText);
  if (hunks.length) {
    out.push(ansi.bold(oldOid ? `--- a/${path}` : '--- /dev/null'));
    out.push(ansi.bold(newOid ? `+++ b/${path}` : '+++ /dev/null'));
  }
  for (const h of hunks) {
    out.push(ansi.cyan(h.header));
    for (const l of h.lines) {
      if (l[0] === '+') out.push(ansi.green(l));
      else if (l[0] === '-') out.push(ansi.red(l));
      else out.push(l);
    }
  }
  return out.join('\n') + '\n';
}

// Diffstat com el que mostra `git merge` o `git commit`.
export function formatDiffStat(entries) {
  if (!entries.length) return '';
  const width = Math.max(...entries.map((e) => e.path.length));
  const maxChanges = Math.max(...entries.map((e) => e.ins + e.del));
  const countWidth = String(maxChanges).length;
  const out = [];
  let ins = 0;
  let del = 0;
  for (const e of entries) {
    ins += e.ins;
    del += e.del;
    const scale = maxChanges > 40 ? 40 / maxChanges : 1;
    const plus = '+'.repeat(Math.round(e.ins * scale));
    const minus = '-'.repeat(Math.round(e.del * scale));
    out.push(` ${e.path.padEnd(width)} | ${String(e.ins + e.del).padStart(countWidth)} ${ansi.green(plus)}${ansi.red(minus)}`);
  }
  let summary = ` ${entries.length} file${entries.length === 1 ? '' : 's'} changed`;
  if (ins) summary += `, ${ins} insertion${ins === 1 ? '' : 's'}(+)`;
  if (del) summary += `, ${del} deletion${del === 1 ? '' : 's'}(-)`;
  if (!ins && !del) summary += ', 0 insertions(+), 0 deletions(-)';
  out.push(summary);
  for (const e of entries) {
    if (e.created) out.push(` create mode ${e.mode || '100644'} ${e.path}`);
    if (e.deleted) out.push(` delete mode ${e.mode || '100644'} ${e.path}`);
  }
  return out.join('\n') + '\n';
}

// Calcula les estadístiques entre dos arbres.
export async function treeDiffStat(repo, fromMap, toMap) {
  const entries = [];
  const paths = [...new Set([...fromMap.keys(), ...toMap.keys()])].sort();
  for (const p of paths) {
    const f = fromMap.get(p);
    const t = toMap.get(p);
    if (f && t && f.oid === t.oid) continue;
    const oldText = f ? await repo.readBlobText(f.oid) : '';
    const newText = t ? await repo.readBlobText(t.oid) : '';
    entries.push({ path: p, ...countChanges(oldText, newText), created: !f, deleted: !t });
  }
  return formatDiffStat(entries);
}
