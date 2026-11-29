'use strict';

/* =========================================================
   js/app.js — Sistema Dinámico 2d6: la aplicación
   ---------------------------------------------------------
   Estado, vistas, mapa y eventos. Se carga el último: usa
   data.js, portraits.js, layouts.js, pieces.js y manual.js.

   Cómo funciona
   - Estado: un solo objeto «state» (ver defaultState) que se
     guarda como JSON en localStorage; exportar/importar partida
     es ese mismo JSON. save() guarda con retardo y apunta el
     deshacer; commit() guarda y vuelve a pintar.
   - Pintado imperativo: cada vista se reconstruye con plantillas
     de texto (innerHTML). Durante arrastres, zoom o pincel se
     toca el DOM directamente y se guarda al soltar.
   - Eventos delegados: los botones llevan data-* y un oyente
     por zona (bind) decide qué hacer.
   - ?vista=jugadores (PLAYER): la misma web en modo solo mapa,
     sincronizada con la del DJ por el evento «storage».

   Orden de los bloques (comentarios «---------- Nombre ----------»):
     Estado · Utilidades de interfaz · Probabilidades · Relojes ·
     Personajes · Tableros · Aventuras y escenas · Escenas a medida ·
     Render · Inicio · Tirador · Mesa · Vista de jugadores ·
     Niebla de guerra · Mapa (puntero, zoom, regla, colocación) ·
     Selección múltiple y conjuntos · Construir · Generador de planos ·
     Exportar e importar un mapa · Menú contextual · Atajos ·
     Deshacer · vistas de Personajes, Relojes, Amenazas, Reglas y
     Manual · Direcciones navegables (#mapa, #dados…) · Eventos · arranque.
   El narrador IA va aparte, en js/narrador.js.
   Documentación ampliada: js/README.md.
   ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => arr.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);
const bandOf = total => (total >= 10 ? 'limpio' : total >= 7 ? 'coste' : 'fallo');

const STORAGE_KEY = 'sd2d6-state-v2';
// Versión de los archivos (index.html la pone en cada <script>) para que la caché no mezcle versiones
const ASSET_V = new URL(document.currentScript.src).searchParams.get('v') || '';
const OLD_STORAGE_KEY = 'sd2d6-state-v1';
// Segunda ventana para la mesa de los jugadores: solo el mapa, sin lo oculto y con la niebla opaca
const PLAYER = new URLSearchParams(location.search).get('vista') === 'jugadores';
const CELL = 48;
const DEFAULT_SCALE = 1.5;  // metros por casilla

/* ---------- Estado ----------
   state = { version, tono, skin, tab, zoom,
     ui: preferencias de la interfaz (panel abierto, zoom, rejilla, herramienta, favoritos…),
     characters, clocks, threats, boards, activeBoard,
     sets (conjuntos guardados), assets (imágenes propias como data: URL), log, roller }

   Tablero: { id, name, cols, rows, scale (m por casilla), tint, showGrid, coords,
     bg + bgW/bgH/bgS/bgX/bgY (imagen de fondo y ajuste de su rejilla),
     bgNote + mapPrev (imagen de escena dibujada por el narrador y el mapa que había antes),
     paint { 'x,y': estilo } (suelo pintado), fog { on, open { 'x,y': 1 } }, tokens }

   Ficha (todo lo que hay en el mapa):
     id, label, kind ('npc' | 'ally' | 'marker'), color, x, y (casillas)
     qué es: charId (personaje jugador) | piece | portrait | img (imagen propia) | emoji | note (texto) | tile (suelo o muro)
     huella: size (cuadrada) o w × h (suelos y muros)
     aspecto: layer ('floor' | 'obj' | 'char' | 'top'), z, rot, scale, op, tone, elev (metros)
     marcas: lock, hidden (solo lo ve el DJ), grp (sala o conjunto), wallStyle (puerta abierta en un muro) */

const newBoard = name => ({ id: uid(), name, cols: 20, rows: 14, bg: '', tint: 'gris', showGrid: true, scale: DEFAULT_SCALE, coords: false, paint: {}, tokens: [] });
const newClock = (name, segments = 4, type = 'amenaza', consequence = '') => ({ id: uid(), name, segments, filled: 0, type, consequence });

function defaultState() {
  const b = newBoard('Escena 1');
  return {
    version: 2,
    tono: 'noir',
    skin: 'expediente',
    tab: 'mesa',
    zoom: 1,
    ui: { dice: true, drawer: 'fichas' },
    characters: [],
    clocks: [],
    threats: [],
    boards: [b],
    activeBoard: b.id,
    sets: [],
    assets: [],
    log: [],
    roller: { charId: '', attr: 'agi', attrVal: 0, aspect: '', estados: [], mod: 0 },
  };
}

/* Completa partidas antiguas o importadas con los campos nuevos. */
function normalize(s) {
  const d = defaultState();
  s = { ...d, ...s, ui: { ...d.ui, ...(s.ui || {}) }, roller: { ...d.roller, ...(s.roller || {}) } };
  if (!SKINS.some(k => k.id === s.skin)) s.skin = TONOS[s.tono]?.skin || 'expediente';
  if (s.tab === 'referencia') s.tab = 'reglas';
  if (s.tab === 'inicio') s.tab = 'aventuras';
  s.characters.forEach(c => { if (!c.portrait) c.portrait = randomPortrait(s.tono); });
  s.boards.forEach(b => {
    b.bg ??= '';
    b.tint ??= 'gris';
    b.scale ??= DEFAULT_SCALE;
    b.paint ??= {};
    // Los antiguos mapas dibujados se convierten en su plano de elementos editables
    if (b.map && LAYOUTS[b.map] && !b.tokens.some(isFloor)) applyLayout(b, b.map, true);
    delete b.map; delete b.terrain; delete b.seed;
  });
  if (!s.boards.length) s.boards = d.boards;
  if (!s.boards.some(b => b.id === s.activeBoard)) s.activeBoard = s.boards[0].id;
  s.version = 2;
  return s;
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(OLD_STORAGE_KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { /* sin almacenamiento: empezamos de cero */ }
  return defaultState();
}

let state = load();
if (PLAYER) state.tab = 'mesa';
state.tab = 'mesa';         // siempre se abre en la mesa: tablero limpio o la partida en curso
let current = null;         // tirada en curso (no se persiste)
let selectedToken = null;   // ficha seleccionada en el tablero
let draft = null;           // personaje en edición
let pendingFit = true;      // ajustar el zoom en el próximo render de la mesa (también al abrir la web)
let diceOpen = false;       // panel de dados desplegado en móvil/tableta
let pcHold = null, pcHeld = false;   // pulsación larga en un retrato del grupo
let sheetOpen = false;      // panel de la mesa (Fichas/Escenario/Relojes) desplegado en móvil/tableta
let tool = 'select';        // herramienta del mapa: seleccionar/mover o medir
let measure = null;         // regla en pantalla: { a, b } en casillas (con z = altura en metros)
let placing = null;         // elemento de la biblioteca que se está colocando con clic
let addAt = null;           // casilla elegida con «Añadir aquí…»
let clip = null;            // fichas copiadas (como un conjunto)
let multi = new Set();      // selección de varias fichas a la vez
let lastPt = null;          // último punto del tablero bajo el puntero (para pegar)
let view = { x: null, y: null };  // posición del tablero dentro del marco (px); null = centrado
let spaceDown = false;      // barra espaciadora pulsada: arrastrar desplaza el mapa
let panHintShown = false;

/* En pantallas estrechas el panel de dados se abre por encima en lugar de ocupar columna. */
const isCompact = () => matchMedia('(max-width: 1100px)').matches;
function setSheet(v, tab) {
  sheetOpen = v;
  if (tab) state.ui.drawer = tab;
  if (v) diceOpen = false;
  if (tab) commit(); else renderChrome();
}

/* Alturas reales de la barra superior y de la inferior, para que las vistas encajen sin scroll. */
function setChromeVars() {
  const root = document.documentElement.style;
  root.setProperty('--topbar-h', $('.topbar').offsetHeight + 'px');
  const nav = $('#tabs');
  root.setProperty('--nav-h', getComputedStyle(nav).position === 'fixed' ? nav.offsetHeight + 'px' : '0px');
}

function setDiceOpen(v) {
  diceOpen = v;
  if (v) sheetOpen = false;
  renderChrome();
  // Red de seguridad: si el panel no ha quedado a la vista (p. ej. una hoja de estilos vieja en caché), se lleva a la vista
  if (v) requestAnimationFrame(() => {
    const r = $('#dice-panel').getBoundingClientRect();
    if (r.top > innerHeight - 40 || r.bottom < 40 || r.left >= innerWidth - 20) $('#dice-panel').scrollIntoView({ behavior: 'smooth' });
  });
}

let saveTimer = null;
function save() {
  if (PLAYER) return pvSave();
  trackUndo();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('No se pudo guardar (¿imagen demasiado grande?). Exporta la partida para no perderla.', true);
    }
  }, 150);
}

function commit() {
  save();
  render();
}

const charById = id => state.characters.find(c => c.id === id);
const clockById = id => state.clocks.find(c => c.id === id);
const boardById = id => state.boards.find(b => b.id === id);
const activeBoard = () => boardById(state.activeBoard) || state.boards[0];
const estadoName = key => TONOS[state.tono].estados[key] || key;
const initials = name => (name || '?').replace(/[«»"]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const faceOf = c => c.photo || portraitURL(c.portrait);
const boardBG = b => b.bg || '';
/* Miniatura de un tablero (o de un plano de ejemplo) a partir de sus suelos, caminos y objetos. */
function boardThumb(b) {
  if (b.bg) return b.bg;
  return thumbURL({
    cols: b.cols, rows: b.rows, tint: b.tint,
    tiles: [...Object.entries(b.paint || {}).map(([k, st]) => [st, ...k.split(',').map(Number), 1, 1]), ...b.tokens.filter(isFloor).map(t => [t.tile, t.x, t.y, tW(t), tH(t)])],
    dots: b.tokens.filter(t => !isFloor(t)).map(t => [t.x, t.y, t.size || 1]),
  });
}
const layoutThumb = id => boardThumb(applyLayout(newBoard(''), id));
const assetSrc = id => (state.assets || []).find(x => x.id === id)?.src || '';
const tokenFace = t => t.img ? assetSrc(t.img) : t.piece ? pieceURL(t.piece, t.color) : t.portrait ? portraitURL(t.portrait) : '';
const isDown = c => c.heridas >= c.heridasMax;
const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];

/* ---------- Utilidades de interfaz ---------- */

function toast(msg, bad = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  el.textContent = msg;
  $('#toasts').append(el);
  // Como mucho tres avisos a la vez: los más antiguos se retiran
  [...$('#toasts').children].slice(0, -3).forEach(x => x.remove());
  setTimeout(() => el.remove(), 4200);
}

/* Diálogo con varias opciones; devuelve la elegida o '' si se cancela. */
function choiceBox(text, options) {
  const dlg = $('#choice-dialog');
  $('#choice-text').textContent = text;
  $('#choice-btns').innerHTML = options.map(([value, label, kind = '']) => `<button class="btn ${kind}" value="${value}">${esc(label)}</button>`).join('')
    + `<button class="btn ghost" value="">Cancelar</button>`;
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise(res => dlg.addEventListener('close', () => res(dlg.returnValue), { once: true }));
}
/* Pide un texto (el nombre de un conjunto…); devuelve '' si se cancela. */
function promptBox(text, value = '', ok = 'Guardar') {
  const dlg = $('#choice-dialog');
  $('#choice-text').innerHTML = `${esc(text)}<input id="choice-input" value="${esc(value)}" style="display:block;width:100%;margin-top:.6em">`;
  $('#choice-btns').innerHTML = `<button class="btn" value="ok">${esc(ok)}</button><button class="btn ghost" value="">Cancelar</button>`;
  dlg.returnValue = '';
  dlg.showModal();
  const inp = $('#choice-input');
  inp.select();
  return new Promise(res => dlg.addEventListener('close', () => res(dlg.returnValue === 'ok' ? inp.value.trim() : ''), { once: true }));
}
const confirmBox = text => choiceBox(text, [['yes', 'Confirmar', 'danger']]).then(v => v === 'yes');

function addLog(text, kind = '') {
  const t = new Date();
  state.log.unshift({ t: t.toTimeString().slice(0, 5), text, kind });
  state.log = state.log.slice(0, 150);
}

/* Reduce una imagen subida y la devuelve como dataURL (recorte cuadrado opcional). */
function readImage(file, max, square = false, type = 'image/jpeg') {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onerror = rej;
    reader.onload = () => {
      const img = new Image();
      img.onerror = rej;
      img.onload = () => {
        const cv = document.createElement('canvas');
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (square) {
          const m = Math.min(sw, sh);
          sx = (sw - m) / 2; sy = (sh - m) / 2; sw = sh = m;
        }
        const k = Math.min(1, max / Math.max(sw, sh));
        cv.width = Math.round(sw * k);
        cv.height = Math.round(sh * k);
        cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
        res({ url: cv.toDataURL(type, 0.82), w: cv.width, h: cv.height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const readDataURL = file => new Promise((res, rej) => {
  const r = new FileReader();
  r.onerror = rej;
  r.onload = () => res(r.result);
  r.readAsDataURL(file);
});

/* Imágenes propias para el mapa: se reducen a 256 px (con transparencia) y viajan con la partida. */
async function addAssets(files) {
  const added = [];
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    try {
      const url = f.type === 'image/svg+xml' && f.size < 150000 ? await readDataURL(f) : (await readImage(f, 256, false, 'image/webp')).url;
      const a = { id: uid(), name: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40) || 'Imagen', src: url };
      (state.assets ||= []).push(a);
      added.push(a);
    } catch (e) { toast(`No se pudo leer «${f.name}».`, true); }
  }
  return added;
}

/* ---------- Probabilidades ---------- */

const SUMS = (() => {
  const counts = {};
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) counts[a + b] = (counts[a + b] || 0) + 1;
  return counts;
})();

function odds(mod) {
  const r = { limpio: 0, coste: 0, fallo: 0 };
  for (const [s, n] of Object.entries(SUMS)) r[bandOf(+s + mod)] += n;
  for (const k in r) r[k] = (r[k] / 36) * 100;
  return r;
}
const pct = v => (v >= 99.95 ? '100' : v.toFixed(1).replace('.', ',')) + ' %';

/* ---------- Relojes ---------- */

function clockSVG(c, size = 140) {
  const n = c.segments, r = size / 2 - 4, cx = size / 2, cy = size / 2;
  const color = CLOCK_TYPES[c.type]?.color || '#e0a63e';
  let paths = '';
  for (let i = 0; i < n; i++) {
    const a0 = (-90 + (i * 360) / n) * Math.PI / 180;
    const a1 = (-90 + ((i + 1) * 360) / n) * Math.PI / 180;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const on = i < c.filled;
    paths += `<path data-seg="${i}" d="M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z" ${on ? `fill="${color}"` : 'class="empty-seg"'}></path>`;
  }
  return `<svg class="clock-svg" data-clock="${c.id}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(c.name)}: ${c.filled} de ${n}">${paths}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="2"></circle></svg>`;
}

function setClock(id, value) {
  const c = clockById(id);
  if (!c) return;
  const before = c.filled;
  c.filled = clamp(value, 0, c.segments);
  if (c.filled === before) return;
  if (c.filled > before) addLog(`Reloj «${c.name}»: ${c.filled}/${c.segments}`, 'clock');
  if (c.filled === c.segments && before < c.segments) {
    addLog(`¡Reloj «${c.name}» completado! ${c.consequence}`, 'fallo');
    toast(`¡Reloj «${c.name}» completado!${c.consequence ? ' ' + c.consequence : ''}`, true);
  }
}
const advanceClock = (id, n) => { const c = clockById(id); if (c) setClock(id, c.filled + n); };

function clockMiniHTML(c) {
  const done = c.filled >= c.segments;
  return `<div class="clock-mini ${done ? 'done' : ''}">
    ${clockSVG(c, 38)}
    <span class="grow">${esc(c.name)}<br><small>${c.filled}/${c.segments}${done ? ' · ¡completado!' : ''}</small></span>
    <button class="icon-btn" data-clock-step="-1" data-id="${c.id}" title="Quitar un segmento">−</button>
    <button class="icon-btn" data-clock-step="1" data-id="${c.id}" title="Añadir un segmento">+</button>
  </div>`;
}

/* ---------- Personajes ---------- */

function blankCharacter() {
  return {
    id: uid(),
    name: '',
    concept: '',
    color: COLORS[state.characters.length % COLORS.length],
    reparto: 'equilibrado',
    attrs: { fue: 1, agi: 2, int: 2, pre: 1 },
    aspects: ['', ''],
    impulso: 1,
    impulsoMax: 3,
    heridas: 0,
    heridasMax: 3,
    estados: [],
    maniobras: [{ ...MANIOBRAS[0] }],
    notes: '',
    portrait: randomPortrait(state.tono),
    photo: '',
  };
}

function randomCharacter() {
  const R = RANDOM[state.tono];
  const c = blankCharacter();
  c.name = pick(R.names);
  c.concept = pick(R.concepts);
  c.reparto = Math.random() < 0.5 ? 'equilibrado' : 'especializado';
  const vals = shuffle(REPARTOS[c.reparto].values);
  ATTRS.forEach((a, i) => (c.attrs[a.key] = vals[i]));
  c.aspects = shuffle(R.aspects).slice(0, 2);
  c.maniobras = [{ ...pick(MANIOBRAS) }];
  c.color = pick(COLORS);
  return c;
}

function instantiatePregen(pid) {
  const { tono, ...p } = structuredClone(PREGENS.find(x => x.pid === pid));
  return { ...blankCharacter(), ...p, id: uid(), impulso: 1, impulsoMax: 3, heridas: 0, estados: [], photo: '' };
}

function repartoCheck(c) {
  const vals = ATTRS.map(a => c.attrs[a.key]);
  if (vals.some(v => v > ATTR_MAX)) return `Ningún Atributo puede superar +${ATTR_MAX}.`;
  const target = REPARTOS[c.reparto]?.values;
  if (!target) return '';
  const a = [...vals].sort().join(','), b = [...target].sort().join(',');
  return a === b ? '' : `El reparto ${c.reparto} debe usar exactamente ${target.map(sign).join(', ')}.`;
}

function gainImpulso(c, n = 1) {
  const before = c.impulso;
  c.impulso = clamp(c.impulso + n, 0, c.impulsoMax);
  return c.impulso - before;
}

function toggleEstado(c, key) {
  if (c.estados.includes(key)) {
    c.estados = c.estados.filter(k => k !== key);
  } else {
    c.estados.push(key);
    addLog(`${c.name} queda ${estadoName(key)}`, 'coste');
  }
}

function addWound(c, n = 1) {
  c.heridas = clamp(c.heridas + n, 0, c.heridasMax);
  if (n > 0) addLog(`${c.name} sufre una Herida (${c.heridas}/${c.heridasMax})`, 'fallo');
  if (n > 0 && isDown(c)) toast(`${c.name} queda fuera de combate o en peligro crítico.`, true);
}

/* ---------- Tableros ---------- */

/* Ancho y alto de una ficha en casillas; los suelos y caminos («floor») van debajo de todo. */
function tW(t) { return t.w || t.size || 1; }
function tH(t) { return t.h || t.size || 1; }
function isFloor(t) { return t.layer === 'floor'; }

/* Capas (de abajo arriba): suelo, objetos, personajes y «por encima de todo» (niebla, luz…).
   Dentro de cada capa manda «z»: lo último colocado queda encima. */
const LAYER_RANK = { floor: 0, obj: 1, char: 2, top: 3 };
const layerOf = t => (LAYER_RANK[t.layer] !== undefined ? t.layer : t.kind === 'marker' ? 'obj' : 'char');
function stackOrder(b) {
  return b.tokens.map((t, i) => [t, i])
    .sort(([p, i], [q, j]) => LAYER_RANK[layerOf(p)] - LAYER_RANK[layerOf(q)] || (p.z || 0) - (q.z || 0) || i - j)
    .map(([t]) => t);
}
const topZ = (b, layer) => Math.max(0, ...b.tokens.filter(t => layerOf(t) === layer).map(t => t.z || 0)) + 1;

const fmtM = m => (Math.round(m * 10) / 10).toLocaleString('es-ES') + ' m';
const colName = i => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const cellName = (x, y) => colName(Math.floor(x)) + (Math.floor(y) + 1);

/* ¿Cabe una ficha de lado «s» en (x, y) sin pisar a otra? Los suelos no cuentan como ocupados. */
function fits(b, x, y, s = 1) {
  if (x < 0 || y < 0 || x + s > b.cols || y + s > b.rows) return false;
  return !b.tokens.some(t => !isFloor(t) && x < t.x + tW(t) && t.x < x + s && y < t.y + tH(t) && t.y < y + s);
}

/* Añade al tablero los elementos de un plano de ejemplo (suelos, muros, muebles…). */
function applyLayout(b, id, keepSize = false) {
  const L = LAYOUTS[id];
  if (!L) return b;
  b.tint = L.tint;
  if (!keepSize) { b.cols = Math.max(b.cols, 20); b.rows = Math.max(b.rows, 14); }
  L.items.forEach(([eid, x, y, w, h, rot]) => {
    const e = ELEMENTS.find(el => el.id === eid);
    if (!e) return;
    const tok = elementToken(e, 'n');
    if (e.tile) { tok.w = w || e.w; tok.h = h || e.h; }
    if (rot) tok.rot = rot;
    b.tokens.push({ ...tok, x, y });
  });
  return b;
}

function freeCell(b, prefer, s = 1) {
  if (prefer && fits(b, prefer[0], prefer[1], s)) return { x: prefer[0], y: prefer[1] };
  for (let y = 0; y < b.rows; y++)
    for (let x = 0; x < b.cols; x++)
      if (fits(b, x, y, s)) return { x, y };
  return { x: 0, y: 0 };
}

/* Casilla libre al azar dentro de una franja del tablero. */
function freeCellIn(b, s, x0, x1, y0, y1) {
  for (let i = 0; i < 300; i++) {
    const x = x0 + Math.floor(Math.random() * Math.max(1, x1 - x0 - s + 1));
    const y = y0 + Math.floor(Math.random() * Math.max(1, y1 - y0 - s + 1));
    if (fits(b, x, y, s)) return { x, y };
  }
  return freeCell(b, null, s);
}

const threatToken = (th, b, pos) => ({ id: uid(), label: th.name, kind: 'npc', color: th.color || '#e57373', portrait: th.portrait || null, size: 1, ...freeCell(b, pos) });

function addCharToBoard(c, b) {
  state.boards.forEach(x => (x.tokens = x.tokens.filter(t => t.charId !== c.id)));
  b.tokens.push({ id: uid(), charId: c.id, kind: 'pc', size: 1, ...freeCell(b) });
}

function isBlankBoard(b) {
  return !b.tokens.length && !b.bg;
}

/* ---------- Aventuras y escenas ---------- */

function hasGame() {
  return state.characters.length || state.clocks.length || state.threats.length || state.boards.some(b => !isBlankBoard(b));
}

async function startAdventure(id) {
  const a = ADVENTURES.find(x => x.id === id);
  let mode = 'replace';
  if (hasGame()) {
    mode = await choiceBox(`Ya hay una partida en marcha. ¿Qué hacemos con «${a.title}»?`, [
      ['replace', 'Empezar de cero con esta aventura', ''],
      ['add', 'Añadirla a la partida actual', 'ghost'],
    ]);
    if (!mode) return;
  }
  if (mode === 'replace') {
    const keep = { ui: state.ui, zoom: state.zoom };
    state = { ...defaultState(), ...keep };
  }
  state.tono = a.tono;
  state.skin = TONOS[a.tono].skin;
  state.adventure = a.id;   // el narrador IA conoce así la guía de la aventura

  const chars = a.pcs.map(instantiatePregen);
  state.characters.push(...chars);
  const clocks = a.clocks.map(([n, s, t, c]) => newClock(n, s, t, c));
  state.clocks.push(...clocks);
  const threats = a.threats.map(t => ({
    id: uid(), name: t.name, trait: t.trait, clockId: clocks[t.clock]?.id || '',
    coste: t.coste, fallo: t.fallo, full: t.full, portrait: t.portrait, color: t.color,
  }));
  state.threats.push(...threats);

  const boards = a.boards.map((bd, i) => {
    const b = applyLayout(newBoard(bd.name), bd.layout);
    // El grupo empieza en el primer escenario; luego se mueve con «Traer al grupo».
    if (i === 0) (bd.pcs || []).forEach((pos, k) => chars[k] && b.tokens.push({ id: uid(), charId: chars[k].id, kind: 'pc', size: 1, ...freeCell(b, pos) }));
    (bd.npcs || []).forEach(([ti, x, y]) => threats[ti] && b.tokens.push(threatToken(threats[ti], b, [x, y])));
    return b;
  });
  state.boards = state.boards.filter(b => !isBlankBoard(b)).concat(boards);
  state.activeBoard = boards[0].id;
  state.roller.charId = chars[0].id;
  state.tab = 'mesa';
  pendingFit = true;
  selectedToken = null;
  current = null;
  addLog(`Aventura preparada: ${a.title}`);
  toast(`«${a.title}»: ${chars.length} personajes, ${boards.length} escenarios y ${clocks.length} relojes listos.`);
  commit();
}

/* Añade a la partida los escenarios y Relojes de una escena preparada (también lo usa el narrador). */
function addSceneData(sc) {
  const clocks = sc.clocks.map(([n, s, t, c]) => newClock(n, s, t, c));
  state.clocks.push(...clocks);
  const boards = sc.boards.map(bd => applyLayout(newBoard(bd.name), bd.layout));
  state.boards = state.boards.filter(b => !isBlankBoard(b)).concat(boards);
  state.activeBoard = boards[0].id;
  pendingFit = true;
  return { boards, clocks };
}

function addScene(id) {
  const sc = SCENES.find(x => x.id === id);
  const { boards, clocks } = addSceneData(sc);
  state.tab = 'mesa';
  pendingFit = true;
  addLog(`Escena añadida: ${sc.title}`);
  toast(`${sc.title}: ${boards.length} escenario(s) y ${clocks.length} relojes añadidos.`);
  commit();
}

function openLayoutAsBoard(id) {
  const b = applyLayout(newBoard(LAYOUTS[id].name), id);
  state.boards = state.boards.filter(x => !isBlankBoard(x)).concat(b);
  state.activeBoard = b.id;
  state.tab = 'mesa';
  state.ui.drawer = 'fichas';
  pendingFit = true;
  commit();
}

/* ---------- Escenas a medida (kits + tablero N×M) ---------- */

const SIDE_COLORS = { a: '#4f8fe0', b: '#e05a4f' };
let sceneDraft = null;      // escena en preparación (no se persiste)

const _unitSamples = new Map();
/* Retrato fijo de muestra para cada unidad (no cambia entre renders). */
function unitSample(kit, u) {
  const key = kit.name + u.id;
  if (!_unitSamples.has(key)) _unitSamples.set(key, u.piece ? pieceURL(u.piece, SIDE_COLORS.b) : portraitURL(unitPortrait(kit, u)));
  return _unitSamples.get(key);
}
const kitForTono = tono => Object.keys(KITS).find(k => KITS[k].tono === tono) || 'fantasia';

function newSceneDraft(kitId = kitForTono(state.tono)) {
  const kit = KITS[kitId];
  return {
    kit: kitId,
    name: kit.name,
    tint: kit.tints[0],
    cols: kitId === 'naval' || kitId === 'espacio' ? 24 : 20,
    rows: kitId === 'naval' || kitId === 'espacio' ? 16 : 14,
    party: state.characters.length > 0,
    units: Object.fromEntries(kit.units.map(u => [u.id, { a: u.a || 0, b: u.b || 0 }])),
    props: Object.fromEntries(kit.props.map(p => [p.id, p.n || 0])),
  };
}

function unitToken(kit, u, side, label = u.name, rot = 0) {
  const tok = { id: uid(), kind: side === 'a' ? 'ally' : 'npc', label, color: SIDE_COLORS[side], size: u.size || 1, rot: u.piece ? rot : 0 };
  if (u.piece) tok.piece = u.piece; else tok.portrait = unitPortrait(kit, u);
  return tok;
}
const propToken = p => ({ id: uid(), kind: 'marker', label: PIECE_NAMES[p.id], color: '#8d8a80', piece: p.id, size: p.size || 1, rot: (p.size || 1) > 1 ? 0 : [0, 90, 180, 270][Math.floor(Math.random() * 4)] });

function openSceneDialog(kitId) {
  sceneDraft = newSceneDraft(kitId);
  renderSceneDialog();
  const dlg = $('#scene-dialog');
  if (!dlg.open) dlg.showModal();
}

function renderSceneDialog() {
  const d = sceneDraft, kit = KITS[d.kit];
  const num = (attrs, v) => `<input type="number" min="0" max="30" value="${v}" ${attrs}>`;
  const total = Object.values(d.units).reduce((n, u) => n + u.a + u.b, 0) + Object.values(d.props).reduce((n, v) => n + v, 0);
  $('#scene-dialog').innerHTML = `<form class="stack" id="sb-form">
    <div class="row between"><h2 style="margin:0">Crear escena</h2><button type="button" class="icon-btn" data-close title="Cerrar">×</button></div>
    <div class="kit-pick">${Object.entries(KITS).map(([id, k]) => `
      <button type="button" class="kit-opt ${id === d.kit ? 'active' : ''}" data-kit="${id}"><span class="kit-ico">${k.icon}</span><b>${esc(k.name)}</b><small>${esc(k.desc)}</small></button>`).join('')}
    </div>
    <div class="sb-grid">
      <div class="stack">
        <label>Nombre del escenario <input id="sb-name" value="${esc(d.name)}"></label>
        <div class="sec-title">Fondo</div>
        <div class="tint-row">${Object.entries(TINTS).map(([k, [name, c]]) => `<button type="button" class="tint ${k === d.tint ? 'active' : ''}" data-tint="${k}" style="--t:${c}" title="${name}" aria-label="Fondo ${name}" aria-pressed="${k === d.tint}"><span></span>${name}</button>`).join('')}</div>
        <div class="sec-title">Tamaño del tablero <small>${d.cols}×${d.rows} casillas</small></div>
        <div class="row sb-size">
          <label>Columnas (N) <input type="number" id="sb-cols" min="4" max="80" value="${d.cols}"></label>
          <span class="times">×</span>
          <label>Filas (M) <input type="number" id="sb-rows" min="4" max="80" value="${d.rows}"></label>
        </div>
        <div class="chips">${[[12, 8], [16, 12], [20, 14], [24, 16], [30, 20], [40, 30]].map(([c, r]) => `<button type="button" class="chip ${d.cols === c && d.rows === r ? 'on good' : ''}" data-size="${c}x${r}">${c}×${r}</button>`).join('')}</div>
        <div class="sb-preview" style="aspect-ratio:${d.cols}/${d.rows};background-color:${tintColor(d.tint)}">
          <div class="grid" style="background-size:${100 / d.cols}% ${100 / d.rows}%"></div>
        </div>
      </div>
      <div class="stack">
        <div class="sb-units">
          <div class="sb-head"><span></span><span></span><b style="color:${SIDE_COLORS.a}">${esc(kit.sides[0])}</b><b style="color:${SIDE_COLORS.b}">${esc(kit.sides[1])}</b></div>
          ${kit.units.map(u => `<div class="sb-row">
            <img class="face ${u.piece ? 'piece-ico' : ''}" src="${unitSample(kit, u)}" alt="">
            <span>${esc(u.name)}${u.size > 1 ? ` <small>${u.size}×${u.size}</small>` : ''}</span>
            ${num(`data-unit="${u.id}" data-side="a"`, d.units[u.id].a)}
            ${num(`data-unit="${u.id}" data-side="b"`, d.units[u.id].b)}
          </div>`).join('')}
        </div>
        <div class="sb-units">
          <div class="sb-head"><span></span><span></span><b>Terreno y objetos</b><span></span></div>
          ${kit.props.map(p => `<div class="sb-row">
            <img class="face piece-ico" src="${pieceURL(p.id, '#8d8a80')}" alt="">
            <span>${esc(PIECE_NAMES[p.id])}${(p.size || 1) > 1 ? ` <small>${p.size}×${p.size}</small>` : ''}</span>
            ${num(`data-prop="${p.id}"`, d.props[p.id])}<span></span>
          </div>`).join('')}
        </div>
        ${state.characters.length ? `<label class="inline"><input type="checkbox" id="sb-party" ${d.party ? 'checked' : ''}> Colocar a los personajes jugadores con «${esc(kit.sides[0])}»</label>` : ''}
        <small class="muted">${esc(kit.sides[0])} empieza a un lado y ${esc(kit.sides[1])} al otro; los objetos se reparten por el centro. Luego puedes mover, girar o quitar cualquier ficha.</small>
      </div>
    </div>
    <div class="row between">
      <button type="button" class="btn ghost" data-close>Cancelar</button>
      <button type="submit" class="btn">Crear escena (${total} fichas)</button>
    </div>
  </form>`;
}

function readSceneForm() {
  const d = sceneDraft;
  d.name = $('#sb-name').value.trim() || KITS[d.kit].name;
  d.cols = clamp(Number($('#sb-cols').value) || 20, 4, 80);
  d.rows = clamp(Number($('#sb-rows').value) || 14, 4, 80);
  $$('#scene-dialog [data-unit]').forEach(i => (d.units[i.dataset.unit][i.dataset.side] = clamp(Number(i.value) || 0, 0, 30)));
  $$('#scene-dialog [data-prop]').forEach(i => (d.props[i.dataset.prop] = clamp(Number(i.value) || 0, 0, 30)));
  if ($('#sb-party')) d.party = $('#sb-party').checked;
}

/* Coloca bandos enfrentados en los extremos del eje largo del tablero. */
function buildScene(d) {
  const kit = KITS[d.kit];
  const b = Object.assign(newBoard(d.name), { cols: d.cols, rows: d.rows, tint: d.tint });
  const horizontal = b.cols >= b.rows;
  const long = horizontal ? b.cols : b.rows;
  const band = Math.max(2, Math.round(long * 0.28));
  // Franjas: [x0, x1, y0, y1] para cada bando y para el centro
  const zone = which => {
    const [a0, a1] = which === 'a' ? [0, band] : which === 'b' ? [long - band, long] : [Math.floor(long * 0.2), Math.ceil(long * 0.8)];
    return horizontal ? [a0, a1, 0, b.rows] : [0, b.cols, long - a1, long - a0];
  };
  // Las piezas miran hacia el bando contrario
  const facing = { a: horizontal ? 90 : 0, b: horizontal ? 270 : 180 };
  const place = (tok, where) => b.tokens.push({ ...tok, ...freeCellIn(b, tok.size, ...zone(where)) });

  // Primero lo grande, para que encuentre hueco
  const units = kit.units.flatMap(u => ['a', 'b'].map(side => [u, side])).sort((x, y) => (y[0].size || 1) - (x[0].size || 1));
  kit.props.filter(p => (p.size || 1) > 1).forEach(p => {
    for (let i = 0; i < d.props[p.id]; i++) place(propToken(p), 'mid');
  });
  if (d.party) {
    state.characters.forEach(c => {
      state.boards.forEach(x => (x.tokens = x.tokens.filter(t => t.charId !== c.id)));
      place({ id: uid(), charId: c.id, kind: 'pc', size: 1 }, 'a');
    });
  }
  units.forEach(([u, side]) => {
    const n = d.units[u.id][side];
    for (let i = 0; i < n; i++) place(unitToken(kit, u, side, n > 1 ? `${u.name} ${i + 1}` : u.name, facing[side]), side);
  });
  kit.props.filter(p => (p.size || 1) === 1).forEach(p => {
    for (let i = 0; i < d.props[p.id]; i++) place(propToken(p), 'mid');
  });
  return b;
}

function createScene() {
  readSceneForm();
  const d = sceneDraft;
  const b = buildScene(d);
  state.boards = state.boards.filter(x => !isBlankBoard(x)).concat(b);
  state.activeBoard = b.id;
  state.tab = 'mesa';
  state.ui.drawer = 'fichas';
  state.ui.kit = d.kit;
  selectedToken = null;
  pendingFit = true;
  $('#scene-dialog').close();
  sceneDraft = null;
  addLog(`Escena creada: ${b.name} (${b.cols}×${b.rows})`);
  toast(`«${b.name}»: tablero de ${b.cols}×${b.rows} con ${b.tokens.length} fichas.`);
  commit();
}

function onSceneDialog(e) {
  const t = e.target.closest('button, input') || e.target;
  const d = sceneDraft;
  if (!d) return;
  if (e.type === 'submit') { e.preventDefault(); return createScene(); }
  if (e.type === 'change') {
    readSceneForm();
    if (t.id === 'sb-cols' || t.id === 'sb-rows' || t.dataset.unit || t.dataset.prop) renderSceneDialog();
    return;
  }
  if (t.tagName !== 'BUTTON') return;
  if (t.dataset.close !== undefined) { $('#scene-dialog').close(); sceneDraft = null; return; }
  readSceneForm();
  if (t.dataset.kit) {
    sceneDraft = newSceneDraft(t.dataset.kit);
  } else if (t.dataset.tint) d.tint = t.dataset.tint;
  else if (t.dataset.size) [d.cols, d.rows] = t.dataset.size.split('x').map(Number);
  else return;
  renderSceneDialog();
}

/* =========================================================
   Render
   ========================================================= */

function render() {
  if (PLAYER) { renderChrome(); return renderMesa(); }
  renderChrome();
  const views = { aventuras: renderAventuras, mesa: renderMesa, personajes: renderPersonajes, relojes: renderRelojes, amenazas: renderAmenazas, reglas: renderReglas };
  (views[state.tab] || renderMesa)();
  renderRoller();
  renderResult();
  renderLog();
}

function renderChrome() {
  document.body.dataset.tono = state.tono;
  document.body.dataset.skin = state.skin;
  document.body.dataset.tab = state.tab;
  const href = `themes/${state.skin}.css${ASSET_V ? `?v=${ASSET_V}` : ''}`;
  if ($('#skin-css').getAttribute('href') !== href) $('#skin-css').setAttribute('href', href);
  $('#btn-skin .lbl').textContent = skinById(state.skin).name;
  $('#brand-sub').textContent = `${TONOS[state.tono].label} · ${skinById(state.skin).name}`;
  $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === state.tab));
  $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + state.tab));
  $('#layout').classList.toggle('no-dice', !state.ui.dice);
  const compact = isCompact();
  document.body.classList.toggle('dice-open', compact && diceOpen);
  document.body.classList.toggle('sheet-open', compact && sheetOpen && state.tab === 'mesa');
  setChromeVars();
  $('#btn-dice').classList.toggle('active', compact ? diceOpen : state.ui.dice);
  const actor = charById(state.roller.charId);
  $('#fab-dice span').textContent = actor ? `Tirar · ${actor.name.split(' ')[0]}` : 'Tirar';
  if (!$('#skin-pop').hidden) renderSkinPop();
  syncRoute();
}

/* Un solo selector: cada estilo pertenece a una ambientación, que fija
   los nombres de Estados y los generadores. */
function renderSkinPop() {
  $('#skin-pop').innerHTML = `<div class="sec-title">Ambientación y estilo</div>
    ${Object.entries(TONOS).map(([tono, T]) => `<div class="skin-group ${tono === state.tono ? 'current' : ''}">
      <div class="skin-group-title">${esc(T.label)}</div>
      <div class="skin-list">${SKINS.filter(s => s.tono === tono).map(s => `
        <button class="skin-opt ${s.id === state.skin ? 'active' : ''}" data-skin="${s.id}">
          <span class="skin-swatch" style="background:${s.colors[0]};color:${s.colors[1]};font-family:'${s.font}'">Aa<span style="color:${s.colors[2]}">·2d6</span></span>
          <span><b>${esc(s.name)}</b><small>${esc(s.desc)}</small></span>
        </button>`).join('')}</div></div>`).join('')}
    <small class="muted">La ambientación cambia el nombre de los Estados y los generadores de nombres, rostros y escenas.</small>`;
}

/* ---------- Inicio ---------- */

function renderAventuras() {
  const tonoFirst = arr => [...arr].sort((a, b) => (b.tono === state.tono) - (a.tono === state.tono));
  const nBoards = state.boards.filter(b => !isBlankBoard(b)).length;

  $('#tab-aventuras').innerHTML = `
    <div class="toolbar">
      <h2>Aventuras y escenas</h2>
      <button class="btn ghost" data-new-scene="">🎬 Crear escena</button>
      <button class="btn ghost" data-manual="">📚 Manual</button>
    </div>
    <p class="muted">Carga una aventura completa (personajes, mapas, relojes y amenazas) o añade escenas y mapas a tu partida.</p>
    ${hasGame() ? `<div class="card continue">
      <span class="grow">Partida en curso: <b>${state.characters.length}</b> personajes · <b>${nBoards}</b> escenarios · <b>${state.clocks.length}</b> relojes</span>
      <button class="btn" data-goto="mesa">Volver a la mesa →</button></div>` : ''}

    <div class="section-head" id="aventuras"><h2>Aventuras listas para jugar</h2><small>Personajes pregenerados, mapas, relojes y amenazas</small></div>
    <div class="adv-grid">
      ${tonoFirst(ADVENTURES).map(a => `
        <article class="card adv-card">
          <div class="adv-maps ${a.boards.length === 2 ? 'two' : ''}">${a.boards.slice(0, 3).map(b => `<img src="${layoutThumb(b.layout)}" alt="${esc(b.name)}" title="${esc(b.name)}">`).join('')}</div>
          <div class="adv-body">
            <div class="row between"><span class="badge">${esc(TONOS[a.tono].label)}</span><small>${esc(a.length)}</small></div>
            <h3>${esc(a.title)}</h3>
            <p>${esc(a.premise)}</p>
            <div class="faces-row">${a.pcs.map(pid => { const p = PREGENS.find(x => x.pid === pid); return `<img class="face" src="${portraitURL(p.portrait)}" title="${esc(p.name)} — ${esc(p.concept)}" alt="${esc(p.name)}">`; }).join('')}
              <small>vs.</small>${a.threats.map(t => `<img class="face" style="border-radius:22%" src="${portraitURL(t.portrait)}" title="${esc(t.name)}" alt="${esc(t.name)}">`).join('')}</div>
            <div class="adv-foot"><small>${a.boards.length} mapas · ${a.clocks.length} relojes${a.manual ? ` · <button class="linklike" data-manual="${a.manual}">📖 Guía del DJ</button>` : ''}</small><button class="btn" data-adventure="${a.id}">Jugar esta aventura</button></div>
          </div>
        </article>`).join('')}
    </div>

    <div class="section-head"><h2>Crea tu escena</h2><small>Elige ambiente, tamaño N×M y qué hay en el tablero</small></div>
    <div class="kit-grid">
      ${Object.entries(KITS).map(([id, k]) => `
        <button class="card kit-card" data-new-scene="${id}">
          <div class="kit-cover" style="background-color:${tintColor(k.tints[0])}">
            ${k.units.slice(0, 4).map(u => `<img class="${u.piece ? 'piece-ico' : 'face'}" src="${unitSample(k, u)}" alt="">`).join('')}
          </div>
          <span class="kit-body"><b>${k.icon} ${esc(k.name)}</b><small>${esc(k.desc)}</small></span>
        </button>`).join('')}
    </div>

    <div class="section-head"><h2>Escenas sueltas</h2><small>Se añaden a tu partida actual</small></div>
    <div class="adv-grid">
      ${SCENES.map(sc => `
        <article class="card adv-card">
          <div class="adv-maps ${sc.boards.length > 1 ? '' : 'single'}" style="height:120px">${sc.boards.map(b => `<img src="${layoutThumb(b.layout)}" alt="">`).join('')}</div>
          <div class="adv-body"><h3>${esc(sc.title)}</h3><p>${esc(sc.desc)}</p>
            <div class="adv-foot"><small>${sc.clocks.length} relojes</small><button class="btn ghost" data-scene="${sc.id}">Añadir escena</button></div></div>
        </article>`).join('')}
    </div>

    <div class="section-head"><h2>Planos de ejemplo</h2><small>Hechos con elementos: todo se puede mover, estirar o quitar</small></div>
    <div class="map-gallery">${Object.entries(LAYOUTS).map(([id, L]) => `
      <button class="map-thumb" data-open-layout="${id}" title="Abrir como escenario nuevo"><img src="${layoutThumb(id)}" alt=""><span>${esc(L.name)}</span></button>`).join('')}
    </div>`;
}

/* ---------- Tirador ---------- */

function rollerMod() {
  const r = state.roller, c = charById(r.charId);
  const attrVal = c ? c.attrs[r.attr] : Number(r.attrVal) || 0;
  const aspect = c && r.aspect !== '' && c.aspects[r.aspect] ? 1 : 0;
  const estados = c ? r.estados.filter(k => c.estados.includes(k)).length : 0;
  return attrVal + aspect - estados + (Number(r.mod) || 0);
}

function oddsHTML(mod) {
  const o = odds(mod);
  return `<div class="odds" title="Probabilidad con modificador ${sign(mod)}">
    <div class="odds-bar"><span class="f" style="width:${o.fallo}%"></span><span class="c" style="width:${o.coste}%"></span><span class="l" style="width:${o.limpio}%"></span></div>
    <div class="odds-legend"><span>6− ${pct(o.fallo)}</span><span>7–9 ${pct(o.coste)}</span><span>10+ ${pct(o.limpio)}</span></div>
  </div>`;
}

function renderRoller() {
  const r = state.roller;
  const c = charById(r.charId);
  if (r.charId && !c) r.charId = '';
  const mod = rollerMod();

  $('#roller').innerHTML = `
    <div class="roller">
      <div class="roller-head">
        ${c ? `<img class="face" src="${faceOf(c)}" alt="">` : '<span class="placeholder">🎲</span>'}
        <div class="grow"><h2 style="margin:0">Tirada 2d6</h2><small>${c ? esc(c.name) : 'Tirada libre'}</small></div>
        <span class="muted" title="Modificador total">${sign(mod)}</span>
      </div>
      <div class="stack" style="gap:.35em">
        <div class="step-label">1 · ¿Quién actúa?</div>
        <div class="who-pick">
          ${state.characters.map(ch => `<button class="${ch.id === r.charId ? 'active' : ''} ${isDown(ch) ? 'down' : ''}" data-who="${ch.id}" title="${esc(ch.name)}"><img class="face" src="${faceOf(ch)}" alt="${esc(ch.name)}"></button>`).join('')}
          <button class="free ${c ? '' : 'active'}" data-who="" title="Tirada sin personaje">Libre</button>
        </div>
      </div>
      <div class="stack" style="gap:.35em">
        <div class="step-label">2 · ¿Cómo lo hace?</div>
        <div class="attr-pick">
          ${ATTRS.map(a => `<button type="button" data-attr="${a.key}" class="${r.attr === a.key ? 'active' : ''}" title="${esc(a.hint)}">
            <span>${a.name}</span>${c ? `<b>${sign(c.attrs[a.key])}</b>` : ''}</button>`).join('')}
        </div>
        ${c ? '' : `<label class="inline">Valor del Atributo <input type="number" id="r-attrval" min="-1" max="5" value="${Number(r.attrVal) || 0}"></label>`}
      </div>
      <div class="stack" style="gap:.35em">
        <div class="step-label">3 · Ayudas y trabas</div>
        ${c && c.aspects.some(Boolean) ? `<div class="chips">${c.aspects.map((asp, i) => asp ? `<button type="button" class="chip good ${String(r.aspect) === String(i) ? 'on' : ''}" data-raspect="${i}" title="Aspecto favorable: +1 (máx. 1 por tirada)">+1 «${esc(asp)}»</button>` : '').join('')}</div>` : ''}
        ${c && c.estados.length ? `<div class="chips">${c.estados.map(k => `<button type="button" class="chip ${r.estados.includes(k) ? 'on' : ''}" data-rest="${k}" title="Marca si el Estado choca con esta acción">−1 ${esc(estadoName(k))}</button>`).join('')}</div>` : ''}
        <label class="inline">Otros modificadores <input type="number" id="r-mod" value="${Number(r.mod) || 0}" min="-5" max="5"></label>
      </div>
      <div id="r-odds">${oddsHTML(mod)}</div>
      <button class="btn big" id="r-roll">🎲 Tirar 2d6 ${sign(mod)}</button>
    </div>`;
}

function updateOdds() {
  const mod = rollerMod();
  $('#r-odds').innerHTML = oddsHTML(mod);
  $('#r-roll').textContent = `🎲 Tirar 2d6 ${sign(mod)}`;
}

const rollTotal = cur => cur.dice[0] + cur.dice[1] + cur.mod + (cur.impulsoSpent ? 2 : 0);

function doRoll() {
  if (isCompact() && !diceOpen) setDiceOpen(true);
  const r = state.roller;
  const c = charById(r.charId);
  const parts = [];
  const attrVal = c ? c.attrs[r.attr] : Number(r.attrVal) || 0;
  parts.push(`${ATTR[r.attr].name} ${sign(attrVal)}`);
  const aspect = c && r.aspect !== '' ? c.aspects[r.aspect] : '';
  if (aspect) parts.push('Aspecto +1');
  const est = c ? r.estados.filter(k => c.estados.includes(k)) : [];
  if (est.length) parts.push(`${est.map(estadoName).join(', ')} −${est.length}`);
  if (Number(r.mod)) parts.push(`otros ${sign(Number(r.mod))}`);

  current = {
    charId: c?.id || '',
    who: c ? c.name : 'Tirada libre',
    attr: r.attr,
    aspect: aspect || '',
    mod: rollerMod(),
    parts,
    dice: [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)],
    impulsoSpent: false,
    maniobras: [],
    fixed: false,
    rolling: true,
  };
  if (!state.ui.dice) { state.ui.dice = true; renderChrome(); }
  renderResult();
  showResult();
  const faces = $$('#result .die');
  const spin = setInterval(() => faces.forEach(f => (f.innerHTML = pipsHTML(1 + Math.floor(Math.random() * 6)))), 70);
  setTimeout(() => {
    clearInterval(spin);
    current.rolling = false;
    renderResult();
    showResult();
  }, 650);
}

function pipsHTML(v) {
  const map = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  let h = '';
  for (let i = 1; i <= 9; i++) h += `<i class="${map[v].includes(i) ? 'p' : ''}"></i>`;
  return h;
}

/* Lleva el resultado a la vista dentro del panel de dados (en pantallas bajas queda por debajo). */
function showResult() {
  requestAnimationFrame(() => {
    const res = $('#result'), panel = $('#dice-panel');
    if (!res || !panel) return;
    const r = res.getBoundingClientRect(), p = panel.getBoundingClientRect();
    if (r.top < p.top || r.top > p.top + p.height * 0.35) panel.scrollTo({ top: panel.scrollTop + r.top - p.top - 8, behavior: 'smooth' });
  });
}

function renderResult() {
  const el = $('#result');
  if (!current) { el.innerHTML = ''; return; }
  const cur = current;
  if (cur.rolling) {
    el.innerHTML = `<div class="result"><div class="result-top"><div class="dice">
      <div class="die rolling">${pipsHTML(cur.dice[0])}</div><div class="die rolling">${pipsHTML(cur.dice[1])}</div></div>
      <span class="total">…</span></div></div>`;
    return;
  }
  const c = charById(cur.charId);
  const total = rollTotal(cur);
  const band = bandOf(total);
  const B = BANDS[band];
  const formula = `${cur.dice[0]} + ${cur.dice[1]} · ${cur.parts.join(' · ')}${cur.impulsoSpent ? ' · Impulso +2' : ''}`;

  let actions = '';
  if (!cur.fixed) {
    if (c) {
      const canSpend = c.impulso > 0;
      const canBoost = canSpend && band !== 'limpio';
      actions += `<div class="sec-title">Impulso ${c.impulso}/${c.impulsoMax} · decide antes de fijar</div><div class="row">`;
      actions += cur.impulsoSpent
        ? `<button class="btn ghost tiny" data-act="unspend">Deshacer +2</button>`
        : `<button class="btn tiny" data-act="spend" ${canBoost ? '' : 'disabled'}>Gastar 1 Impulso: +2</button>`;
      if (c.maniobras.length) {
        actions += `<select id="res-man">${c.maniobras.map((m, i) => `<option value="${i}">${esc(m.name)}</option>`).join('')}</select>
          <button class="btn ghost tiny" data-act="maniobra" ${canSpend ? '' : 'disabled'}>Activar Maniobra (−1)</button>`;
      }
      actions += `</div>`;
      if (cur.maniobras.length) actions += `<small>Maniobra activada: ${cur.maniobras.map(esc).join(', ')}</small>`;
    }
    actions += `<button class="btn" data-act="fix">✓ Fijar resultado</button>`;
  } else if (band !== 'limpio') {
    const n = band === 'fallo' ? 2 : 1;
    actions += `<div class="sec-title">Aplicar coste / consecuencia</div>`;
    if (c) {
      actions += `<div class="chips">${ESTADOS.map(e => `<button class="chip ${c.estados.includes(e.key) ? 'on' : ''}" data-cons-estado="${e.key}" title="${esc(e.hint)}">${esc(estadoName(e.key))}</button>`).join('')}</div>
        <div class="row"><button class="btn ghost tiny" data-act="herida">+1 Herida (${c.heridas}/${c.heridasMax})</button></div>`;
    }
    if (state.clocks.length) {
      actions += `<div class="row"><select id="res-clock">${state.clocks.map(k => `<option value="${k.id}">${esc(k.name)} (${k.filled}/${k.segments})</option>`).join('')}</select>
        <button class="btn tiny ${n === 1 ? '' : 'ghost'}" data-act="clock" data-n="1">+1</button>
        <button class="btn tiny ${n === 2 ? '' : 'ghost'}" data-act="clock" data-n="2">+2</button></div>`;
    } else {
      actions += `<small>Crea Relojes para avanzarlos desde aquí.</small>`;
    }
  }

  el.innerHTML = `<div class="result ${band}">
    <div class="result-top">
      <div class="dice"><div class="die">${pipsHTML(cur.dice[0])}</div><div class="die">${pipsHTML(cur.dice[1])}</div></div>
      <span class="total">${total}</span>
    </div>
    <div><div class="band-label">${B.range} · ${B.label}</div><small>${esc(cur.who)} — ${esc(ATTR[cur.attr].full)}${cur.aspect ? ` · «${esc(cur.aspect)}»` : ''}</small></div>
    <div class="formula">${esc(formula)}</div>
    <p style="margin:0">${B.desc}</p>
    ${cur.fixed && band === 'fallo' && c ? `<small class="okmsg">${cur.gained ? '+1 Impulso ganado.' : 'Impulso ya al máximo.'}</small>` : ''}
    ${actions ? '<hr>' + actions : ''}
  </div>`;
}

function onResultAction(act, btn) {
  const cur = current;
  if (!cur) return;
  const c = charById(cur.charId);
  if (act === 'spend' && c && c.impulso > 0) {
    c.impulso--; cur.impulsoSpent = true;
  } else if (act === 'unspend' && c) {
    c.impulso = Math.min(c.impulsoMax, c.impulso + 1); cur.impulsoSpent = false;
  } else if (act === 'maniobra' && c && c.impulso > 0) {
    const m = c.maniobras[$('#res-man').value];
    c.impulso--; cur.maniobras.push(m.name);
    addLog(`${c.name} activa la Maniobra «${m.name}» (−1 Impulso)`, 'clock');
  } else if (act === 'fix') {
    cur.fixed = true;
    const total = rollTotal(cur), band = bandOf(total);
    if (band === 'fallo' && c) cur.gained = gainImpulso(c, 1) > 0;
    addLog(`${cur.who} · ${ATTR[cur.attr].name}: [${cur.dice.join('+')}] → ${total} (${BANDS[band].label})${cur.impulsoSpent ? ' con Impulso' : ''}${cur.gained ? ', +1 Impulso' : ''}`, band);
    setTimeout(() => aiOnRoll(cur));
  } else if (act === 'herida' && c) {
    addWound(c, 1);
  } else if (act === 'clock') {
    advanceClock($('#res-clock').value, Number(btn.dataset.n));
  }
  commit();
}

function renderLog() {
  $('#log').innerHTML = state.log.map(l => `<li class="${l.kind}"><time>${l.t}</time>${esc(l.text)}</li>`).join('') || '<li class="muted">Aún no hay tiradas.</li>';
}

/* ---------- Mesa ---------- */

const cellSize = () => Math.round(CELL * state.zoom);
const DRAWER_TABS = [['fichas', '♟ Fichas'], ['anadir', '➕ Añadir'], ['escenario', '🗺 Mapa'], ['relojes', '⏱ Relojes']];
const miniPips = (n, max, on, off) => on.repeat(n) + off.repeat(Math.max(0, max - n));

function renderMesa(opts = {}) {
  if (PLAYER) return renderPlayer(opts);
  // El narrador era una pestaña del panel: ahora es una franja propia bajo el tablero
  if (state.ui.drawer === 'narrador') { state.ui.drawer = 'fichas'; state.ui.ai = true; }
  document.body.classList.toggle('ai-on', !!state.ui.ai);
  const b = activeBoard();
  if (pendingFit) { state.ui.zoomMul = 1; view = { x: null, y: null }; }
  const cell = cellSize();
  // Se conserva el desplazamiento del mapa ampliado entre renders
  const mul = state.ui.zoomMul || 1;
  if (multi.size) {
    multi = new Set([...multi].filter(id => b.tokens.some(t => t.id === id)));
    if (multi.size === 1) { selectedToken = [...multi][0]; multi.clear(); }
  }

  $('#tab-mesa').innerHTML = `
    <div class="party-bar">
      ${state.characters.map(c => `<button class="pc-chip ${c.id === state.roller.charId ? 'active' : ''} ${isDown(c) ? 'down' : ''} ${state.ui.ai && c.id === aiSpeaker ? 'speaking' : ''}" style="--c:${esc(c.color)}" data-pc="${c.id}" title="${state.ui.ai ? `${esc(c.name)}: habla con el narrador y tira` : `Seleccionar a ${esc(c.name)} para tirar`} (mantén pulsado para abrir su hoja)">
        <img class="face" src="${faceOf(c)}" alt="">
        <span><b>${esc(c.name)}</b><span class="mini"><span class="i">${miniPips(c.impulso, c.impulsoMax, '◆', '◇')}</span> <span class="h">${miniPips(c.heridas, c.heridasMax, '■', '□')}</span>${c.estados.length ? ` · ${c.estados.map(estadoName).join(', ')}` : ''}</span></span>
      </button>`).join('') || '<small class="muted">Sin personajes todavía.</small>'}
      <button class="btn ghost tiny" data-goto="personajes" title="Gestionar personajes">${state.characters.length ? '👥 <span class="lbl">Gestionar</span>' : '+ Añadir personajes'}</button>
      ${state.ui.ai && state.clocks.length ? `<span class="party-clocks">${state.clocks.map(k => `<button class="clock-chip ${k.filled >= k.segments ? 'done' : ''}" data-drawer="relojes" title="${esc(k.name)}: ${k.filled}/${k.segments}">${clockSVG(k, 26)}<span class="lbl">${esc(k.name)}</span></button>`).join('')}</span>` : ''}
    </div>
    <div class="scene-bar">
      ${state.boards.map(x => `<button class="scene-tab ${x.id === b.id ? 'active' : ''}" data-board="${x.id}" title="${x.tokens.length} fichas">
        <img src="${boardThumb(x)}" alt="">${esc(x.name)}</button>`).join('')}
      <select id="b-switch" aria-label="Escenario">${state.boards.map(x => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>🗺 ${esc(x.name)}</option>`).join('')}</select>
      <button class="btn ghost tiny" id="b-new" title="Crear una escena con terreno, tamaño y fichas">+ Escena</button>
      <button class="btn ghost tiny ${state.ui.ai ? 'active' : ''}" data-ai-dock title="Narrador IA: la conversación bajo el tablero" aria-pressed="${!!state.ui.ai}">🎭 <span class="lbl">Narrador</span></button>
      <button class="btn ghost tiny" data-player-view title="Abre otra ventana solo con el mapa para los jugadores (tele, proyector, segunda pantalla)">📺 <span class="lbl">Vista de </span>jugadores</button>
      <button class="btn ghost tiny" id="b-blank" title="Añadir un tablero vacío">+ <span class="lbl">Tablero </span>vacío</button>
    </div>
    <div class="mesa-grid">
      <div class="board-area">
        <div class="map-bar">
          <div class="map-tools" role="toolbar" aria-label="Herramientas del mapa">
            <button class="icon-btn ${tool === 'build' ? 'active' : ''}" data-tool="build" title="Construir: salas, paredes, pincel de suelo, relleno y goma (B)" aria-pressed="${tool === 'build'}">🔨</button>
            <button class="icon-btn ${tool === 'fog' ? 'active' : ''}" data-tool="fog" title="Niebla de guerra: revelar y tapar zonas para los jugadores (N)" aria-pressed="${tool === 'fog'}">🌫</button>
            <button class="icon-btn ${tool === 'area' ? 'active' : ''}" data-tool="area" title="Seleccionar varias: arrastra un marco o toca piezas (con ratón, también Mayús + arrastrar)" aria-pressed="${tool === 'area'}">⬚</button>
            <button class="icon-btn ${tool === 'measure' ? 'active' : ''}" data-tool="measure" title="Medir distancias (M)" aria-pressed="${tool === 'measure'}">📏</button>
            <button class="icon-btn ${state.ui.snap !== false ? 'active' : ''}" data-snap title="Ajustar a la rejilla: ${state.ui.snap !== false ? 'sí' : 'no (posición libre)'}" aria-pressed="${state.ui.snap !== false}">🧲</button>
            <button class="icon-btn" data-undo title="Deshacer (Ctrl+Z)" ${undoStack.length ? '' : 'disabled'}>↶</button>
            <button class="icon-btn" data-redo title="Rehacer (Ctrl+Y)" ${redoStack.length ? '' : 'disabled'}>↷</button>
            <button class="icon-btn ${state.ui.names ? 'active' : ''}" data-names title="Mostrar siempre los nombres" aria-pressed="${!!state.ui.names}">Aa</button>
            ${scaleRefHTML(b, cell)}
          </div>
          <div class="map-sel" id="map-sel">${mapSelHTML(b)}</div>
          <div class="zoom-ctl" role="group" aria-label="Zoom">
            <button class="icon-btn" data-zoom="out" title="Alejar (−)" ${mul <= 1 ? 'disabled' : ''}>−</button>
            <button class="zoom-val" data-zoom="fit" title="Ver el mapa completo (0)">${mul > 1 ? Math.round(mul * 100) + ' %' : 'Completo'}</button>
            <button class="icon-btn" data-zoom="in" title="Acercar (+)" ${mul >= ZOOM_MAX ? 'disabled' : ''}>+</button>
          </div>
        </div>
        ${boardHTML(b, cell)}
        ${aiDockHTML()}
      </div>
      <div class="mesa-dock">
        ${DRAWER_TABS.map(([k, l]) => `<button class="btn ghost" data-sheet="${k}">${l}</button>`).join('')}
        <button class="btn dock-dice" data-dice-open>🎲 Tirar</button>
      </div>
      <aside class="drawer" id="drawer">
        <div class="drawer-head">
          <div class="seg">
            ${DRAWER_TABS.map(([k, l]) => `<button class="${state.ui.drawer === k ? 'active' : ''}" data-drawer="${k}">${l}</button>`).join('')}
          </div>
          <button class="icon-btn sheet-close" data-sheet-close title="Cerrar el panel">×</button>
        </div>
        ${state.ui.drawer === 'escenario' ? drawerEscenario(b) : state.ui.drawer === 'relojes' ? drawerRelojes() : state.ui.drawer === 'anadir' ? drawerAnadir() : drawerFichas(b)}
      </aside>
    </div>`;
  if (state.ui.ai) aiScroll();
  if (finishBoard(opts) && ctxFor) renderCtx();
}

/* Marco y tablero: fondo, suelo pintado, rejilla, fichas, niebla, regla y vista previa.
   En la vista de jugadores no aparece lo oculto ni lo que está bajo la niebla. */
function boardHTML(b, cell) {
  const bg = boardBG(b), mul = state.ui.zoomMul || 1, fog = b.fog?.on;
  let toks = stackOrder(b);
  if (PLAYER) toks = toks.filter(t => !t.hidden && (!fog || t.charId || isFloor(t) || fogOpenAt(b, t)));
  // Con niebla, los personajes jugadores quedan por encima de ella
  const under = fog ? toks.filter(t => !t.charId) : toks, over = fog ? toks.filter(t => t.charId) : [];
  return `<div class="board-wrap ${mul > 1 ? 'zoomed' : ''} ${tool === 'measure' ? 'measuring' : ''} ${tool === 'build' || tool === 'fog' ? 'building' : ''} ${tool === 'area' ? 'selecting' : ''} ${findEl(placing) ? 'placing' : ''}" id="board-wrap">
    <div class="board ${state.ui.names ? 'names' : ''} ${bg ? '' : 'neutral'} ${!bg && ['pizarra', 'noche'].includes(b.tint) ? 'dark' : ''}" id="board" style="width:${b.cols * cell}px;height:${b.rows * cell}px;${bg ? `background-image:url('${bg}');background-size:${(b.bgS || 1) * 100}% ${(b.bgS || 1) * 100}%;background-position:${(b.bgX || 0) * cell}px ${(b.bgY || 0) * cell}px;` : `background-color:${tintColor(b.tint)};`}">
      <div class="paint-layer" id="paint-layer" style="--cell:${cell}px">${paintHTML(b, cell)}</div>
      ${b.showGrid ? `<div class="grid" style="background-size:${cell}px ${cell}px"></div>` : ''}
      ${under.map(t => tokenHTML(t, cell)).join('')}
      ${fog ? fogSVG(b, cell) : ''}
      ${over.map(t => tokenHTML(t, cell)).join('')}
      ${PLAYER ? '' : aiBoardHTML(b, cell)}
      ${b.coords ? coordsHTML(b, cell) : ''}
      <svg class="measure-layer" id="measure-layer" width="${b.cols * cell}" height="${b.rows * cell}">${measureSVG(b, cell)}</svg>
      <div class="place-ghost" id="place-ghost" style="display:none"></div>
    </div>
  </div>`;
}

/* Ajusta el zoom al marco y coloca el tablero. Devuelve false si ha hecho falta volver a pintar. */
function finishBoard(opts) {
  // El zoom parte del mapa completo; si el marco cambia de tamaño, se vuelve a encajar
  pendingFit = false;
  const z = state.zoom;
  fitZoom();
  if (Math.abs(state.zoom - z) > 0.001) { save(); renderMesa(opts); return false; }
  if (opts.anchor) {
    // Mantiene bajo el puntero (o los dedos) el mismo punto del mapa al acercar o alejar
    const cell = cellSize();
    view = { x: opts.anchor.ox - opts.anchor.px * cell, y: opts.anchor.oy - opts.anchor.py * cell };
  }
  applyView();
  return true;
}

/* ---------- Vista de jugadores (segunda ventana o pantalla) ---------- */
const pvCanMove = t => !!t.charId && !t.lock && state.ui.playersMove !== false;

function renderPlayer(opts = {}) {
  const b = activeBoard();
  if (pendingFit) { state.ui.zoomMul = 1; view = { x: null, y: null }; }
  const cell = cellSize(), mul = state.ui.zoomMul || 1;
  document.body.classList.add('player-view');
  $('#tab-mesa').innerHTML = `
    <div class="pv-bar">
      <b class="grow">${esc(b.name)}</b>
      ${scaleRefHTML(b, cell)}
      <button class="icon-btn ${tool === 'measure' ? 'active' : ''}" data-tool="measure" title="Medir distancias (M)">📏</button>
      <div class="zoom-ctl" role="group" aria-label="Zoom">
        <button class="icon-btn" data-zoom="out" title="Alejar (−)" ${mul <= 1 ? 'disabled' : ''}>−</button>
        <button class="zoom-val" data-zoom="fit" title="Ver el mapa completo (0)">${mul > 1 ? Math.round(mul * 100) + ' %' : 'Completo'}</button>
        <button class="icon-btn" data-zoom="in" title="Acercar (+)" ${mul >= ZOOM_MAX ? 'disabled' : ''}>+</button>
      </div>
      <button class="icon-btn" data-fullscreen title="Pantalla completa">⛶</button>
    </div>
    ${boardHTML(b, cell)}
    ${state.ai?.caption && Date.now() - state.ai.caption.at < 15 * 60000 ? `<div class="pv-caption">🎭 ${esc(state.ai.caption.text)}</div>` : ''}`;
  finishBoard(opts);
}

/* Los jugadores solo mueven sus personajes: se escribe esa posición sobre lo último que guardó el DJ. */
function pvSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const fresh = JSON.parse(localStorage.getItem(STORAGE_KEY)), mb = activeBoard();
      const fb = fresh && fresh.boards.find(x => x.id === mb.id);
      if (!fb) return;
      let changed = false;
      fb.tokens.forEach(t => {
        const m = mb.tokens.find(x => x.id === t.id);
        if (m && pvCanMove(t) && (m.x !== t.x || m.y !== t.y)) { t.x = m.x; t.y = m.y; changed = true; }
      });
      if (changed) localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch (e) { /* sin almacenamiento */ }
  }, 100);
}

/* Las dos ventanas se mantienen al día: cada una escucha lo que guarda la otra. */
let syncPending = null;
function applyExternal(raw) {
  if (drag || pinch) { syncPending = raw; return; }
  syncPending = null;
  const prev = state, next = normalize(JSON.parse(raw));
  if (PLAYER) {
    next.tab = 'mesa';
    next.ui.zoomMul = prev.ui.zoomMul;
    if (next.activeBoard !== prev.activeBoard) pendingFit = true;
  }
  state = next;
  if (!PLAYER) trackUndo();
  render();
}

/* ---------- Niebla de guerra ---------- */
const FOG_MODES = [['reveal', '👁', 'Revelar'], ['hide', '🌫', 'Tapar'], ['rect', '⬚', 'Revelar zona']];
const fogMode = () => (FOG_MODES.some(([k]) => k === state.ui.fogMode) ? state.ui.fogMode : 'reveal');
const fogOpenAt = (b, t) => !!b.fog.open[Math.floor(t.x + tW(t) / 2) + ',' + Math.floor(t.y + tH(t) / 2)];

/* Las casillas tapadas como un solo trazado (una tira por tramo de cada fila). */
function fogSVG(b, cell) {
  const open = b.fog.open || {};
  let d = '';
  for (let y = 0; y < b.rows; y++) {
    for (let x = 0; x < b.cols;) {
      if (open[x + ',' + y]) { x++; continue; }
      let n = 1;
      while (x + n < b.cols && !open[x + n + ',' + y]) n++;
      d += `M${x} ${y}h${n}v1h${-n}z`;
      x += n;
    }
  }
  return `<svg class="fog-layer ${PLAYER ? 'opaque' : ''}" id="fog-layer" viewBox="0 0 ${b.cols} ${b.rows}" preserveAspectRatio="none" width="${b.cols * cell}" height="${b.rows * cell}"><path d="${d}"/></svg>`;
}
const drawFog = b => { const f = $('#fog-layer'); if (f) f.outerHTML = fogSVG(b, cellSize()); };

function fogBarHTML(b) {
  const m = fogMode();
  return `<div class="build-bar" role="toolbar" aria-label="Niebla de guerra">
    ${FOG_MODES.map(([k, ico, name]) => `<button class="tool-chip ${m === k ? 'on' : ''}" data-fog-mode="${k}" aria-pressed="${m === k}"><span>${ico}</span><span class="lbl">${name}</span></button>`).join('')}
    <button class="btn ghost tiny" data-fog="all" title="Quitar la niebla de todo el mapa">Todo visible</button>
    <button class="btn ghost tiny" data-fog="none" title="Volver a tapar todo el mapa">Todo tapado</button>
    <button class="btn ghost tiny" data-fog="off" title="Desactivar la niebla en este escenario">Sin niebla</button>
    <button class="btn tiny" data-build-done title="Volver a seleccionar y mover (Esc)">Hecho</button>
  </div>`;
}

function fogCells(b, cells, reveal) {
  const open = b.fog.open;
  cells.forEach(k => { if (reveal) open[k] = 1; else delete open[k]; });
}
function fogStroke(b, p) {
  const to = { x: Math.floor(p.x), y: Math.floor(p.y) }, from = drag.last || to, cells = [];
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  // Pincel de 3×3 casillas: revelar a mano es más rápido
  for (let i = 0; i <= steps; i++) {
    const cx = Math.round(from.x + (to.x - from.x) * (steps ? i / steps : 0)), cy = Math.round(from.y + (to.y - from.y) * (steps ? i / steps : 0));
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < b.cols && y < b.rows) cells.push(x + ',' + y);
    }
  }
  drag.last = to;
  fogCells(b, cells, fogMode() === 'reveal');
  drawFog(b);
}
function fogEnd(b, d, p) {
  if (fogMode() !== 'rect') return;
  const r = rectSpan(b, d.a, p), cells = [];
  for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) cells.push(x + ',' + y);
  fogCells(b, cells, true);
}

/* Coloca el tablero en el marco. Sin zoom va centrado; con zoom se desplaza libremente
   (el punto bajo el puntero no se mueve al acercar), sin perderse: siempre cubre el centro del marco. */
function applyView() {
  const wrap = $('#board-wrap'), board = $('#board');
  if (!wrap || !board) return;
  const zoomed = (state.ui.zoomMul || 1) > 1;
  const lim = (v, W, bw) => (v == null || !zoomed ? (W - bw) / 2 : clamp(v, W / 2 - bw, W / 2));
  view = { x: lim(view.x, wrap.clientWidth, board.offsetWidth), y: lim(view.y, wrap.clientHeight, board.offsetHeight) };
  board.style.left = view.x + 'px';
  board.style.top = view.y + 'px';
}

/* Barra de escala con una medida redonda (0,5 m, 1 m, 5 m…) de entre 40 y 100 px. */
function scaleRefHTML(b, cell) {
  const pxPerM = cell / (b.scale || DEFAULT_SCALE);
  const m = [0.25, 0.5, 1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find(v => v * pxPerM >= 40) || 5000;
  return `<span class="scale-ref" title="Escala: 1 casilla = ${fmtM(b.scale || DEFAULT_SCALE)} (cámbiala en 🗺 Mapa)"><i style="width:${Math.round(m * pxPerM)}px"></i>${fmtM(m)}</span>`;
}

/* Letras de columna y números de fila en los bordes, como referencia (A1, B2…). */
function coordsHTML(b, cell) {
  let s = '';
  for (let i = 0; i < b.cols; i++) s += `<span class="coord col" style="left:${i * cell}px;width:${cell}px">${colName(i)}</span>`;
  for (let j = 0; j < b.rows; j++) s += `<span class="coord row" style="top:${j * cell}px;height:${cell}px">${j + 1}</span>`;
  return s;
}

/* Franja sobre el mapa: lo que se está colocando, la ficha seleccionada o una pista.
   Mientras el menú del botón derecho está abierto no se repite aquí. */
function mapSelHTML(b) {
  if (tool === 'build') return buildBarHTML();
  if (tool === 'fog') return fogBarHTML(b);
  const el = findEl(placing);
  if (el) return `<div class="place-bar">
    <img class="${el.piece ? 'piece-ico' : 'face'}" src="${elementIcon(el, libSide())}" alt="">
    <span class="grow"><b>Colocando: ${esc(el.name)}</b><small>${el.tile ? 'Pulsa en el tablero, o arrastra para dibujar la zona o el tramo' : el.set ? 'Pulsa en el tablero para poner el conjunto' : 'Pulsa en el tablero para poner uno; puedes poner varios'}</small></span>
    <button class="btn ghost tiny" data-place-center>Al centro</button>
    <button class="btn tiny" data-place-done>Hecho</button>
  </div>`;
  if (multi.size && !ctxFor) return multiBarHTML(b);
  if (selectedToken && !(ctxFor && ctxFor.id === selectedToken)) return selBarHTML(b);
  if (tool === 'measure') return '<span class="map-hint">Regla: arrastra sobre el mapa para medir · Esc para salir</span>';
  if (tool === 'area') return '<span class="map-hint">Arrastra un marco para elegir varias piezas · toca una para añadirla o quitarla</span>';
  // Sin nada seleccionado: los últimos elementos usados, a un toque (teclas 1–9)
  const rec = (state.ui.recent || []).map(findEl).filter(Boolean);
  if (rec.length) return `<div class="quick-bar"><span class="muted">Recientes</span>${rec.map((e, i) => `<button class="quick-item" data-el="${esc(e.id)}" title="${esc(e.name)} (${i + 1})"><img src="${elementIcon(e, libSide())}" alt=""></button>`).join('')}</div>`;
  return '<span class="map-hint">Toca una pieza para seleccionarla · botón derecho o mantener pulsado: opciones</span>';
}
const renderMapSel = () => { const m = $('#map-sel'); if (m) m.innerHTML = mapSelHTML(activeBoard()); };

/* Lo esencial de la ficha seleccionada, visible sin bajar al panel. */
function selBarHTML(b) {
  const t = b.tokens.find(x => x.id === selectedToken);
  if (!t) return '';
  const c = t.charId ? charById(t.charId) : null;
  const face = c ? faceOf(c) : t.tile ? '' : tokenFace(t);
  return `<div class="sel-bar" style="--c:${esc(c ? c.color : t.color)}">
    ${face ? `<img class="${t.piece ? 'piece-ico' : 'face'}" src="${face}" alt="">` : ''}
    <span class="grow"><b>${esc(c ? c.name : t.label)}</b>${c ? `<small>Impulso ${c.impulso}/${c.impulsoMax} · Heridas ${c.heridas}/${c.heridasMax}</small>` : `<small>${cellName(t.x, t.y)}${t.elev ? ` · altura ${fmtM(t.elev)}` : ''}${t.lock ? ' · 🔒 bloqueado' : ''}</small>`}</span>
    ${c ? `<button class="btn tiny" data-tk="roll">🎲 Tirar</button>` : ''}
    <button class="btn tiny" data-sel-ctx title="Girar, escalar, transparencia, capa, altura…">⋯ Opciones</button>
    <button class="btn ghost tiny" data-sel-more>Detalles</button>
    <button class="icon-btn" data-tk="deselect" title="Deseleccionar">×</button>
  </div>`;
}

/* Varias piezas seleccionadas: acciones de grupo. */
function multiBarHTML(b) {
  const toks = selTokens(b);
  return `<div class="sel-bar multi">
    <span class="grow"><b>${toks.length} elementos</b><small>Arrastra uno para mover todos</small></span>
    <button class="icon-btn" data-multi="rot" title="Girar el grupo 90° (E)">↻</button>
    <button class="icon-btn" data-multi="dup" title="Duplicar (Ctrl+D)">⧉</button>
    <button class="icon-btn" data-multi="save" title="Guardar como conjunto en la biblioteca">⭐</button>
    <button class="icon-btn" data-multi="hide" title="Ocultar o mostrar a los jugadores (H)">🙈</button>
    <button class="icon-btn" data-multi="lock" title="Bloquear o desbloquear">${toks.every(t => t.lock) ? '🔓' : '🔒'}</button>
    <button class="icon-btn" data-multi="del" title="Quitar (Supr)">🗑</button>
    <button class="icon-btn" data-multi="clear" title="Deseleccionar (Esc)">×</button>
  </div>`;
}

/* Variantes de color: un filtro sobre el dibujo (madera clara u oscura, metal, piedra…). */
const TONES = {
  '': ['Original', ''], claro: ['Claro', 'brightness(1.3) saturate(.8)'], oscuro: ['Oscuro', 'brightness(.62)'],
  calido: ['Cálido', 'sepia(.55) saturate(1.5)'], rojo: ['Rojizo', 'sepia(.6) hue-rotate(-35deg) saturate(2)'],
  verde: ['Verdoso', 'sepia(.6) hue-rotate(50deg) saturate(1.6)'], azul: ['Azulado', 'sepia(.6) hue-rotate(170deg) saturate(1.6)'],
  gris: ['Gris', 'grayscale(1)'], piedra: ['Piedra', 'grayscale(1) brightness(.8) contrast(1.2)'], dorado: ['Dorado', 'sepia(1) saturate(2.5) brightness(1.1)'],
};
const toneCSS = t => (t.tone && TONES[t.tone] ? `;filter:${TONES[t.tone][1]}${t.piece || t.img ? ' drop-shadow(0 3px 4px rgba(0,0,0,.6))' : ''}` : '');

function tokenHTML(t, cell) {
  const sel = isSel(t.id);
  const op = t.op != null && t.op < 1 ? `;opacity:${t.op}` : '';
  const flags = `${sel ? 'selected' : ''} ${t.lock ? 'locked' : ''} ${layerOf(t) === 'top' ? 'top' : ''} ${t.hidden ? 'secret' : ''}`;
  const elev = (t.elev ? `<span class="tk-elev" title="Altura">▲${fmtM(t.elev)}</span>` : '') + (t.hidden ? '<span class="tk-secret" title="Oculto a los jugadores">🙈</span>' : '');
  if (t.tile) {
    // Suelo o camino: rectángulo estirable; su nombre lleva las medidas reales
    const sc = activeBoard().scale || DEFAULT_SCALE;
    return `<div class="token tile tile-${t.tile} ${tH(t) > tW(t) ? 'v' : 'h'} ${flags}" data-token="${t.id}" title="${esc(t.label)}"
      style="left:${t.x * cell}px;top:${t.y * cell}px;width:${tW(t) * cell}px;height:${tH(t) * cell}px;--cell:${cell}px${t.rot ? `;transform:rotate(${t.rot}deg)` : ''}${op}${toneCSS(t)}">
      <span class="tk-name">${esc(t.label)} · ${fmtM(tW(t) * sc)} × ${fmtM(tH(t) * sc)}</span>${elev}${t.id === selectedToken && !t.lock ? '<span class="tk-resize" title="Arrastra para estirar"></span>' : ''}</div>`;
  }
  if (t.note) {
    const fs = Math.max(8, cell * 0.36 * (t.scale || 1));
    return `<div class="token note ${flags}" data-token="${t.id}" title="${esc(t.label)}"
      style="--c:${esc(t.color)};left:${t.x * cell}px;top:${t.y * cell}px;font-size:${fs}px${t.rot ? `;transform:rotate(${t.rot}deg)` : ''}${op}">${esc(t.label)}${elev}</div>`;
  }
  const c = t.charId ? charById(t.charId) : null;
  if (t.charId && !c) return '';
  const name = c ? c.name : t.label;
  const color = c ? c.color : t.color;
  const face = c ? faceOf(c) : tokenFace(t);
  // La huella es de «size» casillas; la escala agranda o encoge el dibujo alrededor de su centro
  const s = t.size || 1;
  const size = (cell * s - 8) * (t.scale || 1);
  const left = (t.x + s / 2) * cell - size / 2, top = (t.y + s / 2) * cell - size / 2;
  const cls = ['token', t.piece || t.img || t.emoji ? 'piece' : '', t.emoji ? 'emoji' : '', t.emoji && t.label === t.emoji ? 'unnamed' : '', t.kind === 'npc' ? 'npc' : '', t.kind === 'marker' ? 'marker' : '', flags, c && isDown(c) ? 'down' : ''].join(' ');
  return `<div class="${cls}" data-token="${t.id}" title="${esc(name)}" style="--c:${esc(color)};left:${left}px;top:${top}px;width:${size}px;height:${size}px;font-size:${Math.max(10, size * 0.36)}px">
    ${t.emoji ? `<span class="emo" style="${t.rot ? `transform:rotate(${t.rot}deg)` : ''}${op}${toneCSS(t)}">${esc(t.emoji)}</span>`
      : face ? `<img src="${face}" alt="" style="${t.rot ? `transform:rotate(${t.rot}deg)` : ''}${op}${toneCSS(t)}">` : `<span style="${op.slice(1)}">${esc(initials(name))}</span>`}
    <span class="tk-name">${esc(name)}</span>${elev}
    ${c ? `<span class="tk-hp"><i style="width:${(c.heridas / c.heridasMax) * 100}%"></i></span>` : ''}
    ${c && c.estados.length ? `<span class="tk-st" title="${esc(c.estados.map(estadoName).join(', '))}">${c.estados.length}</span>` : ''}
    ${t.id === selectedToken && !t.lock && !c && size >= 40 ? '<span class="tk-resize" title="Arrastra para cambiar la escala"></span>' : ''}
  </div>`;
}

/* Regla: línea, radio y distancia en metros (con la diferencia de altura si la hay). */
function measureSVG(b, cell) {
  if (!measure) return '';
  const { a, b: e } = measure;
  const sc = b.scale || DEFAULT_SCALE;
  const dx = e.x - a.x, dy = e.y - a.y;
  const flat = Math.hypot(dx, dy) * sc;
  const dz = (e.z || 0) - (a.z || 0);
  const cells = Math.max(Math.abs(Math.round(dx)), Math.abs(Math.round(dy)));
  const txt = `${fmtM(flat)}${dz ? ` · ${fmtM(Math.hypot(flat, dz))} con altura` : ''}`;
  const sub = `${cells} ${cells === 1 ? 'casilla' : 'casillas'}${measure.label ? ' · ' + measure.label : ''}`;
  const [x1, y1, x2, y2] = [a.x * cell, a.y * cell, e.x * cell, e.y * cell];
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const w = Math.max(txt.length, sub.length) * 7 + 16;
  return `<circle cx="${x1}" cy="${y1}" r="${Math.hypot(x2 - x1, y2 - y1)}" class="m-radius"/>
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="m-line"/>
    <circle cx="${x1}" cy="${y1}" r="5" class="m-end"/><circle cx="${x2}" cy="${y2}" r="5" class="m-end"/>
    <g transform="translate(${clamp(mx, w / 2, b.cols * cell - w / 2)},${clamp(my - 26, 4, b.rows * cell - 40)})">
      <rect x="${-w / 2}" y="0" width="${w}" height="36" rx="6" class="m-box"/>
      <text y="15" class="m-txt">${esc(txt)}</text><text y="29" class="m-sub">${esc(sub)}</text>
    </g>`;
}
const drawMeasure = () => { const l = $('#measure-layer'); if (l) l.innerHTML = measureSVG(activeBoard(), cellSize()); };

function drawerFichas(b) {
  const sel = b.tokens.find(t => t.id === selectedToken);
  const offBoard = state.characters.filter(c => !b.tokens.some(t => t.charId === c.id));
  const elsewhere = offBoard.filter(c => state.boards.some(x => x.tokens.some(t => t.charId === c.id)));
  return `
    ${sel ? tokenPanelHTML(sel, b) : ''}
    <div class="card stack">
      <h3>Personajes</h3>
      ${offBoard.length ? `<div class="face-add">${offBoard.map(c => `<button data-add-char="${c.id}" title="Colocar a ${esc(c.name)}"><img class="face" src="${faceOf(c)}" alt=""></button>`).join('')}</div>
        <small>Pulsa un rostro para colocarlo en el tablero.</small>` : `<small>${state.characters.length ? 'Todo el grupo está en este escenario.' : 'Aún no hay personajes.'}</small>`}
      ${elsewhere.length ? `<button class="btn ghost tiny" id="tk-bring">⇢ Traer al grupo a «${esc(b.name)}»</button>` : ''}
    </div>
    <div class="card stack">
      <h3>Amenazas</h3>
      ${state.threats.length ? `<div class="face-add">${state.threats.map(th => `<button data-add-threat="${th.id}" title="Colocar: ${esc(th.name)}" aria-label="Colocar: ${esc(th.name)}" style="border-radius:22%">${th.portrait ? `<img class="face" style="border-radius:22%" src="${portraitURL(th.portrait)}" alt="">` : `<span class="dot" style="display:grid;place-items:center;width:40px;height:40px">💀</span>`}</button>`).join('')}</div>` : '<small>Las amenazas de la partida aparecen aquí.</small>'}
      <button class="btn ghost tiny" data-drawer="anadir">➕ Añadir elementos al tablero</button>
    </div>
    ${b.tokens.some(t => t.kind !== 'marker') ? `<div class="card stack"><h3>Personajes y PNJ aquí (${b.tokens.filter(t => t.kind !== 'marker').length})</h3><div class="token-list">
      ${b.tokens.filter(t => t.kind !== 'marker').map(t => {
        const c = t.charId ? charById(t.charId) : null;
        const face = c ? faceOf(c) : tokenFace(t);
        return `<button data-select-token="${t.id}">${face ? `<img src="${face}" alt="">` : `<span class="dot" style="background:${esc(t.color)}"></span>`}${esc(c ? c.name : t.label)}</button>`;
      }).join('')}</div></div>` : ''}`;
}

let libQuery = '';          // búsqueda en la biblioteca (no se persiste)
const libGenre = () => (GENRES.some(([g]) => g === state.ui.libGenre) || state.ui.libGenre === '' ? state.ui.libGenre
  : { noir: 'contemporaneo', scifi: 'futurista', fantasia: 'fantasia' }[state.tono]);

const _elementFaces = new Map();
/* Icono fijo para cada elemento de la biblioteca (los rostros se generan una vez). */
function elementIcon(e, side) {
  if (e.emoji) return svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="80" font-size="76" text-anchor="middle">${esc(e.emoji)}</text></svg>`);
  if (e.set) return setThumb(e.set);
  if (e.asset) return e.asset.src;
  if (e.note) return svgURL('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="6" y="26" width="88" height="48" rx="8" fill="#f2ead3" stroke="#5a4a2c" stroke-width="3"/><text x="50" y="61" font-family="serif" font-size="30" font-weight="700" fill="#3a2e1c" text-anchor="middle">Aa</text></svg>');
  if (e.tile) return thumbURL({ cols: 3, rows: 2, tint: 'gris', tiles: [[e.tile, 0, 0, 3, 2]] });
  if (e.piece) return pieceURL(e.piece, elementHasSide(e) ? SIDES[side][1] : '#8d8a80');
  if (!_elementFaces.has(e.id)) _elementFaces.set(e.id, portraitURL(unitPortrait({ tono: GENRE_TONO[e.g[0]] || 'noir' }, e)));
  return _elementFaces.get(e.id);
}

function elementToken(e, side) {
  const withSide = elementHasSide(e);
  const tok = {
    id: uid(), label: e.name, rot: 0,
    kind: !withSide || side === 'n' ? 'marker' : side === 'a' ? 'ally' : 'npc',
    color: withSide ? SIDES[side][1] : '#8d8a80',
  };
  if (e.emoji) return { ...tok, kind: 'marker', label: e.emoji, emoji: e.emoji, size: 1 };
  if (e.asset) return { ...tok, kind: 'marker', label: e.name, img: e.asset.id, size: e.asset.size || 1 };
  // Etiqueta de texto libre, por encima de todo
  if (e.note) return { ...tok, label: 'Texto', note: true, size: 1, color: '#f2ead3', layer: 'top' };
  // Suelos y caminos: rectángulo estirable que va por debajo de las fichas
  if (e.tile) return { ...tok, tile: e.tile, w: e.w, h: e.h, layer: 'floor' };
  tok.size = e.size || 1;
  if (e.piece) tok.piece = e.piece;
  else tok.portrait = unitPortrait({ tono: GENRE_TONO[e.g[0]] || 'noir' }, e);
  return tok;
}

/* Casilla libre lo más cerca posible del centro del tablero. */
function freeCellCenter(b, s = 1) {
  const cx = Math.floor((b.cols - s) / 2), cy = Math.floor((b.rows - s) / 2);
  for (let r = 0; r <= Math.max(b.cols, b.rows); r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && fits(b, cx + dx, cy + dy, s)) return { x: cx + dx, y: cy + dy };
  return freeCell(b, null, s);
}

const EMOJIS = [...'🐉🐺🐍🕷️🦇🐀🐗🐴🦅🐙🦈👻💀🧟🧛🧙🧝🤖👽👾🕯️🔥💧❄️⚡☠️💣🧨🗝️🔑💎💰👑🗡️⚔️🏹🛡️🪓🔫🧪📜📖🗺️🧭⚓🚪🪜🪤⛓️🪦⚰️🏺🍄🌲🌵🪨🌋⛺🏰🛸🚀🚗🚓🚑🛶📦🎁🧰💻📡🎯⭐❗❓✖️✔️➡️⬆️🔴🟢🔵🟡']
  .reduce((a, ch) => (/\uFE0F/.test(ch) && a.length ? (a[a.length - 1] += ch) : a.push(ch), a), []);

/* Elemento de la biblioteca por su id: los normales, y también emoji, conjuntos e imágenes propias. */
function findEl(id) {
  if (!id) return null;
  if (id.startsWith('emoji:')) return { id, emoji: id.slice(6), name: id.slice(6), g: '*' };
  if (id.startsWith('set:')) { const set = allSets().find(x => x.id === id.slice(4)); return set && { id, set, name: set.name, g: set.g || '*' }; }
  if (id.startsWith('img:')) { const asset = (state.assets || []).find(x => x.id === id.slice(4)); return asset && { id, asset, name: asset.name, g: '*' }; }
  return ELEMENTS.find(e => e.id === id) || null;
}
function pushRecent(id) {
  state.ui.recent = [id, ...(state.ui.recent || []).filter(x => x !== id)].slice(0, 9);
}

function libItemHTML(e, side, extra = '') {
  const fav = (state.ui.favs || []).includes(e.id);
  return `<span class="lib-cell"><button class="lib-item ${placing === e.id ? 'on' : ''}" data-el="${esc(e.id)}" title="Colocar ${esc(e.name)}${(e.size || 1) > 1 ? ` (${e.size}×${e.size})` : ''}">
    <img class="${e.piece ? 'piece-ico' : 'face'}" src="${elementIcon(e, side)}" alt=""><span>${esc(e.name)}</span></button>
    <button class="lib-fav ${fav ? 'on' : ''}" data-fav="${esc(e.id)}" title="${fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}" aria-pressed="${fav}">★</button>${extra}</span>`;
}
const libSection = (title, list, side, extra) => (list.length ? `<section class="lib-cat" aria-label="${esc(title)}">
  <div class="sec-title">${title} <small>${list.length}</small></div>
  <div class="lib-grid">${list.map(e => libItemHTML(e, side, extra ? extra(e) : '')).join('')}</div></section>` : '');

function drawerAnadir() {
  const g = libGenre(), side = SIDES[state.ui.side] ? state.ui.side : 'b';
  const q = libQuery.trim().toLowerCase();
  // Al buscar se mira en todos los géneros, para no perder nada por el filtro
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const match = e => (q ? norm(e.name).includes(norm(q)) : elementInGenre(e, g));
  const items = ELEMENTS.filter(match);
  const sets = allSets().filter(st => !st.builtin || match(st)).filter(st => !q || norm(st.name).includes(norm(q))).map(st => findEl('set:' + st.id));
  const imgs = (state.assets || []).filter(a => !q || norm(a.name).includes(norm(q))).map(a => findEl('img:' + a.id));
  return `<div class="card stack lib">
    <div class="lib-genres" role="group" aria-label="Género">
      <button class="chip ${g === '' ? 'on good' : ''}" data-lib-genre="" aria-pressed="${g === ''}">Todos</button>
      ${GENRES.map(([id, ico, name]) => `<button class="chip ${g === id ? 'on good' : ''}" data-lib-genre="${id}" aria-pressed="${g === id}">${ico} ${name}</button>`).join('')}
    </div>
    <small class="muted">${addAt ? `Elige un elemento para la casilla <b>${cellName(addAt.x, addAt.y)}</b>.` : 'Elige un elemento y pulsa en el tablero para colocarlo (puedes poner varios). En suelos, ríos y muros, arrastra para dibujar el tramo.'}</small>
    ${q ? '<small class="muted">Buscando en todos los géneros.</small>' : ''}
    <input type="search" id="lib-q" placeholder="🔍 Buscar: puerta, orco, terminal…" value="${esc(libQuery)}" aria-label="Buscar elemento">
    <div class="lib-side" role="group" aria-label="Bando de personajes y vehículos">
      <span class="muted">Bando:</span>
      ${Object.entries(SIDES).map(([k, [name, c]]) => `<button class="chip ${side === k ? 'on good' : ''}" data-lib-side="${k}" aria-pressed="${side === k}"><span class="dot" style="background:${c}"></span>${name}</button>`).join('')}
    </div>
    ${q ? '' : libSection('⭐ Favoritos', (state.ui.favs || []).map(findEl).filter(Boolean), side)}
    ${q ? '' : libSection('🕘 Recientes', (state.ui.recent || []).map(findEl).filter(Boolean), side)}
    ${libSection('🧩 Conjuntos', sets, side, e => (e.set.builtin ? '' : `<button class="lib-del" data-set-del="${e.set.id}" title="Borrar este conjunto">×</button>`))}
    <section class="lib-cat" aria-label="Mis imágenes">
      <div class="sec-title">🖼 Mis imágenes <small>${imgs.length}</small></div>
      ${imgs.length ? `<div class="lib-grid">${imgs.map(e => libItemHTML(e, side, `<button class="lib-del" data-asset-del="${e.asset.id}" title="Borrar esta imagen">×</button>`)).join('')}</div>` : ''}
      <label class="btn ghost tiny">📷 Subir imágenes (PNG, JPG, SVG)<input type="file" id="asset-up" accept="image/*" multiple hidden></label>
      <small class="muted">También puedes arrastrar una imagen desde tu ordenador al mapa.</small>
    </section>
    ${ELEMENT_CATS.map(([cat, catName]) => libSection(catName, items.filter(e => e.cat === cat), side)).join('')}
    ${!q || items.length + sets.length + imgs.length ? '' : '<p class="muted">Nada coincide con la búsqueda.</p>'}
    <section class="lib-cat" aria-label="Emoji">
      <div class="sec-title">😀 Emoji y símbolos</div>
      <div class="row"><input id="emoji-in" class="grow" placeholder="Escribe o pega un emoji: 🐉" aria-label="Emoji"><button class="btn tiny" id="emoji-add">Colocar</button></div>
      <div class="emoji-grid">${EMOJIS.map(ch => `<button class="emo-btn ${placing === 'emoji:' + ch ? 'on' : ''}" data-el="emoji:${ch}">${ch}</button>`).join('')}</div>
    </section>
  </div>
  <details class="card stack">
    <summary><b>✏️ Ficha personalizada</b></summary>
    <input id="tk-label" placeholder="Nombre: guardia, dron, cofre…" aria-label="Nombre de la ficha">
    <div class="row">
      <select id="tk-kind" class="grow" aria-label="Tipo"><option value="npc">PNJ / enemigo</option><option value="ally">Aliado</option><option value="marker">Objeto / marcador</option></select>
      <input type="color" id="tk-color" value="#e57373" title="Color" aria-label="Color">
      <label class="icon-btn" title="Poner un rostro aleatorio"><input type="checkbox" id="tk-face" checked style="margin:0" aria-label="Rostro aleatorio"></label>
    </div>
    <button class="btn tiny" id="tk-add">+ Añadir ficha</button>
  </details>`;
}

function piecesCard() {
  const kitId = KITS[state.ui.kit] ? state.ui.kit : kitForTono(state.tono), kit = KITS[kitId];
  const side = state.ui.side === 'a' ? 'a' : 'b';
  return `<div class="card stack">
    <h3>Piezas del kit</h3>
    <div class="row">
      <select id="pz-kit" class="grow">${Object.entries(KITS).map(([id, k]) => `<option value="${id}" ${id === kitId ? 'selected' : ''}>${k.icon} ${esc(k.name)}</option>`).join('')}</select>
      <select id="pz-side"><option value="a" ${side === 'a' ? 'selected' : ''}>${esc(kit.sides[0])}</option><option value="b" ${side === 'b' ? 'selected' : ''}>${esc(kit.sides[1])}</option></select>
    </div>
    <div class="face-add pieces">
      ${kit.units.map(u => `<button data-add-unit="${u.id}" title="${esc(u.name)}"><img class="${u.piece ? 'piece-ico' : 'face'}" src="${u.piece ? pieceURL(u.piece, SIDE_COLORS[side]) : unitSample(kit, u)}" alt=""></button>`).join('')}
      ${kit.props.map(p => `<button data-add-prop="${p.id}" title="${esc(PIECE_NAMES[p.id])}"><img class="piece-ico" src="${pieceURL(p.id, '#8d8a80')}" alt=""></button>`).join('')}
    </div>
    <small>Pulsa una pieza para añadirla. Selecciona una ficha y pulsa «Girar» para orientarla.</small>
  </div>`;
}

function tokenPanelHTML(t, b) {
  if (t.tile) return `<div class="card stack" style="border-color:var(--accent)">
    <div class="sel-head">
      <img class="piece-ico" src="${thumbURL({ cols: 3, rows: 2, tiles: [[t.tile, 0, 0, 3, 2]] })}" alt="" style="border-radius:var(--radius)">
      <div class="grow"><h3>${esc(t.label)}</h3><small>Suelo, camino o muro · va por debajo de las fichas</small></div>
      <button class="icon-btn" data-tk="deselect" title="Cerrar">×</button>
    </div>
    <div class="row">
      <label>Ancho <input type="number" id="tk-w" min="1" max="${b.cols}" value="${tW(t)}"></label>
      <label>Alto <input type="number" id="tk-h" min="1" max="${b.rows}" value="${tH(t)}"></label>
    </div>
    <small class="muted">También puedes estirarlo con el tirador de la esquina.</small>
    <div class="row">
      <button class="btn ghost tiny" data-sel-ctx>⋯ Más opciones</button>
      <button class="btn ghost tiny" data-tk="rot" title="Girar 90°"><span class="glyph">↻</span> Girar</button>
      <button class="btn ghost tiny" data-tk="dup">⧉ Duplicar</button>
      <button class="btn ghost danger tiny" data-tk="remove">Quitar</button>
    </div>
  </div>`;
  const c = t.charId ? charById(t.charId) : null;
  const face = c ? faceOf(c) : tokenFace(t);
  return `<div class="card stack" style="border-color:var(--accent)">
    <div class="sel-head" style="--c:${esc(c ? c.color : t.color)}">
      ${face ? `<img class="face" src="${face}" alt="">` : ''}
      <div class="grow"><h3>${esc(c ? c.name : t.label)}</h3><small>${c ? esc(c.concept) : t.kind === 'marker' ? 'Marcador' : t.kind === 'ally' ? 'Aliado' : 'PNJ / enemigo'}</small></div>
      <button class="icon-btn" data-tk="deselect" title="Cerrar">×</button>
    </div>
    ${c ? `
      <div class="row between"><span class="muted">Impulso</span><span class="counter"><button class="icon-btn" data-tk="imp-">−</button><b>${c.impulso}/${c.impulsoMax}</b><button class="icon-btn" data-tk="imp+">+</button></span></div>
      <div class="row between"><span class="muted">Heridas</span><span class="counter"><button class="icon-btn" data-tk="her-">−</button><b>${c.heridas}/${c.heridasMax}</b><button class="icon-btn" data-tk="her+">+</button></span></div>
      <div class="chips">${ESTADOS.map(e => `<button class="chip ${c.estados.includes(e.key) ? 'on' : ''}" data-tk-estado="${e.key}" title="${esc(e.hint)}">${esc(estadoName(e.key))}</button>`).join('')}</div>
      <button class="btn tiny" data-tk="roll">🎲 Tirar con ${esc(c.name)}</button>
    ` : `
      <label>Nombre <input id="tk-edit-label" value="${esc(t.label)}"></label>
      <div class="row"><label class="inline">Color <input type="color" id="tk-edit-color" value="${esc(t.color)}"></label>
        ${t.piece ? '' : `<button class="btn ghost tiny" data-tk="reface">🎲 Otro rostro</button>${t.portrait ? `<button class="btn ghost tiny" data-tk="noface">Sin rostro</button>` : ''}`}</div>
    `}
    <div class="row">
      <button class="btn ghost tiny" data-tk="rot" title="Girar 45°"><span class="glyph">↻</span> Girar</button>
      <label class="inline">Tamaño <select id="tk-size">${[1, 2, 3, 4].map(s => `<option value="${s}" ${(t.size || 1) === s ? 'selected' : ''}>${s}×${s}</option>`).join('')}</select></label>
      ${state.boards.length > 1 ? `<label class="inline">Mover a <select id="tk-move"><option value="">—</option>${state.boards.filter(x => x.id !== b.id).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}
    </div>
    <div class="row">
      <button class="btn ghost tiny" data-sel-ctx title="Girar libre, escala, transparencia, capa y altura">⋯ Más opciones</button>
      <button class="btn ghost danger tiny" data-tk="remove">Quitar del tablero</button>
    </div>
  </div>`;
}

function drawerEscenario(b) {
  return `
    <div class="card stack">
      <label>Nombre del escenario <input id="b-name" value="${esc(b.name)}"></label>
      <div class="sec-title">Fondo</div>
      <div class="tint-row">${Object.entries(TINTS).map(([k, [name, c]]) => `<button class="tint ${k === b.tint && !b.bg ? 'active' : ''}" data-set-tint="${k}" style="--t:${c}" title="${name}" aria-label="Fondo ${name}" aria-pressed="${k === b.tint && !b.bg}"><span></span>${name}</button>`).join('')}</div>
      <div class="row">
        <label class="btn ghost tiny">📷 Imagen de fondo propia<input type="file" id="b-bg" accept="image/*" hidden></label>
        ${b.bg ? `<button class="btn ghost tiny" id="b-bg-clear">Quitar imagen</button>` : ''}
      </div>
      ${b.bg ? `<div class="bg-fit stack">
        <div class="sec-title">Ajustar la rejilla a la imagen</div>
        <small class="muted">Si el mapa ya trae cuadrícula: pon tantas columnas como casillas tenga de ancho y afina con el desplazamiento y la escala.</small>
        <div class="row">
          <label>Columnas <input type="number" id="b-cols2" min="4" max="80" value="${b.cols}"></label>
          ${b.bgW ? `<button class="btn ghost tiny" data-bg="rows" title="Calcula las filas para que la imagen no se deforme">↕ Filas según la imagen (${clamp(Math.round(b.cols * b.bgH / b.bgW), 4, 80)})</button>` : ''}
        </div>
        <div class="row"><span class="muted">Desplazar</span>
          <button class="icon-btn" data-bg="x-" title="Izquierda">←</button><button class="icon-btn" data-bg="x+" title="Derecha">→</button>
          <button class="icon-btn" data-bg="y-" title="Arriba">↑</button><button class="icon-btn" data-bg="y+" title="Abajo">↓</button>
          <button class="btn ghost tiny" data-bg="reset">Restablecer</button>
        </div>
        <label class="inline">Escala <input type="range" id="b-bgs" min="50" max="200" step="1" value="${Math.round((b.bgS || 1) * 100)}"> <output id="b-bgs-v">${Math.round((b.bgS || 1) * 100)} %</output></label>
      </div>` : ''}
      <div class="sec-title">Planos de ejemplo <small>se añaden al tablero</small></div>
      <div class="map-gallery small">
        ${Object.entries(LAYOUTS).map(([id, L]) => `<button class="map-thumb" data-apply-layout="${id}" title="Añadir: ${esc(L.name)}"><img src="${layoutThumb(id)}" alt=""><span>${esc(L.name)}</span></button>`).join('')}
      </div>
      <div class="sec-title">Generar plano <small>al azar, según el género</small></div>
      <div class="gen-row">${GENERATORS.map(([k, ico, n]) => `<button class="btn ghost tiny" data-gen="${k}" title="Crea un mapa base de ${n.toLowerCase()} para retocar">${ico} ${n}</button>`).join('')}</div>
      <small class="muted">Ríos, caminos, muros y suelos están en <button class="linklike" data-drawer="anadir">➕ Añadir</button>; salas y paredes, con 🔨.</small>
      ${b.tokens.length ? `<button class="btn ghost danger tiny" id="b-clear-items">Vaciar el tablero</button>` : ''}
    </div>
    <div class="card stack">
      <div class="sec-title">Tamaño del tablero (N×M)</div>
      <div class="row">
        <label>Columnas <input type="number" id="b-cols" min="4" max="80" value="${b.cols}"></label>
        <label>Filas <input type="number" id="b-rows" min="4" max="80" value="${b.rows}"></label>
      </div>
      <label class="inline"><input type="checkbox" id="b-grid" ${b.showGrid ? 'checked' : ''}> Mostrar rejilla</label>
      <label class="inline"><input type="checkbox" id="b-coords" ${b.coords ? 'checked' : ''}> Mostrar coordenadas (A1, B2…)</label>
      <div class="sec-title">Escala</div>
      <label class="inline">1 casilla = <input type="number" id="b-scale" min="0.1" step="0.5" value="${b.scale || DEFAULT_SCALE}" style="width:5.5em"> metros</label>
      <small class="muted">El tablero mide ${fmtM(b.cols * (b.scale || DEFAULT_SCALE))} × ${fmtM(b.rows * (b.scale || DEFAULT_SCALE))}. La regla 📏 y las medidas de suelos y muros usan esta escala.</small>
    </div>
    <div class="card stack">
      <div class="sec-title">Jugadores</div>
      <button class="btn tiny" data-player-view>📺 Abrir la vista de jugadores</button>
      <label class="inline"><input type="checkbox" id="pv-move" ${state.ui.playersMove !== false ? 'checked' : ''}> Pueden mover sus personajes en esa vista</label>
      <small class="muted">Otra ventana solo con el mapa, para la tele o un proyector. No muestra lo oculto (🙈) ni lo que tapa la niebla (🌫) y se actualiza sola.</small>
      <div class="sec-title">Guardar y compartir</div>
      <div class="row wrap">
        <button class="btn ghost tiny" id="b-export" title="Guarda este escenario (con sus imágenes) en un archivo">💾 Exportar mapa</button>
        <label class="btn ghost tiny" title="Añade un mapa exportado como escenario nuevo">📂 Importar mapa<input type="file" id="b-import" accept="application/json,.json" hidden></label>
        <button class="btn ghost tiny" id="b-png" title="Descarga una imagen para imprimir o compartir">🖼 Imagen PNG</button>
      </div>
    </div>
    <div class="card stack map-help">
      <div class="sec-title">Manejo del mapa</div>
      <ul>
        <li><b>Botón derecho</b> (o <b>mantener pulsado</b>): girar, escalar, transparencia, capa, altura, duplicar, bloquear…</li>
        <li><b>Rueda</b> o <b>pellizco</b>: zoom hacia el puntero. Con zoom, arrastrar desplaza el mapa (también con dos dedos, el botón central o Espacio + arrastrar); para mover una pieza, tócala primero y luego arrástrala.</li>
        <li>Los suelos, ríos y muros también se tocan primero para moverlos, así no se arrastran sin querer.</li>
        <li><b>🔨 Construir</b>: salas (con suelo y paredes), paredes rectas, pincel y relleno de suelo, y goma. Tocar una pared abre o cierra una puerta.</li>
        <li><b>⬚</b> (o Mayús + arrastrar): varias piezas a la vez; se mueven, giran, duplican o guardan como <b>conjunto</b> en la biblioteca.</li>
        <li><b>🌫 Niebla</b>: revela o tapa zonas para la vista de jugadores. <b>🙈</b> (menú o tecla H) oculta una pieza a los jugadores.</li>
        <li><b>Recientes</b>: los últimos elementos usados están sobre el mapa (teclas 1–9). Marca ★ tus favoritos en ➕ Añadir.</li>
        <li><b>📏</b> mide en metros; al mover una ficha se ve la distancia recorrida.</li>
        <li><b>🧲</b> ajusta a la rejilla; sin él, posición libre.</li>
        <li>Teclas: Supr quita · Ctrl+D duplica · Ctrl+C/V copia y pega · Ctrl+A todo · Ctrl+Z deshace · Q/E giran · [ ] cambian el orden · flechas mueven · + − 0 zoom · M regla · B construir · N niebla · H ocultar.</li>
      </ul>
    </div>
    ${state.boards.length > 1 ? `<button class="btn ghost danger tiny" id="b-del">Borrar este escenario</button>` : ''}`;
}

function drawerRelojes() {
  return `
    <div class="card stack">
      ${state.clocks.length ? state.clocks.map(clockMiniHTML).join('') : '<small>Sin Relojes activos.</small>'}
      <div class="row"><input id="dr-clock-name" class="grow" placeholder="Nuevo reloj…"><select id="dr-clock-seg"><option>4</option><option>6</option></select></div>
      <div class="row between"><button class="btn tiny" id="dr-clock-add">+ Crear</button><button class="btn ghost tiny" data-goto="relojes">Gestionar</button></div>
    </div>`;
}

/* ---------- Mapa: arrastre, zoom, regla, colocación y menú contextual ---------- */
const ZOOM_MAX = 8;          // hasta 8 veces el mapa completo
let drag = null;             // arrastre en curso: mover, estirar, desplazar, medir o colocar
let pinch = null;            // pellizco con dos dedos
const pointers = new Map();
let longPress = null;

const snapOn = () => state.ui.snap !== false;
/* Con la rejilla, casillas enteras; sin ella, cuartos de casilla. */
const snapV = v => (snapOn() ? Math.round(v) : Math.round(v * 4) / 4);
const libSide = () => (SIDES[state.ui.side] ? state.ui.side : 'b');

/* Punto del tablero (en casillas, con decimales) bajo el puntero. */
function boardPoint(e) {
  const r = $('#board').getBoundingClientRect(), cell = cellSize();
  return { x: (e.clientX - r.left) / cell, y: (e.clientY - r.top) / cell };
}
const inBoard = (b, p) => p && p.x >= 0 && p.y >= 0 && p.x < b.cols && p.y < b.rows;

/* La ficha más alta (no suelo) cuya huella contiene el punto. */
function tokenAt(b, p) {
  return stackOrder(b).reverse().find(t => !isFloor(t) && p.x >= t.x && p.x < t.x + tW(t) && p.y >= t.y && p.y < t.y + tH(t));
}

/* Extremo de la regla: el centro de una ficha (con su altura) o el centro de la casilla. */
function measurePoint(b, p) {
  const t = tokenAt(b, p);
  if (t) return { x: t.x + tW(t) / 2, y: t.y + tH(t) / 2, z: t.elev || 0 };
  return snapOn() ? { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5, z: 0 } : { ...p, z: 0 };
}

function clampToBoard(b, t) {
  t.x = clamp(t.x, 0, Math.max(0, b.cols - tW(t)));
  t.y = clamp(t.y, 0, Math.max(0, b.rows - tH(t)));
}

/* Pone un elemento de la biblioteca en (x, y), encima de lo que haya en su capa. */
function addElement(b, el, x, y, w, h) {
  const tok = elementToken(el, libSide());
  if (tok.tile) { tok.w = clamp(w || tok.w, 1, b.cols); tok.h = clamp(h || tok.h, 1, b.rows); }
  tok.x = x; tok.y = y;
  clampToBoard(b, tok);
  tok.z = topZ(b, layerOf(tok));
  b.tokens.push(tok);
  return tok;
}

function addElementCentered(b, el) {
  if (el.set) { placeSet(b, el.set, Math.floor((b.cols - el.set.w) / 2), Math.floor((b.rows - el.set.h) / 2)); return null; }
  const tok = elementToken(el, libSide());
  if (tok.tile) return addElement(b, el, Math.floor((b.cols - tok.w) / 2), Math.floor((b.rows - tok.h) / 2));
  const c = freeCellCenter(b, tok.size);
  return addElement(b, el, c.x, c.y);
}

/* Colocación con clic: un clic pone una pieza; en suelos y muros, arrastrar dibuja el rectángulo. */
function placeAt(b, a, e2) {
  const el = findEl(placing);
  if (!el || !inBoard(b, a)) return;
  if (el.set) { placeSet(b, el.set, snapV(a.x - el.set.w / 2), snapV(a.y - el.set.h / 2)); return; }
  let tok;
  if (el.tile && e2) {
    const x0 = Math.floor(Math.min(a.x, e2.x)), y0 = Math.floor(Math.min(a.y, e2.y));
    const x1 = Math.ceil(Math.max(a.x, e2.x)), y1 = Math.ceil(Math.max(a.y, e2.y));
    tok = addElement(b, el, x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
  } else if (el.tile) tok = addElement(b, el, Math.floor(a.x), Math.floor(a.y));
  else {
    const s = el.note ? 1 : el.size || 1;
    tok = addElement(b, el, snapV(a.x - s / 2), snapV(a.y - s / 2));
  }
  selectIds([tok.id]);
}

/* Vista previa semitransparente de lo que se va a colocar. */
function showGhost(p, a) {
  const g = $('#place-ghost'), el = findEl(placing), b = activeBoard(), cell = cellSize();
  if (!g || !el) return;
  if (!inBoard(b, p)) { g.style.display = 'none'; return; }
  let x, y, w, h;
  if (el.tile) {
    if (a) {
      x = Math.floor(Math.min(a.x, p.x)); y = Math.floor(Math.min(a.y, p.y));
      w = Math.max(1, Math.ceil(Math.max(a.x, p.x)) - x); h = Math.max(1, Math.ceil(Math.max(a.y, p.y)) - y);
    } else { x = Math.floor(p.x); y = Math.floor(p.y); w = Math.min(el.w, b.cols - x); h = Math.min(el.h, b.rows - y); }
    const sc = b.scale || DEFAULT_SCALE;
    g.className = `place-ghost token tile tile-${el.tile} ${h > w ? 'v' : 'h'}`;
    g.innerHTML = `<span class="tk-name">${fmtM(w * sc)} × ${fmtM(h * sc)}</span>`;
  } else if (el.set) {
    w = el.set.w; h = el.set.h; x = snapV(p.x - w / 2); y = snapV(p.y - h / 2);
    g.className = 'place-ghost';
    g.innerHTML = `<img src="${setThumb(el.set)}" alt="" style="object-fit:fill;transform:scale(${Math.max(w, h) / w},${Math.max(w, h) / h})">`;
  } else {
    const s = el.note ? 1 : el.size || 1;
    x = snapV(p.x - s / 2); y = snapV(p.y - s / 2); w = h = s;
    g.className = 'place-ghost';
    g.innerHTML = el.note ? '<span class="ghost-note">Texto</span>' : `<img src="${elementIcon(el, libSide())}" alt="">`;
  }
  Object.assign(g.style, { display: '', left: x * cell + 'px', top: y * cell + 'px', width: w * cell + 'px', height: h * cell + 'px' });
  g.style.setProperty('--cell', cell + 'px');
}

function onBoardPointerDown(e) {
  const wrap = e.target.closest('#board-wrap');
  if (!wrap || e.button === 2 || e.target.closest('.ai-roll, .ai-ghost-tag')) return;
  if (aiMention(e)) return;   // el botón derecho abre el menú (contextmenu)
  closeCtx();
  // Un primer dedo nuevo significa que no queda ninguno de antes (por si se perdió alguna suelta)
  if (e.isPrimary) { pointers.clear(); pinch = null; }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    // Dos dedos: pellizco para el zoom; se anula lo que hiciera el primero
    clearTimeout(longPress);
    const wasMoving = drag && (drag.el || drag.mode === 'build');
    drag = null;
    if (measure?.temp) measure = null;
    if (wasMoving) renderMesa();
    const [p1, p2] = [...pointers.values()];
    const mid = boardPoint({ clientX: (p1.x + p2.x) / 2, clientY: (p1.y + p2.y) / 2 });
    pinch = { d0: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, mul0: state.ui.zoomMul || 1, px: mid.x, py: mid.y };
    return;
  }
  if (pointers.size > 2) return;
  e.preventDefault();
  const b = activeBoard(), p = boardPoint(e);
  lastPt = p;
  try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* puntero ya liberado */ }
  const base = { sx: e.clientX, sy: e.clientY, moved: false };
  const pan = extra => ({ ...base, mode: 'pan', vx: view.x, vy: view.y, ...extra });
  if (e.button === 1 || spaceDown) { drag = pan(); return; }
  if (placing) { drag = { ...base, mode: 'place', a: p }; return; }
  if (tool === 'measure') {
    // «Medir desde aquí» deja el origen fijo: el siguiente toque marca el destino
    if (measure?.follow) { measure.b = measurePoint(b, p); measure.follow = false; drawMeasure(); return; }
    measure = { a: measurePoint(b, p), b: measurePoint(b, p) };
    drawMeasure();
    drag = { ...base, mode: 'measure' };
    return;
  }
  if (tool === 'fog') {
    if (!inBoard(b, p) || !b.fog?.on) return;
    drag = { ...base, mode: 'fog', a: p };
    if (fogMode() !== 'rect') fogStroke(b, p);
    return;
  }
  if (tool === 'build') {
    if (!inBoard(b, p)) return;
    drag = { ...base, mode: 'build', a: p, done: new Set() };
    if (['paint', 'erase'].includes(buildTool())) buildStroke(b, p);
    return;
  }
  const tokEl = e.target.closest('.token');
  const t = tokEl && b.tokens.find(x => x.id === tokEl.dataset.token);
  // Selección de varias: marco al arrastrar, o tocar para añadir/quitar (herramienta ⬚ o Mayús)
  if (!PLAYER && (tool === 'area' || (e.shiftKey && e.pointerType === 'mouse'))) { drag = { ...base, mode: 'marquee', a: p, add: e.shiftKey || tool === 'area', tokId: t ? t.id : null }; return; }
  // Mantener pulsado (táctil) abre el mismo menú que el botón derecho
  if (e.pointerType !== 'mouse' && !PLAYER) longPress = setTimeout(() => {
    if (!drag || drag.moved) return;
    const d = drag;
    drag = null;
    openCtx(d.sx, d.sy, t ? t.id : null, p);
  }, 550);
  // Se arrastra directamente lo que no es suelo; los suelos y, con zoom, cualquier pieza
  // hay que seleccionarlos antes (un toque); si no, arrastrar desplaza el mapa
  const zoomed = (state.ui.zoomMul || 1) > 1;
  if (PLAYER && t && !pvCanMove(t)) { drag = pan(); return; }
  if (!t || t.lock || (!isSel(t.id) && !PLAYER && (isFloor(t) || zoomed))) { drag = pan({ tokId: t ? t.id : null }); return; }
  if (multi.has(t.id)) {
    drag = { ...base, mode: 'move-multi', id: t.id, els: selTokens(b).filter(x => !x.lock).map(x => {
      const el = $(`#board [data-token="${x.id}"]`);
      return { id: x.id, el, ox: el ? el.offsetLeft : 0, oy: el ? el.offsetTop : 0 };
    }) };
    return;
  }
  drag = { ...base, mode: e.target.closest('.tk-resize') ? 'resize' : 'move', el: tokEl, id: t.id,
    ox: tokEl.offsetLeft, oy: tokEl.offsetTop, ow: tokEl.offsetWidth, oh: tokEl.offsetHeight, x0: t.x, y0: t.y };
}

function onBoardPointerMove(e) {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch) {
    if (pointers.size < 2) return;
    const [p1, p2] = [...pointers.values()];
    queueZoom(pinch.mul0 * Math.hypot(p1.x - p2.x, p1.y - p2.y) / pinch.d0, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2, { px: pinch.px, py: pinch.py });
    return;
  }
  if (!$('#board')) return;
  const b = activeBoard();
  if (!drag) {
    if (!e.target.closest?.('#board-wrap')) return;
    lastPt = boardPoint(e);
    if (placing && e.pointerType === 'mouse') showGhost(lastPt);
    if (tool === 'build' && e.pointerType === 'mouse') showBuildGhost(lastPt);
    if (tool === 'measure' && measure?.follow) { measure.b = measurePoint(b, lastPt); drawMeasure(); }
    return;
  }
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  clearTimeout(longPress);
  const cell = cellSize();
  if (drag.mode === 'pan') {
    if ((state.ui.zoomMul || 1) <= 1) return;
    view = { x: drag.vx + dx, y: drag.vy + dy };
    applyView();
    return;
  }
  if (drag.mode === 'measure') { measure.b = measurePoint(b, boardPoint(e)); drawMeasure(); return; }
  if (drag.mode === 'place') { showGhost(boardPoint(e), drag.a); return; }
  if (drag.mode === 'marquee') { showMarquee(drag.a, boardPoint(e)); return; }
  if (drag.mode === 'fog') { if (fogMode() === 'rect') showMarquee(drag.a, boardPoint(e)); else fogStroke(b, boardPoint(e)); return; }
  if (drag.mode === 'move-multi') {
    drag.els.forEach(o => { if (o.el) { o.el.classList.add('dragging'); o.el.style.left = o.ox + dx + 'px'; o.el.style.top = o.oy + dy + 'px'; } });
    return;
  }
  if (drag.mode === 'build') {
    if (['paint', 'erase'].includes(buildTool())) buildStroke(b, boardPoint(e));
    else showBuildGhost(boardPoint(e), drag.a);
    return;
  }
  const t = b.tokens.find(x => x.id === drag.id);
  if (!t) return;
  drag.el.classList.add('dragging');
  if (drag.mode === 'resize') {
    if (t.tile) {
      // Estirar un suelo o camino: casillas enteras (o cuartos sin rejilla)
      const q = v => Math.max(snapOn() ? 1 : 0.25, snapV(v));
      drag.el.style.width = q((drag.ow + dx) / cell) * cell + 'px';
      drag.el.style.height = q((drag.oh + dy) / cell) * cell + 'px';
    } else {
      // Escalar una pieza desde su centro
      const sc = t.scale || 1;
      drag.k = clamp((drag.ow + (dx + dy) / 2) / drag.ow, 0.2 / sc, 6 / sc);
      const nw = drag.ow * drag.k;
      Object.assign(drag.el.style, { width: nw + 'px', height: nw + 'px', left: drag.ox + (drag.ow - nw) / 2 + 'px', top: drag.oy + (drag.oh - nw) / 2 + 'px' });
    }
    return;
  }
  drag.el.style.left = drag.ox + dx + 'px';
  drag.el.style.top = drag.oy + dy + 'px';
  if (t.tile) return;
  // Regla de movimiento: cuánto se desplaza la ficha, en metros
  const nx = clamp(snapV(drag.x0 + dx / cell), 0, b.cols - tW(t)), ny = clamp(snapV(drag.y0 + dy / cell), 0, b.rows - tH(t));
  measure = { a: { x: drag.x0 + tW(t) / 2, y: drag.y0 + tH(t) / 2 }, b: { x: nx + tW(t) / 2, y: ny + tH(t) / 2 }, label: 'movimiento', temp: true };
  drawMeasure();
}

function onBoardPointerUp(e) {
  pointers.delete(e.pointerId);
  clearTimeout(longPress);
  if (pinch) { if (pointers.size < 2) { pinch = null; save(); } return; }
  if (!drag) return;
  if (syncPending) setTimeout(() => syncPending && !drag && applyExternal(syncPending), 300);
  const d = drag;
  drag = null;
  const b = activeBoard(), cell = cellSize();
  if (d.mode === 'pan') {
    if (d.moved) return;
    // Toque sin arrastrar: selecciona la pieza (o deselecciona en el fondo)
    const t = d.tokId && b.tokens.find(x => x.id === d.tokId);
    if (t) return selectTokenTap(t);
    if (!selectedToken && !multi.size) return;
    clearSel();
    return renderMesa();
  }
  if (d.mode === 'marquee') { endMarquee(b, d, boardPoint(e)); return renderMesa(); }
  if (d.mode === 'fog') { fogEnd(b, d, boardPoint(e)); return commit(); }
  if (d.mode === 'move-multi') {
    if (!d.moved) { selectIds([d.id]); return renderMesa(); }
    moveGroup(b, b.tokens.filter(t => d.els.some(o => o.id === t.id)), snapV((e.clientX - d.sx) / cell), snapV((e.clientY - d.sy) / cell));
    save();
    return renderMesa();
  }
  if (d.mode === 'measure') return;
  if (d.mode === 'place') { placeAt(b, d.a, d.moved ? boardPoint(e) : null); return commit(); }
  if (d.mode === 'build') { buildEnd(b, d, boardPoint(e)); return commit(); }
  const t = b.tokens.find(x => x.id === d.id);
  if (measure?.temp) measure = null;
  if (!t) return renderMesa();
  if (d.moved && d.mode === 'resize') {
    if (t.tile) {
      const q = v => Math.max(snapOn() ? 1 : 0.25, snapV(v));
      t.w = Math.min(q(d.el.offsetWidth / cell), b.cols - t.x);
      t.h = Math.min(q(d.el.offsetHeight / cell), b.rows - t.y);
    } else t.scale = clamp(Math.round((t.scale || 1) * (d.k || 1) * 100) / 100, 0.2, 6);
    save();
  } else if (d.moved) {
    t.x = snapV(d.x0 + (e.clientX - d.sx) / cell);
    t.y = snapV(d.y0 + (e.clientY - d.sy) / cell);
    clampToBoard(b, t);
    save();
  } else return selectTokenTap(t);
  renderMesa();
}

function selectTokenTap(t) {
  selectedToken = selectedToken === t.id ? null : t.id;
  multi.clear();
  if (PLAYER) return renderMesa();
  if (selectedToken) {
    if (!['anadir', 'escenario'].includes(state.ui.drawer)) state.ui.drawer = 'fichas';
    if (t.charId) { state.roller.charId = t.charId; state.roller.aspect = ''; state.roller.estados = []; renderRoller(); }
  }
  renderMesa();
}

/* Zoom relativo al mapa completo (1 = todo el mapa a la vista). */
function fitZoom() {
  const wrap = $('#board-wrap'), b = activeBoard();
  if (!wrap) return;
  // Se mide la caja (no el área sin barras de desplazamiento) para no oscilar al aparecer las barras
  const r = wrap.getBoundingClientRect();
  const fit = Math.min((r.width - 6) / (b.cols * CELL), (r.height - 6) / (b.rows * CELL));
  state.zoom = clamp(Math.floor(fit * (state.ui.zoomMul || 1) * 100) / 100, 0.1, 8);
}

function setZoom(mul, cx, cy, fixed) {
  const wrap = $('#board-wrap'), board = $('#board');
  if (!wrap) return;
  mul = clamp(mul, 1, ZOOM_MAX);
  const wr = wrap.getBoundingClientRect(), br = board.getBoundingClientRect(), cell = cellSize();
  if (cx == null) { cx = wr.left + wr.width / 2; cy = wr.top + wr.height / 2; }
  const anchor = { px: fixed ? fixed.px : (cx - br.left) / cell, py: fixed ? fixed.py : (cy - br.top) / cell, ox: cx - wr.left - wrap.clientLeft, oy: cy - wr.top - wrap.clientTop };
  if (Math.abs(mul - (state.ui.zoomMul || 1)) < 0.01) {
    // Mismo zoom: con dos dedos solo se desplaza el mapa
    if (fixed) { view = { x: anchor.ox - anchor.px * cell, y: anchor.oy - anchor.py * cell }; applyView(); }
    return;
  }
  const wasFit = (state.ui.zoomMul || 1) <= 1;
  state.ui.zoomMul = mul;
  save();
  renderMesa({ anchor: mul > 1 ? anchor : null });
  if (wasFit && mul > 1 && !panHintShown) {
    panHintShown = true;
    toast('Con zoom, arrastra para moverte por el mapa. Para mover una pieza, tócala primero y luego arrástrala.');
  }
}

/* La rueda y el pellizco piden muchos zooms seguidos: se aplica uno por fotograma. */
let zoomQueued = null, zoomRaf = 0;
function queueZoom(mul, cx, cy, fixed) {
  zoomQueued = [mul, cx, cy, fixed];
  if (!zoomRaf) zoomRaf = requestAnimationFrame(() => { zoomRaf = 0; setZoom(...zoomQueued); zoomQueued = null; });
}

/* Cambia de herramienta (pulsar la activa vuelve a seleccionar y mover). */
function setTool(t) {
  tool = tool === t ? 'select' : t;
  measure = null;
  placing = null;
  if (tool === 'measure') toast('Regla: arrastra sobre el mapa para medir. Sobre una ficha mide desde su centro y cuenta su altura.');
  if (tool === 'build') { clearSel(); toast(BUILD_HINTS[buildTool()]); }
  if (tool === 'fog') {
    const b = activeBoard();
    clearSel();
    if (!b.fog?.on) { b.fog = { on: true, open: b.fog?.open || {} }; save(); toast('Niebla activada: lo tapado no se ve en la vista de jugadores. Arrastra para revelar.'); }
    else toast('Niebla: arrastra para revelar o tapar. Tú lo sigues viendo en semitransparente.');
  }
  if (tool === 'area') toast('Selección: arrastra un marco para elegir varias piezas, o tócalas una a una. Luego arrastra una para mover todas.');
  renderMesa();
}
const toggleMeasure = () => setTool('measure');

function duplicateToken(b, t) {
  const copy = { ...t, id: uid(), x: t.x + 1, y: t.y + 1, z: topZ(b, layerOf(t)) };
  delete copy.lock;
  clampToBoard(b, copy);
  b.tokens.push(copy);
  return copy;
}

const pasteAt = (b, p) => placeSet(b, clip, snapV(p.x - clip.w / 2), snapV(p.y - clip.h / 2));

/* Cambia el orden dentro de la capa: al fondo, bajar, subir o al frente. */
function restack(b, t, op) {
  const L = layerOf(t);
  const same = stackOrder(b).filter(x => layerOf(x) === L);
  const i = same.indexOf(t);
  same.splice(i, 1);
  const j = op === 'front' ? same.length : op === 'back' ? 0 : clamp(i + (op === 'up' ? 1 : -1), 0, same.length);
  same.splice(j, 0, t);
  same.forEach((x, k) => (x.z = k + 1));
}

function openDrawer(k) {
  if (isCompact()) return setSheet(true, k);
  state.ui.drawer = k;
  commit();
}

/* ---------- Selección múltiple y conjuntos ---------- */
const isSel = id => id === selectedToken || multi.has(id);
const selTokens = b => stackOrder(b).filter(t => isSel(t.id));
function selectIds(ids) {
  multi = new Set(ids.length > 1 ? ids : []);
  selectedToken = ids.length === 1 ? ids[0] : null;
}
const clearSel = () => { selectedToken = null; multi.clear(); };

/* Marco de selección: rectángulo libre (no se ajusta a la rejilla). */
function showMarquee(a, p) {
  const g = $('#place-ghost'), cell = cellSize();
  if (!g) return;
  g.className = 'place-ghost marquee';
  g.innerHTML = '';
  Object.assign(g.style, { display: '', boxShadow: '', left: Math.min(a.x, p.x) * cell + 'px', top: Math.min(a.y, p.y) * cell + 'px', width: Math.abs(p.x - a.x) * cell + 'px', height: Math.abs(p.y - a.y) * cell + 'px' });
}
function endMarquee(b, d, p) {
  const cur = multi.size ? [...multi] : selectedToken ? [selectedToken] : [];
  if (!d.moved) {
    if (!d.tokId) return clearSel();
    return selectIds(cur.includes(d.tokId) ? cur.filter(id => id !== d.tokId) : [...cur, d.tokId]);
  }
  const [x0, x1] = [Math.min(d.a.x, p.x), Math.max(d.a.x, p.x)], [y0, y1] = [Math.min(d.a.y, p.y), Math.max(d.a.y, p.y)];
  const hits = b.tokens.filter(t => !t.lock && t.x + tW(t) / 2 >= x0 && t.x + tW(t) / 2 <= x1 && t.y + tH(t) / 2 >= y0 && t.y + tH(t) / 2 <= y1).map(t => t.id);
  selectIds(d.add ? [...new Set([...cur, ...hits])] : hits);
  if (!hits.length) toast('El marco no contiene ninguna pieza (cuenta el centro de cada una).');
}

/* Mueve un grupo sin que se salga del tablero. */
function moveGroup(b, toks, dx, dy) {
  toks = toks.filter(t => !t.lock);
  if (!toks.length) return;
  dx = clamp(dx, -Math.min(...toks.map(t => t.x)), b.cols - Math.max(...toks.map(t => t.x + tW(t))));
  dy = clamp(dy, -Math.min(...toks.map(t => t.y)), b.rows - Math.max(...toks.map(t => t.y + tH(t))));
  toks.forEach(t => { t.x += dx; t.y += dy; });
}

/* Gira el grupo 90° alrededor de su centro. */
function rotateGroup(b, toks, deg) {
  toks = toks.filter(t => !t.lock);
  if (!toks.length) return;
  const cx = (Math.min(...toks.map(t => t.x)) + Math.max(...toks.map(t => t.x + tW(t)))) / 2;
  const cy = (Math.min(...toks.map(t => t.y)) + Math.max(...toks.map(t => t.y + tH(t)))) / 2;
  toks.forEach(t => {
    const mx = t.x + tW(t) / 2 - cx, my = t.y + tH(t) / 2 - cy;
    const [nx, ny] = deg > 0 ? [cx - my, cy + mx] : [cx + my, cy - mx];
    if (t.tile) [t.w, t.h] = [tH(t), tW(t)];
    else t.rot = ((t.rot || 0) + deg + 360) % 360;
    t.x = snapV(nx - tW(t) / 2);
    t.y = snapV(ny - tH(t) / 2);
    clampToBoard(b, t);
  });
}

/* Convierte fichas en un conjunto con posiciones relativas (los personajes no se copian). */
function makeSet(tokens, name = '') {
  const list = tokens.filter(t => !t.charId);
  if (!list.length) return null;
  const x0 = Math.min(...list.map(t => t.x)), y0 = Math.min(...list.map(t => t.y));
  const items = list.map(t => {
    const c = { ...t, x: t.x - x0, y: t.y - y0 };
    delete c.id; delete c.lock; delete c.grp;
    return c;
  });
  return {
    name: name || (list.length === 1 ? list[0].label : `${list.length} elementos`), items,
    w: Math.max(1, Math.ceil(Math.max(...items.map(t => t.x + tW(t))))), h: Math.max(1, Math.ceil(Math.max(...items.map(t => t.y + tH(t))))),
  };
}

/* Conjuntos de la biblioteca (predefinidos) y los guardados por el DJ. */
const _builtinSets = new Map();
function builtinSet(s) {
  if (!_builtinSets.has(s.id)) {
    const toks = s.items.map(([eid, x, y, w, h, rot]) => {
      const e = ELEMENTS.find(el => el.id === eid);
      if (!e) return null;
      const t = elementToken(e, 'n');
      if (e.tile) { t.w = w || e.w; t.h = h || e.h; }
      if (rot) t.rot = rot;
      return { ...t, x, y };
    }).filter(Boolean);
    _builtinSets.set(s.id, { ...makeSet(toks, s.name), id: s.id, g: s.g, builtin: true });
  }
  return _builtinSets.get(s.id);
}
const allSets = () => [...SETS.map(builtinSet), ...(state.sets || [])];

/* Pone un conjunto con su esquina en (x, y); sus piezas quedan agrupadas y seleccionadas. */
function placeSet(b, set, x, y) {
  x = clamp(x, 0, Math.max(0, b.cols - set.w));
  y = clamp(y, 0, Math.max(0, b.rows - set.h));
  const grp = set.items.length > 1 ? uid() : null;
  const ids = set.items.map(it => {
    const t = { ...it, id: uid(), x: it.x + x, y: it.y + y, z: topZ(b, layerOf(it)) };
    if (grp) t.grp = grp;
    clampToBoard(b, t);
    b.tokens.push(t);
    return t.id;
  });
  selectIds(ids);
  return ids;
}

/* Miniatura de un conjunto: suelos como color y piezas con su dibujo. */
const _setThumbs = new Map();
function setThumb(s) {
  const key = s.builtin ? s.id : JSON.stringify(s.items);
  if (_setThumbs.has(key)) return _setThumbs.get(key);
  const n = Math.max(s.w, s.h, 1), ox = (n - s.w) / 2, oy = (n - s.h) / 2;
  let g = '';
  s.items.forEach(t => {
    const x = t.x + ox, y = t.y + oy, sz = t.size || 1;
    const rot = t.rot && !t.tile ? ` transform="rotate(${t.rot} ${x + sz / 2} ${y + sz / 2})"` : '';
    if (t.tile) g += `<rect x="${x}" y="${y}" width="${tW(t)}" height="${tH(t)}" fill="${(TILE_STYLES[t.tile] || {}).color || '#888'}"/>`;
    else if (t.emoji || t.note) g += `<text x="${x + sz / 2}" y="${y + sz * 0.8}" font-size="${sz * 0.8}" text-anchor="middle">${esc(t.emoji || 'Aa')}</text>`;
    else if (tokenFace(t)) g += `<image href="${tokenFace(t)}" x="${x}" y="${y}" width="${sz}" height="${sz}"${rot}/>`;
  });
  const url = svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}">${g}</svg>`);
  _setThumbs.set(key, url);
  return url;
}

/* Acciones sobre lo seleccionado (una o varias piezas). */
function multiAction(b, a) {
  const toks = selTokens(b);
  if (a === 'clear') return clearSel();
  if (!toks.length) return;
  const x0 = Math.min(...toks.map(t => t.x)), y0 = Math.min(...toks.map(t => t.y));
  if (a === 'del') { b.tokens = b.tokens.filter(t => !isSel(t.id) || t.lock); clearSel(); }
  else if (a === 'dup') { const set = makeSet(toks); if (set) placeSet(b, set, x0 + 1, y0 + 1); }
  else if (a === 'rot' || a === 'rot-') rotateGroup(b, toks, a === 'rot' ? 90 : -90);
  else if (a === 'lock') { const lock = toks.some(t => !t.lock); toks.forEach(t => (t.lock = lock || undefined)); }
  else if (a === 'hide') { const hide = toks.some(t => !t.hidden); toks.forEach(t => (t.hidden = hide || undefined)); }
  else if (a === 'copy') { clip = makeSet(toks); if (clip) toast('Copiado. Ctrl+V, o botón derecho en una casilla → Pegar.'); }
  else if (a === 'save') {
    const set = makeSet(toks);
    if (!set) return toast('Los personajes no se guardan en conjuntos.', true);
    promptBox('Nombre del conjunto (aparecerá en ➕ Añadir → Conjuntos):', set.items.length > 1 ? '' : set.name).then(name => {
      if (!name) return;
      state.sets = [...(state.sets || []), { ...set, name, id: uid() }];
      toast(`Conjunto «${name}» guardado en la biblioteca.`);
      commit();
    });
  }
}

/* ---------- Construir: salas, paredes, pincel de suelo, relleno y goma ---------- */
const WALL_STYLES = ['muro_piedra', 'muro_ladrillo', 'pared_metal', 'valla', 'muro_codigo'];
const FLOOR_STYLES = ELEMENTS.filter(e => e.cat === 'suelos').map(e => e.tile);
const BUILD_TOOLS = [['room', '🏠', 'Sala'], ['wall', '🧱', 'Pared'], ['paint', '🖌️', 'Pincel'], ['fill', '🪣', 'Relleno'], ['erase', '🧽', 'Goma']];
const BUILD_HINTS = {
  room: 'Sala: arrastra un rectángulo y se crean el suelo y las paredes. Toca una pared para abrir o cerrar una puerta.',
  wall: 'Pared: arrastra para trazar un muro recto. Toca una pared para abrir o cerrar una puerta.',
  paint: 'Pincel: arrastra para pintar el suelo casilla a casilla.',
  fill: 'Relleno: toca una zona y se pinta entera; las paredes la cierran.',
  erase: 'Goma: arrastra para borrar lo de encima en cada casilla (suelo pintado, paredes, objetos). No borra personajes ni lo bloqueado.',
};
const GENRE_MATS = { fantasia: ['losas', 'muro_piedra'], magia: ['losas', 'muro_piedra'], futurista: ['metal', 'pared_metal'], contemporaneo: ['baldosa', 'muro_ladrillo'], ciber: ['datos', 'muro_codigo'] };
const buildTool = () => (BUILD_TOOLS.some(([k]) => k === state.ui.build) ? state.ui.build : 'room');
const tileEl = style => ELEMENTS.find(e => e.tile === style);
const isWall = t => !!t.tile && WALL_STYLES.includes(t.tile);
const covers = (t, x, y) => x + 0.5 >= t.x && x + 0.5 < t.x + tW(t) && y + 0.5 >= t.y && y + 0.5 < t.y + tH(t);
const DOORS = ['puerta', 'puerta_doble', 'compuerta', 'escotilla', 'porton'];

/* Materiales de suelo y pared: los elegidos, o los típicos del género. */
function buildMats() {
  const def = GENRE_MATS[libGenre()] || GENRE_MATS[{ noir: 'contemporaneo', scifi: 'futurista', fantasia: 'fantasia' }[state.tono]];
  return {
    floor: FLOOR_STYLES.includes(state.ui.floorMat) ? state.ui.floorMat : def[0],
    wall: WALL_STYLES.includes(state.ui.wallMat) ? state.ui.wallMat : def[1],
  };
}

function buildBarHTML() {
  const bt = buildTool(), { floor, wall } = buildMats();
  const sw = st => `<i class="sw" style="background:${TILE_STYLES[st].color}"></i>`;
  const noFloor = bt === 'room' && state.ui.roomFloor === false;
  return `<div class="build-bar" role="toolbar" aria-label="Construir">
    ${BUILD_TOOLS.map(([k, ico, name], i) => `<button class="tool-chip ${bt === k ? 'on' : ''}" data-build="${k}" title="${esc(BUILD_HINTS[k])} (${i + 1})" aria-pressed="${bt === k}"><span>${ico}</span><span class="lbl">${name}</span></button>`).join('')}
    ${bt === 'erase' ? '' : `<span class="mats">
      ${bt !== 'wall' ? `<label class="mat" title="Suelo">${noFloor ? '' : sw(floor)}<select id="mat-floor" aria-label="Suelo">
        ${bt === 'room' ? `<option value="" ${noFloor ? 'selected' : ''}>Sin suelo</option>` : ''}
        ${FLOOR_STYLES.map(st => `<option value="${st}" ${st === floor && !noFloor ? 'selected' : ''}>${esc(TILE_STYLES[st].name)}</option>`).join('')}</select></label>` : ''}
      ${['room', 'wall'].includes(bt) ? `<label class="mat" title="Pared">${sw(wall)}<select id="mat-wall" aria-label="Pared">
        ${WALL_STYLES.map(st => `<option value="${st}" ${st === wall ? 'selected' : ''}>${esc(TILE_STYLES[st].name)}</option>`).join('')}</select></label>` : ''}
    </span>`}
    <button class="btn tiny" data-build-done title="Volver a seleccionar y mover (Esc)">Hecho</button>
  </div>`;
}

/* Suelo pintado: una tira por cada tramo seguido del mismo material en una fila.
   El dibujo se ancla al tablero para que las casillas vecinas casen. */
function paintHTML(b, cell) {
  const P = b.paint || {};
  if (!Object.keys(P).length) return '';
  let s = '';
  for (let y = 0; y < b.rows; y++) {
    for (let x = 0; x < b.cols;) {
      const st = P[x + ',' + y];
      if (!st) { x++; continue; }
      let n = 1;
      while (x + n < b.cols && P[x + n + ',' + y] === st) n++;
      s += `<div class="paint tile-${st}" style="left:${x * cell}px;top:${y * cell}px;width:${n * cell}px;height:${cell}px;background-position:${-x * cell}px ${-y * cell}px"></div>`;
      x += n;
    }
  }
  return s;
}

function addTile(b, style, x, y, w, h, extra = {}) {
  return Object.assign(addElement(b, tileEl(style), x, y, w, h), extra);
}

/* Quita una casilla de un suelo o una pared; lo que queda se parte en tramos. */
function cutTile(b, t, cx, cy) {
  const x = Math.round(t.x), y = Math.round(t.y), w = Math.round(tW(t)), h = Math.round(tH(t));
  b.tokens = b.tokens.filter(o => o !== t);
  [[x, y, w, cy - y], [x, cy + 1, w, y + h - cy - 1], [x, cy, cx - x, 1], [cx + 1, cy, x + w - cx - 1, 1]]
    .filter(([, , pw, ph]) => pw > 0 && ph > 0)
    .forEach(([px, py, pw, ph]) => b.tokens.push({ ...t, id: uid(), x: px, y: py, w: pw, h: ph }));
}

/* Sala: suelo en todo el rectángulo y paredes en el borde, agrupados. */
function buildRoom(b, x, y, w, h, { floor, wall } = buildMats(), withFloor = state.ui.roomFloor !== false) {
  const grp = uid();
  if (withFloor) addTile(b, floor, x, y, w, h, { grp });
  addTile(b, wall, x, y, w, 1, { grp });
  addTile(b, wall, x, y + h - 1, w, 1, { grp });
  addTile(b, wall, x, y + 1, 1, h - 2, { grp });
  addTile(b, wall, x + w - 1, y + 1, 1, h - 2, { grp });
}

/* Toca una pared: se abre una puerta; toca la puerta: vuelve a ser pared. */
function toggleDoor(b, cx, cy) {
  const top = stackOrder(b).reverse();
  const door = top.find(t => t.piece && DOORS.includes(t.piece) && covers(t, cx, cy));
  if (door) {
    if (door.lock) return false;
    b.tokens = b.tokens.filter(t => t !== door);
    if (door.wallStyle) addTile(b, door.wallStyle, cx, cy, 1, 1, door.grp ? { grp: door.grp } : {});
    return true;
  }
  const wall = top.find(t => isWall(t) && covers(t, cx, cy));
  if (!wall || wall.rot || wall.lock) return false;
  const vertical = tH(wall) > tW(wall);
  cutTile(b, wall, cx, cy);
  const el = ELEMENTS.find(e => e.id === (['pared_metal', 'muro_codigo'].includes(wall.tile) ? 'compuerta' : 'puerta'));
  const d = addElement(b, el, cx, cy);
  Object.assign(d, { rot: vertical ? 90 : 0, wallStyle: wall.tile }, wall.grp ? { grp: wall.grp } : {});
  return true;
}

/* Pared recta de A a B, siguiendo el eje en el que más se ha arrastrado. */
function wallSpan(a, p) {
  const ax = Math.floor(a.x), ay = Math.floor(a.y), px = Math.floor(p.x), py = Math.floor(p.y);
  return Math.abs(px - ax) >= Math.abs(py - ay)
    ? { x: Math.min(ax, px), y: ay, w: Math.abs(px - ax) + 1, h: 1 }
    : { x: ax, y: Math.min(ay, py), w: 1, h: Math.abs(py - ay) + 1 };
}
function rectSpan(b, a, p) {
  const x = clamp(Math.floor(Math.min(a.x, p.x)), 0, b.cols - 1), y = clamp(Math.floor(Math.min(a.y, p.y)), 0, b.rows - 1);
  return { x, y, w: clamp(Math.floor(Math.max(a.x, p.x)), 0, b.cols - 1) - x + 1, h: clamp(Math.floor(Math.max(a.y, p.y)), 0, b.rows - 1) - y + 1 };
}

/* Relleno: la zona del mismo suelo que la casilla tocada, sin atravesar paredes. */
function floodPaint(b, sx, sy, style) {
  const P = (b.paint ||= {}), from = P[sx + ',' + sy] || '';
  if (from === style) return 0;
  const walls = new Set();
  b.tokens.filter(isWall).forEach(t => {
    for (let x = Math.floor(t.x); x < Math.ceil(t.x + tW(t)); x++)
      for (let y = Math.floor(t.y); y < Math.ceil(t.y + tH(t)); y++) walls.add(x + ',' + y);
  });
  if (walls.has(sx + ',' + sy)) return 0;
  const seen = new Set([sx + ',' + sy]), stack = [[sx, sy]];
  let n = 0;
  while (stack.length) {
    const [x, y] = stack.pop();
    P[x + ',' + y] = style;
    n++;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= b.cols || ny >= b.rows || seen.has(k) || walls.has(k) || (P[k] || '') !== from) continue;
      seen.add(k);
      stack.push([nx, ny]);
    }
  }
  return n;
}

/* Goma: quita lo de más arriba de la casilla (o el suelo pintado si no hay nada). */
function eraseCell(b, cx, cy) {
  const t = stackOrder(b).reverse().find(o => !o.lock && !o.charId && covers(o, cx, cy));
  if (t) {
    if (t.tile && !t.rot) cutTile(b, t, cx, cy);
    else b.tokens = b.tokens.filter(o => o !== t);
    return true;
  }
  if (b.paint?.[cx + ',' + cy]) { delete b.paint[cx + ',' + cy]; return true; }
  return false;
}

/* Pincel y goma: cada casilla por la que pasa el trazo, sin saltarse ninguna. */
function buildStroke(b, p) {
  const to = { x: Math.floor(p.x), y: Math.floor(p.y) }, from = drag.last || to;
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  let changed = false;
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(from.x + (to.x - from.x) * (steps ? i / steps : 0)), y = Math.round(from.y + (to.y - from.y) * (steps ? i / steps : 0));
    const k = x + ',' + y;
    if (x < 0 || y < 0 || x >= b.cols || y >= b.rows || drag.done.has(k)) continue;
    drag.done.add(k);
    if (buildTool() === 'paint') { (b.paint ||= {})[k] = buildMats().floor; changed = true; }
    else changed = eraseCell(b, x, y) || changed;
  }
  drag.last = to;
  if (!changed) return;
  if (buildTool() === 'paint') $('#paint-layer').innerHTML = paintHTML(b, cellSize());
  else { const d = drag; renderMesa(); drag = d; }
}

function buildEnd(b, d, p) {
  const bt = buildTool(), cx = Math.floor(d.a.x), cy = Math.floor(d.a.y);
  if (bt === 'fill') { if (!floodPaint(b, cx, cy, buildMats().floor)) toast('Esa zona ya tiene ese suelo (o es una pared).'); return; }
  if (bt !== 'room' && bt !== 'wall') return;
  if (!d.moved) {
    if (toggleDoor(b, cx, cy)) return;
    if (bt === 'wall') addTile(b, buildMats().wall, cx, cy, 1, 1);
    else toast(BUILD_HINTS.room);
    return;
  }
  if (bt === 'wall') { const r = wallSpan(d.a, p); addTile(b, buildMats().wall, r.x, r.y, r.w, r.h); return; }
  const r = rectSpan(b, d.a, p);
  if (r.w < 3 || r.h < 3) return toast('Una sala necesita al menos 3×3 casillas.');
  buildRoom(b, r.x, r.y, r.w, r.h);
}

/* Vista previa de la herramienta: la sala o la pared que se va a crear, o la casilla bajo el pincel. */
function showBuildGhost(p, a) {
  const g = $('#place-ghost'), b = activeBoard(), cell = cellSize(), bt = buildTool(), { floor, wall } = buildMats();
  if (!g) return;
  if (!inBoard(b, p)) { g.style.display = 'none'; return; }
  const sc = b.scale || DEFAULT_SCALE;
  let r = { x: Math.floor(p.x), y: Math.floor(p.y), w: 1, h: 1 }, cls = 'place-ghost build-cell', label = '';
  if (a && bt === 'room') {
    r = rectSpan(b, a, p);
    cls = `place-ghost token tile tile-${state.ui.roomFloor === false ? 'none' : floor}`;
    label = `${fmtM(r.w * sc)} × ${fmtM(r.h * sc)}`;
  } else if (a && bt === 'wall') {
    r = wallSpan(a, p);
    cls = `place-ghost token tile tile-${wall} ${r.h > r.w ? 'v' : 'h'}`;
    label = fmtM(Math.max(r.w, r.h) * sc);
  } else if (bt === 'paint' || bt === 'fill') cls = `place-ghost token tile tile-${floor}`;
  else if (bt === 'erase') cls = 'place-ghost build-cell erase';
  g.className = cls;
  g.innerHTML = label ? `<span class="tk-name">${label}</span>` : '';
  Object.assign(g.style, { display: '', left: r.x * cell + 'px', top: r.y * cell + 'px', width: r.w * cell + 'px', height: r.h * cell + 'px',
    boxShadow: a && bt === 'room' ? `inset 0 0 0 ${cell}px ${TILE_STYLES[wall].color}` : '' });
  g.style.setProperty('--cell', cell + 'px');
}

/* ---------- Generador de planos: un mapa base listo para retocar ---------- */
const GENERATORS = [['mazmorra', '🏰', 'Mazmorra'], ['taberna', '🍺', 'Taberna'], ['cueva', '🪨', 'Cueva'], ['calle', '🏙️', 'Calle'], ['nave', '🚀', 'Nave'], ['bosque', '🌲', 'Bosque']];
const GEN_PROPS = {
  fantasia: ['barril', 'caja', 'cofre', 'estanteria', 'mesa', 'silla', 'candelabro', 'estatua', 'sacos', 'columna', 'sarcofago'],
  magia: ['altar', 'caldero', 'libro', 'pocion', 'cristal', 'runa', 'bola-cristal', 'candelabro', 'estanteria'],
  futurista: ['contenedor', 'caja', 'terminal', 'servidor', 'consola', 'taquillas', 'generador', 'camilla'],
  contemporaneo: ['caja', 'archivador', 'escritorio', 'silla-oficina', 'planta', 'estanteria', 'sofa', 'papelera', 'maquina'],
  ciber: ['servidor', 'terminal', 'consola', 'holograma', 'camara', 'programa'],
};
const rnd = (a, z) => a + Math.floor(Math.random() * (z - a + 1));
const genGenre = () => libGenre() || { noir: 'contemporaneo', scifi: 'futurista', fantasia: 'fantasia' }[state.tono] || 'fantasia';
const genMats = () => { const [floor, wall] = GENRE_MATS[genGenre()]; return { floor, wall }; };

/* Libre para poner algo: sin piezas, sin paredes y fuera de caminos y ríos (los suelos sí valen). */
const rectFree = (b, x, y, w, h) => x >= 0 && y >= 0 && x + w <= b.cols && y + h <= b.rows
  && !b.tokens.some(t => (!isFloor(t) || isWall(t) || (t.tile && !FLOOR_STYLES.includes(t.tile))) && x < t.x + tW(t) && t.x < x + w && y < t.y + tH(t) && t.y < y + h);

function scatter(b, ids, n, area = { x: 0, y: 0, w: b.cols, h: b.rows }, extra = {}) {
  for (let i = 0; i < n; i++) {
    const el = ELEMENTS.find(e => e.id === (Array.isArray(ids) ? pick(ids) : ids));
    if (!el) continue;
    const sz = el.size || 1;
    for (let k = 0; k < 60; k++) {
      const x = area.x + rnd(0, Math.max(0, area.w - sz)), y = area.y + rnd(0, Math.max(0, area.h - sz));
      if (!rectFree(b, x, y, sz, sz)) continue;
      Object.assign(addElement(b, el, x, y), { rot: pick([0, 90, 180, 270]) }, extra);
      break;
    }
  }
}
function genSet(b, id, area) {
  const set = builtinSet(SETS.find(x => x.id === id));
  for (let k = 0; k < 60; k++) {
    const x = area.x + rnd(0, Math.max(0, area.w - set.w)), y = area.y + rnd(0, Math.max(0, area.h - set.h));
    if (rectFree(b, x, y, set.w, set.h)) return placeSet(b, set, x, y);
  }
}
const inner = r => ({ x: r.x + 1, y: r.y + 1, w: r.w - 2, h: r.h - 2 });

/* Habitaciones en fila a lo largo de un pasillo (calle, nave): cada una con su puerta hacia él. */
function rowOfRooms(b, y, h, doorY, mats, gap) {
  const rooms = [];
  for (let x = 1; x + 4 <= b.cols - 1;) {
    const w = Math.min(rnd(4, 7), b.cols - 1 - x);
    if (w < 4) break;
    buildRoom(b, x, y, w, h, mats, true);
    toggleDoor(b, x + Math.floor(w / 2), doorY);
    rooms.push({ x, y, w, h });
    x += w + gap;
  }
  return rooms;
}

const GEN = {
  mazmorra(b, m) {
    b.tint = 'pizarra';
    const rooms = [], want = Math.max(4, Math.round(b.cols * b.rows / 75));
    for (let i = 0; i < 300 && rooms.length < want; i++) {
      const w = rnd(5, 9), h = rnd(4, 7), x = rnd(0, b.cols - w), y = rnd(0, b.rows - h);
      if (!rooms.some(r => x < r.x + r.w + 1 && r.x < x + w + 1 && y < r.y + r.h + 1 && r.y < y + h + 1)) rooms.push({ x, y, w, h });
    }
    rooms.sort((a, c) => a.x + a.y / 2 - c.x - c.y / 2);
    // Pasillos en L entre salas seguidas; donde cruzan una pared perpendicular, una puerta
    const ch = new Set(), cv = new Set(), mid = r => [r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2)];
    for (let i = 1; i < rooms.length; i++) {
      const [ax, ay] = mid(rooms[i - 1]), [cx, cy] = mid(rooms[i]);
      for (let x = Math.min(ax, cx); x <= Math.max(ax, cx); x++) ch.add(x + ',' + ay);
      for (let y = Math.min(ay, cy); y <= Math.max(ay, cy); y++) cv.add(cx + ',' + y);
    }
    [...ch, ...cv].forEach(k => (b.paint[k] = m.floor));
    rooms.forEach(r => buildRoom(b, r.x, r.y, r.w, r.h, m, true));
    const doorAt = (k, vertical) => {
      const [x, y] = k.split(',').map(Number);
      const w = b.tokens.find(t => isWall(t) && covers(t, x, y));
      if (w && (tH(w) > tW(w)) === vertical) toggleDoor(b, x, y);
    };
    ch.forEach(k => doorAt(k, true));
    cv.forEach(k => doorAt(k, false));
    const props = GEN_PROPS[genGenre()] || GEN_PROPS.fantasia;
    rooms.forEach((r, i) => {
      const a = inner(r);
      scatter(b, props, rnd(2, 4), a);
      if (Math.random() < 0.35) scatter(b, 'trampa', 1, a, { hidden: true });
      if (Math.random() < 0.3) scatter(b, ['cofre', 'tesoro'], 1, a, { hidden: true });
      if (i === 0) scatter(b, 'inicio', 1, a, { rot: 0 });
      if (i === rooms.length - 1) scatter(b, 'objetivo', 1, a, { rot: 0 });
    });
  },
  taberna(b, m) {
    b.tint = 'piedra';
    const r = { x: 1, y: 1, w: b.cols - 2, h: b.rows - 2 }, a = inner(r);
    buildRoom(b, r.x, r.y, r.w, r.h, { floor: 'madera', wall: m.wall }, true);
    toggleDoor(b, r.x + Math.floor(r.w / 2), r.y + r.h - 1);
    placeSet(b, builtinSet(SETS.find(x => x.id === 'bar')), a.x + 1, a.y);
    scatter(b, 'chimenea', 1, { x: a.x, y: a.y + a.h - 2, w: 2, h: 2 }, { rot: 0 });
    const rest = { x: a.x, y: a.y + 3, w: a.w, h: a.h - 3 };
    for (let i = 0; i < Math.max(3, Math.round(a.w * a.h / 40)); i++) genSet(b, pick(['taberna', 'taberna', 'comedor']), rest);
    scatter(b, 'barril', 3, { x: a.x + a.w - 2, y: a.y, w: 2, h: 3 });
    scatter(b, ['candelabro', 'planta', 'estanteria'], 2, a);
  },
  cueva(b) {
    b.tint = 'noche';
    const W = b.cols, H = b.rows;
    let g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => x === 0 || y === 0 || x === W - 1 || y === H - 1 || Math.random() < 0.4));
    const rock = (x, y) => x < 0 || y < 0 || x >= W || y >= H || g[y][x];
    for (let it = 0; it < 3; it++) {
      g = g.map((row, y) => row.map((_, x) => {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += rock(x + dx, y + dy) ? 1 : 0;
        return n >= 5;
      }));
    }
    // Solo la cueva más grande, para que todo esté conectado
    const seen = new Set();
    let best = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g[y][x] || seen.has(x + ',' + y)) continue;
      const area = [], stack = [[x, y]];
      seen.add(x + ',' + y);
      while (stack.length) {
        const [cx, cy] = stack.pop();
        area.push([cx, cy]);
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (rock(nx, ny) || seen.has(nx + ',' + ny)) continue;
          seen.add(nx + ',' + ny);
          stack.push([nx, ny]);
        }
      }
      if (area.length > best.length) best = area;
    }
    best.forEach(([x, y]) => (b.paint[x + ',' + y] = 'arena'));
    const open = new Set(best.map(([x, y]) => x + ',' + y));
    // Rocas en la orilla de la cueva y algún detalle dentro
    const edge = best.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !open.has(x + dx + ',' + (y + dy))));
    shuffle(edge).slice(0, Math.round(edge.length / 6)).forEach(([x, y]) => { if (rectFree(b, x, y, 1, 1)) { const id = pick(['roca', 'rocas']); addElement(b, ELEMENTS.find(e => e.id === id), x, y); } });
    const inside = shuffle(best.filter(([x, y]) => !edge.some(([ex, ey]) => ex === x && ey === y)));
    const deco = ['charco', 'seta', 'roca', 'cristal', 'hoguera', 'cofre', 'charco', 'seta'];
    deco.forEach((id, i) => { const c = inside[i * 3]; if (c && rectFree(b, c[0], c[1], 1, 1)) addElement(b, ELEMENTS.find(e => e.id === id), c[0], c[1]); });
    const trap = inside[inside.length - 1];
    if (trap && rectFree(b, trap[0], trap[1], 1, 1)) addElement(b, ELEMENTS.find(e => e.id === 'trampa'), trap[0], trap[1]).hidden = true;
  },
  calle(b) {
    b.tint = 'gris';
    const ry = Math.floor(b.rows / 2) - 1, mats = { floor: 'baldosa', wall: 'muro_ladrillo' };
    addTile(b, 'carretera', 0, ry, b.cols, 3);
    for (let x = 0; x < b.cols; x++) { b.paint[x + ',' + (ry - 1)] = 'asfalto'; b.paint[x + ',' + (ry + 3)] = 'asfalto'; }
    const top = ry - 1, bottom = b.rows - (ry + 4);
    const rooms = [...(top >= 3 ? rowOfRooms(b, 0, top, top - 1, mats, 1) : []), ...(bottom >= 3 ? rowOfRooms(b, ry + 4, bottom, ry + 4, mats, 1) : [])];
    rooms.forEach(r => scatter(b, GEN_PROPS[genGenre()] || GEN_PROPS.contemporaneo, rnd(1, 3), inner(r)));
    [ry - 1, ry + 3].forEach(y => {
      for (let x = 1; x < b.cols; x += 5) if (rectFree(b, x, y, 1, 1)) addElement(b, ELEMENTS.find(e => e.id === 'farola'), x, y);
      scatter(b, ['contenedor-basura', 'buzon', 'hidrante', 'semaforo'], 3, { x: 0, y, w: b.cols, h: 1 }, { rot: 0 });
    });
    // Los coches van sobre la carretera (el resto de cosas la evita)
    const coche = ELEMENTS.find(e => e.id === 'coche');
    const half = Math.floor(b.cols / 2);
    [rnd(0, half - 2), rnd(half, b.cols - 2)].forEach((x, i) => Object.assign(addElement(b, coche, x, ry + (i ? 1 : 0)), { rot: i ? 270 : 90 }));
  },
  nave(b) {
    b.tint = 'noche';
    const mats = { floor: 'metal', wall: 'pared_metal' }, cy = Math.floor(b.rows / 2) - 1;
    for (let x = 1; x < b.cols - 1; x++) for (let y = cy; y < cy + 3; y++) b.paint[x + ',' + y] = 'metal';
    const top = cy, bottom = b.rows - (cy + 3);
    const rooms = [...(top >= 3 ? rowOfRooms(b, 0, top, top - 1, mats, -1) : []), ...(bottom >= 3 ? rowOfRooms(b, cy + 3, bottom, cy + 3, mats, -1) : [])];
    shuffle(rooms).forEach((r, i) => {
      const a = inner(r);
      if (i === 0 && a.w >= 5 && a.h >= 3) genSet(b, 'mando', a);
      else if (i === 1 && a.w >= 4 && a.h >= 3) genSet(b, 'laboratorio', a);
      else scatter(b, ['reactor', 'consola', 'taquillas', 'criogenia', 'contenedor', 'generador', 'terminal', 'servidor'], rnd(2, 3), a);
    });
    scatter(b, ['contenedor', 'caja'], 3, { x: 1, y: cy, w: b.cols - 2, h: 3 });
  },
  bosque(b) {
    b.tint = 'hierba';
    const py = rnd(3, b.rows - 4);
    addTile(b, 'sendero', 0, py, b.cols, 1);
    if (Math.random() < 0.6) {
      const rx = rnd(Math.floor(b.cols / 3), Math.floor(b.cols * 2 / 3));
      addTile(b, 'rio', rx, 0, 2, b.rows);
      addTile(b, 'puente', rx, py, 2, 1);
    }
    genSet(b, 'claro', { x: 0, y: 0, w: b.cols, h: b.rows });
    scatter(b, ['arbol', 'pino', 'pino', 'arbol', 'arbusto'], Math.round(b.cols * b.rows / 9));
    scatter(b, ['roca', 'flores', 'seta', 'tocon', 'tronco'], Math.round(b.cols * b.rows / 30));
  },
};

async function generateMap(kind) {
  const b = activeBoard(), name = GENERATORS.find(([k]) => k === kind)[2];
  if (b.tokens.some(t => !t.charId) || Object.keys(b.paint || {}).length) {
    const v = await choiceBox(`«${b.name}» ya tiene cosas. ¿Qué hago con el plano nuevo?`, [['replace', 'Sustituir lo que hay', 'danger'], ['add', 'Añadirlo encima']]);
    if (!v) return;
    if (v === 'replace') Object.assign(b, { tokens: b.tokens.filter(t => t.charId), paint: {}, fog: { on: false, open: {} }, bg: '' });
  }
  b.cols = Math.max(b.cols, 20);
  b.rows = Math.max(b.rows, 14);
  b.paint ||= {};
  GEN[kind](b, genMats());
  clearSel();
  pendingFit = true;
  if (/^(Escen|Tablero)/.test(b.name) || GENERATORS.some(([, , n]) => n === b.name)) b.name = name;
  toast(`${name} generada. Todo se puede mover, cambiar o borrar; vuelve a pulsar para otra distinta. Lo marcado con 🙈 solo lo ves tú.`);
  commit();
}

/* ---------- Exportar e importar un mapa, e imagen PNG ---------- */
function downloadFile(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const fileSlug = t => (t || 'mapa').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mapa';

function exportBoard(b) {
  // Los personajes son de la partida, no del mapa: se quedan fuera
  const board = { ...b, tokens: b.tokens.filter(t => !t.charId) };
  const used = new Set(board.tokens.map(t => t.img).filter(Boolean));
  const data = { type: 'sd2d6-mapa', version: 1, board, assets: (state.assets || []).filter(a => used.has(a.id)) };
  downloadFile(`mapa-${fileSlug(b.name)}.json`, new Blob([JSON.stringify(data)], { type: 'application/json' }));
}

function importBoard(data) {
  if (data?.type !== 'sd2d6-mapa' || !data.board || !Array.isArray(data.board.tokens)) throw new Error('formato');
  const have = new Set((state.assets || []).map(a => a.id));
  state.assets = [...(state.assets || []), ...(data.assets || []).filter(a => a.id && a.src && !have.has(a.id))];
  const nb = { ...newBoard(data.board.name || 'Mapa importado'), ...data.board, id: uid() };
  nb.tokens = nb.tokens.filter(t => !t.charId).map(t => ({ ...t, id: uid() }));
  nb.paint ||= {};
  state.boards.push(nb);
  state.activeBoard = nb.id;
  clearSel();
  pendingFit = true;
  return nb;
}

/* Dibuja el mapa en un lienzo: suelos en color liso, piezas con su dibujo, rejilla y (para jugadores) niebla. */
async function boardPNG(b, players) {
  const px = clamp(Math.floor(4096 / Math.max(b.cols, b.rows)), 24, 96);
  const cv = document.createElement('canvas');
  cv.width = b.cols * px;
  cv.height = b.rows * px;
  const g = cv.getContext('2d');
  const load = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  g.fillStyle = tintColor(b.tint);
  g.fillRect(0, 0, cv.width, cv.height);
  if (b.bg) { const im = await load(b.bg); if (im) g.drawImage(im, (b.bgX || 0) * px, (b.bgY || 0) * px, cv.width * (b.bgS || 1), cv.height * (b.bgS || 1)); }
  Object.entries(b.paint || {}).forEach(([k, st]) => {
    const [x, y] = k.split(',').map(Number);
    g.fillStyle = (TILE_STYLES[st] || {}).color || '#888';
    g.fillRect(x * px, y * px, px, px);
  });
  const grid = () => {
    if (!b.showGrid) return;
    g.strokeStyle = 'rgba(0,0,0,.18)';
    g.lineWidth = 1;
    for (let x = 0; x <= b.cols; x++) { g.beginPath(); g.moveTo(x * px + 0.5, 0); g.lineTo(x * px + 0.5, cv.height); g.stroke(); }
    for (let y = 0; y <= b.rows; y++) { g.beginPath(); g.moveTo(0, y * px + 0.5); g.lineTo(cv.width, y * px + 0.5); g.stroke(); }
  };
  const fog = players && b.fog?.on;
  const toks = stackOrder(b).filter(t => !(players && t.hidden) && !(fog && !t.charId && !isFloor(t) && !fogOpenAt(b, t)));
  let gridDone = false;
  for (const t of toks) {
    if (!gridDone && !isFloor(t)) { grid(); gridDone = true; }
    g.save();
    g.globalAlpha = t.op ?? 1;
    if (t.tone && TONES[t.tone]) g.filter = TONES[t.tone][1];
    if (t.tile) {
      const w = tW(t) * px, h = tH(t) * px;
      g.translate(t.x * px + w / 2, t.y * px + h / 2);
      if (t.rot) g.rotate(t.rot * Math.PI / 180);
      g.fillStyle = (TILE_STYLES[t.tile] || {}).color || '#888';
      g.fillRect(-w / 2, -h / 2, w, h);
      if (isWall(t)) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2); }
    } else if (t.note) {
      const fs = px * 0.36 * (t.scale || 1);
      g.font = `700 ${fs}px serif`;
      g.translate(t.x * px, t.y * px);
      if (t.rot) g.rotate(t.rot * Math.PI / 180);
      const lines = String(t.label).split('\n'), w = Math.max(...lines.map(l => g.measureText(l).width)) + fs;
      g.fillStyle = t.color || '#f2ead3';
      g.fillRect(0, 0, w, lines.length * fs * 1.2 + fs * 0.3);
      g.fillStyle = '#2a2418';
      lines.forEach((l, i) => g.fillText(l, fs / 2, (i + 1) * fs * 1.2 - fs * 0.15));
    } else {
      const c = t.charId ? charById(t.charId) : null, sz0 = t.size || 1, sz = (px * sz0 - px / 6) * (t.scale || 1);
      g.translate((t.x + sz0 / 2) * px, (t.y + sz0 / 2) * px);
      if (t.rot) g.rotate(t.rot * Math.PI / 180);
      const src = c ? faceOf(c) : tokenFace(t), round = !t.piece && !t.img && !t.emoji;
      if (t.emoji) {
        g.font = `${sz * 0.8}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(t.emoji, 0, sz * 0.05);
      } else {
        if (round) { g.beginPath(); g.arc(0, 0, sz / 2, 0, Math.PI * 2); g.fillStyle = (c ? c.color : t.color) || '#888'; g.fill(); g.clip(); }
        const im = src && await load(src);
        if (im) g.drawImage(im, -sz / 2, -sz / 2, sz, sz);
        else if (round) { g.fillStyle = '#111'; g.font = `700 ${sz * 0.36}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initials(c ? c.name : t.label), 0, 0); }
      }
    }
    g.restore();
  }
  if (!gridDone) grid();
  if (fog) {
    g.fillStyle = '#0d0d13';
    for (let x = 0; x < b.cols; x++) for (let y = 0; y < b.rows; y++) if (!b.fog.open[x + ',' + y]) g.fillRect(x * px, y * px, px, px);
  }
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

/* ---------- Menú contextual (botón derecho o mantener pulsado) ---------- */
let ctxFor = null;           // { id, p, cx, cy }: ficha (o casilla) del menú abierto
const LAYERS = [['floor', 'Suelo'], ['obj', 'Objetos'], ['char', 'Personajes'], ['top', 'Por encima de todo']];

function openCtx(cx, cy, id, p) {
  ctxFor = { id, p, cx, cy };
  if (id && !multi.has(id)) selectIds([id]);
  if (isCompact()) sheetOpen = false;
  renderChrome();
  renderMesa();
}

function closeCtx() {
  if (!ctxFor) return;
  ctxFor = null;
  const m = $('#ctx');
  if (m) m.hidden = true;
  renderMapSel();
}

function renderCtx() {
  const b = activeBoard();
  const t = ctxFor.id && b.tokens.find(x => x.id === ctxFor.id);
  if (ctxFor.id && !t) return closeCtx();
  let m = $('#ctx');
  if (!m) {
    m = document.createElement('div');
    m.id = 'ctx';
    m.className = 'ctx';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-label', 'Opciones del elemento');
    document.body.append(m);
    m.addEventListener('click', onCtxClick);
    m.addEventListener('input', onCtxInput);
    m.addEventListener('change', onCtxChange);
  }
  m.innerHTML = t && multi.has(t.id) ? ctxMultiHTML(b) : t ? ctxTokenHTML(t, b) : ctxCellHTML(b, ctxFor.p);
  m.hidden = false;
  // En el móvil es una hoja inferior; en pantallas grandes aparece junto al puntero
  if (matchMedia('(max-width: 700px)').matches) { m.style.left = m.style.top = ''; return; }
  const r = m.getBoundingClientRect();
  m.style.left = clamp(ctxFor.cx, 8, innerWidth - r.width - 8) + 'px';
  m.style.top = clamp(ctxFor.cy, 8, innerHeight - r.height - 8) + 'px';
}

function ctxTokenHTML(t, b) {
  const c = t.charId ? charById(t.charId) : null;
  const sc = b.scale || DEFAULT_SCALE;
  const pct = v => Math.round(v * 100);
  const size = t.tile ? `${fmtM(tW(t) * sc)} × ${fmtM(tH(t) * sc)}` : `${fmtM(tW(t) * (t.scale || 1) * sc)} de lado`;
  return `<div class="ctx-head"><div class="grow"><b>${esc(c ? c.name : t.label)}</b><small>${cellName(t.x, t.y)} · ${size}</small></div><button class="icon-btn" data-ctx="close" title="Cerrar (Esc)">×</button></div>
    ${c ? '' : `<label class="ctx-line"><span>Nombre</span><input id="ctx-label" value="${esc(t.label)}"></label>`}
    <div class="ctx-line"><span>Girar</span><button class="icon-btn" data-ctx="rot-" title="−15° (Q)">↺</button><input type="range" id="ctx-rot" min="0" max="355" step="5" value="${t.rot || 0}" aria-label="Rotación"><output id="ctx-rot-v">${t.rot || 0}°</output><button class="icon-btn" data-ctx="rot+" title="+15° (E)">↻</button></div>
    ${t.tile ? `<div class="ctx-line"><span>Tamaño</span><input type="number" id="ctx-w" min="0.25" max="${b.cols}" step="${snapOn() ? 1 : 0.25}" value="${tW(t)}" aria-label="Ancho en casillas"> × <input type="number" id="ctx-h" min="0.25" max="${b.rows}" step="${snapOn() ? 1 : 0.25}" value="${tH(t)}" aria-label="Alto en casillas"><button class="icon-btn" data-ctx="swap" title="Intercambiar ancho y alto">⇄</button></div>`
      : `<div class="ctx-line"><span>Escala</span><input type="range" id="ctx-scale" min="20" max="400" step="5" value="${pct(t.scale || 1)}" aria-label="Escala"><output id="ctx-scale-v">${pct(t.scale || 1)} %</output></div>
      ${t.note ? '' : `<div class="ctx-line"><span>Casillas</span>${[1, 2, 3, 4].map(s => `<button class="chip ${(t.size || 1) === s ? 'on good' : ''}" data-ctx="size" data-v="${s}">${s}×${s}</button>`).join('')}</div>`}`}
    <div class="ctx-line"><span>Opacidad</span><input type="range" id="ctx-op" min="10" max="100" step="5" value="${pct(t.op ?? 1)}" aria-label="Opacidad"><output id="ctx-op-v">${pct(t.op ?? 1)} %</output></div>
    <div class="ctx-line"><span>Altura</span><button class="icon-btn" data-ctx="elev-" title="−0,5 m">−</button><input type="number" id="ctx-elev" step="0.5" value="${t.elev || 0}" aria-label="Altura en metros"><small>m</small><button class="icon-btn" data-ctx="elev+" title="+0,5 m">+</button></div>
    ${t.note || (c && !t.piece) ? '' : `<div class="ctx-line"><span>Tono</span><select id="ctx-tone" aria-label="Variante de color">${Object.entries(TONES).map(([k, [n]]) => `<option value="${k}" ${k === (t.tone || '') ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`}
    <div class="ctx-line"><span>Capa</span><select id="ctx-layer" aria-label="Capa">${LAYERS.map(([k, n]) => `<option value="${k}" ${k === layerOf(t) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="ctx-line"><span>Orden</span><button class="btn ghost tiny" data-ctx="back" title="Al fondo de la capa">⤓</button><button class="btn ghost tiny" data-ctx="down" title="Bajar ( [ )">↓ Bajar</button><button class="btn ghost tiny" data-ctx="up" title="Subir ( ] )">↑ Subir</button><button class="btn ghost tiny" data-ctx="front" title="Al frente de la capa">⤒</button></div>
    <div class="ctx-acts">
      ${c ? '' : `<button class="btn ghost tiny" data-ctx="dup" title="Ctrl+D">⧉ Duplicar</button><button class="btn ghost tiny" data-ctx="copy" title="Ctrl+C">📋 Copiar</button><button class="btn ghost tiny" data-ctx="m-save" title="Guardarlo en la biblioteca">⭐ Guardar</button>`}
      ${t.grp ? `<button class="btn ghost tiny" data-ctx="grp" title="Selecciona todas las piezas de la sala o del conjunto">⬚ Todo el grupo</button>` : ''}
      <button class="btn ghost tiny" data-ctx="measure">📏 Medir desde aquí</button>
      <button class="btn ghost tiny" data-ctx="lock">${t.lock ? '🔓 Desbloquear' : '🔒 Bloquear'}</button>
      <button class="btn ghost tiny" data-ctx="hide" title="Oculto: solo lo ve el DJ (H)">${t.hidden ? '👁 Mostrar a los jugadores' : '🙈 Ocultar a los jugadores'}</button>
      <button class="btn ghost tiny" data-ctx="edit">✏️ Detalles</button>
      <button class="btn ghost danger tiny" data-ctx="remove" title="Supr">🗑 Quitar</button>
    </div>`;
}

function ctxMultiHTML(b) {
  const toks = selTokens(b), op = Math.round(Math.min(...toks.map(t => t.op ?? 1)) * 100);
  return `<div class="ctx-head"><div class="grow"><b>${toks.length} elementos</b><small>Lo que cambies aquí se aplica a todos</small></div><button class="icon-btn" data-ctx="close" title="Cerrar (Esc)">×</button></div>
    <div class="ctx-line"><span>Girar</span><button class="btn ghost tiny" data-ctx="m-rot-">↺ 90°</button><button class="btn ghost tiny" data-ctx="m-rot">↻ 90°</button></div>
    <div class="ctx-line"><span>Opacidad</span><input type="range" id="ctx-mop" min="10" max="100" step="5" value="${op}" aria-label="Opacidad"><output id="ctx-mop-v">${op} %</output></div>
    <div class="ctx-line"><span>Tono</span><select id="ctx-mtone" aria-label="Variante de color"><option value="-">—</option>${Object.entries(TONES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></div>
    <div class="ctx-line"><span>Capa</span><select id="ctx-mlayer" aria-label="Capa"><option value="">—</option>${LAYERS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div>
    <div class="ctx-acts">
      <button class="btn ghost tiny" data-ctx="m-dup" title="Ctrl+D">⧉ Duplicar</button>
      <button class="btn ghost tiny" data-ctx="m-copy" title="Ctrl+C">📋 Copiar</button>
      <button class="btn ghost tiny" data-ctx="m-save">⭐ Guardar como conjunto</button>
      <button class="btn ghost tiny" data-ctx="m-lock">${toks.every(t => t.lock) ? '🔓 Desbloquear' : '🔒 Bloquear'}</button>
      <button class="btn ghost tiny" data-ctx="m-hide">${toks.every(t => t.hidden) ? '👁 Mostrar' : '🙈 Ocultar'} a los jugadores</button>
      <button class="btn ghost danger tiny" data-ctx="m-del" title="Supr">🗑 Quitar</button>
    </div>`;
}

function ctxCellHTML(b, p) {
  const sc = b.scale || DEFAULT_SCALE, x = Math.floor(p.x), y = Math.floor(p.y);
  return `<div class="ctx-head"><div class="grow"><b>Casilla ${cellName(x, y)}</b><small>a ${fmtM(x * sc)} de la izquierda y ${fmtM(y * sc)} de arriba</small></div><button class="icon-btn" data-ctx="close" title="Cerrar (Esc)">×</button></div>
    <div class="ctx-acts col">
      <button class="btn ghost tiny" data-ctx="add-here">➕ Añadir aquí…</button>
      ${clip ? `<button class="btn ghost tiny" data-ctx="paste">📋 Pegar «${esc(clip.name)}» aquí</button>` : ''}
      <button class="btn ghost tiny" data-ctx="measure">📏 Medir desde aquí</button>
      ${(state.ui.zoomMul || 1) > 1 ? '<button class="btn ghost tiny" data-ctx="fit">⤢ Ver el mapa completo</button>' : '<button class="btn ghost tiny" data-ctx="zoom-here">🔍 Acercar aquí</button>'}
      <button class="btn ghost tiny" data-ctx="map">🗺 Fondo, tamaño y escala…</button>
    </div>`;
}

function ctxToken() {
  const b = activeBoard();
  return ctxFor && ctxFor.id ? b.tokens.find(x => x.id === ctxFor.id) : null;
}
function refreshToken(t) {
  const el = $(`#board [data-token="${t.id}"]`);
  if (el) el.outerHTML = tokenHTML(t, cellSize());
}

function onCtxInput(e) {
  const t = ctxToken(), el = e.target;
  if (!t) return;
  if (el.id === 'ctx-mop') {
    selTokens(activeBoard()).forEach(x => { x.op = el.value / 100; refreshToken(x); });
    $('#ctx-mop-v').textContent = el.value + ' %';
    return save();
  }
  const v = Number(el.value);
  if (el.id === 'ctx-rot') { t.rot = v; $('#ctx-rot-v').textContent = v + '°'; }
  else if (el.id === 'ctx-scale') { t.scale = v / 100; $('#ctx-scale-v').textContent = v + ' %'; }
  else if (el.id === 'ctx-op') { t.op = v / 100; $('#ctx-op-v').textContent = v + ' %'; }
  else return;
  refreshToken(t);
  save();
}

function onCtxChange(e) {
  const t = ctxToken(), el = e.target, b = activeBoard();
  if (!t) return;
  if (el.id === 'ctx-label') t.label = el.value.trim() || t.label;
  else if (el.id === 'ctx-w') t.w = clamp(Number(el.value) || 1, 0.25, b.cols - t.x);
  else if (el.id === 'ctx-h') t.h = clamp(Number(el.value) || 1, 0.25, b.rows - t.y);
  else if (el.id === 'ctx-elev') t.elev = Math.round((Number(el.value) || 0) * 10) / 10 || undefined;
  else if (el.id === 'ctx-layer') { t.layer = el.value; t.z = topZ(b, el.value); }
  else if (el.id === 'ctx-tone') t.tone = el.value || undefined;
  else if (el.id === 'ctx-mtone' && el.value !== '-') selTokens(b).forEach(x => (x.tone = el.value || undefined));
  else if (el.id === 'ctx-mlayer' && el.value) selTokens(b).forEach(x => { x.layer = el.value; x.z = topZ(b, el.value); });
  else return;
  commit();
}

function onCtxClick(e) {
  const btn = e.target.closest('[data-ctx]');
  if (!btn || !ctxFor) return;
  const a = btn.dataset.ctx, b = activeBoard(), t = ctxToken(), p = ctxFor.p;
  if (a === 'close') return closeCtx();
  if (a === 'fit') { closeCtx(); return setZoom(1); }
  if (a === 'zoom-here') { const { cx, cy } = ctxFor; closeCtx(); return setZoom(2.5, cx, cy); }
  if (a === 'map') { closeCtx(); return openDrawer('escenario'); }
  if (a === 'add-here') {
    addAt = { x: Math.floor(p.x), y: Math.floor(p.y) };
    closeCtx();
    toast(`Elige un elemento: se pondrá en ${cellName(addAt.x, addAt.y)}.`);
    return openDrawer('anadir');
  }
  if (a === 'paste') { pasteAt(b, p); closeCtx(); return commit(); }
  if (a === 'measure') {
    const from = t ? { x: t.x + tW(t) / 2, y: t.y + tH(t) / 2, z: t.elev || 0 } : measurePoint(b, p);
    closeCtx();
    tool = 'measure';
    placing = null;
    measure = { a: from, b: { ...from }, follow: true };
    toast('Mueve el puntero (o toca el destino) para medir. Esc para salir.');
    return renderMesa();
  }
  if (!t) return;
  if (a.startsWith('m-')) {
    if (['m-del', 'm-copy', 'm-save'].includes(a)) closeCtx();
    multiAction(b, a.slice(2));
    if (a === 'm-dup') ctxFor = null;
    return a === 'm-copy' || a === 'm-save' ? save() : commit();
  }
  if (a === 'grp') { selectIds(b.tokens.filter(x => x.grp === t.grp && !x.lock).map(x => x.id)); closeCtx(); return renderMesa(); }
  if (a === 'rot-' || a === 'rot+') t.rot = ((t.rot || 0) + (a === 'rot+' ? 15 : -15) + 360) % 360;
  else if (a === 'swap') { [t.w, t.h] = [tH(t), tW(t)]; clampToBoard(b, t); }
  else if (a === 'size') { t.size = Number(btn.dataset.v); clampToBoard(b, t); }
  else if (a === 'elev-' || a === 'elev+') t.elev = Math.round(((t.elev || 0) + (a === 'elev+' ? 0.5 : -0.5)) * 10) / 10 || undefined;
  else if (['back', 'down', 'up', 'front'].includes(a)) restack(b, t, a);
  else if (a === 'dup') { const copy = duplicateToken(b, t); ctxFor.id = selectedToken = copy.id; }
  else if (a === 'copy') { clip = makeSet([t]); closeCtx(); return toast('Copiado. Botón derecho (o mantener pulsado) en una casilla → Pegar. También Ctrl+V.'); }
  else if (a === 'hide') { t.hidden = !t.hidden || undefined; toast(t.hidden ? 'Oculto: no aparece en la vista de jugadores.' : 'Visible para los jugadores.'); }
  else if (a === 'lock') { t.lock = !t.lock || undefined; if (t.lock && selectedToken === t.id) toast('Bloqueado: ya no se mueve al arrastrar. Se desbloquea desde este menú.'); }
  else if (a === 'edit') { closeCtx(); selectedToken = t.id; return openDrawer('fichas'); }
  else if (a === 'remove') { b.tokens = b.tokens.filter(x => x.id !== t.id); selectedToken = null; closeCtx(); }
  commit();
}

/* Atajos de teclado del mapa. Devuelve true si la tecla se ha usado. */
function mapKey(e) {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, mod = e.ctrlKey || e.metaKey;
  const b = activeBoard(), t = b.tokens.find(x => x.id === selectedToken), many = multi.size > 1;
  const done = () => { e.preventDefault(); return true; };
  if (PLAYER && mod) return false;
  if (mod && k === 'z') { undo(e.shiftKey); return done(); }
  if (mod && k === 'y') { undo(true); return done(); }
  if (mod && k === 'a') { selectIds(b.tokens.filter(x => !x.lock).map(x => x.id)); renderMesa(); return done(); }
  if (mod && k === 'c' && (many || (t && !t.charId))) { multiAction(b, 'copy'); return done(); }
  if (mod && k === 'v' && clip) { pasteAt(b, inBoard(b, lastPt) ? lastPt : { x: b.cols / 2, y: b.rows / 2 }); commit(); return done(); }
  if (mod && k === 'd' && (many || (t && !t.charId))) { if (many) multiAction(b, 'dup'); else selectedToken = duplicateToken(b, t).id; commit(); return done(); }
  if (mod || e.altKey) return false;
  if (k === '+' || k === '=') { setZoom((state.ui.zoomMul || 1) * 1.5); return done(); }
  if (k === '-') { setZoom((state.ui.zoomMul || 1) / 1.5); return done(); }
  if (k === '0') { setZoom(1); return done(); }
  if (k === 'm') { toggleMeasure(); return done(); }
  if (PLAYER) return false;
  if (k === 'b') { setTool('build'); return done(); }
  if (k === 'n') { setTool('fog'); return done(); }
  if (k === 'h' && (t || many)) { multiAction(b, 'hide'); commit(); return done(); }
  if (/^[1-9]$/.test(k)) {
    if (tool === 'build' && BUILD_TOOLS[k - 1]) { state.ui.build = BUILD_TOOLS[k - 1][0]; toast(BUILD_HINTS[state.ui.build]); renderMesa(); return done(); }
    const el = findEl((state.ui.recent || [])[k - 1]);
    if (tool !== 'build' && el) { placing = el.id; tool = 'select'; measure = null; renderMesa(); return done(); }
    return false;
  }
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const step = snapOn() && !e.shiftKey ? 1 : 0.25;
  if (many) {
    if (arrows[k]) moveGroup(b, selTokens(b), arrows[k][0] * step, arrows[k][1] * step);
    else if (k === 'Delete' || k === 'Backspace') multiAction(b, 'del');
    else if (k === 'q' || k === 'e') multiAction(b, k === 'e' ? 'rot' : 'rot-');
    else return false;
    commit();
    return done();
  }
  if (!t) return false;
  if (arrows[k] && !t.lock) {
    t.x += arrows[k][0] * step; t.y += arrows[k][1] * step;
    clampToBoard(b, t);
  } else if (k === 'Delete' || k === 'Backspace') { b.tokens = b.tokens.filter(x => x.id !== t.id); selectedToken = null; }
  else if (k === 'q' || k === 'e') t.rot = ((t.rot || 0) + (k === 'e' ? 15 : -15) + 360) % 360;
  else if (k === '[' || k === ']') restack(b, t, k === ']' ? 'up' : 'down');
  else return false;
  commit();
  return done();
}

/* ---------- Deshacer y rehacer (cambios del tablero activo) ---------- */
let undoStack = [], redoStack = [], undoBase = null, undoBoard = null, undoT = 0;
const boardSnap = b => JSON.stringify({ name: b.name, cols: b.cols, rows: b.rows, tint: b.tint, showGrid: b.showGrid, scale: b.scale, coords: b.coords, paint: b.paint, fog: b.fog, bgS: b.bgS, bgX: b.bgX, bgY: b.bgY, tokens: b.tokens });

/* Se llama en cada guardado: si el tablero ha cambiado, el estado anterior pasa a la pila.
   Los cambios seguidos (deslizar un control, varias teclas) cuentan como uno solo. */
function trackUndo() {
  const b = activeBoard();
  if (!b) return;
  const snap = boardSnap(b);
  if (b.id !== undoBoard) { undoBoard = b.id; undoBase = snap; undoStack = []; redoStack = []; return; }
  if (snap === undoBase) return;
  if (Date.now() - undoT > 400 || !undoStack.length) {
    undoStack.push(undoBase);
    if (undoStack.length > 80) undoStack.shift();
  }
  undoT = Date.now();
  redoStack = [];
  undoBase = snap;
}

function undo(redo = false) {
  const b = activeBoard();
  const from = redo ? redoStack : undoStack, to = redo ? undoStack : redoStack;
  if (b.id !== undoBoard || !from.length) return toast(redo ? 'Nada que rehacer.' : 'Nada que deshacer.');
  to.push(undoBase);
  undoBase = from.pop();
  Object.assign(b, JSON.parse(undoBase));
  if (!b.tokens.some(t => t.id === selectedToken)) selectedToken = null;
  multi = new Set([...multi].filter(id => b.tokens.some(t => t.id === id)));
  undoT = 0;
  closeCtx();
  commit();
}

/* ---------- Personajes ---------- */

function renderPersonajes() {
  $('#tab-personajes').innerHTML = `
    <div class="toolbar">
      <h2>Personajes</h2>
      <div class="group">
        <button class="btn ghost" id="scene-new" title="Todos empiezan la escena con 1 de Impulso">🌅 Nueva escena</button>
        <button class="btn ghost" id="scene-safe" title="Los Estados se limpian respirando en escena segura">🛡 Escena segura</button>
      </div>
      <div class="group">
        <button class="btn ghost" id="char-pregen">📚 Pregenerados</button>
        <button class="btn ghost" id="char-random">🎲 Aleatorio</button>
        <button class="btn" id="char-new">+ Crear personaje</button>
      </div>
    </div>
    ${state.characters.length ? `<div class="char-grid">${state.characters.map(sheetHTML).join('')}</div>`
      : `<div class="empty"><div>Todavía no hay personajes.</div>
          <div class="faces-row">${PREGENS.filter(p => p.tono === state.tono).map(p => `<img class="face" src="${portraitURL(p.portrait)}" title="${esc(p.name)}" alt="">`).join('')}</div>
          <div class="row"><button class="btn" id="char-pregen2">📚 Elegir un pregenerado</button><button class="btn ghost" id="char-new2">+ Crear desde cero</button></div></div>`}`;
}

function sheetHTML(c) {
  const down = isDown(c);
  const onBoard = activeBoard().tokens.some(t => t.charId === c.id);
  return `<article class="sheet ${down ? 'down' : ''}" style="--c:${esc(c.color)}" data-char="${c.id}">
    <div class="sheet-head">
      <img class="face" src="${faceOf(c)}" alt="">
      <div class="grow"><h3>${esc(c.name || 'Sin nombre')}</h3><small>${esc(c.concept)}</small></div>
    </div>
    <div class="attrs">
      ${ATTRS.map(a => `<button class="attr" data-roll-attr="${a.key}" title="Tirar 2d6 + ${a.full}: ${a.hint}"><b>${sign(c.attrs[a.key])}</b><small>${a.name}</small></button>`).join('')}
    </div>
    <div>
      <div class="sec-title">Aspectos <span>⚡ = complica (+1 Imp.)</span></div>
      ${c.aspects.map((asp, i) => asp ? `<div class="aspect"><q>${esc(asp)}</q>
        <button class="icon-btn" data-aspect-complica="${i}" title="El Aspecto te complica: +1 Impulso">⚡</button></div>` : '').join('') || '<small>Sin Aspectos.</small>'}
    </div>
    <div class="tracks">
      <div>
        <div class="sec-title">Impulso ${c.impulso}/${c.impulsoMax}</div>
        <div class="pips">${Array.from({ length: c.impulsoMax }, (_, i) => `<button class="pip ${i < c.impulso ? 'on' : ''}" data-impulso="${i + 1}" title="Impulso ${i + 1}"></button>`).join('')}</div>
      </div>
      <div>
        <div class="sec-title">Heridas ${c.heridas}/${c.heridasMax}</div>
        <div class="pips">${Array.from({ length: c.heridasMax }, (_, i) => `<button class="pip wound ${i < c.heridas ? 'on' : ''}" data-herida="${i + 1}" title="Herida ${i + 1}"></button>`).join('')}</div>
      </div>
    </div>
    ${down ? '<div class="down-banner">⚠ Fuera de combate / peligro crítico hasta recibir atención.</div>' : ''}
    <div>
      <div class="sec-title">Estados (−1 si chocan con la acción)</div>
      <div class="chips">${ESTADOS.map(e => `<button class="chip ${c.estados.includes(e.key) ? 'on' : ''}" data-estado="${e.key}" title="${esc(e.hint)}">${esc(estadoName(e.key))}</button>`).join('')}</div>
    </div>
    <div class="stack">
      <div class="sec-title">Maniobras especiales</div>
      ${c.maniobras.map((m, i) => `<div class="maniobra"><header><b>${esc(m.name)}</b><span class="tag">${esc(m.type)}</span>
        <button class="btn ghost tiny" data-maniobra="${i}" ${c.impulso > 0 ? '' : 'disabled'} title="Gastar 1 Impulso para activarla">Activar (−1)</button></header>
        ${m.desc ? `<p>${esc(m.desc)}</p>` : ''}</div>`).join('') || '<small>Sin Maniobras.</small>'}
    </div>
    ${c.notes ? `<details class="more"><summary>Notas y equipo</summary><small style="white-space:pre-wrap">${esc(c.notes)}</small></details>` : ''}
    <div class="sheet-foot">
      <button class="btn tiny" data-char-act="edit">✎ Editar</button>
      ${onBoard ? '' : `<button class="btn ghost tiny" data-char-act="place" title="Colocar en «${esc(activeBoard().name)}»">♟ A la mesa</button>`}
      <button class="btn ghost tiny" data-char-act="advance" title="Ajuste de crecimiento al cerrar una aventura">★ Cierre de aventura</button>
      <button class="btn ghost tiny" data-char-act="heal" title="Atención médica/mágica o descanso prolongado">✚ Curar</button>
      <button class="btn ghost danger tiny" data-char-act="delete">Borrar</button>
    </div>
  </article>`;
}

function onSheetClick(e) {
  const sheet = e.target.closest('.sheet');
  if (!sheet) return;
  const c = charById(sheet.dataset.char);
  const t = e.target.closest('button');
  if (!c || !t) return;
  const d = t.dataset;

  if (d.rollAttr) {
    state.roller = { ...state.roller, charId: c.id, attr: d.rollAttr, aspect: '', estados: [] };
    save(); renderRoller(); doRoll();
    return;
  }
  if (d.impulso) c.impulso = c.impulso === +d.impulso ? +d.impulso - 1 : +d.impulso;
  else if (d.herida) {
    const v = c.heridas === +d.herida ? +d.herida - 1 : +d.herida;
    addWound(c, v - c.heridas);
  } else if (d.estado) toggleEstado(c, d.estado);
  else if (d.aspectComplica) {
    const g = gainImpulso(c, 1);
    addLog(`«${c.aspects[d.aspectComplica]}» complica a ${c.name}${g ? ': +1 Impulso' : ' (Impulso al máximo)'}`, 'coste');
  } else if (d.maniobra) {
    if (c.impulso <= 0) return;
    c.impulso--;
    addLog(`${c.name} activa la Maniobra «${c.maniobras[d.maniobra].name}» (−1 Impulso)`, 'clock');
  } else if (d.charAct === 'edit') return openCharDialog(c);
  else if (d.charAct === 'advance') return openAdvanceDialog(c);
  else if (d.charAct === 'place') {
    addCharToBoard(c, activeBoard());
    toast(`${c.name} colocado en «${activeBoard().name}».`);
  } else if (d.charAct === 'heal') {
    c.heridas = 0;
    addLog(`${c.name} se recupera de sus Heridas`);
  } else if (d.charAct === 'delete') {
    confirmBox(`¿Borrar a ${c.name || 'este personaje'}? También se quitará de los tableros.`).then(ok => {
      if (!ok) return;
      state.characters = state.characters.filter(x => x.id !== c.id);
      state.boards.forEach(b => (b.tokens = b.tokens.filter(t => t.charId !== c.id)));
      if (current?.charId === c.id) current = null;
      commit();
    });
    return;
  }
  commit();
}

function addCharacter(c) {
  state.characters.push(c);
  if (!state.roller.charId) state.roller.charId = c.id;
  addLog(`Nuevo personaje: ${c.name}`);
}

/* Galería de pregenerados */

function openPregenDialog() {
  const dlg = $('#pregen-dialog');
  const groups = Object.keys(TONOS).sort((a, b) => (b === state.tono) - (a === state.tono));
  dlg.innerHTML = `<div class="stack">
    <div class="row between"><h2 style="margin:0">Personajes pregenerados</h2><button class="icon-btn" data-close title="Cerrar">×</button></div>
    ${groups.map(tono => `<div class="stack"><div class="sec-title">${esc(TONOS[tono].label)}</div><div class="pregen-grid">
      ${PREGENS.filter(p => p.tono === tono).map(p => {
        const added = state.characters.some(c => c.pid === p.pid);
        return `<div class="card pregen" style="--c:${p.color}">
          <img class="face" src="${portraitURL(p.portrait)}" alt="">
          <div><b>${esc(p.name)}</b><small>${esc(p.concept)}</small>
            <small>${ATTRS.map(a => `${a.name.slice(0, 3)} ${sign(p.attrs[a.key])}`).join(' · ')}</small>
            <small><i>«${esc(p.aspects[0])}»</i></small>
            <button class="btn tiny ${added ? 'ghost' : ''}" data-add-pregen="${p.pid}">${added ? '+ Añadir otra copia' : '+ Añadir'}</button></div>
        </div>`;
      }).join('')}</div></div>`).join('')}
  </div>`;
  if (!dlg.open) dlg.showModal();
}

/* Editor de personaje */

function openCharDialog(c) {
  draft = structuredClone(c || blankCharacter());
  draft._isNew = !c;
  renderCharDialog();
  $('#char-dialog').showModal();
}

function portraitControls(p) {
  const O = PORTRAIT_OPTS;
  const sel = (name, label, opts, value) => `<label>${label}<select data-pt="${name}">${opts.map(o => `<option value="${o}" ${o === value ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
  const col = (name, label, value) => `<label>${label}<input type="color" data-pt="${name}" value="${value}"></label>`;
  const acc = [...(p.acc || []), '', ''];
  return `
    ${sel('species', 'Especie', O.species, p.species || 'humano')}
    ${col('skin', 'Piel', p.skin)}
    ${sel('hair', 'Pelo / cabeza', O.hair, p.hair)}
    ${col('hairColor', 'Color de pelo', p.hairColor)}
    ${sel('outfit', 'Ropa', O.outfit, p.outfit)}
    ${col('outfitColor', 'Color de ropa', p.outfitColor)}
    ${col('eyes', 'Ojos', p.eyes)}
    ${sel('acc0', 'Rasgo 1', ['', ...O.acc], acc[0])}
    ${sel('acc1', 'Rasgo 2', ['', ...O.acc], acc[1])}
    ${sel('mood', 'Expresión', O.mood, p.mood)}
    ${col('bg', 'Fondo', p.bg)}`;
}

function renderCharDialog() {
  const c = draft;
  const problem = repartoCheck(c);
  const values = [-1, 0, 1, 2, 3];
  $('#char-dialog').innerHTML = `
    <form method="dialog" class="stack" id="char-form">
      <div class="row between"><h2 style="margin:0">${c._isNew ? 'Crear personaje' : 'Editar personaje'}</h2>
        <button type="button" class="btn ghost tiny" id="cd-random">🎲 Rellenar al azar</button></div>

      <div class="card portrait-edit">
        <div>
          <img class="face" id="cd-face" src="${c.photo || portraitURL(c.portrait)}" alt="">
          <button type="button" class="btn ghost tiny" id="cd-reroll">🎲 Otra cara</button>
          <label class="btn ghost tiny">📷 Subir foto<input type="file" id="cd-photo" accept="image/*" hidden></label>
          ${c.photo ? `<button type="button" class="btn ghost tiny" id="cd-photo-clear">Usar ilustración</button>` : ''}
        </div>
        <div class="stack">
          <div class="form-grid">
            <label>Nombre <input name="name" value="${esc(c.name)}" required></label>
            <label>Concepto <input name="concept" value="${esc(c.concept)}" placeholder="Periodista, piloto, guardián…"></label>
            <label>Color de ficha <input type="color" name="color" value="${esc(c.color)}"></label>
          </div>
          <details class="more" ${c.photo ? '' : 'open'}><summary>Personalizar rostro</summary><div class="portrait-opts">${portraitControls(c.portrait)}</div></details>
        </div>
      </div>

      <div class="card stack">
        <div class="row between"><h3 style="margin:0">1. Atributos</h3>
          <select name="reparto">${Object.entries(REPARTOS).map(([k, r]) => `<option value="${k}" ${c.reparto === k ? 'selected' : ''}>${r.label}</option>`).join('')}</select></div>
        <div class="attr-assign">
          ${ATTRS.map(a => `<label title="${esc(a.hint)}">${a.full}
            <select name="attr-${a.key}">${values.map(v => `<option value="${v}" ${c.attrs[a.key] === v ? 'selected' : ''}>${sign(v)}</option>`).join('')}</select></label>`).join('')}
        </div>
        ${problem ? `<div class="warn">${problem}</div>` : `<div class="okmsg">✓ Reparto válido.</div>`}
      </div>

      <div class="card stack">
        <h3 style="margin:0">2. Aspectos (frases de doble filo)</h3>
        <small>Ayudan: +1 a la tirada (máx. 1 por tirada). Complican: +1 de Impulso.</small>
        <input name="aspect0" value="${esc(c.aspects[0])}" placeholder="«Reflejos eléctricos bajo lluvia de plomo»">
        <input name="aspect1" value="${esc(c.aspects[1])}" placeholder="«Deudas viejas en cada esquina»">
      </div>

      <div class="card stack">
        <div class="row between"><h3 style="margin:0">3. Maniobras especiales</h3>
          <div class="row"><select id="cd-man-cat"><option value="">Personalizada</option>${MANIOBRAS.map((m, i) => `<option value="${i}">${esc(m.name)} (${m.type})</option>`).join('')}</select>
          <button type="button" class="btn ghost tiny" id="cd-man-add">+ Añadir</button></div></div>
        <small>Se empieza con 1. No suman +2 salvo que su texto lo indique.</small>
        ${c.maniobras.map((m, i) => `<div class="man-edit">
          <input data-man="${i}" data-f="name" value="${esc(m.name)}" placeholder="Nombre">
          <select data-man="${i}" data-f="type">${MANIOBRA_TIPOS.map(t => `<option ${m.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
          <button type="button" class="icon-btn" data-man-del="${i}" title="Quitar">×</button>
          <textarea data-man="${i}" data-f="desc" placeholder="Efecto en la ficción">${esc(m.desc)}</textarea>
        </div>`).join('')}
      </div>

      <div class="card form-grid">
        <label>Impulso máximo <select name="impulsoMax"><option value="3" ${c.impulsoMax === 3 ? 'selected' : ''}>3 (estándar)</option><option value="4" ${c.impulsoMax === 4 ? 'selected' : ''}>4 (tono heroico)</option></select></label>
        <label>Impulso actual <input type="number" name="impulso" min="0" max="4" value="${c.impulso}"></label>
        <label>Casillas de Heridas <select name="heridasMax"><option value="3" ${c.heridasMax === 3 ? 'selected' : ''}>3 (estándar)</option><option value="4" ${c.heridasMax === 4 ? 'selected' : ''}>4 (perfil resistente)</option></select></label>
        <label class="full">Notas, equipo, pistas <textarea name="notes">${esc(c.notes)}</textarea></label>
      </div>

      <div class="row end">
        <button type="button" class="btn ghost" id="cd-cancel">Cancelar</button>
        <button type="submit" class="btn" ${problem ? 'disabled' : ''}>${c._isNew ? 'Crear personaje' : 'Guardar'}</button>
      </div>
    </form>`;
}

function readCharForm() {
  const f = $('#char-form');
  const c = draft;
  c.name = f.name.value.trim();
  c.concept = f.concept.value.trim();
  c.color = f.color.value;
  c.reparto = f.reparto.value;
  ATTRS.forEach(a => (c.attrs[a.key] = Number(f['attr-' + a.key].value)));
  c.aspects = [f.aspect0.value.trim(), f.aspect1.value.trim()];
  $$('[data-man]', f).forEach(el => (c.maniobras[el.dataset.man][el.dataset.f] = el.value));
  c.impulsoMax = Number(f.impulsoMax.value);
  c.heridasMax = Number(f.heridasMax.value);
  c.impulso = clamp(Number(f.impulso.value) || 0, 0, c.impulsoMax);
  c.heridas = Math.min(c.heridas, c.heridasMax);
  c.notes = f.notes.value;
}

function onCharDialog(e) {
  const t = e.target;
  if (t.dataset.pt && e.type !== 'click') {
    const p = draft.portrait;
    if (t.dataset.pt === 'species') {
      readCharForm();
      draft.portrait = { ...randomPortrait(state.tono, t.value), bg: p.bg };
      draft.photo = '';
      return renderCharDialog();
    }
    if (t.dataset.pt === 'acc0' || t.dataset.pt === 'acc1') {
      p.acc = [$('[data-pt="acc0"]').value, $('[data-pt="acc1"]').value].filter(Boolean);
    } else p[t.dataset.pt] = t.value;
    if (!draft.photo) $('#cd-face').src = portraitURL(p);
    return;
  }
  if (e.type === 'change' && t.id === 'cd-photo' && t.files[0]) {
    readCharForm();
    readImage(t.files[0], 256, true).then(({ url }) => { draft.photo = url; renderCharDialog(); })
      .catch(() => toast('No se pudo leer la imagen.', true));
    return;
  }
  if (e.type === 'change' && (t.name === 'reparto' || t.name?.startsWith('attr-'))) {
    readCharForm();
    if (t.name === 'reparto' && REPARTOS[draft.reparto].values) {
      // Al cambiar de reparto, colocamos sus valores respetando el orden actual de prioridad.
      const order = [...ATTRS].sort((a, b) => draft.attrs[b.key] - draft.attrs[a.key]);
      REPARTOS[draft.reparto].values.forEach((v, i) => (draft.attrs[order[i].key] = v));
    }
    renderCharDialog();
    return;
  }
  if (e.type !== 'click') return;
  if (t.id === 'cd-cancel') { $('#char-dialog').close(); draft = null; }
  else if (t.id === 'cd-reroll') {
    readCharForm();
    draft.portrait = randomPortrait(state.tono, draft.portrait?.species);
    draft.photo = '';
    renderCharDialog();
  } else if (t.id === 'cd-photo-clear') {
    readCharForm();
    draft.photo = '';
    renderCharDialog();
  } else if (t.id === 'cd-random') {
    const r = randomCharacter();
    Object.assign(draft, { ...r, id: draft.id, _isNew: draft._isNew, impulso: draft.impulso, heridas: draft.heridas, photo: '' });
    renderCharDialog();
  } else if (t.id === 'cd-man-add') {
    readCharForm();
    const i = $('#cd-man-cat').value;
    draft.maniobras.push(i === '' ? { name: '', type: 'Táctica', desc: '' } : { ...MANIOBRAS[i] });
    renderCharDialog();
  } else if (t.dataset.manDel) {
    readCharForm();
    draft.maniobras.splice(+t.dataset.manDel, 1);
    renderCharDialog();
  }
}

function onCharSubmit(e) {
  e.preventDefault();
  readCharForm();
  if (repartoCheck(draft)) return renderCharDialog();
  const { _isNew, ...c } = draft;
  c.maniobras = c.maniobras.filter(m => m.name.trim());
  if (!c.name) c.name = 'Sin nombre';
  if (_isNew) addCharacter(c);
  else state.characters[state.characters.findIndex(x => x.id === c.id)] = c;
  draft = null;
  $('#char-dialog').close();
  commit();
}

/* Cierre de aventura */

function openAdvanceDialog(c) {
  const dlg = $('#advance-dialog');
  dlg.innerHTML = `
    <form method="dialog" class="stack" id="adv-form" data-char="${c.id}">
      <div class="row"><img class="face" src="${faceOf(c)}" style="width:56px;height:56px" alt=""><div><h2 style="margin:0">Cierre de aventura</h2><small>${esc(c.name)} — elige UN ajuste de crecimiento.</small></div></div>
      <div class="card stack">
        <label class="inline"><input type="radio" name="opt" value="attr" checked> <b>Ajustar un Atributo</b> (+1 a uno, −1 a otro, máx. +${ATTR_MAX})</label>
        <div class="row">
          <label>Sube +1 <select name="up">${ATTRS.map(a => `<option value="${a.key}" ${c.attrs[a.key] >= ATTR_MAX ? 'disabled' : ''}>${a.name} (${sign(c.attrs[a.key])})</option>`).join('')}</select></label>
          <label>Baja −1 <select name="down">${ATTRS.map(a => `<option value="${a.key}">${a.name} (${sign(c.attrs[a.key])})</option>`).join('')}</select></label>
        </div>
      </div>
      <div class="card stack">
        <label class="inline"><input type="radio" name="opt" value="aspect"> <b>Cambiar o afinar un Aspecto</b></label>
        <select name="which">${c.aspects.map((a, i) => `<option value="${i}">${esc(a || `Aspecto ${i + 1} (vacío)`)}</option>`).join('')}</select>
        <input name="newAspect" placeholder="Nuevo texto del Aspecto">
      </div>
      <div class="card stack">
        <label class="inline"><input type="radio" name="opt" value="man"> <b>Ganar 1 Maniobra adicional</b></label>
        <select name="cat"><option value="">Personalizada…</option>${MANIOBRAS.map((m, i) => `<option value="${i}">${esc(m.name)} (${m.type})</option>`).join('')}</select>
        <input name="manName" placeholder="Nombre (si es personalizada)">
        <textarea name="manDesc" placeholder="Efecto (si es personalizada)"></textarea>
      </div>
      <div class="warn" id="adv-warn"></div>
      <div class="row end">
        <button type="button" class="btn ghost" id="adv-cancel">Cancelar</button>
        <button type="submit" class="btn">Aplicar</button>
      </div>
    </form>`;
  dlg.showModal();
}

function onAdvanceSubmit(e) {
  e.preventDefault();
  const f = e.target;
  const c = charById(f.dataset.char);
  const opt = f.opt.value;
  const warn = m => ($('#adv-warn').textContent = m);
  if (opt === 'attr') {
    const up = f.up.value, down = f.down.value;
    if (up === down) return warn('Elige dos Atributos distintos.');
    if (c.attrs[up] >= ATTR_MAX) return warn(`${ATTR[up].name} ya está en +${ATTR_MAX}.`);
    if (c.attrs[down] <= -1) return warn(`${ATTR[down].name} no puede bajar más.`);
    c.attrs[up]++; c.attrs[down]--;
    c.reparto = 'libre';
    addLog(`${c.name} evoluciona: ${ATTR[up].name} +1, ${ATTR[down].name} −1`);
  } else if (opt === 'aspect') {
    const txt = f.newAspect.value.trim();
    if (!txt) return warn('Escribe el nuevo Aspecto.');
    c.aspects[+f.which] = txt;
    addLog(`${c.name} afina un Aspecto: «${txt}»`);
  } else {
    const m = f.cat.value === '' ? { name: f.manName.value.trim(), type: 'Táctica', desc: f.manDesc.value.trim() } : { ...MANIOBRAS[f.cat.value] };
    if (!m.name) return warn('Pon nombre a la Maniobra.');
    c.maniobras.push(m);
    addLog(`${c.name} gana la Maniobra «${m.name}»`);
  }
  $('#advance-dialog').close();
  commit();
}

/* ---------- Relojes ---------- */

/* Ajusta la altura de un textarea a su contenido (sin barra de scroll). */
function autoSize(el) {
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 2 + 'px';
}

function renderRelojes() {
  $('#tab-relojes').innerHTML = `
    <div class="toolbar"><h2>Relojes</h2>
      <button class="btn ghost" id="clk-chase">+ Par de persecución (Ruta/Huida + Cerco/Acoso)</button>
    </div>
    <div class="card stack" style="margin-bottom:1em">
      <div class="row">
        <input id="clk-name" placeholder="Nombre: Patrulla en camino, Descifrar la señal…" class="grow" style="min-width:200px">
        <select id="clk-seg"><option value="4">4 segmentos</option><option value="6">6 segmentos</option><option value="8">8 segmentos</option></select>
        <select id="clk-type">${Object.entries(CLOCK_TYPES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select>
      </div>
      <div class="row"><input id="clk-cons" placeholder="Qué ocurre al llenarse (llega el refuerzo, se cierra la vía…)" class="grow"><button class="btn" id="clk-add">Crear reloj</button></div>
      <small>Regla ágil: +1 segmento en 7–9, +2 en 6− si la escena lo exige. Al llenarse, su consecuencia ocurre de inmediato. Pulsa un segmento para marcarlo.</small>
    </div>
    ${state.clocks.length ? `<div class="clock-grid">${state.clocks.map(c => {
      const done = c.filled >= c.segments;
      return `<div class="card clock-card ${done ? 'done' : ''}">
        <textarea class="name" rows="2" data-clock-name="${c.id}">${esc(c.name)}</textarea>
        <span class="clock-type" style="color:${CLOCK_TYPES[c.type]?.color}">${CLOCK_TYPES[c.type]?.label || ''}</span>
        ${clockSVG(c, 150)}
        <div class="row"><button class="icon-btn" data-clock-step="-1" data-id="${c.id}">−</button>
          <span class="clock-count">${c.filled} / ${c.segments}</span>
          <button class="icon-btn" data-clock-step="1" data-id="${c.id}">+</button>
          <button class="icon-btn" data-clock-step="2" data-id="${c.id}" title="+2 (6−)">+2</button></div>
        ${done ? `<div class="boom">¡Completado!</div>` : ''}
        <textarea data-clock-cons="${c.id}" placeholder="Consecuencia al llenarse">${esc(c.consequence)}</textarea>
        <div class="row"><button class="btn ghost tiny" data-clock-reset="${c.id}">Vaciar</button><button class="btn ghost danger tiny" data-clock-del="${c.id}">Borrar</button></div>
      </div>`;
    }).join('')}</div>` : `<div class="empty">No hay Relojes. Usa 4 segmentos para cuentas atrás rápidas y 6 para amenazas de varias escenas.</div>`}`;
  $$('#tab-relojes textarea').forEach(autoSize);
}

/* ---------- Amenazas ---------- */

function renderAmenazas() {
  $('#tab-amenazas').innerHTML = `
    <div class="toolbar"><h2>Amenazas y PNJ</h2><button class="btn ghost" data-goto="aventuras">Aventuras preparadas →</button></div>
    <div class="card stack" style="margin-bottom:1em">
      <small>Los PNJ no tiran dados ni necesitan hoja: concepto, un Reloj y 2–3 consecuencias. Escala con Relojes más rápidos o Estados más duros, no con números.</small>
      <div class="row"><input id="th-name" placeholder="Nombre" class="grow"><input id="th-trait" placeholder="Qué es, qué quiere, por qué es peligroso" class="grow"></div>
      <div class="row">
        <select id="th-clock"><option value="new">Crear reloj nuevo</option><option value="">Sin reloj</option>${state.clocks.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
        <select id="th-seg"><option value="4">4 segmentos</option><option value="6">6 segmentos</option></select>
        <button class="btn" id="th-add">Crear amenaza</button>
      </div>
    </div>
    ${state.threats.length ? `<div class="threat-grid">${state.threats.map(t => {
      const c = clockById(t.clockId);
      return `<div class="card threat" data-threat="${t.id}">
        <div class="threat-head">
          ${t.portrait ? `<img class="face" src="${portraitURL(t.portrait)}" alt="">` : ''}
          <div class="grow"><h3>${esc(t.name)}</h3>${t.trait ? `<small>${esc(t.trait)}</small>` : ''}</div>
          <button class="icon-btn" data-th-reface="${t.id}" title="Otro rostro">🎲</button>
        </div>
        ${c ? `<div class="clock-mini">${clockSVG(c, 46)}<span class="grow">${esc(c.name)}<br><small>${c.filled}/${c.segments}</small></span>
          <button class="icon-btn" data-clock-step="-1" data-id="${c.id}">−</button><button class="icon-btn" data-clock-step="1" data-id="${c.id}">+</button><button class="icon-btn" data-clock-step="2" data-id="${c.id}">+2</button></div>` : ''}
        <label><span><span class="band-pill c">7–9</span> el jugador paga…</span><textarea data-th-field="coste">${esc(t.coste)}</textarea></label>
        <label><span><span class="band-pill f">6−</span> la amenaza…</span><textarea data-th-field="fallo">${esc(t.fallo)}</textarea></label>
        <label>Al llenarse el reloj<textarea data-th-field="full">${esc(t.full)}</textarea></label>
        <div class="row between"><button class="btn ghost tiny" data-th-token="${t.id}">♟ Poner en «${esc(activeBoard().name)}»</button><button class="btn ghost danger tiny" data-th-del="${t.id}">Borrar</button></div>
      </div>`;
    }).join('')}</div>` : '<div class="empty">Sin amenazas. Crea una o carga una aventura desde Inicio.</div>'}`;
}

/* ---------- Reglas ---------- */

let manualQuery = '';       // búsqueda en el manual (no se persiste)

function renderReglas() {
  const manual = state.ui.rules === 'manual';
  $('#tab-reglas').innerHTML = `
    <div class="toolbar">
      <h2>Reglas</h2>
      <div class="seg rules-seg">
        <button class="${manual ? '' : 'active'}" data-rules="quick">⚡ Hoja rápida</button>
        <button class="${manual ? 'active' : ''}" data-rules="manual">📚 Manual y aventuras</button>
      </div>
    </div>
    ${manual ? manualHTML() : quickRefHTML()}`;
  if (manual) highlightManual();
}

/* ---------- Manual completo (manual.js se genera desde docs/manual.md) ---------- */

const manualSection = () => MANUAL.find(m => m.id === state.ui.manual) || MANUAL[0];

function manualHTML() {
  const sec = manualSection();
  const q = manualQuery.trim().toLowerCase();
  const hits = m => (q ? m.text.split(q).length - 1 : 0);
  const visible = q ? MANUAL.filter(hits) : MANUAL;
  const groups = [...new Set(MANUAL.map(m => m.group))];
  const i = MANUAL.indexOf(sec), prev = MANUAL[i - 1], next = MANUAL[i + 1];
  return `<div class="manual">
    <nav class="man-nav">
      <input type="search" id="man-q" placeholder="🔍 Buscar: Impulso, Relojes, persecución…" value="${esc(manualQuery)}">
      ${q ? `<small class="muted">${visible.length ? `${visible.length} secciones con «${esc(manualQuery)}»` : 'Sin resultados'}</small>` : ''}
      <select id="man-sel" aria-label="Sección del manual">
        ${groups.map(g => `<optgroup label="${esc(g)}">${MANUAL.filter(m => m.group === g).map(m => `<option value="${m.id}" ${m === sec ? 'selected' : ''}>${esc(m.title)}${q && hits(m) ? ` (${hits(m)})` : ''}</option>`).join('')}</optgroup>`).join('')}
      </select>
      <div class="man-list">
        ${groups.map(g => {
          const items = visible.filter(m => m.group === g);
          return items.length ? `<div class="sec-title">${esc(g)}</div>${items.map(m => `<button class="${m === sec ? 'active' : ''}" data-man="${m.id}">${esc(m.title)}${q ? `<span class="badge">${hits(m)}</span>` : ''}</button>`).join('')}` : '';
        }).join('')}
      </div>
    </nav>
    <article class="card man-body" id="man-body">
      <div class="sec-title">${esc(sec.group)}</div>
      <h2>${esc(sec.title)}</h2>
      ${sec.html}
      <div class="man-pager">
        ${prev ? `<button class="btn ghost" data-man="${prev.id}">← ${esc(prev.title)}</button>` : '<span></span>'}
        ${next ? `<button class="btn ghost" data-man="${next.id}">${esc(next.title)} →</button>` : '<span></span>'}
      </div>
    </article>
  </div>`;
}

/* Resalta la búsqueda dentro de la sección abierta. */
function highlightManual() {
  const q = manualQuery.trim();
  const body = $('#man-body');
  if (!q || !body) return;
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (re.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    const span = document.createElement('span');
    span.innerHTML = esc(n.nodeValue).replace(new RegExp(re.source, 'gi'), m => `<mark>${m}</mark>`);
    n.replaceWith(...span.childNodes);
  });
}

function openManual(id) {
  state.tab = 'reglas';
  state.ui.rules = 'manual';
  if (id) state.ui.manual = id;
  commit();
  window.scrollTo(0, 0);
}

/* Hoja rápida: el orden en que ocurren las cosas en la mesa, resumido de docs/manual.md. */
function quickRefHTML() {
  const mods = [-2, -1, 0, 1, 2, 3, 4, 5, 6];
  const max = Math.max(...Object.values(SUMS));
  const more = (id, label = 'Leer más en el manual') => `<button class="linklike qr-more" data-man="${id}">${label} →</button>`;
  return `
    <section class="qr-hero card">
      <div class="sec-title">La regla en una línea</div>
      <div class="qr-formula">
        <span class="qr-tok dice">🎲🎲 <b>2d6</b></span><i>+</i>
        <span class="qr-tok">Atributo <small>−1 a +3</small></span><i>+</i>
        <span class="qr-tok good">Aspecto <small>+1, máx. 1</small></span><i>−</i>
        <span class="qr-tok bad">Estados <small>−1 cada uno</small></span>
      </div>
      <div class="qr-bands">
        <div class="qr-band l"><b class="n">10+</b><span>Éxito limpio</span><small>Lo consigues sin complicaciones.</small></div>
        <div class="qr-band c"><b class="n">7–9</b><span>Éxito con coste</span><small>Lo consigues, pero pagas un precio.</small></div>
        <div class="qr-band f"><b class="n">6−</b><span>Giro duro</span><small>Sale mal y la escena empeora. Ganas <b>+1 Impulso</b>.</small></div>
      </div>
      <p class="qr-note">Siempre tira quien actúa: <b>la amenaza nunca tira dados</b>. Si no hay riesgo, no se tira; simplemente ocurre.</p>
    </section>

    <div class="section-head"><h2>Un turno, paso a paso</h2>${more('modulo-1')}</div>
    <ol class="qr-steps">
      <li><b>La DJ describe</b> dónde estáis, qué veis y qué presión hay.</li>
      <li><b>Dices qué quieres y cómo lo haces.</b> Si es seguro, ocurre sin tirar.</li>
      <li><b>Eliges el Atributo</b> que encaja con <i>cómo</i> lo haces.</li>
      <li><b>Tiras</b> 2d6 + Atributo. +1 si un Aspecto ayuda; −1 por cada Estado que estorbe.</li>
      <li><b>¿Gastas Impulso?</b> Tras ver los dados y antes de fijar: +2 o activar una Maniobra.</li>
      <li><b>Se aplica el resultado</b> y la escena cambia: se abre un camino, llega un coste o avanza un Reloj.</li>
    </ol>

    <div class="qr-attrs">${ATTRS.map(a => `<div class="card"><b>${a.full}</b><small>${a.hint}.</small></div>`).join('')}</div>

    <div class="section-head"><h2>Tus recursos</h2>${more('modulo-2')}</div>
    <div class="qr-grid">
      <div class="card">
        <h3>✨ Impulso</h3>
        <p class="muted">Tu reserva táctica. Máximo <b>3</b> (4 en tono heroico); empiezas cada escena o sesión con <b>1</b>.</p>
        <div class="qr-2col">
          <div><div class="sec-title">Lo ganas</div><ul><li>Al sacar <b>6−</b>.</li><li>Cuando un Aspecto te <b>complica</b>.</li></ul></div>
          <div><div class="sec-title">Lo gastas (1)</div><ul><li><b>+2</b> a la tirada: 7–9 → 10+, 6− → 7–9.</li><li>Activar una <b>Maniobra</b>.</li></ul></div>
        </div>
      </div>
      <div class="card">
        <h3>🎭 Aspectos</h3>
        <p class="muted">Dos frases de doble filo sobre quién eres.</p>
        <ul>
          <li><b>A favor:</b> +1 a la tirada si encaja claro. Solo uno por tirada.</li>
          <li><b>En contra:</b> si te meten en un lío, ganas +1 Impulso.</li>
        </ul>
        <p class="qr-eg">«Reflejos eléctricos bajo lluvia de plomo»: ayuda a esquivar, estorba cuando toca ir con calma.</p>
      </div>
      <div class="card">
        <h3>🌀 Estados <small>−1 cuando chocan con lo que haces</small></h3>
        <dl class="qr-states">${ESTADOS.map(e => `<dt>${esc(estadoName(e.key))}</dt><dd>${esc(e.hint.replace(/^−1 /, ''))}</dd>`).join('')}</dl>
        <p class="muted">Se quitan respirando en una escena segura o dedicando una acción a recuperarte.</p>
      </div>
      <div class="card">
        <h3>🩸 Heridas <span class="qr-boxes">□□□</span></h3>
        <ul>
          <li>Cada Herida marca <b>1 casilla</b>, a menudo con un Estado.</li>
          <li><b>3 casillas</b> (4 en perfiles resistentes). Llenas: <b>fuera de combate o en peligro crítico</b>.</li>
          <li>Se curan con atención médica o mágica, o con descanso largo.</li>
        </ul>
      </div>
      <div class="card">
        <h3>⚔️ Maniobras</h3>
        <ul>
          <li>Acciones especiales: tácticas, defensivas, de apoyo o de poder.</li>
          <li>Empiezas con <b>1</b>; se activan gastando 1 Impulso.</li>
          <li>No suman +2 salvo que lo digan.</li>
        </ul>
      </div>
      <div class="card">
        <h3>📈 Al cerrar una aventura</h3>
        <p class="muted">Elige <b>una</b> opción:</p>
        <ul>
          <li>Ajustar un Atributo: +1 a uno y −1 a otro (máx. +3).</li>
          <li>Cambiar o afinar un Aspecto.</li>
          <li>Ganar 1 Maniobra.</li>
        </ul>
      </div>
    </div>

    <div class="section-head"><h2>Para la Dirección de Juego</h2>${more('modulo-4')}</div>
    <div class="qr-grid">
      <div class="card">
        <h3>🎯 Cuándo pedir tirada</h3>
        <ul>
          <li><b>Sí:</b> hay riesgo, oposición, prisa o algo que puede torcerse.</li>
          <li><b>No:</b> es seguro o evidente. Deja que el personaje brille.</li>
          <li>Nombra el Atributo y el Aspecto <i>antes</i> de tirar.</li>
        </ul>
      </div>
      <div class="card">
        <h3>💸 Qué cobrar en un 7–9</h3>
        <p class="muted">Elige uno que duela o cambie el terreno:</p>
        <div class="chips qr-costs"><span class="chip">Complicación</span><span class="chip">Estado</span><span class="chip">Herida</span><span class="chip">Tiempo o recurso</span><span class="chip">+1 a un Reloj</span></div>
        <p class="muted">En un <b>6−</b>: la amenaza actúa, entra un problema nuevo o +2 a un Reloj.</p>
      </div>
      <div class="card">
        <h3>⏱️ Relojes</h3>
        <ul>
          <li><b>4 segmentos:</b> cuenta atrás rápida. <b>6:</b> amenaza de varias escenas.</li>
          <li>Avanzan <b>+1</b> en 7–9 y <b>+2</b> en 6− si la escena lo pide.</li>
          <li>Lleno: la consecuencia ocurre <b>ya</b> (llegan refuerzos, se cierra la salida, aparece la pista).</li>
        </ul>
        ${more('modulo-3')}
      </div>
      <div class="card">
        <h3>🏃 Persecuciones y frentes divididos</h3>
        <ul>
          <li>Rondas cortas: 1 tirada por grupo en un escenario, luego en el otro.</li>
          <li>Dos Relojes: <b>Ruta/Huida</b> (vosotros) contra <b>Cerco/Acoso</b> (ellos).</li>
          <li>Agilidad para saltar, Fuerza para aguantar, Intelecto para atajar, Presencia para coordinar.</li>
          <li>Un grupo adelantado puede abrir atajos o ayudar al otro.</li>
        </ul>
      </div>
      <div class="card">
        <h3>💀 Amenazas sin ficha</h3>
        <ul>
          <li>Un rasgo, un Reloj (4 o 6) y 2–3 consecuencias para 7–9, 6− y Reloj lleno.</li>
          <li>Para hacerla más dura: Relojes más rápidos y Estados peores, no más números.</li>
        </ul>
      </div>
      <div class="card">
        <h3>🔍 Investigación sin atascos</h3>
        <ul>
          <li>Una pista clave nunca se pierde por una mala tirada.</li>
          <li>En 7–9 la consiguen dejando rastro; en 6− la consiguen y algo sale mal.</li>
          <li>Combina un Reloj de <b>Alerta (4)</b> con otro de <b>Pista (4–6)</b>.</li>
        </ul>
      </div>
    </div>

    <details class="card qr-odds">
      <summary><b>📊 Probabilidades</b> <small class="muted">— el 7 es el resultado más probable (16,7 %)</small></summary>
      <div class="qr-2col">
        <div class="hist">${Object.entries(SUMS).map(([n, c]) => {
          const b = bandOf(+n);
          return `<div><span style="height:${(c / max) * 70}px;background:var(--${b === 'limpio' ? 'ok' : b === 'coste' ? 'cost' : 'fail'})"></span>${n}</div>`;
        }).join('')}</div>
        <table><thead><tr><th>Mod.</th><th>6−</th><th>7–9</th><th>10+</th></tr></thead><tbody>
          ${mods.map(m => { const o = odds(m); return `<tr><td>${sign(m)}</td><td class="f">${pct(o.fallo)}</td><td class="c">${pct(o.coste)}</td><td class="l">${pct(o.limpio)}</td></tr>`; }).join('')}
        </tbody></table>
      </div>
    </details>`;
}

/* ---------- Direcciones navegables (#mapa, #dados, #relojes…) ----------
   Cada pantalla tiene su dirección: se puede enlazar, guardar en favoritos y
   usar «atrás» y «adelante» del navegador.
     #mapa[/<escenario>]  la Mesa (alias #mesa)       #dados        panel de dados
     #narrador            la Mesa con el narrador IA abierto
     #aventuras · #personajes[/<nombre>] · #relojes · #amenazas
     #reglas (hoja rápida) · #reglas/manual[/<sección>]
   La dirección se calcula del estado (routeOf) y se escribe al pintar (syncRoute);
   al abrir un enlace o ir atrás se aplica al estado (applyRoute). */
const ROUTE_TABS = { mapa: 'mesa', mesa: 'mesa', aventuras: 'aventuras', personajes: 'personajes', relojes: 'relojes', amenazas: 'amenazas', reglas: 'reglas' };
let diceFocus = false;       // se llegó por #dados (en pantallas grandes el panel ya está a la vista)
let charFocus = '';          // personaje enlazado con #personajes/<nombre>
let routeReplace = true;     // la próxima dirección sustituye a la actual en vez de añadirse al historial
let routeTab = null;         // pantalla de la última dirección escrita

/* Nombre para la dirección; si dos escenarios se llaman igual, el segundo lleva -2, etc. */
function boardSlug(b) {
  const slug = fileSlug(b.name), same = state.boards.filter(x => fileSlug(x.name) === slug);
  return same.length > 1 && same.indexOf(b) > 0 ? `${slug}-${same.indexOf(b) + 1}` : slug;
}

function routeOf() {
  if (diceOpen || diceFocus) return 'dados';
  if (state.tab === 'mesa' && (state.ui.ai || state.ui.drawer === 'narrador')) return 'narrador';
  if (state.tab === 'mesa') return 'mapa/' + boardSlug(activeBoard());
  if (state.tab === 'reglas') return state.ui.rules === 'manual' ? 'reglas/manual/' + manualSection().id : 'reglas';
  if (state.tab === 'personajes' && charFocus) return 'personajes/' + charFocus;
  return state.tab;
}

function syncRoute() {
  if (PLAYER) return;
  // Al cambiar de pantalla, escenario o sección se olvidan los enlaces a un personaje o a los dados
  const key = [state.tab, state.activeBoard, state.ui.rules, state.ui.manual].join('|');
  if (routeTab !== null && routeTab !== key) { diceFocus = false; charFocus = ''; }
  routeTab = key;
  const want = '#' + routeOf();
  if (decodeURIComponent(location.hash) === want) { routeReplace = false; return; }
  history[routeReplace ? 'replaceState' : 'pushState'](null, '', want);
  routeReplace = false;
}

function applyRoute(hash) {
  const [head = '', ...rest] = decodeURIComponent(hash.replace(/^#\/?/, '')).split('/').filter(Boolean);
  routeReplace = true;
  diceFocus = false;
  charFocus = '';
  if (head === 'dados') {
    if (isCompact()) { diceOpen = true; sheetOpen = false; }
    else {
      state.ui.dice = true;
      diceFocus = true;
      requestAnimationFrame(() => { const p = $('#dice-panel'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); });
    }
    routeTab = [state.tab, state.activeBoard, state.ui.rules, state.ui.manual].join('|');
    return;
  }
  if (head === 'narrador') {
    state.tab = 'mesa';
    state.ui.ai = true;
    routeTab = [state.tab, state.activeBoard, state.ui.rules, state.ui.manual].join('|');
    return;
  }
  const tab = ROUTE_TABS[head];
  if (!tab) return;
  diceOpen = false;
  state.tab = tab;
  if (tab === 'mesa') state.ui.ai = false;   // #mapa es la mesa sin el narrador; #narrador, con él
  if (tab === 'mesa' && rest[0]) {
    const b = state.boards.find(x => boardSlug(x) === rest[0]);
    if (b && b.id !== state.activeBoard) { state.activeBoard = b.id; clearSel(); pendingFit = true; }
  } else if (tab === 'reglas') {
    state.ui.rules = rest[0] === 'manual' ? 'manual' : 'quick';
    if (rest[1] && MANUAL.some(m => m.id === rest[1])) state.ui.manual = rest[1];
  } else if (tab === 'personajes' && rest[0]) {
    const c = state.characters.find(x => fileSlug(x.name) === rest[0]);
    if (c) {
      charFocus = rest[0];
      requestAnimationFrame(() => { const el = $(`#tab-personajes [data-char="${c.id}"]`); if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('flash'); } });
    }
  }
  routeTab = [state.tab, state.activeBoard, state.ui.rules, state.ui.manual].join('|');
}

/* =========================================================
   Eventos
   ========================================================= */

function bindReglas() {
  const tab = $('#tab-reglas');
  tab.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.rules) { state.ui.rules = t.dataset.rules; commit(); }
    else if (t.dataset.man) {
      state.ui.manual = t.dataset.man;
      commit();
      $('#man-body')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  tab.addEventListener('change', e => {
    if (e.target.id !== 'man-sel') return;
    state.ui.manual = e.target.value;
    commit();
  });
  // La búsqueda filtra sin perder el foco del campo
  let timer = null;
  tab.addEventListener('input', e => {
    if (e.target.id !== 'man-q') return;
    manualQuery = e.target.value;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const q = manualQuery.trim().toLowerCase();
      // Si la sección abierta no contiene lo buscado, salta a la primera que sí
      if (q && !manualSection().text.includes(q)) {
        const first = MANUAL.find(m => m.text.includes(q));
        if (first) state.ui.manual = first.id;
      }
      const pos = e.target.selectionStart;
      renderReglas();
      const input = $('#man-q');
      input.focus();
      input.setSelectionRange(pos, pos);
    }, 250);
  });
}

function closePopovers(except) {
  ['#skin-pop', '#menu-pop'].forEach(s => { if (s !== except) $(s).hidden = true; });
}

function bind() {
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    state.tab = b.dataset.tab;
    sheetOpen = false;
    commit();
    window.scrollTo(0, 0);
  });

  /* Estilo y menú */
  $('#btn-skin').addEventListener('click', e => {
    e.stopPropagation();
    const pop = $('#skin-pop');
    closePopovers('#skin-pop');
    pop.hidden = !pop.hidden;
    if (!pop.hidden) renderSkinPop();
  });
  $('#skin-pop').addEventListener('click', e => {
    e.stopPropagation();
    const b = e.target.closest('[data-skin]');
    if (!b) return;
    state.skin = b.dataset.skin;
    state.tono = skinById(state.skin).tono;
    commit();
  });
  $('#btn-menu').addEventListener('click', e => {
    e.stopPropagation();
    closePopovers('#menu-pop');
    $('#menu-pop').hidden = !$('#menu-pop').hidden;
  });
  $('#btn-options').addEventListener('click', openOptions);
  const od = $('#options-dialog');
  ['click', 'change'].forEach(ev => od.addEventListener(ev, onOptionsEvent));
  document.addEventListener('click', e => { if (e.target.closest('[data-options]')) openOptions(); });
  $('#btn-dice').addEventListener('click', () => {
    if (isCompact()) return setDiceOpen(!diceOpen);
    state.ui.dice = !state.ui.dice;
    commit();
  });
  $('#fab-dice').addEventListener('click', () => setDiceOpen(true));
  $('#dice-close').addEventListener('click', () => setDiceOpen(false));
  $('#dice-backdrop').addEventListener('click', () => { sheetOpen = false; setDiceOpen(false); });

  /* Al girar o redimensionar la pantalla, el tablero vuelve a encajar */
  let lastW = innerWidth, resizeTimer = null;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (innerWidth === lastW) return;
      lastW = innerWidth;
      if (!isCompact() && diceOpen) diceOpen = false;
      renderChrome();
      pendingFit = true;
      if (state.tab === 'mesa') renderMesa();
    }, 200);
  });

  /* Tirador */
  $('#roller').addEventListener('input', e => {
    const r = state.roller;
    if (e.target.id === 'r-mod') r.mod = Number(e.target.value) || 0;
    else if (e.target.id === 'r-attrval') r.attrVal = Number(e.target.value) || 0;
    else return;
    save(); updateOdds();
  });
  $('#roller').addEventListener('click', e => {
    const r = state.roller;
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.who !== undefined) {
      r.charId = t.dataset.who; r.aspect = ''; r.estados = [];
      save(); renderRoller();
      if (state.tab === 'mesa') renderMesa();
    } else if (t.dataset.attr) { r.attr = t.dataset.attr; save(); renderRoller(); }
    else if (t.dataset.raspect !== undefined) {
      r.aspect = String(r.aspect) === t.dataset.raspect ? '' : t.dataset.raspect;
      save(); renderRoller();
    } else if (t.dataset.rest) {
      r.estados = r.estados.includes(t.dataset.rest) ? r.estados.filter(k => k !== t.dataset.rest) : [...r.estados, t.dataset.rest];
      save(); renderRoller();
    } else if (t.id === 'r-roll') doRoll();
  });
  $('#result').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.act) onResultAction(t.dataset.act, t);
    else if (t.dataset.consEstado) {
      const c = charById(current?.charId);
      if (c) { toggleEstado(c, t.dataset.consEstado); commit(); }
    }
  });
  $('#btn-clear-log').addEventListener('click', () => { state.log = []; commit(); });

  /* Clics globales: navegación, relojes, aventuras, cierre de menús */
  document.addEventListener('click', e => {
    if (!e.target.closest('.pop-wrap')) closePopovers();
    const seg = e.target.closest('.clock-svg path[data-seg]');
    if (seg) {
      const id = seg.closest('.clock-svg').dataset.clock;
      const c = clockById(id);
      const v = +seg.dataset.seg + 1;
      setClock(id, c.filled === v ? v - 1 : v);
      return commit();
    }
    const t = e.target.closest('[data-clock-step],[data-goto],[data-scroll],[data-adventure],[data-scene],[data-open-layout],[data-new-scene],[data-manual]');
    if (!t) return;
    const d = t.dataset;
    if (d.clockStep) { advanceClock(d.id, Number(d.clockStep)); commit(); }
    else if (d.goto) { state.tab = d.goto; commit(); window.scrollTo(0, 0); }
    else if (d.scroll) $('#' + d.scroll)?.scrollIntoView({ behavior: 'smooth' });
    else if (d.adventure) startAdventure(d.adventure);
    else if (d.scene) addScene(d.scene);
    else if (d.openLayout) openLayoutAsBoard(d.openLayout);
    else if (d.newScene !== undefined) openSceneDialog(d.newScene || undefined);
    else if (d.manual !== undefined) openManual(d.manual);
  });

  /* Mesa */
  const mesa = $('#tab-mesa');
  // Reencaja el mapa cuando cambia el espacio disponible (panel, giro, barra de selección…)
  let fitTimer = null;
  new ResizeObserver(() => {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(() => { if (state.tab === 'mesa') renderMesa(); }, 120);
  }).observe(mesa);
  mesa.addEventListener('pointerdown', onBoardPointerDown);
  mesa.addEventListener('pointerdown', onAiPointer);
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, onAiPointer));
  // Mantener pulsado un retrato del grupo abre la hoja de ese personaje
  mesa.addEventListener('pointerdown', e => {
    const chip = e.target.closest('.pc-chip');
    if (!chip) return;
    clearTimeout(pcHold);
    pcHeld = false;
    pcHold = setTimeout(() => {
      const c = charById(chip.dataset.pc);
      if (c) { pcHeld = true; location.hash = '#personajes/' + fileSlug(c.name); }
    }, 550);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => mesa.addEventListener(ev, () => clearTimeout(pcHold)));
  mesa.addEventListener('dblclick', e => {
    const c = charById(e.target.closest('.pc-chip')?.dataset.pc);
    if (c) location.hash = '#personajes/' + fileSlug(c.name);
  });
  // Mover y soltar se escuchan en toda la ventana: un dedo puede salir de la pantalla durante un pellizco
  addEventListener('pointermove', onBoardPointerMove);
  addEventListener('pointerup', onBoardPointerUp);
  addEventListener('pointercancel', onBoardPointerUp);
  // Botón derecho: menú de la ficha o de la casilla; durante la colocación, termina de colocar
  mesa.addEventListener('contextmenu', e => {
    if (!e.target.closest('#board-wrap')) return;
    e.preventDefault();
    clearTimeout(longPress);
    drag = null;
    if (PLAYER) return;
    if (placing) { placing = null; return renderMesa(); }
    if (tool === 'build') return setTool('select');
    const tokEl = e.target.closest('.token');
    openCtx(e.clientX, e.clientY, tokEl ? tokEl.dataset.token : null, boardPoint(e));
  });
  // Arrastrar imágenes desde el ordenador al mapa: se añaden a «Mis imágenes» y se colocan ahí
  mesa.addEventListener('dragover', e => {
    if (!e.target.closest('#board-wrap') || ![...e.dataTransfer.types].includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  mesa.addEventListener('drop', e => {
    if (!e.target.closest('#board-wrap') || !e.dataTransfer.files.length) return;
    e.preventDefault();
    const b = activeBoard(), p = boardPoint(e);
    addAssets([...e.dataTransfer.files]).then(added => {
      if (!added.length) return toast('Solo se pueden soltar imágenes.', true);
      const ids = added.map((a, i) => {
        pushRecent('img:' + a.id);
        return addElement(b, findEl('img:' + a.id), snapV(p.x - 0.5 + i), snapV(p.y - 0.5)).id;
      });
      selectIds(ids);
      toast(`${added.length === 1 ? 'Imagen añadida' : added.length + ' imágenes añadidas'} al mapa y a «Mis imágenes».`);
      commit();
    });
  });
  // Rueda: zoom hacia el puntero
  mesa.addEventListener('wheel', e => {
    if (!e.target.closest('#board-wrap')) return;
    e.preventDefault();
    const from = zoomQueued ? zoomQueued[0] : state.ui.zoomMul || 1;
    queueZoom(from * Math.exp(-clamp(e.deltaY, -120, 120) * 0.0025), e.clientX, e.clientY);
  }, { passive: false });
  document.addEventListener('pointerdown', e => { if (ctxFor && !e.target.closest('#ctx')) closeCtx(); }, true);
  mesa.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (onAiClick(e)) return;
    const d = t.dataset;
    const b = activeBoard();
    const tok = b.tokens.find(x => x.id === selectedToken);
    const c = tok?.charId ? charById(tok.charId) : null;

    if (d.board) { state.activeBoard = d.board; clearSel(); pendingFit = true; }
    else if (d.pc) {
      if (pcHeld) { pcHeld = false; return; }
      state.roller = { ...state.roller, charId: d.pc, aspect: '', estados: [] };
      if (state.ui.ai) aiSpeaker = d.pc;
      const pt = b.tokens.find(x => x.charId === d.pc);
      selectedToken = pt ? pt.id : null;
      if (pt) state.ui.drawer = 'fichas';
    } else if (d.drawer) { state.ui.drawer = d.drawer; if (isCompact()) sheetOpen = true; }
    else if (d.sheet) return setSheet(true, d.sheet);
    else if (d.diceOpen !== undefined) return setDiceOpen(true);
    else if (d.sheetClose !== undefined) return setSheet(false);
    else if (d.names !== undefined) state.ui.names = !state.ui.names;
    else if (d.zoom) return setZoom(d.zoom === 'fit' ? 1 : (state.ui.zoomMul || 1) * (d.zoom === 'in' ? 1.5 : 1 / 1.5));
    else if (d.tool) return setTool(d.tool);
    else if (d.build) { state.ui.build = d.build; toast(BUILD_HINTS[d.build]); }
    else if (d.fogMode) state.ui.fogMode = d.fogMode;
    else if (d.gen) return generateMap(d.gen);
    else if (t.id === 'b-export') return exportBoard(b);
    else if (t.id === 'b-png') {
      choiceBox('¿Qué versión del mapa?', [['dj', 'Completa (DJ)'], ['pj', 'Como la ven los jugadores']]).then(v => {
        if (!v) return;
        toast('Preparando la imagen…');
        boardPNG(b, v === 'pj').then(blob => downloadFile(`mapa-${fileSlug(b.name)}${v === 'pj' ? '-jugadores' : ''}.png`, blob));
      });
      return;
    }
    else if (d.fog) {
      if (d.fog === 'off') { b.fog = { on: false, open: {} }; tool = 'select'; toast('Niebla quitada de este escenario.'); }
      else if (d.fog === 'none') b.fog.open = {};
      else { b.fog.open = {}; for (let x = 0; x < b.cols; x++) for (let y = 0; y < b.rows; y++) b.fog.open[x + ',' + y] = 1; }
    } else if (d.playerView !== undefined) {
      const w = open(location.pathname + '?vista=jugadores', 'sd2d6-jugadores');
      if (!w) toast('El navegador ha bloqueado la ventana: permite las ventanas emergentes para esta web.', true);
      else toast('Vista de jugadores abierta: llévala a la tele o al proyector. Se actualiza sola.');
      return;
    } else if (d.fullscreen !== undefined) {
      if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
      return;
    }
    else if (d.buildDone !== undefined) return setTool('select');
    else if (d.snap !== undefined) { state.ui.snap = !snapOn(); toast(snapOn() ? 'Ajuste a la rejilla activado.' : 'Posición libre: se mueve en cuartos de casilla.'); }
    else if (d.undo !== undefined) return undo();
    else if (d.redo !== undefined) return undo(true);
    else if (d.placeDone !== undefined) { placing = null; return renderMesa(); }
    else if (d.placeCenter !== undefined) { const el = findEl(placing); const tk = el && addElementCentered(b, el); if (tk) selectIds([tk.id]); }
    else if (d.multi) { multiAction(b, d.multi); if (['copy', 'save'].includes(d.multi)) return renderMesa(); }
    else if (d.fav) { const f = state.ui.favs || []; state.ui.favs = f.includes(d.fav) ? f.filter(x => x !== d.fav) : [...f, d.fav]; }
    else if (d.setDel) {
      const st = (state.sets || []).find(x => x.id === d.setDel);
      confirmBox(`¿Borrar el conjunto «${st.name}» de la biblioteca? Lo ya colocado en los mapas no cambia.`).then(ok => {
        if (!ok) return;
        state.sets = state.sets.filter(x => x !== st);
        commit();
      });
      return;
    } else if (t.id === 'emoji-add') {
      const v = $('#emoji-in').value.trim();
      if (!v) return toast('Escribe o pega un emoji.', true);
      const ch = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(v)][0].segment : [...v][0];
      if (isCompact()) sheetOpen = false;
      placing = 'emoji:' + ch; tool = 'select'; measure = null;
      pushRecent(placing);
    }
    else if (d.selCtx !== undefined && tok) {
      const el = $(`#board [data-token="${tok.id}"]`), r = (el || t).getBoundingClientRect();
      return openCtx(r.right + 6, r.top, tok.id, { x: tok.x, y: tok.y });
    }
 else if (t.id === 'b-new') return openSceneDialog();
    else if (t.id === 'b-blank') {
      const nb = newBoard(`Escenario ${state.boards.length + 1}`);
      state.boards.push(nb); state.activeBoard = nb.id; state.ui.drawer = 'escenario'; pendingFit = true;
    } else if (d.setTint) { b.tint = d.setTint; b.bg = ''; }
    else if (d.applyLayout) {
      applyLayout(b, d.applyLayout);
      if (/^Escen/.test(b.name)) b.name = LAYOUTS[d.applyLayout].name;
      toast(`Plano añadido: ${LAYOUTS[d.applyLayout].name}. Todo se puede mover, estirar o quitar.`);
    } else if (t.id === 'b-clear-items') {
      confirmBox(`¿Quitar todos los elementos y fichas de «${b.name}»?`).then(ok => {
        if (!ok) return;
        b.tokens = [];
        selectedToken = null;
        commit();
      });
      return;
    } else if (t.id === 'b-bg-clear') b.bg = '';
    else if (d.bg) {
      const st = 0.1;
      if (d.bg === 'rows') b.rows = clamp(Math.round(b.cols * b.bgH / b.bgW), 4, 80);
      else if (d.bg === 'reset') Object.assign(b, { bgS: 1, bgX: 0, bgY: 0 });
      else if (d.bg[0] === 'x') b.bgX = Math.round(((b.bgX || 0) + (d.bg[1] === '+' ? st : -st)) * 100) / 100;
      else b.bgY = Math.round(((b.bgY || 0) + (d.bg[1] === '+' ? st : -st)) * 100) / 100;
    } else if (d.assetDel) {
      const a = (state.assets || []).find(x => x.id === d.assetDel);
      const used = state.boards.reduce((n, x) => n + x.tokens.filter(tk => tk.img === a.id).length, 0);
      confirmBox(`¿Borrar la imagen «${a.name}»?${used ? ` También se quitarán las ${used} fichas que la usan.` : ''}`).then(ok => {
        if (!ok) return;
        state.assets = state.assets.filter(x => x !== a);
        state.boards.forEach(x => (x.tokens = x.tokens.filter(tk => tk.img !== a.id)));
        commit();
      });
      return;
    }
    else if (t.id === 'b-del') {
      confirmBox(`¿Borrar el escenario «${b.name}» y sus fichas?`).then(ok => {
        if (!ok) return;
        state.boards = state.boards.filter(x => x.id !== b.id);
        state.activeBoard = state.boards[0].id;
        commit();
      });
      return;
    } else if (d.addChar) addCharToBoard(charById(d.addChar), b);
    else if (t.id === 'tk-bring') {
      state.characters.forEach(ch => { if (!b.tokens.some(x => x.charId === ch.id)) addCharToBoard(ch, b); });
      toast(`El grupo está ahora en «${b.name}».`);
    } else if (d.addThreat) {
      const th = state.threats.find(x => x.id === d.addThreat);
      b.tokens.push(threatToken(th, b));
    } else if (t.id === 'tk-add') {
      const kind = $('#tk-kind').value;
      const label = $('#tk-label').value.trim() || (kind === 'marker' ? 'Objeto' : kind === 'ally' ? 'Aliado' : 'PNJ');
      const portrait = kind !== 'marker' && $('#tk-face').checked ? randomPortrait(state.tono) : null;
      b.tokens.push({ id: uid(), label, kind, color: $('#tk-color').value, portrait, size: 1, ...freeCellCenter(b) });
    } else if (d.el) {
      const e = findEl(d.el);
      if (!e) return;
      if (isCompact()) sheetOpen = false;
      pushRecent(e.id);
      if (addAt) {
        // «Añadir aquí…» desde el menú contextual: va directo a esa casilla
        if (e.set) placeSet(b, e.set, addAt.x, addAt.y);
        else selectIds([addElement(b, e, addAt.x, addAt.y).id]);
        addAt = null;
      } else {
        // Modo colocación: cada clic en el tablero pone uno (en suelos y muros, arrastrar dibuja)
        placing = e.id;
        tool = 'select';
        measure = null;
      }
    } else if (d.libGenre !== undefined) state.ui.libGenre = d.libGenre;
    else if (d.libSide) state.ui.side = d.libSide;
    else if (d.addUnit || d.addProp) {
      const kit = KITS[state.ui.kit] || KITS[kitForTono(state.tono)];
      const side = state.ui.side === 'a' ? 'a' : 'b';
      const tok = d.addUnit ? unitToken(kit, kit.units.find(u => u.id === d.addUnit), side) : propToken(kit.props.find(p => p.id === d.addProp));
      b.tokens.push({ ...tok, ...freeCell(b, null, tok.size) });
      selectedToken = tok.id;
    } else if (d.selMore !== undefined) {
      if (isCompact()) return setSheet(true, 'fichas');
      state.ui.drawer = 'fichas';
      renderMesa();
      return $('#tab-mesa .drawer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (d.selectToken) selectedToken = d.selectToken;
    else if (d.tkEstado && c) toggleEstado(c, d.tkEstado);
    else if (d.tk) {
      const a = d.tk;
      if (a === 'deselect') clearSel();
      else if (a === 'remove') { b.tokens = b.tokens.filter(x => x.id !== tok.id); selectedToken = null; }
      else if (a === 'imp+' && c) gainImpulso(c, 1);
      else if (a === 'imp-' && c) c.impulso = Math.max(0, c.impulso - 1);
      else if (a === 'her+' && c) addWound(c, 1);
      else if (a === 'her-' && c) addWound(c, -1);
      else if (a === 'roll' && c) { state.roller = { ...state.roller, charId: c.id, aspect: '', estados: [] }; save(); renderRoller(); doRoll(); }
      else if (a === 'reface' && tok) tok.portrait = randomPortrait(state.tono, tok.portrait?.species);
      else if (a === 'noface' && tok) tok.portrait = null;
      else if (a === 'rot' && tok && tok.tile) {
        [tok.w, tok.h] = [tH(tok), tW(tok)];
        tok.x = clamp(tok.x, 0, b.cols - tW(tok));
        tok.y = clamp(tok.y, 0, b.rows - tH(tok));
      } else if (a === 'rot' && tok) tok.rot = ((tok.rot || 0) + 45) % 360;
      else if (a === 'dup' && tok) selectedToken = duplicateToken(b, tok).id;
    } else return;
    commit();
  });
  mesa.addEventListener('change', e => {
    const b = activeBoard();
    const t = e.target;
    const tok = b.tokens.find(x => x.id === selectedToken);
    if (t.id === 'ai-post') { state.aiCfg = { ...aiCfg(), post: t.value.trim() }; save(); return; }
    if (t.id === 'ai-who') { aiSpeaker = t.value; $$('#tab-mesa .pc-chip').forEach(x => x.classList.toggle('speaking', x.dataset.pc === aiSpeaker)); return; }
    if (t.id === 'b-switch') { state.activeBoard = t.value; selectedToken = null; pendingFit = true; }
    else if (t.id === 'b-name') b.name = t.value.trim() || b.name;
    else if (t.id === 'b-cols' || t.id === 'b-cols2') b.cols = clamp(Number(t.value) || 20, 4, 80);
    else if (t.id === 'b-rows') b.rows = clamp(Number(t.value) || 14, 4, 80);
    else if (t.id === 'b-grid') b.showGrid = t.checked;
    else if (t.id === 'b-coords') b.coords = t.checked;
    else if (t.id === 'b-scale') b.scale = clamp(Number(String(t.value).replace(',', '.')) || DEFAULT_SCALE, 0.1, 1000);
    else if (t.id === 'b-bg' && t.files[0]) {
      readImage(t.files[0], 2000).then(({ url, w, h }) => {
        Object.assign(b, { bg: url, bgW: w, bgH: h, bgS: 1, bgX: 0, bgY: 0 });
        b.rows = clamp(Math.round(b.cols * h / w), 4, 80);
        toast(`Imagen cargada. Rejilla ajustada a ${b.cols}×${b.rows}.`);
        commit();
      }).catch(() => toast('No se pudo leer la imagen.', true));
      return;
    } else if (t.id === 'pv-move') state.ui.playersMove = t.checked;
    else if (t.id === 'b-import' && t.files[0]) {
      t.files[0].text().then(txt => {
        try { const nb = importBoard(JSON.parse(txt)); toast(`Mapa «${nb.name}» importado como escenario nuevo.`); commit(); }
        catch (err) { toast('El archivo no es un mapa exportado desde esta web.', true); }
      });
      return;
    } else if (t.id === 'asset-up' && t.files.length) {
      addAssets([...t.files]).then(added => {
        if (!added.length) return toast('No se ha podido añadir ninguna imagen.', true);
        added.forEach(a => pushRecent('img:' + a.id));
        if (added.length === 1) { placing = 'img:' + added[0].id; tool = 'select'; if (isCompact()) sheetOpen = false; }
        toast(added.length === 1 ? `Imagen añadida: pulsa en el mapa para colocarla.` : `${added.length} imágenes añadidas a «Mis imágenes».`);
        commit();
      });
      return;
    } else if (t.id === 'tk-size' && tok) tok.size = Number(t.value);
    else if (t.id === 'tk-w' && tok) tok.w = clamp(Number(t.value) || 1, 1, b.cols - tok.x);
    else if (t.id === 'tk-h' && tok) tok.h = clamp(Number(t.value) || 1, 1, b.rows - tok.y);
    else if (t.id === 'mat-floor') { state.ui.roomFloor = !!t.value; if (t.value) state.ui.floorMat = t.value; }
    else if (t.id === 'mat-wall') state.ui.wallMat = t.value;
    else if (t.id === 'pz-kit') state.ui.kit = t.value;
    else if (t.id === 'pz-side') state.ui.side = t.value;
    else if (t.id === 'tk-edit-label' && tok) tok.label = t.value.trim() || tok.label;
    else if (t.id === 'tk-edit-color' && tok) tok.color = t.value;
    else if (t.id === 'tk-move' && tok && t.value) {
      const dest = boardById(t.value);
      b.tokens = b.tokens.filter(x => x.id !== tok.id);
      dest.tokens.push({ ...tok, ...freeCell(dest) });
      selectedToken = null;
      toast(`Ficha movida a «${dest.name}».`);
    } else return;
    commit();
  });
  document.addEventListener('input', e => { if (e.target.matches('#tab-relojes textarea')) autoSize(e.target); });
  let libTimer = null;
  mesa.addEventListener('input', e => {
    if (e.target.id === 'ai-in') { aiDraft = e.target.value; return; }
    if (e.target.id === 'b-bgs') {
      const b = activeBoard();
      b.bgS = e.target.value / 100;
      $('#b-bgs-v').textContent = e.target.value + ' %';
      $('#board').style.backgroundSize = `${e.target.value}% ${e.target.value}%`;
      return save();
    }
    if (e.target.id !== 'lib-q') return;
    libQuery = e.target.value;
    clearTimeout(libTimer);
    libTimer = setTimeout(() => {
      const pos = e.target.selectionStart;
      renderMesa();
      const input = $('#lib-q');
      input.focus();
      input.setSelectionRange(pos, pos);
    }, 200);
  });
  /* Rueda + Ctrl para hacer zoom en el tablero */
  $('#tab-mesa').addEventListener('click', e => {
    if (e.target.id !== 'dr-clock-add') return;
    const name = $('#dr-clock-name').value.trim();
    if (!name) return toast('Pon un nombre al Reloj.', true);
    state.clocks.push(newClock(name, Number($('#dr-clock-seg').value)));
    commit();
  });

  /* Personajes */
  $('#tab-personajes').addEventListener('click', e => {
    const id = e.target.closest('button')?.id;
    if (id === 'char-new' || id === 'char-new2') return openCharDialog(null);
    if (id === 'char-pregen' || id === 'char-pregen2') return openPregenDialog();
    if (id === 'char-random') { addCharacter(randomCharacter()); return commit(); }
    if (id === 'scene-new') {
      state.characters.forEach(c => (c.impulso = Math.min(1, c.impulsoMax)));
      addLog('Nueva escena: todos los personajes empiezan con 1 de Impulso');
      return commit();
    }
    if (id === 'scene-safe') {
      state.characters.forEach(c => (c.estados = []));
      addLog('Escena segura: se limpian todos los Estados');
      return commit();
    }
    onSheetClick(e);
  });
  $('#pregen-dialog').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.close !== undefined) return $('#pregen-dialog').close();
    if (t.dataset.addPregen) {
      const c = instantiatePregen(t.dataset.addPregen);
      addCharacter(c);
      toast(`${c.name} se une a la partida.`);
      commit();
      openPregenDialog();
    }
  });
  const sd = $('#scene-dialog');
  sd.addEventListener('click', onSceneDialog);
  sd.addEventListener('change', onSceneDialog);
  sd.addEventListener('submit', onSceneDialog);
  const cd = $('#char-dialog');
  cd.addEventListener('click', onCharDialog);
  cd.addEventListener('change', onCharDialog);
  cd.addEventListener('input', e => { if (e.target.type === 'color' && e.target.dataset.pt) onCharDialog(e); });
  cd.addEventListener('submit', onCharSubmit);
  cd.addEventListener('cancel', () => (draft = null));

  const ad = $('#advance-dialog');
  ad.addEventListener('submit', onAdvanceSubmit);
  ad.addEventListener('click', e => { if (e.target.id === 'adv-cancel') ad.close(); });

  /* Relojes */
  const rel = $('#tab-relojes');
  rel.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'clk-add') {
      const name = $('#clk-name').value.trim();
      if (!name) return toast('Pon un nombre al Reloj.', true);
      state.clocks.push(newClock(name, Number($('#clk-seg').value), $('#clk-type').value, $('#clk-cons').value.trim()));
    } else if (t.id === 'clk-chase') {
      state.clocks.push(newClock('Ruta / Huida', 6, 'ruta', 'Llegáis a la meta.'), newClock('Cerco / Acoso', 6, 'amenaza', 'Os cortan el paso.'));
    } else if (t.dataset.clockReset) clockById(t.dataset.clockReset).filled = 0;
    else if (t.dataset.clockDel) {
      state.clocks = state.clocks.filter(c => c.id !== t.dataset.clockDel);
      state.threats.forEach(th => { if (th.clockId === t.dataset.clockDel) th.clockId = ''; });
    } else return;
    commit();
  });
  rel.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.clockName) { const c = clockById(t.dataset.clockName); c.name = t.value.trim() || c.name; save(); }
    else if (t.dataset.clockCons) { clockById(t.dataset.clockCons).consequence = t.value; save(); }
  });

  /* Amenazas */
  const am = $('#tab-amenazas');
  am.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'th-add') {
      const name = $('#th-name').value.trim();
      if (!name) return toast('Pon un nombre a la amenaza.', true);
      let clockId = $('#th-clock').value;
      if (clockId === 'new') {
        const c = newClock(name, Number($('#th-seg').value), 'amenaza');
        state.clocks.push(c);
        clockId = c.id;
      }
      state.threats.push({ id: uid(), name, trait: $('#th-trait').value.trim(), clockId, coste: '', fallo: '', full: '', portrait: randomPortrait(state.tono), color: '#e57373' });
    } else if (t.dataset.thDel) state.threats = state.threats.filter(x => x.id !== t.dataset.thDel);
    else if (t.dataset.thReface) state.threats.find(x => x.id === t.dataset.thReface).portrait = randomPortrait(state.tono);
    else if (t.dataset.thToken) {
      const th = state.threats.find(x => x.id === t.dataset.thToken);
      const b = activeBoard();
      b.tokens.push(threatToken(th, b));
      toast(`Ficha de «${th.name}» añadida a «${b.name}».`);
    } else return;
    commit();
  });
  am.addEventListener('change', e => {
    const f = e.target.dataset.thField;
    if (!f) return;
    const th = state.threats.find(x => x.id === e.target.closest('[data-threat]').dataset.threat);
    th[f] = e.target.value;
    save();
  });

  /* Exportar / importar / reiniciar */
  $('#btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `partida-2d6-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    closePopovers();
  });
  $('#file-import').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    file.text().then(txt => {
      try {
        const data = JSON.parse(txt);
        if (!Array.isArray(data.characters) || !Array.isArray(data.boards)) throw new Error('formato');
        state = normalize(data);
        current = null; selectedToken = null;
        toast('Partida importada.');
        commit();
      } catch {
        toast('El archivo no es una partida válida.', true);
      }
      e.target.value = '';
      closePopovers();
    });
  });
  $('#btn-reset').addEventListener('click', () => {
    closePopovers();
    confirmBox('¿Borrar toda la partida (personajes, relojes, tableros y registro)? Exporta antes si quieres conservarla.').then(ok => {
      if (!ok) return;
      const keep = { skin: state.skin, tono: state.tono, ui: state.ui };
      state = { ...defaultState(), ...keep };
      current = null; selectedToken = null;
      commit();
    });
  });

  /* Otra ventana (la vista de jugadores o la del DJ) ha guardado cambios */
  addEventListener('storage', e => { if (e.key === STORAGE_KEY && e.newValue) applyExternal(e.newValue); });

  /* Atajo: «R» para tirar (si no se está escribiendo) */
  addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });
  addEventListener('blur', () => (spaceDown = false));
  document.addEventListener('keydown', e => {
    if (e.key === ' ' && state.tab === 'mesa' && !e.target.closest('input, textarea, select, button, dialog')) { spaceDown = true; e.preventDefault(); return; }
    if (e.key === 'Escape') {
      closePopovers();
      if (ctxFor) return closeCtx();
      if (diceOpen) setDiceOpen(false);
      if (sheetOpen) setSheet(false);
      if (state.tab === 'mesa' && !e.target.closest('input, textarea, select, dialog')) {
        if (placing) placing = null;
        else if (tool !== 'select' || measure) { tool = 'select'; measure = null; }
        else clearSel();
        return renderMesa();
      }
    }
    if (e.target.id === 'ai-in' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('[data-ai-send]')?.click(); return; }
    if (e.target.closest('input, textarea, select, dialog')) return;
    if (state.tab === 'mesa' && mapKey(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || PLAYER) return;
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); doRoll(); }
  });
}

/* Sin conexión: la web se guarda en el navegador (solo servida por http/https; desde un archivo local ya funciona sin red) */
if (/^https?:$/.test(location.protocol)) {
  // El manifiesto (para instalarla como aplicación) solo sirve por http/https; desde un archivo daría error
  document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest">');
}
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  addEventListener('load', () => navigator.serviceWorker.register(`sw.js?v=${ASSET_V}`).catch(() => { /* sin soporte: se sigue usando con conexión */ }));
}

bind();
bindReglas();
if (!PLAYER) {
  if (location.hash) applyRoute(location.hash);
  // Atrás / adelante del navegador, o un enlace #… dentro de la página
  addEventListener('hashchange', () => { applyRoute(location.hash); window.scrollTo(0, 0); render(); });
}
trackUndo();
render();
