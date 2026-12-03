// Anàlisi d'opcions de les ordres de Git.

import { GitError } from './repo.js';

// Amb --git-completion-helper (com Git real), parseOpts no analitza res: llança OptionList amb
// les opcions llargues de l'ordre perquè el terminal les puga autocompletar.
export class OptionList {
  constructor(options) { this.options = options; }
}

function longOptions(spec) {
  const value = new Set(spec.value || []);
  const alias = spec.alias || {};
  const names = [...(spec.bool || []), ...value, ...Object.keys(alias)].filter((n) => n.length > 1);
  // Les opcions amb valor acaben en '=' perquè el valor s'escriga just darrere.
  return [...new Set(names.map((n) => `--${n}${value.has(alias[n] || n) ? '=' : ''}`))].sort();
}

// spec: { bool: ['a', 'all', ...], value: ['m', 'message', ...], alias: { all: 'a' } }
// Les opcions curtes es poden combinar: -am "missatge".
export function parseOpts(args, spec, usage = '') {
  if (args.includes('--git-completion-helper')) throw new OptionList(longOptions(spec));
  const bool = new Set(spec.bool || []);
  const value = new Set(spec.value || []);
  const alias = spec.alias || {};
  const opts = {};
  const rest = [];
  const paths = [];
  let afterDashDash = false;

  const set = (name, v) => {
    name = alias[name] || name;
    if (value.has(name)) {
      if (!opts[name]) opts[name] = [];
      opts[name].push(v);
    } else opts[name] = v;
  };
  const unknown = (name, short) => {
    throw new GitError(`error: unknown ${short ? 'switch' : 'option'} \`${name}'${usage ? '\n' + usage : ''}`, 129);
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (afterDashDash) { paths.push(a); continue; }
    if (a === '--') { afterDashDash = true; continue; }
    if (a.startsWith('--') && a.length > 2) {
      const eq = a.indexOf('=');
      const name = eq >= 0 ? a.slice(2, eq) : a.slice(2);
      const resolved = alias[name] || name;
      if (value.has(resolved)) {
        if (eq >= 0) set(name, a.slice(eq + 1));
        else if (i + 1 < args.length) set(name, args[++i]);
        else throw new GitError(`error: option \`${name}' requires a value`, 129);
      } else if (bool.has(resolved)) {
        set(name, true);
      } else if (name.startsWith('no-') && bool.has(name.slice(3))) {
        set(name.slice(3), false);
      } else unknown(name, false);
      continue;
    }
    if (a.startsWith('-') && a.length > 1 && !/^-\d+$/.test(a)) {
      for (let j = 1; j < a.length; j++) {
        const f = a[j];
        const resolved = alias[f] || f;
        if (value.has(resolved)) {
          const v = a.slice(j + 1) || args[++i];
          if (v === undefined) throw new GitError(`error: switch \`${f}' requires a value`, 129);
          set(f, v);
          break;
        } else if (bool.has(resolved)) set(f, true);
        else unknown(f, true);
      }
      continue;
    }
    rest.push(a);
  }
  return { opts, rest, paths, afterDashDash };
}
