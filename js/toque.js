/* Sin zoom en la página: ni con doble toque ni con dos dedos.
   El CSS ya pide "touch-action: manipulation", pero Safari no siempre lo
   respeta: si dos toques caen casi en el mismo lugar en menos de 350 ms,
   el segundo se cancela y no hay zoom (ni la página salta hacia abajo).
   En los campos de texto no se toca nada, para poder seleccionar palabras
   con doble toque.
   Safari de iPhone no respeta "user-scalable=no", así que el pellizco se
   corta con sus eventos de gesto y con el movimiento de dos dedos. El visor
   de planos a pantalla completa maneja su propio acercamiento, que sigue
   andando porque no depende del zoom de la página. */
(function () {
  'use strict';
  var ultimo = 0, ux = 0, uy = 0, ix = 0, iy = 0;

  function esCampo(el) {
    return el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]');
  }

  document.addEventListener('touchstart', function (e) {
    if (e.touches.length === 1) { ix = e.touches[0].clientX; iy = e.touches[0].clientY; }
    else ultimo = 0;
  }, { passive: true });

  // Pellizco con dos dedos: sin zoom de la página
  function cortar(e) { e.preventDefault(); }
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
    document.addEventListener(t, cortar, { passive: false });
  });
  document.addEventListener('touchmove', function (e) {
    if (e.touches.length > 1 || (typeof e.scale === 'number' && e.scale !== 1)) e.preventDefault();
  }, { passive: false });
  // Ctrl + rueda (o pellizco en el trackpad) tampoco agranda la página
  document.addEventListener('wheel', function (e) { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

  document.addEventListener('touchend', function (e) {
    if (e.touches.length || e.changedTouches.length !== 1) { ultimo = 0; return; }
    var t = e.changedTouches[0];
    // Si el dedo se movió, fue un deslizamiento y no un toque.
    if (Math.abs(t.clientX - ix) > 12 || Math.abs(t.clientY - iy) > 12) { ultimo = 0; return; }
    var ahora = Date.now();
    if (ahora - ultimo < 350 && Math.abs(t.clientX - ux) < 45 && Math.abs(t.clientY - uy) < 45 && !esCampo(e.target)) {
      e.preventDefault();
      ultimo = 0;
      return;
    }
    ultimo = ahora; ux = t.clientX; uy = t.clientY;
  }, { passive: false });
})();
