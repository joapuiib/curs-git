// Genera el paquet del simulador per a la web estàtica.
//   node build.mjs           → docs/javascripts/gitsim.js i gitsim-vim.js (minimitzats)
//   node build.mjs --watch   → recompila en cada canvi
import * as esbuild from 'esbuild';

const options = {
  entryPoints: ['src/browser.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  sourcemap: false,
  inject: ['src/buffer-shim.js'],
  outfile: '../docs/javascripts/gitsim.js',
  legalComments: 'none',
  banner: { js: '/* Simulador de Git del curs. Codi font: simulador/ */' },
  logLevel: 'info',
};

// Editor Vim (CodeMirror): paquet a part que només es baixa quan s'obri vi/vim.
const vimOptions = {
  ...options,
  entryPoints: ['src/vim-browser.js'],
  inject: [],
  outfile: '../docs/javascripts/gitsim-vim.js',
  banner: { js: '/* Editor Vim del simulador de Git (CodeMirror + @replit/codemirror-vim). Codi font: simulador/ */' },
};

if (process.argv.includes('--watch')) {
  for (const o of [options, vimOptions]) await (await esbuild.context(o)).watch();
} else {
  await Promise.all([esbuild.build(options), esbuild.build(vimOptions)]);
}
