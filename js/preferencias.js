/* Idioma y tema (claro u oscuro) de la web pública.
   Se carga en el <head>, antes de pintar la página, para que no se vea un
   parpadeo de colores. La elección queda guardada en el celular del visitante.

   Idioma: si nunca eligió, se usa el del celular cuando es inglés o portugués;
   si no, español. También se puede forzar con ?lang=en / ?lang=pt / ?lang=es. */
(function () {
  'use strict';
  var IDIOMAS = ['es', 'en', 'pt'];
  var html = document.documentElement;

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }

  // ---- Idioma ----
  var idioma = null;
  try {
    var pedido = (new URLSearchParams(location.search).get('lang') || '').slice(0, 2).toLowerCase();
    if (IDIOMAS.indexOf(pedido) !== -1) { idioma = pedido; guardar('pacherIdioma', idioma); }
  } catch (e) { /* navegador viejo */ }
  if (!idioma && IDIOMAS.indexOf(leer('pacherIdioma')) !== -1) idioma = leer('pacherIdioma');
  if (!idioma) {
    var del = ((navigator.languages && navigator.languages[0]) || navigator.language || 'es').slice(0, 2).toLowerCase();
    idioma = del === 'pt' || del === 'en' ? del : 'es';
  }
  window.IDIOMA = idioma;
  html.lang = { es: 'es-PY', en: 'en', pt: 'pt-BR' }[idioma];

  // ---- Tema ----
  var tema = leer('pacherTema') === 'oscuro' ? 'oscuro' : 'claro';
  html.setAttribute('data-tema', tema);

  function colorBarra() {
    var oscuro = html.getAttribute('data-tema') === 'oscuro';
    var inicio = document.body && document.body.classList.contains('pagina-inicio');
    var m = document.querySelector('meta[name="theme-color"]');
    var color = inicio ? (oscuro ? '#121316' : '#1c1d21') : (oscuro ? '#1b1c20' : '#ffffff');
    if (m) m.setAttribute('content', color);
  }

  window.PREFERENCIAS = {
    idiomas: IDIOMAS,
    idioma: idioma,
    cambiarIdioma: function (nuevo) {
      if (IDIOMAS.indexOf(nuevo) === -1 || nuevo === idioma) return;
      guardar('pacherIdioma', nuevo);
      // Se recarga la página para traducirla entera; sin ?lang= viejo en la dirección.
      var url = new URL(location.href);
      url.searchParams.delete('lang');
      html.classList.add('cambiando-idioma');
      setTimeout(function () {
        // Si la dirección es la misma (o solo cambia lo que va después de "#"),
        // el navegador no recarga: hay que pedirle la recarga explícitamente.
        var destino = url.toString();
        if (destino.split('#')[0] === location.href.split('#')[0]) location.reload();
        else location.replace(destino);
      }, 160);
      // Seguro: si por lo que sea no recarga, la página no queda en negro.
      setTimeout(function () { html.classList.remove('cambiando-idioma'); }, 3000);
    },
    tema: function () { return html.getAttribute('data-tema'); },
    cambiarTema: function () {
      var nuevo = html.getAttribute('data-tema') === 'oscuro' ? 'claro' : 'oscuro';
      html.classList.add('cambiando-tema');
      html.setAttribute('data-tema', nuevo);
      guardar('pacherTema', nuevo);
      colorBarra();
      setTimeout(function () { html.classList.remove('cambiando-tema'); }, 450);
      return nuevo;
    },
    colorBarra: colorBarra
  };
  document.addEventListener('DOMContentLoaded', colorBarra);
  // Al volver con "Atrás" el navegador puede mostrar la página guardada tal como
  // quedó (oscurecida por el cambio de idioma): se vuelve a mostrar.
  window.addEventListener('pageshow', function () { html.classList.remove('cambiando-idioma'); });
})();
