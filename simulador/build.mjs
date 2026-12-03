// Genera el paquet del simulador per a la web estàtica.
//   node build.mjs           → docs/javascripts/gitsim.js (minimitzat)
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

if (process.argv.includes('--watch')) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
