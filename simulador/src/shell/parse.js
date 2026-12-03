// Analitzador de línies d'ordres: cometes, variables, redireccions i operadors.

const OPERATORS = ['&&', '||', ';', '|'];

// Torna una llista de { op, argv, redirects } on `op` és l'operador que precedeix l'ordre.
// Cada paraula és { text, glob } on `glob` indica si es pot expandir amb comodins.
export function parse(line, env) {
  const tokens = tokenize(line, env);
  const commands = [];
  let current = { op: null, words: [], redirects: [] };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'op') {
      if (t.value === '|') throw new Error('les canonades (|) no estan disponibles en el simulador');
      if (!current.words.length) throw new Error(`syntax error near unexpected token \`${t.value}'`);
      commands.push(current);
      current = { op: t.value, words: [], redirects: [] };
    } else if (t.type === 'redirect') {
      const target = tokens[++i];
      if (!target || target.type !== 'word') throw new Error("syntax error near unexpected token `newline'");
      current.redirects.push({ op: t.value, target: target.text });
    } else {
      current.words.push(t);
    }
  }
  if (current.words.length) commands.push(current);
  else if (current.op) throw new Error("syntax error: unexpected end of file");
  return commands;
}

function tokenize(line, env) {
  const tokens = [];
  let i = 0;
  let word = null;
  const startWord = () => { if (!word) word = { type: 'word', text: '', glob: false, quoted: false }; };
  const endWord = () => { if (word) { tokens.push(word); word = null; } };

  const expandVar = () => {
    // i apunta al caràcter després de '$'
    let name = '';
    if (line[i] === '{') {
      const end = line.indexOf('}', i);
      if (end < 0) throw new Error('bad substitution');
      name = line.slice(i + 1, end);
      i = end + 1;
    } else {
      while (i < line.length && /[A-Za-z0-9_?]/.test(line[i])) name += line[i++];
    }
    if (!name) return '$';
    return env[name] ?? '';
  };

  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') { endWord(); i++; continue; }
    if (c === '#' && !word) break;

    const op = OPERATORS.find((o) => line.startsWith(o, i));
    if (op) { endWord(); tokens.push({ type: 'op', value: op }); i += op.length; continue; }

    if (c === '>' || (c === '2' && line[i + 1] === '>' && !word)) {
      endWord();
      let value = '';
      if (c === '2') { value = '2'; i++; }
      if (line[i + 1] === '>') { value += '>>'; i += 2; } else { value += '>'; i++; }
      tokens.push({ type: 'redirect', value });
      continue;
    }
    if (c === '<') throw new Error("la redirecció d'entrada (<) no està disponible en el simulador");

    startWord();
    if (c === "'") {
      const end = line.indexOf("'", i + 1);
      if (end < 0) throw new Error("unexpected EOF while looking for matching `''");
      word.text += line.slice(i + 1, end);
      word.quoted = true;
      i = end + 1;
    } else if (c === '"') {
      i++;
      word.quoted = true;
      while (i < line.length && line[i] !== '"') {
        if (line[i] === '\\' && '"\\$`'.includes(line[i + 1])) { word.text += line[i + 1]; i += 2; }
        else if (line[i] === '$') { i++; word.text += expandVar(); }
        else word.text += line[i++];
      }
      if (i >= line.length) throw new Error('unexpected EOF while looking for matching `"\'');
      i++;
    } else if (c === '\\') {
      word.text += line[i + 1] ?? '';
      i += 2;
    } else if (c === '$') {
      i++;
      word.text += expandVar();
    } else if (c === '~' && word.text === '' && (line[i + 1] === undefined || '/ '.includes(line[i + 1]))) {
      word.text += env.HOME;
      i++;
    } else {
      if (c === '*' || c === '?') word.glob = true;
      word.text += c;
      i++;
    }
  }
  endWord();
  return tokens;
}

// Converteix un patró amb comodins en una expressió regular.
export function globToRegExp(pattern) {
  let re = '^';
  for (const c of pattern) {
    if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(re + '$');
}
