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
| `propiedad.html` | Página de cada proyecto: fotos, datos clave, fechas, ubicación, brochure y video. |
| `css/estilos.css` | Diseño y colores. |
| `js/app.js` | Lógica del filtro y del mensaje de WhatsApp (no hace falta tocarlo). |
| `js/toque.js` | Evita el zoom con doble toque en iPhone. |
| `admin.html`, `js/admin.js` | Panel privado con contraseña para cargar, editar, ocultar, ordenar y borrar propiedades. |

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
    "lanzamiento": "2027-03-15",
    "primeraPalada": "2027-06-01",
    "entrega": "2029-12-20",
    "pisos": 18,
    "unidades": 96,
    "cocheras": "Sí, opcionales",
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

- `etapa`: texto libre ("Pre-lanzamiento", "Lanzamiento", "En construcción", "Entrega inmediata"...).
  Si dice pre-lanzamiento, la etiqueta sale en dorado.
- `"disponible": "no"` oculta la propiedad sin borrarla. Se muestran hasta 6.
- `id` se usa en el link de la página del proyecto; si falta, se arma con el título.
- `moneda`: `"USD"` o `"Gs."`. `desde: true` muestra "Desde".
- Fechas (`lanzamiento`, `primeraPalada`, `entrega`): el panel las elige con calendario y las guarda
  como `AAAA-MM-DD`; la web las muestra como "15 de marzo de 2027" (en la tarjeta, "Entrega Dic. 2029").
  Si una fecha está escrita como texto ("Julio 2027"), se muestra tal cual.
- No hay precios por unidad: para eso, el botón de WhatsApp de cada proyecto.
- Debajo de cada precio aparece la nota de `notaPrecio` (en `js/config.js`).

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
