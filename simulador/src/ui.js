// Interfície del simulador: terminal, editor, panell i passos de l'exercici.

import { MemFS, normalize, dirname, basename } from './memfs.js';
import { Shell, COMMAND_NAMES, HOME } from './shell/shell.js';
import { GIT_COMMANDS } from './git/main.js';
import { ConfigFile } from './git/config.js';
import { ansiToHtml, ansi } from './util/ansi.js';
import { snapshot, makeHelpers, evaluate } from './checks.js';
import { tgz } from './util/tar.js';

const STORE = 'gitsim:v1';
const ICONS = {
  terminal: '<svg viewBox="0 0 24 24"><path d="M20 19V7H4v12h16m0-16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16m-7 14v-2h5v2h-5m-3.42-4L5.57 9H8.4l3.3 3.3c.39.39.39 1.03 0 1.42L8.42 17H5.59l3.99-4Z"/></svg>',
  minimize: '<svg viewBox="0 0 24 24"><path d="M7.41 8.58 12 13.17l4.59-4.59L18 10l-6 6-6-6 1.41-1.42Z"/></svg>',
  reset: '<svg viewBox="0 0 24 24"><path d="M12 4C14.1 4 16.1 4.8 17.6 6.3C20.7 9.4 20.7 14.5 17.6 17.6C15.8 19.5 13.3 20.2 10.9 19.9L11.4 17.9C13.1 18.1 14.9 17.5 16.2 16.2C18.5 13.9 18.5 10.1 16.2 7.7C15.1 6.6 13.5 6 12 6V10.6L7 5.6L12 .6V4M6.3 17.6C3.7 15 3.3 11 5.1 7.9L6.6 9.4C5.5 11.6 5.9 14.4 7.8 16.2C8.3 16.7 8.9 17.1 9.6 17.4L9 19.4C8 19 7.1 18.4 6.3 17.6Z"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5m14-9h-4V3H9v6H5l7 7 7-7Z"/></svg>',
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

class Editor {
  constructor(container) {
    this.root = el('div', { class: 'gs-editor', hidden: '' });
    this.title = el('div', { class: 'gs-editor__title' });
    this.area = el('textarea', { class: 'gs-editor__area', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    const save = el('button', { class: 'gs-button gs-button--primary', type: 'button' }, 'Desa i tanca');
    const cancel = el('button', { class: 'gs-button', type: 'button' }, 'Cancel·la');
    const help = el('span', { class: 'gs-editor__help' }, '<kbd>Ctrl</kbd>+<kbd>S</kbd> desa · <kbd>Esc</kbd> cancel·la');
    const head = el('div', { class: 'gs-editor__head' });
    head.append(this.title, help);
    const foot = el('div', { class: 'gs-editor__foot' });
    foot.append(cancel, save);
    this.root.append(head, this.area, foot);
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

  open(path, content) {
    this.title.textContent = path;
    this.area.value = content;
    this.root.hidden = false;
    this.area.focus();
    this.area.setSelectionRange(0, 0);
    this.area.scrollTop = 0;
    return new Promise((resolve) => { this.resolve = resolve; });
  }

  close(value) {
    this.root.hidden = true;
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
    this.input = el('input', {
      class: 'gs-term__input', type: 'text', spellcheck: 'false', autocomplete: 'off',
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
    this.input.addEventListener('keydown', (e) => this.onKey(e));
  }

  write(text) {
    this.output.insertAdjacentHTML('beforeend', ansiToHtml(text));
    this.scroll();
  }

  clear() {
    this.output.innerHTML = '';
  }

  scroll() {
    this.root.scrollTop = this.root.scrollHeight;
  }

  refreshPrompt() {
    this.prompt.innerHTML = ansiToHtml(this.getPrompt());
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
    this.title = anchor.dataset.title || 'Terminal de Git';
    this.steps = [];
    this.progress = new Set(load(`progress:${this.id}`, []));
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
      editor: (path, content) => this.editor.open(path, content),
    };
    this.shell = new Shell({ fs: this.fs, io, history: load('history', []) });
    const cwd = load('cwd', HOME);
    if (this.fs.isDir(cwd)) this.shell.cwd = cwd;
    this.seedConfig();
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
    actions.append(button(ICONS.minimize, 'Amaga la terminal', () => this.close()));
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

    // Alçària ajustable
    this.height = load('height', Math.round(window.innerHeight * 0.42));
    resizer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      resizer.setPointerCapture(e.pointerId);
      const move = (ev) => this.setHeight(window.innerHeight - ev.clientY);
      const up = () => {
        resizer.removeEventListener('pointermove', move);
        resizer.removeEventListener('pointerup', up);
        save('height', this.height);
      };
      resizer.addEventListener('pointermove', move);
      resizer.addEventListener('pointerup', up);
    });
    window.addEventListener('resize', () => { if (!this.panel.hidden) this.setHeight(this.height); });
  }

  setHeight(h) {
    this.height = Math.max(160, Math.min(window.innerHeight - 80, h));
    this.panel.style.height = `${this.height}px`;
    document.body.style.paddingBottom = this.panel.hidden ? '' : `${this.height}px`;
  }

  open() {
    this.panel.hidden = false;
    this.fab.hidden = true;
    this.setHeight(this.height);
    save('open', true);
    save('open-id', this.id);
    if (!this.welcomed) {
      this.welcomed = true;
      this.term.write(
        ansi.bold('Simulador de Git') + ' — tot s\'executa en el teu navegador.\n' +
        `Escriu ${ansi.bold('help')} per vore les ordres disponibles i ${ansi.bold('git help')} per a les de Git.\n` +
        (this.repoPath ? `Aquest exercici es comprova en ${ansi.bold(this.repoPath)}.\n` : '') + '\n',
      );
      this.term.refreshPrompt();
    }
    this.term.focus();
    this.term.scroll();
  }

  close() {
    this.panel.hidden = true;
    this.fab.hidden = false;
    document.body.style.paddingBottom = '';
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
      if (words[0] === 'git' && ['switch', 'checkout', 'merge', 'rebase', 'branch', 'log', 'diff', 'reset', 'show', 'tag'].includes(words[1])) {
        const repo = this.shell.findRepo();
        if (repo) {
          const heads = `${repo}/.git/refs/heads`;
          const list = [];
          const walk = (d, prefix) => {
            if (!this.fs.isDir(d)) return;
            for (const n of this.fs.readdirSync(d)) {
              if (this.fs.isDir(`${d}/${n}`)) walk(`${d}/${n}`, `${prefix}${n}/`);
              else list.push(prefix + n);
            }
          };
          walk(heads, '');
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
      if (!li.querySelector('.gs-step__icon')) target.prepend(el('span', { class: 'gs-step__icon', 'aria-hidden': 'true' }));
      return { li, expr: m.dataset.check, key: m.dataset.key || String(i) };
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
    const dir = normalize(this.repoPath.replace(/^~/, HOME));
    let snap;
    try {
      snap = await snapshot(this.fs, dir, HOME);
    } catch (e) {
      console.warn('[gitsim] no s\'ha pogut llegir el repositori', e);
      return;
    }
    const helpers = makeHelpers(snap);
    const newlyDone = [];
    for (const s of this.steps) {
      if (this.progress.has(s.key)) continue;
      if (!evaluate(s.expr, helpers)) break;
      this.progress.add(s.key);
      newlyDone.push(s);
    }
    if (newlyDone.length) {
      save(`progress:${this.id}`, [...this.progress]);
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
    const visibleBottom = window.innerHeight - (this.panel.hidden ? 0 : this.height);
    if (rect.top < 80 || rect.bottom > visibleBottom) {
      window.scrollTo({ top: window.scrollY + rect.top - Math.max(100, (visibleBottom - rect.height) / 2), behavior: 'smooth' });
    }
  }

  // ---- Accions ----

  async reset() {
    const ok = window.confirm(`Vols esborrar el directori ${this.repoPath} i reiniciar el progrés d'aquest exercici?`);
    if (!ok) return;
    const dir = normalize(this.repoPath.replace(/^~/, HOME));
    if (this.fs.exists(dir)) this.fs.rmRecursive(dir);
    if (this.shell.cwd === dir || this.shell.cwd.startsWith(dir + '/')) this.shell.cwd = dirname(dir);
    this.progress.clear();
    save(`progress:${this.id}`, []);
    this.persist();
    this.renderSteps();
    this.term.write(ansi.yellow(`\nS'ha esborrat ${this.repoPath} i s'ha reiniciat el progrés.\n\n`));
    this.term.refreshPrompt();
  }

  download() {
    const dir = normalize(this.repoPath.replace(/^~/, HOME));
    if (!this.fs.isDir(dir)) {
      this.term.write(ansi.yellow(`\nEncara no existeix el directori ${this.repoPath}.\n\n`));
      return;
    }
    const name = basename(dir);
    const data = tgz(this.fs, dir, name);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/gzip' }));
    const a = el('a', { href: url, download: `${name}.tgz` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function init() {
  for (const anchor of document.querySelectorAll('.gitsim:not([data-ready])')) {
    anchor.dataset.ready = '1';
    new Simulator(anchor);
  }
}
