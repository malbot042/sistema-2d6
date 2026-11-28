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
     MANIOBRAS, M() .......... catálogo de Maniobras especiales
     CLOCK_TYPES, BANDS ...... tipos de Reloj y bandas de resultado
     COLORS, RANDOM .......... colores de ficha y tablas de personajes al azar
     PREGENS, P() ............ personajes pregenerados (P describe su rostro)
     ADVENTURES, SCENES ...... aventuras completas y escenas sueltas
   Se carga el primero y no depende de nada.
   Para añadir una aventura: un objeto en ADVENTURES con id, tono,
   title, pcs (ids de PREGENS), clocks, threats y boards (planos
   de LAYOUTS); «manual» enlaza su capítulo en MANUAL.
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
const M = name => ({ ...MANIOBRAS.find(m => m.name === name) });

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

/* ---------- Personajes pregenerados ---------- */

const P = (skin, hair, hairColor, outfit, outfitColor, acc, bg, eyes = '#3b2a1a', mood = 'serio') =>
  ({ skin, hair, hairColor, outfit, outfitColor, acc, bg, eyes, mood });

const PREGENS = [
  // Urbano-noir / Mutantes
  {
    pid: 'valeria', tono: 'noir', name: 'Valeria Ríos', concept: 'Periodista de sucesos', color: '#e0a030',
    reparto: 'especializado', attrs: { fue: 0, agi: 1, int: 3, pre: 2 },
    aspects: ['Ojo de la vieja guardia que nunca olvida un rostro', 'Mis titulares tienen enemigos'],
    maniobras: [M('Dar pie certero')], heridasMax: 3, notes: 'Grabadora, credencial de prensa caducada, ganzúas.',
    portrait: P('#e8b98f', 'largo', '#2a1a12', 'gabardina', '#8a6a44', ['pendiente'], '#5a4632', '#3b2a1a', 'mueca'),
  },
  {
    pid: 'mateo', tono: 'noir', name: 'Mateo Quiroga', concept: 'Mensajero de los tejados', color: '#4fb3d9',
    reparto: 'equilibrado', attrs: { fue: 2, agi: 2, int: 1, pre: 1 },
    aspects: ['Reflejos eléctricos bajo lluvia de plomo', 'Nunca dejo un encargo a medias'],
    maniobras: [M('Romper contacto')], heridasMax: 3, notes: 'Bici de piñón fijo, mochila estanca, radio de banda corta.',
    portrait: P('#c99067', 'rizado', '#1b1b1b', 'sudadera', '#3d5a80', ['perilla'], '#2e3b4e', '#3b2a1a', 'sonrisa'),
  },
  {
    pid: 'nerea', tono: 'noir', name: 'Nerea Salas', concept: 'Mutante de estática', color: '#b07cd8',
    reparto: 'especializado', attrs: { fue: 0, agi: 1, int: 2, pre: 3 },
    aspects: ['Piel de estática y cableado vivo', 'Las luces parpadean cuando me altero'],
    maniobras: [{ name: 'Pulso estático', type: 'Rasgo/Poder', desc: 'Descargas un pulso que apaga luces, cámaras y cerraduras electrónicas cercanas durante unos instantes.' }],
    heridasMax: 3, notes: 'Guantes de goma, destornillador, un recorte del Canal Trece.',
    portrait: P('#f3d2b3', 'cresta', '#5b7bd6', 'chaqueta', '#26262b', ['venas de energía'], '#1f2a44', '#7df9ff', 'serio'),
  },
  {
    pid: 'iker', tono: 'noir', name: 'Iker Montes', concept: 'Ex-policía de Asuntos Internos', color: '#e57373',
    reparto: 'especializado', attrs: { fue: 3, agi: 0, int: 1, pre: 2 },
    aspects: ['Placa vieja, puños nuevos', 'Deudas viejas en cada esquina'],
    maniobras: [M('Cubrir el flanco')], heridasMax: 4, notes: 'Revólver reglamentario, petaca, libreta de contactos.',
    portrait: P('#a86c45', 'rapado', '#1b1b1b', 'traje', '#2f3237', ['barba', 'cicatriz'], '#3a2f2a', '#3b2a1a', 'serio'),
  },
  // Ciencia ficción
  {
    pid: 'kael', tono: 'scifi', name: 'Kael Varro', concept: 'Infante de marina retirado', color: '#e57373',
    reparto: 'equilibrado', attrs: { fue: 2, agi: 1, int: 1, pre: 2 },
    aspects: ['Exotraje de rescate de cuarta generación', 'La calma de quien ha visto el vacío'],
    maniobras: [M('Cubrir el flanco')], heridasMax: 4, notes: 'Carabina de pulsos, baliza de rescate, parches médicos.',
    portrait: P('#7c4a2d', 'rapado', '#111111', 'armadura', '#56606b', ['cicatriz'], '#1c2a36', '#3b2a1a', 'serio'),
  },
  {
    pid: 'ishani', tono: 'scifi', name: 'Ishani Doss', concept: 'Técnica de soporte vital', color: '#ff9f5a',
    reparto: 'especializado', attrs: { fue: 0, agi: 2, int: 3, pre: 1 },
    aspects: ['Nadie conoce los conductos como yo', 'Le debo la vida a la tripulación equivocada'],
    maniobras: [M('Dar pie certero')], heridasMax: 3, notes: 'Multiherramienta, sellador de brechas, tablet de diagnóstico.',
    portrait: P('#a86c45', 'moño', '#1b1b1b', 'mono', '#c96f2d', ['gafas'], '#24343f', '#3b2a1a', 'sonrisa'),
  },
  {
    pid: 'teo', tono: 'scifi', name: 'Teo-7', concept: 'Sintético de navegación', color: '#4dd0c0',
    reparto: 'equilibrado', attrs: { fue: 1, agi: 2, int: 2, pre: 1 },
    aspects: ['Implantes ópticos con firmware pirata', 'Los protocolos me pesan más que el miedo'],
    maniobras: [{ name: 'Sobrecarga de sistemas', type: 'Rasgo/Poder', desc: 'Te conectas a una red cercana para abrir, cerrar o cegar un sistema automatizado durante una escena corta.' }],
    heridasMax: 3, notes: 'Puerto de datos en la muñeca, mapas estelares cifrados.',
    portrait: P('#d8dde2', 'rapado', '#9aa3ab', 'mono', '#2c3e50', ['ojo cibernético'], '#14202c', '#5cc8ff', 'serio'),
  },
  {
    pid: 'mara', tono: 'scifi', name: 'Mara Quell', concept: 'Piloto contrabandista', color: '#f06fa8',
    reparto: 'especializado', attrs: { fue: 0, agi: 3, int: 1, pre: 2 },
    aspects: ['En busca y captura en tres sistemas', 'Pilotaría una lata por un campo de asteroides'],
    maniobras: [M('Romper contacto')], heridasMax: 3, notes: 'Pistola de bengalas, códigos de atraque falsos.',
    portrait: P('#f3d2b3', 'largo', '#a3362a', 'chaqueta', '#6b4a2b', ['visor'], '#2a2238', '#3f8a4c', 'mueca'),
  },
  // Fantasía ancestral
  {
    pid: 'dario', tono: 'fantasia', name: 'Darío de Ceniza', concept: 'Guardián de linaje', color: '#ff9f5a',
    reparto: 'especializado', attrs: { fue: 2, agi: 0, int: 1, pre: 3 },
    aspects: ['Sangre del linaje de ceniza', 'Juramento roto que aún me persigue'],
    maniobras: [{ name: 'Llama del linaje', type: 'Rasgo/Poder', desc: 'Despiertas el fuego de tu sangre para abrir un sello, iluminar la oscuridad o hacer retroceder a los muertos.' }],
    heridasMax: 4, notes: 'Espada larga, medallón familiar, cuerno de caza.',
    portrait: P('#c99067', 'corto', '#3a2a22', 'armadura', '#6d5a45', ['pintura de guerra'], '#4a2a1e', '#c08a2a', 'serio'),
  },
  {
    pid: 'ilsa', tono: 'fantasia', name: 'Ilsa Rama-Alta', concept: 'Cazadora de ruinas', color: '#66bb6a',
    reparto: 'especializado', attrs: { fue: 0, agi: 3, int: 2, pre: 1 },
    aspects: ['Ojos de halcón bajo la capucha', 'Nunca rechazo un mapa del tesoro'],
    maniobras: [M('Romper contacto')], heridasMax: 3, notes: 'Arco corto, cuerda con garfio, mapas a medio copiar.',
    portrait: P('#e8b98f', 'capucha', '#8a5a2b', 'túnica', '#3f5a2e', [], '#2d3b24', '#3f8a4c', 'mueca'),
  },
  {
    pid: 'brannoc', tono: 'fantasia', name: 'Brannoc', concept: 'Guerrero veterano', color: '#e0a030',
    reparto: 'equilibrado', attrs: { fue: 2, agi: 2, int: 1, pre: 1 },
    aspects: ['Cuerpo de corteza y savia antigua', 'Corazón de lobo, modales de lobo'],
    maniobras: [M('Cubrir el flanco')], heridasMax: 4, notes: 'Hacha de dos manos, escudo astillado, odre de hidromiel.',
    portrait: P('#e8b98f', 'trenzas', '#c9a15b', 'armadura', '#7d6b55', ['barba'], '#3b3226', '#2f6f9f', 'sonrisa'),
  },
  {
    pid: 'yuna', tono: 'fantasia', name: 'Yuna del Paso Helado', concept: 'Erudita de runas', color: '#4fb3d9',
    reparto: 'especializado', attrs: { fue: 0, agi: 1, int: 3, pre: 2 },
    aspects: ['Las runas me hablan en sueños', 'Frágil como el hielo de primavera'],
    maniobras: [{ name: 'Palabra rúnica', type: 'Rasgo/Poder', desc: 'Pronuncias una runa que sella, revela o rompe un umbral mágico. En 7–9 avanza un Reloj de Inestabilidad.' }],
    heridasMax: 3, notes: 'Bastón de abedul, tablillas rúnicas, tiza de hueso.',
    portrait: P('#f3d2b3', 'largo', '#f0f0f0', 'túnica', '#2f4f7f', ['diadema'], '#22304a', '#5cc8ff', 'serio'),
  },
];

/* ---------- Aventuras y escenas preparadas ---------- */

const ADVENTURES = [
  {
    id: 'cota-cero', tono: 'noir', manual: 'cota-cero',
    title: 'El último tren de Cota Cero',
    premise: 'Una baliza en desuso, el «Canal Trece», emite coordenadas desde una estación clausurada bajo la ciudad. Quien controle el archivo oculto en los túneles podrá manipular una red de vigilancia y mutaciones latentes antes del amanecer.',
    length: '2 sesiones · ~4 h',
    pcs: ['valeria', 'mateo', 'nerea', 'iker'],
    clocks: [
      ['Cerco de la facción / Patrullas', 6, 'amenaza', 'Cierran las salidas y lanzan una emboscada coordinada.'],
      ['Descifrado de la señal / Acceso al archivo', 4, 'investigacion', 'Se abre la bóveda subterránea.'],
      ['Inestabilidad de la señal', 4, 'inestabilidad', 'Altera el terreno; tirada de Presencia o Intelecto para no quedar Aturdido.'],
    ],
    threats: [
      { name: 'Patrulla de Contención', trait: 'Disciplinada, linternas tácticas, bloquea rutas.', clock: 0, coste: 'Deja Suprimido o Expuesto, o +1 al Cerco.', fallo: '+2 al Cerco o inflige una Herida.', full: 'Emboscada coordinada.',
        portrait: P('#c99067', 'casco', '#2a2f36', 'armadura', '#2f3540', ['visor'], '#4a1a1a', '#3b2a1a', 'serio'), color: '#e57373' },
      { name: 'Operador de Señal', trait: 'Provoca pulsos, cortes de luz o picos de poder.', clock: 2, coste: 'Corte de luz, +1 a Inestabilidad.', fallo: 'Pico de poder: un personaje queda Aturdido.', full: 'Altera el terreno o fuerza tirada para no quedar Aturdido.',
        portrait: P('#d9c4b0', 'capucha', '#111111', 'túnica', '#1e2230', ['venas de energía'], '#24163a', '#7df9ff', 'mueca'), color: '#b07cd8' },
    ],
    boards: [
      { name: 'Archivo Sur', layout: 'archivo', pcs: [[1, 2], [2, 2], [1, 3], [2, 3]], npcs: [[0, 11, 9]] },
      { name: 'Persecución: calles', layout: 'calles', pcs: [[1, 6], [2, 6]], npcs: [[0, 16, 6]] },
      { name: 'Persecución: tejados', layout: 'tejados', pcs: [[1, 2], [2, 2]] },
      { name: 'Túneles de metro', layout: 'tuneles', pcs: [[2, 1], [3, 1], [2, 2], [3, 2]], npcs: [[1, 15, 11]] },
    ],
  },
  {
    id: 'sector-cero', tono: 'scifi', manual: 'sector-cero',
    title: 'La última lanzadera del Sector Cero',
    premise: 'Una baliza de emergencia en una frecuencia obsoleta repite coordenadas desde el Módulo Sur, un ala clausurada de la estación. Quien recupere el núcleo de datos antes de la purga controlará los protocolos de evacuación.',
    length: '2 sesiones · ~4 h',
    pcs: ['kael', 'ishani', 'teo', 'mara'],
    clocks: [
      ['Cerco corporativo / Seguridad del sector', 6, 'amenaza', 'Sellan los mamparos y lanzan una emboscada coordinada.'],
      ['Descifrado de la baliza / Acceso al núcleo', 4, 'investigacion', 'Se abre la bóveda de datos.'],
      ['Soporte vital del sector', 4, 'inestabilidad', 'Fallo de presión: el entorno se vuelve hostil.'],
    ],
    threats: [
      { name: 'Equipo de contención', trait: 'Fuego de supresión y drones; cierran pasillos.', clock: 0, coste: 'Deja Suprimido, o +1 al Cerco.', fallo: '+2 al Cerco o una Herida.', full: 'Mamparos sellados.',
        portrait: P('#a86c45', 'casco', '#e8e8e8', 'armadura', '#d8dde2', ['visor'], '#3a1d1d', '#3b2a1a', 'serio'), color: '#e57373' },
      { name: 'MADRE-9, IA del sector', trait: 'Quiere purgar el módulo y a todo testigo.', clock: 2, coste: 'Corta la luz o bloquea una puerta.', fallo: 'Abre una esclusa: +2 a Soporte vital.', full: 'Purga total del módulo.',
        portrait: P('#9fd8ff', 'rapado', '#9fd8ff', 'mono', '#0d2238', ['ojo cibernético'], '#06121f', '#ff3b3b', 'serio'), color: '#4fb3d9' },
    ],
    boards: [
      { name: 'Módulo Sur', layout: 'modulo', pcs: [[1, 6], [2, 6], [1, 7], [2, 7]], npcs: [[0, 17, 6]] },
      { name: 'Hangar de lanzaderas', layout: 'hangar', pcs: [[1, 11], [2, 11], [1, 12], [2, 12]], npcs: [[0, 17, 2]] },
    ],
  },
  {
    id: 'eco-catacumbas', tono: 'fantasia',
    title: 'El eco de las catacumbas',
    premise: 'Un eco rúnico resuena bajo la ciudadela en ruinas. Quien despierte la cripta sellada controlará los antiguos juramentos antes del alba… si el guardián de hueso no despierta primero.',
    length: '2 sesiones · ~4 h',
    pcs: ['dario', 'ilsa', 'brannoc', 'yuna'],
    clocks: [
      ['Guardia del Concilio', 6, 'amenaza', 'Rodean la entrada y os cortan la retirada.'],
      ['Sello de la cripta', 4, 'investigacion', 'El sello cede y la cripta se abre.'],
      ['Despertar del guardián', 4, 'inestabilidad', 'El guardián de hueso se alza.'],
    ],
    threats: [
      { name: 'Guardia del Concilio', trait: 'Lanzas, antorchas y órdenes de no dejar testigos.', clock: 0, coste: 'Deja Acorralado, o +1 a la Guardia.', fallo: '+2 a la Guardia o una Herida.', full: 'Os cortan la retirada.',
        portrait: P('#e8b98f', 'casco', '#8d939b', 'armadura', '#8d939b', ['barba'], '#3a2418', '#3b2a1a', 'serio'), color: '#e57373' },
      { name: 'El Guardián de hueso', trait: 'Un juramento antiguo hecho carne muerta.', clock: 2, coste: 'Un temblor: queda Amedrentado quien lo mire.', fallo: 'Su eco hiere: una Herida o +2 al Despertar.', full: 'Se alza y bloquea la salida.',
        portrait: P('#ddd5c2', 'rapado', '#b9b1a0', 'túnica', '#2b2620', ['venas de energía'], '#141210', '#7df9ff', 'serio'), color: '#d4d4d4' },
    ],
    boards: [
      { name: 'Camino de las ruinas', layout: 'bosque', pcs: [[1, 11], [2, 11], [1, 12], [2, 12]], npcs: [[0, 15, 3]] },
      { name: 'Catacumbas', layout: 'catacumbas', pcs: [[2, 2], [3, 2], [2, 3], [3, 3]], npcs: [[1, 10, 7]] },
    ],
  },
];

const SCENES = [
  {
    id: 'chase', title: 'Persecución dividida', layout: 'calles',
    desc: 'Dos frentes (calles y tejados) con Relojes de Ruta/Huida y Cerco/Acoso de 6 segmentos.',
    clocks: [['Ruta / Huida', 6, 'ruta', 'Llegáis a la meta.'], ['Cerco / Acoso', 6, 'amenaza', 'Os cortan el paso.']],
    boards: [{ name: 'Frente: calles', layout: 'calles' }, { name: 'Frente: tejados', layout: 'tejados' }],
  },
  {
    id: 'infiltracion', title: 'Infiltración', layout: 'archivo',
    desc: 'Reloj de Alerta/Sospecha (4) contra Pista/Acceso (6), sin contar guardias ni segundos.',
    clocks: [['Alerta / Sospecha', 4, 'amenaza', 'Salta la alarma general.'], ['Pista / Acceso', 6, 'investigacion', 'Tenéis lo que vinisteis a buscar.']],
    boards: [{ name: 'Infiltración', layout: 'archivo' }],
  },
  {
    id: 'asedio', title: 'Defensa de una posición', layout: 'hangar',
    desc: 'Aguantar hasta que llegue la extracción: Refuerzos (6) contra Brecha en la defensa (4).',
    clocks: [['Llega la extracción', 6, 'ruta', 'Podéis salir.'], ['Brecha en la defensa', 4, 'amenaza', 'Rompen la línea.']],
    boards: [{ name: 'Defensa', layout: 'hangar' }],
  },
];
