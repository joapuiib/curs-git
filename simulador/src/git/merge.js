// Fusió a tres bandes d'arbres i de fitxers de text.

import { diff3Merge } from 'node-diff3';
import { GitError } from './repo.js';

const dec = new TextDecoder();
const enc = new TextEncoder();

function splitLines(text) {
  const lines = text.split('\n');
  const trailing = lines[lines.length - 1] === '';
  if (trailing) lines.pop();
  return lines;
}

function isBinary(bytes) {
  return bytes.includes(0);
}

// Fusiona tres versions d'un fitxer de text. Torna { clean, text }.
export function mergeText(base, ours, theirs, oursLabel, theirsLabel) {
  const blocks = diff3Merge(splitLines(ours), splitLines(base), splitLines(theirs), { excludeFalseConflicts: true });
  const out = [];
  let clean = true;
  for (const b of blocks) {
    if (b.ok) out.push(...b.ok);
    else {
      clean = false;
      out.push(`<<<<<<< ${oursLabel}`, ...b.conflict.a, '=======', ...b.conflict.b, `>>>>>>> ${theirsLabel}`);
    }
  }
  return { clean, text: out.length ? out.join('\n') + '\n' : '' };
}

// Fusiona els arbres (Maps ruta → { oid, mode }).
// Torna { result, conflicts, workFiles, messages } on:
//  - result: Map que ha de quedar en l'índex (per als conflictes, la versió "nostra").
//  - conflicts: [{ path, type }] amb els fitxers en conflicte.
//  - workFiles: Map ruta → bytes que s'han d'escriure en el directori de treball
//    (fitxers amb marques de conflicte o fusionats).
export async function mergeTrees(repo, baseMap, oursMap, theirsMap, oursLabel, theirsLabel) {
  const result = new Map(oursMap);
  const conflicts = [];
  const workFiles = new Map();
  const messages = [];
  const paths = new Set([...baseMap.keys(), ...oursMap.keys(), ...theirsMap.keys()]);

  for (const p of [...paths].sort()) {
    const b = baseMap.get(p);
    const o = oursMap.get(p);
    const t = theirsMap.get(p);
    const same = (x, y) => (x ? x.oid : null) === (y ? y.oid : null);
    if (same(o, t)) continue;
    if (same(b, o)) {
      if (t) result.set(p, t);
      else result.delete(p);
      continue;
    }
    if (same(b, t)) continue;

    // Tots dos han canviat el fitxer de manera diferent.
    if (o && t) {
      messages.push(`Auto-merging ${p}`);
      const baseBytes = b ? await repo.readBlob(b.oid) : new Uint8Array();
      const oursBytes = await repo.readBlob(o.oid);
      const theirsBytes = await repo.readBlob(t.oid);
      if (isBinary(oursBytes) || isBinary(theirsBytes) || isBinary(baseBytes)) {
        messages.push(`warning: Cannot merge binary files: ${p} (${oursLabel} vs. ${theirsLabel})`);
        messages.push(`CONFLICT (content): Merge conflict in ${p}`);
        conflicts.push({ path: p, type: b ? 'both modified' : 'both added' });
        continue;
      }
      const merged = mergeText(dec.decode(baseBytes), dec.decode(oursBytes), dec.decode(theirsBytes), oursLabel, theirsLabel);
      const bytes = enc.encode(merged.text);
      if (merged.clean) {
        const oid = await repo.writeBlob(bytes);
        result.set(p, { oid, mode: o.mode });
        workFiles.set(p, bytes);
      } else {
        messages.push(`CONFLICT (${b ? 'content' : 'add/add'}): Merge conflict in ${p}`);
        conflicts.push({ path: p, type: b ? 'both modified' : 'both added' });
        workFiles.set(p, bytes);
      }
    } else if (o && !t) {
      messages.push(`CONFLICT (modify/delete): ${p} deleted in ${theirsLabel} and modified in ${oursLabel}.  Version ${oursLabel} of ${p} left in tree.`);
      conflicts.push({ path: p, type: 'deleted by them' });
    } else {
      messages.push(`CONFLICT (modify/delete): ${p} deleted in ${oursLabel} and modified in ${theirsLabel}.  Version ${theirsLabel} of ${p} left in tree.`);
      conflicts.push({ path: p, type: 'deleted by us' });
      workFiles.set(p, await repo.readBlob(t.oid));
    }
  }
  return { result, conflicts, workFiles, messages };
}

// Aplica el resultat d'una fusió sobre l'arbre actual (`oursMap`).
// Comprova abans que no hi haja canvis locals en els fitxers afectats.
export async function applyMerge(repo, oursMap, merge, action = 'merge') {
  const index = await repo.indexMap();
  const touched = new Set(merge.conflicts.map((c) => c.path));
  for (const p of new Set([...oursMap.keys(), ...merge.result.keys()])) {
    const o = oursMap.get(p);
    const r = merge.result.get(p);
    if ((o ? o.oid : null) !== (r ? r.oid : null)) touched.add(p);
  }
  const dirty = [];
  const untracked = [];
  for (const p of touched) {
    const o = oursMap.get(p);
    const i = index.get(p);
    const w = await repo.workdirOid(p);
    if (!o) {
      if (i) dirty.push(p);
      else if (w) {
        const r = merge.result.get(p);
        if (!r || r.oid !== w) untracked.push(p);
      }
      continue;
    }
    if (!i || i.oid !== o.oid || w !== o.oid) dirty.push(p);
  }
  if (dirty.length) {
    throw new GitError(
      `error: Your local changes to the following files would be overwritten by ${action}:\n` +
        dirty.map((p) => `\t${p}\n`).join('') +
        `Please commit your changes or stash them before you ${action}.\nAborting`,
      1,
    );
  }
  if (untracked.length) {
    throw new GitError(
      `error: The following untracked working tree files would be overwritten by ${action}:\n` +
        untracked.map((p) => `\t${p}\n`).join('') +
        `Please move or remove them before you ${action}.\nAborting`,
      1,
    );
  }

  await repo.checkoutTree(oursMap, merge.result, { force: false, action });
  for (const [p, bytes] of merge.workFiles) repo.writeWorkFile(p, bytes);
  repo.setConflicts(merge.conflicts);
}
