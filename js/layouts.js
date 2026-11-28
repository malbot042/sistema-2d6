'use strict';

/* =========================================================
   js/layouts.js — Suelos, fondos, planos de ejemplo y conjuntos
   ---------------------------------------------------------
     TINTS, tintColor() ...... colores de fondo neutros del tablero
     TILE_STYLES ............. suelos, caminos, ríos y muros: nombre y color
                               (el dibujo de cada uno: clases .tile-<estilo> en style.css)
     LAYOUTS ................. planos de ejemplo hechos con elementos de la biblioteca
     thumbURL() .............. miniatura SVG de un plano o tablero
     SETS .................... conjuntos predefinidos (mesa de taberna, celda…)
   Planos y conjuntos describen cada elemento como
   [id de ELEMENTS, x, y, ancho, alto, giro] (ancho/alto solo en suelos y muros).
   Depende de svgURL (portraits.js).
   Para añadir un suelo o muro: entrada en TILE_STYLES, su clase en
   style.css y un elemento con «tile» en ELEMENTS (pieces.js); si es
   un muro, también en WALL_STYLES (app.js).
   ========================================================= */

/* Tonos de fondo: apagados, para que destaquen las fichas. */
const TINTS = {
  gris: ['Gris', '#bcb8ae'],
  piedra: ['Piedra', '#8f8b84'],
  arena: ['Arena', '#c9bc9c'],
  hierba: ['Hierba', '#97a286'],
  agua: ['Agua', '#8b9fa8'],
  pizarra: ['Pizarra', '#5d6165'],
  noche: ['Noche', '#34373f'],
};
const tintColor = t => (TINTS[t] || TINTS.gris)[1];

/* Suelos (zonas) y caminos/muros (tiras). El color sirve también para las miniaturas. */
const TILE_STYLES = {
  madera: { name: 'Suelo de madera', color: '#8a6a45' },
  baldosa: { name: 'Baldosas', color: '#b9b4aa' },
  losas: { name: 'Losas de piedra', color: '#7d786f' },
  metal: { name: 'Suelo metálico', color: '#6c757e' },
  hierba: { name: 'Hierba', color: '#6f8f4e' },
  arena: { name: 'Arena', color: '#d2bf8e' },
  lago: { name: 'Agua', color: '#3d7fb0' },
  lava: { name: 'Lava', color: '#d2541e' },
  alfombra: { name: 'Alfombra', color: '#7a2a2a' },
  nieve: { name: 'Nieve', color: '#e6edf2' },
  asfalto: { name: 'Asfalto', color: '#3a3c40' },
  tejado: { name: 'Tejado', color: '#4a4640' },
  datos: { name: 'Rejilla de datos', color: '#062012' },
  rio: { name: 'Río', color: '#3d7fb0' },
  sendero: { name: 'Sendero', color: '#a08560' },
  carretera: { name: 'Carretera', color: '#2f3135' },
  muro_piedra: { name: 'Muro de piedra', color: '#5f5a51' },
  muro_ladrillo: { name: 'Muro de ladrillo', color: '#8a4a33' },
  pared_metal: { name: 'Pared metálica', color: '#4d555e' },
  valla: { name: 'Valla', color: '#8a6a45' },
  via: { name: 'Vía de tren', color: '#5a5148' },
  puente: { name: 'Puente', color: '#9a6a3a' },
  muro_codigo: { name: 'Muro de código', color: '#0b3d1c' },
};

/* Planos de ejemplo (20×14). Cada elemento: [id de la biblioteca, x, y, ancho, alto, giro]. */
const LAYOUTS = {
  archivo: {
    name: 'Archivo Sur (oficinas)', tint: 'pizarra', genre: 'contemporaneo',
    items: [
      ['suelo-baldosa', 1, 1, 5, 6], ['suelo-madera', 7, 1, 7, 6], ['suelo-alfombra', 15, 1, 4, 6],
      ['suelo-metal', 1, 8, 5, 5], ['suelo-baldosa', 7, 8, 6, 5], ['suelo-asfalto', 14, 8, 5, 5],
      ['muro-ladrillo', 0, 0, 20, 1], ['muro-ladrillo', 0, 13, 20, 1], ['muro-ladrillo', 0, 1, 1, 12], ['muro-ladrillo', 19, 1, 1, 12],
      ['muro-ladrillo', 6, 1, 1, 3], ['muro-ladrillo', 6, 5, 1, 2], ['muro-ladrillo', 14, 1, 1, 2], ['muro-ladrillo', 14, 4, 1, 3],
      ['muro-ladrillo', 1, 7, 2, 1], ['muro-ladrillo', 4, 7, 6, 1], ['muro-ladrillo', 11, 7, 5, 1], ['muro-ladrillo', 17, 7, 2, 1],
      ['muro-ladrillo', 6, 8, 1, 2], ['muro-ladrillo', 6, 11, 1, 2], ['muro-ladrillo', 13, 8, 1, 5],
      ['puerta', 6, 4, 0, 0, 90], ['puerta', 14, 3, 0, 0, 90], ['puerta', 3, 7], ['puerta', 10, 7], ['puerta', 16, 7], ['puerta', 6, 10, 0, 0, 90],
      ['escritorio', 4, 4], ['silla-oficina', 4, 5], ['sofa', 1, 5], ['planta', 5, 1],
      ['estanteria', 8, 2], ['estanteria', 10, 2], ['estanteria', 12, 2], ['estanteria', 8, 4], ['estanteria', 10, 4], ['estanteria', 12, 4],
      ['escritorio', 16, 2], ['silla-oficina', 16, 3], ['estanteria', 18, 1], ['planta', 18, 5],
      ['servidor', 1, 9], ['servidor', 1, 11], ['servidor', 3, 9], ['servidor', 3, 11], ['terminal', 5, 12],
      ['escalera', 9, 10], ['peligro', 16, 10], ['caja', 15, 9], ['caja', 17, 11],
    ],
  },
  calles: {
    name: 'Cruce de calles', tint: 'pizarra', genre: 'contemporaneo',
    items: [
      ['suelo-baldosa', 0, 0, 8, 5], ['suelo-baldosa', 12, 0, 8, 5], ['suelo-baldosa', 0, 9, 8, 5], ['suelo-baldosa', 12, 9, 8, 5],
      ['suelo-tejado', 0, 0, 7, 4], ['suelo-tejado', 13, 0, 7, 4], ['suelo-tejado', 0, 10, 7, 4], ['suelo-tejado', 13, 10, 7, 4],
      ['carretera', 0, 5, 20, 4], ['carretera', 8, 0, 4, 5], ['carretera', 8, 9, 4, 5],
      ['coche', 4, 7, 0, 0, 90], ['coche', 15, 5, 0, 0, 270], ['coche', 10, 10],
      ['farola', 7, 4], ['farola', 12, 4], ['farola', 7, 9], ['farola', 12, 9],
      ['papelera', 5, 4], ['banco', 14, 4], ['barricada', 13, 7, 0, 0, 90],
    ],
  },
  tejados: {
    name: 'Tejados bajo la lluvia', tint: 'noche', genre: 'contemporaneo',
    items: [
      ['suelo-tejado', 0, 0, 6, 6], ['suelo-tejado', 7, 0, 6, 5], ['suelo-tejado', 14, 0, 6, 7],
      ['suelo-tejado', 0, 8, 8, 6], ['suelo-tejado', 9, 7, 5, 7], ['suelo-tejado', 15, 9, 5, 5],
      ['puente', 6, 2, 1, 1], ['puente', 13, 3, 1, 1], ['puente', 3, 6, 1, 2], ['puente', 11, 5, 1, 2], ['puente', 14, 10, 1, 1],
      ['chimenea', 2, 2], ['chimenea', 9, 1], ['chimenea', 17, 3], ['chimenea', 4, 10],
      ['ventana', 10, 3], ['ventana', 16, 1], ['antena', 1, 12], ['antena', 12, 9], ['barril', 18, 12], ['caja', 6, 12],
    ],
  },
  tuneles: {
    name: 'Túneles de metro', tint: 'piedra', genre: 'contemporaneo',
    items: [
      ['suelo-losas', 0, 1, 20, 3], ['via', 0, 4, 20, 2], ['suelo-baldosa', 0, 6, 20, 3], ['via', 0, 9, 20, 2], ['suelo-losas', 0, 11, 20, 2],
      ['muro-piedra', 0, 0, 20, 1], ['muro-piedra', 0, 13, 20, 1],
      ['columna', 3, 7], ['columna', 8, 7], ['columna', 13, 7], ['columna', 18, 7],
      ['escalera', 1, 1], ['banco', 5, 6], ['banco', 15, 8], ['papelera', 10, 6], ['farola', 11, 8],
      ['caja', 17, 2], ['caja', 18, 2], ['peligro', 12, 4], ['contenedor', 6, 11],
    ],
  },
  modulo: {
    name: 'Módulo de estación', tint: 'noche', genre: 'futurista',
    items: [
      ['suelo-metal', 1, 1, 6, 4], ['suelo-metal', 8, 1, 5, 4], ['suelo-metal', 14, 1, 5, 4], ['suelo-metal', 1, 6, 18, 3],
      ['suelo-metal', 1, 10, 8, 3], ['suelo-metal', 11, 10, 8, 3],
      ['pared-metal', 0, 0, 20, 1], ['pared-metal', 0, 13, 20, 1], ['pared-metal', 0, 1, 1, 12], ['pared-metal', 19, 1, 1, 12],
      ['pared-metal', 1, 5, 2, 1], ['pared-metal', 4, 5, 9, 1], ['pared-metal', 14, 5, 2, 1], ['pared-metal', 17, 5, 2, 1],
      ['pared-metal', 7, 1, 1, 4], ['pared-metal', 13, 1, 1, 4],
      ['pared-metal', 1, 9, 4, 1], ['pared-metal', 6, 9, 9, 1], ['pared-metal', 16, 9, 3, 1], ['pared-metal', 9, 10, 2, 3],
      ['puerta', 3, 5], ['puerta', 16, 5], ['puerta', 5, 9], ['puerta', 15, 9],
      ['consola', 9, 2], ['silla-mando', 10, 3], ['consola', 11, 2], ['mesa-holo', 3, 2], ['criogenia', 15, 2], ['criogenia', 17, 2],
      ['terminal', 18, 7], ['contenedor', 2, 11], ['contenedor', 4, 11], ['reactor', 14, 11], ['camara', 1, 6],
    ],
  },
  hangar: {
    name: 'Hangar de lanzaderas', tint: 'noche', genre: 'futurista',
    items: [
      ['suelo-metal', 1, 1, 18, 12], ['pared-metal', 0, 0, 20, 1], ['pared-metal', 0, 13, 20, 1], ['pared-metal', 0, 1, 1, 12], ['pared-metal', 19, 1, 1, 5], ['pared-metal', 19, 9, 1, 4],
      ['crucero', 8, 5], ['peligro', 7, 4], ['peligro', 11, 4],
      ['contenedor', 2, 2], ['contenedor', 3, 2], ['contenedor', 2, 3], ['caja', 4, 3],
      ['consola', 16, 1], ['consola', 15, 1], ['torreta', 17, 11], ['reactor', 2, 9], ['dron', 13, 10], ['terminal', 18, 6],
    ],
  },
  catacumbas: {
    name: 'Catacumbas', tint: 'piedra', genre: 'fantasia',
    items: [
      ['suelo-losas', 1, 1, 6, 5], ['suelo-losas', 1, 6, 2, 7], ['suelo-losas', 3, 10, 14, 3], ['suelo-losas', 8, 1, 11, 5], ['suelo-losas', 7, 6, 6, 4], ['suelo-losas', 15, 6, 4, 4],
      ['muro-piedra', 0, 0, 20, 1], ['muro-piedra', 0, 13, 20, 1], ['muro-piedra', 0, 1, 1, 12], ['muro-piedra', 19, 1, 1, 12],
      ['muro-piedra', 7, 1, 1, 4], ['muro-piedra', 3, 6, 4, 4], ['muro-piedra', 13, 6, 2, 4],
      ['sarcofago', 9, 2], ['sarcofago', 11, 2], ['sarcofago', 13, 2], ['sarcofago', 15, 2], ['altar', 10, 7], ['circulo', 9, 8],
      ['columna', 8, 6], ['columna', 12, 6], ['candelabro', 1, 1], ['candelabro', 18, 1], ['candelabro', 17, 12], ['estatua', 17, 7],
      ['cofre', 18, 9], ['trampa', 5, 11], ['escalera', 2, 2],
    ],
  },
  bosque: {
    name: 'Ruinas en el bosque', tint: 'hierba', genre: 'fantasia',
    items: [
      ['rio', 13, 0, 2, 14], ['sendero', 0, 11, 13, 1], ['puente', 13, 11, 2, 1], ['sendero', 15, 11, 5, 1], ['sendero', 9, 4, 1, 7],
      ['muro-piedra', 4, 2, 5, 1], ['muro-piedra', 4, 3, 1, 3], ['muro-piedra', 8, 3, 1, 2], ['columna', 5, 4], ['columna', 7, 4],
      ['roca', 1, 6], ['roca', 3, 6], ['roca', 2, 5], ['roca', 2, 8], ['altar', 2, 7],
      ['arbol', 10, 1], ['arbol', 11, 3], ['arbol', 17, 2], ['arbol', 18, 5], ['arbol', 16, 8], ['arbol', 11, 8], ['arbol', 1, 1], ['arbol', 0, 9], ['arbol', 6, 8], ['arbol', 18, 12],
      ['arbusto', 4, 9], ['arbusto', 16, 13], ['hoguera', 6, 12],
    ],
  },
};

/* Miniatura de un plano o tablero: fondo, suelos y caminos, y un punto por objeto. */
const _thumbCache = new Map();
function thumbURL(spec) {
  const key = JSON.stringify(spec);
  if (_thumbCache.has(key)) return _thumbCache.get(key);
  const { cols = 20, rows = 14, tint, tiles = [], dots = [] } = spec;
  let s = `<rect width="${cols}" height="${rows}" fill="${tintColor(tint)}"/>`;
  tiles.forEach(([style, x, y, w, h]) => (s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${(TILE_STYLES[style] || {}).color || '#888'}"/>`));
  dots.forEach(([x, y, n]) => (s += `<rect x="${x + 0.15}" y="${y + 0.15}" width="${n - 0.3}" height="${n - 0.3}" rx="${(n - 0.3) / 3}" fill="#1d1d1d" opacity=".55"/>`));
  const url = svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols} ${rows}" preserveAspectRatio="none">${s}</svg>`);
  _thumbCache.set(key, url);
  return url;
}

/* Conjuntos: grupos de elementos que se colocan de una vez. Cada elemento: [id, x, y, ancho, alto, giro]. */
const SETS = [
  { id: 'taberna', name: 'Mesa de taberna', g: ['fantasia', 'contemporaneo'], items: [['mesa-redonda', 1, 1], ['taburete', 0, 1], ['taburete', 2, 1], ['taburete', 1, 0], ['taburete', 1, 2]] },
  { id: 'comedor', name: 'Mesa con sillas', g: '*', items: [['mesa', 1, 1], ['mesa', 2, 1], ['silla', 1, 0, 0, 0, 180], ['silla', 2, 0, 0, 0, 180], ['silla', 1, 2], ['silla', 2, 2], ['silla', 0, 1, 0, 0, 90], ['silla', 3, 1, 0, 0, 270]] },
  { id: 'bar', name: 'Barra de bar', g: ['fantasia', 'contemporaneo', 'futurista'], items: [['estanteria', 0, 0], ['estanteria', 1, 0], ['estanteria', 2, 0], ['barril', 3, 0], ['barra', 0, 1], ['barra', 1, 1], ['barra', 2, 1], ['taburete', 0, 2], ['taburete', 1, 2], ['taburete', 2, 2]] },
  { id: 'campamento', name: 'Campamento', g: ['fantasia', 'contemporaneo', 'magia'], items: [['tienda', 0, 0], ['tienda', 4, 0], ['hoguera', 2, 2], ['tronco', 1, 3], ['tronco', 3, 3], ['sacos', 4, 4], ['barril', 0, 4]] },
  { id: 'altar', name: 'Altar ritual', g: ['fantasia', 'magia'], items: [['candelabro', 0, 0], ['altar', 2, 0], ['candelabro', 4, 0], ['circulo', 1.5, 1.5], ['runa', 0, 3], ['runa', 4, 3]] },
  { id: 'celda', name: 'Celda', g: ['fantasia', 'magia', 'contemporaneo'], items: [['suelo-losas', 0, 0, 4, 4], ['muro-piedra', 0, 0, 4, 1], ['muro-piedra', 0, 3, 4, 1], ['muro-piedra', 0, 1, 1, 2], ['verja', 3, 1, 0, 0, 90], ['verja', 3, 2, 0, 0, 90], ['cama', 1, 1], ['sacos', 2, 2]] },
  { id: 'mercado', name: 'Puesto de mercado', g: ['fantasia', 'contemporaneo'], items: [['mesa', 0, 0], ['mesa', 1, 0], ['sacos', 2, 0], ['caja', 0, 1], ['caja', 1, 1], ['barril', 2, 1]] },
  { id: 'dormitorio', name: 'Dormitorio', g: '*', items: [['alfombra-redonda', 1, 1], ['cama', 0, 0], ['lampara', 1, 0], ['cama', 2, 0], ['cofre', 0, 2], ['cofre', 2, 2]] },
  { id: 'oficina', name: 'Puesto de oficina', g: ['contemporaneo', 'futurista'], items: [['escritorio', 0, 0], ['portatil', 0, 0], ['silla-oficina', 0, 1], ['archivador', 1, 0], ['planta', 2, 0], ['papelera', 1, 1]] },
  { id: 'cocina', name: 'Cocina', g: ['contemporaneo', 'futurista'], items: [['cocina', 0, 0], ['horno', 1, 0], ['lavabo', 2, 0], ['nevera', 3, 0], ['mesa', 1, 2], ['mesa', 2, 2], ['silla', 0, 2, 0, 0, 90], ['silla', 3, 2, 0, 0, 270]] },
  { id: 'mando', name: 'Puente de mando', g: ['futurista'], items: [['terminal', 0, 1], ['consola', 1, 0], ['consola', 2, 0], ['consola', 3, 0], ['terminal', 4, 1], ['mesa-holo', 2, 1], ['silla-mando', 2, 2]] },
  { id: 'laboratorio', name: 'Laboratorio', g: ['futurista', 'ciber'], items: [['camilla', 0, 0], ['terminal', 1, 0], ['criogenia', 2, 0], ['servidor', 3, 0], ['robot', 1, 2]] },
  { id: 'barricada', name: 'Barricada', g: '*', items: [['barricada', 0, 0], ['barricada', 1, 0], ['barricada', 2, 0], ['sacos', 0, 1], ['caja', 1, 1], ['sacos', 2, 1]] },
  { id: 'claro', name: 'Claro del bosque', g: ['fantasia', 'magia'], items: [['arbol', 0, 0], ['pino', 2, 0], ['arbol', 4, 0], ['pino', 0, 2], ['flores', 2, 2], ['pino', 4, 2], ['seta', 1, 1], ['roca', 3, 1], ['arbol', 0, 4], ['arbusto', 2, 4], ['arbol', 4, 4], ['seta', 3, 3]] },
];
