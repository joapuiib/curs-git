// Interfície del simulador: terminal, editor, panell i passos de l'exercici.

import { MemFS, normalize, dirname, basename } from './memfs.js';
import { Shell, COMMAND_NAMES, HOME } from './shell/shell.js';
import { GIT_COMMANDS, gitCommandOptions } from './git/main.js';
import { ConfigFile, formatKey } from './git/config.js';
import { ansiToHtml, ansi } from './util/ansi.js';
import { buildHelpers, parseRepos, evaluate } from './checks.js';
import { GraphView } from './graph-view.js';
import { Pager } from './pager.js';
import { GITHUB_ROOT } from './git/remote.js';
import { tgz } from './util/tar.js';
import { Checkpoints } from './checkpoints.js';

const STORE = 'gitsim:v1';
// Autocompletat de git config: claus que llig el simulador.
const CONFIG_KEYS = [
  'user.name', 'user.email', 'init.defaultBranch', 'core.editor', 'core.pager',
  'pull.rebase', 'pull.ff', 'merge.ff', 'push.default', 'push.autoSetupRemote',
  'fetch.prune', 'branch.autoSetupMerge', 'checkout.guess', 'alias.',
];
const ICONS = {
  graph: '<svg viewBox="0 0 24 24"><path d="M7 3a3 3 0 0 0-1 5.83v6.34A3 3 0 1 0 8 18.17V17a3 3 0 0 1 3-3h2a5 5 0 0 0 5-5v-.17A3 3 0 1 0 16 8.83V9a3 3 0 0 1-3 3h-2c-1.1 0-2.14.3-3 .82V8.83A3 3 0 0 0 7 3m0 2a1 1 0 1 1 0 2 1 1 0 0 1 0-2m10 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2M7 19a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>',
  split: '<svg viewBox="0 0 24 24"><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5m2 0v14h6V5H5m8 0v14h6V5h-6Z"/></svg>',
  terminal: '<svg viewBox="0 0 24 24"><path d="M20 19V7H4v12h16m0-16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16m-7 14v-2h5v2h-5m-3.42-4L5.57 9H8.4l3.3 3.3c.39.39.39 1.03 0 1.42L8.42 17H5.59l3.99-4Z"/></svg>',
  minimize: '<svg viewBox="0 0 24 24"><path d="M7.41 8.58 12 13.17l4.59-4.59L18 10l-6 6-6-6 1.41-1.42Z"/></svg>',
  reset: '<svg viewBox="0 0 24 24"><path d="M12 4C14.1 4 16.1 4.8 17.6 6.3C20.7 9.4 20.7 14.5 17.6 17.6C15.8 19.5 13.3 20.2 10.9 19.9L11.4 17.9C13.1 18.1 14.9 17.5 16.2 16.2C18.5 13.9 18.5 10.1 16.2 7.7C15.1 6.6 13.5 6 12 6V10.6L7 5.6L12 .6V4M6.3 17.6C3.7 15 3.3 11 5.1 7.9L6.6 9.4C5.5 11.6 5.9 14.4 7.8 16.2C8.3 16.7 8.9 17.1 9.6 17.4L9 19.4C8 19 7.1 18.4 6.3 17.6Z"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5m14-9h-4V3H9v6H5l7 7 7-7Z"/></svg>',
  rewind: '<svg viewBox="0 0 24 24"><path d="M13.5 8H12v5l4.28 2.54.72-1.21-3.5-2.08V8M13 3a9 9 0 0 0-9 9H1l3.96 4.03L9 12H6a7 7 0 0 1 7-7 7 7 0 0 1 7 7 7 7 0 0 1-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.896 8.896 0 0 0 13 21a9 9 0 0 0 9-9 9 9 0 0 0-9-9"/></svg>',
  dockRight: '<svg viewBox="0 0 24 24"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 14h-6V6h6v12M4 6h8v12H4V6Z"/></svg>',
  dockBottom: '<svg viewBox="0 0 24 24"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 14H4v-5h16v5M4 6h16v5H4V6Z"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41Z"/></svg>',
};

function el(tag, attrs = {}, html = '') {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  if (html) e.innerHTML = html;
  return e;
}

function load(key, fallback) {
  try {
    const v = localStorage.getItem(`${STORE}:${key}`);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(`${STORE}:${key}`, JSON.stringify(value));
  } catch (e) {
    console.warn('[gitsim] no s\'ha pogut guardar', key, e);
  }
}

// ------------------------------------------------------------------ editor

const SIMPLE_HELP = '<kbd>Ctrl</kbd>+<kbd>S</kbd> desa · <kbd>Esc</kbd> cancel·la';
const VIM_HELP = '<kbd>i</kbd> escriu · <kbd>Esc</kbd> mode normal · <kbd>:wq</kbd> desa i ix · <kbd>:q!</kbd> ix sense desar';

// L'editor Vim (CodeMirror) és un paquet a part que es baixa la primera vegada que cal.
const SCRIPT_SRC = document.currentScript ? document.currentScript.src : '';
let vimLoading = null;

function loadVim() {
  if (window.GitSimVim) return Promise.resolve(window.GitSimVim);
  if (!vimLoading) {
    vimLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC.replace(/gitsim\.js(\?.*)?$/, 'gitsim-vim.js');
      s.async = true;
      s.onload = () => (window.GitSimVim ? resolve(window.GitSimVim) : reject(new Error('gitsim-vim.js')));
      s.onerror = () => { vimLoading = null; reject(new Error('gitsim-vim.js')); };
      document.head.append(s);
    });
  }
  return vimLoading;
}

class Editor {
  constructor(container) {
    this.root = el('div', { class: 'gs-editor', hidden: '' });
    this.title = el('div', { class: 'gs-editor__title' });
    this.area = el('textarea', { class: 'gs-editor__area', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    this.vimHost = el('div', { class: 'gs-editor__vim', hidden: '' });
    const save = el('button', { class: 'gs-button gs-button--primary', type: 'button' }, 'Desa i tanca');
    const cancel = el('button', { class: 'gs-button', type: 'button' }, 'Cancel·la');
    this.help = el('span', { class: 'gs-editor__help' }, SIMPLE_HELP);
    const head = el('div', { class: 'gs-editor__head' });
    head.append(this.title, this.help);
    this.foot = el('div', { class: 'gs-editor__foot' });
    this.foot.append(cancel, save);
    this.root.append(head, this.area, this.vimHost, this.foot);
    container.append(this.root);
    save.addEventListener('click', () => this.close(this.area.value));
    cancel.addEventListener('click', () => this.close(null));
    this.area.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'o' || e.key === 'x')) { e.preventDefault(); this.close(this.area.value); }
      else if (e.key === 'Escape') { e.preventDefault(); this.close(null); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const { selectionStart: s, selectionEnd: en, value } = this.area;
        this.area.value = value.slice(0, s) + '\t' + value.slice(en);
        this.area.selectionStart = this.area.selectionEnd = s + 1;
      }
    });
  }

  async open(path, content, { mode = 'simple' } = {}) {
    let vimApi = null;
    if (mode === 'vim') {
      try {
        vimApi = await loadVim();
      } catch (e) {
        console.warn("[gitsim] no s'ha pogut carregar l'editor Vim; s'usa el senzill", e);
      }
    }
    this.title.textContent = path;
    this.help.innerHTML = vimApi ? VIM_HELP : SIMPLE_HELP;
    this.area.hidden = !!vimApi;
    this.foot.hidden = !!vimApi;
    this.vimHost.hidden = !vimApi;
    this.root.hidden = false;
    const done = new Promise((resolve) => { this.resolve = resolve; });
    if (vimApi) {
      this.vimHost.replaceChildren();
      vimApi.openVimEditor(this.vimHost, { name: path, content, onClose: (value) => this.close(value) });
    } else {
      this.area.value = content;
      this.area.focus();
      this.area.setSelectionRange(0, 0);
      this.area.scrollTop = 0;
    }
    return done;
  }

  close(value) {
    this.root.hidden = true;
    this.vimHost.replaceChildren();
    const r = this.resolve;
    this.resolve = null;
    if (r) r(value);
  }
}

// ------------------------------------------------------------------ terminal

class Terminal {
  constructor(container, { onCommand, onComplete, getPrompt }) {
    this.onCommand = onCommand;
    this.onComplete = onComplete;
    this.getPrompt = getPrompt;
    this.root = el('div', { class: 'gs-term', role: 'log', 'aria-live': 'polite' });
    this.output = el('pre', { class: 'gs-term__out' });
    this.line = el('div', { class: 'gs-term__line' });
    this.prompt = el('span', { class: 'gs-term__prompt' });
    // Un <textarea> d'una fila que creix: les ordres llargues continuen en la línia següent.
    this.input = el('textarea', {
      class: 'gs-term__input', rows: '1', spellcheck: 'false', autocomplete: 'off',
      autocapitalize: 'off', autocorrect: 'off', 'aria-label': 'Ordre',
    });
    this.line.append(this.prompt, this.input);
    // Espai buit baix del prompt després de Ctrl+L (vegeu clearScreen).
    this.filler = el('div', { class: 'gs-term__filler', 'aria-hidden': 'true' });
    this.root.append(this.output, this.line, this.filler);
    container.append(this.root);
    this.history = [];
    this.historyIndex = 0;
    this.busy = false;

    this.root.addEventListener('mouseup', () => {
      if (!window.getSelection().toString()) this.input.focus({ preventScroll: true });
    });
    this.input.addEventListener('keydown', (e) => {
      // En escriure (o enganxar), la terminal torna avall, on és la línia d'ordres.
      if (!['Shift', 'Control', 'Alt', 'Meta', 'PageUp', 'PageDown'].includes(e.key) && !((e.ctrlKey || e.metaKey) && e.key === 'c' && this.hasSelection())) this.scroll();
      const done = this.onKey(e);
      this.autosize();
      Promise.resolve(done).finally(() => this.autosize());
    });
    this.input.addEventListener('paste', (e) => {
      this.scroll();
      // Durant la cerca, el text enganxat s'afig a la cerca.
      if (this.search) {
        e.preventDefault();
        this.searchFor(this.search.query + (e.clipboardData?.getData('text') || '').replace(/\r?\n/g, ' '));
      }
    });
    this.input.addEventListener('input', () => {
      // Una ordre és una sola línia: els salts de línia enganxats passen a ser espais.
      if (this.input.value.includes('\n')) {
        const pos = this.input.selectionStart;
        this.input.value = this.input.value.replace(/\r?\n/g, ' ');
        this.input.selectionStart = this.input.selectionEnd = pos;
      }
      this.autosize();
    });
    new ResizeObserver(() => { this.autosize(); this.fitScreen(); }).observe(this.root);
  }

  // El prompt va davant de la primera línia i el text continua davall, com en una terminal.
  autosize() {
    this.input.style.textIndent = `${this.prompt.offsetWidth}px`;
    this.input.style.height = 'auto';
    this.input.style.height = `${this.input.scrollHeight}px`;
  }

  write(text) {
    this.output.insertAdjacentHTML('beforeend', ansiToHtml(text));
    this.scroll();
  }

  clear() {
    this.output.innerHTML = '';
    this.mark = null;
    this.filler.style.height = '';
  }

  // Mostra una eixida llarga amb el paginador (vegeu pager.js).
  // Per defecte com LESS=FRX: si cap s'escriu directament i en eixir es queda l'última pàgina.
  // Amb `always` (l'ordre less) s'obri sempre i, en eixir, no es deixa res escrit.
  async page(text, { always = false, keep = true } = {}) {
    if (!this.pager || (!always && this.pager.fits(text))) {
      this.write(text);
      return;
    }
    const shown = await this.pager.open(text);
    if (keep && shown.length) this.write(shown.join('\n') + '\n');
    this.focus();
  }

  // Ctrl+L: com en una terminal real, el contingut puja fins que el prompt queda dalt de tot,
  // però continua en l'historial de desplaçament i s'hi pot tornar amb la roda del ratolí.
  // Es marca on comença la «pantalla» nova i, baix del prompt, s'afig l'espai que falta
  // per omplir-la: en baixar fins al final, el prompt queda dalt. L'espai es redueix a
  // mesura que s'escriu eixida nova, fins que la pantalla s'omple.
  clearScreen() {
    // La marca ocupa el mateix espai que el marge superior de la terminal: la pantalla
    // comença just en la marca i el prompt queda a la mateixa altura que en una terminal buida.
    const top = parseFloat(getComputedStyle(this.root).paddingTop) || 0;
    this.mark = el('span', { class: 'gs-term__mark', 'aria-hidden': 'true', style: `height: ${top}px` });
    this.output.append(this.mark);
    this.scroll();
  }

  fitScreen() {
    if (!this.mark) return;
    // Des de la marca fins al final hi ha d'haver exactament una pantalla: la marca, l'eixida
    // nova, el prompt, l'espai buit i el marge inferior.
    const bottom = parseFloat(getComputedStyle(this.root).paddingBottom) || 0;
    const used = this.line.offsetTop + this.line.offsetHeight - this.mark.offsetTop;
    const free = this.root.clientHeight - bottom - used;
    if (free > 0) this.filler.style.height = `${free}px`;
    else {
      // La pantalla ja és plena: la terminal torna a funcionar com sempre.
      this.filler.style.height = '';
      this.mark = null;
    }
  }

  hasSelection() {
    const sel = window.getSelection();
    return !!sel && !sel.isCollapsed;
  }

  scroll() {
    this.fitScreen();
    this.root.scrollTop = this.root.scrollHeight;
  }

  refreshPrompt() {
    this.prompt.innerHTML = ansiToHtml(this.getPrompt());
    this.autosize();
  }

  setBusy(busy) {
    this.busy = busy;
    this.line.style.visibility = busy ? 'hidden' : '';
    if (!busy) {
      this.refreshPrompt();
      this.scroll();
    }
  }

  focus() {
    this.input.focus({ preventScroll: true });
  }

  async onKey(e) {
    if (this.busy) { e.preventDefault(); return; }
    if (this.search && this.onSearchKey(e)) return;
    if (e.key === 'r' && e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      this.startSearch();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = this.input.value;
      this.input.value = '';
      this.write(this.getPrompt() + cmd + '\n');
      if (cmd.trim()) {
        this.history.push(cmd);
      }
      this.historyIndex = this.history.length;
      this.setBusy(true);
      try {
        await this.onCommand(cmd);
      } finally {
        this.setBusy(false);
        this.focus();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.historyIndex > 0) this.input.value = this.history[--this.historyIndex];
      this.moveEnd();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.historyIndex < this.history.length - 1) this.input.value = this.history[++this.historyIndex];
      else { this.historyIndex = this.history.length; this.input.value = ''; }
      this.moveEnd();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const pos = this.input.selectionStart;
      const before = this.input.value.slice(0, pos);
      const result = await this.onComplete(before);
      if (!result) return;
      if (result.insert) {
        this.input.value = before + result.insert + this.input.value.slice(pos);
        this.input.selectionStart = this.input.selectionEnd = pos + result.insert.length;
      }
      if (result.options) {
        this.write(this.getPrompt() + this.input.value + '\n' + result.options.join('  ') + '\n');
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      this.clearScreen();
    } else if (e.key === 'c' && e.ctrlKey && !this.input.value.slice(this.input.selectionStart, this.input.selectionEnd)) {
      e.preventDefault();
      this.write(this.getPrompt() + this.input.value + '^C\n');
      this.input.value = '';
    } else if (e.key === 'u' && e.ctrlKey) {
      e.preventDefault();
      this.input.value = this.input.value.slice(this.input.selectionStart);
      this.input.selectionStart = this.input.selectionEnd = 0;
    } else if (e.key === 'Backspace' && e.altKey) {
      // Com en bash (readline): esborra la paraula anterior al cursor
      e.preventDefault();
      const { value, selectionStart: start, selectionEnd: end } = this.input;
      const from = start !== end ? start : value.slice(0, start).search(/[A-Za-z0-9À-ÿ]*[^A-Za-z0-9À-ÿ]*$/);
      this.input.value = value.slice(0, from) + value.slice(end);
      this.input.selectionStart = this.input.selectionEnd = from;
    }
  }

  // ---- Cerca en l'historial (Ctrl+R), com en bash ----

  startSearch() {
    this.search = { query: '', index: this.history.length, saved: this.input.value, failed: false };
    this.renderSearch();
  }

  // Busca `query` cap arrere des de `from` (inclòs). Torna l'índex o -1.
  findBack(query, from, skip = null) {
    for (let i = Math.min(from, this.history.length - 1); i >= 0; i--) {
      const h = this.history[i];
      if (h.includes(query) && h !== skip) return i;
    }
    return -1;
  }

  findForward(query, from, skip = null) {
    for (let i = Math.max(from, 0); i < this.history.length; i++) {
      const h = this.history[i];
      if (h.includes(query) && h !== skip) return i;
    }
    return -1;
  }

  // Canvia el text buscat: es busca des de la coincidència actual cap arrere.
  searchFor(query) {
    const s = this.search;
    s.query = query;
    if (!query) {
      s.failed = false;
      s.index = this.history.length;
      this.input.value = s.saved;
    } else {
      const i = this.findBack(query, s.index < this.history.length ? s.index : this.history.length - 1);
      s.failed = i < 0;
      if (i >= 0) s.index = i;
    }
    this.renderSearch();
  }

  renderSearch() {
    const s = this.search;
    const label = `(${s.failed ? 'failed ' : ''}${s.dir === 'forward' ? 'i-search' : 'reverse-i-search'})\`${s.query}': `;
    this.prompt.textContent = label;
    this.prompt.classList.add('gs-term__prompt--search');
    if (s.query && s.index < this.history.length) {
      const text = this.history[s.index];
      this.input.value = text;
      const at = text.indexOf(s.query);
      this.input.selectionStart = this.input.selectionEnd = at >= 0 ? at : text.length;
    }
    this.autosize();
  }

  // Ix de la cerca. `keep`: es queda l'ordre trobada; si no, es recupera el que hi havia.
  endSearch(keep) {
    const s = this.search;
    this.search = null;
    this.prompt.classList.remove('gs-term__prompt--search');
    if (!keep) this.input.value = s.saved;
    this.historyIndex = keep && s.query && s.index < this.history.length ? s.index : this.history.length;
    this.refreshPrompt();
  }

  // Tecles durant la cerca. Torna true si la tecla ja s'ha gestionat.
  onSearchKey(e) {
    const s = this.search;
    if (e.ctrlKey && (e.key === 'r' || e.key === 's')) {
      e.preventDefault();
      s.dir = e.key === 'r' ? 'back' : 'forward';
      if (!s.query) {
        // Ctrl+R dues vegades seguides repeteix l'última cerca, com en bash.
        if (this.lastSearch) this.searchFor(this.lastSearch);
        else this.renderSearch();
        return true;
      }
      const cur = this.history[s.index];
      const i = e.key === 'r' ? this.findBack(s.query, s.index - 1, cur) : this.findForward(s.query, s.index + 1, cur);
      s.failed = i < 0;
      if (i >= 0) s.index = i;
      this.renderSearch();
      return true;
    }
    if ((e.ctrlKey && (e.key === 'g' || e.key === 'c')) || e.key === 'Escape') {
      e.preventDefault();
      if (s.query) this.lastSearch = s.query;
      this.endSearch(e.key === 'Escape');
      return true;
    }
    if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      s.index = this.history.length;
      this.searchFor(s.query.slice(0, -1));
      return true;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      this.searchFor(s.query + e.key);
      return true;
    }
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return true;
    // Qualsevol altra tecla accepta l'ordre trobada: Enter l'executa i les fletxes
    // (o Tab, Ctrl+E...) la deixen en la línia per editar-la.
    if (s.query) this.lastSearch = s.query;
    this.endSearch(true);
    if (e.key === 'Enter') return false;
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab'].includes(e.key) || e.ctrlKey) {
      e.preventDefault();
      if (e.key === 'Home' || (e.ctrlKey && e.key === 'a')) this.input.selectionStart = this.input.selectionEnd = 0;
      else this.moveEnd();
      return true;
    }
    return false;
  }

  moveEnd() {
    requestAnimationFrame(() => {
      this.input.selectionStart = this.input.selectionEnd = this.input.value.length;
    });
  }
}

// ------------------------------------------------------------------ simulador

export class Simulator {
  constructor(anchor) {
    this.anchor = anchor;
    this.id = anchor.dataset.id || location.pathname;
    this.repoPath = anchor.dataset.repo || null;
    // Altres repositoris que comproven els passos: data-repos="clone=~/b3_clone;github=/srv/..."
    this.extraRepos = parseRepos(anchor.dataset.repos, HOME);
    this.title = anchor.dataset.title || 'Terminal de Git';
    // Fitxers que es copien en la carpeta personal: data-files="~/setup.sh=../../files/setup.sh"
    this.files = (anchor.dataset.files || '').split(';').map((p) => p.trim()).filter(Boolean)
      .map((p) => p.split('=').map((x) => x.trim()));
    this.steps = [];
    this.progress = new Set(load(`progress:${this.id}`, []));
    this.checkpoints = new Checkpoints(load(`checkpoints:${this.id}`, null));
    // Registre de l'exercici: ordres executades i passos completats, per incloure'l en la descàrrega.
    this.log = load(`log:${this.id}`, []);
    this.queue = Promise.resolve();

    this.initFs();
    this.buildCard();
    this.buildPanel();
    this.collectSteps();
    this.renderSteps();
    if (load('open', false) && load('open-id', null) === this.id) this.open();
  }

  initFs() {
    const data = load('fs', null);
    try {
      this.fs = data ? MemFS.fromJSON(data) : new MemFS();
    } catch {
      this.fs = new MemFS();
    }
    const io = {
      write: (t) => this.term.write(t),
      error: (t) => this.term.write(t),
      clear: () => this.term.clear(),
      editor: (path, content, opts) => {
        // L'editor s'obri sobre la terminal: si es veia el graf, es torna a la terminal.
        if (this.tab === 'graph') this.setTab('terminal');
        return this.editor.open(path, content, opts);
      },
      download: saveFile,
      pager: (text, opts) => this.term.page(text, opts),
    };
    this.shell = new Shell({ fs: this.fs, io, history: load('history', []) });
    const cwd = load('cwd', HOME);
    if (this.fs.isDir(cwd)) this.shell.cwd = cwd;
    this.seedConfig();
    this.seedFiles();
  }

  // Copia els fitxers de l'exercici (p. ex. l'script de preparació) si encara no hi són.
  async seedFiles() {
    for (const [dest, url] of this.files) {
      const abs = normalize(dest.replace(/^~/, HOME));
      if (this.fs.exists(abs)) continue;
      try {
        const res = await fetch(new URL(url, document.baseURI));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (this.fs.exists(abs)) continue;
        this.fs.mkdirSync(dirname(abs), true);
        this.fs.writeFileSync(abs, bytes);
        this.persist();
      } catch (e) {
        console.warn(`[gitsim] no s'ha pogut copiar ${url} en ${dest}`, e);
      }
    }
  }

  // Configuració inicial: els àlies lg i lga que s'expliquen en els apunts.
  seedConfig() {
    const path = `${HOME}/.gitconfig`;
    if (this.fs.exists(path)) return;
    const cfg = new ConfigFile(this.fs, path);
    cfg.set('alias.lg1', "log --graph --abbrev-commit --decorate --format=format:'%C(bold blue)%h%C(reset) - %C(bold green)(%ar)%C(reset) %C(white)%s%C(reset) %C(dim white)- %an%C(reset)%C(bold yellow)%d%C(reset)'");
    cfg.set('alias.lg', '!git lg1');
    cfg.set('alias.lga', '!git lg --all');
  }

  persist() {
    save('fs', this.fs.toJSON());
    save('history', this.shell.history.slice(-500));
    save('cwd', this.shell.cwd);
  }

  // ---- Targeta dins de la pàgina ----

  buildCard() {
    const card = el('div', { class: 'gs-card' });
    card.innerHTML = `
      <div class="gs-card__icon">${ICONS.terminal}</div>
      <div class="gs-card__body">
        <p class="gs-card__title">Practica aquest exercici en el simulador de Git</p>
        <p class="gs-card__text">Escriu les ordres en la terminal del navegador. Cada pas es marca
        automàticament quan el repositori arriba a l'estat que demana l'enunciat.</p>
        <div class="gs-progress"><div class="gs-progress__bar"></div></div>
        <p class="gs-card__status"></p>
      </div>`;
    const btn = el('button', { class: 'md-button md-button--primary gs-card__button', type: 'button' }, 'Obri la terminal');
    btn.addEventListener('click', () => this.open());
    card.querySelector('.gs-card__body').append(btn);
    this.anchor.replaceChildren(card);
    this.cardStatus = card.querySelector('.gs-card__status');
    this.cardBar = card.querySelector('.gs-progress__bar');
  }

  // ---- Panell inferior ----

  buildPanel() {
    const panel = el('section', { class: 'gs-panel', hidden: '', 'aria-label': this.title });
    const resizer = el('div', { class: 'gs-panel__resizer', title: 'Arrossega per canviar l\'alçària' });
    const head = el('header', { class: 'gs-panel__head' });
    const title = el('div', { class: 'gs-panel__title' }, `${ICONS.terminal}<span>${this.title}</span>`);
    this.panelProgress = el('div', { class: 'gs-panel__progress' });
    const actions = el('div', { class: 'gs-panel__actions' });
    const button = (icon, label, fn) => {
      const b = el('button', { class: 'gs-icon-button', type: 'button', title: label, 'aria-label': label }, icon);
      b.addEventListener('click', fn);
      return b;
    };
    if (this.repoPath) {
      actions.append(
        button(ICONS.download, 'Descarrega el repositori (.tgz)', () => this.download()),
        button(ICONS.reset, "Reinicia l'exercici", () => this.reset()),
      );
    }
    // Posició del panell: avall (per defecte) o a la dreta.
    this.dockButton = button('', '', () => this.setDock(this.dock === 'right' ? 'bottom' : 'right'));
    this.dockButton.classList.add('gs-panel__dock');
    actions.append(this.dockButton, button(ICONS.minimize, 'Amaga la terminal', () => this.close()));
    // Pestanyes: terminal i graf de commits
    const tabs = el('div', { class: 'gs-tabs', role: 'tablist', 'aria-label': 'Vista' });
    const tab = (name, icon, label) => {
      const b = el('button', { class: 'gs-tab', type: 'button', role: 'tab', 'data-tab': name, 'aria-selected': 'false' }, `${icon}<span>${label}</span>`);
      b.addEventListener('click', () => this.setTab(name));
      return b;
    };
    this.tabButtons = [
      tab('terminal', ICONS.terminal, 'Terminal'),
      tab('graph', ICONS.graph, 'Graf'),
      tab('split', ICONS.split, 'Tots dos'),
    ];
    this.tabButtons[2].title = 'Terminal i graf alhora';
    tabs.append(...this.tabButtons);
    tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const names = this.tabButtons.map((b) => b.dataset.tab);
      const i = names.indexOf(this.tab) + (e.key === 'ArrowRight' ? 1 : -1);
      this.setTab(names[(i + names.length) % names.length], false);
      this.tabButtons.find((b) => b.dataset.tab === this.tab).focus();
    });
    head.append(title, tabs, this.panelProgress, actions);
    const body = el('div', { class: 'gs-panel__body' });
    panel.append(resizer, head, body);
    document.body.append(panel);
    this.panel = panel;

    this.term = new Terminal(body, {
      onCommand: (cmd) => this.run(cmd),
      onComplete: (before) => this.complete(before),
      getPrompt: () => this.shell.prompt(),
    });
    this.term.history = [...this.shell.history];
    this.term.historyIndex = this.term.history.length;
    this.editor = new Editor(body);
    this.term.pager = new Pager(body, this.term.root);
    this.graph = new GraphView(body, {
      fs: this.fs,
      home: HOME,
      dirs: this.repoPath ? this.allDirs().map((path, i) => ({ path, label: this.dirLabels()[i] })) : [],
      getCwd: () => this.shell.cwd,
    });
    // Si s'escriu mentre es veu el graf, es torna a la terminal amb el que s'ha escrit.
    this.graph.root.addEventListener('keydown', (e) => {
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'SELECT' || e.key === ' ') return;
      e.preventDefault();
      if (this.tab === 'graph') this.setTab('terminal');
      else this.term.focus();
      this.term.input.value += e.key;
      this.term.autosize();
    });
    // Separador de la vista dividida: es pot arrossegar.
    this.body = body;
    this.splitRatio = load('split', 0.5);
    this.splitter = el('div', { class: 'gs-split', role: 'separator', title: 'Arrossega per repartir l\'espai' });
    body.insertBefore(this.splitter, this.graph.root);
    this.splitter.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.splitter.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const r = body.getBoundingClientRect();
        const ratio = this.splitRow() ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height;
        this.splitRatio = Math.max(0.2, Math.min(0.8, ratio));
        this.applySplit();
      };
      const up = () => {
        this.splitter.removeEventListener('pointermove', move);
        this.splitter.removeEventListener('pointerup', up);
        save('split', this.splitRatio);
        this.term.scroll();
      };
      this.splitter.addEventListener('pointermove', move);
      this.splitter.addEventListener('pointerup', up);
    });

    this.fab = el('button', { class: 'gs-fab gs-button gs-button--primary', type: 'button', hidden: '', title: 'Obri la terminal' }, `${ICONS.terminal}<span>Terminal</span>`);
    this.fab.addEventListener('click', () => this.open());
    document.body.append(this.fab);

    // Mida ajustable: alçària quan està avall i amplària quan està a la dreta.
    this.dock = load('dock', 'bottom');
    this.height = load('height', Math.round(window.innerHeight * 0.42));
    this.width = load('width', Math.round(window.innerWidth * 0.4));
    resizer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      resizer.setPointerCapture(e.pointerId);
      const move = (ev) => {
        if (this.side() === 'right') this.width = window.innerWidth - ev.clientX;
        else this.height = window.innerHeight - ev.clientY;
        this.layout();
      };
      const up = () => {
        resizer.removeEventListener('pointermove', move);
        resizer.removeEventListener('pointerup', up);
        save('height', this.height);
        save('width', this.width);
      };
      resizer.addEventListener('pointermove', move);
      resizer.addEventListener('pointerup', up);
    });
    this.cleanup = new AbortController();
    window.addEventListener('resize', () => this.layout(), { signal: this.cleanup.signal });
    this.layout();
    this.setTab(load('view', 'terminal'), false);
  }

  // Vista dividida: costat a costat amb el panell avall, una damunt de l'altra a la dreta
  // o quan el panell és estret.
  splitRow() {
    return this.side() === 'bottom' && this.panel.getBoundingClientRect().width >= 720;
  }

  applySplit() {
    const split = this.tab === 'split';
    const row = split && this.splitRow();
    this.body.classList.toggle('gs-panel__body--split', split);
    this.body.classList.toggle('gs-panel__body--row', row);
    this.splitter.hidden = !split;
    this.splitter.setAttribute('aria-orientation', row ? 'vertical' : 'horizontal');
    this.body.style.setProperty('--gs-split', `${Math.round(this.splitRatio * 1000) / 10}%`);
  }

  setTab(name, focus = true) {
    this.tab = name;
    for (const b of this.tabButtons) {
      const on = b.dataset.tab === name;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    }
    save('view', name);
    this.term.root.hidden = name === 'graph';
    this.graph.root.hidden = name === 'terminal';
    this.applySplit();
    if (name !== 'terminal') this.graph.refresh();
    if (name === 'graph') {
      if (focus) this.graph.scroll.querySelector('.gs-graph__commit')?.focus({ preventScroll: true });
    } else if (focus) {
      this.term.scroll();
      this.term.focus();
    }
  }

  // Torna a dibuixar el graf si es veu (després d'una ordre, de tornar a un pas...).
  refreshGraph() {
    if (this.graph && this.graph.visible) this.graph.refresh();
  }

  // En pantalles estretes el panell sempre va avall.
  side() {
    return this.dock === 'right' && window.innerWidth >= 960 ? 'right' : 'bottom';
  }

  setDock(dock) {
    this.dock = dock;
    save('dock', dock);
    this.layout();
    if (this.tab !== 'graph') {
      this.term.scroll();
      this.term.focus();
    }
  }

  // Col·loca el panell i deixa espai a la pàgina perquè no tape el contingut.
  layout() {
    const right = this.side() === 'right';
    this.height = Math.max(160, Math.min(window.innerHeight - 80, this.height));
    this.width = Math.max(320, Math.min(window.innerWidth - 320, this.width));
    this.panel.classList.toggle('gs-panel--right', right);
    if (this.splitter) this.applySplit();
    this.panel.style.height = right ? '' : `${this.height}px`;
    this.panel.style.width = right ? `${this.width}px` : '';
    this.panel.querySelector('.gs-panel__resizer').title = right ? "Arrossega per canviar l'amplària" : "Arrossega per canviar l'alçària";
    const label = right ? 'Mou la terminal avall' : 'Mou la terminal a la dreta';
    this.dockButton.innerHTML = right ? ICONS.dockBottom : ICONS.dockRight;
    this.dockButton.title = label;
    this.dockButton.setAttribute('aria-label', label);
    this.dockButton.hidden = window.innerWidth < 960;
    const open = !this.panel.hidden;
    document.body.style.paddingBottom = open && !right ? `${this.height}px` : '';
    document.body.style.paddingRight = open && right ? `${this.width}px` : '';
    // Material amaga les barres laterals segons l'amplària de la finestra, no segons l'espai
    // que li queda a la pàgina. Amb la terminal a la dreta s'apliquen els mateixos llindars
    // (76.25em per a la navegació i 60em per a la taula de continguts) a l'espai restant.
    const free = window.innerWidth - (open && right ? this.width : 0);
    document.body.classList.toggle('gs-hide-nav', open && right && free < 1220);
    document.body.classList.toggle('gs-hide-toc', open && right && free < 960);
  }

  open() {
    this.panel.hidden = false;
    this.fab.hidden = true;
    this.layout();
    save('open', true);
    save('open-id', this.id);
    if (!this.welcomed) {
      this.welcomed = true;
      this.term.write(
        ansi.bold('Simulador de Git') + ' — tot s\'executa en el teu navegador.\n' +
        `Escriu ${ansi.bold('help')} per vore les ordres disponibles i ${ansi.bold('git help')} per a les de Git.\n` +
        `La pestanya ${ansi.bold('Graf')} mostra els commits i les branques del repositori.\n` +
        (this.repoPath ? `Aquest exercici es comprova en ${this.dirLabels().map((l) => ansi.bold(l)).join(', ').replace(/, ([^,]*)$/, ' i $1')}.\n` : '') + '\n',
      );
      this.term.refreshPrompt();
    }
    if (this.tab !== 'terminal') this.graph.refresh();
    if (this.tab === 'graph') this.applySplit();
    else {
      this.term.focus();
      this.term.scroll();
    }
  }

  close() {
    this.panel.hidden = true;
    this.fab.hidden = false;
    this.layout();
    save('open', false);
  }

  // Afig una línia al registre de l'exercici, amb la data i l'hora.
  addLog(line) {
    if (!this.repoPath) return;
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    this.log.push(`[${stamp}] ${line}`);
    if (this.log.length > 5000) this.log.splice(0, this.log.length - 5000);
    save(`log:${this.id}`, this.log);
  }

  run(cmd) {
    this.queue = this.queue.then(async () => {
      if (cmd.trim()) this.addLog(`${this.shell.displayPath(this.shell.cwd)}$ ${cmd.trim()}`);
      try {
        await this.shell.run(cmd);
      } catch (e) {
        console.error(e);
        this.term.write(`error intern del simulador: ${e.message}\n`);
      }
      this.persist();
      await this.check();
      this.refreshGraph();
    });
    return this.queue;
  }

  // ---- Autocompletat ----

  async complete(before) {
    const m = before.match(/(?:^|[\s;&|])([^\s;&|]*)$/);
    const word = m ? m[1] : '';
    const words = before.trim().split(/\s+/);
    const atCommand = before.trimStart() === word && !before.endsWith(' ');
    let candidates = [];
    if (atCommand) {
      candidates = COMMAND_NAMES;
    } else if (words[0] === 'git' && (words.length === 1 || (words.length === 2 && !before.endsWith(' ')))) {
      const aliases = new ConfigFile(this.fs, `${HOME}/.gitconfig`).read().filter((e) => e.section === 'alias').map((e) => e.key);
      candidates = [...GIT_COMMANDS, ...aliases];
    } else if (words[0] === 'git' && GIT_COMMANDS.includes(words[1]) && word.startsWith('-')) {
      candidates = await gitCommandOptions(words[1]);
    } else if (words[0] === 'git' && words[1] === 'config') {
      candidates = this.configCandidates(before.endsWith(' ') ? words.slice(2) : words.slice(2, -1));
    } else {
      candidates = this.pathCandidates(word);
      const refCmds = ['switch', 'checkout', 'merge', 'rebase', 'branch', 'log', 'diff', 'reset', 'show', 'tag', 'push', 'pull', 'fetch', 'remote'];
      if (words[0] === 'git' && refCmds.includes(words[1])) {
        const repo = this.shell.findRepo();
        if (repo) {
          const list = [];
          const walk = (d, prefix) => {
            if (!this.fs.isDir(d)) return;
            for (const n of this.fs.readdirSync(d)) {
              if (this.fs.isDir(`${d}/${n}`)) walk(`${d}/${n}`, `${prefix}${n}/`);
              else if (n !== 'HEAD') list.push(prefix + n);
            }
          };
          walk(`${repo}/.git/refs/heads`, '');
          // Branques remotes (origin/main) i noms dels remots (origin)
          if (!['push', 'remote'].includes(words[1])) walk(`${repo}/.git/refs/remotes`, '');
          const remotes = new ConfigFile(this.fs, `${repo}/.git/config`).read()
            .filter((e) => e.section === 'remote' && e.key === 'url').map((e) => e.subsection);
          if (['push', 'pull', 'fetch', 'remote'].includes(words[1])) list.unshift(...remotes);
          candidates = [...list, ...candidates];
        }
      }
    }
    const matches = [...new Set(candidates)].filter((c) => c.startsWith(word)).sort();
    if (!matches.length) return null;
    if (matches.length === 1) {
      const full = matches[0];
      return { insert: full.slice(word.length) + (/[/.=]$/.test(full) ? '' : ' ') };
    }
    let prefix = matches[0];
    for (const c of matches) while (!c.startsWith(prefix)) prefix = prefix.slice(0, -1);
    if (prefix.length > word.length) return { insert: prefix.slice(word.length) };
    return { options: matches.map((c) => (c.endsWith('/') ? c.slice(0, -1).split('/').pop() + '/' : c.split('/').pop())) };
  }

  // git config: noms de clau en la primera posició després de les opcions.
  configCandidates(prev) {
    if (prev.some((a) => !a.startsWith('-'))) return [];
    const repo = this.shell.findRepo();
    const files = [`${HOME}/.gitconfig`, ...(repo ? [`${repo}/.git/config`] : [])];
    // Les claus dels fitxers es guarden en minúscules: no les repetim si ja estan en la llista.
    const known = new Set(CONFIG_KEYS.map((k) => k.toLowerCase()));
    const existing = files.flatMap((f) => new ConfigFile(this.fs, f).read().map(formatKey))
      .filter((k) => !known.has(k.toLowerCase()));
    return [...CONFIG_KEYS, ...existing];
  }

  pathCandidates(word) {
    const slash = word.lastIndexOf('/');
    const dirPart = slash >= 0 ? word.slice(0, slash + 1) : '';
    const dir = this.shell.resolve(dirPart || '.');
    if (!this.fs.isDir(dir)) return [];
    return this.fs.readdirSync(dir)
      .filter((n) => n !== '.git' || word.includes('.git'))
      .map((n) => dirPart + n + (this.fs.isDir(`${dir}/${n}`) ? '/' : ''));
  }

  // ---- Passos de l'exercici ----

  collectSteps() {
    const scope = this.anchor.closest('article') || document;
    const markers = [...scope.querySelectorAll('[data-check]')];
    this.steps = markers.map((m, i) => {
      const li = m.closest('li') || m.parentElement;
      li.classList.add('gs-step');
      // En les llistes amb paràgrafs, la icona va dins del primer paràgraf.
      const target = li.firstElementChild && li.firstElementChild.tagName === 'P' ? li.firstElementChild : li;
      let icon = li.querySelector('.gs-step__icon');
      if (!icon) {
        icon = el('button', { class: 'gs-step__icon', type: 'button', disabled: '' });
        target.prepend(icon);
      }
      const step = {
        li, icon, index: i, expr: m.dataset.check, key: m.dataset.key || String(i),
        // Comprovació d'error opcional: si es compleix en el pas actual, el pas es marca com a erroni.
        error: m.dataset.error, errorMsg: m.dataset.errorMsg || 'Aquest pas no s\'ha fet correctament.',
      };
      icon.addEventListener('click', () => this.rewind(step));
      return step;
    });
    // Elements de llista que agrupen subpassos
    this.groups = [...new Set(this.steps.map((s) => s.li.parentElement?.closest('li')).filter(Boolean))];
  }

  renderSteps() {
    let current = null;
    for (const s of this.steps) {
      const done = this.progress.has(s.key);
      s.li.classList.toggle('gs-step--done', done);
      s.li.classList.remove('gs-step--current');
      const rewindable = done && this.checkpoints.has(s.key);
      s.icon.disabled = !rewindable;
      s.icon.title = rewindable ? 'Torna a aquest pas' : '';
      if (rewindable) s.icon.setAttribute('aria-label', `Torna al pas ${s.index + 1}`);
      else s.icon.removeAttribute('aria-label');
      if (!done && !current) current = s;
    }
    if (current) current.li.classList.add('gs-step--current');
    for (const s of this.steps) {
      const failed = s === current && this.failedKey === s.key;
      s.li.classList.toggle('gs-step--failed', failed);
      let note = s.li.querySelector(':scope > .gs-step__error');
      if (failed && !note) {
        note = el('p', { class: 'gs-step__error', role: 'alert' });
        note.textContent = s.errorMsg;
        const target = s.icon.parentElement === s.li ? s.icon.nextSibling : s.icon.parentElement.nextSibling;
        s.li.insertBefore(note, target);
      } else if (!failed && note) note.remove();
      if (failed) s.icon.title = s.errorMsg;
    }
    for (const g of this.groups) {
      const sub = this.steps.filter((s) => g.contains(s.li) && s.li !== g);
      g.classList.toggle('gs-group--done', sub.length > 0 && sub.every((s) => this.progress.has(s.key)));
    }
    const total = this.steps.length;
    const done = this.steps.filter((s) => this.progress.has(s.key)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const text = total
      ? done === total ? `Exercici completat: ${total} de ${total} passos 🎉` : `${done} de ${total} passos completats`
      : 'Aquest exercici no té passos amb comprovació automàtica.';
    this.cardStatus.textContent = text;
    this.cardBar.style.width = `${pct}%`;
    this.panelProgress.innerHTML = total
      ? `<div class="gs-progress"><div class="gs-progress__bar" style="width:${pct}%"></div></div><span>${done}/${total}</span>`
      : '';
  }

  async check() {
    if (!this.repoPath || !this.steps.length) return;
    const dir = this.repoDir();
    let helpers;
    try {
      helpers = await buildHelpers(this.fs, HOME, dir, this.extraRepos);
    } catch (e) {
      console.warn('[gitsim] no s\'ha pogut llegir el repositori', e);
      return;
    }
    const newlyDone = [];
    const isFailed = (s) => !!s.error && evaluate(s.error, helpers);
    for (const s of this.steps) {
      if (this.progress.has(s.key)) continue;
      if (isFailed(s) || !evaluate(s.expr, helpers)) break;
      this.progress.add(s.key);
      newlyDone.push(s);
    }
    if (newlyDone.length) {
      save(`progress:${this.id}`, [...this.progress]);
      for (const s of newlyDone) this.checkpoints.save(s.key, this.fs, this.allDirs(), this.shell.cwd);
      for (const s of newlyDone) this.addLog(`# ✔ Pas ${s.index + 1} completat`);
      save(`checkpoints:${this.id}`, this.checkpoints);
      this.renderSteps();
      for (const s of newlyDone) {
        s.li.classList.add('gs-step--flash');
        setTimeout(() => s.li.classList.remove('gs-step--flash'), 1500);
      }
      const current = this.steps.find((s) => !this.progress.has(s.key));
      if (current) this.scrollIntoView(current.li);
      else this.term.write(ansi.boldGreen('\nHas completat tots els passos de l\'exercici!\n\n'));
    }
    // Error en el pas actual: es mostra mentre dure i s'avisa en el terminal només quan apareix.
    const current = this.steps.find((s) => !this.progress.has(s.key));
    const failedKey = current && isFailed(current) ? current.key : null;
    if (failedKey !== this.failedKey) {
      this.failedKey = failedKey;
      this.renderSteps();
      if (failedKey) {
        this.addLog(`# ✗ Pas ${current.index + 1}: ${current.errorMsg}`);
        this.term.write(ansi.red(`\n✗ Pas ${current.index + 1}: ${current.errorMsg}\n\n`));
        this.scrollIntoView(current.li);
      }
    }
  }

  scrollIntoView(node) {
    const rect = node.getBoundingClientRect();
    const visibleBottom = window.innerHeight - (this.panel.hidden || this.side() === 'right' ? 0 : this.height);
    if (rect.top < 80 || rect.bottom > visibleBottom) {
      window.scrollTo({ top: window.scrollY + rect.top - Math.max(100, (visibleBottom - rect.height) / 2), behavior: 'smooth' });
    }
  }

  // ---- Punts de control ----

  repoDir() {
    return normalize(this.repoPath.replace(/^~/, HOME));
  }

  // Tots els directoris de l'exercici: el repositori principal i els altres (clon, remot...).
  allDirs() {
    return [this.repoDir(), ...this.extraRepos.map(([, p]) => p)];
  }

  // Noms per mostrar: ~/bloc3_exercici, github.com/alumne/bloc3_exercici...
  dirLabels() {
    return this.allDirs().map((d) => (d.startsWith(GITHUB_ROOT + '/')
      ? `github.com/${d.slice(GITHUB_ROOT.length + 1).replace(/\.git$/, '')}`
      : d.replace(HOME, '~')));
  }

  labelList() {
    const l = this.dirLabels();
    return l.length > 1 ? `${l.slice(0, -1).join(', ')} i ${l[l.length - 1]}` : l[0];
  }

  // Torna el repositori a l'estat en què es va completar el pas i desmarca els següents.
  rewind(step) {
    if (!this.progress.has(step.key) || !this.checkpoints.has(step.key)) return;
    const n = step.index + 1;
    const many = this.extraRepos.length > 0;
    const ok = window.confirm(`Vols tornar al pas ${n}? ${many ? 'Els repositoris' : 'El directori'} ${this.labelList()} ${many ? 'tornaran' : 'tornarà'} a l'estat en què el vas completar i es perdrà el que hages fet després.`);
    if (!ok) return;
    this.queue = this.queue.then(() => {
      const dir = this.repoDir();
      let cwd;
      try {
        cwd = this.checkpoints.restore(step.key, this.fs, dir);
      } catch (e) {
        console.error(e);
        this.term.write(ansi.red(`\nNo s'ha pogut tornar al pas ${n}: ${e.message}\n\n`));
        this.term.refreshPrompt();
        return;
      }
      if (cwd && this.fs.isDir(cwd)) this.shell.cwd = cwd;
      else if (!this.fs.isDir(this.shell.cwd)) this.shell.cwd = this.fs.isDir(dir) ? dir : dirname(dir);
      const keep = this.steps.slice(0, step.index + 1).map((s) => s.key);
      this.progress = new Set(keep);
      this.checkpoints.keepOnly(keep);
      save(`progress:${this.id}`, keep);
      save(`checkpoints:${this.id}`, this.checkpoints);
      this.persist();
      this.failedKey = null;
      this.renderSteps();
      this.addLog(`# ↺ Torna al pas ${n}`);
      const many = this.extraRepos.length > 0;
      this.term.write(ansi.yellow(`\nHas tornat al pas ${n}: ${this.labelList()} ${many ? 'estan' : 'està'} com quan el vas completar.\n\n`));
      this.refreshGraph();
      this.term.refreshPrompt();
      const current = this.steps.find((s) => !this.progress.has(s.key));
      if (current) this.scrollIntoView(current.li);
    });
  }

  // ---- Accions ----

  async reset() {
    const many = this.extraRepos.length > 0;
    const ok = window.confirm(`Vols esborrar ${many ? 'els repositoris' : 'el directori'} ${this.labelList()} i reiniciar el progrés d'aquest exercici?`);
    if (!ok) return;
    for (const dir of this.allDirs()) {
      if (this.fs.exists(dir)) this.fs.rmRecursive(dir);
      if (this.shell.cwd === dir || this.shell.cwd.startsWith(dir + '/')) this.shell.cwd = HOME;
    }
    this.progress.clear();
    this.checkpoints.clear();
    save(`progress:${this.id}`, []);
    save(`checkpoints:${this.id}`, this.checkpoints);
    this.persist();
    this.failedKey = null;
    this.log = [];
    save(`log:${this.id}`, this.log);
    this.renderSteps();
    this.seedFiles();
    this.refreshGraph();
    this.term.write(ansi.yellow(`\nS'ha esborrat ${this.labelList()} i s'ha reiniciat el progrés.\n\n`));
    this.term.refreshPrompt();
  }

  download() {
    const dir = this.repoDir();
    if (!this.fs.isDir(dir)) {
      this.term.write(ansi.yellow(`\nEncara no existeix el directori ${this.repoPath}.\n\n`));
      return;
    }
    const name = basename(dir);
    // L'historial va al costat del directori, no dins, perquè no aparega com a fitxer nou en git status.
    const historyText = this.log.length ? this.log.join('\n') + '\n' : '';
    saveFile(`${name}.tgz`, tgz(this.fs, dir, name, { [`${name}-historial.txt`]: historyText }), 'application/gzip');
  }

  // Treu el panell, el botó flotant i l'espai reservat a la pàgina.
  destroy() {
    this.cleanup.abort();
    this.panel.remove();
    this.fab.remove();
    document.body.style.paddingBottom = '';
    document.body.style.paddingRight = '';
    document.body.classList.remove('gs-hide-nav', 'gs-hide-toc');
  }
}

// Fa que el navegador descarregue unes dades com a fitxer.
function saveFile(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const active = new Set();

// Es crida en cada càrrega de pàgina, també amb la navegació instantània de Material,
// que canvia el contingut sense recarregar: els simuladors de la pàgina anterior es desmunten.
export function init() {
  for (const sim of active) {
    if (!sim.anchor.isConnected) {
      sim.destroy();
      active.delete(sim);
    }
  }
  for (const anchor of document.querySelectorAll('.gitsim:not([data-ready])')) {
    anchor.dataset.ready = '1';
    active.add(new Simulator(anchor));
  }
}
