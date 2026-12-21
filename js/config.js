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

  frase: "Contame qué buscás y te ayudo a comprar, alquilar o vender en Asunción y Gran Asunción.",

  // Sobre mí: 2 o 3 líneas. Cada elemento es un párrafo.
  sobreMi: [
    "Soy asesor inmobiliario en Royal Real Estate. Me especializo en departamentos en pozo y terminados, para venta y alquiler, en el eje corporativo de Asunción.",
    "También asesoro en operaciones con propiedades agrícolas y estancias.",
    "Mi forma de trabajar es simple: entender bien lo que necesitás y mostrarte solo opciones que tengan sentido para vos."
  ],

  // Imágenes (carpeta img/). Si la foto no existe, se muestra la inicial.
  foto: "img/perfil.jpg",
  logo: "img/logo-royal.jpg",    // Solo aparece arriba, en el inicio

  redes: {
    instagram: "https://www.instagram.com/pacherinmuebles/",
    tiktok: "https://www.tiktok.com/@pacher_inmuebles",
    facebook: ""                  // Vacío = no se muestra
  },

  /* ---------- MENSAJES ---------- */
  mensajeDirecto: "Hola Pacher, te escribo desde tu web.",

  /* ---------- OPCIONES DEL FILTRO ---------- */
  operaciones: [
    { id: "comprar",  texto: "Comprar" },
    { id: "alquilar", texto: "Alquilar" },
    { id: "vender",   texto: "Vender" },
    { id: "ponerAlquiler", texto: "Poner en alquiler" }
  ],

  tipos: [
    "Monoambiente", "Departamento", "Casa", "Dúplex", "Terreno",
    "Local comercial", "Oficina", "Depósito", "Otro"
  ],

  // Tipos en los que se pregunta por dormitorios
  tiposConDormitorios: ["Departamento", "Casa", "Dúplex"],

  dormitorios: ["1", "2", "3", "4 o más"],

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

  finalidades: ["Vivir", "Inversión", "Uso comercial"],

  formasDePago: [
    "Contado", "Crédito aprobado", "Crédito por tramitar",
    "Financiación propia", "No sé"
  ],

  titulo: ["Sí", "No", "En trámite", "No sé"],

  plazos: ["Ya", "1 a 3 meses", "Más de 3 meses", "Solo estoy mirando"],

  /* ---------- PROPIEDADES ---------- */
  maxPropiedades: 6,
  tituloPropiedades: "Propiedades en exclusiva",
  // Se muestra debajo de cada precio. Vacío = no se muestra.
  notaPrecio: "Precio referencial, a confirmar"
};
