/* =========================================================================
   CONFIGURACIÓN DE LA WEB — Pacher
   Todo lo que cambia (tus datos, zonas y opciones del filtro) está acá.
   Si un dato queda vacío (""), la web lo oculta.
   ========================================================================= */
window.CONFIG = {

  /* ---------- TUS DATOS ---------- */
  marca: "Pacher",
  nombreCompleto: "Agustin Sánchez Pacher",
  whatsapp: "595985671947",     // 595 + número, sin 0 ni +
  inmobiliaria: "Royal Real Estate",
  cargo: "Asesor inmobiliario",   // Aparece arriba del nombre y en el pie

  frase: "Contame qué buscás y te ayudo a comprar, alquilar o vender en Asunción y Gran Asunción.",

  // Sobre mí: 2 o 3 líneas. Cada elemento es un párrafo.
  sobreMi: [
    "Soy asesor inmobiliario en Royal Real Estate. Me especializo en departamentos en pozo y terminados, para venta y alquiler, en el eje corporativo de Asunción.",
    "También asesoro en operaciones con propiedades agrícolas y estancias.",
    "Mi forma de trabajar es simple: entender bien lo que necesitás y mostrarte solo opciones que tengan sentido para vos."
  ],

  // Lo que más trabajás (se muestra en "Sobre mí").
  especialidades: [
    "Departamentos en pozo y terminados",
    "Venta y alquiler",
    "Eje corporativo de Asunción",
    "Estancias y propiedades agrícolas"
  ],

  // Bloque "¿En qué te puedo ayudar?". Cada tarjeta abre el filtro
  // con esa operación ya elegida. "op" tiene que ser un id de operaciones.
  servicios: [
    { op: "comprar",  titulo: "Comprar",  texto: "Departamentos en pozo y terminados, casas, terrenos y más." },
    { op: "alquilar", titulo: "Alquilar", texto: "Buscá dónde alquilar o poné tu propiedad en alquiler." },
    { op: "vender",   titulo: "Vender",   texto: "Contame qué propiedad tenés y te asesoro en la venta." },
    { op: "invertir", titulo: "Invertir", texto: "Departamentos en pozo, propiedades para renta, terrenos y estancias." }
  ],

  // Imágenes (carpeta img/). Si la foto no existe, se muestra la inicial.
  foto: "img/perfil.jpg",
  fotoChica: "img/perfil-cuadrado.jpg", // Ficha de cada propiedad
  logo: "img/logo-royal.webp",    // Arriba en el inicio y en el pie

  redes: {
    instagram: "https://www.instagram.com/pacherinmuebles/",
    tiktok: "https://www.tiktok.com/@pacher_inmuebles",
    facebook: ""                  // Vacío = no se muestra
  },

  /* ---------- MENSAJES ---------- */
  mensajeDirecto: "¡Hola, Pacher! Te escribo desde tu web.",

  /* ---------- OPCIONES DEL FILTRO ---------- */
  // Paso 1. Los "id" no se cambian; el "texto" sí.
  operaciones: [
    { id: "comprar",  texto: "Comprar" },
    { id: "vender",   texto: "Vender" },
    { id: "alquilar", texto: "Alquilar" },
    { id: "invertir", texto: "Invertir" }
  ],

  // Si elige "Alquilar", se pregunta cuál es su caso.
  modosAlquiler: [
    { id: "buscar",  texto: "Busco una propiedad para alquilar" },
    { id: "ofrecer", texto: "Quiero poner mi propiedad en alquiler" }
  ],

  tipos: [
    "Departamento", "Casa", "Dúplex", "Terreno", "Local comercial",
    "Oficina", "Depósito", "Estancia o campo", "Otro"
  ],

  // Cómo se nombra cada tipo dentro del mensaje de WhatsApp
  tiposEnFrase: {
    "Departamento": "un departamento",
    "Casa": "una casa",
    "Dúplex": "un dúplex",
    "Terreno": "un terreno",
    "Local comercial": "un local comercial",
    "Oficina": "una oficina",
    "Depósito": "un depósito",
    "Estancia o campo": "una estancia o campo"
  },

  // Departamento → tipología
  tipologias: [
    "Monoambiente", "1 dormitorio", "2 dormitorios", "3 dormitorios",
    "4 dormitorios o más", "Penthouse"
  ],

  // Departamento en compra → etapa de obra
  etapasObra: ["En pozo", "En construcción", "Terminado, a estrenar", "Usado", "Indistinto"],

  // Casa y dúplex → dormitorios
  tiposConDormitorios: ["Casa", "Dúplex"],
  dormitorios: ["1", "2", "3", "4", "5 o más"],

  // Alquiler de departamento, casa o dúplex → amoblamiento
  tiposAmoblables: ["Departamento", "Casa", "Dúplex"],
  amoblamiento: ["Amoblado", "Semiamoblado", "Sin amoblar", "Indistinto"],

  // Terreno, locales, oficinas, depósitos y estancias → superficie (rangos)
  superficies: {
    "Terreno":          ["Hasta 400 m²", "400 a 800 m²", "800 a 2.000 m²", "2.000 m² a 1 hectárea", "Más de 1 hectárea"],
    "Local comercial":  ["Hasta 50 m²", "50 a 100 m²", "100 a 250 m²", "Más de 250 m²"],
    "Oficina":          ["Hasta 50 m²", "50 a 100 m²", "100 a 250 m²", "Más de 250 m²"],
    "Depósito":         ["Hasta 300 m²", "300 a 1.000 m²", "1.000 a 3.000 m²", "Más de 3.000 m²"],
    "Estancia o campo": ["Hasta 100 ha", "100 a 500 ha", "500 a 2.000 ha", "Más de 2.000 ha"]
  },

  // Estancia o campo
  tipoRural: "Estancia o campo",
  aptitudes: ["Ganadera", "Agrícola", "Mixta"],
  regionesRurales: ["Región Oriental", "Región Occidental (Chaco)"],

  zonas: {
    "Asunción": [
      "Villa Morra", "Carmelitas", "Recoleta", "Las Mercedes",
      "Los Laureles", "Mburucuyá", "Sajonia", "Centro"
    ],
    "Gran Asunción": [
      "Luque", "San Lorenzo", "Fernando de la Mora", "Lambaré",
      "Mariano Roque Alonso", "Ñemby", "Villa Elisa", "Capiatá", "Limpio"
    ]
  },

  // Invertir
  inversiones: [
    "Departamentos en pozo", "Departamentos terminados para renta", "Terrenos",
    "Locales u oficinas", "Estancias o campos", "Abierto a propuestas"
  ],
  finalidades: ["Vivienda propia", "Inversión", "Uso comercial"],
  finalidadesDepartamento: ["Vivienda propia", "Inversión"],

  // Barra de presupuesto: tramos [desde, hasta, de a cuánto sube].
  // El último valor de cada moneda se muestra como "o más".
  rangosPresupuesto: {
    compra: {      // comprar e invertir
      "USD": [[50000, 200000, 5000], [200000, 500000, 10000], [500000, 1000000, 25000]],
      "Gs.": [[300000000, 1000000000, 25000000], [1000000000, 3000000000, 100000000], [3000000000, 7000000000, 250000000]]
    },
    alquiler: {    // presupuesto mensual
      "USD": [[200, 1500, 50], [1500, 4000, 100]],
      "Gs.": [[1500000, 10000000, 250000], [10000000, 30000000, 1000000]]
    }
  },

  formasDePago: [
    "Contado", "Crédito aprobado", "Crédito a tramitar",
    "Financiación de la desarrolladora", "Aún no lo definí"
  ],

  titulo: ["Sí", "No", "En trámite", "No lo sé"],

  plazos: ["De inmediato", "En 1 a 3 meses", "En más de 3 meses", "Todavía estoy evaluando"],

  /* ---------- PROPIEDADES ---------- */
  // Repositorio de GitHub donde se guarda la web (lo usa el panel admin.html).
  repositorio: "PacherAgustin/PacherInmuebles",
  rama: "main",
  tituloPropiedades: "Mis propiedades",
  subtituloPropiedades: "Portafolio",
  // Secciones de "Mis propiedades", en este orden. Una sección sin
  // propiedades cargadas no se muestra. "tipo" es como se nombra una sola.
  categorias: [
    { id: "pozo", nombre: "Departamentos en pozo", tipo: "Departamento" },
    { id: "terminados", nombre: "Departamentos terminados", tipo: "Departamento" },
    { id: "casas", nombre: "Casas", tipo: "Casa" },
    { id: "duplex", nombre: "Dúplex", tipo: "Dúplex" },
    { id: "terrenos", nombre: "Terrenos", tipo: "Terreno" },
    { id: "estancias", nombre: "Estancias y campos", tipo: "Estancia o campo" },
    { id: "locales", nombre: "Locales comerciales", tipo: "Local comercial" },
    { id: "oficinas", nombre: "Oficinas", tipo: "Oficina" },
    { id: "depositos", nombre: "Depósitos y galpones", tipo: "Depósito o galpón" }
  ],
  // Se muestra debajo de cada precio. Vacío = no se muestra.
  notaPrecio: "Precio referencial, a confirmar"
};
