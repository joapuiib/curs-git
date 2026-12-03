// Accés de baix nivell a un repositori: referències, arbres, índex i directori de treball.

import * as git from 'isomorphic-git';
import { ConfigFile } from './config.js';
import { dirname } from '../memfs.js';

export class GitError extends Error {
  constructor(message, code = 128) {
    super(message);
    this.exitCode = code;
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export class Repo {
  constructor(fs, dir, home) {
    this.fs = fs;
    this.dir = dir;
    this.gitdir = `${dir}/.git`;
    this.cache = {};
    this.home = home;
    this.localConfig = new ConfigFile(fs, `${this.gitdir}/config`);
    this.globalConfig = new ConfigFile(fs, `${home}/.gitconfig`);
  }

  get opts() {
    return { fs: this.fs, dir: this.dir, gitdir: this.gitdir, cache: this.cache };
  }

  // ---- Fitxers interns de .git ----

  gitPath(name) { return `${this.gitdir}/${name}`; }
  hasGitFile(name) { return this.fs.exists(this.gitPath(name)); }
  readGitFile(name) { return this.hasGitFile(name) ? this.fs.readFileSync(this.gitPath(name), 'utf8') : null; }
  writeGitFile(name, content) {
    const p = this.gitPath(name);
    this.fs.mkdirSync(dirname(p), true);
    this.fs.writeFileSync(p, content);
  }
  removeGitFile(name) {
    const p = this.gitPath(name);
    if (this.fs.isDir(p)) this.fs.rmRecursive(p);
    else if (this.fs.exists(p)) this.fs.unlinkSync(p);
  }

  // ---- Configuració ----

  config(name) {
    const local = this.localConfig.get(name);
    return local !== undefined ? local : this.globalConfig.get(name);
  }

  identity() {
    const name = this.config('user.name');
    const email = this.config('user.email');
    if (!name || !email) {
      throw new GitError(
        `Author identity unknown

*** Please tell me who you are.

Run

  git config --global user.email "you@example.com"
  git config --global user.name "Your Name"

to set your account's default identity.
Omit --global to set the identity only in this repository.

fatal: unable to auto-detect email address (got '${this.home.split('/').pop()}@fp.(none)')`,
      );
    }
    const timestamp = Math.floor(Date.now() / 1000);
    return { name, email, timestamp, timezoneOffset: new Date().getTimezoneOffset() };
  }

  // ---- Referències ----

  head() {
    const raw = (this.readGitFile('HEAD') || '').trim();
    if (raw.startsWith('ref: ')) {
      const ref = raw.slice(5);
      return { symbolic: true, ref, branch: ref.startsWith('refs/heads/') ? ref.slice(11) : null };
    }
    return { symbolic: false, ref: null, branch: null, oid: raw };
  }

  async headOid() {
    try {
      return await git.resolveRef({ ...this.opts, ref: 'HEAD' });
    } catch {
      return null;
    }
  }

  async branchOid(name) {
    try {
      return await git.resolveRef({ ...this.opts, ref: `refs/heads/${name}` });
    } catch {
      return null;
    }
  }

  async listBranches() {
    return (await git.listBranches({ ...this.opts })).sort();
  }

  async listTags() {
    return (await git.listTags({ ...this.opts })).sort();
  }

  async writeRef(ref, value) {
    await git.writeRef({ ...this.opts, ref, value, force: true });
  }

  setHeadSymbolic(branch) {
    this.writeGitFile('HEAD', `ref: refs/heads/${branch}\n`);
  }

  setHeadDetached(oid) {
    this.writeGitFile('HEAD', `${oid}\n`);
  }

  // Actualitza la branca actual (o HEAD si està separat) perquè apunte a `oid`.
  async updateHead(oid) {
    const h = this.head();
    if (h.symbolic) await this.writeRef(h.ref, oid);
    else this.setHeadDetached(oid);
  }

  // Resol una revisió (branca, etiqueta, hash, HEAD~2, main^…) en l'oid d'un commit.
  async resolve(rev) {
    const m = rev.match(/^(.*?)((?:[~^]\d*)*)$/);
    let base = m[1] || 'HEAD';
    const suffix = m[2];
    if (base === '@') base = 'HEAD';
    let oid = await this.resolveBase(base);
    if (!oid) return null;
    const ops = suffix.match(/[~^]\d*/g) || [];
    for (const op of ops) {
      const n = op.length > 1 ? parseInt(op.slice(1), 10) : 1;
      if (op[0] === '~') {
        for (let i = 0; i < n; i++) {
          const c = await this.readCommit(oid);
          if (!c.parent.length) return null;
          oid = c.parent[0];
        }
      } else {
        if (n === 0) continue;
        const c = await this.readCommit(oid);
        if (c.parent.length < n) return null;
        oid = c.parent[n - 1];
      }
    }
    return oid;
  }

  async resolveBase(base) {
    const candidates = base.startsWith('refs/')
      ? [base]
      : [base, `refs/heads/${base}`, `refs/tags/${base}`, `refs/remotes/${base}`, `refs/remotes/${base}/HEAD`];
    for (const ref of candidates) {
      if (ref === base && !['HEAD', 'ORIG_HEAD', 'MERGE_HEAD', 'FETCH_HEAD'].includes(base) && !base.startsWith('refs/')) continue;
      try {
        let oid = await git.resolveRef({ ...this.opts, ref });
        // Les etiquetes anotades apunten a un objecte tag
        const obj = await git.readObject({ ...this.opts, oid });
        if (obj.type === 'tag') oid = obj.object.object;
        return oid;
      } catch {
        /* prova la següent */
      }
    }
    if (/^[0-9a-f]{4,40}$/.test(base)) {
      try {
        const oid = await git.expandOid({ ...this.opts, oid: base });
        const obj = await git.readObject({ ...this.opts, oid });
        if (obj.type === 'commit') return oid;
      } catch {
        return null;
      }
    }
    return null;
  }

  async resolveOrFail(rev) {
    const oid = await this.resolve(rev);
    if (!oid) {
      throw new GitError(`fatal: ambiguous argument '${rev}': unknown revision or path not in the working tree.
Use '--' to separate paths from revisions, like this:
'git <command> [<revision>...] -- [<file>...]'`);
    }
    return oid;
  }

  // ---- Objectes ----

  async readCommit(oid) {
    const { commit } = await git.readCommit({ ...this.opts, oid });
    return commit;
  }

  async readBlobText(oid) {
    const { blob } = await git.readBlob({ ...this.opts, oid });
    return dec.decode(blob);
  }

  async readBlob(oid) {
    const { blob } = await git.readBlob({ ...this.opts, oid });
    return blob;
  }

  async writeBlob(data) {
    return git.writeBlob({ ...this.opts, blob: typeof data === 'string' ? enc.encode(data) : data });
  }

  async hashBytes(bytes) {
    const { oid } = await git.hashBlob({ object: bytes });
    return oid;
  }

  // Torna un Map ruta → { oid, mode } amb tots els fitxers de l'arbre.
  async treeMap(treeOid) {
    const map = new Map();
    if (!treeOid) return map;
    const walk = async (oid, prefix) => {
      const { tree } = await git.readTree({ ...this.opts, oid });
      for (const e of tree) {
        const path = prefix + e.path;
        if (e.type === 'tree') await walk(e.oid, path + '/');
        else if (e.type === 'blob') map.set(path, { oid: e.oid, mode: e.mode });
      }
    };
    await walk(treeOid, '');
    return map;
  }

  async commitTreeMap(commitOid) {
    if (!commitOid) return new Map();
    const c = await this.readCommit(commitOid);
    return this.treeMap(c.tree);
  }

  // Escriu un arbre a partir d'un Map ruta → { oid, mode }.
  async writeTreeFromMap(map) {
    const root = { dirs: new Map(), files: [] };
    for (const [path, entry] of map) {
      const parts = path.split('/');
      let node = root;
      for (const p of parts.slice(0, -1)) {
        if (!node.dirs.has(p)) node.dirs.set(p, { dirs: new Map(), files: [] });
        node = node.dirs.get(p);
      }
      node.files.push({ path: parts[parts.length - 1], ...entry });
    }
    const write = async (node) => {
      const tree = [];
      for (const [name, child] of node.dirs) {
        tree.push({ mode: '040000', path: name, oid: await write(child), type: 'tree' });
      }
      for (const f of node.files) {
        tree.push({ mode: typeof f.mode === 'number' ? f.mode.toString(8) : f.mode, path: f.path, oid: f.oid, type: 'blob' });
      }
      return git.writeTree({ ...this.opts, tree });
    };
    return write(root);
  }

  // ---- Índex ----

  async indexMap() {
    const map = new Map();
    try {
      await git.walk({
        ...this.opts,
        trees: [git.STAGE()],
        map: async (filepath, [entry]) => {
          if (filepath === '.' || !entry) return true;
          if ((await entry.type()) === 'blob') {
            map.set(filepath, { oid: await entry.oid(), mode: await entry.mode() });
          }
          return true;
        },
      });
    } catch {
      /* índex buit */
    }
    return map;
  }

  async indexSet(filepath, oid, mode = 0o100644) {
    await git.updateIndex({ ...this.opts, filepath, oid, mode, add: true });
  }

  async indexRemove(filepath) {
    await git.updateIndex({ ...this.opts, filepath, remove: true, force: true });
  }

  // Fa que l'índex siga igual que `map`.
  async setIndexTo(map) {
    const current = await this.indexMap();
    for (const p of current.keys()) if (!map.has(p)) await this.indexRemove(p);
    for (const [p, e] of map) {
      const cur = current.get(p);
      if (!cur || cur.oid !== e.oid || cur.mode !== e.mode) await this.indexSet(p, e.oid, e.mode);
    }
  }

  // ---- Directori de treball ----

  abs(path) { return `${this.dir}/${path}`; }

  workdirFiles() {
    const files = [];
    const walk = (dir, prefix) => {
      for (const name of this.fs.readdirSync(dir)) {
        if (!prefix && name === '.git') continue;
        const p = `${dir}/${name}`;
        if (this.fs.isDir(p)) walk(p, `${prefix}${name}/`);
        else files.push(prefix + name);
      }
    };
    walk(this.dir, '');
    return files;
  }

  async isIgnored(filepath) {
    return git.isIgnored({ ...this.opts, filepath });
  }

  // Map ruta → oid del contingut actual dels fitxers (inclou els no seguits, no els ignorats).
  async workdirMap({ includeIgnored = false } = {}) {
    const map = new Map();
    for (const p of this.workdirFiles()) {
      if (!includeIgnored && (await this.isIgnored(p))) continue;
      map.set(p, await this.hashBytes(this.fs.readFileSync(this.abs(p))));
    }
    return map;
  }

  async workdirOid(path) {
    if (!this.fs.isFile(this.abs(path))) return null;
    return this.hashBytes(this.fs.readFileSync(this.abs(path)));
  }

  writeWorkFile(path, bytes) {
    const abs = this.abs(path);
    this.fs.mkdirSync(dirname(abs), true);
    this.fs.writeFileSync(abs, bytes);
  }

  removeWorkFile(path) {
    const abs = this.abs(path);
    if (this.fs.isFile(abs)) this.fs.unlinkSync(abs);
    // Elimina els directoris que queden buits, com fa Git.
    let dir = dirname(abs);
    while (dir !== this.dir && dir.startsWith(this.dir) && this.fs.isDir(dir) && !this.fs.readdirSync(dir).length) {
      this.fs.rmdirSync(dir);
      dir = dirname(dir);
    }
  }

  // ---- Estat ----

  async status() {
    const headOid = await this.headOid();
    const head = await this.commitTreeMap(headOid);
    const index = await this.indexMap();
    const work = await this.workdirMap();
    const conflicts = this.conflicts();
    const staged = [];
    const unstaged = [];
    const untracked = [];
    const unmerged = [];
    const paths = new Set([...head.keys(), ...index.keys(), ...work.keys(), ...conflicts.map((c) => c.path)]);
    for (const p of [...paths].sort()) {
      const conflict = conflicts.find((c) => c.path === p);
      if (conflict) { unmerged.push({ path: p, type: conflict.type }); continue; }
      const h = head.get(p);
      const i = index.get(p);
      const w = work.get(p);
      if (!h && i) staged.push({ path: p, type: 'new file' });
      else if (h && !i) staged.push({ path: p, type: 'deleted' });
      else if (h && i && h.oid !== i.oid) staged.push({ path: p, type: 'modified' });
      if (i && !w && !this.fs.isFile(this.abs(p))) unstaged.push({ path: p, type: 'deleted' });
      else if (i && w && i.oid !== w) unstaged.push({ path: p, type: 'modified' });
      else if (i && !w) {
        // Fitxer seguit però ignorat: compara igualment
        const oid = await this.workdirOid(p);
        if (oid && oid !== i.oid) unstaged.push({ path: p, type: 'modified' });
      }
      if (!i && w) untracked.push(p);
    }
    return { headOid, head, index, work, staged, unstaged, untracked, unmerged };
  }

  // ---- Conflictes (estat propi del simulador) ----

  conflicts() {
    const raw = this.readGitFile('gitsim/conflicts');
    return raw ? JSON.parse(raw) : [];
  }

  setConflicts(list) {
    if (list.length) this.writeGitFile('gitsim/conflicts', JSON.stringify(list));
    else this.removeGitFile('gitsim/conflicts');
  }

  resolveConflict(path) {
    const list = this.conflicts();
    const rest = list.filter((c) => c.path !== path);
    if (rest.length !== list.length) this.setConflicts(rest);
  }

  async assertNoConflicts(action) {
    if (this.conflicts().length) {
      throw new GitError(`error: ${action} is not possible because you have unmerged files.
hint: Fix them up in the work tree, and then use 'git add/rm <file>'
hint: as appropriate to mark resolution and make a commit.
fatal: Exiting because of an unresolved conflict.`);
    }
  }

  // ---- Canvis de l'arbre de treball ----

  // Passa de l'arbre `from` a l'arbre `to` actualitzant índex i directori de treball.
  // Si `force` és fals, comprova que no es perden canvis locals.
  async checkoutTree(fromMap, toMap, { force = false, action = 'checkout' } = {}) {
    const index = await this.indexMap();
    if (!force) {
      const overwritten = [];
      const untrackedOverwritten = [];
      const paths = new Set([...fromMap.keys(), ...toMap.keys()]);
      for (const p of paths) {
        const f = fromMap.get(p);
        const t = toMap.get(p);
        if (f && t && f.oid === t.oid) continue;
        const i = index.get(p);
        const w = await this.workdirOid(p);
        if (!f && t) {
          if (i && i.oid !== t.oid) overwritten.push(p);
          else if (!i && w && w !== t.oid && !(await this.isIgnored(p))) untrackedOverwritten.push(p);
          continue;
        }
        // El fitxer canvia: ha d'estar sense modificar respecte de `from`.
        const iOid = i ? i.oid : null;
        if (iOid !== (f ? f.oid : null) || (w !== (f ? f.oid : null) && !(t && w === t.oid))) overwritten.push(p);
      }
      if (overwritten.length) {
        throw new GitError(
          `error: Your local changes to the following files would be overwritten by ${action}:\n` +
            overwritten.map((p) => `\t${p}\n`).join('') +
            `Please commit your changes or stash them before you ${action === 'checkout' ? 'switch branches' : action}.\nAborting`,
          1,
        );
      }
      if (untrackedOverwritten.length) {
        throw new GitError(
          `error: The following untracked working tree files would be overwritten by ${action}:\n` +
            untrackedOverwritten.map((p) => `\t${p}\n`).join('') +
            `Please move or remove them before you ${action === 'checkout' ? 'switch branches' : action}.\nAborting`,
          1,
        );
      }
    }
    const paths = new Set([...fromMap.keys(), ...toMap.keys(), ...(force ? index.keys() : [])]);
    for (const p of paths) {
      const f = fromMap.get(p);
      const t = toMap.get(p);
      const i = index.get(p);
      if (!force && f && t && f.oid === t.oid) continue;
      if (!t) {
        if (f || (force && i)) {
          this.removeWorkFile(p);
          if (i) await this.indexRemove(p);
        }
        continue;
      }
      if (force || !f || f.oid !== t.oid) {
        this.writeWorkFile(p, await this.readBlob(t.oid));
        if (!i || i.oid !== t.oid) await this.indexSet(p, t.oid, t.mode);
      }
    }
  }

  // ---- Història ----

  // Tots els commits accessibles des de `oids` (Map oid → commit).
  async collect(oids) {
    const seen = new Map();
    const stack = [...oids];
    while (stack.length) {
      const oid = stack.pop();
      if (!oid || seen.has(oid)) continue;
      const c = await this.readCommit(oid);
      seen.set(oid, c);
      stack.push(...c.parent);
    }
    return seen;
  }

  async isAncestor(ancestor, descendant) {
    if (ancestor === descendant) return true;
    const all = await this.collect([descendant]);
    return all.has(ancestor);
  }

  async mergeBase(a, b) {
    const bases = await git.findMergeBase({ ...this.opts, oids: [a, b] });
    return bases[0] || null;
  }

  async shortOid(oid) {
    return oid.slice(0, 7);
  }
}

export function subjectOf(message) {
  return message.split('\n')[0];
}
