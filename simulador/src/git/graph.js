// Ordenació topològica i dibuix del graf de `git log --graph`.

// Ordena els commits com `git log --topo-order`: cap pare abans que els seus fills
// i, quan es pot, cada branca es mostra seguida.
export function topoOrder(commits, tips) {
  const children = new Map();
  for (const oid of commits.keys()) children.set(oid, 0);
  for (const c of commits.values()) {
    for (const p of c.parent) if (children.has(p)) children.set(p, children.get(p) + 1);
  }
  const date = (oid) => commits.get(oid).committer.timestamp;
  // Puntes inicials, de més antiga a més recent: la pila trau primer la més recent.
  const stack = [...new Set(tips)].filter((o) => commits.has(o) && children.get(o) === 0);
  stack.sort((a, b) => date(a) - date(b));
  const out = [];
  const done = new Set();
  while (stack.length) {
    const oid = stack.pop();
    if (done.has(oid)) continue;
    done.add(oid);
    out.push(oid);
    const parents = commits.get(oid).parent.filter((p) => commits.has(p));
    // Es posen a la pila en ordre invers perquè el primer pare isca primer;
    // Git mostra abans la branca fusionada, així que s'empila el primer pare primer.
    for (const p of parents) {
      children.set(p, children.get(p) - 1);
      if (children.get(p) === 0) stack.push(p);
    }
  }
  // Commits que no s'han pogut ordenar (no haurien d'existir)
  for (const oid of commits.keys()) if (!done.has(oid)) out.push(oid);
  return out;
}

// Dibuixa el graf. Torna una llista de files { graph, oid } on `oid` és null per a les
// línies que només uneixen columnes.
export function renderGraph(order, commits) {
  const rows = [];
  let columns = [];
  const pad = (s, width) => s + ' '.repeat(Math.max(0, width - s.length));

  for (const oid of order) {
    let idx = columns.indexOf(oid);
    if (idx < 0) {
      columns.push(oid);
      idx = columns.length - 1;
    }
    const parents = commits.get(oid).parent.filter((p) => commits.has(p));

    // Línia del commit
    let line = columns.map((_, i) => (i === idx ? '*' : '|')).join(' ');

    // Calcula les columnes següents
    const next = [...columns];
    const newParents = parents.filter((p, i) => i === 0 || !columns.includes(p));
    next.splice(idx, 1, ...newParents);

    const isMerge = parents.length > 1;
    const width = Math.max(line.length + 1, isMerge ? next.length * 2 : 0);
    rows.push({ graph: pad(line, width), oid });

    if (isMerge && newParents.length > 1) {
      // Obri columnes per als pares nous: "|\"
      let l = '';
      for (let i = 0; i < columns.length; i++) {
        if (i < idx) l += '| ';
        else if (i === idx) l += '|' + '\\'.repeat(newParents.length - 1).split('').join(' ') + ' ';
        else l += '\\ ';
      }
      rows.push({ graph: pad(l.trimEnd(), next.length * 2), oid: null });
    }
    columns = next;

    // Uneix columnes duplicades: "|/"
    for (;;) {
      let dup = -1;
      for (let i = 0; i < columns.length && dup < 0; i++) {
        for (let j = i + 1; j < columns.length; j++) {
          if (columns[j] === columns[i]) { dup = j; break; }
        }
      }
      if (dup < 0) break;
      let l = '';
      for (let i = 0; i < columns.length; i++) {
        if (i < dup) l += '| ';
        else if (i === dup) l = l.slice(0, -1) + '/ ';
        else l = l + '/ ';
      }
      rows.push({ graph: pad(l.trimEnd(), columns.length * 2), oid: null });
      columns.splice(dup, 1);
    }

    // Columnes que acaben (commit arrel)
    if (!parents.length) {
      columns.splice(idx, 1);
      if (idx < columns.length) {
        let l = '';
        for (let i = 0; i <= columns.length; i++) {
          if (i < idx) l += '| ';
          else if (i > idx) l = l.slice(0, -1) + '/ ';
          else l += '  ';
        }
        rows.push({ graph: l.trimEnd(), oid: null });
      }
    }
  }
  return rows;
}
