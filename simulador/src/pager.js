// Paginador a l'estil de less, per a les eixides llargues (git log, git show, help...).
//
// Com Git amb LESS=FRX: si l'eixida cap en la pantalla s'escriu directament (F), i en eixir
// amb q l'última pàgina es queda en la terminal (X). L'ordre `less` obri sempre el paginador
// i, en eixir, la terminal queda com estava.

import { ansiToHtml } from './util/ansi.js';

const ESC = /\x1b\[[0-9;]*m/g;

export function stripAnsi(text) {
  return text.replace(ESC, '');
}

// Divideix el text en files de pantalla de `cols` columnes, conservant els colors:
// cada fila tallada torna a començar amb el color que tenia la fila anterior.
export function wrapLines(text, cols) {
  const lines = text.replace(/\n$/, '').split('\n');
  const rows = [];
  for (let raw of lines) {
    // Tabuladors cada 8 columnes, com en una terminal
    let col = 0;
    let line = '';
    for (let i = 0; i < raw.length; i++) {
      const m = raw[i] === '\x1b' ? raw.slice(i).match(/^\x1b\[[0-9;]*m/) : null;
      if (m) { line += m[0]; i += m[0].length - 1; continue; }
      if (raw[i] === '\t') {
        const n = 8 - (col % 8);
        line += ' '.repeat(n);
        col += n;
      } else {
        line += raw[i];
        col++;
      }
    }
    raw = line;
    let current = '';
    let width = 0;
    let style = '';
    for (let i = 0; i < raw.length; i++) {
      const m = raw[i] === '\x1b' ? raw.slice(i).match(/^\x1b\[([0-9;]*)m/) : null;
      if (m) {
        current += m[0];
        style = !m[1] || /^0+$/.test(m[1]) ? '' : m[0];
        i += m[0].length - 1;
        continue;
      }
      if (width === cols) {
        rows.push(current + (style ? '\x1b[0m' : ''));
        current = style;
        width = 0;
      }
      current += raw[i];
      width++;
    }
    rows.push(current);
  }
  return rows;
}

// Expressió de cerca: com less, una expressió regular; si no és vàlida, text literal.
export function searchRegExp(pattern) {
  try {
    return new RegExp(pattern);
  } catch {
    return new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  }
}

const HELP = `
                   ORDRES DEL PAGINADOR (less)

  q  :q  Q           Ix del paginador.
  h  H               Mostra aquesta ajuda.

  espai  f  AvPàg    Avança una pàgina.
  b  RePàg           Retrocedeix una pàgina.
  Retorn  j  ↓  e    Avança una línia.
  k  ↑  y            Retrocedeix una línia.
  d  u               Avança o retrocedeix mitja pàgina.
  g  <  Inici        Va al principi.
  G  >  Fi           Va al final.

  /patró             Busca cap avant.
  ?patró             Busca cap arrere.
  n  N               Repeteix la cerca (en el mateix sentit o al revés).

  En la terminal real, git log, git show, git diff i git help també
  s'obrin amb less quan l'eixida no cap en la pantalla.
`;

function el(tag, attrs = {}) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

export class Pager {
  // `area`: element que ha de cobrir (la terminal). El paginador es posa en `container`.
  constructor(container, area) {
    this.area = area;
    this.root = el('div', { class: 'gs-pager', hidden: '', tabindex: '0', role: 'document', 'aria-label': 'Paginador: prem q per eixir' });
    this.text = el('pre', { class: 'gs-pager__text' });
    this.status = el('div', { class: 'gs-pager__status' });
    this.prompt = el('span', { class: 'gs-pager__prompt' });
    this.hint = el('span', { class: 'gs-pager__hint' });
    this.hint.textContent = 'q: eixir · espai/b: pàgina · ↑/↓: línia · /: busca · h: ajuda';
    this.status.append(this.prompt, this.hint);
    this.root.append(this.text, this.status);
    container.append(this.root);
    this.root.addEventListener('keydown', (e) => this.onKey(e));
    this.root.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.scrollBy(Math.sign(e.deltaY) * 3);
    }, { passive: false });
    this.observer = new ResizeObserver(() => { if (!this.root.hidden) this.layout(); });
    this.observer.observe(area);
  }

  // Mida d'un caràcter i de la pantalla de la terminal, en files i columnes.
  measure() {
    const probe = el('pre', { class: 'gs-pager__text gs-pager__probe' });
    probe.textContent = 'MMMMMMMMMM';
    this.root.parentElement.append(probe);
    const charW = probe.getBoundingClientRect().width / 10 || 7.2;
    const lineH = probe.getBoundingClientRect().height || 17;
    probe.remove();
    const style = getComputedStyle(this.area);
    const padX = parseFloat(style.paddingLeft || 0) + parseFloat(style.paddingRight || 0);
    const padY = parseFloat(style.paddingTop || 0) + parseFloat(style.paddingBottom || 0);
    const w = this.area.clientWidth - padX;
    const h = this.area.clientHeight - padY;
    return {
      cols: w > 0 ? Math.max(20, Math.floor(w / charW)) : 80,
      rows: h > 0 ? Math.max(3, Math.floor(h / lineH)) : 24,
      lineH,
    };
  }

  // F de LESS=FRX: l'eixida cap en una pantalla (deixant una línia per al prompt).
  fits(text) {
    const { cols, rows } = this.measure();
    return wrapLines(text, cols).length < rows;
  }

  // Obri el paginador. Es resol en eixir amb les files que es veien en aquell moment.
  open(text) {
    this.source = text;
    this.helpMode = null;
    this.top = 0;
    this.regex = null;
    this.message = '';
    this.input = null;
    this.root.hidden = false;
    this.layout();
    this.root.focus({ preventScroll: true });
    return new Promise((resolve) => { this.resolve = resolve; });
  }

  layout() {
    const a = this.area;
    Object.assign(this.root.style, {
      left: `${a.offsetLeft}px`,
      top: `${a.offsetTop}px`,
      width: `${a.offsetWidth}px`,
      height: `${a.offsetHeight}px`,
    });
    const { cols, rows } = this.measure();
    this.page = Math.max(1, rows - 1);
    this.rows = wrapLines(this.helpMode ? HELP : this.source, cols);
    this.top = Math.min(this.top, this.maxTop());
    this.render();
  }

  maxTop() {
    return Math.max(0, this.rows.length - this.page);
  }

  scrollBy(n) {
    this.message = '';
    this.top = Math.max(0, Math.min(this.maxTop(), this.top + n));
    this.render();
  }

  visible() {
    return this.rows.slice(this.top, this.top + this.page);
  }

  render() {
    const shown = this.visible();
    const html = shown.map((r) => ansiToHtml(r));
    while (html.length < this.page) html.push('<span class="gs-pager__tilde">~</span>');
    this.text.innerHTML = html.join('\n');
    if (this.regex) this.highlight();
    const end = this.top >= this.maxTop();
    if (this.input !== null) this.prompt.textContent = `${this.input.dir}${this.input.text}`;
    else if (this.message) this.prompt.textContent = this.message;
    else if (this.helpMode) this.prompt.textContent = end ? 'HELP -- END -- Prem q per tornar' : 'HELP -- Prem q per tornar';
    else this.prompt.textContent = end ? '(END)' : ':';
    this.prompt.classList.toggle('gs-pager__prompt--end', this.input === null && !this.message && end);
  }

  // Ressalta les coincidències de la cerca en el text visible.
  highlight() {
    const re = new RegExp(this.regex.source, 'g');
    const walker = document.createTreeWalker(this.text, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const t = node.nodeValue;
      re.lastIndex = 0;
      if (!re.test(t)) continue;
      re.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0;
      let m;
      while ((m = re.exec(t))) {
        if (!m[0]) { re.lastIndex++; continue; }
        frag.append(t.slice(last, m.index));
        const mark = el('mark', { class: 'gs-pager__match' });
        mark.textContent = m[0];
        frag.append(mark);
        last = m.index + m[0].length;
      }
      frag.append(t.slice(last));
      node.replaceWith(frag);
    }
  }

  // Busca des de la fila següent a la de dalt (o l'anterior) i la porta dalt de tot.
  find(forward) {
    if (!this.regex) return;
    const plain = this.rows.map(stripAnsi);
    let found = -1;
    if (forward) {
      for (let i = this.top + 1; i < plain.length; i++) if (this.regex.test(plain[i])) { found = i; break; }
    } else {
      for (let i = this.top - 1; i >= 0; i--) if (this.regex.test(plain[i])) { found = i; break; }
    }
    if (found < 0) {
      this.message = 'Pattern not found';
      this.render();
      return;
    }
    this.top = Math.min(found, this.maxTop());
    // Si la coincidència és en l'última pàgina, el paginador no pot portar-la dalt.
    this.message = '';
    this.render();
  }

  close() {
    const shown = this.visible();
    this.root.hidden = true;
    const resolve = this.resolve;
    this.resolve = null;
    if (resolve) resolve(shown);
  }

  onKey(e) {
    e.stopPropagation();
    if (this.input !== null) return this.onInputKey(e);
    const k = e.key;
    const ctrl = e.ctrlKey || e.metaKey;
    const handled = () => e.preventDefault();
    if (ctrl && !['f', 'b', 'd', 'u', 'n', 'p', 'e', 'y', 'v', 'c'].includes(k)) return;
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(k)) return;
    handled();
    // Un missatge (Pattern not found...) només dura fins a la tecla següent.
    this.message = '';
    if (k === 'q' || k === 'Q') {
      if (this.helpMode) {
        this.top = this.helpMode.top;
        this.helpMode = null;
        this.layout();
      } else this.close();
    } else if (k === 'h' || k === 'H') {
      if (!this.helpMode) {
        this.helpMode = { top: this.top };
        this.top = 0;
        this.layout();
      }
    } else if (k === ' ' || k === 'f' || k === 'PageDown' || (ctrl && (k === 'f' || k === 'v'))) this.scrollBy(this.page);
    else if (k === 'b' || k === 'PageUp' || (ctrl && k === 'b')) this.scrollBy(-this.page);
    else if (k === 'Enter' || k === 'j' || k === 'e' || k === 'ArrowDown' || (ctrl && (k === 'n' || k === 'e'))) this.scrollBy(1);
    else if (k === 'k' || k === 'y' || k === 'ArrowUp' || (ctrl && (k === 'p' || k === 'y'))) this.scrollBy(-1);
    else if (k === 'd' || (ctrl && k === 'd')) this.scrollBy(Math.ceil(this.page / 2));
    else if (k === 'u' || (ctrl && k === 'u')) this.scrollBy(-Math.ceil(this.page / 2));
    else if (k === 'g' || k === '<' || k === 'Home') this.scrollBy(-this.rows.length);
    else if (k === 'G' || k === '>' || k === 'End') this.scrollBy(this.rows.length);
    else if (k === '/' || k === '?') {
      this.input = { dir: k, text: '' };
      this.render();
    } else if (k === 'n' || k === 'N') {
      if (!this.regex) {
        this.message = 'No previous regular expression';
        this.render();
      } else this.find((k === 'n') === this.searchForward);
    } else if (k === ':') {
      this.input = { dir: ':', text: '' };
      this.render();
    } else if (k === 'Escape' || (ctrl && k === 'c')) {
      this.message = 'Prem q per eixir del paginador';
      this.render();
    }
  }

  onInputKey(e) {
    e.preventDefault();
    const inp = this.input;
    if (e.key === 'Enter') {
      this.input = null;
      if (inp.dir === ':') {
        if (inp.text === 'q' || inp.text === 'q!') this.close();
        else this.render();
        return;
      }
      if (inp.text) {
        this.regex = searchRegExp(inp.text);
        this.searchForward = inp.dir === '/';
      }
      this.find(this.searchForward);
    } else if (e.key === 'Escape' || (e.ctrlKey && (e.key === 'c' || e.key === 'g'))) {
      this.input = null;
      this.render();
    } else if (e.key === 'Backspace') {
      if (!inp.text) this.input = null;
      else inp.text = inp.text.slice(0, -1);
      this.render();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      inp.text += e.key;
      this.render();
    }
  }
}
