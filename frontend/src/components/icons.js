(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  TSmart.icons = {
    refresh(rootEl) {
      if (!global.lucide || typeof global.lucide.createIcons !== 'function') return;
      if (rootEl) {
        global.lucide.createIcons({
          attrs: { 'stroke-width': 1.85 },
          root: rootEl
        });
      } else {
        global.lucide.createIcons({
          attrs: { 'stroke-width': 1.85 }
        });
      }
    }
  };
})(window);
