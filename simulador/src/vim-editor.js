// Editor Vim del simulador: CodeMirror 6 amb @replit/codemirror-vim.
//
// És un paquet a part (docs/javascripts/gitsim-vim.js) que ui.js carrega la primera
// vegada que s'obri vi/vim, perquè qui no l'use no se'l baixe.

import { EditorState } from '@codemirror/state';
import { EditorView, keymap, drawSelection, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { vim, Vim, getCM } from '@replit/codemirror-vim';

const enc = new TextEncoder();

// Les ordres : són globals en el paquet de Vim; cada editor obert té els seus gestors.
const handlers = new WeakMap();
let registered = false;

function registerEx() {
  if (registered) return;
  registered = true;
  const on = (fn) => (cm, params) => {
    const h = handlers.get(cm);
    if (h) fn(h, (params.argString || '').trim().startsWith('!'));
  };
  const quit = on((h, bang) => h.quit(bang));
  const writeQuit = on((h) => { h.write(); h.quit(true); });
  const exit = on((h) => h.exit());
  Vim.defineEx('write', 'w', on((h) => h.write()));
  Vim.defineEx('quit', 'q', quit);
  Vim.defineEx('qall', 'qa', quit);
  Vim.defineEx('wq', 'wq', writeQuit);
  Vim.defineEx('wqall', 'wqa', writeQuit);
  Vim.defineEx('xit', 'x', exit);
  Vim.defineEx('xall', 'xa', exit);
  Vim.map('ZZ', ':x<CR>', 'normal');
  Vim.map('ZQ', ':q!<CR>', 'normal');
}

const theme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '0.75rem',
    backgroundColor: 'var(--md-code-bg-color)',
    color: 'var(--md-code-fg-color)',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--md-code-font-family)', lineHeight: '1.45' },
  '.cm-content': { padding: '0.6rem 0', caretColor: 'var(--md-code-fg-color)' },
  '.cm-gutters': {
    backgroundColor: 'var(--md-code-bg-color)',
    color: 'var(--md-default-fg-color--lighter)',
    border: 'none',
  },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--md-default-fg-color) 4%, transparent)' },
  '.cm-cursor': { borderLeftColor: 'var(--md-code-fg-color)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'color-mix(in srgb, var(--md-accent-fg-color) 30%, transparent)',
  },
  '.cm-fat-cursor': { background: 'color-mix(in srgb, var(--md-code-fg-color) 55%, transparent)' },
  '&:not(.cm-focused) .cm-fat-cursor': { background: 'none', outline: '1px solid var(--md-code-fg-color)' },
  '.cm-panels': {
    backgroundColor: 'var(--md-code-bg-color)',
    color: 'var(--md-code-fg-color)',
    borderTop: '0.05rem solid var(--md-default-fg-color--lightest)',
  },
  '.cm-vim-panel': { padding: '0.1rem 1rem', fontFamily: 'var(--md-code-font-family)', minHeight: '1.4em' },
  '.cm-vim-panel input': { color: 'var(--md-code-fg-color)', fontFamily: 'var(--md-code-font-family)' },
  '.cm-vim-message': { color: 'var(--gs-red) !important' },
});

// Mostra un missatge en la línia d'estat de Vim.
function notify(cm, text, error = false) {
  const node = document.createElement('div');
  node.className = error ? 'cm-vim-message' : 'gs-vim-info';
  node.textContent = text;
  cm.openNotification(node, { bottom: true, duration: 5000 });
}

// Obri l'editor dins de `parent`. `onClose(contingut desat amb :w, o null)` es crida en eixir.
export function openVimEditor(parent, { name, content, onClose }) {
  registerEx();
  // Vim no mostra el salt de línia final del fitxer com una línia buida.
  const initial = content.replace(/\n$/, '');
  let saved = content;
  let written = null;
  let closed = false;

  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: initial,
      extensions: [
        vim({ status: true }),
        lineNumbers(),
        highlightActiveLine(),
        drawSelection(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        theme,
      ],
    }),
  });
  const cm = getCM(view);
  const text = () => {
    const doc = view.state.doc.toString();
    return doc ? doc + '\n' : '';
  };
  const close = () => {
    if (closed) return;
    closed = true;
    handlers.delete(cm);
    // Es tanca fora del gestor de la tecla, que encara usa l'editor.
    setTimeout(() => { view.destroy(); onClose(written); });
  };
  const write = () => {
    const t = text();
    written = t;
    saved = t;
    const lines = t ? view.state.doc.lines : 0;
    notify(cm, `"${name}" ${lines}L, ${enc.encode(t).length}B written`);
  };
  handlers.set(cm, {
    write,
    quit(force) {
      if (!force && text() !== saved) {
        notify(cm, 'E37: No write since last change (add ! to override)', true);
        return;
      }
      close();
    },
    exit() {
      if (text() !== saved) write();
      close();
    },
  });

  const lines = content ? view.state.doc.lines : 0;
  notify(cm, content ? `"${name}" ${lines}L, ${enc.encode(content).length}B` : `"${name}" [New]`);
  view.focus();
  return view;
}
