// Visor interactiu del graf de commits: pestanya «Graf» del panell del simulador.
//
// Dibuixa el graf en SVG al costat de la llista de commits, ressalta el que ha canviat
// des de l'última vegada que s'ha mostrat i, en clicar un commit, en mostra el detall.

import { loadGraph, layoutGraph, findRepoDir, commitChanges, subjectOf } from './graph-data.js';
import { relativeDate, gitDate } from './git/commands/history.js';

const ROW = 28;
const LANE = 16;
const PAD = 10;
const LANES = 6; // colors de columna (gs-lane-0 ... gs-lane-5)
const SVG_NS = 'http://www.w3.org/2000/svg';

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') node.className = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c);
  return node;
}

function s(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

const x = (lane) => PAD + lane * LANE;
const y = (row) => row * ROW + ROW / 2;

export class GraphView {
  // `dirs`: [{ path, label }] repositoris de l'exercici; `getCwd`: directori actual de la shell.
  constructor(container, { fs, home, dirs, getCwd }) {
    this.fs = fs;
    this.home = home;
    this.dirs = dirs;
    this.getCwd = getCwd;
    this.selected = 'auto';
    this.prev = new Map(); // dir → { commits: Set, refs: Map } de l'últim dibuix
    this.current = null;
    this.focusOid = null;
    this.token = 0;

    this.root = h('div', { class: 'gs-graph', hidden: true, role: 'tabpanel', 'aria-label': 'Graf de commits' });
    this.select = h('select', { class: 'gs-graph__select', 'aria-label': 'Repositori' });
    this.select.addEventListener('change', () => {
      this.selected = this.select.value;
      this.focusOid = null;
      this.refresh();
    });
    this.where = h('span', { class: 'gs-graph__where' });
    this.summary = h('span', { class: 'gs-graph__summary', 'aria-live': 'polite' });
    const bar = h('div', { class: 'gs-graph__bar' }, h('label', { class: 'gs-graph__repo' }, 'Repositori ', this.select), this.where, this.summary);
    this.scroll = h('div', { class: 'gs-graph__scroll' });
    this.detail = h('aside', { class: 'gs-graph__detail', hidden: true, 'aria-label': 'Detall del commit' });
    const hint = h('p', { class: 'gs-graph__hint' }, 'Equivalent a ', h('code', {}, 'git log --graph --oneline --all'), ' (o ', h('code', {}, 'git lga'), ') en la terminal.');
    this.root.append(bar, h('div', { class: 'gs-graph__main' }, this.scroll, this.detail), hint);
    container.append(this.root);

    this.scroll.addEventListener('keydown', (e) => this.onKey(e));
  }

  get visible() {
    return !this.root.hidden;
  }

  // Directori que es mostra: el triat o, en mode automàtic, el repositori del directori actual.
  resolveDir() {
    if (this.selected !== 'auto') return this.selected;
    const found = findRepoDir(this.fs, this.getCwd());
    if (found) return found;
    const first = this.dirs.find((d) => findRepoDir(this.fs, d.path) === d.path);
    return first ? first.path : null;
  }

  label(dir) {
    const d = this.dirs.find((e) => e.path === dir);
    if (d) return d.label;
    return dir.startsWith(this.home) ? '~' + dir.slice(this.home.length) : dir;
  }

  renderSelect(dir) {
    const opts = [['auto', `Directori actual${this.selected === 'auto' && dir ? ` (${this.label(dir)})` : ''}`]];
    for (const d of this.dirs) opts.push([d.path, d.label]);
    this.select.replaceChildren(...opts.map(([v, t]) => h('option', { value: v, selected: v === this.selected }, t)));
    this.select.hidden = opts.length < 2 && this.selected === 'auto';
  }

  async refresh() {
    const token = ++this.token;
    const dir = this.resolveDir();
    this.renderSelect(dir);
    if (!dir || !findRepoDir(this.fs, dir)) {
      this.current = null;
      this.where.textContent = '';
      this.summary.textContent = '';
      this.detail.hidden = true;
      this.scroll.replaceChildren(h('p', { class: 'gs-graph__empty' },
        dir ? `${this.label(dir)} encara no és un repositori de Git.` : 'El directori actual no és dins de cap repositori de Git. Entra en un repositori amb cd o crea\'n un amb git init.'));
      return;
    }
    let g;
    try {
      g = await loadGraph(this.fs, dir, this.home);
    } catch (e) {
      console.warn('[gitsim] no s\'ha pogut llegir el graf', e);
      return;
    }
    if (token !== this.token) return;
    this.current = { dir, g };
    this.render(dir, g);
  }

  render(dir, g) {
    const prev = this.prev.get(dir);
    const refKey = (r) => `${r.kind}:${r.name}`;
    const refs = new Map(g.refs.map((r) => [refKey(r), r.oid]));
    refs.set('head', g.head.oid);
    const isNew = (oid) => prev && !prev.commits.has(oid);
    const moved = (r) => prev && prev.refs.get(refKey(r)) !== r.oid;
    this.renderSummary(g, prev, refs);
    this.prev.set(dir, { commits: new Set(g.commits.keys()), refs });

    const where = g.bare ? 'repositori remot (--bare)' : g.head.branch ? `branca ${g.head.branch}` : `HEAD separat en ${(g.head.oid || '').slice(0, 7)}`;
    this.where.textContent = `${this.label(dir)} · ${where}${g.state ? ` · ${g.state}` : ''}`;

    if (!g.order.length) {
      this.detail.hidden = true;
      this.scroll.replaceChildren(h('p', { class: 'gs-graph__empty' },
        `Encara no hi ha cap commit${g.head.branch ? ` en la branca ${g.head.branch}` : ''}. Afig fitxers amb git add i fes el primer commit amb git commit.`));
      return;
    }

    const { nodes, edges, width } = layoutGraph(g.order, g.commits);
    const graphWidth = PAD * 2 + Math.max(0, width - 1) * LANE;
    const svg = s('svg', { class: 'gs-graph__svg', width: graphWidth, height: g.order.length * ROW, 'aria-hidden': 'true' });
    for (const e of edges) {
      const x1 = x(e.fromLane);
      const y1 = y(e.fromRow);
      const x2 = x(e.lane);
      const y2 = y(e.toRow);
      let d;
      if (x1 === x2) d = `M${x1} ${y1}V${y2}`;
      else {
        // Corba fins a la columna del pare en la fila següent, i després recta avall.
        const yb = y(e.fromRow + 1);
        const mid = (y1 + yb) / 2;
        d = `M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${yb}V${y2}`;
      }
      svg.append(s('path', { d, class: `gs-graph__edge gs-lane-${e.lane % LANES}` }));
    }
    for (const oid of g.order) {
      const n = nodes.get(oid);
      const merge = g.commits.get(oid).parent.length > 1;
      const cls = `gs-graph__node gs-lane-${n.lane % LANES}${merge ? ' gs-graph__node--merge' : ''}${oid === g.head.oid ? ' gs-graph__node--head' : ''}${isNew(oid) ? ' gs-graph__node--new' : ''}`;
      svg.append(s('circle', { cx: x(n.lane), cy: y(n.row), r: merge ? 4.5 : 5, class: cls }));
    }

    const list = h('ol', { class: 'gs-graph__rows', style: `--gs-graph-indent: ${graphWidth}px` });
    for (const oid of g.order) {
      const c = g.commits.get(oid);
      const labels = this.labels(g, oid, moved);
      const row = h('li', { class: `gs-graph__row${isNew(oid) ? ' gs-graph__row--new' : ''}`, 'data-oid': oid },
        h('button', { type: 'button', class: 'gs-graph__commit', 'aria-pressed': oid === this.focusOid ? 'true' : 'false' },
          h('span', { class: 'gs-graph__oid' }, oid.slice(0, 7)),
          labels,
          h('span', { class: 'gs-graph__subject' }, subjectOf(c.message)),
          h('span', { class: 'gs-graph__meta' }, `${c.author.name}, ${relativeDate(c.author.timestamp)}`)));
      row.firstChild.addEventListener('click', () => this.showDetail(oid));
      list.append(row);
    }
    const wrap = h('div', { class: 'gs-graph__canvas' });
    wrap.append(svg, list);
    this.scroll.replaceChildren(wrap);

    if (this.focusOid && g.commits.has(this.focusOid)) this.showDetail(this.focusOid, false);
    else {
      this.focusOid = null;
      this.detail.hidden = true;
    }
    // Porta a la vista el primer commit nou o, si no n'hi ha, HEAD.
    const target = g.order.find((o) => isNew(o)) || g.head.oid;
    const node = target && list.querySelector(`[data-oid="${target}"]`);
    if (node && !this.focusOid) node.scrollIntoView({ block: 'nearest' });
  }

  // Etiquetes d'un commit: HEAD -> branca, branques locals i remotes, etiquetes.
  labels(g, oid, moved) {
    const out = [];
    const refs = g.refsByOid.get(oid) || [];
    const pill = (kind, text, isMoved, title) => h('span', { class: `gs-ref gs-ref--${kind}${isMoved ? ' gs-ref--moved' : ''}`, title }, text);
    const headHere = g.head.oid === oid && !g.bare;
    const headBranch = headHere && g.head.symbolic ? refs.find((r) => r.kind === 'branch' && r.name === g.head.branch) : null;
    if (headHere) {
      if (headBranch) out.push(pill('head', `HEAD → ${headBranch.name}`, moved(headBranch), 'Branca actual'));
      else out.push(pill('detached', 'HEAD', false, 'HEAD separat: no apunta a cap branca'));
    }
    for (const r of refs) {
      if (r === headBranch) continue;
      if (r.kind === 'branch') out.push(pill('branch', r.name, moved(r), 'Branca local'));
      else if (r.kind === 'remote') out.push(pill('remote', r.name, moved(r), 'Branca remota (es mou amb fetch, pull i push)'));
      else out.push(pill('tag', `🏷 ${r.name}`, moved(r), r.annotated ? 'Etiqueta anotada' : 'Etiqueta lleugera'));
    }
    return out.length ? h('span', { class: 'gs-graph__refs' }, out) : null;
  }

  // Resum dels canvis des de l'últim dibuix: commits nous, referències mogudes i
  // commits que han deixat de ser accessibles (per exemple, després d'un reset o un --amend).
  renderSummary(g, prev, refs) {
    if (!prev) {
      this.summary.textContent = '';
      return;
    }
    const parts = [];
    const added = [...g.commits.keys()].filter((o) => !prev.commits.has(o)).length;
    const lost = [...prev.commits].filter((o) => !g.commits.has(o)).length;
    if (added) parts.push(`${added} commit${added === 1 ? ' nou' : 's nous'}`);
    const name = (k) => (k === 'head' ? 'HEAD' : k.slice(k.indexOf(':') + 1));
    const movedRefs = [...refs.keys()].filter((k) => prev.refs.has(k) && prev.refs.get(k) !== refs.get(k) && k !== 'head');
    const newRefs = [...refs.keys()].filter((k) => !prev.refs.has(k));
    const goneRefs = [...prev.refs.keys()].filter((k) => !refs.has(k));
    if (newRefs.length) parts.push(`nova referència: ${newRefs.map(name).join(', ')}`);
    if (movedRefs.length) parts.push(`s'ha mogut: ${movedRefs.map(name).join(', ')}`);
    if (goneRefs.length) parts.push(`s'ha eliminat: ${goneRefs.map(name).join(', ')}`);
    if (lost) parts.push(`${lost} commit${lost === 1 ? ' ja no és accessible' : 's ja no són accessibles'} des de cap referència`);
    this.summary.textContent = parts.length ? `Canvis: ${parts.join(' · ')}` : '';
  }

  async showDetail(oid, toggle = true) {
    if (!this.current) return;
    if (toggle && this.focusOid === oid) {
      this.focusOid = null;
      this.detail.hidden = true;
      this.markSelected();
      return;
    }
    this.focusOid = oid;
    this.markSelected();
    const { g } = this.current;
    const c = g.commits.get(oid);
    const close = h('button', { type: 'button', class: 'gs-graph__close', 'aria-label': 'Tanca el detall', title: 'Tanca' }, '×');
    close.addEventListener('click', () => this.showDetail(oid));
    const parents = c.parent.length
      ? c.parent.map((p) => {
        const b = h('button', { type: 'button', class: 'gs-graph__link' }, p.slice(0, 7));
        b.addEventListener('click', () => this.jump(p));
        return b;
      })
      : [h('span', {}, 'cap (primer commit)')];
    const files = h('ul', { class: 'gs-graph__files' }, h('li', {}, 'Carregant…'));
    this.detail.replaceChildren(
      h('div', { class: 'gs-graph__detail-head' }, h('code', {}, oid), close),
      h('pre', { class: 'gs-graph__message' }, c.message.trim()),
      h('dl', {},
        h('dt', {}, 'Autoria'), h('dd', {}, `${c.author.name} <${c.author.email}>`),
        h('dt', {}, 'Data'), h('dd', {}, gitDate(c.author)),
        h('dt', {}, c.parent.length > 1 ? 'Pares (fusió)' : 'Pare'), h('dd', {}, ...parents)),
      h('p', { class: 'gs-graph__files-title' }, c.parent.length > 1 ? 'Canvis respecte del primer pare' : 'Canvis'),
      files,
      h('p', { class: 'gs-graph__hint' }, 'En la terminal: ', h('code', {}, `git show ${oid.slice(0, 7)}`)),
    );
    this.detail.hidden = false;
    try {
      const changes = await commitChanges(g.repo, g.commits, oid);
      if (this.focusOid !== oid) return;
      const names = { A: 'nou', M: 'modificat', D: 'eliminat' };
      files.replaceChildren(...(changes.length
        ? changes.map((f) => h('li', { class: `gs-graph__file gs-graph__file--${f.type}` }, h('span', { title: names[f.type] }, f.type), ` ${f.path}`))
        : [h('li', {}, 'Cap fitxer canviat')]));
    } catch {
      files.replaceChildren(h('li', {}, 'No s\'han pogut llegir els canvis'));
    }
  }

  markSelected() {
    for (const b of this.scroll.querySelectorAll('.gs-graph__commit')) {
      b.setAttribute('aria-pressed', b.parentElement.dataset.oid === this.focusOid ? 'true' : 'false');
    }
  }

  jump(oid) {
    const node = this.scroll.querySelector(`[data-oid="${oid}"]`);
    if (!node) return;
    node.scrollIntoView({ block: 'nearest' });
    node.querySelector('button').focus();
    this.showDetail(oid, false);
  }

  // Fletxes amunt i avall entre commits.
  onKey(e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const rows = [...this.scroll.querySelectorAll('.gs-graph__commit')];
    const i = rows.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const next = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    next.focus();
    if (this.focusOid) this.showDetail(next.parentElement.dataset.oid, false);
  }
}
