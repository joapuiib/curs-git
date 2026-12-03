// Codis ANSI per acolorir l'eixida, com en una terminal real.

const wrap = (code) => (text) => `\x1b[${code}m${text}\x1b[0m`;

export const ansi = {
  bold: wrap('1'),
  dim: wrap('2'),
  red: wrap('31'),
  green: wrap('32'),
  yellow: wrap('33'),
  blue: wrap('34'),
  magenta: wrap('35'),
  cyan: wrap('36'),
  boldRed: wrap('1;31'),
  boldGreen: wrap('1;32'),
  boldYellow: wrap('1;33'),
  boldBlue: wrap('1;34'),
  boldCyan: wrap('1;36'),
};

const COLOR_CODES = {
  normal: '', black: '30', red: '31', green: '32', yellow: '33', blue: '34', magenta: '35', cyan: '36', white: '37',
};
const ATTR_CODES = { bold: '1', dim: '2', ul: '4', blink: '5', reverse: '7', italic: '3' };

// Converteix una especificació de color de Git (p. ex. "bold blue") en un codi ANSI.
export function gitColor(spec) {
  if (spec === 'reset') return '\x1b[0m';
  const codes = [];
  let fgSet = false;
  for (const word of spec.split(/\s+/).filter(Boolean)) {
    if (ATTR_CODES[word]) codes.push(ATTR_CODES[word]);
    else if (word in COLOR_CODES) {
      if (!fgSet) { if (COLOR_CODES[word]) codes.push(COLOR_CODES[word]); fgSet = true; }
      else if (COLOR_CODES[word]) codes.push(String(Number(COLOR_CODES[word]) + 10));
    }
  }
  return codes.length ? `\x1b[${codes.join(';')}m` : '';
}

const ESC_RE = /\x1b\[([0-9;]*)m/g;

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Converteix text amb codis ANSI en HTML amb classes `gs-…`.
export function ansiToHtml(text) {
  let html = '';
  let open = false;
  let last = 0;
  let m;
  ESC_RE.lastIndex = 0;
  while ((m = ESC_RE.exec(text))) {
    html += escapeHtml(text.slice(last, m.index));
    last = ESC_RE.lastIndex;
    if (open) { html += '</span>'; open = false; }
    const classes = [];
    for (const c of m[1].split(';')) {
      const n = Number(c);
      if (!c || n === 0) continue;
      if (n === 1) classes.push('gs-b');
      else if (n === 2) classes.push('gs-dim');
      else if (n === 3) classes.push('gs-i');
      else if (n === 4) classes.push('gs-u');
      else if (n >= 30 && n <= 37) classes.push(`gs-c${n - 30}`);
      else if (n >= 40 && n <= 47) classes.push(`gs-bg${n - 40}`);
    }
    if (classes.length) { html += `<span class="${classes.join(' ')}">`; open = true; }
  }
  html += escapeHtml(text.slice(last));
  if (open) html += '</span>';
  return html;
}
