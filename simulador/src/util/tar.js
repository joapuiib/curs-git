// Crea un fitxer .tgz d'un directori de MemFS, per lliurar el repositori.

import pako from 'pako';

const enc = new TextEncoder();

function header(name, size, type, mtime) {
  const h = new Uint8Array(512);
  const put = (str, off, len) => h.set(enc.encode(str).subarray(0, len), off);
  const oct = (n, len) => n.toString(8).padStart(len - 1, '0') + '\0';
  let prefix = '';
  if (enc.encode(name).length > 100) {
    const i = name.lastIndexOf('/', 154);
    prefix = name.slice(0, i);
    name = name.slice(i + 1);
  }
  put(name, 0, 100);
  put(oct(type === '5' ? 0o755 : 0o644, 8), 100, 8);
  put(oct(1000, 8), 108, 8);
  put(oct(1000, 8), 116, 8);
  put(oct(size, 12), 124, 12);
  put(oct(mtime, 12), 136, 12);
  put('        ', 148, 8);
  put(type, 156, 1);
  put('ustar\0', 257, 6);
  put('00', 263, 2);
  put('alumne', 265, 32);
  put('alumne', 297, 32);
  put(prefix, 345, 155);
  let sum = 0;
  for (const b of h) sum += b;
  put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
  return h;
}

// `extra`: fitxers de text que s'afigen al costat del directori ({ 'nom.txt': 'contingut' }).
export function tgz(fs, dir, rootName, extra = {}) {
  const chunks = [];
  const mtime = Math.floor(Date.now() / 1000);
  for (const [name, text] of Object.entries(extra)) {
    const data = enc.encode(text);
    chunks.push(header(name, data.length, '0', mtime));
    chunks.push(data);
    const pad = (512 - (data.length % 512)) % 512;
    if (pad) chunks.push(new Uint8Array(pad));
  }
  const walk = (abs, rel) => {
    chunks.push(header(rel + '/', 0, '5', mtime));
    for (const name of fs.readdirSync(abs)) {
      const a = `${abs}/${name}`;
      const r = `${rel}/${name}`;
      if (fs.isDir(a)) walk(a, r);
      else {
        const data = fs.readFileSync(a);
        chunks.push(header(r, data.length, '0', mtime));
        chunks.push(data);
        const pad = (512 - (data.length % 512)) % 512;
        if (pad) chunks.push(new Uint8Array(pad));
      }
    }
  };
  walk(dir, rootName);
  chunks.push(new Uint8Array(1024));
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const tar = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { tar.set(c, off); off += c.length; }
  return pako.gzip(tar);
}
