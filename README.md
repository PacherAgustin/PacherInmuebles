# Pacher — web para captar clientes inmobiliarios

Web estática (HTML, CSS y JavaScript) que filtra a cada visitante con unas preguntas cortas y
abre WhatsApp con el mensaje ya escrito. No usa servidor ni base de datos y no guarda datos de visitantes.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `js/config.js` | **Todos tus datos y opciones**: nombre, WhatsApp, inmobiliaria, "Sobre mí", redes, zonas, tipos, plazos, nota de precios. |
| `propiedades.json` | Propiedades destacadas (máximo 6 visibles). Si está vacío (`[]`), la sección no aparece. |
| `img/` | Foto de perfil, logo, imagen para compartir (`compartir.jpg`) y fotos de propiedades (`img/propiedades/`). |
| `index.html` | Página de inicio (landing): foto, propiedades destacadas, sobre mí y contacto. |
| `filtro.html` | Página del filtro "Contame qué buscás" (una pregunta por pantalla y envío por WhatsApp). |
| `css/estilos.css` | Diseño y colores. |
| `js/app.js` | Lógica del filtro y del mensaje de WhatsApp (no hace falta tocarlo). |

## Formato de una propiedad (`propiedades.json`)

```json
[
  {
    "titulo": "Nombre del edificio o de la propiedad",
    "operacion": "Venta",
    "tipo": "Departamento",
    "estado": "En pozo",
    "zona": "Villa Morra",
    "precio": 95000,
    "moneda": "USD",
    "desde": true,
    "foto": "img/propiedades/nombre-foto.jpg",
    "brochure": "img/propiedades/brochure.pdf",
    "video": "https://www.instagram.com/reel/...",
    "ubicacion": "https://maps.app.goo.gl/...",
    "exclusiva": "sí",
    "disponible": "sí"
  }
]
```

Campos obligatorios: `titulo`, `operacion`, `tipo`, `zona`, `precio`, `moneda`, `foto`, `disponible`.
Opcionales: `estado`, `desde` (muestra "Desde"), `brochure`, `video`, `ubicacion`, `exclusiva`, `descripcion`.
`moneda` puede ser `"USD"` o `"Gs."`. Con `"disponible": "no"` la propiedad se oculta sin borrarla.
Si `operacion` es "Alquiler", el precio se muestra "por mes".

## Publicación

La web se publica gratis con GitHub Pages desde la rama `main`:
https://pacheragustin.github.io/PacherInmuebles/

## Créditos

Tipografía Fraunces (SIL Open Font License), alojada en `fuentes/`.
