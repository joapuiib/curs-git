// Sistema de fitxers en memòria amb l'API `promises` que necessita isomorphic-git.
// Es pot serialitzar per guardar-lo en el navegador.

const enc = new TextEncoder();
const dec = new TextDecoder();

let clock = Date.now();
const tick = () => {
  const now = Date.now();
  clock = now > clock ? now : clock + 1;
  return clock;
};

let inoCounter = 1;

function fsError(code, syscall, path) {
  const messages = {
    ENOENT: 'no such file or directory',
    EEXIST: 'file already exists',
    ENOTDIR: 'not a directory',
    EISDIR: 'illegal operation on a directory',
    ENOTEMPTY: 'directory not empty',
  };
  const err = new Error(`${code}: ${messages[code] || code}, ${syscall} '${path}'`);
  err.code = code;
  err.path = path;
  return err;
}

export function normalize(path) {
  const parts = [];
  for (const p of path.split('/')) {
    if (p === '' || p === '.') continue;
    if (p === '..') parts.pop();
    else parts.push(p);
  }
  return '/' + parts.join('/');
}

export function dirname(path) {
  const n = normalize(path);
  const i = n.lastIndexOf('/');
  return i <= 0 ? '/' : n.slice(0, i);
}

export function basename(path) {
  const n = normalize(path);
  return n.slice(n.lastIndexOf('/') + 1);
}

class Stat {
  constructor(node) {
    this.type = node.type;
    this.mode = node.mode;
    this.size = node.type === 'file' ? node.data.length : 0;
    this.ino = node.ino;
    this.mtimeMs = node.mtimeMs;
    this.ctimeMs = node.ctimeMs;
    this.mtime = new Date(node.mtimeMs);
    this.ctime = new Date(node.ctimeMs);
    this.uid = 1;
    this.gid = 1;
    this.dev = 1;
  }
  isFile() { return this.type === 'file'; }
  isDirectory() { return this.type === 'dir'; }
  isSymbolicLink() { return this.type === 'symlink'; }
}

export class MemFS {
  constructor() {
    this.root = this._dir();
    this.promises = {
      readFile: this.readFile.bind(this),
      writeFile: this.writeFile.bind(this),
      unlink: this.unlink.bind(this),
      readdir: this.readdir.bind(this),
      mkdir: this.mkdir.bind(this),
      rmdir: this.rmdir.bind(this),
      stat: this.stat.bind(this),
      lstat: this.stat.bind(this),
      readlink: this.readlink.bind(this),
      symlink: this.symlink.bind(this),
      chmod: async () => {},
    };
  }

  _dir() {
    const t = tick();
    return { type: 'dir', mode: 0o40755, children: new Map(), ino: inoCounter++, mtimeMs: t, ctimeMs: t };
  }

  _lookup(path) {
    const parts = normalize(path).split('/').filter(Boolean);
    let node = this.root;
    for (const p of parts) {
      if (node.type !== 'dir') return null;
      node = node.children.get(p);
      if (!node) return null;
    }
    return node;
  }

  _parent(path, syscall) {
    const parent = this._lookup(dirname(path));
    if (!parent) throw fsError('ENOENT', syscall, path);
    if (parent.type !== 'dir') throw fsError('ENOTDIR', syscall, path);
    return parent;
  }

  // ---- API síncrona (per a la shell) ----

  exists(path) { return this._lookup(path) !== null; }
  isDir(path) { const n = this._lookup(path); return !!n && n.type === 'dir'; }
  isFile(path) { const n = this._lookup(path); return !!n && n.type === 'file'; }

  readFileSync(path, encoding) {
    const node = this._lookup(path);
    if (!node) throw fsError('ENOENT', 'open', path);
    if (node.type === 'dir') throw fsError('EISDIR', 'read', path);
    return encoding ? dec.decode(node.data) : node.data;
  }

  writeFileSync(path, data, mode) {
    const parent = this._parent(path, 'open');
    const name = basename(path);
    const bytes = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data);
    const existing = parent.children.get(name);
    if (existing && existing.type === 'dir') throw fsError('EISDIR', 'open', path);
    const t = tick();
    if (existing) {
      existing.data = bytes;
      existing.mtimeMs = t;
      existing.ctimeMs = t;
      if (mode) existing.mode = mode;
    } else {
      parent.children.set(name, {
        type: 'file', mode: mode || 0o100644, data: bytes, ino: inoCounter++, mtimeMs: t, ctimeMs: t,
      });
      parent.mtimeMs = t;
    }
  }

  readdirSync(path) {
    const node = this._lookup(path);
    if (!node) throw fsError('ENOENT', 'scandir', path);
    if (node.type !== 'dir') throw fsError('ENOTDIR', 'scandir', path);
    return [...node.children.keys()].sort();
  }

  mkdirSync(path, recursive = false) {
    const n = normalize(path);
    if (recursive) {
      let cur = '';
      for (const p of n.split('/').filter(Boolean)) {
        cur += '/' + p;
        const node = this._lookup(cur);
        if (!node) this.mkdirSync(cur);
        else if (node.type !== 'dir') throw fsError('ENOTDIR', 'mkdir', cur);
      }
      return;
    }
    const parent = this._parent(n, 'mkdir');
    const name = basename(n);
    if (parent.children.has(name)) throw fsError('EEXIST', 'mkdir', path);
    parent.children.set(name, this._dir());
  }

  unlinkSync(path) {
    const parent = this._parent(path, 'unlink');
    const name = basename(path);
    const node = parent.children.get(name);
    if (!node) throw fsError('ENOENT', 'unlink', path);
    if (node.type === 'dir') throw fsError('EISDIR', 'unlink', path);
    parent.children.delete(name);
  }

  rmdirSync(path) {
    const parent = this._parent(path, 'rmdir');
    const name = basename(path);
    const node = parent.children.get(name);
    if (!node) throw fsError('ENOENT', 'rmdir', path);
    if (node.type !== 'dir') throw fsError('ENOTDIR', 'rmdir', path);
    if (node.children.size) throw fsError('ENOTEMPTY', 'rmdir', path);
    parent.children.delete(name);
  }

  rmRecursive(path) {
    const parent = this._parent(path, 'rm');
    if (!parent.children.delete(basename(path))) throw fsError('ENOENT', 'rm', path);
  }

  rename(from, to) {
    const node = this._lookup(from);
    if (!node) throw fsError('ENOENT', 'rename', from);
    const dest = this._parent(to, 'rename');
    this._parent(from, 'rename').children.delete(basename(from));
    dest.children.set(basename(to), node);
  }

  copy(from, to) {
    const node = this._lookup(from);
    if (!node) throw fsError('ENOENT', 'copy', from);
    const clone = (n) => {
      const t = tick();
      if (n.type === 'dir') {
        const d = this._dir();
        for (const [k, v] of n.children) d.children.set(k, clone(v));
        return d;
      }
      return { ...n, data: new Uint8Array(n.data), ino: inoCounter++, mtimeMs: t, ctimeMs: t };
    };
    this._parent(to, 'copy').children.set(basename(to), clone(node));
  }

  // ---- API asíncrona (per a isomorphic-git) ----

  async readFile(path, opts) {
    const encoding = typeof opts === 'string' ? opts : opts && opts.encoding;
    return this.readFileSync(path, encoding);
  }

  async writeFile(path, data, opts) {
    const mode = opts && typeof opts === 'object' ? opts.mode : undefined;
    this.writeFileSync(path, data, mode === 0o777 ? 0o100755 : undefined);
  }

  async unlink(path) { this.unlinkSync(path); }
  async readdir(path) { return this.readdirSync(path); }
  async mkdir(path) { this.mkdirSync(path); }
  async rmdir(path) { this.rmdirSync(path); }

  async stat(path) {
    const node = this._lookup(path);
    if (!node) throw fsError('ENOENT', 'stat', path);
    return new Stat(node);
  }

  async readlink(path) {
    const node = this._lookup(path);
    if (!node || node.type !== 'symlink') throw fsError('ENOENT', 'readlink', path);
    return node.target;
  }

  async symlink(target, path) {
    const parent = this._parent(path, 'symlink');
    const t = tick();
    parent.children.set(basename(path), {
      type: 'symlink', mode: 0o120000, target, data: enc.encode(target), ino: inoCounter++, mtimeMs: t, ctimeMs: t,
    });
  }

  // ---- Serialització ----

  // Serialitza el subarbre de `path` (null si no existeix). `encode` transforma
  // el contingut de cada fitxer (per defecte, base64).
  exportTree(path = '/', encode = bytesToBase64) {
    const ser = (node) => {
      if (node.type === 'dir') {
        const c = {};
        for (const [k, v] of node.children) c[k] = ser(v);
        return { t: 'd', c };
      }
      if (node.type === 'symlink') return { t: 'l', l: node.target };
      return { t: 'f', m: node.mode, d: encode(node.data) };
    };
    const node = this._lookup(path);
    return node ? ser(node) : null;
  }

  // Substitueix el subarbre de `path` pel serialitzat (o l'esborra si és null).
  importTree(path, json, decode = base64ToBytes) {
    const des = (j) => {
      const t = tick();
      if (j.t === 'd') {
        const d = this._dir();
        for (const [k, v] of Object.entries(j.c)) d.children.set(k, des(v));
        return d;
      }
      if (j.t === 'l') return { type: 'symlink', mode: 0o120000, target: j.l, data: enc.encode(j.l), ino: inoCounter++, mtimeMs: t, ctimeMs: t };
      return { type: 'file', mode: j.m, data: decode(j.d), ino: inoCounter++, mtimeMs: t, ctimeMs: t };
    };
    const n = normalize(path);
    if (n === '/') {
      this.root = json ? des(json) : this._dir();
      return;
    }
    if (!json) {
      if (this.exists(n)) this.rmRecursive(n);
      return;
    }
    this.mkdirSync(dirname(n), true);
    this._parent(n, 'import').children.set(basename(n), des(json));
  }

  toJSON() {
    return this.exportTree('/');
  }

  static fromJSON(json) {
    const fs = new MemFS();
    fs.importTree('/', json);
    return fs;
  }
}

function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

function base64ToBytes(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
