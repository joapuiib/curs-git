// Interfície del simulador: terminal, editor, panell i passos de l'exercici.

import { MemFS, normalize, dirname, basename } from './memfs.js';
import { Shell, COMMAND_NAMES, HOME } from './shell/shell.js';
import { GIT_COMMANDS } from './git/main.js';
import { ConfigFile } from './git/config.js';
import { ansiToHtml, ansi } from './util/ansi.js';
import { buildHelpers, parseRepos, evaluate } from './checks.js';
import { GITHUB_ROOT } from './git/remote.js';
import { tgz } from './util/tar.js';
import { Checkpoints } from './checkpoints.js';

const STORE = 'gitsim:v1';
const ICONS = {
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
    this.root.append(this.output, this.line);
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
    this.input.addEventListener('paste', () => this.scroll());
    this.input.addEventListener('input', () => {
      // Una ordre és una sola línia: els salts de línia enganxats passen a ser espais.
      if (this.input.value.includes('\n')) {
        const pos = this.input.selectionStart;
        this.input.value = this.input.value.replace(/\r?\n/g, ' ');
        this.input.selectionStart = this.input.selectionEnd = pos;
      }
      this.autosize();
    });
    new ResizeObserver(() => this.autosize()).observe(this.root);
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
  }

  hasSelection() {
    const sel = window.getSelection();
    return !!sel && !sel.isCollapsed;
  }

  scroll() {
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
      this.clear();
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
      editor: (path, content, opts) => this.editor.open(path, content, opts),
      download: saveFile,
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
    head.append(title, this.panelProgress, actions);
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
  }

  // En pantalles estretes el panell sempre va avall.
  side() {
    return this.dock === 'right' && window.innerWidth >= 960 ? 'right' : 'bottom';
  }

  setDock(dock) {
    this.dock = dock;
    save('dock', dock);
    this.layout();
    this.term.scroll();
    this.term.focus();
  }

  // Col·loca el panell i deixa espai a la pàgina perquè no tape el contingut.
  layout() {
    const right = this.side() === 'right';
    this.height = Math.max(160, Math.min(window.innerHeight - 80, this.height));
    this.width = Math.max(320, Math.min(window.innerWidth - 320, this.width));
    this.panel.classList.toggle('gs-panel--right', right);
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
        (this.repoPath ? `Aquest exercici es comprova en ${this.dirLabels().map((l) => ansi.bold(l)).join(', ').replace(/, ([^,]*)$/, ' i $1')}.\n` : '') + '\n',
      );
      this.term.refreshPrompt();
    }
    this.term.focus();
    this.term.scroll();
  }

  close() {
    this.panel.hidden = true;
    this.fab.hidden = false;
    this.layout();
    save('open', false);
  }

  run(cmd) {
    this.queue = this.queue.then(async () => {
      try {
        await this.shell.run(cmd);
      } catch (e) {
        console.error(e);
        this.term.write(`error intern del simulador: ${e.message}\n`);
      }
      this.persist();
      await this.check();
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
      return { insert: full.slice(word.length) + (full.endsWith('/') ? '' : ' ') };
    }
    let prefix = matches[0];
    for (const c of matches) while (!c.startsWith(prefix)) prefix = prefix.slice(0, -1);
    if (prefix.length > word.length) return { insert: prefix.slice(word.length) };
    return { options: matches.map((c) => (c.endsWith('/') ? c.slice(0, -1).split('/').pop() + '/' : c.split('/').pop())) };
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
      const step = { li, icon, index: i, expr: m.dataset.check, key: m.dataset.key || String(i) };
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
    for (const s of this.steps) {
      if (this.progress.has(s.key)) continue;
      if (!evaluate(s.expr, helpers)) break;
      this.progress.add(s.key);
      newlyDone.push(s);
    }
    if (newlyDone.length) {
      save(`progress:${this.id}`, [...this.progress]);
      for (const s of newlyDone) this.checkpoints.save(s.key, this.fs, this.allDirs(), this.shell.cwd);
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
      this.renderSteps();
      const many = this.extraRepos.length > 0;
      this.term.write(ansi.yellow(`\nHas tornat al pas ${n}: ${this.labelList()} ${many ? 'estan' : 'està'} com quan el vas completar.\n\n`));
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
    this.renderSteps();
    this.seedFiles();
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
    saveFile(`${name}.tgz`, tgz(this.fs, dir, name), 'application/gzip');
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
