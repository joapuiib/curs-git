// Carrega el simulador de Git només en les pàgines que el necessiten.
(function () {
  var script = document.currentScript;
  var src = script ? script.src.replace(/gitsim-loader\.js(\?.*)?$/, 'gitsim.js') : null;

  function boot() {
    // Si el simulador ja està carregat, init() també desmunta el de la pàgina anterior
    // (la navegació instantània de Material canvia de pàgina sense recarregar).
    if (window.GitSim) { window.GitSim.init(); return; }
    if (!document.querySelector('.gitsim')) return;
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
