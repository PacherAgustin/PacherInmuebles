# Pacher — web para captar clientes inmobiliarios

Web estática (HTML, CSS y JavaScript) que filtra a cada visitante con unas preguntas cortas y
abre WhatsApp con el mensaje ya escrito. No usa servidor ni base de datos y no guarda datos de visitantes.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `js/config.js` | **Todos tus datos y opciones**: nombre, cargo, WhatsApp, inmobiliaria, "Sobre mí", especialidades, servicios, redes, zonas, tipos, categorías de propiedades, plazos, nota de precios. |
| `propiedades.json` | "Mis propiedades": tus propiedades. Se agrupan en secciones por tipo y estado ("Oficinas en pozo", "Casas en construcción"…); una sección sin propiedades no aparece, y si está vacío (`[]`) la parte entera no aparece. |
| `secciones.json` | Secciones ocultas desde el panel (`{"ocultas": ["departamentos-pozo"]}`). |
| `js/categorias.js` | Arma las secciones a partir del tipo y el estado de cada propiedad (lo usan la web y el panel). |
| `img/` | Foto de perfil, logo, imagen para compartir (`compartir.jpg`) y fotos de propiedades (`img/propiedades/`). |
| `index.html` | Página de inicio (landing): foto, mis propiedades, servicios, sobre mí y contacto. |
| `filtro.html` | Página del filtro "Contame qué buscás" (una pregunta por pantalla y envío por WhatsApp). |
| `propiedad.html` | Página de cada propiedad: fotos (con pantalla completa), datos clave según el tipo y ubicación. |
| `css/estilos.css` | Diseño y colores. |
| `js/app.js` | Lógica del filtro y del mensaje de WhatsApp (no hace falta tocarlo). |
| `js/toque.js` | Evita el zoom de la página (doble toque y dos dedos) en todas las páginas. |
| `js/textos.js` | **Traducciones** al inglés y al portugués de Brasil (cada texto en español con su versión en los dos idiomas). |
| `js/preferencias.js` | Recuerda el idioma y el modo claro/oscuro que eligió cada visitante. |
| `admin.html`, `js/admin.js` | Panel privado con contraseña para cargar, editar, ocultar, ordenar y borrar propiedades. |

## Formato de una propiedad (`propiedades.json`)

En el inicio, cada sección (por ejemplo "Departamentos en pozo", "Oficinas en pozo", "Locales
comerciales en pre pozo", "Casas en construcción", "Departamentos a estrenar", "Casas", "Terrenos")
es una fila deslizable: la propiedad del
centro se ve nítida y las de los costados, desenfocadas. Al tocarla abre `propiedad.html?id=...`.
Los campos vacíos o ausentes no se muestran.

```json
[
  {
    "id": "nombre-del-edificio",
    "titulo": "Nombre del edificio",
    "categoria": "departamentos",
    "estado": "pozo",
    "etapa": "Pre-lanzamiento",
    "operacion": "Venta",
    "tipo": "Departamento",
    "zona": "Villa Morra",
    "direccion": "Calle y número",
    "foto": "img/propiedades/nombre/principal.jpg",
    "fotos": ["img/propiedades/nombre/2.jpg", "img/propiedades/nombre/3.jpg"],
    "precio": 95000,
    "moneda": "USD",
    "desde": true,
    "descripcion": ["Párrafo 1", "Párrafo 2"],
    "lanzamiento": "2027-03-15",
    "primeraPalada": "2027-06-01",
    "entrega": "2029-12-20",
    "pisos": 18,
    "unidades": 96,
    "cocheras": "venta",
    "precioCochera": "USD 15.000",
    "formaDePago": ["Anticipo ...", "Cuotas ..."],
    "amenities": ["Piscina", "Gimnasio"],
    "desarrolladora": "...",
    "constructora": "...",
    "cercaDe": ["Shopping ...", "Colegio ..."],
    "ubicacion": "https://maps.app.goo.gl/...",
    "brochure": "img/propiedades/nombre/brochure.pdf",
    "video": "https://www.instagram.com/reel/...",
    "disponible": "sí"
  }
]
```

- `categoria` (tipo): `departamentos`, `oficinas`, `locales`, `casas`, `duplex`, `depositos`,
  `terrenos` o `estancias` (lista en `categorias` de `js/config.js`). Si falta, se deduce del tipo.
  Las cargadas antes como `pozo` o `terminados` se toman como departamentos en pozo o terminados.
- `estado` (todos menos terrenos y estancias): `prepozo`, `pozo`, `construccion`, `estrenar` o
  `terminado` (lista en `estados` de `js/config.js`). La sección es tipo + estado: "Oficinas en pozo";
  las terminadas o usadas van en la sección con el nombre del tipo solo ("Casas").
- Cada tipo pide sus datos:
  - Departamentos: etapa, pisos, unidades, cocheras, amenities, desarrolladora y constructora.
    Cocheras en departamentos, oficinas y locales: `"venta"` (disponibles a la venta, con
    `precioCochera` opcional), `"incluida"` (incluidas en el precio) o `"no"` (no disponibles).
    En casas y dúplex, `cocheras` es la cantidad (1, 2, 3…).
  - Casas y dúplex: unidades, `dormitorios`, `banos`, `superficieConstruida`, `superficieTerreno` (m²), cocheras.
  - Terrenos: unidades (lotes), `superficie` (m²), `medidas`.
  - Estancias y campos: unidades, `superficie` (hectáreas), `aptitud`; "Mejoras" en lugar de amenities.
  - Locales, oficinas y depósitos: unidades, `superficie` (m²), cocheras (oficinas, también pisos).
  - Si está en pre pozo, en pozo o en construcción, además: etapa, fechas (lanzamiento, primera
    palada, entrega), desarrolladora y constructora.
- En el panel, "Secciones de la web" permite ocultar o mostrar cada sección entera.
- `unidades`: si es 1, no se muestra en la web (solo en el panel).
- `brochure` y `video`: se guardan para vos en el panel; la web no los muestra.
- `etapa`: texto libre ("Pre-lanzamiento", "Lanzamiento", "En construcción", "Entrega inmediata"...).
  Si dice pre-lanzamiento, la etiqueta sale en dorado.
- `"disponible": "no"` oculta la propiedad sin borrarla.
- `id` se usa en el link de la página del proyecto; si falta, se arma con el título.
- `moneda`: `"USD"` o `"Gs."`. `desde: true` muestra "Desde".
- Fechas (`lanzamiento`, `primeraPalada`, `entrega`): el panel las elige con calendario y las guarda
  como `AAAA-MM-DD`; la web las muestra como "15 de marzo de 2027" (en la tarjeta, "Entrega Dic. 2029").
  Si una fecha está escrita como texto ("Julio 2027"), se muestra tal cual.
- No hay precios por unidad: para eso, el botón de WhatsApp de cada proyecto.
- Debajo de cada precio aparece la nota de `notaPrecio` (en `js/config.js`).

## Planos interactivos (`planos`)

Una propiedad puede tener planos. Si no tiene, la sección no aparece. Se ven
solo en la página de la propiedad, después de "Datos clave".

```json
"planos": [
  {
    "nombre": "Planta tipo 1",
    "imagen": "img/propiedades/invicta-mariscal/planos/planta-tipo-1.jpg",
    "ancho": 1190, "alto": 1180,
    "zonas": [
      {
        "nombre": "1 dormitorio",
        "plano": "img/propiedades/invicta-mariscal/planos/1-dormitorio-39.jpg",
        "areas": [[[400, 772], [640, 772], [640, 914], [400, 914]]]
      }
    ]
  },
  { "nombre": "Subsuelo", "imagen": "img/…/subsuelo.jpg", "ancho": 2460, "alto": 1360 }
]
```

- Cada plano es una pestaña. `ancho` y `alto` son los píxeles de la imagen.
- `zonas`: las unidades que se pueden tocar. `areas` son polígonos en píxeles
  de la imagen (una unidad puede tener varias áreas, por ejemplo dos bloques
  con la misma tipología). Al tocar una, el plano se acerca, el resto se
  desenfoca y aparece una ficha con el nombre, el plano de la tipología
  (`plano`, opcional) y el botón "Consultar por esta unidad".
- **Un área por departamento**: en las plantas tipo, cada departamento lleva su
  propio polígono, siguiendo las paredes que lo separan del vecino (nunca un
  solo rectángulo para varios departamentos pegados). Así se ve el contorno de
  cada uno, en el plano entero y al acercar. El nombre ("Loft", "1 dorm.")
  aparece una sola vez por bloque de departamentos pegados.
- Las marcas laten despacio como una ola, de izquierda a derecha (se encienden con brillo y se apagan del todo)
  para que se note que se pueden tocar.
- `nitido` (opcional): cuando la planta viene en baja resolución, la imagen de
  la unidad en alta (`imagen`), su lugar exacto en el plano (`caja`:
  x0, y0, x1, y1) y si va dada vuelta (`voltear: "vertical"`). Al acercar se
  pone encima para que se lea nítida.
- Un plano sin `zonas` (un piso completo) se ve entero y se abre en un visor
  a pantalla completa, donde se acerca con dos dedos, doble toque o los
  botones + y −. El plano de la tipología en la ficha también se abre ahí.
- Los pisos van en orden: subsuelo, planta baja, plantas tipo y azotea.
- Los planos los arma Claude con las capturas del brochure: el panel los
  conserva al guardar y los borra si se elimina la propiedad.
- Las imágenes se sacan del PDF del brochure a 300 dpi para que las líneas y
  los textos se lean nítidos al acercar.
- `tipologia: true`: cuando el proyecto no tiene planta tipo, cada pestaña es
  el plano de una tipología y debajo aparece "Consultar por esta unidad".
  Si el brochure trae el plano en baja resolución, se redibuja en SVG con la
  misma distribución, muebles y medidas (First Vista). No se muestran m².

## Computadora y celular

No hay interruptor: la web detecta sola el dispositivo. Con pantalla ancha y mouse
(computadora) las propiedades se ven una al lado de la otra, los planos entran enteros
en la pantalla y el visor de planos acerca con la rueda del mouse y se mueve arrastrando.
En celulares y tablets queda el diseño táctil (carrusel, deslizar, dos dedos en el visor).

## Idiomas y modo oscuro

Arriba en el inicio, junto al menú, están el selector **ES · EN · PT** y el botón de modo
claro/oscuro. El selector de idioma también está en la barra de la ficha y del filtro. La elección queda guardada en el celular del visitante y se aplica en todas las
páginas. Si nunca eligió, la web se abre en inglés o portugués cuando su celular está en ese
idioma; si no, en español. Un link puede forzar el idioma: `?lang=en`, `?lang=pt` o `?lang=es`.

- Se traducen todos los textos de la web, el filtro y el mensaje de WhatsApp (en inglés y
  portugués llega como lista ordenada con los datos de la consulta).
- La descripción, las formas de pago, las cercanías y los amenities de cada propiedad se traducen
  si su texto exacto está en `js/textos.js`. El nombre del proyecto y la dirección quedan igual.
- El panel avisa ("N textos sin traducir") cuando una propiedad tiene textos que todavía no están
  en `js/textos.js`; con "Copiar textos" se copian para agregar su traducción.
- Si cambiás un texto en `js/config.js`, agregá su traducción en `js/textos.js` con el texto
  nuevo exacto; si falta, en inglés y portugués aparece en español.
- El panel queda siempre en español y en modo claro.

## Panel privado (`admin.html`)

Es aparte de la web: ninguna página pública tiene un enlace al panel. Se abre en
`https://pacheragustin.github.io/PacherInmuebles/admin.html` y se instala como app propia
("Panel Pacher", ícono dorado) desde Compartir → Agregar a inicio. Se entra solo con la contraseña;
no hay registro de cuentas.

- **Guardar y publicar** sube las fotos (achicadas a 1600 px), el brochure en PDF y los datos a
  `propiedades.json` en un solo cambio sobre la rama `main`. La web se actualiza sola en 1 o 2 minutos.
- **Ocultar** saca la propiedad de la web sin borrarla. **Eliminar** la borra junto con sus fotos.
- Las flechas cambian el orden en que aparecen en la web.

**Activación (una vez en cada celular):** el panel necesita una llave de GitHub para poder guardar.
1. En GitHub: Settings → Developer settings → Personal access tokens → Fine-grained tokens →
   Generate new token.
2. Repository access: *Only select repositories* → `PacherInmuebles`.
3. Permissions → Repository permissions → **Contents: Read and write**.
4. Abrí `admin.html`, escribí la contraseña dos veces y pegá la llave.

La llave queda guardada **solo en ese celular**, cifrada con la contraseña (PBKDF2 + AES-GCM).
No se sube al repositorio: como el repositorio es público, así nadie puede descargarla para
intentar adivinar la contraseña. La contraseña no se guarda en ningún lado.

Conviene guardar una copia de la llave en la app Contraseñas del iPhone: si Safari borra los datos
de la página o cambiás de celular, el panel la pide de nuevo y solo hay que pegarla.
Si la llave vence, el panel pide una nueva ("Cambiar llave de GitHub"), con la misma contraseña.
Si alguna vez una llave pudo quedar expuesta, se borra en GitHub (Fine-grained tokens → Delete) y se crea otra.

## Publicación

La web se publica gratis con GitHub Pages desde la rama `main`:
https://pacheragustin.github.io/PacherInmuebles/

## Créditos

Tipografías Gilda Display y Montserrat (SIL Open Font License), alojadas en `fuentes/`.

La web no tiene formularios, cuentas ni inicio de sesión, y no guarda datos de los visitantes: todo termina en un mensaje de WhatsApp.
