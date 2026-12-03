// Lectura i escriptura de fitxers de configuració de Git (.git/config i ~/.gitconfig).

export function parseConfig(text) {
  const entries = [];
  let section = null;
  let subsection = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const sec = line.match(/^\[\s*([A-Za-z0-9.-]+)(?:\s+"(.*)")?\s*\]$/);
    if (sec) {
      section = sec[1].toLowerCase();
      subsection = sec[2] ?? null;
      const dot = section.indexOf('.');
      if (dot >= 0 && subsection === null) {
        subsection = section.slice(dot + 1);
        section = section.slice(0, dot);
      }
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9-]+)\s*(?:=\s*(.*))?$/);
    if (!kv || !section) continue;
    entries.push({ section, subsection, key: kv[1].toLowerCase(), value: unquote(kv[2] ?? 'true') });
  }
  return entries;
}

function unquote(v) {
  // Elimina comentaris finals i cometes, com fa Git.
  let out = '';
  let inQuote = false;
  for (let i = 0; i < v.length; i++) {
    const c = v[i];
    if (c === '\\' && i + 1 < v.length) {
      const n = v[++i];
      out += n === 'n' ? '\n' : n === 't' ? '\t' : n;
    } else if (c === '"') inQuote = !inQuote;
    else if ((c === '#' || c === ';') && !inQuote) break;
    else out += c;
  }
  return out.trim();
}

function quote(v) {
  if (/^[^"\\#;]*$/.test(v) && v.trim() === v && v !== '') return v;
  return '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

export function serializeConfig(entries) {
  const groups = new Map();
  for (const e of entries) {
    const id = e.subsection !== null ? `${e.section} "${e.subsection}"` : e.section;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(e);
  }
  let out = '';
  for (const [id, list] of groups) {
    out += `[${id}]\n`;
    for (const e of list) out += `\t${e.key} = ${quote(e.value)}\n`;
  }
  return out;
}

// Separa una clau com "branch.main.remote" en { section, subsection, key }.
export function splitKey(name) {
  const first = name.indexOf('.');
  const last = name.lastIndexOf('.');
  if (first < 0 || first === last && first === name.length - 1) return null;
  return {
    section: name.slice(0, first).toLowerCase(),
    subsection: first === last ? null : name.slice(first + 1, last),
    key: name.slice(last + 1).toLowerCase(),
  };
}

export function formatKey(e) {
  return e.subsection !== null ? `${e.section}.${e.subsection}.${e.key}` : `${e.section}.${e.key}`;
}

export class ConfigFile {
  constructor(fs, path) {
    this.fs = fs;
    this.path = path;
  }

  read() {
    if (!this.path || !this.fs.isFile(this.path)) return [];
    return parseConfig(this.fs.readFileSync(this.path, 'utf8'));
  }

  write(entries) {
    this.fs.writeFileSync(this.path, serializeConfig(entries));
  }

  get(name) {
    const k = splitKey(name);
    if (!k) return undefined;
    const matches = this.read().filter((e) => e.section === k.section && e.subsection === k.subsection && e.key === k.key);
    return matches.length ? matches[matches.length - 1].value : undefined;
  }

  set(name, value) {
    const k = splitKey(name);
    if (!k) throw new Error(`key does not contain a section: ${name}`);
    const entries = this.read();
    const existing = entries.filter((e) => e.section === k.section && e.subsection === k.subsection && e.key === k.key);
    if (existing.length) existing[existing.length - 1].value = value;
    else {
      // Insereix al final de la secció existent per mantindre l'ordre.
      let idx = -1;
      entries.forEach((e, i) => { if (e.section === k.section && e.subsection === k.subsection) idx = i; });
      const entry = { ...k, value };
      if (idx >= 0) entries.splice(idx + 1, 0, entry);
      else entries.push(entry);
    }
    this.write(entries);
  }

  unset(name) {
    const k = splitKey(name);
    if (!k) return false;
    const entries = this.read();
    const rest = entries.filter((e) => !(e.section === k.section && e.subsection === k.subsection && e.key === k.key));
    if (rest.length === entries.length) return false;
    this.write(rest);
    return true;
  }

  renameSection(section, from, to) {
    const entries = this.read();
    let changed = false;
    for (const e of entries) {
      if (e.section === section && e.subsection === from) { e.subsection = to; changed = true; }
    }
    if (changed) this.write(entries);
  }

  removeSection(section, subsection) {
    const entries = this.read();
    const rest = entries.filter((e) => !(e.section === section && e.subsection === subsection));
    if (rest.length !== entries.length) this.write(rest);
  }
}
