/* Tipo y estado de cada propiedad, y la sección de "Mis propiedades" donde
   aparece ("Oficinas en pozo", "Casas en construcción", "Terrenos"…).
   Lo usan la web y el panel. Los datos están en js/config.js. */
(function () {
  'use strict';
  var C = window.CONFIG || {};
  var CATS = C.categorias || [];
  var ESTADOS = C.estados || [];

  function slug(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function cat(id) { return CATS.filter(function (c) { return c.id === id; })[0] || null; }
  function estado(id) { return ESTADOS.filter(function (e) { return e.id === id; })[0] || null; }

  // Categoría de una propiedad (también de las cargadas antes: "pozo" y
  // "terminados" eran departamentos).
  function categoriaDe(x) {
    if (x.categoria === 'pozo' || x.categoria === 'terminados') return 'departamentos';
    if (x.categoria && cat(x.categoria)) return x.categoria;
    if (!x.titulo && !x.tipo) return '';
    var t = slug(x.tipo);
    if (/duplex/.test(t)) return 'duplex';
    if (/casa/.test(t)) return 'casas';
    if (/terreno|lote/.test(t)) return 'terrenos';
    if (/estancia|campo|chacra/.test(t)) return 'estancias';
    if (/local/.test(t)) return 'locales';
    if (/oficina/.test(t)) return 'oficinas';
    if (/deposito|galpon/.test(t)) return 'depositos';
    return 'departamentos';
  }
  // Estado: "" si el tipo no lleva estado (terrenos, estancias).
  function estadoDe(x) {
    var c = cat(categoriaDe(x));
    if (!c || !c.conEstado) return '';
    if (x.estado && estado(x.estado)) return x.estado;
    if (x.categoria === 'pozo') return 'pozo';
    if (x.categoria === 'terminados') return 'terminado';
    if (c.id === 'departamentos' && (x.categoria || x.titulo || x.tipo)) return /termin|inmediata/i.test(x.etapa || '') ? 'terminado' : 'pozo';
    return 'terminado';
  }
  function enObra(x) { var e = estado(estadoDe(x)); return !!(e && e.obra); }
  function grupoDe(x) { var c = cat(categoriaDe(x)); return c ? c.grupo : 'edificio'; }

  // Secciones posibles, en orden: { id, categoria, estado, nombre }.
  function secciones() {
    var lista = [];
    ESTADOS.forEach(function (e) {
      CATS.forEach(function (c) {
        if (!c.conEstado) return;
        var plano = e.seccion.trim() === '{tipos}'; // "Casas", sin agregado
        lista.push({ id: plano ? c.id : c.id + '-' + e.id, categoria: c.id, estado: e.id, nombre: e.seccion.replace('{tipos}', c.nombre) });
      });
    });
    CATS.forEach(function (c) { if (!c.conEstado) lista.push({ id: c.id, categoria: c.id, estado: '', nombre: c.nombre }); });
    return lista;
  }
  function seccionDe(x) {
    var c = categoriaDe(x), e = estadoDe(x);
    return secciones().filter(function (s) { return s.categoria === c && s.estado === e; })[0] || null;
  }

  window.CATEGORIAS = {
    categorias: CATS, estados: ESTADOS, categoria: cat, estado: estado,
    categoriaDe: categoriaDe, estadoDe: estadoDe, enObra: enObra, grupoDe: grupoDe,
    secciones: secciones, seccionDe: seccionDe
  };
})();
