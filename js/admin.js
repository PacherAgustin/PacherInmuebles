/* =========================================================================
   Panel privado (admin.html): cargar, editar, ocultar y borrar propiedades.

   Cómo funciona, sin servidor:
   - Al guardar, el panel sube las fotos y el archivo propiedades.json al
     repositorio de GitHub de la web, en un solo cambio. GitHub Pages vuelve
     a publicar la web sola en 1 o 2 minutos.
   - Para escribir en GitHub hace falta una llave (token). Se guarda SOLO en
     este celular (localStorage), CIFRADA con la contraseña del panel
     (PBKDF2 + AES-GCM). No se sube al repositorio: como el repositorio es
     público, nadie puede descargarla para intentar adivinar la contraseña.
     La contraseña no se guarda en ningún lado.
   ========================================================================= */
(function () {
  'use strict';

  var C = window.CONFIG || {};
  var REPO = C.repositorio || 'PacherAgustin/PacherInmuebles';
  var RAMA = C.rama || 'main';
  var API = 'https://api.github.com/repos/' + REPO;
  var ITERACIONES = 600000;
  var MAX_FOTO = 1600;            // lado mayor de cada foto, en píxeles
  var MAX_PDF = 20 * 1024 * 1024; // 20 MB

  var token = null;
  var propiedades = [];
  var ocultas = []; // secciones ocultas (secciones.json)
  var editando = null;      // índice en propiedades, o -1 si es nueva
  var fotos = [];           // [{ path } | { b64, url }]
  var brochure = null;      // { path } | { url } | { archivo }
  var sucio = false;
  var modoConfig = 'inicial';

  /* ---------------------------- utilidades ---------------------------- */
  function $(sel, el) { return (el || document).querySelector(sel); }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) agregar(el, arguments[i]);
    return el;
  }
  function agregar(el, x) {
    if (x == null || x === false) return;
    if (Array.isArray(x)) { x.forEach(function (y) { agregar(el, y); }); return; }
    el.append(x.nodeType ? x : document.createTextNode(String(x)));
  }
  function lista(v) { return v ? (Array.isArray(v) ? v : [v]).filter(Boolean) : []; }
  function soloDigitos(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function miles(d) { d = soloDigitos(d).replace(/^0+(?=\d)/, ''); return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function slug(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'propiedad';
  }
  function idDe(x) { return x.id ? String(x.id) : slug(x.titulo); }
  function esDisponible(v) {
    if (v === true) return true;
    var s = String(v == null ? '' : v).trim().toLowerCase();
    return s === 'sí' || s === 'si' || s === 'true' || s === 'disponible';
  }
  function esLocal(p) { return /^img\/propiedades\//.test(String(p || '')); }
  function urlRaw(p) { return 'https://raw.githubusercontent.com/' + REPO + '/' + RAMA + '/' + p; }

  function b64DeBytes(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function bytesDeB64(b64) {
    var s = atob(b64), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function b64DeTexto(t) { return b64DeBytes(new TextEncoder().encode(t)); }
  function b64DeArchivo(blob) {
    return new Promise(function (ok, mal) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
      r.onerror = function () { mal(new Error('No se pudo leer el archivo.')); };
      r.readAsDataURL(blob);
    });
  }

  var temporizador;
  function aviso(texto) {
    var el = $('#aviso');
    el.textContent = texto;
    el.classList.add('aviso--visible');
    clearTimeout(temporizador);
    temporizador = setTimeout(function () { el.classList.remove('aviso--visible'); }, 3200);
  }

  function mostrar(id) {
    ['vistaIngreso', 'vistaConfig', 'vistaLista', 'vistaEditor'].forEach(function (v) { $('#' + v).hidden = v !== id; });
    window.scrollTo(0, 0);
  }
  function ocupar(texto) { $('#cargandoTexto').textContent = texto || 'Guardando…'; $('#cargando').hidden = false; }
  function desocupar() { $('#cargando').hidden = true; }

  /* ----------------------------- cifrado ------------------------------ */
  function derivar(clave, sal, iteraciones) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: iteraciones, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      });
  }
  function cifrar(texto, clave) {
    var sal = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return derivar(clave, sal, ITERACIONES).then(function (k) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(texto));
    }).then(function (datos) {
      return { version: 1, metodo: 'PBKDF2-SHA256 + AES-GCM', iteraciones: ITERACIONES, sal: b64DeBytes(sal), iv: b64DeBytes(iv), datos: b64DeBytes(new Uint8Array(datos)) };
    });
  }
  function descifrar(acceso, clave) {
    return derivar(clave, bytesDeB64(acceso.sal), acceso.iteraciones || ITERACIONES).then(function (k) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytesDeB64(acceso.iv) }, k, bytesDeB64(acceso.datos));
    }).then(function (t) { return new TextDecoder().decode(t); });
  }

  // La llave cifrada vive solo en este celular.
  var LLAVE_LOCAL = 'pacherAcceso';
  function leerAcceso() {
    try {
      var t = localStorage.getItem(LLAVE_LOCAL);
      return Promise.resolve(t ? JSON.parse(t) : null);
    } catch (e) { return Promise.resolve(null); }
  }
  function guardarAcceso(acceso) {
    try { localStorage.setItem(LLAVE_LOCAL, JSON.stringify(acceso)); }
    catch (e) { throw new Error('No se pudo guardar en este celular. Si estás en modo privado, abrí la página en una pestaña normal.'); }
    // Pide que el navegador no borre la llave para liberar espacio.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }
  function hayAccesoLocal() {
    try { return !!localStorage.getItem(LLAVE_LOCAL); } catch (e) { return false; }
  }
  // Abierto desde el ícono de la pantalla de inicio (app aparte)
  function esApp() {
    return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  }
  function borrarAcceso() {
    try { localStorage.removeItem(LLAVE_LOCAL); } catch (e) { /* nada */ }
  }

  /* ------------------------------ GitHub ------------------------------ */
  function errorGitHub(estado, detalle) {
    var textos = {
      401: 'La llave de GitHub venció o no es válida.',
      403: 'La llave de GitHub no tiene permiso para guardar (necesita "Contents: Read and write").',
      404: 'La llave de GitHub no tiene acceso al repositorio ' + REPO + '.',
      409: 'GitHub rechazó el cambio porque la web cambió mientras guardabas. Probá de nuevo.',
      422: 'GitHub rechazó el cambio. Probá de nuevo.'
    };
    var e = new Error(textos[estado] || ('GitHub respondió con un error (' + estado + '). Probá de nuevo en un rato.'));
    e.estado = estado;
    e.detalle = detalle;
    return e;
  }

  function gh(ruta, op) {
    op = op || {};
    var headers = { Authorization: 'Bearer ' + token, Accept: op.accept || 'application/vnd.github+json' };
    if (op.cuerpo) headers['Content-Type'] = 'application/json';
    return fetch(API + ruta, {
      method: op.metodo || 'GET', headers: headers, cache: 'no-store',
      body: op.cuerpo ? JSON.stringify(op.cuerpo) : undefined
    }).catch(function () {
      throw new Error('No hay conexión con GitHub. Revisá internet y probá de nuevo.');
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) { throw errorGitHub(r.status, t); });
      }
      if (op.texto) return r.text();
      return r.status === 204 ? null : r.json();
    });
  }

  function leerSeccionesGH() {
    return gh('/contents/secciones.json?ref=' + RAMA, { accept: 'application/vnd.github.raw+json', texto: true })
      .then(function (t) {
        var d = JSON.parse(t || '{}');
        return Array.isArray(d && d.ocultas) ? d.ocultas : [];
      }, function (e) { if (e.estado === 404) return []; throw e; });
  }

  function leerPropiedadesGH() {
    return gh('/contents/propiedades.json?ref=' + RAMA, { accept: 'application/vnd.github.raw+json', texto: true })
      .then(function (t) {
        var datos = JSON.parse(t || '[]');
        return Array.isArray(datos) ? datos : (datos && datos.propiedades) || [];
      }, function (e) { if (e.estado === 404) return []; throw e; });
  }

  /* Publica varios archivos en un solo cambio (commit) sobre la rama main.
     cambios: [{ path, b64 }] para crear/actualizar o [{ path, borrar: true }]. */
  function publicar(mensaje, cambios, progreso) {
    var intento = 0;
    function una() {
      var base, arbolBase, existentes = null;
      return gh('/git/ref/heads/' + RAMA).then(function (ref) {
        base = ref.object.sha;
        return gh('/git/commits/' + base);
      }).then(function (commit) {
        arbolBase = commit.tree.sha;
        if (!cambios.some(function (c) { return c.borrar; })) return null;
        return gh('/git/trees/' + arbolBase + '?recursive=1').then(function (t) {
          existentes = {};
          (t.tree || []).forEach(function (x) { existentes[x.path] = true; });
        });
      }).then(function () {
        var subir = cambios.filter(function (c) { return !c.borrar && !c.sha; });
        var hechos = 0;
        return subir.reduce(function (p, c) {
          return p.then(function () {
            if (progreso) progreso(c, ++hechos, subir.length);
            return gh('/git/blobs', { metodo: 'POST', cuerpo: { content: c.b64, encoding: 'base64' } })
              .then(function (blob) { c.sha = blob.sha; });
          });
        }, Promise.resolve());
      }).then(function () {
        var entradas = [];
        cambios.forEach(function (c) {
          if (c.borrar) {
            if (existentes && existentes[c.path]) entradas.push({ path: c.path, mode: '100644', type: 'blob', sha: null });
          } else {
            entradas.push({ path: c.path, mode: '100644', type: 'blob', sha: c.sha });
          }
        });
        if (progreso) progreso(null);
        return gh('/git/trees', { metodo: 'POST', cuerpo: { base_tree: arbolBase, tree: entradas } });
      }).then(function (arbol) {
        return gh('/git/commits', { metodo: 'POST', cuerpo: { message: mensaje, tree: arbol.sha, parents: [base] } });
      }).then(function (commit) {
        return gh('/git/refs/heads/' + RAMA, { metodo: 'PATCH', cuerpo: { sha: commit.sha } }).then(function () { return commit.sha; });
      }).catch(function (e) {
        // Si la rama cambió en el medio, se reintenta una vez sobre la versión nueva.
        if ((e.estado === 422 || e.estado === 409) && intento++ === 0) return una();
        throw e;
      });
    }
    return una();
  }

  // Antes de guardar se lee la lista más nueva de GitHub y se aplican solo los
  // cambios hechos acá. Así, si el panel quedó abierto con una copia vieja, no
  // pisa lo que se cambió mientras tanto (por ejemplo, planos recién subidos).
  function fusionar(base, mia, deEllos) {
    var txt = function (v) { return JSON.stringify(v); };
    var porId = function (L, id) { for (var i = 0; i < L.length; i++) if (idDe(L[i]) === id) return L[i]; return null; };
    var mismoLargo = mia.length === base.length;
    var usadas = {};
    var lista = mia.map(function (m, i) {
      var b = porId(base, idDe(m)) || (mismoLargo ? base[i] : null);
      if (!b) return m;
      usadas[idDe(b)] = true;
      var e = porId(deEllos, idDe(b));
      if (!e) return m;
      var o = {};
      Object.keys(Object.assign({}, b, m, e)).forEach(function (k) {
        var v = txt(m[k]) !== txt(b[k]) ? m[k] : e[k];
        if (v !== undefined) o[k] = v;
      });
      return o;
    });
    base.forEach(function (b) { if (porId(mia, idDe(b))) usadas[idDe(b)] = true; });
    deEllos.forEach(function (e) {
      var id = idDe(e);
      if (!porId(base, id) && !usadas[id] && !porId(lista, id)) lista.push(e);
    });
    return lista;
  }
  function guardarLista(nueva, mensaje, extras, progreso) {
    var final;
    return leerPropiedadesGH().then(function (deEllos) {
      final = fusionar(propiedades, nueva, deEllos);
      var cambios = (extras || []).concat([{ path: 'propiedades.json', b64: b64DeTexto(JSON.stringify(final, null, 2) + '\n') }]);
      return publicar(mensaje, cambios, progreso);
    }).then(function () { propiedades = final; });
  }

  // Ejecuta una acción que guarda, con pantalla de espera y manejo de errores.
  function ejecutar(texto, accion) {
    ocupar(texto);
    return accion().then(function (r) { desocupar(); return r; }, function (e) {
      desocupar();
      if (e.estado === 401) { salirConLlaveVencida(); throw e; }
      alert(e.message || 'No se pudo guardar. Probá de nuevo.');
      throw e;
    });
  }

  /* ------------------------------ ingreso ----------------------------- */
  function entrar() {
    ocupar('Cargando tus propiedades…');
    return gh('').then(function () {
      return Promise.all([leerPropiedadesGH(), leerSeccionesGH()]);
    }).then(function (r) {
      propiedades = r[0];
      ocultas = r[1];
      desocupar();
      $('#btnSalir').hidden = false;
      pintarLista();
      mostrar('vistaLista');
    }).catch(function (e) {
      desocupar();
      if (e.estado === 401 || e.estado === 404) { salirConLlaveVencida(e.message); return; }
      mostrar('vistaIngreso');
      $('#errorIngreso').textContent = e.message;
    });
  }

  function salirConLlaveVencida(texto) {
    token = null;
    sessionStorage.removeItem('pacherLlave');
    abrirConfig('cambiar', (texto || 'La llave de GitHub venció o no es válida.') + ' Cargá una nueva para seguir.');
  }

  function abrirConfig(modo, texto) {
    // Sin llave guardada en este celular no hay nada que "cambiar": se activa de cero.
    if (modo === 'cambiar' && !hayAccesoLocal()) modo = 'inicial';
    modoConfig = modo;
    $('#consejoInicio').hidden = modo !== 'inicial' || esApp();
    var cambiar = modo === 'cambiar';
    $('#configTitulo').textContent = cambiar ? 'Cambiar la llave de GitHub' : 'Activar el panel';
    $('#configTexto').textContent = texto || (cambiar
      ? 'Ingresá tu contraseña y pegá la nueva llave (token) de GitHub.'
      : 'Se hace una sola vez en este celular. Elegí la contraseña del panel y pegá la llave (token) de GitHub. La llave queda guardada solo en este celular, cifrada con tu contraseña: no se sube a internet.');
    $('#claveNueva').previousElementSibling.textContent = cambiar ? 'Contraseña del panel' : 'Elegí la contraseña del panel';
    $('#claveNueva').setAttribute('autocomplete', cambiar ? 'current-password' : 'new-password');
    $('#claveRepetida').closest('.campo').hidden = cambiar;
    $('#errorConfig').textContent = '';
    $('#formConfig').reset();
    $('#btnSalir').hidden = true;
    mostrar('vistaConfig');
  }

  function alIngresar(e) {
    e.preventDefault();
    var clave = $('#clave').value;
    var error = $('#errorIngreso');
    error.textContent = '';
    if (!clave) { error.textContent = 'Escribí la contraseña.'; return; }
    ocupar('Verificando…');
    leerAcceso().then(function (acceso) {
      if (!acceso) { desocupar(); abrirConfig('inicial'); return; }
      return descifrar(acceso, clave).then(function (t) {
        token = t;
        sessionStorage.setItem('pacherLlave', t);
        $('#clave').value = '';
        desocupar();
        return entrar();
      }, function () {
        desocupar();
        error.textContent = 'Contraseña incorrecta.';
        $('#clave').select();
      });
    }).catch(function () {
      desocupar();
      error.textContent = 'No se pudo conectar. Revisá internet y probá de nuevo.';
    });
  }

  function alConfigurar(e) {
    e.preventDefault();
    var error = $('#errorConfig');
    var clave = $('#claveNueva').value;
    var nuevoToken = $('#token').value.trim();
    error.textContent = '';
    if (modoConfig === 'inicial') {
      if (clave.length < 8) { error.textContent = 'La contraseña tiene que tener al menos 8 caracteres.'; return; }
      if (clave !== $('#claveRepetida').value) { error.textContent = 'Las contraseñas no coinciden.'; return; }
    } else if (!clave) { error.textContent = 'Escribí tu contraseña.'; return; }
    if (!/^(github_pat_|ghp_)\w{20,}$/.test(nuevoToken)) { error.textContent = 'Pegá la llave completa (empieza con github_pat_).'; return; }

    ocupar('Verificando la llave…');
    var verificar = modoConfig === 'cambiar'
      ? leerAcceso().then(function (acc) { return acc ? descifrar(acc, clave).catch(function () { throw new Error('Contraseña incorrecta.'); }) : null; })
      : leerAcceso().then(function (acc) { if (acc) throw new Error('El panel ya está activado en este celular. Ingresá con tu contraseña.'); });
    verificar.then(function () {
      token = nuevoToken;
      return gh('');
    }).then(function () {
      return cifrar(nuevoToken, clave);
    }).then(function (acceso) {
      guardarAcceso(acceso);
    }).then(function () {
      sessionStorage.setItem('pacherLlave', nuevoToken);
      $('#formConfig').reset();
      desocupar();
      return entrar();
    }).catch(function (err) {
      desocupar();
      token = null;
      error.textContent = err.message;
      if (err.message === 'El panel ya está activado en este celular. Ingresá con tu contraseña.') mostrar('vistaIngreso');
    });
  }

  /* ------------------------------- lista ------------------------------ */
  function miniatura(src) {
    var img = h('img', { src: src, alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', function () {
      if (esLocal(src) && img.src.indexOf('raw.githubusercontent.com') === -1) img.src = urlRaw(src);
      else img.remove();
    });
    return img;
  }

  // Textos cargados que todavía no tienen inglés y portugués en js/textos.js:
  // en esos idiomas la web los muestra en español.
  function sinTraducir(x) {
    var dic = window.TEXTOS || {};
    var todos = [].concat(lista(x.descripcion), lista(x.formaDePago), lista(x.cercaDe), lista(x.amenities));
    return todos.map(String).filter(function (t, i, a) { return t.trim() && !dic[t] && a.indexOf(t) === i; });
  }
  function avisoTraduccion(x) {
    var faltan = sinTraducir(x);
    if (!faltan.length || !window.TEXTOS) return null;
    var copiar = h('button', { type: 'button', class: 'adm-boton', onclick: function () {
      var texto = faltan.join('\n\n');
      var listo = function () { aviso('Textos copiados'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(listo, function () { aviso('No se pudo copiar. Mantené apretado el texto para copiarlo.'); });
      else aviso('Mantené apretado el texto para copiarlo.');
    } }, 'Copiar textos');
    return h('details', { class: 'adm-traducir' },
      h('summary', {}, faltan.length === 1 ? '1 texto sin traducir' : faltan.length + ' textos sin traducir'),
      h('p', {}, 'En inglés y portugués estos textos se ven en español. Copialos y mandáselos a Claude para que agregue la traducción.'),
      h('ul', {}, faltan.map(function (t) { return h('li', {}, t); })),
      copiar);
  }

  function pintarLista(mensajeOk, id) {
    var ul = $('#listaAdmin');
    ul.innerHTML = '';
    propiedades.forEach(function (x, i) {
      var visible = esDisponible(x.disponible);
      var foto = lista(x.foto)[0] || lista(x.fotos)[0];
      ul.append(h('li', { class: 'adm-item' + (visible ? '' : ' adm-item--oculta') },
        h('div', { class: 'adm-item__foto' }, foto ? miniatura(foto) : null),
        h('div', { class: 'adm-item__datos' },
          h('p', { class: 'adm-item__titulo' }, x.titulo || 'Sin nombre'),
          h('p', { class: 'adm-item__meta' }, [nombreCategoria(x), x.zona].filter(Boolean).join(' · ') || ' '),
          h('span', { class: 'adm-estado' + (visible ? '' : ' adm-estado--oculta') }, visible ? 'Visible' : 'Oculta'),
          avisoTraduccion(x)),
        h('div', { class: 'adm-item__acciones' },
          h('button', { type: 'button', class: 'adm-boton adm-boton--principal', onclick: function () { abrirEditor(i); } }, 'Editar'),
          h('button', { type: 'button', class: 'adm-boton adm-boton--flecha', 'aria-label': 'Subir', disabled: i === 0, onclick: function () { mover(i, -1); } }, '↑'),
          h('button', { type: 'button', class: 'adm-boton adm-boton--flecha', 'aria-label': 'Bajar', disabled: i === propiedades.length - 1, onclick: function () { mover(i, 1); } }, '↓'),
          h('button', { type: 'button', class: 'adm-boton', onclick: function () { alternarVisible(i); } }, visible ? 'Ocultar' : 'Mostrar'),
          h('button', { type: 'button', class: 'adm-boton adm-boton--peligro', onclick: function () { eliminar(i); } }, 'Eliminar'))));
    });
    $('#listaVacia').hidden = propiedades.length > 0;
    pintarSecciones();
    var ok = $('#avisoOk');
    ok.innerHTML = '';
    if (mensajeOk) {
      ok.append(mensajeOk);
      ok.hidden = false;
    } else ok.hidden = true;
  }

  // Secciones con propiedades (y las ocultas), con botón para ocultar o mostrar.
  function pintarSecciones() {
    var ul = $('#listaSecciones');
    ul.innerHTML = '';
    var hay = 0;
    K.secciones().forEach(function (sec) {
      var suyas = propiedades.filter(function (x) { var s = K.seccionDe(x); return s && s.id === sec.id; });
      var oculta = ocultas.indexOf(sec.id) !== -1;
      if (!suyas.length && !oculta) return;
      hay++;
      var visibles = suyas.filter(function (x) { return esDisponible(x.disponible); }).length;
      ul.append(h('li', { class: 'adm-seccion' + (oculta ? ' adm-seccion--oculta' : '') },
        h('div', { class: 'adm-seccion__datos' },
          h('p', { class: 'adm-seccion__nombre' }, sec.nombre),
          h('p', { class: 'adm-seccion__meta' }, oculta ? 'Oculta en la web' : (visibles === 1 ? '1 propiedad visible' : visibles + ' propiedades visibles'))),
        h('button', { type: 'button', class: 'adm-boton', 'data-seccion': sec.id, onclick: function () { alternarSeccion(sec.id); } }, oculta ? 'Mostrar' : 'Ocultar')));
    });
    $('#bloqueSecciones').hidden = !hay;
  }

  function alternarSeccion(id) {
    var nuevas = ocultas.indexOf(id) === -1 ? ocultas.concat([id]) : ocultas.filter(function (s) { return s !== id; });
    var sec = K.secciones().filter(function (s) { return s.id === id; })[0];
    var nombre = sec ? sec.nombre : id;
    var ocultar = nuevas.indexOf(id) !== -1;
    ejecutar('Guardando…', function () {
      return publicar((ocultar ? 'Oculta' : 'Muestra') + ' la sección: ' + nombre,
        [{ path: 'secciones.json', b64: b64DeTexto(JSON.stringify({ ocultas: nuevas }, null, 2) + '\n') }]);
    }).then(function () {
      ocultas = nuevas;
      pintarLista('«' + nombre + '» ' + (ocultar ? 'quedó oculta' : 'vuelve a verse') + ' en la web. El cambio se ve en 1 o 2 minutos.');
    }, function () {});
  }

  function mover(i, d) {
    var nueva = propiedades.slice();
    var x = nueva.splice(i, 1)[0];
    nueva.splice(i + d, 0, x);
    ejecutar('Guardando el orden…', function () { return guardarLista(nueva, 'Cambia el orden de las propiedades'); })
      .then(function () { pintarLista('Orden guardado. Se ve en la web en 1 o 2 minutos.'); }, function () {});
  }

  function alternarVisible(i) {
    var nueva = propiedades.slice();
    var x = Object.assign({}, nueva[i]);
    var mostrarla = !esDisponible(x.disponible);
    x.disponible = mostrarla ? 'sí' : 'no';
    nueva[i] = x;
    ejecutar('Guardando…', function () { return guardarLista(nueva, (mostrarla ? 'Muestra' : 'Oculta') + ' propiedad: ' + (x.titulo || '')); })
      .then(function () { pintarLista(mostrarla ? '«' + x.titulo + '» vuelve a verse en la web.' : '«' + x.titulo + '» quedó oculta. No se borró: la podés mostrar cuando quieras.'); }, function () {});
  }

  function eliminar(i) {
    var x = propiedades[i];
    if (!confirm('¿Eliminar «' + (x.titulo || 'esta propiedad') + '»? Se borra de la web junto con sus fotos. Si solo querés sacarla un tiempo, usá "Ocultar".')) return;
    var nueva = propiedades.slice();
    nueva.splice(i, 1);
    var planos = [];
    lista(x.planos).forEach(function (p) { planos.push(p.imagen); lista(p.zonas).forEach(function (z) { planos.push(z.plano, z.nitido && z.nitido.imagen); }); });
    var borrar = lista(x.foto).concat(lista(x.fotos), lista(x.brochure), planos.filter(Boolean))
      .filter(function (p, n, a) { return a.indexOf(p) === n; }).filter(esLocal)
      .map(function (p) { return { path: p, borrar: true }; });
    ejecutar('Eliminando…', function () { return guardarLista(nueva, 'Elimina propiedad: ' + (x.titulo || ''), borrar); })
      .then(function () { pintarLista('«' + x.titulo + '» se eliminó.'); }, function () {});
  }

  /* ------------------------------ editor ------------------------------ */
  var ETAPAS = ['Pre-lanzamiento', 'Lanzamiento', 'En construcción', 'Entrega inmediata', 'Terminado'];
  var APTITUDES = ['Ganadera', 'Agrícola', 'Mixta', 'Forestal'];

  /* Tipo y estado (config.js y js/categorias.js). Según lo elegido, el editor
     muestra solo los datos que tienen sentido: un terreno no tiene fecha de
     entrega ni pisos; las fechas de obra se piden si todavía no está terminada. */
  var K = window.CATEGORIAS;
  var CATEGORIAS = K.categorias;
  var categoriaDe = K.categoriaDe;
  function grupoCat(id) { var c = K.categoria(id); return c ? c.grupo : ''; }
  var REGLAS = {
    estado: function (c) { var k = K.categoria(c); return !!(k && k.conEstado); },
    obra: function (c, e) { var k = K.categoria(c), x = K.estado(e); return !!(k && k.conEstado && x && x.obra); },
    etapa: function (c, e) { return c === 'departamentos' || REGLAS.obra(c, e); },
    responsables: function (c, e) { return c === 'departamentos' || REGLAS.obra(c, e); },
    pisos: function (c) { return c === 'departamentos' || c === 'oficinas'; },
    // Casas: cuántas cocheras tiene. Departamentos, oficinas y locales: si se
    // venden aparte, si vienen incluidas en el precio o si no hay.
    cocheras: function (c) { return grupoCat(c) === 'vivienda'; },
    cocherasVenta: function (c) { return !!c && c !== 'terrenos' && c !== 'estancias' && grupoCat(c) !== 'vivienda'; },
    vivienda: function (c) { return grupoCat(c) === 'vivienda'; },
    superficie: function (c) { var g = grupoCat(c); return g === 'terreno' || g === 'campo' || g === 'comercial'; },
    medidas: function (c) { return c === 'terrenos'; },
    aptitud: function (c) { return c === 'estancias'; },
    todas: function (c) { return !!c; }
  };
  function nombreCategoria(x) { var s = K.seccionDe(x); return s ? s.nombre : ''; }
  function tipoCategoria(id) { var c = K.categoria(id); return c ? c.tipo : ''; }
  function solo(regla, el) { el.setAttribute('data-regla', regla); return el; }

  // Muestra u oculta los datos según el tipo y el estado elegidos.
  function aplicarCategoria() {
    var cat = $('#f-categoria') ? $('#f-categoria').value : '';
    var est = $('#f-estado') ? $('#f-estado').value : '';
    document.querySelectorAll('#formPropiedad [data-regla]').forEach(function (el) {
      el.hidden = !REGLAS[el.getAttribute('data-regla')](cat, est);
    });
    var g = grupoCat(cat);
    var sup = $('#campoSuperficie .campo__etiqueta');
    if (sup) sup.textContent = g === 'campo' ? 'Superficie (hectáreas)' : 'Superficie (m²)';
    var amen = $('#campoAmenities .campo__etiqueta');
    if (amen) amen.textContent = ({ edificio: 'Amenities', vivienda: 'Comodidades', campo: 'Mejoras' }[g] || 'Características') + ' (uno por línea)';
    var uni = $('#campoUnidades .campo__etiqueta');
    if (uni) uni.textContent = g === 'terreno' ? 'Unidades (lotes)' : 'Unidades';
    $('#datosVacios').hidden = !!cat;
    // Dónde va a aparecer en la web
    var donde = $('#seccionElegida');
    if (donde) {
      var s = cat ? K.seccionDe({ categoria: cat, estado: est, titulo: '-' }) : null;
      donde.textContent = s && (est || !REGLAS.estado(cat)) ? 'En la web aparece en: «' + s.nombre + '».' : '';
    }
  }
  var ZONAS = Object.keys(C.zonas || {}).reduce(function (a, k) { return a.concat(C.zonas[k]); }, []);

  function datalist(id, valores) {
    return h('datalist', { id: id }, valores.map(function (v) { return h('option', { value: v }); }));
  }
  function grupo(titulo, ayuda) {
    var g = h('section', { class: 'adm-grupo' }, h('h2', { class: 'adm-grupo__titulo' }, titulo));
    if (ayuda) g.append(h('p', { class: 'adm-ayuda' }, ayuda));
    return g;
  }
  function campo(etiqueta, control, ayuda) {
    return h('label', { class: 'campo' }, h('span', { class: 'campo__etiqueta' }, etiqueta), control,
      ayuda ? h('span', { class: 'adm-ayuda' }, ayuda) : null);
  }
  function texto(nombre, valor, extra) {
    return h('input', Object.assign({ class: 'entrada', type: 'text', name: nombre, id: 'f-' + nombre, value: valor == null ? '' : String(valor), autocomplete: 'off' }, extra || {}));
  }
  function area(nombre, valor, filas, extra) {
    var t = h('textarea', Object.assign({ class: 'entrada', name: nombre, id: 'f-' + nombre, rows: String(filas || 4) }, extra || {}));
    t.value = valor || '';
    return t;
  }
  function casilla(nombre, marcada, etiqueta) {
    return h('label', { class: 'interruptor' }, h('input', { type: 'checkbox', name: nombre, id: 'f-' + nombre, checked: marcada }), etiqueta);
  }
  function selector(nombre, opciones, valor) {
    var s = h('select', { class: 'entrada', name: nombre, id: 'f-' + nombre },
      opciones.map(function (o) { return h('option', { value: o }, o); }));
    if (valor && opciones.indexOf(valor) === -1) s.append(h('option', { value: valor }, valor));
    s.value = valor || opciones[0];
    return s;
  }
  var MODOS_COCHERA = { venta: 'Disponibles a la venta', incluida: 'Incluidas en el precio', no: 'No disponibles' };
  function selectorCocheras(valor) {
    var s = h('select', { class: 'entrada', name: 'cocherasVenta', id: 'f-cocherasVenta' },
      h('option', { value: '' }, 'No mostrar'),
      Object.keys(MODOS_COCHERA).map(function (k) { return h('option', { value: k }, MODOS_COCHERA[k]); }));
    s.value = MODOS_COCHERA[valor] ? valor : '';
    var precio = function () { var p = $('#f-precioCochera'); if (p) p.closest('.campo').hidden = s.value !== 'venta'; };
    s.addEventListener('change', precio);
    setTimeout(precio, 0);
    return s;
  }
  function campoPrecio(nombre, valor) {
    var i = texto(nombre, soloDigitos(valor) ? miles(valor) : '', { inputmode: 'numeric', placeholder: 'Ej.: 95.000' });
    i.addEventListener('input', function () { i.value = miles(i.value); });
    return i;
  }
  // Fechas: el calendario usa "2027-03-15". También entiende "15/03/2027",
  // que es como se cargaban antes a mano.
  function aIso(valor) {
    var t = String(valor == null ? '' : valor).trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    var a, me, d;
    if (m) { a = +m[1]; me = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(t))) { d = +m[1]; me = +m[2]; a = +m[3]; }
    else return '';
    var f = new Date(Date.UTC(a, me - 1, d));
    if (f.getUTCFullYear() !== a || f.getUTCMonth() !== me - 1 || f.getUTCDate() !== d) return '';
    return a + '-' + (me < 10 ? '0' : '') + me + '-' + (d < 10 ? '0' : '') + d;
  }
  function campoFecha(nombre, etiqueta, valor) {
    var iso = aIso(valor);
    // Lo que se había escrito como texto ("Julio 2027") no se pierde: queda
    // guardado hasta que se elija una fecha o se toque "Borrar fecha".
    var anterior = valor && !iso ? String(valor).trim() : '';
    var entrada = h('input', { class: 'entrada', type: 'date', name: nombre, id: 'f-' + nombre, value: iso, 'data-anterior': anterior });
    var nota = h('p', { class: 'adm-fecha__anterior' }, 'Estaba cargada como «' + anterior + '». Queda así hasta que elijas una fecha en el calendario.');
    var borrar = h('button', { type: 'button', class: 'adm-link adm-link--peligro', 'aria-label': 'Borrar fecha de ' + etiqueta.toLowerCase() }, 'Borrar fecha');
    function pintar() {
      var previa = entrada.getAttribute('data-anterior');
      nota.hidden = !previa || !!entrada.value;
      borrar.hidden = !entrada.value && !previa;
    }
    borrar.addEventListener('click', function () {
      entrada.value = '';
      entrada.setAttribute('data-anterior', '');
      sucio = true;
      pintar();
    });
    entrada.addEventListener('input', pintar);
    entrada.addEventListener('change', pintar);
    pintar();
    return h('div', { class: 'campo adm-fecha' },
      h('label', { class: 'campo__etiqueta', for: 'f-' + nombre }, etiqueta),
      entrada,
      h('div', { class: 'adm-fecha__pie' }, h('span', { class: 'adm-ayuda' }, 'Tocá para elegirla en el calendario.'), borrar),
      nota);
  }
  function fecha(nombre) {
    var el = $('#f-' + nombre);
    if (!el || oculto(el)) return '';
    return aIso(el.value) || el.getAttribute('data-anterior') || '';
  }
  // Un dato oculto por la categoría no se guarda.
  function oculto(el) { var c = el.closest('[data-regla]'); return !!(c && c.hidden); }
  function v(nombre) { var el = $('#f-' + nombre); return el && !oculto(el) ? sinInvisibles(el.value).trim() : ''; }
  function marcado(nombre) { var el = $('#f-' + nombre); return !!(el && el.checked); }
  // Caracteres invisibles que a veces vienen al copiar y pegar desde el celular
  function sinInvisibles(t) { return String(t == null ? '' : t).replace(/[\u200B-\u200D\u2060\uFEFF]/g, ''); }
  function lineas(t) { return sinInvisibles(t).split('\n').map(function (s) { return s.trim(); }).filter(Boolean); }
  function parrafos(t) { return sinInvisibles(t).split(/\n\s*\n/).map(function (s) { return s.replace(/\s*\n\s*/g, ' ').trim(); }).filter(Boolean); }

  function abrirEditor(i) {
    editando = i;
    var x = i === -1 ? { disponible: 'sí', desde: true, moneda: 'USD', operacion: 'Venta' } : propiedades[i];
    fotos = lista(x.foto).concat(lista(x.fotos)).filter(function (p, n, a) { return a.indexOf(p) === n; })
      .map(function (p) { return { path: p }; });
    brochure = x.brochure ? (esLocal(x.brochure) ? { path: x.brochure } : { url: x.brochure }) : null;
    $('#editorKicker').textContent = i === -1 ? 'Nueva propiedad' : 'Editar propiedad';
    $('#editorTitulo').textContent = i === -1 ? 'Cargar propiedad' : (x.titulo || 'Editar propiedad');

    var f = $('#formPropiedad');
    f.innerHTML = '';
    f.append(datalist('dl-etapas', ETAPAS), datalist('dl-zonas', ZONAS), datalist('dl-aptitudes', APTITUDES));

    var cat = h('select', { class: 'entrada', name: 'categoria', id: 'f-categoria', required: true },
      h('option', { value: '' }, 'Elegí el tipo'),
      CATEGORIAS.map(function (c) { return h('option', { value: c.id }, c.nombre); }));
    cat.value = categoriaDe(x);
    cat.addEventListener('change', aplicarCategoria);
    var est = h('select', { class: 'entrada', name: 'estado', id: 'f-estado' },
      h('option', { value: '' }, 'Elegí el estado'),
      K.estados.map(function (e) { return h('option', { value: e.id }, e.nombre); }));
    est.value = i === -1 ? '' : K.estadoDe(x);
    est.addEventListener('change', aplicarCategoria);

    var g1 = grupo('Lo principal');
    g1.append(
      campo('Tipo *', cat, 'Define qué datos se piden.'),
      solo('estado', campo('Estado *', est, 'Pre pozo, en pozo, en construcción, a estrenar o terminada.')),
      h('p', { class: 'adm-ayuda adm-seccion-elegida', id: 'seccionElegida', 'aria-live': 'polite' }),
      campo('Nombre de la propiedad o proyecto *', texto('titulo', x.titulo, { required: true, maxlength: '80' })),
      solo('etapa', campo('Etapa', texto('etapa', x.etapa, { list: 'dl-etapas', placeholder: 'Ej.: Pre-lanzamiento' }), 'Si dice "Pre-lanzamiento", la etiqueta sale en dorado sobre la foto.')),
      campo('Operación', selector('operacion', ['Venta', 'Alquiler', 'Venta y alquiler'], x.operacion)),
      casilla('disponible', esDisponible(x.disponible), 'Visible en la web'));

    var g2 = grupo('Fotos', 'La primera es la principal: es la que se ve en el cuadrado del inicio. Se achican solas para que la web cargue rápido.');
    var grilla = h('div', { class: 'adm-fotos', id: 'grillaFotos' });
    var entradaFotos = h('input', { type: 'file', accept: 'image/*', multiple: true, id: 'f-fotos', class: 'adm-archivo' });
    entradaFotos.addEventListener('change', function () { sumarFotos(entradaFotos.files); entradaFotos.value = ''; });
    g2.append(grilla, h('label', { class: 'btn btn--borde btn--grande adm-subir', for: 'f-fotos' }, '+ Agregar fotos'), entradaFotos);

    var g3 = grupo('Precio');
    g3.append(
      h('div', { class: 'adm-fila' },
        campo('Moneda', selector('moneda', ['USD', 'Gs.'], x.moneda === 'Gs' || x.moneda === 'PYG' ? 'Gs.' : x.moneda)),
        campo('Precio', campoPrecio('precio', x.precio))),
      casilla('desde', x.desde !== false && x.desde !== 'no', 'Mostrar como "Desde"'));

    var g4 = grupo('Ubicación');
    g4.append(
      campo('Zona o barrio', texto('zona', x.zona, { list: 'dl-zonas', placeholder: 'Ej.: Villa Morra' })),
      campo('Dirección', texto('direccion', x.direccion, { placeholder: 'Calle y número' })),
      campo('Link de Google Maps', texto('ubicacion', x.ubicacion, { type: 'url', inputmode: 'url', placeholder: 'https://maps.app.goo.gl/…', autocapitalize: 'off' }), 'En Google Maps: Compartir → Copiar enlace.'),
      campo('Cerca de (uno por línea)', area('cercaDe', lista(x.cercaDe).join('\n'), 3, { placeholder: 'Shopping del Sol\nColegio …' })));

    var g5 = grupo('Datos de la propiedad');
    var campoSup = campo('Superficie (m²)', texto('superficie', x.superficie, { inputmode: 'decimal', placeholder: 'Ej.: 450' }));
    campoSup.id = 'campoSuperficie';
    var campoUni = campo('Unidades', texto('unidades', x.unidades, { inputmode: 'numeric' }), 'Si es una sola, poné 1: en la web no se muestra.');
    campoUni.id = 'campoUnidades';
    g5.append(
      h('p', { class: 'adm-ayuda', id: 'datosVacios' }, 'Elegí el tipo para ver los datos que corresponden.'),
      solo('obra', campoFecha('lanzamiento', 'Lanzamiento', x.lanzamiento)),
      solo('obra', campoFecha('primeraPalada', 'Primera palada', x.primeraPalada)),
      solo('obra', campoFecha('entrega', 'Entrega', x.entrega)),
      solo('todas', campoUni),
      solo('vivienda', h('div', { class: 'adm-fila' },
        campo('Dormitorios', texto('dormitorios', x.dormitorios, { inputmode: 'numeric' })),
        campo('Baños', texto('banos', x.banos, { inputmode: 'numeric' })))),
      solo('vivienda', h('div', { class: 'adm-fila' },
        campo('Sup. construida (m²)', texto('superficieConstruida', x.superficieConstruida, { inputmode: 'decimal', placeholder: 'Ej.: 180' })),
        campo('Sup. del terreno (m²)', texto('superficieTerreno', x.superficieTerreno, { inputmode: 'decimal', placeholder: 'Ej.: 360' })))),
      solo('superficie', campoSup),
      solo('medidas', campo('Medidas', texto('medidas', x.medidas, { placeholder: 'Ej.: 12 x 30 m' }))),
      solo('aptitud', campo('Aptitud', texto('aptitud', x.aptitud, { list: 'dl-aptitudes', placeholder: 'Ej.: Ganadera' }))),
      solo('pisos', campo('Pisos', texto('pisos', x.pisos, { inputmode: 'numeric' }))),
      solo('cocheras', campo('Cocheras', texto('cocheras', MODOS_COCHERA[x.cocheras] ? '' : x.cocheras, { inputmode: 'numeric', placeholder: 'Ej.: 2' }), 'Cuántas cocheras tiene.')),
      solo('cocherasVenta', h('div', { class: 'adm-fila' },
        campo('Cocheras', selectorCocheras(x.cocheras)),
        campo('Precio por cochera', texto('precioCochera', x.precioCochera, { placeholder: 'Ej.: USD 15.000' }), 'Opcional, solo si están a la venta.'))));

    var g7 = grupo('Descripción');
    g7.append(campo('Texto de la publicación', area('descripcion', lista(x.descripcion).join('\n\n'), 6), 'Dejá una línea en blanco para separar párrafos.'));

    var g8 = grupo('Formas de pago y características');
    var campoAmen = campo('Amenities (uno por línea)', area('amenities', lista(x.amenities).join('\n'), 4, { placeholder: 'Piscina\nQuincho\n…' }));
    campoAmen.id = 'campoAmenities';
    g8.append(
      campo('Formas de pago (una por línea)', area('formaDePago', lista(x.formaDePago).join('\n'), 3, { placeholder: 'Anticipo del 30 %\nSaldo en cuotas' })),
      campoAmen,
      solo('responsables', campo('Desarrolladora', texto('desarrolladora', x.desarrolladora))),
      solo('responsables', campo('Constructora', texto('constructora', x.constructora))));

    var g9 = grupo('Brochure y videos', 'Solo para vos: quedan guardados acá y no se muestran en la web.');
    var entradaPdf = h('input', { type: 'file', accept: 'application/pdf', id: 'f-pdf', class: 'adm-archivo' });
    entradaPdf.addEventListener('change', function () {
      var a = entradaPdf.files[0];
      entradaPdf.value = '';
      if (!a) return;
      if (a.size > MAX_PDF) { alert('El PDF pesa más de 20 MB. Probá con una versión más liviana o pegá un link.'); return; }
      brochure = { archivo: a };
      sucio = true;
      pintarBrochure();
    });
    g9.append(h('div', { id: 'estadoPdf' }),
      h('label', { class: 'btn btn--borde btn--grande adm-subir', for: 'f-pdf' }, 'Subir brochure (PDF)'), entradaPdf,
      campo('O pegá un link al brochure', texto('brochureLink', brochure && brochure.url ? brochure.url : '', { type: 'url', inputmode: 'url', placeholder: 'https://…', autocapitalize: 'off' })),
      campo('Videos (un link por línea)', area('video', lista(x.video).join('\n'), 2, { placeholder: 'https://www.instagram.com/reel/…', autocapitalize: 'off' }), 'Links de Instagram, TikTok, YouTube o Google Drive.'));

    var acciones = h('div', { class: 'adm-barra' },
      h('button', { type: 'button', class: 'btn btn--borde', onclick: cancelar }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--oscuro', id: 'btnGuardar' }, 'Guardar y publicar'));
    // Planos interactivos: los arma Claude a partir de las capturas del brochure.
    var cantPlanos = lista(x.planos).length;
    var gPlanos = grupo('Planos');
    gPlanos.append(h('p', { class: 'adm-ayuda' }, cantPlanos
      ? (cantPlanos === 1 ? 'Tiene 1 plano' : 'Tiene ' + cantPlanos + ' planos') + ' en la web: ' + lista(x.planos).map(function (p) { return p.nombre; }).join(', ') + '. Para agregar o cambiar planos, mandale las capturas a Claude.'
      : 'Sin planos. Para agregar planos interactivos, mandale a Claude las capturas del brochure (los pisos y cada tipología).'));
    f.append(g1, g2, g3, g4, g5, g7, g8, gPlanos, g9, h('p', { class: 'error', id: 'errorEditor', role: 'alert' }), acciones);

    pintarFotos();
    pintarBrochure();
    aplicarCategoria();
    sucio = false;
    mostrar('vistaEditor');
  }

  function pintarFotos() {
    var g = $('#grillaFotos');
    g.innerHTML = '';
    fotos.forEach(function (f, i) {
      g.append(h('div', { class: 'adm-foto' },
        f.url ? h('img', { src: f.url, alt: '' }) : miniatura(f.path),
        i === 0 ? h('span', { class: 'adm-foto__principal' }, 'Principal') : null,
        h('div', { class: 'adm-foto__acciones' },
          i > 0 ? h('button', { type: 'button', 'aria-label': 'Usar como principal', onclick: function () { moverFoto(i, 0); } }, '★') : null,
          i > 0 ? h('button', { type: 'button', 'aria-label': 'Mover antes', onclick: function () { moverFoto(i, i - 1); } }, '‹') : null,
          i < fotos.length - 1 ? h('button', { type: 'button', 'aria-label': 'Mover después', onclick: function () { moverFoto(i, i + 1); } }, '›') : null,
          h('button', { type: 'button', 'aria-label': 'Quitar foto', onclick: function () { fotos.splice(i, 1); sucio = true; pintarFotos(); } }, '✕'))));
    });
    if (!fotos.length) g.append(h('p', { class: 'adm-vacio' }, 'Todavía no hay fotos.'));
  }
  function moverFoto(de, a) {
    var f = fotos.splice(de, 1)[0];
    fotos.splice(a, 0, f);
    sucio = true;
    pintarFotos();
  }

  // Achica la foto (máx. 1600 px) y la pasa a JPG.
  function comprimir(archivo) {
    return new Promise(function (ok, mal) {
      var url = URL.createObjectURL(archivo);
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, MAX_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var dataUrl = c.toDataURL('image/jpeg', 0.82);
        ok({ b64: dataUrl.split(',')[1], url: dataUrl });
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error('No se pudo leer la foto ' + (archivo.name || '') + '.')); };
      img.src = url;
    });
  }
  function sumarFotos(lista_) {
    var archivos = Array.prototype.slice.call(lista_ || []);
    if (!archivos.length) return;
    ocupar('Preparando fotos…');
    archivos.reduce(function (p, a, n) {
      return p.then(function () {
        $('#cargandoTexto').textContent = 'Preparando foto ' + (n + 1) + ' de ' + archivos.length + '…';
        return comprimir(a).then(function (f) { fotos.push(f); }, function (e) { aviso(e.message); });
      });
    }, Promise.resolve()).then(function () { desocupar(); sucio = true; pintarFotos(); });
  }

  function pintarBrochure() {
    var cont = $('#estadoPdf');
    if (!cont) return;
    cont.innerHTML = '';
    if (brochure && (brochure.path || brochure.archivo)) {
      var nombre = brochure.archivo ? brochure.archivo.name : brochure.path.split('/').pop();
      cont.append(h('p', { class: 'adm-pdf' }, 'Brochure: ', h('strong', {}, nombre), ' ',
        h('button', { type: 'button', class: 'adm-link adm-link--peligro', onclick: function () { brochure = null; sucio = true; pintarBrochure(); } }, 'Quitar')));
    }
  }

  function cancelar() {
    if (sucio && !confirm('Tenés cambios sin guardar. ¿Salir igual?')) return;
    sucio = false;
    pintarLista();
    mostrar('vistaLista');
  }

  function idUnico(base, excepto) {
    var usados = propiedades.filter(function (x, i) { return i !== excepto; }).map(idDe);
    var id = base, n = 2;
    while (usados.indexOf(id) !== -1) id = base + '-' + n++;
    return id;
  }
  function numeroOTexto(t) { return /^\d+$/.test(t) ? Number(t) : t; }

  // Campos que arma el panel. "tipologias" y "arquitectura" ya no se usan:
  // están acá para que se borren al guardar.
  var CONOCIDOS = ['id', 'titulo', 'categoria', 'estado', 'etapa', 'exclusiva', 'operacion', 'tipo', 'zona', 'direccion', 'foto', 'fotos', 'precio', 'moneda', 'desde',
    'descripcion', 'lanzamiento', 'primeraPalada', 'entrega', 'pisos', 'unidades', 'dormitorios', 'banos', 'superficieConstruida', 'superficieTerreno', 'superficie', 'medidas', 'aptitud', 'cocheras', 'precioCochera', 'tipologias', 'formaDePago', 'amenities',
    'desarrolladora', 'constructora', 'arquitectura', 'cercaDe', 'ubicacion', 'brochure', 'video', 'disponible'];

  function alGuardar(e) {
    e.preventDefault();
    var error = $('#errorEditor');
    error.textContent = '';
    var titulo = v('titulo');
    if (!v('categoria')) {
      error.textContent = 'Elegí el tipo de propiedad.';
      $('#f-categoria').focus();
      return;
    }
    if (!$('#f-estado').closest('[data-regla]').hidden && !v('estado')) {
      error.textContent = 'Elegí el estado: pre pozo, en pozo, en construcción, a estrenar o terminada.';
      $('#f-estado').focus();
      return;
    }
    if (!titulo) {
      error.textContent = 'Falta el nombre de la propiedad o proyecto.';
      $('#f-titulo').focus();
      return;
    }
    var nueva = editando === -1;
    var base = nueva ? {} : propiedades[editando];
    var id = base.id || (nueva ? idUnico(slug(titulo)) : idDe(base));
    var carpeta = 'img/propiedades/' + id + '/';
    var marca = Date.now().toString(36);
    var cambios = [];

    // Fotos nuevas, en el orden elegido
    var rutas = fotos.map(function (f, n) {
      if (f.path) return f.path;
      var p = carpeta + marca + '-' + (n + 1) + '.jpg';
      cambios.push({ path: p, b64: f.b64, tipo: 'foto' });
      return p;
    });
    // Fotos quitadas: se borran del repositorio
    lista(base.foto).concat(lista(base.fotos)).forEach(function (p) {
      if (esLocal(p) && rutas.indexOf(p) === -1) cambios.push({ path: p, borrar: true });
    });

    // Brochure
    var link = v('brochureLink');
    var pdfListo = Promise.resolve(null);
    var rutaPdf = '';
    if (brochure && brochure.archivo) {
      rutaPdf = carpeta + 'brochure-' + marca + '.pdf';
      pdfListo = b64DeArchivo(brochure.archivo).then(function (b64) { cambios.push({ path: rutaPdf, b64: b64, tipo: 'pdf' }); });
    } else if (brochure && brochure.path) rutaPdf = brochure.path;
    else if (link) rutaPdf = link;
    if (esLocal(base.brochure) && base.brochure !== rutaPdf) cambios.push({ path: base.brochure, borrar: true });

    var videos = lineas(v('video'));
    var o = {
      id: id,
      titulo: titulo,
      categoria: v('categoria'),
      estado: v('estado'),
      etapa: v('etapa'),
      operacion: v('operacion'),
      tipo: tipoCategoria(v('categoria')),
      zona: v('zona'),
      direccion: v('direccion'),
      foto: rutas[0] || '',
      fotos: rutas.slice(1),
      precio: soloDigitos(v('precio')) ? Number(soloDigitos(v('precio'))) : '',
      moneda: v('moneda'),
      desde: marcado('desde'),
      descripcion: parrafos($('#f-descripcion').value),
      lanzamiento: fecha('lanzamiento'),
      primeraPalada: fecha('primeraPalada'),
      entrega: fecha('entrega'),
      pisos: numeroOTexto(v('pisos')),
      unidades: numeroOTexto(v('unidades')),
      dormitorios: numeroOTexto(v('dormitorios')),
      banos: numeroOTexto(v('banos')),
      superficieConstruida: v('superficieConstruida'),
      superficieTerreno: v('superficieTerreno'),
      superficie: v('superficie'),
      medidas: v('medidas'),
      aptitud: v('aptitud'),
      cocheras: v('cocherasVenta') || numeroOTexto(v('cocheras')),
      precioCochera: v('cocherasVenta') === 'venta' ? v('precioCochera') : '',
      formaDePago: lineas(v('formaDePago')),
      amenities: lineas(v('amenities')),
      desarrolladora: v('desarrolladora'),
      constructora: v('constructora'),
      cercaDe: lineas(v('cercaDe')),
      ubicacion: v('ubicacion'),
      brochure: rutaPdf,
      video: videos.length > 1 ? videos : (videos[0] || ''),
      disponible: marcado('disponible') ? 'sí' : 'no'
    };
    // Campos que no maneja el panel: se conservan tal cual.
    Object.keys(base).forEach(function (k) { if (CONOCIDOS.indexOf(k) === -1) o[k] = base[k]; });
    // Fuera lo vacío
    Object.keys(o).forEach(function (k) {
      var val = o[k];
      if (val === '' || val == null || (Array.isArray(val) && !val.length)) delete o[k];
    });
    if (!o.precio) delete o.desde;

    var nuevaLista = propiedades.slice();
    if (nueva) nuevaLista.push(o); else nuevaLista[editando] = o;

    var totalFotos = cambios.filter(function (c) { return c.tipo === 'foto'; }).length;
    ejecutar('Guardando…', function () {
      return pdfListo.then(function () {
        return guardarLista(nuevaLista, (nueva ? 'Agrega' : 'Actualiza') + ' propiedad: ' + titulo, cambios, function (c, n) {
          var t = !c ? 'Publicando…' : c.tipo === 'foto' ? 'Subiendo foto ' + n + ' de ' + totalFotos + '…' : c.tipo === 'pdf' ? 'Subiendo el brochure…' : 'Guardando los datos…';
          $('#cargandoTexto').textContent = t;
        });
      });
    }).then(function () {
      sucio = false;
      var n = sinTraducir(o).length;
      pintarLista('Listo: «' + titulo + '» quedó guardada. En 1 o 2 minutos se ve en la web.' +
        (n && window.TEXTOS ? ' Ojo: tiene ' + (n === 1 ? '1 texto' : n + ' textos') + ' sin traducir al inglés y portugués (lo ves abajo, en la propiedad).' : ''), id);
      mostrar('vistaLista');
    }, function () {});
  }

  /* ------------------------------ arranque ---------------------------- */
  $('#nombreRepo').textContent = REPO;
  $('#formIngreso').addEventListener('submit', alIngresar);
  $('#formConfig').addEventListener('submit', alConfigurar);
  $('#formPropiedad').addEventListener('submit', alGuardar);
  $('#formPropiedad').addEventListener('input', function () { sucio = true; });
  $('#btnAgregar').addEventListener('click', function () { abrirEditor(-1); });
  $('#btnCambiarToken').addEventListener('click', function () { abrirConfig('cambiar'); });
  $('#btnQuitarCelular').addEventListener('click', function () {
    if (sucio && !confirm('Tenés cambios sin guardar. ¿Salir igual?')) return;
    if (!confirm('¿Quitar el panel de este celular? Se borra la llave guardada acá. Para volver a usarlo vas a tener que pegar una llave de GitHub otra vez.')) return;
    sucio = false;
    borrarAcceso();
    sessionStorage.removeItem('pacherLlave');
    token = null;
    location.reload();
  });
  $('#btnSalir').addEventListener('click', function () {
    if (sucio && !confirm('Tenés cambios sin guardar. ¿Salir igual?')) return;
    sucio = false;
    sessionStorage.removeItem('pacherLlave');
    token = null;
    location.reload();
  });
  window.addEventListener('beforeunload', function (e) {
    if (sucio) { e.preventDefault(); e.returnValue = ''; }
  });

  if (!window.crypto || !crypto.subtle) {
    mostrar('vistaIngreso');
    $('#errorIngreso').textContent = 'Este navegador no permite usar el panel. Abrí la página en Safari o Chrome.';
    return;
  }
  var guardada = sessionStorage.getItem('pacherLlave');
  if (guardada) { token = guardada; entrar(); return; }
  ocupar('Cargando…');
  leerAcceso().then(function (acceso) {
    desocupar();
    if (acceso) { mostrar('vistaIngreso'); $('#clave').focus(); }
    else abrirConfig('inicial');
  }, function () {
    desocupar();
    mostrar('vistaIngreso');
    $('#errorIngreso').textContent = 'No se pudo conectar. Revisá internet y probá de nuevo.';
  });
})();
