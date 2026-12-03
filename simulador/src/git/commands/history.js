// Ordres per consultar la història: log, show i diff.

import * as git from 'isomorphic-git';
import { GitError, subjectOf } from '../repo.js';
import { parseOpts } from '../args.js';
import { topoOrder, renderGraph } from '../graph.js';
import { formatFileDiff, countChanges, formatDiffStat } from '../diff.js';
import { ansi, gitColor } from '../../util/ansi.js';
import { allRemoteRefs } from '../remote.js';

const RESET = '\x1b[0m';

// ---------------------------------------------------------------- dates

export function relativeDate(ts, now = Date.now() / 1000) {
  const diff = Math.max(0, Math.round(now - ts));
  const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (diff < 90) return plural(diff, 'second');
  const min = Math.round(diff / 60);
  if (min < 90) return plural(min, 'minute');
  const hours = Math.round(diff / 3600);
  if (hours < 36) return plural(hours, 'hour');
  const days = Math.round(diff / 86400);
  if (days < 14) return plural(days, 'day');
  if (days < 70) return plural(Math.round(days / 7), 'week');
  if (days < 365) return plural(Math.round(days / 30), 'month');
  return plural(Math.round(days / 365), 'year');
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');

function tzString(offsetMin) {
  const sign = offsetMin <= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  return `${sign}${p2(Math.floor(abs / 60))}${p2(abs % 60)}`;
}

export function gitDate(person) {
  const d = new Date(person.timestamp * 1000);
  return `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} ${d.getFullYear()} ${tzString(person.timezoneOffset)}`;
}

function strftime(fmt, d) {
  return fmt.replace(/%([YmdHMSyb%])/g, (_, c) => ({
    Y: d.getFullYear(), m: p2(d.getMonth() + 1), d: p2(d.getDate()), H: p2(d.getHours()),
    M: p2(d.getMinutes()), S: p2(d.getSeconds()), y: p2(d.getFullYear() % 100), b: MONTHS[d.getMonth()], '%': '%',
  })[c]);
}

function formatDate(person, dateMode) {
  if (!dateMode || dateMode === 'default') return gitDate(person);
  const d = new Date(person.timestamp * 1000);
  if (dateMode === 'relative') return relativeDate(person.timestamp);
  if (dateMode === 'short') return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  if (dateMode === 'iso') return `${strftime('%Y-%m-%d %H:%M:%S', d)} ${tzString(person.timezoneOffset)}`;
  const m = dateMode.match(/^format(?:-local)?:(.*)$/);
  if (m) return strftime(m[1], d);
  return gitDate(person);
}

// ---------------------------------------------------------------- decorations

export async function decorations(repo) {
  const map = new Map();
  const addTo = (oid, item) => {
    if (!map.has(oid)) map.set(oid, []);
    map.get(oid).push(item);
  };
  const head = repo.head();
  const headOid = await repo.headOid();
  for (const b of await repo.listBranches()) {
    const oid = await repo.branchOid(b);
    if (oid) addTo(oid, { type: 'branch', name: b, ref: `refs/heads/${b}` });
  }
  for (const r of await allRemoteRefs(repo)) addTo(r.oid, { type: 'remote', name: r.name, ref: `refs/remotes/${r.name}` });
  for (const t of await repo.listTags()) {
    const oid = await repo.resolve(`refs/tags/${t}`);
    if (oid) addTo(oid, { type: 'tag', name: t, ref: `refs/tags/${t}` });
  }
  // Git mostra les referències en ordre invers del nom complet (tags, remotes, branques).
  for (const list of map.values()) list.sort((a, b) => (a.ref < b.ref ? 1 : -1));
  return {
    format(oid, { parens = true, baseColor = '' } = {}) {
      const items = map.get(oid) || [];
      const parts = [];
      const color = (c, text) => `${c}${text}${RESET}${baseColor}`;
      if (headOid === oid) {
        if (head.branch && items.some((i) => i.type === 'branch' && i.name === head.branch)) {
          parts.push(color('\x1b[1;36m', 'HEAD -> ') + color('\x1b[1;32m', head.branch));
        } else parts.push(color('\x1b[1;36m', 'HEAD'));
      }
      for (const i of items) {
        if (i.type === 'branch' && headOid === oid && i.name === head.branch) continue;
        if (i.type === 'branch') parts.push(color('\x1b[1;32m', i.name));
        else if (i.type === 'remote') parts.push(color('\x1b[1;31m', i.name));
        else parts.push(color('\x1b[1;33m', `tag: ${i.name}`));
      }
      if (!parts.length) return '';
      const sep = `${baseColor}, `;
      return parens ? ` ${baseColor}(${parts.join(sep)}${baseColor})` : parts.join(sep);
    },
  };
}

// ---------------------------------------------------------------- log

const PRETTY = {
  oneline: '%C(yellow)%h%Creset%d %s',
  short: null,
  medium: null,
  full: null,
};

function expandFormat(fmt, oid, c, deco, dateMode) {
  let current = '';
  return fmt.replace(/%(C\(([^)]*)\)|Creset|Cred|Cgreen|Cblue|ad|ar|ah|as|an|ae|cn|ce|cd|cr|h|H|t|T|p|P|s|b|B|d|D|n|%)/g, (m, code, colorSpec) => {
    if (colorSpec !== undefined) {
      current = colorSpec === 'reset' ? '' : gitColor(colorSpec.replace(/^auto,?/, ''));
      return colorSpec === 'reset' ? RESET : current;
    }
    switch (code) {
      case 'Creset': current = ''; return RESET;
      case 'Cred': current = '\x1b[31m'; return current;
      case 'Cgreen': current = '\x1b[32m'; return current;
      case 'Cblue': current = '\x1b[34m'; return current;
      case 'H': return oid;
      case 'h': return oid.slice(0, 7);
      case 'T': return c.tree;
      case 't': return c.tree.slice(0, 7);
      case 'P': return c.parent.join(' ');
      case 'p': return c.parent.map((p) => p.slice(0, 7)).join(' ');
      case 'an': return c.author.name;
      case 'ae': return c.author.email;
      case 'cn': return c.committer.name;
      case 'ce': return c.committer.email;
      case 'ad': return formatDate(c.author, dateMode);
      case 'cd': return formatDate(c.committer, dateMode);
      case 'ar': return relativeDate(c.author.timestamp);
      case 'cr': return relativeDate(c.committer.timestamp);
      case 'as': return formatDate(c.author, 'short');
      case 'ah': return relativeDate(c.author.timestamp);
      case 's': return subjectOf(c.message);
      case 'b': return c.message.split('\n').slice(1).join('\n').replace(/^\n+/, '');
      case 'B': return c.message;
      case 'd': return deco.format(oid, { baseColor: current });
      case 'D': return deco.format(oid, { parens: false, baseColor: current });
      case 'n': return '\n';
      case '%': return '%';
      default: return m;
    }
  });
}

async function revisionWalk(repo, revs, { all = false } = {}) {
  const include = [];
  const exclude = [];
  for (const r of revs) {
    const range = r.match(/^(.*?)\.\.(.*)$/);
    if (range) {
      exclude.push(await repo.resolveOrFail(range[1] || 'HEAD'));
      include.push(await repo.resolveOrFail(range[2] || 'HEAD'));
    } else if (r.startsWith('^')) exclude.push(await repo.resolveOrFail(r.slice(1)));
    else include.push(await repo.resolveOrFail(r));
  }
  if (all) {
    for (const b of await repo.listBranches()) include.push(await repo.branchOid(b));
    for (const r of await allRemoteRefs(repo)) include.push(r.oid);
    for (const t of await repo.listTags()) { const o = await repo.resolve(`refs/tags/${t}`); if (o) include.push(o); }
    const h = await repo.headOid();
    if (h) include.push(h);
  }
  if (!include.length && !all) {
    const h = await repo.headOid();
    if (!h) {
      const head = repo.head();
      throw new GitError(`fatal: your current branch '${head.branch}' does not have any commits yet`);
    }
    include.push(h);
  }
  const commits = await repo.collect(include);
  if (exclude.length) {
    const ex = await repo.collect(exclude);
    for (const oid of ex.keys()) commits.delete(oid);
  }
  // Els pares fora del conjunt no es dibuixen.
  return { commits, tips: include };
}

export async function log(ctx, args) {
  const { opts, rest, paths } = parseOpts(args, {
    bool: ['oneline', 'graph', 'all', 'decorate', 'abbrev-commit', 'no-decorate', 'reverse', 'first-parent', 'stat', 'p', 'patch', 'no-merges', 'merges', 'topo-order', 'date-order', 'color'],
    value: ['n', 'max-count', 'format', 'pretty', 'date', 'author', 'grep'],
    alias: { 'max-count': 'n', patch: 'p' },
  });
  const { repo } = ctx;
  let max = opts.n ? parseInt(opts.n[opts.n.length - 1], 10) : Infinity;
  const revs = [];
  for (const r of rest) {
    if (/^-\d+$/.test(r)) max = parseInt(r.slice(1), 10);
    else revs.push(r);
  }

  const { commits, tips } = await revisionWalk(repo, revs, { all: opts.all });
  let order = topoOrder(commits, tips);
  const deco = await decorations(repo);

  if (opts['first-parent']) {
    const keep = new Set();
    let cur = tips[0];
    while (cur && commits.has(cur)) { keep.add(cur); cur = commits.get(cur).parent[0]; }
    order = order.filter((o) => keep.has(o));
  }
  if (opts['no-merges']) order = order.filter((o) => commits.get(o).parent.length < 2);
  if (opts.merges) order = order.filter((o) => commits.get(o).parent.length > 1);
  if (opts.author) order = order.filter((o) => `${commits.get(o).author.name} <${commits.get(o).author.email}>`.includes(opts.author[0]));
  if (opts.grep) order = order.filter((o) => commits.get(o).message.includes(opts.grep[0]));
  if (paths.length) {
    const rels = paths.map((p) => ctx.repoPath(p));
    const touched = [];
    for (const o of order) {
      const c = commits.get(o);
      const cur = await repo.treeMap(c.tree);
      const par = await repo.commitTreeMap(c.parent[0]);
      const changed = rels.some((r) => [...new Set([...cur.keys(), ...par.keys()])].some((p) => (p === r || p.startsWith(r + '/')) && (cur.get(p)?.oid !== par.get(p)?.oid)));
      if (changed) touched.push(o);
    }
    order = touched;
  }
  order = order.slice(0, max);
  if (opts.reverse) order.reverse();

  let format = null;
  const pretty = (opts.format || opts.pretty || []).slice(-1)[0];
  if (opts.oneline) format = PRETTY.oneline;
  if (pretty !== undefined) {
    if (pretty.startsWith('format:') || pretty.startsWith('tformat:')) format = pretty.slice(pretty.indexOf(':') + 1);
    else if (pretty in PRETTY) format = PRETTY[pretty];
    else if (pretty.includes('%')) format = pretty;
    else throw new GitError(`fatal: invalid --pretty format: ${pretty}`);
  }
  const dateMode = opts.date ? opts.date[0] : null;

  const shown = new Set(order);
  const sub = new Map([...commits].filter(([o]) => shown.has(o)).map(([o, c]) => [o, { ...c, parent: c.parent.filter((p) => shown.has(p)) }]));
  const rows = opts.graph ? renderGraph(order, sub) : order.map((oid) => ({ graph: '', oid }));

  const out = [];
  const contFrom = (g) => {
    const n = (g.match(/[*|\\]/g) || []).length;
    return Array(n).fill('|').join(' ');
  };
  for (let k = 0; k < rows.length; k++) {
    const row = rows[k];
    if (!row.oid) { out.push(colorGraph(row.graph)); continue; }
    const c = commits.get(row.oid);
    let text;
    if (format !== null) {
      text = expandFormat(format, row.oid, c, deco, dateMode) + RESET;
    } else {
      const lines = [ansi.yellow(`commit ${row.oid}`) + deco.format(row.oid, { baseColor: '\x1b[33m' }) + RESET];
      if (c.parent.length > 1) lines.push(`Merge: ${c.parent.map((p) => p.slice(0, 7)).join(' ')}`);
      lines.push(`Author: ${c.author.name} <${c.author.email}>`);
      lines.push(`Date:   ${formatDate(c.author, dateMode)}`);
      lines.push('');
      for (const l of c.message.replace(/\n+$/, '').split('\n')) lines.push(l ? '    ' + l : '');
      if (opts.stat || opts.p) {
        lines.push('');
        const diffText = await commitDiff(repo, c, { stat: opts.stat });
        lines.push(...diffText.replace(/\n$/, '').split('\n'));
      }
      if (k < rows.length - 1) lines.push('');
      text = lines.join('\n');
    }
    // Les línies següents d'un commit consumeixen les línies d'unió del graf
    // i després continuen amb "|" en cada columna.
    let last = row.graph;
    const width = row.graph.length;
    text.split('\n').forEach((l, i) => {
      if (!opts.graph) { out.push(l); return; }
      let g;
      if (i === 0) g = row.graph;
      else if (rows[k + 1] && !rows[k + 1].oid) { g = rows[++k].graph; last = g; }
      else g = contFrom(last);
      out.push(colorGraph(padGraph(g, width)) + l);
    });
  }
  if (out.length) ctx.out(out.join('\n').replace(/\n+$/, '') + '\n');
  return 0;
}

function padGraph(g, width) {
  return g + ' '.repeat(Math.max(0, width - g.length));
}

const GRAPH_COLORS = ['\x1b[31m', '\x1b[32m', '\x1b[33m', '\x1b[34m', '\x1b[35m', '\x1b[36m'];

function colorGraph(g) {
  // Acoloreix cada columna del graf, com fa Git.
  let out = '';
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === '|' || ch === '/' || ch === '\\' || ch === '_') {
      const col = Math.floor((ch === '\\' ? i - 1 : ch === '/' ? i + 1 : i) / 2);
      out += `${GRAPH_COLORS[col % GRAPH_COLORS.length]}${ch}${RESET}`;
    } else out += ch;
  }
  return out;
}

// ---------------------------------------------------------------- diff

async function mapDiff(repo, fromMap, toMap, { stat = false, filter = null, fromLabel, toText } = {}) {
  const paths = [...new Set([...fromMap.keys(), ...toMap.keys()])].sort().filter((p) => !filter || filter(p));
  const files = [];
  for (const p of paths) {
    const f = fromMap.get(p);
    const t = toMap.get(p);
    if ((f ? f.oid : null) === (t ? t.oid : null)) continue;
    const oldText = f ? await repo.readBlobText(f.oid) : '';
    const newText = t ? (toText ? await toText(p, t) : await repo.readBlobText(t.oid)) : '';
    files.push({ path: p, oldOid: f && f.oid, newOid: t && t.oid, oldText, newText });
  }
  void fromLabel;
  if (stat) {
    return formatDiffStat(files.map((f) => ({ path: f.path, ...countChanges(f.oldText, f.newText) })));
  }
  return files.map((f) => formatFileDiff(f)).join('');
}

async function commitDiff(repo, c, { stat = false } = {}) {
  const parentMap = await repo.commitTreeMap(c.parent[0]);
  const map = await repo.treeMap(c.tree);
  return mapDiff(repo, parentMap, map, { stat });
}

export async function diff(ctx, args) {
  const { opts, rest, paths } = parseOpts(args, {
    bool: ['staged', 'cached', 'stat', 'name-only', 'name-status', 'color', 'no-color'],
    alias: { cached: 'staged' },
  });
  const { repo } = ctx;
  const revs = [];
  const pathspecs = [...paths];
  for (const r of rest) {
    if (!pathspecs.length && (r.includes('..') || (await repo.resolve(r)))) revs.push(r);
    else pathspecs.push(r);
  }
  const rels = pathspecs.map((p) => ctx.repoPath(p));
  const filter = rels.length ? (p) => rels.some((r) => r === '' || p === r || p.startsWith(r + '/')) : null;

  let fromMap;
  let toMap;
  let toText = null;
  const workMap = async () => {
    const index = await repo.indexMap();
    const m = new Map();
    for (const p of index.keys()) {
      const w = await repo.workdirOid(p);
      if (w) m.set(p, { oid: w, mode: index.get(p).mode });
    }
    return m;
  };
  const readWork = async (p) => new TextDecoder().decode(repo.fs.readFileSync(repo.abs(p)));

  if (revs.length === 1 && revs[0].includes('..')) {
    const [a, b] = revs[0].split(/\.\.\.?/);
    fromMap = await repo.commitTreeMap(await repo.resolveOrFail(a || 'HEAD'));
    toMap = await repo.commitTreeMap(await repo.resolveOrFail(b || 'HEAD'));
  } else if (revs.length === 2) {
    fromMap = await repo.commitTreeMap(await repo.resolveOrFail(revs[0]));
    toMap = await repo.commitTreeMap(await repo.resolveOrFail(revs[1]));
  } else if (opts.staged) {
    const base = revs[0] ? await repo.resolveOrFail(revs[0]) : await repo.headOid();
    fromMap = await repo.commitTreeMap(base);
    toMap = await repo.indexMap();
  } else if (revs.length === 1) {
    fromMap = await repo.commitTreeMap(await repo.resolveOrFail(revs[0]));
    toMap = await workMap();
    toText = readWork;
  } else {
    // Conflictes: es mostra el fitxer amb les marques respecte de l'índex.
    fromMap = await repo.indexMap();
    toMap = await workMap();
    toText = readWork;
    for (const c of repo.conflicts()) {
      if (!fromMap.has(c.path) && repo.fs.isFile(repo.abs(c.path))) {
        toMap.set(c.path, { oid: await repo.workdirOid(c.path), mode: 0o100644 });
      }
    }
  }

  if (opts['name-only'] || opts['name-status']) {
    const paths2 = [...new Set([...fromMap.keys(), ...toMap.keys()])].sort().filter((p) => !filter || filter(p));
    for (const p of paths2) {
      const f = fromMap.get(p);
      const t = toMap.get(p);
      if ((f ? f.oid : null) === (t ? t.oid : null)) continue;
      ctx.out(opts['name-status'] ? `${!f ? 'A' : !t ? 'D' : 'M'}\t${p}\n` : `${p}\n`);
    }
    return 0;
  }
  ctx.out(await mapDiff(repo, fromMap, toMap, { stat: opts.stat, filter, toText }));
  return 0;
}

// ---------------------------------------------------------------- show

export async function show(ctx, args) {
  const { opts, rest } = parseOpts(args, { bool: ['stat', 'oneline', 'no-patch', 's'], value: ['format', 'pretty'], alias: { s: 'no-patch' } });
  const { repo } = ctx;
  const revs = rest.length ? rest : ['HEAD'];
  for (const r of revs) {
    // git show rev:path
    const colon = r.indexOf(':');
    if (colon > 0) {
      const oid = await repo.resolveOrFail(r.slice(0, colon));
      const map = await repo.commitTreeMap(oid);
      const p = r.slice(colon + 1);
      const e = map.get(p);
      if (!e) throw new GitError(`fatal: path '${p}' does not exist in '${r.slice(0, colon)}'`);
      ctx.out(await repo.readBlobText(e.oid));
      continue;
    }
    const oid = await repo.resolveOrFail(r);
    // Una etiqueta anotada mostra primer l'objecte tag: nom, autoria, data i missatge.
    if (!opts.oneline && !r.includes('~') && !r.includes('^')) {
      const tagRef = r.startsWith('refs/tags/') ? r : `refs/tags/${r}`;
      try {
        const tagOid = await git.resolveRef({ ...repo.opts, ref: tagRef });
        const obj = await git.readObject({ ...repo.opts, oid: tagOid });
        if (obj.type === 'tag') {
          const t = obj.object;
          ctx.out(`${ansi.yellow(`tag ${t.tag}`)}
Tagger: ${t.tagger.name} <${t.tagger.email}>
Date:   ${gitDate(t.tagger)}

${t.message.replace(/\n+$/, '')}

`);
        }
      } catch {
        /* no és una etiqueta */
      }
    }
    const c = await repo.readCommit(oid);
    const deco = await decorations(repo);
    if (opts.oneline) ctx.out(`${ansi.yellow(oid.slice(0, 7))}${deco.format(oid, { baseColor: '\x1b[33m' })}${RESET} ${subjectOf(c.message)}\n`);
    else {
      let head = ansi.yellow(`commit ${oid}`) + deco.format(oid, { baseColor: '\x1b[33m' }) + RESET + '\n';
      if (c.parent.length > 1) head += `Merge: ${c.parent.map((p) => p.slice(0, 7)).join(' ')}\n`;
      head += `Author: ${c.author.name} <${c.author.email}>\nDate:   ${gitDate(c.author)}\n\n`;
      head += c.message.replace(/\n+$/, '').split('\n').map((l) => (l ? '    ' + l : '')).join('\n') + '\n';
      ctx.out(head);
    }
    if (opts['no-patch'] || c.parent.length > 1) continue;
    const d = await commitDiff(repo, c, { stat: opts.stat });
    if (d) ctx.out('\n' + d);
  }
  return 0;
}
