// Carrega el simulador de Git només en les pàgines que el necessiten.
(function () {
  var script = document.currentScript;
  var src = script ? script.src.replace(/gitsim-loader\.js(\?.*)?$/, 'gitsim.js') : null;

  function boot() {
    if (!document.querySelector('.gitsim')) return;
    if (window.GitSim) { window.GitSim.init(); return; }
    if (!src || document.querySelector('script[data-gitsim]')) return;
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.setAttribute('data-gitsim', '');
    document.head.appendChild(s);
  }

  if (window.document$ && typeof window.document$.subscribe === 'function') {
    window.document$.subscribe(boot);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
