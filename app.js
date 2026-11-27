'use strict';

/* =========================================================
   Sistema Dinámico 2d6 — gestor de partidas
   Depende de data.js, portraits.js, layouts.js, pieces.js y manual.js.
   Todo se guarda en localStorage; exportar/importar en JSON.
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
const CELL = 48;

/* ---------- Estado ---------- */

const newBoard = name => ({ id: uid(), name, cols: 20, rows: 14, bg: '', tint: 'gris', showGrid: true, tokens: [] });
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
state.tab = 'mesa';         // siempre se abre en la mesa: tablero limpio o la partida en curso
let current = null;         // tirada en curso (no se persiste)
let selectedToken = null;   // ficha seleccionada en el tablero
let draft = null;           // personaje en edición
let pendingFit = true;      // ajustar el zoom en el próximo render de la mesa (también al abrir la web)
let diceOpen = false;       // panel de dados desplegado en móvil/tableta
let sheetOpen = false;      // panel de la mesa (Fichas/Escenario/Relojes) desplegado en móvil/tableta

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
    tiles: b.tokens.filter(isFloor).map(t => [t.tile, t.x, t.y, tW(t), tH(t)]),
    dots: b.tokens.filter(t => !isFloor(t)).map(t => [t.x, t.y, t.size || 1]),
  });
}
const layoutThumb = id => boardThumb(applyLayout(newBoard(''), id));
const tokenFace = t => t.piece ? pieceURL(t.piece, t.color) : t.portrait ? portraitURL(t.portrait) : '';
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
const confirmBox = text => choiceBox(text, [['yes', 'Confirmar', 'danger']]).then(v => v === 'yes');

function addLog(text, kind = '') {
  const t = new Date();
  state.log.unshift({ t: t.toTimeString().slice(0, 5), text, kind });
  state.log = state.log.slice(0, 150);
}

/* Reduce una imagen subida y la devuelve como dataURL (recorte cuadrado opcional). */
function readImage(file, max, square = false) {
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
        res({ url: cv.toDataURL('image/jpeg', 0.82), w: cv.width, h: cv.height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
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

function addScene(id) {
  const sc = SCENES.find(x => x.id === id);
  const clocks = sc.clocks.map(([n, s, t, c]) => newClock(n, s, t, c));
  state.clocks.push(...clocks);
  const boards = sc.boards.map(bd => applyLayout(newBoard(bd.name), bd.layout));
  state.boards = state.boards.filter(b => !isBlankBoard(b)).concat(boards);
  state.activeBoard = boards[0].id;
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

function renderMesa() {
  const b = activeBoard();
  const cell = cellSize();
  const bg = boardBG(b);

  $('#tab-mesa').innerHTML = `
    <div class="party-bar">
      ${state.characters.map(c => `<button class="pc-chip ${c.id === state.roller.charId ? 'active' : ''} ${isDown(c) ? 'down' : ''}" style="--c:${esc(c.color)}" data-pc="${c.id}" title="Seleccionar a ${esc(c.name)} para tirar">
        <img class="face" src="${faceOf(c)}" alt="">
        <span><b>${esc(c.name)}</b><span class="mini"><span class="i">${miniPips(c.impulso, c.impulsoMax, '◆', '◇')}</span> <span class="h">${miniPips(c.heridas, c.heridasMax, '■', '□')}</span>${c.estados.length ? ` · ${c.estados.map(estadoName).join(', ')}` : ''}</span></span>
      </button>`).join('') || '<small class="muted">Sin personajes todavía.</small>'}
      <button class="btn ghost tiny" data-goto="personajes" title="Gestionar personajes">${state.characters.length ? '👥 <span class="lbl">Gestionar</span>' : '+ Añadir personajes'}</button>
    </div>
    <div class="scene-bar">
      ${state.boards.map(x => `<button class="scene-tab ${x.id === b.id ? 'active' : ''}" data-board="${x.id}" title="${x.tokens.length} fichas">
        <img src="${boardThumb(x)}" alt="">${esc(x.name)}</button>`).join('')}
      <select id="b-switch" aria-label="Escenario">${state.boards.map(x => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>🗺 ${esc(x.name)}</option>`).join('')}</select>
      <button class="btn ghost tiny" id="b-new" title="Crear una escena con terreno, tamaño y fichas">+ Escena</button>
      <button class="btn ghost tiny" id="b-blank" title="Añadir un tablero vacío">+ <span class="lbl">Tablero </span>vacío</button>
    </div>
    <div class="mesa-grid">
      <div class="board-area">
        ${selBarHTML(b)}
        <div class="board-wrap" id="board-wrap">
          <div class="board ${state.ui.names ? 'names' : ''} ${bg ? '' : 'neutral'} ${!bg && ['pizarra', 'noche'].includes(b.tint) ? 'dark' : ''}" id="board" style="width:${b.cols * cell}px;height:${b.rows * cell}px;${bg ? `background-image:url('${bg}');` : `background-color:${tintColor(b.tint)};`}">
            ${b.showGrid ? `<div class="grid" style="background-size:${cell}px ${cell}px"></div>` : ''}
            ${[...b.tokens].sort((p, q) => isFloor(q) - isFloor(p)).map(t => tokenHTML(t, cell)).join('')}
          </div>
        </div>
        <div class="zoom-ctl">
          <button class="icon-btn ${state.ui.names ? 'active' : ''}" data-names title="Mostrar siempre los nombres" aria-pressed="${!!state.ui.names}">Aa</button>
        </div>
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
  // El mapa se muestra siempre completo: si el marco cambia de tamaño, se vuelve a encajar
  pendingFit = false;
  const z = state.zoom;
  fitZoom();
  if (Math.abs(state.zoom - z) > 0.001) { save(); renderMesa(); }
}

/* Barra flotante con lo esencial de la ficha seleccionada, visible sin bajar al panel. */
function selBarHTML(b) {
  const t = b.tokens.find(x => x.id === selectedToken);
  if (!t) return '';
  const c = t.charId ? charById(t.charId) : null;
  const face = c ? faceOf(c) : tokenFace(t);
  return `<div class="sel-bar" style="--c:${esc(c ? c.color : t.color)}">
    ${face ? `<img class="${t.piece ? 'piece-ico' : 'face'}" src="${face}" alt="">` : ''}
    <span class="grow"><b>${esc(c ? c.name : t.label)}</b>${c ? `<small>Impulso ${c.impulso}/${c.impulsoMax} · Heridas ${c.heridas}/${c.heridasMax}</small>` : ''}</span>
    ${c ? `<button class="btn tiny" data-tk="roll">🎲 Tirar</button>` : `<button class="btn ghost tiny" data-tk="rot" title="Girar">Girar</button>`}
    <button class="btn ghost tiny" data-sel-more>Detalles</button>
    <button class="icon-btn" data-tk="deselect" title="Deseleccionar">×</button>
  </div>`;
}

function tokenHTML(t, cell) {
  if (t.tile) {
    // Suelo o camino: rectángulo estirable, por debajo de las fichas
    const sel = t.id === selectedToken;
    return `<div class="token tile tile-${t.tile} ${tH(t) > tW(t) ? 'v' : 'h'} ${sel ? 'selected' : ''}" data-token="${t.id}" title="${esc(t.label)}"
      style="left:${t.x * cell}px;top:${t.y * cell}px;width:${tW(t) * cell}px;height:${tH(t) * cell}px;--cell:${cell}px">
      <span class="tk-name">${esc(t.label)} · ${tW(t)}×${tH(t)}</span>${sel ? '<span class="tk-resize" title="Arrastra para estirar"></span>' : ''}</div>`;
  }
  const c = t.charId ? charById(t.charId) : null;
  if (t.charId && !c) return '';
  const name = c ? c.name : t.label;
  const color = c ? c.color : t.color;
  const face = c ? faceOf(c) : tokenFace(t);
  const size = cell * (t.size || 1) - 8;
  const cls = ['token', t.piece ? 'piece' : '', t.kind === 'npc' ? 'npc' : '', t.kind === 'marker' ? 'marker' : '', t.id === selectedToken ? 'selected' : '', c && isDown(c) ? 'down' : ''].join(' ');
  return `<div class="${cls}" data-token="${t.id}" title="${esc(name)}" style="--c:${esc(color)};left:${t.x * cell + 4}px;top:${t.y * cell + 4}px;width:${size}px;height:${size}px;font-size:${Math.max(10, size * 0.36)}px">
    ${face ? `<img src="${face}" alt=""${t.rot ? ` style="transform:rotate(${t.rot}deg)"` : ''}>` : `<span>${esc(initials(name))}</span>`}
    <span class="tk-name">${esc(name)}</span>
    ${c ? `<span class="tk-hp"><i style="width:${(c.heridas / c.heridasMax) * 100}%"></i></span>` : ''}
    ${c && c.estados.length ? `<span class="tk-st" title="${esc(c.estados.map(estadoName).join(', '))}">${c.estados.length}</span>` : ''}
  </div>`;
}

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

function drawerAnadir() {
  const g = libGenre(), side = SIDES[state.ui.side] ? state.ui.side : 'b';
  const q = libQuery.trim().toLowerCase();
  // Al buscar se mira en todos los géneros, para no perder nada por el filtro
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const items = q ? ELEMENTS.filter(e => norm(e.name).includes(norm(q))) : ELEMENTS.filter(e => elementInGenre(e, g));
  return `<div class="card stack lib">
    <div class="lib-genres" role="group" aria-label="Género">
      <button class="chip ${g === '' ? 'on good' : ''}" data-lib-genre="" aria-pressed="${g === ''}">Todos</button>
      ${GENRES.map(([id, ico, name]) => `<button class="chip ${g === id ? 'on good' : ''}" data-lib-genre="${id}" aria-pressed="${g === id}">${ico} ${name}</button>`).join('')}
    </div>
    ${q ? '<small class="muted">Buscando en todos los géneros.</small>' : ''}
    <input type="search" id="lib-q" placeholder="🔍 Buscar: puerta, orco, terminal…" value="${esc(libQuery)}" aria-label="Buscar elemento">
    <div class="lib-side" role="group" aria-label="Bando de personajes y vehículos">
      <span class="muted">Bando:</span>
      ${Object.entries(SIDES).map(([k, [name, c]]) => `<button class="chip ${side === k ? 'on good' : ''}" data-lib-side="${k}" aria-pressed="${side === k}"><span class="dot" style="background:${c}"></span>${name}</button>`).join('')}
    </div>
    ${ELEMENT_CATS.map(([cat, catName]) => {
      const list = items.filter(e => e.cat === cat);
      return list.length ? `<section class="lib-cat" aria-label="${catName}">
        <div class="sec-title">${catName} <small>${list.length}</small></div>
        <div class="lib-grid">${list.map(e => `<button class="lib-item" data-el="${e.id}" title="Añadir ${esc(e.name)}${(e.size || 1) > 1 ? ` (${e.size}×${e.size})` : ''}">
          <img class="${e.piece ? 'piece-ico' : 'face'}" src="${elementIcon(e, side)}" alt=""><span>${esc(e.name)}</span></button>`).join('')}</div>
      </section>` : '';
    }).join('') || '<p class="muted">Nada coincide con la búsqueda.</p>'}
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
    <button class="btn ghost danger tiny" data-tk="remove">Quitar del tablero</button>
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
      <div class="sec-title">Planos de ejemplo <small>se añaden al tablero</small></div>
      <div class="map-gallery small">
        ${Object.entries(LAYOUTS).map(([id, L]) => `<button class="map-thumb" data-apply-layout="${id}" title="Añadir: ${esc(L.name)}"><img src="${layoutThumb(id)}" alt=""><span>${esc(L.name)}</span></button>`).join('')}
      </div>
      <small class="muted">Ríos, caminos, muros y suelos están en <button class="linklike" data-drawer="anadir">➕ Añadir</button>.</small>
      ${b.tokens.length ? `<button class="btn ghost danger tiny" id="b-clear-items">Vaciar el tablero</button>` : ''}
    </div>
    <div class="card stack">
      <div class="sec-title">Tamaño del tablero (N×M)</div>
      <div class="row">
        <label>Columnas <input type="number" id="b-cols" min="4" max="80" value="${b.cols}"></label>
        <label>Filas <input type="number" id="b-rows" min="4" max="80" value="${b.rows}"></label>
      </div>
      <label class="inline"><input type="checkbox" id="b-grid" ${b.showGrid ? 'checked' : ''}> Mostrar rejilla</label>
      ${state.boards.length > 1 ? `<button class="btn ghost danger tiny" id="b-del">Borrar este escenario</button>` : ''}
    </div>`;
}

function drawerRelojes() {
  return `
    <div class="card stack">
      ${state.clocks.length ? state.clocks.map(clockMiniHTML).join('') : '<small>Sin Relojes activos.</small>'}
      <div class="row"><input id="dr-clock-name" class="grow" placeholder="Nuevo reloj…"><select id="dr-clock-seg"><option>4</option><option>6</option></select></div>
      <div class="row between"><button class="btn tiny" id="dr-clock-add">+ Crear</button><button class="btn ghost tiny" data-goto="relojes">Gestionar</button></div>
    </div>`;
}

/* Arrastre de fichas con pointer events */
let drag = null;
function onBoardPointerDown(e) {
  const tokEl = e.target.closest('.token');
  if (!tokEl) {
    if (e.target.closest('#board') && selectedToken) { selectedToken = null; renderMesa(); }
    return;
  }
  e.preventDefault();
  tokEl.setPointerCapture(e.pointerId);
  drag = { el: tokEl, id: tokEl.dataset.token, sx: e.clientX, sy: e.clientY, ox: tokEl.offsetLeft, oy: tokEl.offsetTop, moved: false,
    resize: !!e.target.closest('.tk-resize'), ow: tokEl.offsetWidth, oh: tokEl.offsetHeight };
}
function onBoardPointerMove(e) {
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  drag.el.classList.add('dragging');
  if (drag.resize) {
    // Estirar un suelo o camino: ajusta a casillas enteras mientras se arrastra
    const cell = cellSize();
    drag.el.style.width = Math.max(1, Math.round((drag.ow + dx) / cell)) * cell + 'px';
    drag.el.style.height = Math.max(1, Math.round((drag.oh + dy) / cell)) * cell + 'px';
    return;
  }
  drag.el.style.left = drag.ox + dx + 'px';
  drag.el.style.top = drag.oy + dy + 'px';
}
function onBoardPointerUp() {
  if (!drag) return;
  const b = activeBoard();
  const t = b.tokens.find(x => x.id === drag.id);
  if (t) {
    if (drag.moved && drag.resize) {
      const cell = cellSize();
      t.w = clamp(Math.round(drag.el.offsetWidth / cell), 1, b.cols - t.x);
      t.h = clamp(Math.round(drag.el.offsetHeight / cell), 1, b.rows - t.y);
      save();
    } else if (drag.moved) {
      const cell = cellSize(), pad = t.tile ? 0 : 4;
      t.x = clamp(Math.round((drag.el.offsetLeft - pad) / cell), 0, b.cols - tW(t));
      t.y = clamp(Math.round((drag.el.offsetTop - pad) / cell), 0, b.rows - tH(t));
      save();
    } else {
      selectedToken = selectedToken === t.id ? null : t.id;
      if (selectedToken) {
        state.ui.drawer = 'fichas';
        if (t.charId) { state.roller.charId = t.charId; state.roller.aspect = ''; state.roller.estados = []; renderRoller(); }
      }
    }
  }
  drag = null;
  renderMesa();
}

function fitZoom() {
  const wrap = $('#board-wrap'), b = activeBoard();
  if (!wrap) return;
  // El marco ocupa el resto de la pantalla; el tablero entero cabe dentro (con dos dedos se amplía)
  const z = Math.min((wrap.clientWidth - 4) / (b.cols * CELL), (wrap.clientHeight - 4) / (b.rows * CELL));
  state.zoom = clamp(Math.floor(z * 100) / 100, 0.1, 3);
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

/* ---------- Manual completo (manual.js se genera desde HOWTO.md) ---------- */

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

/* Hoja rápida: el orden en que ocurren las cosas en la mesa, resumido de HOWTO.md. */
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
  mesa.addEventListener('pointermove', onBoardPointerMove);
  mesa.addEventListener('pointerup', onBoardPointerUp);
  mesa.addEventListener('pointercancel', onBoardPointerUp);
  mesa.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    const d = t.dataset;
    const b = activeBoard();
    const tok = b.tokens.find(x => x.id === selectedToken);
    const c = tok?.charId ? charById(tok.charId) : null;

    if (d.board) { state.activeBoard = d.board; selectedToken = null; pendingFit = true; }
    else if (d.pc) {
      state.roller = { ...state.roller, charId: d.pc, aspect: '', estados: [] };
      const pt = b.tokens.find(x => x.charId === d.pc);
      selectedToken = pt ? pt.id : null;
      if (pt) state.ui.drawer = 'fichas';
    } else if (d.drawer) { state.ui.drawer = d.drawer; if (isCompact()) sheetOpen = true; }
    else if (d.sheet) return setSheet(true, d.sheet);
    else if (d.diceOpen !== undefined) return setDiceOpen(true);
    else if (d.sheetClose !== undefined) return setSheet(false);
    else if (d.names !== undefined) state.ui.names = !state.ui.names;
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
      const e = ELEMENTS.find(x => x.id === d.el);
      const tok = elementToken(e, SIDES[state.ui.side] ? state.ui.side : 'b');
      if (tok.tile) {
        tok.w = Math.min(tok.w, b.cols); tok.h = Math.min(tok.h, b.rows);
        b.tokens.push({ ...tok, x: Math.floor((b.cols - tok.w) / 2), y: Math.floor((b.rows - tok.h) / 2) });
      } else b.tokens.push({ ...tok, ...freeCellCenter(b, tok.size) });
      selectedToken = tok.id;
      if (isCompact()) { sheetOpen = false; toast(`Añadido al tablero: ${e.name}.`); }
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
      if (a === 'deselect') selectedToken = null;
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
      else if (a === 'dup' && tok) {
        const copy = { ...tok, id: uid(), x: clamp(tok.x + 1, 0, b.cols - tW(tok)), y: clamp(tok.y + 1, 0, b.rows - tH(tok)) };
        b.tokens.push(copy);
        selectedToken = copy.id;
      }
    } else return;
    commit();
  });
  mesa.addEventListener('change', e => {
    const b = activeBoard();
    const t = e.target;
    const tok = b.tokens.find(x => x.id === selectedToken);
    if (t.id === 'b-switch') { state.activeBoard = t.value; selectedToken = null; pendingFit = true; }
    else if (t.id === 'b-name') b.name = t.value.trim() || b.name;
    else if (t.id === 'b-cols') b.cols = clamp(Number(t.value) || 20, 4, 80);
    else if (t.id === 'b-rows') b.rows = clamp(Number(t.value) || 14, 4, 80);
    else if (t.id === 'b-grid') b.showGrid = t.checked;
    else if (t.id === 'b-bg' && t.files[0]) {
      readImage(t.files[0], 2000).then(({ url, w, h }) => {
        b.bg = url;
        b.rows = clamp(Math.round(b.cols * h / w), 4, 80);
        toast(`Imagen cargada. Rejilla ajustada a ${b.cols}×${b.rows}.`);
        commit();
      }).catch(() => toast('No se pudo leer la imagen.', true));
      return;
    } else if (t.id === 'tk-size' && tok) tok.size = Number(t.value);
    else if (t.id === 'tk-w' && tok) tok.w = clamp(Number(t.value) || 1, 1, b.cols - tok.x);
    else if (t.id === 'tk-h' && tok) tok.h = clamp(Number(t.value) || 1, 1, b.rows - tok.y);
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

  /* Atajo: «R» para tirar (si no se está escribiendo) */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closePopovers(); if (diceOpen) setDiceOpen(false); if (sheetOpen) setSheet(false); }
    if (e.target.closest('input, textarea, select, dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); doRoll(); }
  });
}

bind();
bindReglas();
render();
