'use strict';

/* =========================================================
   js/data.js — Datos del Sistema Dinámico 2d6
   ---------------------------------------------------------
   Las reglas y el contenido del juego como datos, sin lógica:
     ATTRS, ATTR, ATTR_MAX ... los cuatro Atributos (fue, agi, int, pre)
     REPARTOS ................ repartos válidos al crear personaje
     ESTADOS ................. Estados (los nombres visibles van en TONOS)
     TONOS ................... ambientaciones: noir, scifi, fantasia
     SKINS ................... los seis estilos visuales y su ambientación
     MANIOBRAS ............... catálogo de Maniobras especiales
     CLOCK_TYPES, BANDS ...... tipos de Reloj y bandas de resultado
     COLORS, RANDOM .......... colores de ficha y tablas de personajes al azar
   Se carga el primero y no depende de nada.
   ========================================================= */

const ATTRS = [
  { key: 'fue', name: 'Fuerza', full: 'Fuerza/Vigor', hint: 'Impacto físico, aguante, esfuerzo bruto' },
  { key: 'agi', name: 'Agilidad', full: 'Agilidad/Reflejos', hint: 'Esquiva, precisión, maniobras, sigilo' },
  { key: 'int', name: 'Intelecto', full: 'Intelecto/Astucia', hint: 'Análisis, sistemas, atajos, investigación' },
  { key: 'pre', name: 'Presencia', full: 'Presencia/Voluntad', hint: 'Temple, persuasión, desvío, apoyo' },
];
const ATTR = Object.fromEntries(ATTRS.map(a => [a.key, a]));
const ATTR_MAX = 3;

const REPARTOS = {
  equilibrado: { label: 'Equilibrado (+2, +2, +1, +1)', values: [2, 2, 1, 1] },
  especializado: { label: 'Especializado (+3, +2, +1, +0)', values: [3, 2, 1, 0] },
  libre: { label: 'Libre (sin validar)', values: null },
};

const ESTADOS = [
  { key: 'expuesto', hint: '−1 al cubrirte, esquivar o evitar ser blanco claro' },
  { key: 'aturdido', hint: '−1 a claridad mental, puntería o coordinación fina' },
  { key: 'cansado', hint: '−1 a esfuerzos sostenidos, carreras o resistencia' },
  { key: 'amedrentado', hint: '−1 al plantar cara o presionar a una amenaza' },
  { key: 'suprimido', hint: '−1 al avanzar, asomar o actuar bajo fuego o presión' },
];

const TONOS = {
  noir: {
    label: 'Urbano-noir / Mutantes', skin: 'expediente',
    estados: { expuesto: 'Expuesto', aturdido: 'Aturdido', cansado: 'Cansado', amedrentado: 'Amedrentado', suprimido: 'Suprimido' },
  },
  scifi: {
    label: 'Ciencia ficción', skin: 'holo',
    estados: { expuesto: 'Expuesto', aturdido: 'Aturdido', cansado: 'Cansado', amedrentado: 'Amedrentado', suprimido: 'Suprimido' },
  },
  fantasia: {
    label: 'Fantasía ancestral', skin: 'pergamino',
    estados: { expuesto: 'Expuesto', aturdido: 'Aturdido', cansado: 'Cansado', amedrentado: 'Amedrentado', suprimido: 'Acorralado' },
  },
};

/* Estilos visuales: cada uno es un archivo en themes/ */
const SKINS = [
  { id: 'expediente', name: 'Expediente', desc: 'Urbano-noir: carpetas, sellos y máquina de escribir.', tono: 'noir', colors: ['#15120d', '#e0a63e', '#ece2cc'], font: 'Special Elite' },
  { id: 'neon', name: 'Neón mutante', desc: 'Mutantes en la Sombra: lluvia, neón y callejones.', tono: 'noir', colors: ['#0d0a14', '#ff3fa4', '#3ff0ff'], font: 'Bebas Neue' },
  { id: 'holo', name: 'Puente holográfico', desc: 'Ciencia ficción limpia: cristal, azul y datos.', tono: 'scifi', colors: ['#08111e', '#5cc8ff', '#d9ecff'], font: 'Orbitron' },
  { id: 'terminal', name: 'Terminal', desc: 'Ciencia ficción retro: fósforo verde y líneas de barrido.', tono: 'scifi', colors: ['#040904', '#39ff7a', '#b8ffcf'], font: 'VT323' },
  { id: 'pergamino', name: 'Pergamino', desc: 'Fantasía ancestral: papel envejecido y tinta roja.', tono: 'fantasia', colors: ['#e6d7b8', '#8e2c1c', '#3a2816'], font: 'Cinzel' },
  { id: 'grimorio', name: 'Grimorio', desc: 'Fantasía oscura: cuero, oro y velas.', tono: 'fantasia', colors: ['#12100c', '#c9a227', '#e8dcc0'], font: 'Cinzel' },
];

const MANIOBRA_TIPOS = ['Táctica', 'Defensiva', 'Apoyo', 'Rasgo/Poder'];
const MANIOBRAS = [
  { name: 'Cubrir el flanco', type: 'Táctica', desc: 'Cuando un aliado va a recibir un golpe o coste, interpones tu posición para absorber tú la complicación o el Estado a cambio de actuar en el siguiente movimiento.' },
  { name: 'Romper contacto', type: 'Defensiva', desc: 'Tras una acción arriesgada, te apartas a cobertura o terreno seguro y evitas quedar Expuesto o Suprimido por ese movimiento.' },
  { name: 'Dar pie certero', type: 'Apoyo', desc: 'Preparas el terreno, distraes o señalas un punto débil; el siguiente aliado que actúe sobre ese objetivo obtiene +1 adicional si su acción encaja con tu ayuda.' },
  { name: 'Descarga o rasgo desatado', type: 'Rasgo/Poder', desc: 'Canalizas un poder, tecnología o don ancestral para alterar el entorno (apagar luces, abrir brecha, desorientar) con un efecto narrativo claro acordado con la DJ.' },
];
const CLOCK_TYPES = {
  investigacion: { label: 'Investigación / Objetivo', color: '#4fb3d9' },
  amenaza: { label: 'Amenaza / Cerco', color: '#e0624f' },
  inestabilidad: { label: 'Inestabilidad / Corrupción', color: '#b07cd8' },
  ruta: { label: 'Ruta / Huida', color: '#5cb85c' },
};

const BANDS = {
  limpio: { label: 'Éxito limpio', range: '10+', desc: 'Logras el objetivo sin complicaciones añadidas.' },
  coste: { label: 'Éxito con coste', range: '7–9', desc: 'Lo logras, pero pagas: complicación, Estado, Herida, pérdida de tiempo/recurso o +1 a un Reloj.' },
  fallo: { label: 'Fallo / giro duro', range: '6−', desc: 'La situación empeora, se activa una amenaza (+2 a un Reloj si aplica) y ganas +1 Impulso.' },
};

const COLORS = ['#e0a030', '#4fb3d9', '#e57373', '#66bb6a', '#b07cd8', '#f06fa8', '#d4d4d4', '#f0e050', '#4dd0c0', '#ff9f5a'];

const RANDOM = {
  noir: {
    names: ['Valeria Ríos', 'Mateo Quiroga', 'Nerea Salas', 'Iker Montes', 'Lucía «Estática» Vidal', 'Bruno Ferrer', 'Sabela Cruz', 'Gael Ortiz'],
    concepts: ['Periodista de sucesos', 'Ex-policía de Asuntos Internos', 'Mensajera mutante', 'Hacker de los túneles', 'Detective privado', 'Médica clandestina'],
    aspects: ['Reflejos eléctricos bajo lluvia de plomo', 'Ojo de la vieja guardia que nunca olvida un rostro', 'Piel de estática y cableado vivo', 'Deudas viejas en cada esquina', 'Sombra que se pega a las paredes', 'Mi mutación asoma cuando me altero', 'Voz que nadie se atreve a contradecir'],
  },
  scifi: {
    names: ['Kael Varro', 'Ishani Doss', 'Teo-7', 'Mara Quell', 'Rook Asante', 'Ilya Brandt', 'Nadia Okoro'],
    concepts: ['Piloto de rescate', 'Técnica de soporte vital', 'Infante de marina retirado', 'Navegante con implantes', 'Contrabandista de datos', 'Xenobióloga'],
    aspects: ['Exotraje de rescate de cuarta generación', 'Implantes ópticos con firmware pirata', 'Nadie conoce los conductos como yo', 'En busca y captura en tres sistemas', 'La calma de quien ha visto el vacío', 'Le debo la vida a la tripulación equivocada'],
  },
  fantasia: {
    names: ['Darío de Ceniza', 'Ilsa Rama-Alta', 'Brannoc', 'Yuna del Paso Helado', 'Odrán el Tejedor', 'Maela Hoz-de-Plata'],
    concepts: ['Guardián de linaje', 'Cazadora de ruinas', 'Juglar con pacto', 'Guerrero veterano', 'Erudito de runas', 'Druida errante'],
    aspects: ['Sangre del linaje de ceniza', 'Cuerpo de corteza y savia antigua', 'Juramento roto que aún me persigue', 'Las runas me hablan en sueños', 'Hoja heredada que nunca falla… dos veces', 'Corazón de lobo, modales de lobo'],
  },
};

