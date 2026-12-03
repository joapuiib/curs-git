// Punts de control: una còpia del directori de l'exercici per a cada pas completat.
//
// Els fitxers es guarden una sola vegada en un magatzem indexat pel seu contingut
// (els objectes de Git no canvien d'un pas a l'altre), i cada punt de control només
// guarda l'arbre de directoris amb la clau de cada fitxer.

function hash(bytes) {
  // Dos FNV-1a de 32 bits amb llavors diferents i la mida: col·lisions improbables.
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ bytes.length;
  for (let i = 0; i < bytes.length; i++) {
    a = Math.imul(a ^ bytes[i], 0x01000193);
    b = Math.imul(b ^ bytes[i], 0x5bd1e995);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0') + bytes.length.toString(36);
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

function blobKeys(tree, out) {
  if (!tree) return out;
  if (tree.t === 'f') out.add(tree.d);
  else if (tree.t === 'd') for (const c of Object.values(tree.c)) blobKeys(c, out);
  return out;
}

export class Checkpoints {
  constructor(data) {
    this.blobs = (data && data.blobs) || {};
    this.points = (data && data.points) || {};
  }

  has(key) {
    return Object.hasOwn(this.points, key);
  }

  // Guarda l'estat dels directoris `dirs` (un o diversos: el repositori de l'exercici, un clon,
  // el remot...) i el directori actual de la shell per al pas `key`.
  save(key, fs, dirs, cwd) {
    const trees = {};
    for (const dir of [].concat(dirs)) {
      trees[dir] = fs.exportTree(dir, (bytes) => {
        const k = hash(bytes);
        if (!Object.hasOwn(this.blobs, k)) this.blobs[k] = bytesToBase64(bytes);
        return k;
      });
    }
    this.points[key] = { trees, cwd };
  }

  // Torna els directoris a l'estat del pas `key`. Retorna el directori actual que tenia la shell.
  // `legacyDir`: directori dels punts de control antics, que en guardaven només un.
  restore(key, fs, legacyDir) {
    const point = this.points[key];
    if (!point) throw new Error(`no hi ha cap punt de control per al pas ${key}`);
    const trees = point.trees || { [legacyDir]: point.tree };
    for (const [dir, tree] of Object.entries(trees)) {
      fs.importTree(dir, tree, (k) => {
        if (!Object.hasOwn(this.blobs, k)) throw new Error(`falta el contingut ${k} del punt de control`);
        return base64ToBytes(this.blobs[k]);
      });
    }
    return point.cwd;
  }

  // Conserva només els punts de control de `keys` i esborra el contingut que ja no s'usa.
  keepOnly(keys) {
    const keep = new Set(keys);
    for (const k of Object.keys(this.points)) if (!keep.has(k)) delete this.points[k];
    const used = new Set();
    for (const p of Object.values(this.points)) {
      for (const t of p.trees ? Object.values(p.trees) : [p.tree]) blobKeys(t, used);
    }
    for (const k of Object.keys(this.blobs)) if (!used.has(k)) delete this.blobs[k];
  }

  clear() {
    this.blobs = {};
    this.points = {};
  }

  toJSON() {
    return { blobs: this.blobs, points: this.points };
  }
}
