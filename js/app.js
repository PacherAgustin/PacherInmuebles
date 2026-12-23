/* Web de Pacher — lógica del filtro, propiedades y contacto.
   Los datos y opciones se cambian en js/config.js, no acá. */
(function () {
  'use strict';

  var C = window.CONFIG || {};
  var MARCA = C.marca || 'Pacher';

  /* Idioma (js/preferencias.js) y traducciones (js/textos.js).
     Los valores internos (opciones, respuestas) siguen en español; T()
     solo cambia lo que se muestra. */
  var IDIOMA = window.IDIOMA || 'es';
  var DICCIONARIO = window.TEXTOS || {};
  function T(es, vars) {
    var s = es, e = DICCIONARIO[es];
    if (e) {
      if (e.length === 3) s = e[{ es: 0, en: 1, pt: 2 }[IDIOMA]];
      else if (IDIOMA !== 'es') s = e[IDIOMA === 'en' ? 0 : 1] || es;
    }
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; });
    return s;
  }
  var SEP_MILES = IDIOMA === 'en' ? ',' : '.';
  var SEP_DECIMAL = IDIOMA === 'en' ? '.' : ',';
  var OTRO = 'Otro';
  var OTRA = 'Otra';
  var ABIERTO = 'Estoy abierto a sugerencias';
  var AMBAS = 'Me sirven las dos';
  var REGIONES = Object.keys(C.zonas || {});

  /* ------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------ */
  function $(sel, el) { return (el || document).querySelector(sel); }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) agregar(el, arguments[i]);
    return el;
  }
  function agregar(el, hijo) {
    if (hijo == null || hijo === false) return;
    if (Array.isArray(hijo)) { hijo.forEach(function (x) { agregar(el, x); }); return; }
    el.append(hijo.nodeType ? hijo : String(hijo));
  }

  function soloDigitos(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function miles(digitos) {
    digitos = soloDigitos(digitos).replace(/^0+(?=\d)/, '');
    return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, SEP_MILES);
  }
  function decimal(n) {
    var r = Math.round(n * 100) / 100;
    var partes = String(r).split('.');
    return miles(partes[0]) + (partes[1] ? SEP_DECIMAL + partes[1] : '');
  }
  function normalizarMoneda(m) {
    m = String(m || '').trim().toLowerCase();
    if (m === 'usd' || m === 'us$' || m === 'u$s' || m === '$' || m.indexOf('dól') === 0 || m.indexOf('dol') === 0) return 'USD';
    return 'Gs.';
  }
  function montoTexto(moneda, digitos) { return moneda + ' ' + miles(digitos); }
  function montoEnPalabras(moneda, digitos) {
    var n = Number(soloDigitos(digitos));
    if (!n) return '';
    var t, usd = moneda === 'USD';
    if (IDIOMA === 'en') {
      if (n >= 1e6) t = decimal(n / 1e6) + ' million';
      else if (n >= 1000) t = decimal(n / 1000) + ' thousand';
      else t = miles(String(n));
      return t + (usd ? ' dollars' : ' guaraníes');
    }
    if (IDIOMA === 'pt') {
      if (n >= 1e6) return decimal(n / 1e6) + (n < 2e6 ? ' milhão' : ' milhões') + (usd ? ' de dólares' : ' de guaranis');
      t = n >= 1000 ? decimal(n / 1000) + ' mil' : miles(String(n));
      return t + (usd ? ' dólares' : ' guaranis');
    }
    // "50 mil dólares", pero "1 millón de dólares"
    if (n >= 1e6) return decimal(n / 1e6) + (n < 2e6 ? ' millón' : ' millones') + (usd ? ' de dólares' : ' de guaraníes');
    t = n >= 1000 ? decimal(n / 1000) + ' mil' : miles(String(n));
    return t + (usd ? ' dólares' : ' guaraníes');
  }
  function numeroVisible(num) {
    var d = soloDigitos(num);
    if (d.indexOf('595') === 0 && d.length > 3) {
      var r = d.slice(3);
      return '+595 ' + r.replace(/^(\d{3})(\d{3})(\d+)$/, '$1 $2 $3');
    }
    return d ? '+' + d : '';
  }
  function urlWhatsApp(texto) {
    var num = soloDigitos(C.whatsapp);
    if (!num) return null;
    return 'https://wa.me/' + num + (texto ? '?text=' + encodeURIComponent(texto) : '');
  }
  function aplicarWa(a, texto) {
    var url = urlWhatsApp(texto);
    if (url) {
      a.href = url;
      a.removeAttribute('aria-disabled');
    } else {
      a.removeAttribute('href');
      a.setAttribute('aria-disabled', 'true');
      a.title = T('Falta configurar el número de WhatsApp');
    }
  }

  var temporizadorAviso;
  function aviso(texto) {
    var el = $('#aviso');
    el.textContent = texto;
    el.classList.add('aviso--visible');
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(function () { el.classList.remove('aviso--visible'); }, 2600);
  }

  function copiar(texto) {
    function plan_b() {
      var ta = h('textarea', { readonly: true, style: 'position:fixed;top:0;left:0;opacity:0;font-size:16px' });
      ta.value = texto;
      document.body.appendChild(ta);
      ta.focus();
      ta.setSelectionRange(0, texto.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      aviso(ok ? T('Mensaje copiado') : T('No se pudo copiar. Mantené apretado el texto para copiarlo.'));
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto).then(function () { aviso(T('Mensaje copiado')); }, plan_b);
    } else {
      plan_b();
    }
  }

  /* ------------------------------------------------------------------
     Respuestas (solo en memoria: no se guardan en ningún lado)
     ------------------------------------------------------------------ */
  var R = {
    operacion: null, modoAlquiler: null,
    // Comprar / buscar en alquiler
    tipoB: null, tipoBOtro: '',
    tipologiasB: [], etapaB: null, dormB: null, superficieB: null, aptitudB: null, amobladoB: null,
    regionB: null, zonasB: [], zonaBOtra: '',
    presupuesto: { moneda: null, indice: null, clave: null },
    finalidad: null, pago: null,
    // Invertir
    inversiones: [],
    // Vender / poner en alquiler
    tipoV: null, tipoVOtro: '',
    regionV: null, zonaV: null, zonaVOtra: '', ubicacionRural: '',
    tipologiaV: null, dormV: null, superficie: '', aptitudV: null, amobladoV: null,
    precio: { moneda: null, monto: '', tasacion: false },
    titulo: null,
    // Todos
    plazo: null,
    nombre: '', comentario: ''
  };

  var DEPTO = 'Departamento';
  var INDISTINTA = 'Indistinta';
  var INTERIOR = 'Interior del país';
  var RURAL = C.tipoRural || 'Estancia o campo';
  var URBANAS = REGIONES.concat([AMBAS]);

  function esAlquilerBusca() { return R.operacion === 'alquilar' && R.modoAlquiler === 'buscar'; }
  function esAlquilerOfrece() { return R.operacion === 'alquilar' && R.modoAlquiler === 'ofrecer'; }
  function esBusca() { return R.operacion === 'comprar' || esAlquilerBusca(); }
  function esOfrece() { return R.operacion === 'vender' || esAlquilerOfrece(); }
  function esInvierte() { return R.operacion === 'invertir'; }
  function esMensual() { return esAlquilerBusca() || esAlquilerOfrece(); }
  function operacionDefinida() { return esBusca() || esOfrece() || esInvierte(); }

  function textoDe(lista, id) {
    var o = (lista || []).filter(function (x) { return x.id === id; })[0];
    return o ? o.texto : '';
  }
  function opTexto() {
    if (esAlquilerOfrece()) return T('Poner mi propiedad en alquiler');
    return T(textoDe(C.operaciones, R.operacion));
  }
  function monedaPorDefecto() { return esMensual() ? 'Gs.' : 'USD'; }
  function en(lista, v) { return (lista || []).indexOf(v) !== -1; }

  function zonasDeRegion(reg) {
    if (reg === AMBAS) return REGIONES.reduce(function (a, r) { return a.concat(C.zonas[r]); }, []);
    return (C.zonas && C.zonas[reg]) || [];
  }
  function opcionesRegionB() {
    if (esBusca() && R.tipoB === RURAL) return (C.regionesRurales || []).concat([INDISTINTA]);
    if (esInvierte()) return URBANAS.concat([INTERIOR]);
    return URBANAS;
  }
  function regionBUrbana() { return en(URBANAS, R.regionB) && en(opcionesRegionB(), R.regionB); }
  function zonasBValidas() {
    var permitidas = zonasDeRegion(R.regionB);
    return R.zonasB.filter(function (z) { return z === OTRA || z === ABIERTO || permitidas.indexOf(z) !== -1; });
  }
  function ordenar(arr, ref) {
    return arr.slice().sort(function (x, y) { return ref.indexOf(x) - ref.indexOf(y); });
  }
  function textoZonasB() {
    var v = zonasBValidas();
    var nombres = ordenar(v.filter(function (z) { return z !== ABIERTO && z !== OTRA; }), zonasDeRegion(AMBAS));
    if (v.indexOf(OTRA) !== -1 && R.zonaBOtra.trim()) nombres.push(R.zonaBOtra.trim());
    var abierto = v.indexOf(ABIERTO) !== -1;
    var base = nombres.length ? nombres.join(', ') :
      (R.regionB === AMBAS ? REGIONES.map(T).join(' ' + T('__o') + ' ') :
        (v.indexOf(OTRA) !== -1 ? otraZonaDe(R.regionB) : T(R.regionB)));
    return abierto ? T('{zonas} (abierto a sugerencias)', { zonas: base }) : base;
  }
  function opcionesRegionV() { return R.tipoV === RURAL ? (C.regionesRurales || []) : REGIONES; }
  function textoZonaV() {
    if (R.zonaV === OTRA) return R.zonaVOtra.trim() || otraZonaDe(R.regionV);
    return R.zonaV;
  }
  function superficieUnidad() { return R.tipoV === RURAL ? 'ha' : 'm²'; }
  function otraZonaDe(region) {
    var k = 'Otra zona de ' + region;
    return DICCIONARIO[k] ? T(k) : T('Otra zona de {region}', { region: T(region) });
  }
  function textoTipo(valor, otro) { return valor === OTRO && otro.trim() ? otro.trim() : T(valor); }

  // Escala de la barra de presupuesto (valores posibles, de menor a mayor)
  var cacheEscalas = {};
  function claveEscala() { return esMensual() ? 'alquiler' : 'compra'; }
  function escala(moneda) {
    var k = claveEscala() + moneda;
    if (cacheEscalas[k]) return cacheEscalas[k];
    var tramos = ((C.rangosPresupuesto || {})[claveEscala()] || {})[moneda] || [];
    var vals = [];
    tramos.forEach(function (t) {
      for (var v = t[0]; v <= t[1]; v += t[2]) if (vals[vals.length - 1] !== v) vals.push(v);
    });
    return (cacheEscalas[k] = vals);
  }
  function valorPresupuesto() {
    var d = R.presupuesto;
    var moneda = d.moneda || monedaPorDefecto();
    var vals = escala(moneda);
    var i = Math.min(Math.max(d.indice || 0, 0), vals.length - 1);
    return { moneda: moneda, valor: vals[i], indice: i, tope: i === vals.length - 1, texto: montoTexto(moneda, String(vals[i])) };
  }

  /* ------------------------------------------------------------------
     Pasos del filtro
     ------------------------------------------------------------------ */
  var PASOS = [
    {
      id: 'operacion', tipo: 'unico',
      aplica: function () { return true; },
      pregunta: function () { return T('¿Qué operación te interesa realizar?'); },
      ayuda: T('Seleccioná una opción para comenzar.'),
      opciones: function () { return C.operaciones; },
      get: function () { return R.operacion; },
      set: function (v) { R.operacion = v; },
      resumen: function () {
        return [{ etiqueta: T('Quiero'), valor: opTexto(), paso: R.operacion === 'alquilar' ? 'modoAlquiler' : 'operacion' }];
      }
    },
    {
      id: 'modoAlquiler', tipo: 'unico',
      aplica: function () { return R.operacion === 'alquilar'; },
      pregunta: function () { return T('¿Qué tipo de alquiler te interesa?'); },
      opciones: function () { return C.modosAlquiler; },
      get: function () { return R.modoAlquiler; },
      set: function (v) { R.modoAlquiler = v; }
    },

    /* ---------- Comprar / buscar en alquiler ---------- */
    {
      id: 'tipoB', tipo: 'unico', otro: OTRO, otroClave: 'tipoBOtro',
      aplica: esBusca,
      pregunta: function () { return R.operacion === 'comprar' ? T('¿Qué tipo de propiedad te interesa comprar?') : T('¿Qué tipo de propiedad te interesa alquilar?'); },
      opciones: function () { return C.tipos; },
      get: function () { return R.tipoB; },
      set: function (v) { R.tipoB = v; },
      resumen: function () { return [{ etiqueta: T('Tipo'), valor: textoTipo(R.tipoB, R.tipoBOtro) }]; }
    },
    {
      id: 'tipologiasB', tipo: 'multiple',
      aplica: function () { return esBusca() && R.tipoB === DEPTO; },
      pregunta: function () { return T('¿Qué tipología buscás?'); },
      ayuda: T('Podés seleccionar más de una.'),
      opciones: function () { return C.tipologias; },
      lista: function () { return R.tipologiasB; },
      completo: function () { return R.tipologiasB.length > 0; },
      resumen: function () { return [{ etiqueta: T('Tipología'), valor: ordenar(R.tipologiasB, C.tipologias).map(T).join(', ') }]; }
    },
    {
      id: 'etapaB', tipo: 'unico',
      aplica: function () { return R.operacion === 'comprar' && R.tipoB === DEPTO; },
      pregunta: function () { return T('¿En qué etapa de obra lo preferís?'); },
      opciones: function () { return C.etapasObra; },
      get: function () { return R.etapaB; },
      set: function (v) { R.etapaB = v; },
      resumen: function () { return [{ etiqueta: T('Etapa de obra'), valor: T(R.etapaB) }]; }
    },
    {
      id: 'dormB', tipo: 'unico', columnas: 2,
      aplica: function () { return esBusca() && en(C.tiposConDormitorios, R.tipoB); },
      pregunta: function () { return T('¿Cuántos dormitorios necesitás como mínimo?'); },
      opciones: function () { return C.dormitorios; },
      get: function () { return R.dormB; },
      set: function (v) { R.dormB = v; },
      resumen: function () { return [{ etiqueta: T('Dormitorios'), valor: /más/.test(R.dormB) ? T(R.dormB) : T('mínimo {n}', { n: R.dormB }) }]; }
    },
    {
      id: 'superficieB', tipo: 'unico',
      aplica: function () { return esBusca() && !!(C.superficies || {})[R.tipoB]; },
      pregunta: function () {
        if (R.tipoB === 'Terreno') return T('¿Qué superficie de terreno buscás?');
        if (R.tipoB === RURAL) return T('¿Qué superficie buscás?');
        return T('¿Qué superficie necesitás?');
      },
      opciones: function () { return C.superficies[R.tipoB].concat([INDISTINTA]); },
      get: function () { return R.superficieB; },
      set: function (v) { R.superficieB = v; },
      completo: function () { return en(C.superficies[R.tipoB], R.superficieB) || R.superficieB === INDISTINTA; },
      resumen: function () { return [{ etiqueta: T('Superficie'), valor: T(R.superficieB) }]; }
    },
    {
      id: 'aptitudB', tipo: 'unico',
      aplica: function () { return esBusca() && R.tipoB === RURAL; },
      pregunta: function () { return T('¿Qué aptitud productiva buscás?'); },
      opciones: function () { return (C.aptitudes || []).concat([INDISTINTA]); },
      get: function () { return R.aptitudB; },
      set: function (v) { R.aptitudB = v; },
      resumen: function () { return [{ etiqueta: T('Aptitud'), valor: T(R.aptitudB) }]; }
    },
    {
      id: 'amobladoB', tipo: 'unico',
      aplica: function () { return esAlquilerBusca() && en(C.tiposAmoblables, R.tipoB); },
      pregunta: function () { return T('¿La preferís amoblada?'); },
      opciones: function () { return C.amoblamiento; },
      get: function () { return R.amobladoB; },
      set: function (v) { R.amobladoB = v; },
      resumen: function () { return [{ etiqueta: T('Amoblamiento'), valor: T(R.amobladoB) }]; }
    },

    /* ---------- Invertir ---------- */
    {
      id: 'inversiones', tipo: 'multiple',
      aplica: esInvierte,
      pregunta: function () { return T('¿Qué tipo de inversión te interesa?'); },
      ayuda: T('Podés seleccionar más de una.'),
      opciones: function () { return C.inversiones; },
      lista: function () { return R.inversiones; },
      completo: function () { return R.inversiones.length > 0; },
      resumen: function () { return [{ etiqueta: T('Inversión'), valor: ordenar(R.inversiones, C.inversiones).map(T).join(', ') }]; }
    },

    /* ---------- Zona (comprar, buscar en alquiler e invertir) ---------- */
    {
      id: 'regionB', tipo: 'unico',
      aplica: function () { return esBusca() || esInvierte(); },
      pregunta: function () {
        if (esInvierte()) return T('¿Dónde te interesa invertir?');
        if (R.tipoB === RURAL) return T('¿En qué región del país?');
        return T('¿En qué zona buscás?');
      },
      opciones: opcionesRegionB,
      get: function () { return R.regionB; },
      set: function (v) { R.regionB = v; },
      completo: function () { return en(opcionesRegionB(), R.regionB); },
      // Si la zona no tiene barrios (interior, regiones rurales), la línea sale de acá.
      resumen: function () { return regionBUrbana() ? [] : [{ etiqueta: T('Zona'), valor: T(R.regionB) }]; }
    },
    {
      id: 'zonasB', tipo: 'zonas',
      aplica: function () { return (esBusca() || esInvierte()) && regionBUrbana(); },
      pregunta: function () { return R.regionB === 'Asunción' ? T('¿En qué barrios?') : T('¿En qué barrios o ciudades?'); },
      ayuda: T('Podés seleccionar varios.'),
      completo: function () { return zonasBValidas().length > 0; },
      resumen: function () { return [{ etiqueta: T('Zona'), valor: textoZonasB() }]; }
    },
    {
      id: 'presupuesto', tipo: 'rango',
      aplica: function () { return esBusca() || esInvierte(); },
      pregunta: function () {
        if (esInvierte()) return T('¿Qué capital tenés previsto invertir?');
        return esAlquilerBusca() ? T('¿Cuál es tu presupuesto mensual máximo?') : T('¿Cuál es tu presupuesto máximo?');
      },
      ayuda: function () { return T('Seleccioná la moneda y deslizá la barra hasta el monto.'); },
      completo: function () { return R.presupuesto.indice != null && R.presupuesto.clave === claveEscala(); },
      resumen: function () {
        var v = valorPresupuesto();
        if (esInvierte()) return [{ etiqueta: T('Capital'), valor: T(v.tope ? '{monto} o más' : 'aprox. {monto}', { monto: v.texto }) }];
        return [{ etiqueta: T('Presupuesto'), valor: porMes(T(v.tope ? '{monto} o más' : 'hasta {monto}', { monto: v.texto })) }];
      }
    },
    {
      id: 'finalidad', tipo: 'unico',
      aplica: function () { return R.operacion === 'comprar'; },
      pregunta: function () { return T('¿Cuál es la finalidad de la compra?'); },
      opciones: function () { return R.tipoB === DEPTO ? (C.finalidadesDepartamento || C.finalidades) : C.finalidades; },
      get: function () { return R.finalidad; },
      set: function (v) { R.finalidad = v; },
      resumen: function () { return [{ etiqueta: T('Finalidad'), valor: T(R.finalidad) }]; }
    },
    {
      id: 'pago', tipo: 'unico',
      aplica: function () { return R.operacion === 'comprar' || esInvierte(); },
      pregunta: function () { return T('¿Cuál sería la forma de pago?'); },
      opciones: function () { return C.formasDePago; },
      get: function () { return R.pago; },
      set: function (v) { R.pago = v; },
      resumen: function () { return [{ etiqueta: T('Pago'), valor: T(R.pago) }]; }
    },

    /* ---------- Vender / poner en alquiler ---------- */
    {
      id: 'tipoV', tipo: 'unico', otro: OTRO, otroClave: 'tipoVOtro',
      aplica: esOfrece,
      pregunta: function () { return R.operacion === 'vender' ? T('¿Qué tipo de propiedad deseás vender?') : T('¿Qué tipo de propiedad deseás poner en alquiler?'); },
      opciones: function () { return C.tipos; },
      get: function () { return R.tipoV; },
      set: function (v) { R.tipoV = v; },
      resumen: function () { return [{ etiqueta: T('Tipo'), valor: textoTipo(R.tipoV, R.tipoVOtro) }]; }
    },
    {
      id: 'regionV', tipo: 'unico',
      aplica: esOfrece,
      pregunta: function () { return R.tipoV === RURAL ? T('¿En qué región se encuentra?') : T('¿Dónde se encuentra la propiedad?'); },
      opciones: opcionesRegionV,
      get: function () { return R.regionV; },
      set: function (v) { R.regionV = v; },
      completo: function () { return en(opcionesRegionV(), R.regionV); }
    },
    {
      id: 'zonaV', tipo: 'unico', otro: OTRA, otroClave: 'zonaVOtra',
      aplica: function () { return esOfrece() && R.tipoV !== RURAL; },
      pregunta: function () { return R.regionV === 'Asunción' ? T('¿En qué barrio se encuentra?') : T('¿En qué ciudad se encuentra?'); },
      opciones: function () { return zonasDeRegion(R.regionV).concat([OTRA]); },
      get: function () { return R.zonaV; },
      set: function (v) { R.zonaV = v; },
      completo: function () { return !!R.zonaV && (R.zonaV === OTRA || zonasDeRegion(R.regionV).indexOf(R.zonaV) !== -1); },
      resumen: function () { return [{ etiqueta: T('Zona'), valor: textoZonaV() }]; }
    },
    {
      id: 'ubicacionRural', tipo: 'texto',
      aplica: function () { return esOfrece() && R.tipoV === RURAL; },
      pregunta: function () { return T('¿En qué departamento o distrito se encuentra?'); },
      ayuda: T('Es opcional.'),
      etiqueta: T('Departamento o distrito'), placeholder: T('Ej.: San Pedro, Concepción'), clave: 'ubicacionRural',
      completo: function () { return true; },
      resumen: function () { return [{ etiqueta: T('Zona'), valor: [T(R.regionV), R.ubicacionRural.trim()].filter(Boolean).join(', ') }]; }
    },
    {
      id: 'detallesV', tipo: 'detalles',
      aplica: esOfrece,
      pregunta: function () { return T('Características de la propiedad'); },
      ayuda: T('Completá los datos que conozcas. Son opcionales.'),
      completo: function () { return true; },
      resumen: function () {
        var l = [];
        if (R.tipoV === DEPTO && R.tipologiaV) l.push({ etiqueta: T('Tipología'), valor: T(R.tipologiaV) });
        if (en(C.tiposConDormitorios, R.tipoV) && R.dormV) l.push({ etiqueta: T('Dormitorios'), valor: T(R.dormV) });
        if (soloDigitos(R.superficie)) l.push({ etiqueta: T('Superficie'), valor: T('aprox. {monto}', { monto: miles(R.superficie) + ' ' + superficieUnidad() }) });
        if (R.tipoV === RURAL && R.aptitudV) l.push({ etiqueta: T('Aptitud'), valor: T(R.aptitudV) });
        if (esAlquilerOfrece() && en(C.tiposAmoblables, R.tipoV) && R.amobladoV) l.push({ etiqueta: T('Amoblamiento'), valor: T(R.amobladoV) });
        return l;
      }
    },
    {
      id: 'precio', tipo: 'monto', dato: function () { return R.precio; }, tasacion: true,
      aplica: esOfrece,
      pregunta: function () { return R.operacion === 'vender' ? T('¿Cuál es el precio pretendido?') : T('¿Cuál es el alquiler mensual pretendido?'); },
      ayuda: function () { return T(esMensual() ? 'Seleccioná la moneda e ingresá el monto mensual.' : 'Seleccioná la moneda e ingresá el monto.'); },
      prefijoLectura: function () { return ''; },
      completo: function () { return R.precio.tasacion || Number(soloDigitos(R.precio.monto)) > 0; },
      resumen: function () {
        var et = T(R.operacion === 'vender' ? 'Precio pretendido' : 'Alquiler pretendido');
        if (R.precio.tasacion) return [{ etiqueta: et, valor: T('Necesito una tasación') }];
        var m = R.precio.moneda || monedaPorDefecto();
        return [{ etiqueta: et, valor: porMes(montoTexto(m, R.precio.monto)) }];
      }
    },
    {
      id: 'titulo', tipo: 'unico', columnas: 2,
      aplica: function () { return R.operacion === 'vender'; },
      pregunta: function () { return T('¿La propiedad está titulada a tu nombre?'); },
      opciones: function () { return C.titulo; },
      get: function () { return R.titulo; },
      set: function (v) { R.titulo = v; },
      resumen: function () { return [{ etiqueta: T('Título a mi nombre'), valor: T(R.titulo) }]; }
    },

    /* ---------- Todos ---------- */
    {
      id: 'plazo', tipo: 'unico',
      aplica: operacionDefinida,
      pregunta: function () {
        if (R.operacion === 'vender') return T('¿En qué plazo te gustaría concretar la venta?');
        if (esAlquilerOfrece()) return T('¿Desde cuándo estaría disponible la propiedad?');
        if (esAlquilerBusca()) return T('¿Para cuándo necesitás la propiedad?');
        if (esInvierte()) return T('¿En qué plazo pensás invertir?');
        return T('¿En qué plazo pensás concretar la compra?');
      },
      opciones: function () { return C.plazos; },
      get: function () { return R.plazo; },
      set: function (v) { R.plazo = v; },
      resumen: function () { return [{ etiqueta: T('Plazo'), valor: T(R.plazo) }]; }
    },
    {
      id: 'contacto', tipo: 'contacto',
      aplica: operacionDefinida,
      pregunta: function () { return T('Para finalizar, ¿cuál es tu nombre?'); },
      completo: function () { return R.nombre.trim().length > 0; },
      resumen: function () {
        var l = [{ etiqueta: T('Nombre'), valor: R.nombre.trim(), soloResumen: true }];
        if (R.comentario.trim()) l.push({ etiqueta: T('Comentario'), valor: R.comentario.trim() });
        return l;
      }
    },
    {
      id: 'resumen', tipo: 'resumen',
      aplica: operacionDefinida,
      pregunta: function () { return T('Revisá tu solicitud'); },
      completo: function () { return true; }
    }
  ];

  PASOS.forEach(function (p) {
    if (!p.completo) {
      p.completo = function () {
        if (!p.get) return true;
        var v = p.get();
        if (!v) return false;
        // La respuesta tiene que seguir siendo una de las opciones actuales
        var ops = (p.opciones() || []).map(function (o) { return o.id || o; });
        return ops.indexOf(v) !== -1;
      };
    }
  });

  // "{monto} por mes" solo en alquileres
  function porMes(t) { return esMensual() ? T('{monto} por mes', { monto: t }) : t; }

  function recorrido() { return PASOS.filter(function (p) { return p.aplica(); }); }
  function paso(id) { return PASOS.filter(function (p) { return p.id === id; })[0]; }

  function lineas() {
    var out = [];
    recorrido().forEach(function (p) {
      if (!p.resumen || !p.completo()) return;
      p.resumen().forEach(function (l) {
        if (l.valor) out.push({ etiqueta: l.etiqueta, valor: l.valor, paso: l.paso || p.id, soloResumen: l.soloResumen });
      });
    });
    return out;
  }

  /* ---------- Mensaje de WhatsApp, redactado como texto natural ---------- */
  function unirCon(lista, conector) {
    lista = lista.filter(Boolean);
    if (lista.length <= 1) return lista.join('');
    return lista.slice(0, -1).join(', ') + ' ' + conector + ' ' + lista[lista.length - 1];
  }
  function unirO(lista) { return unirCon(lista, 'o'); }
  function unirY(lista) { return unirCon(lista, 'y'); }
  function minus(t) { return t ? t.charAt(0).toLowerCase() + t.slice(1) : ''; }
  function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
  function oracion(t) { t = mayus(String(t || '').trim()); return t ? t.replace(/[.\s]*$/, '') + '.' : ''; }

  // "un departamento", "una casa"... y si es femenino (para "amoblada")
  function fraseTipo(tipo, otro) {
    if (tipo === OTRO) return { texto: otro.trim() ? 'una propiedad tipo ' + minus(otro.trim()) : 'una propiedad', fem: true };
    var f = (C.tiposEnFrase || {})[tipo];
    if (!f) f = 'una propiedad (' + minus(tipo) + ')';
    return { texto: f, fem: /^una /.test(f) };
  }
  // ["Monoambiente","1 dormitorio"] → "monoambiente o de 1 dormitorio"
  function fraseTipologias(lista) {
    lista = ordenar(lista, C.tipologias || []);
    var partes = [];
    if (lista.some(function (t) { return /monoambiente/i.test(t); })) partes.push('monoambiente');
    var dorms = lista.filter(function (t) { return /\d/.test(t); });
    if (dorms.length === 1) partes.push('de ' + dorms[0]);
    else if (dorms.length > 1) {
      var nums = dorms.map(function (t) { return t.match(/\d+/)[0]; });
      partes.push(dorms.some(function (t) { return /más/.test(t); }) ? 'de ' + nums[0] + ' dormitorios o más' : 'de ' + unirO(nums) + ' dormitorios');
    }
    if (lista.some(function (t) { return /penthouse/i.test(t); })) partes.push('tipo penthouse');
    return unirO(partes);
  }
  function fraseDorm(v, minimo) {
    if (!v) return '';
    if (/más/.test(v)) return 'de ' + v.replace(/(\d+)\s*o más/, '$1 dormitorios o más');
    return 'de ' + v + (v === '1' ? ' dormitorio' : ' dormitorios') + (minimo ? ' o más' : '');
  }
  function fraseAmoblado(v, fem) {
    if (!v || /indistint/i.test(v)) return '';
    var t = minus(v);
    return fem ? t.replace(/amoblado$/, 'amoblada') : t;
  }
  function sinIndistinto(v) { return v && !/^indistint/i.test(v) ? v : ''; }

  function fraseZonaB() {
    if (!regionBUrbana()) {
      if (R.regionB === INDISTINTA) return 'en cualquier región del país';
      if (R.regionB === INTERIOR) return 'en el interior del país';
      return 'en la ' + R.regionB;
    }
    var v = zonasBValidas();
    var nombres = ordenar(v.filter(function (z) { return z !== ABIERTO && z !== OTRA; }), zonasDeRegion(AMBAS));
    if (v.indexOf(OTRA) !== -1 && R.zonaBOtra.trim()) nombres.push(R.zonaBOtra.trim());
    var abierto = v.indexOf(ABIERTO) !== -1;
    var base;
    if (nombres.length) base = 'en ' + unirO(nombres);
    else if (R.regionB === AMBAS) base = 'en ' + unirO(REGIONES);
    else base = (v.indexOf(OTRA) !== -1 ? 'en otra zona de ' : 'en ') + R.regionB;
    if (abierto) base += nombres.length ? ' (abierto a otras sugerencias)' : ' (abierto a sugerencias)';
    return base;
  }
  function fraseZonaV() {
    if (R.tipoV === RURAL) return R.ubicacionRural.trim() ? 'en ' + R.ubicacionRural.trim() + ', ' + R.regionV : 'en la ' + R.regionV;
    if (R.zonaV === OTRA) return R.zonaVOtra.trim() ? 'en ' + R.zonaVOtra.trim() : 'en otra zona de ' + R.regionV;
    return 'en ' + R.zonaV;
  }
  function frasePago(v) {
    var mapa = {
      'Contado': 'pagaría al contado',
      'Crédito aprobado': 'cuento con un crédito aprobado',
      'Crédito a tramitar': 'pagaría con un crédito que todavía tengo que tramitar',
      'Financiación de la desarrolladora': 'pagaría con financiación de la desarrolladora',
      'Aún no lo definí': 'todavía no definí la forma de pago'
    };
    return v ? (mapa[v] || 'la forma de pago sería: ' + minus(v)) : '';
  }
  function frasePlazo() {
    var v = R.plazo;
    if (!v) return '';
    if (/evalu/i.test(v)) {
      if (R.operacion === 'vender') return 'todavía estoy evaluando cuándo vender';
      if (esAlquilerOfrece()) return 'todavía estoy evaluando cuándo alquilarla';
      return 'por ahora estoy evaluando opciones';
    }
    var cuando = minus(v);
    if (R.operacion === 'vender') return 'quiero concretar la venta ' + cuando;
    if (esAlquilerOfrece()) return 'la propiedad estaría disponible ' + cuando;
    if (esAlquilerBusca()) return 'necesito la propiedad ' + cuando;
    if (esInvierte()) return 'quiero invertir ' + cuando;
    return 'quiero concretar la compra ' + cuando;
  }
  function fraseFinalidad() {
    if (R.operacion !== 'comprar' || !paso('finalidad').completo()) return '';
    return 'es para ' + minus(R.finalidad);
  }

  function oracionesBusca() {
    var t = fraseTipo(R.tipoB, R.tipoBOtro);
    var objeto = t.texto, extras = [];
    if (R.tipoB === DEPTO && paso('tipologiasB').completo()) objeto += ' ' + fraseTipologias(R.tipologiasB);
    if (paso('dormB').aplica()) objeto += ' ' + fraseDorm(R.dormB, true);
    if (paso('superficieB').aplica() && sinIndistinto(R.superficieB)) objeto += ' de ' + minus(R.superficieB);
    if (paso('aptitudB').aplica() && sinIndistinto(R.aptitudB)) extras.push('de aptitud ' + minus(R.aptitudB));
    if (paso('etapaB').aplica() && sinIndistinto(R.etapaB)) extras.push(minus(R.etapaB).replace(', ', ' y '));
    if (paso('amobladoB').aplica()) extras.push(fraseAmoblado(R.amobladoB, t.fem));
    extras = extras.filter(Boolean);
    var verbo = R.operacion === 'comprar' ? 'comprar' : 'alquilar';
    var zona = fraseZonaB();
    var o1 = 'Quiero ' + verbo + ' ' + objeto + (extras.length ? ', ' + extras.join(', ') + ',' : '') + ' ' + zona;
    var v = valorPresupuesto();
    var monto = (v.tope ? 'de ' + v.texto + ' o más' : 'de hasta ' + v.texto) + (esMensual() ? ' por mes' : '');
    var o2 = 'Mi presupuesto es ' + monto + (paso('pago').aplica() && R.pago ? ' y ' + frasePago(R.pago) : '');
    var o3 = unirY([fraseFinalidad(), frasePlazo()]);
    return [o1, o2, o3];
  }

  function oracionesInvierte() {
    var abierto = R.inversiones.some(function (i) { return /abierto/i.test(i); });
    var items = ordenar(R.inversiones, C.inversiones).filter(function (i) { return !/abierto/i.test(i); }).map(minus);
    var o1 = 'Me interesa invertir' + (items.length ? ' en ' + unirY(items) : '') + ' ' + fraseZonaB() +
      (abierto ? (items.length ? ', y estoy abierto a otras propuestas' : '; estoy abierto a propuestas') : '');
    var v = valorPresupuesto();
    var o2 = 'Tengo previsto un capital ' + (v.tope ? 'de ' + v.texto + ' o más' : 'de aproximadamente ' + v.texto) +
      (R.pago ? ' y ' + frasePago(R.pago) : '');
    return [o1, o2, frasePlazo()];
  }

  function oracionesOfrece() {
    var t = fraseTipo(R.tipoV, R.tipoVOtro);
    var detalle = '';
    var sup = soloDigitos(R.superficie) ? 'aprox. ' + miles(R.superficie) + ' ' + superficieUnidad() : '';
    if (R.tipoV === DEPTO && R.tipologiaV) detalle = fraseTipologias([R.tipologiaV]);
    else if (en(C.tiposConDormitorios, R.tipoV) && R.dormV) detalle = fraseDorm(R.dormV, false);
    if (sup) detalle = detalle ? detalle + (/^de /.test(detalle) ? ' y ' : ' de ') + sup : 'de ' + sup;
    var extras = [];
    if (R.tipoV === RURAL && R.aptitudV) extras.push('de aptitud ' + minus(R.aptitudV));
    if (esAlquilerOfrece() && en(C.tiposAmoblables, R.tipoV)) extras.push(fraseAmoblado(R.amobladoV, t.fem));
    extras = extras.filter(Boolean);
    var verbo = R.operacion === 'vender' ? 'vender' : 'poner en alquiler';
    var o1 = 'Quiero ' + verbo + ' ' + t.texto + (detalle ? ' ' + detalle : '') +
      (extras.length ? ', ' + extras.join(', ') + ',' : '') + ' ' + fraseZonaV();
    var o2;
    var monto = R.precio.moneda || monedaPorDefecto();
    if (R.precio.tasacion) o2 = R.operacion === 'vender' ? 'Necesito una tasación' : 'Necesito una tasación para definir el alquiler';
    else if (R.operacion === 'vender') o2 = 'El precio pretendido es de ' + montoTexto(monto, R.precio.monto);
    else o2 = 'Pretendo un alquiler de ' + montoTexto(monto, R.precio.monto) + ' por mes';
    var o3 = '';
    if (R.operacion === 'vender' && R.titulo) {
      o3 = ({
        'Sí': 'La propiedad está titulada a mi nombre',
        'No': 'La propiedad no está titulada a mi nombre',
        'En trámite': 'El título está en trámite',
        'No lo sé': 'Tengo que confirmar la situación del título'
      })[R.titulo] || 'Título a mi nombre: ' + minus(R.titulo);
    }
    return [o1, o2, o3, frasePlazo()];
  }

  function mensaje() {
    var nombre = R.nombre.trim().replace(/\s+/g, ' ');
    if (IDIOMA !== 'es') return mensajeTraducido(nombre);
    var lineasMsg = ['¡Hola, ' + MARCA + '!' + (nombre ? ' Soy ' + nombre + '.' : '')];
    var cuerpo = esOfrece() ? oracionesOfrece() : esInvierte() ? oracionesInvierte() : esBusca() ? oracionesBusca() : [];
    cuerpo.forEach(function (o) { if (o) lineasMsg.push(oracion(o)); });
    var comentario = R.comentario.trim();
    if (comentario) lineasMsg.push('', comentario);
    return lineasMsg.join('\n');
  }

  // En inglés y portugués: saludo, lo que quiere hacer y los datos en lista.
  function mensajeTraducido(nombre) {
    var l = [T('¡Hola, {marca}!', { marca: MARCA }) + (nombre ? ' ' + T('Soy {nombre}.', { nombre: nombre }) : '')];
    if (operacionDefinida()) l.push(oracion(T('Quiero') + ' ' + minus(opTexto())));
    var datos = lineas().filter(function (x) { return !x.soloResumen && x.paso !== 'contacto' && x.paso !== 'operacion' && x.paso !== 'modoAlquiler'; });
    if (datos.length) {
      l.push('', T('Estos son los datos de mi consulta:'));
      datos.forEach(function (x) { l.push('• ' + x.etiqueta + ': ' + x.valor); });
    }
    var comentario = R.comentario.trim();
    if (comentario) l.push('', comentario);
    return l.join('\n');
  }

  /* ------------------------------------------------------------------
     Navegación
     ------------------------------------------------------------------ */
  var actual = 'operacion';
  var editando = false;
  var bloqueado = false;
  var visitados = {};

  function avanzar() {
    var r = recorrido();
    var i = r.indexOf(paso(actual));
    var siguiente;
    if (editando) {
      for (var j = i + 1; j < r.length; j++) {
        if (!r[j].completo() || !visitados[r[j].id]) { siguiente = r[j]; break; }
      }
    } else {
      siguiente = r[i + 1];
    }
    ir((siguiente || paso('resumen')).id);
  }

  // Si se entró desde una tarjeta de Servicios (filtro.html?op=comprar), la
  // primera pregunta que se ve no es la de operación: su "Atrás" vuelve a la
  // página principal, a la sección Servicios.
  var entradaDirecta = false;
  function esEntradaDirecta(i) { return entradaDirecta && i === 1; }

  function volverAServicios() {
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer) : ''; } catch (e) { ref = ''; }
    var vieneDelInicio = ref && ref.origin === location.origin &&
      /\/(index\.html)?$/.test(ref.pathname) && ref.pathname.replace(/index\.html$/, '') === location.pathname.replace(/[^/]*$/, '');
    // Si llegó desde el inicio, el "atrás" del navegador lo devuelve justo donde estaba.
    if (vieneDelInicio && posicion === 0 && history.length > 1) history.back();
    else location.href = './#servicios';
  }

  function atras() {
    var r = recorrido();
    var i = r.indexOf(paso(actual));
    if (esEntradaDirecta(i)) { volverAServicios(); return; }
    if (i <= 0) return;
    var anterior = r[i - 1].id;
    // Si el paso anterior es también la entrada anterior del historial, usamos
    // el "atrás" del navegador para que ambos queden sincronizados.
    if (puedeHistorial && posicion > 0 && pila[posicion - 1] === anterior) history.back();
    else ir(anterior);
  }

  function avanzarLuego() {
    bloqueado = true;
    setTimeout(function () { bloqueado = false; avanzar(); }, 200);
  }

  /* Historial: cada pregunta es una entrada, así el "atrás" del navegador
     (o el de Instagram/TikTok/Facebook) vuelve a la pregunta anterior
     en lugar de salir del filtro. */
  var puedeHistorial = !!(window.history && history.pushState);
  var pila = ['operacion'];
  var posicion = 0;

  function ir(id, desdeHistorial) {
    actual = id;
    if (id === 'resumen') editando = false;
    if (!desdeHistorial && puedeHistorial) {
      posicion += 1;
      pila.length = posicion;
      pila[posicion] = id;
      history.pushState({ pacher: posicion }, '');
    }
    render();
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }

  function alVolverEnHistorial(e) {
    var n = e.state && typeof e.state.pacher === 'number' ? e.state.pacher : 0;
    posicion = n;
    var id = pila[n] || pila[0] || 'operacion';
    // Si ese paso ya no corresponde (cambió la operación), buscamos el más cercano válido.
    var r = recorrido();
    if (r.indexOf(paso(id)) === -1) id = r[Math.min(n, r.length - 1)].id;
    bloqueado = false;
    ir(id, true);
  }

  /* ------------------------------------------------------------------
     Render
     ------------------------------------------------------------------ */
  var pasoMostrado = null;
  function render(sinFoco) {
    var p = paso(actual);
    visitados[p.id] = true;
    if (p.id === 'operacion') entradaDirecta = false;
    var r = recorrido();
    var i = r.indexOf(p);
    var cont = $('#paso');

    // Transición: al avanzar, la pregunta actual sale hacia la izquierda y
    // la nueva entra desde la derecha; al volver, al revés.
    var previo = pasoMostrado;
    pasoMostrado = p.id;
    var cambia = !!previo && previo !== p.id && !movimientoReducido();
    var sentido = 'adelante';
    if (cambia) {
      var iPrevio = r.indexOf(paso(previo));
      if (iPrevio > i && p.id !== 'resumen') sentido = 'atras';
      if (cont.children.length) {
        var fantasma = cont.cloneNode(true);
        fantasma.removeAttribute('id');
        fantasma.removeAttribute('aria-live');
        fantasma.setAttribute('aria-hidden', 'true');
        fantasma.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
        fantasma.className = 'filtro__paso-contenido sale sale--' + sentido;
        fantasma.style.top = cont.offsetTop + 'px';
        fantasma.style.left = cont.offsetLeft + 'px';
        fantasma.style.width = cont.offsetWidth + 'px';
        cont.parentNode.insertBefore(fantasma, cont);
        setTimeout(function () { fantasma.remove(); }, 220);
      }
    }
    cont.innerHTML = '';
    cont.className = 'filtro__paso-contenido' + (cambia ? ' entra--' + sentido : previo ? '' : ' entra');
    void cont.offsetWidth; // reinicia la animación

    // Barra superior y progreso
    $('#btnAtras').hidden = i <= 0 && !esEntradaDirecta(i);
    var pct, etiqueta;
    if (!operacionDefinida()) { pct = 4; etiqueta = T('Menos de un minuto'); }
    else if (p.id === 'resumen') { pct = 100; etiqueta = T('Último paso'); }
    else { pct = Math.max(4, Math.round(i / (r.length - 1) * 100)); etiqueta = T('Paso {n} de {total}', { n: i + 1, total: r.length - 1 }); }
    $('#progresoRelleno').style.width = pct + '%';
    $('#progreso').setAttribute('aria-valuenow', pct);
    $('#pasoTexto').textContent = etiqueta;

    var titulo = h('h2', { class: 'pregunta', tabindex: '-1' }, p.pregunta());
    cont.append(titulo);
    var ayuda = typeof p.ayuda === 'function' ? p.ayuda() : p.ayuda;
    if (ayuda) cont.append(h('p', { class: 'ayuda' }, ayuda));

    ({
      unico: renderUnico, multiple: renderMultiple, zonas: renderZonas,
      monto: renderMonto, rango: renderRango, detalles: renderDetalles, texto: renderTexto, contacto: renderContacto, resumen: renderResumen
    })[p.tipo](p, cont);

    if (!sinFoco) {
      try { titulo.focus({ preventScroll: true }); } catch (e) { titulo.focus(); }
    }
  }

  function botonOpcion(texto, presionado, unica, especial, alTocar) {
    return h('button', {
      type: 'button',
      class: 'opcion' + (unica ? ' opcion--unica' : '') + (especial ? ' opcion--especial' : ''),
      'aria-pressed': String(!!presionado),
      onclick: alTocar
    }, h('span', { class: 'opcion__marca', 'aria-hidden': 'true' }), texto);
  }

  function botonContinuar(texto, alTocar) {
    return h('button', { type: 'button', class: 'btn btn--oscuro btn--grande', onclick: alTocar }, texto || T('Continuar'));
  }

  function campoTexto(etiqueta, valor, alEscribir, extra) {
    extra = extra || {};
    var input = h('input', Object.assign({
      class: 'entrada', type: 'text', value: valor, autocomplete: 'off',
      oninput: function () { alEscribir(input.value); }
    }, extra));
    return { el: h('label', { class: 'campo' }, h('span', { class: 'campo__etiqueta' }, etiqueta), input), input: input };
  }

  // Opción única (avanza sola). "Otro/Otra" muestra un campo y botón Continuar.
  function renderUnico(p, cont) {
    var lista = h('div', { class: 'opciones' + (p.columnas === 2 ? ' opciones--dos' : '') });
    var valor = p.get();
    var bloqueOtro = null;

    (p.opciones() || []).forEach(function (op) {
      var id = op.id || op, texto = op.texto || op;
      var esOtro = p.otro && id === p.otro;
      var b = botonOpcion(T(texto), valor === id, true, esOtro, function () {
        if (bloqueado) return;
        p.set(id);
        lista.querySelectorAll('.opcion').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (esOtro) {
          bloqueOtro.hidden = false;
          bloqueOtro.querySelector('input').focus();
        } else {
          if (bloqueOtro) bloqueOtro.hidden = true;
          avanzarLuego();
        }
      });
      lista.append(b);
    });
    cont.append(lista);

    if (p.otro) {
      var campo = campoTexto(T('¿Cuál?'), R[p.otroClave], function (v) { R[p.otroClave] = v; },
        { maxlength: '60', enterkeyhint: 'next', onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); avanzar(); } } });
      bloqueOtro = h('div', { hidden: valor !== p.otro }, campo.el, h('div', { class: 'acciones' }, botonContinuar(T('Continuar'), avanzar)));
      cont.append(bloqueOtro);
    }
  }

  // Opción múltiple con botón Continuar.
  function renderMultiple(p, cont) {
    var arr = p.lista();
    var lista = h('div', { class: 'opciones' });
    var bloqueOtro;
    var error = h('p', { class: 'error', role: 'alert' });

    (p.opciones() || []).forEach(function (texto) {
      var esOtro = p.otro && texto === p.otro;
      var b = botonOpcion(T(texto), arr.indexOf(texto) !== -1, false, false, function () {
        var k = arr.indexOf(texto);
        if (k === -1) arr.push(texto); else arr.splice(k, 1);
        b.setAttribute('aria-pressed', String(k === -1));
        if (esOtro) bloqueOtro.hidden = k !== -1;
        error.textContent = '';
      });
      lista.append(b);
    });
    cont.append(lista);

    if (p.otro) {
      var campo = campoTexto(T('¿Cuál? (opcional)'), R[p.otroClave], function (v) { R[p.otroClave] = v; }, { maxlength: '60' });
      bloqueOtro = h('div', { hidden: arr.indexOf(p.otro) === -1 }, campo.el);
      cont.append(bloqueOtro);
    }

    cont.append(h('div', { class: 'acciones' }, error, botonContinuar(T('Continuar'), function () {
      if (!p.completo()) { error.textContent = T('Seleccioná al menos una opción.'); return; }
      avanzar();
    })));
  }

  // Barrios o ciudades (múltiple, agrupados por región).
  function renderZonas(p, cont) {
    // Quita las zonas que ya no corresponden a la región elegida
    R.zonasB = zonasBValidas();
    var regiones = R.regionB === AMBAS ? REGIONES : [R.regionB];
    var error = h('p', { class: 'error', role: 'alert' });
    var bloqueOtra;

    function toggle(z, b) {
      var k = R.zonasB.indexOf(z);
      if (k === -1) R.zonasB.push(z); else R.zonasB.splice(k, 1);
      b.setAttribute('aria-pressed', String(k === -1));
      if (z === OTRA) {
        bloqueOtra.hidden = k !== -1;
        if (k === -1) bloqueOtra.querySelector('input').focus();
      }
      error.textContent = '';
    }

    regiones.forEach(function (reg) {
      if (regiones.length > 1) cont.append(h('p', { class: 'grupo-titulo' }, T(reg)));
      var lista = h('div', { class: 'opciones opciones--dos' });
      zonasDeRegion(reg).forEach(function (z) {
        var b = botonOpcion(z, R.zonasB.indexOf(z) !== -1, false, false, function () { toggle(z, b); });
        lista.append(b);
      });
      cont.append(lista);
    });

    var extras = h('div', { class: 'opciones', style: 'margin-top:10px' });
    [OTRA, ABIERTO].forEach(function (z) {
      var b = botonOpcion(T(z === OTRA ? 'Otra zona' : z), R.zonasB.indexOf(z) !== -1, false, true, function () { toggle(z, b); });
      extras.append(b);
    });
    cont.append(extras);

    var campo = campoTexto(T('¿Cuál?'), R.zonaBOtra, function (v) { R.zonaBOtra = v; }, { maxlength: '60' });
    bloqueOtra = h('div', { hidden: R.zonasB.indexOf(OTRA) === -1 }, campo.el);
    cont.append(bloqueOtra);

    cont.append(h('div', { class: 'acciones' }, error, botonContinuar(T('Continuar'), function () {
      if (!p.completo()) { error.textContent = T('Seleccioná al menos una opción.'); return; }
      avanzar();
    })));
  }

  // Formatea con separador de miles mientras se escribe, sin mover el cursor.
  function formatearEnVivo(input) {
    var pos = input.selectionStart || input.value.length;
    var antes = soloDigitos(input.value.slice(0, pos)).length;
    var f = miles(soloDigitos(input.value).slice(0, 15));
    input.value = f;
    if (document.activeElement === input) {
      var i = 0, c = 0;
      while (i < f.length && c < antes) { if (/\d/.test(f[i])) c++; i++; }
      try { input.setSelectionRange(i, i); } catch (e) { /* nada */ }
    }
    return soloDigitos(f);
  }

  function etiquetaMonto(moneda) { return T(moneda === 'USD' ? 'Monto en dólares' : 'Monto en guaraníes'); }
  function ejemploMonto(moneda) { return T('Ej.: {n}', { n: miles(moneda === 'USD' ? '60000' : (esMensual() ? '3500000' : '450000000')) }); }
  var MONEDAS = [['Gs.', 'Guaraníes (Gs.)'], ['USD', 'Dólares (USD)']];

  // Monto con moneda (presupuesto o precio pretendido).
  function renderMonto(p, cont) {
    var d = p.dato();
    var moneda = d.moneda || monedaPorDefecto();
    var error = h('p', { class: 'error', role: 'alert' });
    var lectura = h('p', { class: 'monto__lectura', 'aria-live': 'polite' });
    var prefijo = h('span', { class: 'monto__prefijo', 'aria-hidden': 'true' }, moneda);
    var input = h('input', {
      class: 'entrada', type: 'text', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'next',
      'aria-label': etiquetaMonto(moneda),
      placeholder: ejemploMonto(moneda),
      value: miles(d.monto),
      oninput: function () {
        d.monto = formatearEnVivo(input);
        if (!d.moneda) d.moneda = moneda;
        actualizarLectura();
        error.textContent = '';
        input.removeAttribute('aria-invalid');
      },
      onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); seguir(); } }
    });

    function actualizarLectura() {
      if (d.tasacion) { lectura.textContent = ''; return; }
      var n = soloDigitos(d.monto);
      lectura.textContent = n ? p.prefijoLectura() + porMes(montoTexto(moneda, n)) + ' · ' + montoEnPalabras(moneda, n) : '';
    }

    var botones = {};
    var selector = h('div', { class: 'moneda', role: 'group', 'aria-label': T('Moneda') });
    MONEDAS.forEach(function (m) {
      botones[m[0]] = h('button', {
        type: 'button', 'aria-pressed': String(moneda === m[0]),
        onclick: function () {
          moneda = d.moneda = m[0];
          Object.keys(botones).forEach(function (k) { botones[k].setAttribute('aria-pressed', String(k === moneda)); });
          prefijo.textContent = moneda;
          input.setAttribute('aria-label', etiquetaMonto(moneda));
          input.placeholder = ejemploMonto(moneda);
          actualizarLectura();
        }
      }, T(m[1]));
      selector.append(botones[m[0]]);
    });

    var bloqueMonto = h('div', {}, selector, h('div', { class: 'monto' }, prefijo, input), lectura);
    cont.append(bloqueMonto);

    if (p.tasacion) {
      var check = h('input', {
        type: 'checkbox',
        onchange: function () {
          d.tasacion = check.checked;
          bloqueMonto.style.opacity = d.tasacion ? '.4' : '';
          input.disabled = d.tasacion;
          selector.querySelectorAll('button').forEach(function (b) { b.disabled = d.tasacion; });
          error.textContent = '';
          actualizarLectura();
        }
      });
      check.checked = !!d.tasacion;
      cont.append(h('label', { class: 'interruptor' }, check, T('Necesito una tasación')));
      if (d.tasacion) check.dispatchEvent(new Event('change'));
    }

    function seguir() {
      if (!p.completo()) {
        error.textContent = T(p.tasacion ? 'Ingresá un monto o marcá “Necesito una tasación”.' : 'Ingresá un monto.');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      if (!d.moneda) d.moneda = moneda;
      avanzar();
    }
    actualizarLectura();
    cont.append(h('div', { class: 'acciones' }, error, botonContinuar(T('Continuar'), seguir)));
  }

  // Presupuesto con barra deslizable (de izquierda a derecha).
  function renderRango(p, cont) {
    var d = R.presupuesto;
    if (d.clave !== claveEscala() || d.indice == null) {
      d.clave = claveEscala();
      d.moneda = d.moneda || monedaPorDefecto();
      d.indice = 0;
    }
    var prefijo = h('span', { class: 'rango__prefijo' });
    var valor = h('strong', { class: 'rango__valor' });
    var sufijo = h('span', { class: 'rango__sufijo' });
    var palabras = h('p', { class: 'rango__palabras', 'aria-hidden': 'true' });
    var minimo = h('span'), maximo = h('span');
    var barra = h('input', {
      type: 'range', class: 'rango__barra', min: '0', step: '1', 'aria-label': p.pregunta(),
      oninput: function () { d.indice = Number(barra.value); pintar(); }
    });

    function pintar() {
      var vals = escala(d.moneda);
      var v = valorPresupuesto();
      barra.max = String(vals.length - 1);
      barra.value = String(v.indice);
      barra.style.setProperty('--pct', (v.indice / Math.max(vals.length - 1, 1) * 100) + '%');
      prefijo.textContent = v.tope ? '' : T(esInvierte() ? 'Aprox.' : 'Hasta');
      valor.textContent = v.texto;
      sufijo.textContent = (v.tope ? ' ' + T('o más') : '') + (esMensual() ? ' ' + T('por mes') : '');
      palabras.textContent = montoEnPalabras(d.moneda, String(v.valor));
      barra.setAttribute('aria-valuetext', (prefijo.textContent ? prefijo.textContent + ' ' : '') + v.texto + sufijo.textContent);
      minimo.textContent = montoTexto(d.moneda, String(vals[0]));
      maximo.textContent = T('{monto} o más', { monto: montoTexto(d.moneda, String(vals[vals.length - 1])) });
      menos.disabled = v.indice <= 0;
      mas.disabled = v.indice >= vals.length - 1;
    }
    function mover(n) {
      var vals = escala(d.moneda);
      d.indice = Math.min(Math.max(valorPresupuesto().indice + n, 0), vals.length - 1);
      pintar();
    }

    var botones = {};
    var selector = h('div', { class: 'moneda', role: 'group', 'aria-label': T('Moneda') });
    MONEDAS.forEach(function (m) {
      botones[m[0]] = h('button', {
        type: 'button', 'aria-pressed': String(d.moneda === m[0]),
        onclick: function () {
          if (d.moneda === m[0]) return;
          // Mantiene la posición relativa de la barra al cambiar de moneda
          var antes = escala(d.moneda), despues = escala(m[0]);
          var rel = valorPresupuesto().indice / Math.max(antes.length - 1, 1);
          d.moneda = m[0];
          d.indice = Math.round(rel * (despues.length - 1));
          Object.keys(botones).forEach(function (k) { botones[k].setAttribute('aria-pressed', String(k === d.moneda)); });
          pintar();
        }
      }, T(m[1]));
      selector.append(botones[m[0]]);
    });

    var menos = h('button', { type: 'button', class: 'rango__paso', 'aria-label': T('Bajar el monto'), onclick: function () { mover(-1); } }, '−');
    var mas = h('button', { type: 'button', class: 'rango__paso', 'aria-label': T('Subir el monto'), onclick: function () { mover(1); } }, '+');

    cont.append(
      selector,
      h('div', { class: 'rango__pantalla', 'aria-live': 'polite' }, prefijo, valor, sufijo),
      palabras,
      h('div', { class: 'rango__fila' }, menos, barra, mas),
      h('div', { class: 'rango__extremos', 'aria-hidden': 'true' }, minimo, maximo),
      h('div', { class: 'acciones' }, botonContinuar(T('Continuar'), avanzar))
    );
    pintar();
  }

  // Grupo de opciones de selección única que se puede desmarcar (dentro de una pantalla).
  function grupoUnico(etiqueta, opciones, clave, columnas) {
    var lista = h('div', { class: 'opciones' + (columnas === 2 ? ' opciones--dos' : '') });
    opciones.forEach(function (o) {
      var b = botonOpcion(T(o), R[clave] === o, true, false, function () {
        R[clave] = R[clave] === o ? null : o; // tocar de nuevo para desmarcar
        lista.querySelectorAll('.opcion').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b && R[clave] === o)); });
      });
      lista.append(b);
    });
    return [h('p', { class: 'campo__etiqueta grupo-etiqueta' }, T(etiqueta), ' ', h('span', { class: 'campo__opcional' }, T('(opcional)'))), lista];
  }

  // Características (opcionales) para quien vende o pone en alquiler su propiedad.
  function renderDetalles(p, cont) {
    var t = R.tipoV;
    if (t === DEPTO) cont.append.apply(cont, grupoUnico('Tipología', C.tipologias, 'tipologiaV'));
    if (en(C.tiposConDormitorios, t)) cont.append.apply(cont, grupoUnico('Dormitorios', C.dormitorios, 'dormV', 2));

    var unidad = superficieUnidad();
    var etiquetaSup = T(t === RURAL ? 'Superficie aproximada (hectáreas)' :
      t === 'Terreno' ? 'Superficie del terreno (m²)' :
      en(C.tiposConDormitorios, t) || t === DEPTO ? 'Superficie construida aproximada (m²)' : 'Superficie aproximada (m²)');
    var inputSup = h('input', {
      class: 'entrada', type: 'text', inputmode: 'numeric', autocomplete: 'off',
      placeholder: T('Ej.: {n}', { n: unidad === 'ha' ? miles('1500') : (t === 'Terreno' ? '360' : '85') }),
      value: miles(R.superficie),
      oninput: function () { R.superficie = formatearEnVivo(inputSup); }
    });
    cont.append(h('label', { class: 'campo' },
      h('span', { class: 'campo__etiqueta' }, etiquetaSup, ' ', h('span', { class: 'campo__opcional' }, T('(opcional)'))),
      inputSup));

    if (t === RURAL) cont.append.apply(cont, grupoUnico('Aptitud productiva', C.aptitudes, 'aptitudV'));
    if (esAlquilerOfrece() && en(C.tiposAmoblables, t)) {
      cont.append.apply(cont, grupoUnico('Amoblamiento', C.amoblamiento.filter(function (a) { return a !== 'Indistinto'; }), 'amobladoV'));
    }
    cont.append(h('div', { class: 'acciones' }, botonContinuar(T('Continuar'), avanzar)));
  }

  // Un campo de texto (opcional).
  function renderTexto(p, cont) {
    var input = h('input', {
      class: 'entrada', type: 'text', autocomplete: 'off', maxlength: '80', enterkeyhint: 'next',
      placeholder: p.placeholder || '', value: R[p.clave],
      oninput: function () { R[p.clave] = input.value; },
      onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); avanzar(); } }
    });
    cont.append(h('label', { class: 'campo', style: 'margin-top:4px' },
      h('span', { class: 'campo__etiqueta' }, p.etiqueta, ' ', h('span', { class: 'campo__opcional' }, T('(opcional)'))), input),
      h('div', { class: 'acciones' }, botonContinuar(T('Continuar'), avanzar)));
  }

  // Nombre (obligatorio) y comentario (opcional).
  function renderContacto(p, cont) {
    var error = h('p', { class: 'error', role: 'alert' });
    var nombre = h('input', {
      class: 'entrada', type: 'text', autocomplete: 'given-name', autocapitalize: 'words', maxlength: '50',
      enterkeyhint: 'next', placeholder: T('Nombre y apellido'), value: R.nombre, 'aria-describedby': 'errNombre',
      oninput: function () { R.nombre = nombre.value; error.textContent = ''; nombre.removeAttribute('aria-invalid'); },
      onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); comentario.focus(); } }
    });
    error.id = 'errNombre';
    var comentario = h('textarea', {
      class: 'entrada', rows: '3', maxlength: '500',
      placeholder: T('Cualquier detalle que quieras agregar'),
      oninput: function () { R.comentario = comentario.value; }
    });
    comentario.value = R.comentario;

    cont.append(
      h('label', { class: 'campo', style: 'margin-top:4px' }, h('span', { class: 'campo__etiqueta' }, T('Nombre')), nombre),
      error,
      h('label', { class: 'campo' }, h('span', { class: 'campo__etiqueta' }, T('Comentarios adicionales') + ' ', h('span', { class: 'campo__opcional' }, T('(opcional)'))), comentario),
      h('div', { class: 'acciones' }, botonContinuar(T('Ver resumen'), function () {
        if (!p.completo()) {
          error.textContent = T('Ingresá tu nombre para continuar.');
          nombre.setAttribute('aria-invalid', 'true');
          nombre.focus();
          return;
        }
        avanzar();
      }))
    );
  }

  // Resumen editable y envío por WhatsApp (un solo botón).
  function renderResumen(p, cont) {
    var texto = mensaje();
    var wa = h('a', { class: 'btn btn--oro btn--grande', id: 'btnEnviar' }, iconoWa(), T('Enviar por WhatsApp'));
    aplicarWa(wa, texto);

    cont.append(
      h('p', { class: 'ayuda' }, T('Así va a llegar tu mensaje:')),
      h('div', { class: 'vista-mensaje', id: 'vistaMensaje' }, texto),
      h('p', { class: 'nota-wa' }, h('span', {}, T('Se abre WhatsApp con tu mensaje listo.') + ' ', h('strong', {}, T('Solo tocá Enviar.')))),
      h('div', { class: 'acciones', style: 'padding-top:6px' }, wa),
      soloDigitos(C.whatsapp)
        ? h('p', { class: 'respaldo' }, T('Si WhatsApp no se abre, escribime al') + ' ', h('a', { href: urlWhatsApp('') }, numeroVisible(C.whatsapp)), '.')
        : h('p', { class: 'respaldo' }, T('Falta configurar el número de WhatsApp.'))
    );

    var ul = h('ul', { class: 'resumen' });
    lineas().forEach(function (l) {
      ul.append(h('li', {},
        h('span', { class: 'resumen__dato' },
          h('span', { class: 'resumen__etiqueta' }, l.etiqueta),
          h('span', { class: 'resumen__valor' }, l.valor)),
        h('button', {
          type: 'button', class: 'resumen__cambiar', 'aria-label': T('Editar {dato}', { dato: l.etiqueta.toLowerCase() }),
          onclick: function () { editando = true; ir(l.paso); }
        }, T('Editar'))));
    });
    cont.append(h('p', { class: 'resumen-titulo' }, T('¿Querés corregir algo?')), ul);
  }

  var SVG_WA = '<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16.04 3C9.4 3 4 8.36 4 14.97c0 2.11.56 4.17 1.62 5.99L4 29l8.25-1.6a12.1 12.1 0 0 0 3.79.6C22.68 28 28 22.63 28 16.03 28 9.42 22.68 3 16.04 3Zm0 22.6c-1.2 0-2.38-.2-3.5-.6l-.25-.09-4.9.95.98-4.73-.16-.26a9.8 9.8 0 0 1-1.52-5.25c0-5.42 4.42-9.84 9.36-9.84 5.4 0 9.6 4.53 9.6 9.84 0 5.4-4.3 9.98-9.6 9.98Zm5.27-7.36c-.29-.14-1.7-.84-1.96-.94-.26-.1-.45-.14-.64.15-.19.28-.74.93-.9 1.12-.17.19-.33.21-.62.07-.29-.14-1.21-.45-2.3-1.42-.85-.76-1.43-1.7-1.6-1.98-.16-.29-.02-.44.13-.58.13-.13.29-.33.43-.5.14-.17.19-.29.29-.48.1-.19.05-.36-.02-.5-.07-.15-.64-1.55-.88-2.12-.23-.56-.47-.48-.64-.49h-.55c-.19 0-.5.07-.76.36-.26.28-1 .98-1 2.38 0 1.4 1.02 2.76 1.17 2.95.14.19 2.01 3.07 4.87 4.3.68.3 1.21.47 1.63.6.68.22 1.3.19 1.8.12.55-.08 1.7-.7 1.93-1.37.24-.67.24-1.25.17-1.37-.07-.12-.26-.19-.55-.33Z"/></svg>';
  function iconoWa() {
    var t = document.createElement('template');
    t.innerHTML = SVG_WA;
    return t.content.firstChild;
  }

  /* ------------------------------------------------------------------
     Propiedades (propiedades.json): fichas cuadradas en el inicio
     y página de detalle (propiedad.html?id=...)
     ------------------------------------------------------------------ */
  function esDisponible(v) {
    if (v === true) return true;
    var s = String(v == null ? '' : v).trim().toLowerCase();
    return s === 'sí' || s === 'si' || s === 'true' || s === 'disponible';
  }

  function slug(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function idDe(x) { return x.id ? String(x.id) : slug(x.titulo); }

  function leerPropiedades() {
    if (!window.fetch) return Promise.resolve([]);
    return fetch('propiedades.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (datos) {
        return (Array.isArray(datos) ? datos : (datos && datos.propiedades) || [])
          .filter(function (x) { return x && esDisponible(x.disponible); });
      })
      .catch(function () { return []; });
  }

  function textoPrecio(x, sinDesde) {
    if (!soloDigitos(x.precio)) return '';
    var t = montoTexto(normalizarMoneda(x.moneda), x.precio);
    if (/alquil/i.test(x.operacion || '')) t = T('{monto} por mes', { monto: t });
    return x.desde && !sinDesde ? T('Desde {precio}', { precio: t }) : t;
  }

  function etiquetaEtapa(etapa) {
    if (!etapa) return null;
    var pre = /pre.?lanz/i.test(etapa);
    return h('span', { class: 'etapa' + (pre ? ' etapa--pre' : '') }, T(etapa));
  }

  /* ---------- Categorías ----------
     Cada propiedad pertenece a una categoría (config.js → categorias).
     Las cargadas antes de que existieran se ubican por su tipo y etapa. */
  // Tipo, estado y sección de cada propiedad (js/categorias.js)
  var K = window.CATEGORIAS;
  var categoriaDe = K.categoriaDe, grupoDe = K.grupoDe, enObra = K.enObra;
  function tipoDe(x) {
    if (x.tipo) return x.tipo;
    var c = K.categoria(categoriaDe(x));
    return c ? c.tipo : '';
  }
  // Un edificio o algo todavía en obra se presenta como "proyecto".
  function esProyecto(x) { return grupoDe(x) === 'edificio' || enObra(x); }
  function leerSeccionesOcultas() {
    if (!window.fetch) return Promise.resolve([]);
    return fetch('secciones.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (d) { return Array.isArray(d && d.ocultas) ? d.ocultas : []; })
      .catch(function () { return []; });
  }
  // Superficie: si es solo un número, se le agrega la unidad.
  function superficieTexto(v, unidad) {
    var t = String(v == null ? '' : v).trim();
    if (!t) return '';
    return /^[\d.,]+$/.test(t) ? t + ' ' + unidad : t;
  }
  function plural(n) { return T(String(n) === '1' ? '{n} dormitorio' : '{n} dormitorios', { n: n }); }

  function cargarPropiedades() {
    Promise.all([leerPropiedades(), leerSeccionesOcultas()]).then(function (r) {
      var todas = r[0], ocultas = r[1];
      var cont = $('#listaPropiedades');
      var hay = false;
      K.secciones().forEach(function (c) {
        if (ocultas.indexOf(c.id) !== -1) return;
        var suyas = todas.filter(function (x) { var s = K.seccionDe(x); return s && s.id === c.id; });
        if (!suyas.length) return;
        hay = true;
        var bloque = h('section', { class: 'categoria revelar', 'aria-label': T(c.nombre), 'data-categoria': c.id },
          c.nombre ? h('h3', { class: 'categoria__titulo' }, T(c.nombre)) : null,
          carrusel(suyas));
        cont.append(bloque);
        observar(bloque);
      });
      if (!hay) return;
      $('#propiedades').hidden = false;
      mostrarSi('propiedades');
    });
  }

  /* Carrusel: la propiedad del centro se ve nítida y, a los costados,
     asoman las demás desenfocadas. Se cambia deslizando, con los puntos
     o con las flechas (en pantallas grandes). */
  function carrusel(lista) {
    var pista = h('div', { class: 'carrusel__pista' });
    var tarjetas = lista.map(function (x) { var t = tarjetaPropiedad(x); pista.append(t); return t; });
    var raiz = h('div', { class: 'carrusel' + (tarjetas.length === 1 ? ' carrusel--uno' : '') }, pista);
    var actual = -1;
    var puntos = [];

    function marcar(i) {
      if (i === actual) return;
      actual = i;
      tarjetas.forEach(function (t, n) {
        // En computadora se ven todas juntas: ninguna queda escondida.
        var visible = n === i || esComputadora();
        t.classList.toggle('activa', n === i);
        t.setAttribute('aria-hidden', visible ? 'false' : 'true');
        t.tabIndex = visible ? 0 : -1;
      });
      puntos.forEach(function (b, n) { b.setAttribute('aria-current', n === i ? 'true' : 'false'); });
      if (flechas) { flechas[0].disabled = i <= 0; flechas[1].disabled = i >= tarjetas.length - 1; }
    }
    function centro() {
      var medio = pista.scrollLeft + pista.clientWidth / 2, mejor = 0, dist = Infinity;
      tarjetas.forEach(function (t, n) {
        var d = Math.abs(t.offsetLeft + t.offsetWidth / 2 - medio);
        if (d < dist) { dist = d; mejor = n; }
      });
      return mejor;
    }
    function ir(i, alInstante) {
      i = Math.max(0, Math.min(tarjetas.length - 1, i));
      var t = tarjetas[i], izq = t.offsetLeft - (pista.clientWidth - t.offsetWidth) / 2;
      if (alInstante || movimientoReducido()) pista.scrollLeft = izq;
      else pista.scrollTo({ left: izq, behavior: 'smooth' });
      marcar(i);
    }

    var flechas = null;
    if (tarjetas.length > 1) {
      var nav = h('div', { class: 'carrusel__puntos' });
      tarjetas.forEach(function (t, n) {
        var b = h('button', { type: 'button', class: 'carrusel__punto', 'aria-label': T('Ver propiedad {n} de {total}', { n: n + 1, total: tarjetas.length }) });
        b.addEventListener('click', function () { ir(n); });
        puntos.push(b);
        nav.append(b);
      });
      flechas = [
        h('button', { type: 'button', class: 'carrusel__flecha carrusel__flecha--antes', 'aria-label': T('Propiedad anterior') }, flecha('izq')),
        h('button', { type: 'button', class: 'carrusel__flecha carrusel__flecha--despues', 'aria-label': T('Propiedad siguiente') }, flecha('der'))
      ];
      flechas[0].addEventListener('click', function () { ir(actual - 1); });
      flechas[1].addEventListener('click', function () { ir(actual + 1); });
      raiz.append(flechas[0], flechas[1], nav);

      var pendiente = false;
      pista.addEventListener('scroll', function () {
        if (pendiente) return;
        pendiente = true;
        requestAnimationFrame(function () { pendiente = false; marcar(centro()); });
      }, { passive: true });
      // Tocar una propiedad de costado la trae al centro (no abre la ficha).
      tarjetas.forEach(function (t, n) {
        t.addEventListener('click', function (e) { if (n !== actual && !esComputadora()) { e.preventDefault(); ir(n); } });
      });
      // Solo si cambia el ancho (girar el celular). En iPhone, al bajar se
      // esconde la barra del navegador y cambia el alto: ahí no se toca nada,
      // porque mover el carrusel en ese momento hacía saltar la página arriba.
      var ancho = window.innerWidth;
      window.addEventListener('resize', function () {
        if (window.innerWidth === ancho) return;
        ancho = window.innerWidth;
        var i = actual; actual = -1; ir(i, true);
      });
    }
    marcar(0);
    return raiz;
  }

  function flecha(lado) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '22'); s.setAttribute('height', '22'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', lado === 'izq' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7');
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.6');
    p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p);
    return s;
  }
  // Computadora: pantalla ancha con mouse. En celulares y tablets queda la versión táctil.
  function esComputadora() { return !!(window.matchMedia && matchMedia('(min-width: 1000px) and (hover: hover) and (pointer: fine)').matches); }
  function movimientoReducido() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  // Datos breves de la tarjeta según el tipo de propiedad.
  function metaTarjeta(x) {
    var g = grupoDe(x), m = [x.zona];
    var entrega = x.entrega && enObra(x) ? T('Entrega {fecha}', { fecha: fechaCorta(x.entrega) }) : '';
    if (g === 'edificio') m.push(T(tipoDe(x)), entrega);
    else if (g === 'vivienda') m.push(soloDigitos(x.dormitorios) ? plural(x.dormitorios) : x.dormitorios, superficieTexto(x.superficieConstruida, 'm²'));
    else if (g === 'terreno') m.push(superficieTexto(x.superficie, 'm²'));
    else if (g === 'campo') m.push(superficieTexto(x.superficie, 'ha'), T(x.aptitud || ''));
    else m.push(T(tipoDe(x)), superficieTexto(x.superficie, 'm²'));
    if (g !== 'edificio') m.push(entrega);
    return m.filter(Boolean);
  }

  // Ficha: foto cuadrada con la etiqueta de etapa encima,
  // y debajo el precio, el nombre y los datos básicos.
  function tarjetaPropiedad(x) {
    var a = h('a', { class: 'prop', href: 'propiedad.html?id=' + encodeURIComponent(idDe(x)) });
    var foto = h('div', { class: 'prop__foto' });
    if (x.foto) {
      var img = h('img', { src: x.foto, alt: x.titulo || '', loading: 'lazy', decoding: 'async', width: '800', height: '800' });
      img.addEventListener('error', function () { img.remove(); });
      foto.append(img);
    }
    if (esProyecto(x) && x.etapa) foto.append(h('div', { class: 'prop__etiquetas' }, etiquetaEtapa(x.etapa)));
    var precio = textoPrecio(x);
    var meta = metaTarjeta(x);
    a.append(foto, h('div', { class: 'prop__info' },
      precio ? h('p', { class: 'prop__precio' }, precio) : null,
      h('h3', { class: 'prop__titulo' }, x.titulo || ''),
      meta.length ? h('p', { class: 'prop__meta' }, meta.map(function (m) { return h('span', {}, m); })) : null));
    return a;
  }

  /* ---------- Fechas ----------
     El panel guarda las fechas como "2027-03-15" (calendario). Se muestran
     como "15 de marzo de 2027". Si una fecha se cargó como texto
     ("Julio 2027"), se muestra tal cual. */
  var MESES = {
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
  }[IDIOMA];
  function fechaTexto(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v == null ? '' : v).trim());
    if (!m || +m[2] < 1 || +m[2] > 12) return v == null ? '' : String(v);
    if (IDIOMA === 'en') return MESES[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
    if (IDIOMA === 'pt' && +m[3] === 1) return '1º de ' + MESES[+m[2] - 1] + ' de ' + m[1];
    return (+m[3]) + ' de ' + MESES[+m[2] - 1] + ' de ' + m[1];
  }
  // Versión corta para la tarjeta: "Dic. 2030"
  function fechaCorta(v) {
    var m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(v == null ? '' : v).trim());
    if (!m || +m[2] < 1 || +m[2] > 12) return v == null ? '' : String(v);
    var mes = MESES[+m[2] - 1];
    return mes.charAt(0).toUpperCase() + mes.slice(1, 3) + (IDIOMA === 'en' ? ' ' : '. ') + m[1];
  }

  /* ---------- Página de detalle ---------- */
  function lista(v) {
    if (!v) return [];
    return (Array.isArray(v) ? v : [v]).filter(Boolean);
  }

  function seccionDetalle(titulo, contenido) {
    if (!contenido || (Array.isArray(contenido) && !contenido.length)) return null;
    return h('section', { class: 'det__seccion' }, h('h2', { class: 'det__subtitulo' }, titulo), contenido);
  }

  function filasDatos(pares) {
    pares = pares.filter(function (p) { return p[1] != null && String(p[1]).trim() !== ''; });
    if (!pares.length) return null;
    return h('dl', { class: 'datos' }, pares.map(function (p) {
      return h('div', { class: 'datos__item' }, h('dt', {}, p[0]), h('dd', {}, String(p[1])));
    }));
  }

  function mensajeProyecto(x) {
    var clave = '¡Hola, {marca}! Me interesa ' + (esProyecto(x) ? 'el proyecto' : 'la propiedad') + ' {titulo}' + (x.zona ? ', en {zona}.' : '.');
    return T(clave, { marca: MARCA, titulo: x.titulo || '', zona: x.zona || '' }) + '\n' + T('¿Me podés pasar más información?');
  }

  function fotosDe(x) {
    var fotos = [];
    lista(x.foto).concat(lista(x.fotos)).forEach(function (f) { if (fotos.indexOf(f) === -1) fotos.push(f); });
    return fotos;
  }

  /* Pasador de fotos: pista con deslizamiento, flechas a los costados y
     contador abajo a la derecha. Se usa en la ficha y en pantalla completa. */
  function pasador(fotos, titulo, opciones) {
    opciones = opciones || {};
    var pista = h('div', { class: 'pasador__pista', tabindex: '0', 'aria-label': T('Fotos de {titulo}', { titulo: titulo }) });
    fotos.forEach(function (f, i) {
      var img = h('img', {
        src: f, alt: T('{titulo} — foto {n} de {total}', { titulo: titulo, n: i + 1, total: fotos.length }), decoding: 'async',
        loading: i === (opciones.inicio || 0) ? 'eager' : 'lazy'
      });
      if (!opciones.completa) { img.width = 900; img.height = 900; }
      img.addEventListener('error', function () { img.style.visibility = 'hidden'; });
      pista.append(h('div', { class: 'pasador__foto' }, img));
    });
    var raiz = h('div', { class: 'pasador' + (opciones.completa ? ' pasador--completa' : '') }, pista);
    var actual = opciones.inicio || 0;
    if (fotos.length < 2) return { raiz: raiz, pista: pista, actual: function () { return 0; }, ir: function () {} };

    var contador = h('span', { class: 'pasador__contador', 'aria-live': 'polite' });
    var antes = h('button', { type: 'button', class: 'pasador__flecha pasador__flecha--antes', 'aria-label': T('Foto anterior') }, flecha('izq'));
    var despues = h('button', { type: 'button', class: 'pasador__flecha pasador__flecha--despues', 'aria-label': T('Foto siguiente') }, flecha('der'));
    raiz.append(antes, despues, contador);

    function pintar() {
      contador.textContent = (actual + 1) + ' / ' + fotos.length;
      antes.disabled = actual <= 0;
      despues.disabled = actual >= fotos.length - 1;
    }
    function ir(i, suave) {
      actual = Math.max(0, Math.min(fotos.length - 1, i));
      pista.scrollTo({ left: actual * pista.clientWidth, behavior: suave === false || movimientoReducido() ? 'auto' : 'smooth' });
      pintar();
    }
    antes.addEventListener('click', function (e) { e.stopPropagation(); ir(actual - 1); });
    despues.addEventListener('click', function (e) { e.stopPropagation(); ir(actual + 1); });
    pista.addEventListener('scroll', function () {
      var n = Math.round(pista.scrollLeft / Math.max(1, pista.clientWidth));
      if (n !== actual) { actual = Math.max(0, Math.min(fotos.length - 1, n)); pintar(); }
    }, { passive: true });
    pista.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); ir(actual - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); ir(actual + 1); }
    });
    pintar();
    if (actual) requestAnimationFrame(function () { ir(actual, false); });
    return { raiz: raiz, pista: pista, actual: function () { return actual; }, ir: ir };
  }

  function galeria(x) {
    var fotos = fotosDe(x);
    if (!fotos.length) return null;
    var titulo = x.titulo || T('la propiedad');
    var p = pasador(fotos, titulo);
    var ampliar = h('button', { type: 'button', class: 'galeria__ampliar', 'aria-label': T('Ver fotos en pantalla completa') },
      iconoAmpliar());
    function abrir() { abrirVisor(fotos, titulo, p.actual(), function (i) { p.ir(i, false); }); }
    ampliar.addEventListener('click', abrir);
    p.pista.addEventListener('click', abrir);
    p.pista.classList.add('pasador__pista--ampliable');
    var etiquetas = esProyecto(x) && x.etapa ? h('div', { class: 'galeria__etiquetas' }, etiquetaEtapa(x.etapa)) : null;
    return h('div', { class: 'galeria' }, p.raiz, etiquetas, ampliar);
  }

  function iconoAmpliar() {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    return s;
  }

  /* Fotos en pantalla completa. Se cierra con la X, con el "atrás" del
     celular o con Esc. */
  function abrirVisor(fotos, titulo, inicio, alCerrar) {
    var cerrar = h('button', { type: 'button', class: 'visor__cerrar', 'aria-label': T('Cerrar') });
    cerrar.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    var p = pasador(fotos, titulo, { completa: true, inicio: inicio });
    var visor = h('div', { class: 'visor', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('Fotos de {titulo}', { titulo: titulo }) }, p.raiz, cerrar);
    var anterior = document.activeElement;
    var conHistorial = !!(window.history && history.pushState);
    var cerrado = false;

    function terminar() {
      if (cerrado) return;
      cerrado = true;
      window.removeEventListener('popstate', alVolver);
      document.removeEventListener('keydown', teclas);
      if (alCerrar) alCerrar(p.actual());
      visor.classList.remove('visor--abierto');
      document.documentElement.classList.remove('sin-scroll');
      setTimeout(function () { visor.remove(); }, movimientoReducido() ? 0 : 220);
      if (anterior && anterior.focus) { try { anterior.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
    }
    function alVolver() { terminar(); }
    function teclas(e) {
      if (e.key === 'Escape') { e.preventDefault(); salir(); }
      else if (e.key === 'ArrowLeft') p.ir(p.actual() - 1);
      else if (e.key === 'ArrowRight') p.ir(p.actual() + 1);
    }
    function salir() { if (conHistorial && history.state && history.state.visor) history.back(); else terminar(); }

    cerrar.addEventListener('click', salir);
    document.addEventListener('keydown', teclas);
    if (conHistorial) {
      history.pushState({ visor: true }, '');
      window.addEventListener('popstate', alVolver);
    }
    document.documentElement.classList.add('sin-scroll');
    document.body.append(visor);
    void visor.offsetWidth;
    visor.classList.add('visor--abierto');
    try { cerrar.focus({ preventScroll: true }); } catch (e) { cerrar.focus(); }
  }

  /* Planos interactivos. Cada plano tiene "zonas" (departamentos o
     tipologías): al tocar una, el plano se acerca a esa zona y el resto queda
     desenfocado. Un plano sin zonas (un piso completo) se ve entero y se abre
     en pantalla completa. */
  var SVG = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs) {
    var el = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }
  function puntos(a) { return a.map(function (p) { return p[0] + ',' + p[1]; }).join(' '); }
  function cajaDe(areas) {
    var xs = [], ys = [];
    areas.forEach(function (a) { a.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    return { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys) };
  }
  // Agrupa las áreas que se tocan (departamentos pegados) en bloques
  function bloques(areas, tol) {
    var cajas = areas.map(function (a) { return cajaDe([a]); });
    var grupo = areas.map(function (a, i) { return i; });
    function raiz(i) { while (grupo[i] !== i) i = grupo[i] = grupo[grupo[i]]; return i; }
    for (var i = 0; i < areas.length; i++) for (var j = i + 1; j < areas.length; j++) {
      var A = cajas[i], B = cajas[j];
      if (A.x0 <= B.x1 + tol && B.x0 <= A.x1 + tol && A.y0 <= B.y1 + tol && B.y0 <= A.y1 + tol) grupo[raiz(i)] = raiz(j);
    }
    var res = {};
    areas.forEach(function (a, i) { var r = raiz(i); (res[r] = res[r] || []).push(a); });
    return Object.keys(res).map(function (k) { return res[k]; });
  }
  // Nombre corto sobre el plano: "Loft", "1 dorm.", "2 dorm."…
  function nombreCorto(n) {
    var m = /^(\d+)\s+dormitorios?$/i.exec(String(n || '').trim());
    return m ? T('{n} dorm.', { n: m[1] }) : T(n);
  }
  // En los planos no se muestran metros cuadrados
  function nombreZona(z) { return T(z.nombre); }

  /* Visor de planos a pantalla completa: se agranda con dos dedos, doble
     toque o los botones, y se recorre deslizando. */
  function abrirPlano(src, titulo) {
    var img = h('img', { class: 'pvisor__img', src: src, alt: titulo, draggable: 'false' });
    var area = h('div', { class: 'pvisor__area' }, img);
    var mas = h('button', { type: 'button', class: 'pvisor__boton', 'aria-label': T('Acercar') }, '+');
    var menos = h('button', { type: 'button', class: 'pvisor__boton', 'aria-label': T('Alejar') }, '−');
    var cerrar = h('button', { type: 'button', class: 'visor__cerrar', 'aria-label': T('Cerrar') });
    cerrar.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    var visor = h('div', { class: 'pvisor', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo },
      area, h('div', { class: 'pvisor__botones' }, menos, mas), h('p', { class: 'pvisor__ayuda' }, T(esComputadora() ? 'Usá la rueda del mouse o doble clic para acercar, y arrastrá para moverte.' : 'Usá dos dedos o doble toque para acercar.')), cerrar);
    var z = 1, MAX = 6, base = { w: 0, h: 0 };
    function medir() {
      var cs = getComputedStyle(area), aw = area.clientWidth, ah = area.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), r = (img.naturalWidth || 4) / (img.naturalHeight || 3);
      base = aw / ah > r ? { w: ah * r, h: ah } : { w: aw, h: aw / r };
    }
    // Acercar manteniendo quieto el punto (px, py) de la pantalla
    function zoom(nz, px, py) {
      nz = Math.max(1, Math.min(MAX, nz));
      var r = area.getBoundingClientRect();
      if (px == null) { px = r.left + r.width / 2; py = r.top + r.height / 2; }
      var ox = img.offsetLeft, oy = img.offsetTop;
      var fx = (area.scrollLeft + px - r.left - ox) / (base.w * z), fy = (area.scrollTop + py - r.top - oy) / (base.h * z);
      z = nz;
      img.style.width = base.w * z + 'px';
      img.style.height = base.h * z + 'px';
      ox = img.offsetLeft; oy = img.offsetTop;
      area.scrollLeft = fx * base.w * z + ox - (px - r.left);
      area.scrollTop = fy * base.h * z + oy - (py - r.top);
      menos.disabled = z <= 1; mas.disabled = z >= MAX;
      visor.classList.toggle('pvisor--cerca', z > 1.05);
    }
    function ajustar() { medir(); zoom(z); }
    img.addEventListener('load', ajustar);
    window.addEventListener('resize', ajustar);
    mas.addEventListener('click', function () { zoom(z * 1.8); });
    menos.addEventListener('click', function () { zoom(z / 1.8); });
    var pinza = null, ultimoToque = 0;
    area.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        var a = e.touches[0], b = e.touches[1];
        pinza = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: z };
      } else if (e.touches.length === 1) {
        var ahora = Date.now();
        if (ahora - ultimoToque < 300) { e.preventDefault(); zoom(z > 1.5 ? 1 : 3, e.touches[0].clientX, e.touches[0].clientY); ultimoToque = 0; }
        else ultimoToque = ahora;
      }
    }, { passive: false });
    area.addEventListener('touchmove', function (e) {
      if (!pinza || e.touches.length !== 2) return;
      e.preventDefault();
      var a = e.touches[0], b = e.touches[1];
      zoom(pinza.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinza.d, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
    }, { passive: false });
    area.addEventListener('touchend', function (e) { if (e.touches.length < 2) pinza = null; });
    area.addEventListener('dblclick', function (e) { zoom(z > 1.5 ? 1 : 3, e.clientX, e.clientY); });
    // En computadora la rueda acerca y aleja sin apretar Ctrl
    area.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !esComputadora()) return;
      e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY);
    }, { passive: false });
    // Arrastrar con el mouse para moverse por el plano acercado
    var arrastre = null;
    area.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || z <= 1.05) return;
      e.preventDefault();
      arrastre = { x: e.clientX, y: e.clientY, sl: area.scrollLeft, st: area.scrollTop };
      visor.classList.add('pvisor--arrastrando');
    });
    area.addEventListener('mousemove', function (e) {
      if (!arrastre) return;
      area.scrollLeft = arrastre.sl - (e.clientX - arrastre.x);
      area.scrollTop = arrastre.st - (e.clientY - arrastre.y);
    });
    function soltar() { arrastre = null; visor.classList.remove('pvisor--arrastrando'); }
    area.addEventListener('mouseup', soltar);
    area.addEventListener('mouseleave', soltar);

    var anterior = document.activeElement, cerrado = false, conHistorial = !!(window.history && history.pushState);
    function terminar() {
      if (cerrado) return;
      cerrado = true;
      window.removeEventListener('popstate', terminar);
      window.removeEventListener('resize', ajustar);
      document.removeEventListener('keydown', teclas);
      visor.classList.remove('visor--abierto');
      document.documentElement.classList.remove('sin-scroll');
      setTimeout(function () { visor.remove(); }, movimientoReducido() ? 0 : 220);
      if (anterior && anterior.focus) { try { anterior.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
    }
    function salir() { if (conHistorial && history.state && history.state.visor) history.back(); else terminar(); }
    function teclas(e) {
      if (e.key === 'Escape') { e.preventDefault(); salir(); }
      else if (e.key === '+' || e.key === '=') zoom(z * 1.8);
      else if (e.key === '-') zoom(z / 1.8);
    }
    cerrar.addEventListener('click', salir);
    document.addEventListener('keydown', teclas);
    if (conHistorial) { history.pushState({ visor: true }, ''); window.addEventListener('popstate', terminar); }
    document.documentElement.classList.add('sin-scroll');
    document.body.append(visor);
    void visor.offsetWidth;
    visor.classList.add('visor--abierto');
    medir(); zoom(1);
    try { cerrar.focus({ preventScroll: true }); } catch (e) { cerrar.focus(); }
  }

  function seccionPlanos(x) {
    var planos = lista(x.planos).filter(function (p) { return p && p.imagen && p.ancho && p.alto; });
    if (!planos.length) return null;
    var titulo = x.titulo || T('la propiedad');
    var raiz = h('div', { class: 'planos' });
    var pisos = planos.length > 1 ? h('div', { class: 'planos__pisos', role: 'tablist', 'aria-label': T('Planos') }) : null;
    var escenario = h('div', { class: 'planos__escenario' });
    var ayuda = h('p', { class: 'planos__ayuda' });
    var ficha = h('div', { class: 'plano-ficha', hidden: true });
    var botones = [];
    if (pisos) {
      planos.forEach(function (p, i) {
        var b = h('button', { type: 'button', role: 'tab', class: 'planos__piso', 'aria-selected': 'false' }, T(p.nombre || ''));
        b.addEventListener('click', function () { mostrar(i); });
        botones.push(b);
        pisos.append(b);
      });
      raiz.append(pisos);
    }
    raiz.append(escenario, ayuda, ficha);

    var actual = null;
    function mostrar(i) {
      botones.forEach(function (b, n) { b.setAttribute('aria-selected', String(n === i)); });
      if (botones[i] && botones[i].scrollIntoView && pisos.scrollWidth > pisos.clientWidth) {
        pisos.scrollTo({ left: botones[i].offsetLeft - 20, behavior: movimientoReducido() ? 'auto' : 'smooth' });
      }
      actual = armarPlano(planos[i]);
      escenario.innerHTML = '';
      escenario.append(actual.raiz);
      ficha.hidden = true;
      ficha.innerHTML = '';
      var pc = esComputadora();
      ayuda.textContent = (planos[i].zonas || []).length
        ? T(pc ? 'Hacé clic en un departamento para verlo de cerca.' : 'Tocá un departamento para verlo de cerca.')
        : T(pc ? 'Hacé clic en el plano para verlo en pantalla completa.' : 'Tocá el plano para verlo en pantalla completa.');
      // Plano de una tipología (sin planta tipo): botón para consultar por ella
      if (planos[i].tipologia && !(planos[i].zonas || []).length) {
        var wa = h('a', { class: 'btn btn--oro btn--grande' }, iconoWa(), T('Consultar por esta unidad'));
        aplicarWa(wa, T('¡Hola, {marca}! Me interesa la tipología {tipologia} de {titulo}.', { marca: MARCA, tipologia: T(planos[i].nombre || ''), titulo: titulo }) + '\n' + T('¿Me podés pasar más información?'));
        ficha.append(wa);
        ficha.hidden = false;
      }
    }

    var OLA = 2;      // segundos que tarda la ola en cruzar el plano de izquierda a derecha
    var CICLO = 3.8;  // segundos de cada encendido y apagado (también en el CSS)
    function relojOla() { return (performance.now() / 1000) % CICLO; }
    function armarPlano(p) {
      var W = p.ancho, H = p.alto, zonas = lista(p.zonas).filter(function (z) { return z && lista(z.areas).length; });
      var marco = h('div', { class: 'plano' + (zonas.length ? '' : ' plano--entero') });
      marco.style.aspectRatio = W + ' / ' + H; marco.style.setProperty('--ar', W / H);
      var lienzo = h('div', { class: 'plano__lienzo' });
      var base = h('img', { class: 'plano__base', src: p.imagen, alt: T('Plano: {nombre}', { nombre: T(p.nombre || '') }) + ' — ' + titulo, width: String(W), height: String(H), decoding: 'async' });
      lienzo.append(base);
      var chip = h('p', { class: 'plano__nombre', 'aria-hidden': 'true' });
      marco.append(lienzo, chip);

      if (!zonas.length) {
        var abrir = h('button', { type: 'button', class: 'plano__ampliar', 'aria-label': T('Ver el plano en pantalla completa') });
        abrir.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        marco.append(abrir);
        marco.addEventListener('click', function () { abrirPlano(p.imagen, titulo + ' — ' + T(p.nombre || '')); });
        return { raiz: marco };
      }

      // Capa nítida (solo la zona elegida) y contornos de las zonas
      var capa = svg('svg', { class: 'plano__capa', viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', 'aria-hidden': 'false' });
      // Brillo de las marcas: un contorno claro y difuminado que late junto con ellas
      // (sin filtros de difuminado: en el celular bajan mucho los cuadros por segundo)
      // Copia nítida del plano: muestra solo la unidad elegida (clip-path)
      var nitida = h('img', { class: 'plano__nitida', src: p.imagen, alt: '', 'aria-hidden': 'true', decoding: 'async' });
      lienzo.append(nitida);
      // Si el brochure trae la unidad en mejor resolución (plano de la
      // tipología), se pone encima, en su lugar exacto, al acercar.
      var encima = h('img', { class: 'plano__encima', alt: '', 'aria-hidden': 'true', decoding: 'async' });
      lienzo.append(encima);
      function poli(pts, fx, fy) { return 'polygon(' + pts.map(function (q) { return fx(q[0]).toFixed(3) + '% ' + fy(q[1]).toFixed(3) + '%'; }).join(', ') + ')'; }
      var fase0 = relojOla();
      var grupos = zonas.map(function (z) {
        var g = svg('g', { class: 'plano__zona', tabindex: '0', role: 'button', 'aria-label': nombreZona(z) });
        lista(z.areas).forEach(function (a) {
          // Efecto ola: según dónde está, la marca se adelanta (izquierda primero, derecha al final)
          // Todas las marcas usan el mismo reloj: la fase sale de la hora actual
          // más el adelanto por la posición. Así nunca se desincronizan.
          var c = cajaDe([a]), ola = (-(fase0 + (1 - (c.x0 + c.x1) / 2 / W) * OLA)).toFixed(3) + 's';
          var br = svg('polygon', { points: puntos(a), class: 'plano__brillo' });
          var mk = svg('polygon', { points: puntos(a), class: 'plano__marca' });
          br.style.animationDelay = mk.style.animationDelay = ola;
          g.append(br, mk);
        });
        // El nombre una vez por bloque: los departamentos pegados (cada uno con
        // su contorno) se juntan para no repetir "Loft" en cada uno.
        var corto = nombreCorto(z.nombre);
        bloques(lista(z.areas), W / 150).forEach(function (bl) {
          var c = cajaDe(bl), fs = Math.min(W / 34, (c.x1 - c.x0) * 0.92 / (corto.length * 0.62));
          if (fs < W / 90) return;
          var t = svg('text', { x: String((c.x0 + c.x1) / 2), y: String((c.y0 + c.y1) / 2), 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'plano__etiqueta' });
          t.style.fontSize = Math.round(fs) + 'px';
          t.style.strokeWidth = Math.max(4, Math.round(fs / 13)) + 'px';
          t.textContent = corto;
          g.append(t);
        });
        g.addEventListener('click', function (e) { e.stopPropagation(); if (marco.classList.contains('plano--cerca')) volver(); else elegir(z, g); });
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(z, g); } });
        capa.append(g);
        return g;
      });
      lienzo.append(capa);
      marco.addEventListener('click', function () { if (marco.classList.contains('plano--cerca')) volver(); });

      function elegir(z, g) {
        // Un solo polígono en %: las áreas se unen volviendo siempre al mismo punto
        var pts = [], inicio = null;
        lista(z.areas).forEach(function (a) {
          a.concat([a[0]]).forEach(function (q) { pts.push(q); });
          if (inicio) pts.push(inicio); else inicio = a[0];
        });
        nitida.style.clipPath = nitida.style.webkitClipPath = poli(pts, function (v) { return v / W * 100; }, function (v) { return v / H * 100; });
        var n = z.nitido && z.nitido.imagen && z.nitido.caja;
        marco.classList.toggle('plano--con-encima', !!n);
        if (n) {
          var k = z.nitido.caja, kw = k[2] - k[0], kh = k[3] - k[1], vuelta = z.nitido.voltear === 'vertical';
          if (encima.getAttribute('src') !== z.nitido.imagen) encima.src = z.nitido.imagen;
          encima.style.left = (k[0] / W * 100) + '%';
          encima.style.top = (k[1] / H * 100) + '%';
          encima.style.width = (kw / W * 100) + '%';
          encima.style.height = (kh / H * 100) + '%';
          encima.style.transform = vuelta ? 'scaleY(-1)' : '';
          encima.style.clipPath = encima.style.webkitClipPath = poli(pts,
            function (v) { return (v - k[0]) / kw * 100; },
            function (v) { return (vuelta ? k[3] - v : v - k[1]) / kh * 100; });
        }
        grupos.forEach(function (o) { o.classList.toggle('plano__zona--activa', o === g); });
        var c = cajaDe(lista(z.areas)), bw = c.x1 - c.x0, bh = c.y1 - c.y0;
        var e = Math.max(1.3, Math.min(3.5, W / (bw * 1.35), H / (bh * 1.35)));
        var tx = W / 2 - (c.x0 + bw / 2) * e, ty = H / 2 - (c.y0 + bh / 2) * e;
        // Se agranda el lienzo (no con transform): así el navegador vuelve a
        // dibujar el plano a la resolución real y se lee nítido al acercar.
        mover(function () {
          lienzo.style.left = (tx / W * 100) + '%';
          lienzo.style.top = (ty / H * 100) + '%';
          lienzo.style.width = lienzo.style.height = (e * 100) + '%';
        });
        marco.classList.add('plano--cerca');
        chip.textContent = nombreZona(z);
        pintarFicha(z);
      }
      // Cambia el lugar y tamaño del lienzo y anima el paso con transform
      // (técnica FLIP): fluido en el celular y nítido al terminar.
      function mover(aplicar) {
        var a = lienzo.getBoundingClientRect();
        lienzo.style.transition = 'none';
        lienzo.style.transform = '';
        aplicar();
        if (movimientoReducido() || !a.width) return;
        var d = lienzo.getBoundingClientRect(), k = a.width / d.width;
        lienzo.style.transform = 'translate(' + (a.left - d.left) + 'px, ' + (a.top - d.top) + 'px) scale(' + k + ')';
        void lienzo.offsetWidth;
        lienzo.style.transition = '';
        lienzo.style.transform = '';
      }
      // Las marcas solo laten cuando el plano está a la vista
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { es.forEach(function (x) { marco.classList.toggle('plano--quieto', !x.isIntersecting); }); }).observe(marco);
      }
      function volver() {
        marco.classList.remove('plano--cerca');
        mover(function () { lienzo.style.left = lienzo.style.top = lienzo.style.width = lienzo.style.height = ''; });
        grupos.forEach(function (o) { o.classList.remove('plano__zona--activa'); });
        ficha.hidden = true;
      }
      function pintarFicha(z) {
        ficha.innerHTML = '';
        var wa = h('a', { class: 'btn btn--oro btn--grande' }, iconoWa(), T('Consultar por esta unidad'));
        aplicarWa(wa, T('¡Hola, {marca}! Me interesa la tipología {tipologia} de {titulo}.', { marca: MARCA, tipologia: T(z.nombre), titulo: titulo }) + '\n' + T('¿Me podés pasar más información?'));
        var atras = h('button', { type: 'button', class: 'btn btn--borde btn--grande' }, T('Ver todo el piso'));
        atras.addEventListener('click', function () { volver(); marco.scrollIntoView({ block: 'nearest', behavior: movimientoReducido() ? 'auto' : 'smooth' }); });
        ficha.append(
          h('p', { class: 'kicker' }, T(p.nombre || '')),
          h('h3', { class: 'plano-ficha__titulo' }, T(z.nombre)),
          z.plano ? (function () {
            var b = h('button', { type: 'button', class: 'plano-ficha__ver', 'aria-label': T('Ver el plano en pantalla completa') },
              h('img', { class: 'plano-ficha__plano', src: z.plano, alt: T('Plano: {nombre}', { nombre: nombreZona(z) }), decoding: 'async' }));
            b.addEventListener('click', function () { abrirPlano(z.plano, titulo + ' — ' + nombreZona(z)); });
            return b;
          })() : null,
          wa, atras);
        ficha.hidden = false;
        // Después del acercamiento, la página baja sola hasta la ficha para que
        // se vea el plano nítido de la tipología.
        setTimeout(function () {
          var barra = document.querySelector('.barra'), arriba = barra ? barra.getBoundingClientRect().bottom : 0;
          var d = ficha.getBoundingClientRect().top - arriba - 12;
          if (Math.abs(d) > 4) window.scrollBy({ top: d, behavior: movimientoReducido() ? 'auto' : 'smooth' });
        }, movimientoReducido() ? 0 : 750);
      }
      return { raiz: marco };
    }

    mostrar(0);
    return raiz;
  }

  function compartir(x) {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: x.titulo || MARCA, text: (x.titulo || '') + ' — ' + MARCA, url: url }).catch(function () {});
    } else {
      copiar(url);
    }
  }

  // Cocheras: en una casa, cuántas tiene; en un departamento u oficina, si se
  // venden aparte (con su precio), si están incluidas o si no hay.
  function cocherasTexto(x) {
    var c = x.cocheras;
    if (c === 'venta') return T('Disponibles a la venta') + (x.precioCochera ? ' · ' + x.precioCochera : '');
    if (c === 'incluida') return T('Incluidas en el precio');
    if (c === 'no') return T('No disponibles');
    return typeof c === 'string' ? T(c) : c;
  }

  // Banda con los datos del asesor, al final de la ficha.
  function bandaAsesor(x) {
    var wa = h('a', { class: 'btn btn--oro' }, T(esProyecto(x) ? 'Escribime por este proyecto' : 'Escribime por esta propiedad'));
    aplicarWa(wa, mensajeProyecto(x));
    var foto = null;
    var src = C.fotoChica || C.foto;
    if (src) {
      foto = h('img', { class: 'asesor__foto', src: src, alt: T('Foto de {nombre}', { nombre: C.nombreCompleto || MARCA }), width: '170', height: '200', loading: 'lazy', decoding: 'async' });
      foto.addEventListener('error', function () { foto.remove(); });
    }
    var datos = h('ul', { class: 'asesor__datos' },
      C.cargo ? h('li', {}, h('span', {}, T('Cargo')), T(C.cargo)) : null,
      C.inmobiliaria ? h('li', {}, h('span', {}, T('Inmobiliaria')), C.inmobiliaria) : null,
      soloDigitos(C.whatsapp) ? h('li', {}, h('span', {}, 'WhatsApp'), h('a', { href: urlWhatsApp('') }, numeroVisible(C.whatsapp))) : null);
    return h('section', { class: 'asesor' }, h('div', { class: 'asesor__inner' }, foto,
      h('div', {},
        h('p', { class: 'kicker' }, T('Tu asesor')),
        h('h2', { class: 'asesor__nombre' }, C.nombreCompleto || MARCA),
        datos, wa)));
  }

  function paginaPropiedad() {
    var cont = $('#detalle');
    var id = new URLSearchParams(location.search).get('id') || '';
    leerPropiedades().then(function (todas) {
      var x = todas.filter(function (p) { return idDe(p) === id; })[0];
      cont.innerHTML = '';
      if (!x) {
        cont.append(h('div', { class: 'det__vacio' },
          h('h1', { class: 'det__titulo' }, T('No encontramos esta propiedad')),
          h('p', {}, T('Puede que ya no esté disponible. Mirá las demás propiedades o contame qué buscás.')),
          h('a', { class: 'btn btn--oscuro btn--grande', href: './#propiedades' }, T('Ver propiedades')),
          h('a', { class: 'btn btn--borde btn--grande', href: 'filtro.html' }, T('Contame qué buscás'))));
        $('#barraAccion').hidden = true;
        return;
      }

      document.title = (x.titulo || T('Proyecto')) + ' | ' + MARCA;
      var precio = textoPrecio(x);
      var moneda = normalizarMoneda(x.moneda);
      var lugar = [x.direccion, x.zona].filter(Boolean).join(', ');

      // Encabezado: galería, precio, nombre y botón de consulta
      cont.append(galeria(x) || h('div', { class: 'galeria galeria--vacia' }));
      var cta = h('a', { class: 'btn btn--oro btn--grande det__cta', id: 'btnConsultar' }, iconoWa(), T('Consultar por WhatsApp'));
      aplicarWa(cta, mensajeProyecto(x));
      cont.append(h('div', { class: 'det__cabecera' },
        precio ? h('span', { class: 'det__precio-etiqueta' }, T(x.desde ? 'Precios desde' : 'Precio')) : null,
        precio ? h('p', { class: 'det__precio' }, textoPrecio(x, true)) : null,
        h('h1', { class: 'det__titulo' }, x.titulo || ''),
        lugar ? h('p', { class: 'det__lugar' }, lugar) : null,
        cta,
        precio && C.notaPrecio ? h('span', { class: 'det__nota' }, T(C.notaPrecio)) : null));

      var cuerpo = h('div', { class: 'det__cuerpo' });
      function sumar(s) { if (s) cuerpo.append(s); }

      var g = grupoDe(x);
      var esPozo = enObra(x);
      var estado = K.estado(K.estadoDe(x));
      // Si hay una sola unidad, el dato no se muestra.
      var unidades = String(x.unidades == null ? '' : x.unidades).trim() === '1' ? '' : x.unidades;

      // Descripción
      if (x.descripcion) sumar(seccionDetalle(T(esProyecto(x) ? 'El proyecto' : 'La propiedad'), h('div', {}, lista(x.descripcion).map(function (p) { return h('p', { class: 'det__texto' }, T(p)); }))));

      // Datos clave, según el tipo de propiedad
      var datos = [['Operación', T(x.operacion || '')], ['Tipo', T(tipoDe(x))], ['Estado', estado ? T(estado.nombre) : '']];
      if (g === 'edificio' || esPozo) datos.push(['Etapa', T(x.etapa || '')]);
      if (esPozo) datos.push(['Lanzamiento', fechaTexto(x.lanzamiento)], ['Primera palada', fechaTexto(x.primeraPalada)], ['Entrega', fechaTexto(x.entrega)]);
      if (g === 'edificio') {
        datos.push(['Pisos', x.pisos], ['Unidades', unidades], ['Cocheras', cocherasTexto(x)]);
      } else if (g === 'vivienda') {
        datos.push(['Unidades', unidades], ['Dormitorios', x.dormitorios], ['Baños', x.banos],
          ['Superficie construida', superficieTexto(x.superficieConstruida, 'm²')], ['Superficie del terreno', superficieTexto(x.superficieTerreno, 'm²')], ['Cocheras', x.cocheras]);
      } else if (g === 'terreno') {
        datos.push(['Lotes', unidades], ['Superficie', superficieTexto(x.superficie, 'm²')], ['Medidas', x.medidas]);
      } else if (g === 'campo') {
        datos.push(['Unidades', unidades], ['Superficie', superficieTexto(x.superficie, 'ha')], ['Aptitud', T(x.aptitud || '')]);
      } else {
        datos.push(['Pisos', categoriaDe(x) === 'oficinas' ? x.pisos : ''], ['Unidades', unidades], ['Superficie', superficieTexto(x.superficie, 'm²')], ['Cocheras', cocherasTexto(x)]);
      }
      sumar(seccionDetalle(T('Datos clave'), filasDatos(datos.map(function (d) { return [T(d[0]), d[1]]; }))));

      // Planos (después de los datos: primero qué es, después cómo es por dentro)
      sumar(seccionDetalle(T('Planos'), seccionPlanos(x)));

      // Formas de pago
      var pago = lista(x.formaDePago);
      if (pago.length) sumar(seccionDetalle(T('Formas de pago'), h('ul', { class: 'lista-check' }, pago.map(function (p) { return h('li', {}, T(p)); }))));

      // Amenities
      var amen = lista(x.amenities);
      if (amen.length) sumar(seccionDetalle(T({ edificio: 'Amenities', vivienda: 'Comodidades', campo: 'Mejoras' }[g] || 'Características'), h('ul', { class: 'chips' }, amen.map(function (a) { return h('li', {}, T(a)); }))));

      // Quiénes lo hacen (edificios y propiedades en obra)
      if (esProyecto(x) && (x.desarrolladora || x.constructora)) {
        sumar(seccionDetalle(T('Quiénes lo hacen'), filasDatos([
          [T('Desarrolladora'), x.desarrolladora],
          [T('Constructora'), x.constructora],
          [T('Comercializa'), x.comercializa || C.inmobiliaria]
        ])));
      }

      // Ubicación
      var cerca = lista(x.cercaDe);
      var bloqueUbi = [];
      if (lugar) bloqueUbi.push(h('p', { class: 'det__texto' }, lugar));
      if (cerca.length) bloqueUbi.push(h('p', { class: 'det__cerca-titulo' }, T('Cerca de')), h('ul', { class: 'lista-check' }, cerca.map(function (c) { return h('li', {}, T(c)); })));
      if (x.ubicacion) bloqueUbi.push(h('a', { class: 'btn btn--borde btn--grande', href: x.ubicacion, rel: 'noopener' }, T('Abrir en Google Maps')));
      if (bloqueUbi.length) sumar(seccionDetalle(T('Ubicación'), h('div', {}, bloqueUbi)));

      // El brochure y los videos quedan solo en el panel (no se muestran acá).

      if (C.notaPrecio) cuerpo.append(h('p', { class: 'det__aclaracion' }, T(C.notaPrecio) + '. ' + T('Los precios y la disponibilidad pueden cambiar; consultá antes de decidir.')));

      cont.append(cuerpo, bandaAsesor(x));

      // Barra fija inferior (celular)
      aplicarWa($('#btnInteresa'), mensajeProyecto(x));
      $('#btnCompartir').addEventListener('click', function () { compartir(x); });
    });
  }

  /* ------------------------------------------------------------------
     Datos personales en la página
     ------------------------------------------------------------------ */
  var ICONOS = {
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v2.7c-1.4.1-2.7-.4-3.9-1.1v5.7c0 6.3-6.9 8.3-9.7 3.8-1.8-3-.7-8.1 5.1-8.3v2.8c-.4.1-.9.2-1.3.3-1.3.4-2 1.2-1.8 2.6.4 2.7 5.2 3.5 4.8-1.8V3h2.9z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z"/></svg>'
  };
  var NOMBRES_REDES = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook' };

  function mostrarSi(id) {
    document.querySelectorAll('[data-si="' + id + '"]').forEach(function (el) { el.hidden = false; });
  }

  // Tamaño fijo en el propio ícono: aunque el celular tenga guardada una
  // versión vieja de los estilos, el ícono no se ve gigante.
  function tamano(svg, px) {
    if (svg && svg.setAttribute) { svg.setAttribute('width', px); svg.setAttribute('height', px); }
  }

  function llenarRedes(ul) {
    if (!ul) return;
    Object.keys(NOMBRES_REDES).forEach(function (k) {
      var url = C.redes && C.redes[k];
      if (!url) return;
      var a = h('a', { href: url, rel: 'noopener', 'aria-label': NOMBRES_REDES[k] });
      a.innerHTML = ICONOS[k];
      tamano(a.firstChild, 18);
      a.append(h('span', {}, NOMBRES_REDES[k]));
      ul.append(h('li', {}, a));
    });
  }

  // Contacto: íconos redondos con su nombre debajo (WhatsApp ya está en el HTML)
  function iconosContacto(ul) {
    if (!ul) return;
    Object.keys(NOMBRES_REDES).forEach(function (k) {
      var url = C.redes && C.redes[k];
      if (!url) return;
      var circulo = h('span', { class: 'icono-contacto__circulo' });
      circulo.innerHTML = ICONOS[k];
      tamano(circulo.firstChild, 28);
      ul.append(h('li', {}, h('a', { class: 'icono-contacto', href: url, rel: 'noopener' },
        circulo, h('span', { class: 'icono-contacto__nombre' }, NOMBRES_REDES[k]))));
    });
  }

  // Textos marcados con data-cfg="clave" (en todas las páginas)
  function textosConfig() {
    document.querySelectorAll('[data-cfg]').forEach(function (el) {
      var v = C[el.getAttribute('data-cfg')];
      if (typeof v === 'string' && v.trim()) el.textContent = T(v);
      else if (!el.textContent.trim()) el.hidden = true;
    });
  }

  function pie() {
    if ($('#pieNombre')) $('#pieNombre').textContent = C.nombreCompleto || MARCA;
    if ($('#pieCargo')) [T(C.cargo || ''), C.inmobiliaria].filter(Boolean).forEach(function (t) { $('#pieCargo').append(h('span', {}, t)); });
    var logo = $('#pieLogo');
    if (logo && C.logo) {
      logo.alt = T('Logo de {nombre}', { nombre: C.inmobiliaria || T('la inmobiliaria') });
      logo.addEventListener('error', function () { logo.hidden = true; });
      logo.src = C.logo;
      logo.hidden = false;
    }
    if ($('#pieWa') && soloDigitos(C.whatsapp)) {
      $('#pieWa').append('WhatsApp ', h('a', { href: urlWhatsApp('') }, numeroVisible(C.whatsapp)));
      $('#pieWa').hidden = false;
    }
    llenarRedes($('#redesPie'));
    if ($('#pieCopy')) $('#pieCopy').textContent = '© ' + new Date().getFullYear() + ' ' + (C.nombreCompleto || MARCA);
  }

  function datosPersonales() {
    if (!$('#inicio')) return;

    var partes = [C.nombreCompleto, C.inmobiliaria].filter(Boolean);
    partes.forEach(function (t, i) {
      if (i) $('#heroNombre').append(h('span', { class: 'hero__sep', 'aria-hidden': 'true' }));
      $('#heroNombre').append(h('span', {}, t));
    });
    if (partes.length) $('#heroNombre').hidden = false;

    // Foto
    var contFoto = $('#heroFoto'), img = contFoto.querySelector('img');
    var falla = function () { contFoto.classList.add('sin-foto'); };
    if (!C.foto) falla();
    else {
      img.addEventListener('error', falla);
      if (img.getAttribute('src') !== C.foto) img.src = C.foto;
      else if (img.complete && !img.naturalWidth) falla();
    }
    img.alt = T('Foto de {nombre}', { nombre: C.nombreCompleto || MARCA });

    // Logo de la inmobiliaria (chico, sin deformar)
    if (C.logo) {
      var contLogo = $('#heroLogo'), imgLogo = contLogo.querySelector('img');
      imgLogo.alt = T('Logo de {nombre}', { nombre: C.inmobiliaria || T('la inmobiliaria') });
      imgLogo.addEventListener('error', function () { contLogo.hidden = true; });
      imgLogo.src = C.logo;
      contLogo.hidden = false;
    }

    // Servicios: cada tarjeta abre el filtro con la operación elegida
    var ops = (C.operaciones || []).map(function (o) { return o.id; });
    var servicios = (C.servicios || []).filter(function (s) { return s && s.titulo && ops.indexOf(s.op) !== -1; });
    servicios.forEach(function (s, i) {
      $('#listaServicios').append(h('a', { class: 'servicio revelar', href: 'filtro.html?op=' + encodeURIComponent(s.op) },
        h('span', { class: 'servicio__num' }, (i < 9 ? '0' : '') + (i + 1)),
        h('h3', { class: 'servicio__titulo' }, T(s.titulo)),
        s.texto ? h('p', { class: 'servicio__texto' }, T(s.texto)) : null,
        h('span', { class: 'servicio__ir' }, T('Empezar'))));
    });
    if (servicios.length) { $('#servicios').hidden = false; mostrarSi('servicios'); }

    // Sobre mí
    var parrafos = (C.sobreMi || []).filter(Boolean);
    if (parrafos.length) {
      $('#sobreNombre').textContent = C.nombreCompleto || MARCA;
      parrafos.forEach(function (t) { $('#sobreTexto').append(h('p', {}, T(t))); });
      var esp = (C.especialidades || []).filter(Boolean);
      esp.forEach(function (t) { $('#especialidades').append(h('li', {}, T(t))); });
      $('#especialidades').hidden = !esp.length;
      $('#sobre-mi').hidden = false;
      mostrarSi('sobre-mi');
    }

    // WhatsApp directo y redes (el número ya está en el pie)
    aplicarWa($('#waDirecto'), T(C.mensajeDirecto || '¡Hola, {marca}!', { marca: MARCA }));
    iconosContacto($('#redes'));
  }

  // Menú (inicio): pantalla completa, se cierra al elegir una opción.
  function menu() {
    var btn = $('#btnMenu'), nav = $('#menu');
    if (!btn || !nav) return;
    function abrir(si) {
      nav.hidden = !si;
      btn.setAttribute('aria-expanded', String(si));
      btn.setAttribute('aria-label', T(si ? 'Cerrar menú' : 'Abrir menú'));
      document.documentElement.classList.toggle('sin-scroll', si);
      document.body.classList.toggle('sin-scroll', si);
    }
    btn.addEventListener('click', function () { abrir(nav.hidden); });
    nav.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) abrir(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !nav.hidden) { abrir(false); btn.focus(); }
    });
  }

  // Aparición suave de bloques al hacer scroll (si el navegador lo permite).
  var observador = null;
  function observar(el) { if (observador) observador.observe(el); }
  function revelar() {
    var reducir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window) || reducir || !$('#inicio')) return;
    document.documentElement.classList.add('js-revelar');
    observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); observador.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('.seccion__cabeza, .sobre__cabeza, .sobre__cuerpo, .contacto__texto, .iconos-contacto, .revelar').forEach(function (el) {
      el.classList.add('revelar');
      observar(el);
    });
  }

  // Textos fijos de las páginas (HTML): se traducen los que están en js/textos.js.
  function traducirPagina() {
    if (IDIOMA === 'es') return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode && n.parentNode.nodeName;
        return p === 'SCRIPT' || p === 'STYLE' || !n.nodeValue.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodos = [];
    while (w.nextNode()) nodos.push(w.currentNode);
    nodos.forEach(function (n) {
      var t = n.nodeValue.trim(), tr = T(t);
      if (tr !== t) n.nodeValue = n.nodeValue.replace(t, tr);
    });
    ['aria-label', 'alt', 'title', 'placeholder'].forEach(function (a) {
      document.querySelectorAll('body [' + a + ']').forEach(function (el) { el.setAttribute(a, T(el.getAttribute(a))); });
    });
    document.title = T(document.title);
    document.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"]').forEach(function (m) {
      m.setAttribute('content', T(m.getAttribute('content')));
    });
  }

  // Idioma (ES · EN · PT) arriba en todas las páginas; y modo claro/oscuro en el inicio, la ficha y el filtro.
  function ajustes() {
    var P = window.PREFERENCIAS;
    if (!P) return;
    if ($('#ajustes')) $('#ajustes').hidden = false;
    document.querySelectorAll('[data-idioma]').forEach(function (b) {
      var activo = b.getAttribute('data-idioma') === IDIOMA;
      b.setAttribute('aria-pressed', String(activo));
      b.addEventListener('click', function () { P.cambiarIdioma(b.getAttribute('data-idioma')); });
    });
    var tema = $('#btnTema');
    if (!tema) return;
    function pintarTema() {
      var oscuro = P.tema() === 'oscuro';
      tema.setAttribute('aria-pressed', String(oscuro));
      tema.setAttribute('aria-label', T(oscuro ? 'Activar modo claro' : 'Activar modo oscuro'));
    }
    tema.addEventListener('click', function () { P.cambiarTema(); pintarTema(); });
    pintarTema();
  }

  /* ------------------------------------------------------------------
     Inicio
     ------------------------------------------------------------------ */
  traducirPagina();
  ajustes();
  textosConfig();
  pie();

  // Página de inicio (landing)
  datosPersonales();
  menu();
  revelar();
  if ($('#listaPropiedades')) cargarPropiedades();

  // Página de detalle de una propiedad
  if ($('#detalle')) paginaPropiedad();

  // Página del filtro
  if ($('#paso')) {
    $('#btnAtras').addEventListener('click', atras);
    if (puedeHistorial) {
      history.replaceState({ pacher: 0 }, '');
      window.addEventListener('popstate', alVolverEnHistorial);
    }
    // Si se llega desde una tarjeta de servicio (filtro.html?op=comprar),
    // la operación ya queda elegida y se arranca en la pregunta siguiente.
    var opInicial = new URLSearchParams(location.search).get('op');
    if ((C.operaciones || []).some(function (o) { return o.id === opInicial; })) {
      R.operacion = opInicial;
      visitados.operacion = true;
      entradaDirecta = true;
      // Arranca directo en la segunda pregunta, sin dejar la de operación en el
      // historial: el "atrás" del navegador también vuelve al inicio.
      actual = recorrido()[1].id;
      pila = [actual];
      render(true);
    } else {
      render(true);
    }
  }

  // Solo para pruebas automáticas: permite leer el mensaje armado.
  window.__pacher = { mensaje: mensaje, respuestas: R, escala: escala, T: T, enPalabras: montoEnPalabras };
})();
