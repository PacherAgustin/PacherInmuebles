# Pacher — web para captar clientes inmobiliarios

Web estática (HTML, CSS y JavaScript) que filtra a cada visitante con unas preguntas cortas y
abre WhatsApp con el mensaje ya escrito. No usa servidor ni base de datos y no guarda datos de visitantes.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `js/config.js` | **Todos tus datos y opciones**: nombre, cargo, WhatsApp, inmobiliaria, "Sobre mí", especialidades, servicios, redes, zonas, tipos, plazos, nota de precios. |
| `propiedades.json` | "Mis propiedades": tus edificios (máximo 6 visibles). Si está vacío (`[]`), la sección no aparece. |
| `img/` | Foto de perfil, logo, imagen para compartir (`compartir.jpg`) y fotos de propiedades (`img/propiedades/`). |
| `index.html` | Página de inicio (landing): foto, mis propiedades, servicios, sobre mí y contacto. |
| `filtro.html` | Página del filtro "Contame qué buscás" (una pregunta por pantalla y envío por WhatsApp). |
| `propiedad.html` | Página de cada proyecto: fotos, datos clave, fechas, unidades y precios, ubicación, brochure y video. |
| `css/estilos.css` | Diseño y colores. |
| `js/app.js` | Lógica del filtro y del mensaje de WhatsApp (no hace falta tocarlo). |

## Formato de una propiedad (`propiedades.json`)

Cada propiedad aparece en el inicio como un cuadrado con la foto del edificio y, al tocarlo,
abre `propiedad.html?id=...` con todos los datos. Los campos vacíos o ausentes no se muestran.

```json
[
  {
    "id": "nombre-del-edificio",
    "titulo": "Nombre del edificio",
    "etapa": "Pre-lanzamiento",
    "exclusiva": "sí",
    "operacion": "Venta",
    "tipo": "Departamentos",
    "zona": "Villa Morra",
    "direccion": "Calle y número",
    "foto": "img/propiedades/nombre/principal.jpg",
    "fotos": ["img/propiedades/nombre/2.jpg", "img/propiedades/nombre/3.jpg"],
    "precio": 95000,
    "moneda": "USD",
    "desde": true,
    "descripcion": ["Párrafo 1", "Párrafo 2"],
    "lanzamiento": "Marzo 2027",
    "primeraPalada": "Junio 2027",
    "entrega": "Diciembre 2029",
    "pisos": 18,
    "unidades": 96,
    "cocheras": "Sí, opcionales",
    "tipologias": [
      { "nombre": "Monoambiente", "superficie": "38 m²", "precio": 95000 },
      { "nombre": "2 dormitorios", "superficie": "78 m²", "detalle": "con balcón", "precio": 180000 }
    ],
    "formaDePago": ["Anticipo ...", "Cuotas ..."],
    "amenities": ["Piscina", "Gimnasio"],
    "desarrolladora": "...",
    "constructora": "...",
    "arquitectura": "...",
    "cercaDe": ["Shopping ...", "Colegio ..."],
    "ubicacion": "https://maps.app.goo.gl/...",
    "brochure": "img/propiedades/nombre/brochure.pdf",
    "video": "https://www.instagram.com/reel/...",
    "disponible": "sí"
  }
]
```

- `etapa`: texto libre ("Pre-lanzamiento", "Lanzamiento", "En construcción", "Entrega inmediata"...).
  Si dice pre-lanzamiento, la etiqueta sale en dorado.
- `"disponible": "no"` oculta la propiedad sin borrarla. Se muestran hasta 6.
- `id` se usa en el link de la página del proyecto; si falta, se arma con el título.
- `moneda`: `"USD"` o `"Gs."`. `desde: true` muestra "Desde".
- Debajo de cada precio aparece la nota de `notaPrecio` (en `js/config.js`).

## Publicación

La web se publica gratis con GitHub Pages desde la rama `main`:
https://pacheragustin.github.io/PacherInmuebles/

## Créditos

Tipografías Gilda Display y Montserrat (SIL Open Font License), alojadas en `fuentes/`.

La web no tiene formularios, cuentas ni inicio de sesión, y no guarda datos de los visitantes: todo termina en un mensaje de WhatsApp.
