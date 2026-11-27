'use strict';

/* =========================================================
   Piezas vistas desde arriba (naves, barcos, monstruos y
   elementos de terreno) y kits para montar escenas.
   Todas miran hacia arriba en un lienzo de 100×100; «c» es
   el color del bando.
   ========================================================= */

const hull = (c, masts, len) => {
  const top = 50 - len / 2, bot = 50 + len / 2, w = len * 0.24;
  let s = `<path d="M50,${top} C${50 + w * 1.3},${top + len * 0.18} ${50 + w},${top + len * 0.5} ${50 + w * 0.92},${bot - 6} L${50 + w * 0.7},${bot} L${50 - w * 0.7},${bot} L${50 - w * 0.92},${bot - 6} C${50 - w},${top + len * 0.5} ${50 - w * 1.3},${top + len * 0.18} 50,${top} Z" fill="#7a4e27" stroke="#3a2412" stroke-width="2.5"/>`;
  s += `<path d="M50,${top + 8} C${50 + w},${top + len * 0.22} ${50 + w * 0.75},${top + len * 0.5} ${50 + w * 0.7},${bot - 8} L${50 - w * 0.7},${bot - 8} C${50 - w * 0.75},${top + len * 0.5} ${50 - w},${top + len * 0.22} 50,${top + 8} Z" fill="#b5884f"/>`;
  for (let y = top + 14; y < bot - 8; y += 5) s += `<path d="M${50 - w * 0.8},${y} L${50 + w * 0.8},${y}" stroke="#9a7040" stroke-width=".8"/>`;
  s += `<path d="M50,${top} L50,${top - 6}" stroke="#3a2412" stroke-width="2"/>`;
  masts.forEach(f => {
    const y = top + len * f;
    s += `<path d="M${50 - w * 1.9},${y + 3} Q50,${y - 9} ${50 + w * 1.9},${y + 3} L${50 + w * 1.7},${y + 7} Q50,${y - 3} ${50 - w * 1.7},${y + 7} Z" fill="#efe6d0" stroke="#8c8066" stroke-width="1"/>`;
    s += `<path d="M${50 - w * 1.2},${y + 1} Q50,${y - 5} ${50 + w * 1.2},${y + 1}" fill="none" stroke="${c}" stroke-width="3"/>`;
    s += `<circle cx="50" cy="${y + 2}" r="2.4" fill="#3a2412"/>`;
  });
  return s;
};

const PIECE_ART = {
  /* ---------- Naval ---------- */
  galeon: c => hull(c, [0.28, 0.5, 0.72], 92) + [36, 50, 64].map(y => `<rect x="${28}" y="${y}" width="4" height="3" fill="#222"/><rect x="${68}" y="${y}" width="4" height="3" fill="#222"/>`).join('') + `<rect x="40" y="82" width="20" height="8" fill="#6b4220" stroke="#3a2412"/><path d="M58,84 L66,78 L66,90 Z" fill="${c}"/>`,
  bergantin: c => hull(c, [0.33, 0.66], 86) + `<path d="M58,82 L66,76 L66,88 Z" fill="${c}"/>`,
  bote: c => `<path d="M50,14 C66,28 64,70 60,86 L40,86 C36,70 34,28 50,14 Z" fill="#7a4e27" stroke="#3a2412" stroke-width="3"/><path d="M50,22 C60,34 58,68 56,80 L44,80 C42,68 40,34 50,22 Z" fill="#b5884f"/><path d="M42,46 L58,46 M42,62 L58,62" stroke="#6b4220" stroke-width="3"/><path d="M40,50 L18,58 M60,50 L82,58" stroke="#5a3a1c" stroke-width="3" stroke-linecap="round"/><path d="M16,57 l-4,5 6,2 Z M84,57 l4,5 -6,2 Z" fill="#5a3a1c"/><circle cx="50" cy="70" r="5" fill="${c}"/>`,
  kraken: c => {
    let s = '';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3, x1 = 50 + Math.cos(a) * 46, y1 = 50 + Math.sin(a) * 46;
      const cx = 50 + Math.cos(a + 0.5) * 34, cy = 50 + Math.sin(a + 0.5) * 34;
      s += `<path d="M50,50 Q${cx.toFixed(1)},${cy.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}" fill="none" stroke="#5b2a6b" stroke-width="9" stroke-linecap="round"/><path d="M50,50 Q${cx.toFixed(1)},${cy.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}" fill="none" stroke="#c48ad6" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round"/>`;
    }
    return s + `<circle cx="50" cy="50" r="19" fill="#6d3480" stroke="#3a1a46" stroke-width="3"/><ellipse cx="43" cy="46" rx="4" ry="6" fill="#ffd35c"/><ellipse cx="57" cy="46" rx="4" ry="6" fill="#ffd35c"/><rect x="42" y="43" width="2" height="7" fill="#111"/><rect x="56" y="43" width="2" height="7" fill="#111"/><circle cx="50" cy="50" r="22" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="4 4"/>`;
  },
  isla: () => `<path d="M14,52 C10,26 36,10 58,14 C84,18 94,44 86,64 C78,86 48,92 30,84 C16,78 16,66 14,52 Z" fill="#e8d39a" stroke="#f6f0dc" stroke-width="4"/><path d="M28,52 C26,36 42,26 58,28 C74,32 80,48 72,62 C64,74 42,76 34,68 Z" fill="#6f9b4a"/>` +
    [[46, 44], [60, 52], [40, 60]].map(([x, y]) => `<g transform="translate(${x},${y})"><path d="M0,0 L-12,-6 M0,0 L10,-9 M0,0 L-9,9 M0,0 L12,6 M0,0 L1,-13" stroke="#2f5d27" stroke-width="5" stroke-linecap="round"/><circle r="3" fill="#6b4220"/></g>`).join(''),
  arrecife: () => [[30, 40, 14], [56, 30, 11], [62, 60, 16], [36, 66, 10], [76, 42, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="rgba(255,255,255,.35)"/><path d="M${x - r},${y} L${x - r / 2},${y - r} L${x + r / 2},${y - r * 0.9} L${x + r},${y} L${x + r / 3},${y + r} L${x - r / 2},${y + r * 0.8} Z" fill="#6c6a62" stroke="#3e3c36" stroke-width="2"/>`).join(''),
  barril: () => `<circle cx="50" cy="50" r="30" fill="#8a5a2b" stroke="#3a2412" stroke-width="3"/><circle cx="50" cy="50" r="22" fill="none" stroke="#56606b" stroke-width="4"/><circle cx="50" cy="50" r="12" fill="#a8743f"/><path d="M40,50 L60,50" stroke="#6b4220" stroke-width="2"/>`,

  /* ---------- Espacio ---------- */
  caza: c => `<path d="M50,8 L58,40 L90,74 L88,82 L58,70 L56,86 L44,86 L42,70 L12,82 L10,74 L42,40 Z" fill="#a9b3bd" stroke="#3d454e" stroke-width="2.5"/><path d="M20,76 L42,58 L42,66 Z M80,76 L58,58 L58,66 Z" fill="${c}"/><ellipse cx="50" cy="36" rx="5" ry="10" fill="#5cc8ff" stroke="#1d3a4c" stroke-width="1.5"/><rect x="45" y="86" width="10" height="7" rx="2" fill="#ffb347"/><circle cx="50" cy="95" r="5" fill="#ffd27a" opacity=".7"/>`,
  fragata: c => `<path d="M50,4 L64,22 L64,78 L74,90 L26,90 L36,78 L36,22 Z" fill="#8e98a3" stroke="#353c44" stroke-width="2.5"/><rect x="40" y="26" width="20" height="10" fill="#6c757e"/><rect x="40" y="42" width="20" height="18" fill="#6c757e"/><rect x="43" y="46" width="14" height="10" fill="#5cc8ff" opacity=".8"/><path d="M36,64 L26,58 L26,76 L36,76 M64,64 L74,58 L74,76 L64,76" fill="${c}" stroke="#353c44" stroke-width="1.5"/>` + [36, 50, 64].map(x => `<circle cx="${x}" cy="94" r="3.5" fill="#ffb347"/>`).join(''),
  crucero: c => `<path d="M50,2 L82,78 L76,94 L24,94 L18,78 Z" fill="#7d8691" stroke="#2f353c" stroke-width="2.5"/><path d="M50,14 L70,74 L30,74 Z" fill="#9aa3ad"/><rect x="40" y="60" width="20" height="22" rx="2" fill="#5c646d" stroke="#2f353c"/><rect x="44" y="64" width="12" height="5" fill="#5cc8ff"/><path d="M50,20 L50,56" stroke="${c}" stroke-width="4"/><path d="M28,82 L72,82" stroke="${c}" stroke-width="3"/>` + [30, 42, 58, 70].map(x => `<rect x="${x - 3}" y="94" width="6" height="4" fill="#ffb347"/>`).join(''),
  estacion: c => `<circle cx="50" cy="50" r="40" fill="none" stroke="#8e98a3" stroke-width="10"/><circle cx="50" cy="50" r="40" fill="none" stroke="#5c646d" stroke-width="2" stroke-dasharray="6 4"/><path d="M50,10 L50,90 M10,50 L90,50" stroke="#6c757e" stroke-width="5"/><circle cx="50" cy="50" r="14" fill="#a9b3bd" stroke="#2f353c" stroke-width="2.5"/><circle cx="50" cy="50" r="6" fill="${c}"/><rect x="2" y="44" width="10" height="12" fill="#3f6fb0"/><rect x="88" y="44" width="10" height="12" fill="#3f6fb0"/>`,
  asteroide: () => `<path d="M30,14 L58,10 L80,24 L90,50 L80,76 L56,90 L28,84 L12,62 L14,32 Z" fill="#6f655a" stroke="#3a342d" stroke-width="3"/><path d="M30,14 L40,36 L14,32 M80,24 L64,40 L90,50 M56,90 L54,66 L28,84" fill="none" stroke="#857a6c" stroke-width="2"/><circle cx="46" cy="50" r="9" fill="#5a5148"/><circle cx="66" cy="62" r="6" fill="#5a5148"/><circle cx="34" cy="66" r="4" fill="#5a5148"/>`,
  mina: c => [0, 45, 90, 135].map(a => `<path d="M50,12 L50,88" transform="rotate(${a} 50 50)" stroke="#5c646d" stroke-width="5" stroke-linecap="round"/>`).join('') + `<circle cx="50" cy="50" r="22" fill="#3d454e" stroke="#1d2126" stroke-width="3"/><circle cx="50" cy="50" r="7" fill="#ff3b3b"/><circle cx="50" cy="50" r="12" fill="none" stroke="${c}" stroke-width="2"/>`,
  dron: c => `<path d="M24,24 L76,76 M76,24 L24,76" stroke="#5c646d" stroke-width="7" stroke-linecap="round"/>` + [[24, 24], [76, 24], [24, 76], [76, 76]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="rgba(180,200,220,.35)" stroke="#8e98a3" stroke-width="2"/><circle cx="${x}" cy="${y}" r="3" fill="#2f353c"/>`).join('') + `<rect x="38" y="38" width="24" height="24" rx="6" fill="${c}" stroke="#2f353c" stroke-width="2.5"/><circle cx="50" cy="50" r="4" fill="#7df9ff"/>`,

  /* ---------- Fantasía ---------- */
  dragon: c => `<path d="M50,58 Q66,80 58,98 Q50,84 46,70" fill="${shade(c, -0.3)}"/>` +
    `<path d="M46,40 L6,18 L14,36 L2,44 L18,50 L10,62 L44,56 Z M54,40 L94,18 L86,36 L98,44 L82,50 L90,62 L56,56 Z" fill="${shade(c, -0.15)}" stroke="${shade(c, -0.5)}" stroke-width="2"/>` +
    `<path d="M46,42 L14,30 M46,48 L12,48 M54,42 L86,30 M54,48 L88,48" stroke="${shade(c, -0.5)}" stroke-width="1.4"/>` +
    `<ellipse cx="50" cy="48" rx="10" ry="18" fill="${c}" stroke="${shade(c, -0.5)}" stroke-width="2"/><path d="M50,14 L58,30 L50,34 L42,30 Z" fill="${c}" stroke="${shade(c, -0.5)}" stroke-width="2"/><path d="M44,20 L38,10 M56,20 L62,10" stroke="#e8dcc0" stroke-width="3" stroke-linecap="round"/><circle cx="46" cy="25" r="1.8" fill="#ffd35c"/><circle cx="54" cy="25" r="1.8" fill="#ffd35c"/>`,
  arbol: () => `<circle cx="54" cy="56" r="36" fill="rgba(0,0,0,.25)"/><circle cx="50" cy="50" r="36" fill="#2f5d27"/>` + [[38, 40, 16], [62, 38, 14], [58, 62, 17], [36, 62, 13], [50, 50, 12]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#3f7a33"/><circle cx="${x - 3}" cy="${y - 3}" r="${r * 0.5}" fill="#5a9a45"/>`).join(''),
  roca: () => `<path d="M22,30 L50,14 L80,26 L88,58 L68,86 L34,84 L14,60 Z" fill="#7d7a72" stroke="#45433e" stroke-width="3"/><path d="M50,14 L52,44 L88,58 M52,44 L34,84 M52,44 L22,30" fill="none" stroke="#9a968c" stroke-width="2"/>`,
  cofre: () => `<rect x="18" y="28" width="64" height="44" rx="5" fill="#8a5a2b" stroke="#3a2412" stroke-width="3"/><path d="M18,40 L82,40 M18,60 L82,60" stroke="#d4af37" stroke-width="4"/><rect x="44" y="44" width="12" height="13" rx="2" fill="#d4af37" stroke="#7a5f17" stroke-width="1.5"/><circle cx="50" cy="50" r="2" fill="#3a2412"/>`,
  hoguera: () => `<defs><radialGradient id="fire"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#ff9a2e"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#fire)" opacity=".55"/>` + [[24, 30, 76, 70], [76, 30, 24, 70], [50, 18, 50, 82]].map(([a, b, c2, d]) => `<path d="M${a},${b} L${c2},${d}" stroke="#5a3a1c" stroke-width="9" stroke-linecap="round"/>`).join('') + `<circle cx="50" cy="50" r="15" fill="#ffb347"/><circle cx="50" cy="50" r="8" fill="#fff3b0"/>`,
  muro: () => `<rect x="4" y="30" width="92" height="40" fill="#8b8478" stroke="#4a463f" stroke-width="3"/>` + [30, 50].map((y, i) => [0, 1, 2, 3].map(k => `<rect x="${4 + k * 23 + (i ? 11 : 0)}" y="${y}" width="${i && k === 3 ? 12 : 23}" height="20" fill="none" stroke="#5f5a51" stroke-width="2"/>`).join('')).join(''),

  /* ---------- Ciudad ---------- */
  coche: c => `<rect x="24" y="6" width="52" height="88" rx="14" fill="rgba(0,0,0,.35)" transform="translate(3,3)"/><rect x="24" y="6" width="52" height="88" rx="14" fill="${c}" stroke="rgba(0,0,0,.6)" stroke-width="3"/><rect x="30" y="24" width="40" height="18" rx="5" fill="#9fc1d9" opacity=".85"/><rect x="30" y="70" width="40" height="12" rx="4" fill="#9fc1d9" opacity=".55"/><rect x="28" y="6" width="10" height="5" fill="#fff3b0"/><rect x="62" y="6" width="10" height="5" fill="#fff3b0"/>`,
  farola: () => `<defs><radialGradient id="lampg"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#lampg)"/><circle cx="50" cy="50" r="10" fill="#2f3237" stroke="#111" stroke-width="2"/><circle cx="50" cy="50" r="5" fill="#fff3b0"/>`,
  caja: () => `<rect x="18" y="18" width="64" height="64" fill="#a8743f" stroke="#5a3a1c" stroke-width="3"/><path d="M18,18 L82,82 M82,18 L18,82" stroke="#7a4e27" stroke-width="5"/><rect x="18" y="18" width="64" height="64" fill="none" stroke="#7a4e27" stroke-width="7"/>`,
  barricada: () => `<rect x="4" y="38" width="92" height="24" rx="3" fill="#f0f0f0" stroke="#222" stroke-width="2.5"/>` + [0, 1, 2, 3, 4].map(i => `<path d="M${10 + i * 18},38 L${22 + i * 18},62 L${30 + i * 18},62 L${18 + i * 18},38 Z" fill="#e05a2a"/>`).join(''),
};

const PIECE_NAMES = {
  galeon: 'Galeón', bergantin: 'Bergantín', bote: 'Bote', kraken: 'Kraken', isla: 'Isla', arrecife: 'Arrecife', barril: 'Barril',
  caza: 'Caza estelar', fragata: 'Fragata', crucero: 'Crucero', estacion: 'Estación', asteroide: 'Asteroide', mina: 'Mina espacial', dron: 'Dron',
  dragon: 'Dragón', arbol: 'Árbol', roca: 'Roca', cofre: 'Cofre', hoguera: 'Hoguera', muro: 'Muro',
  coche: 'Coche', farola: 'Farola', caja: 'Caja', barricada: 'Barricada',
};

const _pieceCache = new Map();
function pieceURL(id, color = '#e57373') {
  const key = id + color;
  if (!_pieceCache.has(key) && PIECE_ART[id]) _pieceCache.set(key, svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${PIECE_ART[id](color)}</svg>`));
  return _pieceCache.get(key) || '';
}

/* Kits de escena. Cada unidad es un rostro (especie) o una pieza;
   «look» fuerza rasgos del retrato y «size» es el lado en casillas. */
const KITS = {
  fantasia: {
    name: 'Fantasía', icon: '🧝', tono: 'fantasia', desc: 'Elfos, enanos, orcos, goblins y dragones.',
    terrains: ['pradera', 'bosque', 'mazmorra', 'desierto'],
    sides: ['La Alianza', 'La Horda'],
    units: [
      { id: 'elfo', name: 'Elfo', species: 'elfo', a: 2 },
      { id: 'enano', name: 'Enano', species: 'enano', a: 2 },
      { id: 'humano', name: 'Caballero', species: 'humano', look: { hair: ['casco'], outfit: ['armadura'] }, a: 1 },
      { id: 'mago', name: 'Mago', species: 'humano', look: { hair: ['capucha', 'largo'], outfit: ['túnica'], acc: ['barba', 'diadema'] } },
      { id: 'orco', name: 'Orco', species: 'orco', b: 3 },
      { id: 'goblin', name: 'Goblin', species: 'goblin', b: 3 },
      { id: 'troll', name: 'Troll', species: 'orco', size: 2, look: { skin: ['#6e8a8c', '#7b8c74'], hair: ['rapado'] } },
      { id: 'dragon', name: 'Dragón', piece: 'dragon', size: 3 },
    ],
    props: [{ id: 'arbol', n: 4 }, { id: 'roca', n: 3 }, { id: 'cofre', n: 1 }, { id: 'hoguera' }, { id: 'muro' }],
  },
  espacio: {
    name: 'Batalla espacial', icon: '🚀', tono: 'scifi', desc: 'Cazas, fragatas, cruceros y asteroides.',
    terrains: ['espacio', 'nebulosa'],
    sides: ['Flota aliada', 'Flota enemiga'],
    units: [
      { id: 'caza', name: 'Caza estelar', piece: 'caza', a: 3, b: 4 },
      { id: 'fragata', name: 'Fragata', piece: 'fragata', size: 2, a: 1, b: 1 },
      { id: 'crucero', name: 'Crucero', piece: 'crucero', size: 3, b: 1 },
      { id: 'dron', name: 'Dron', piece: 'dron' },
      { id: 'piloto', name: 'Piloto', species: 'humano', look: { hair: ['casco', 'corto'], outfit: ['mono'], acc: ['visor'] } },
      { id: 'alien', name: 'Alienígena', species: 'alien' },
      { id: 'androide', name: 'Androide', species: 'androide' },
    ],
    props: [{ id: 'asteroide', n: 6 }, { id: 'mina', n: 2 }, { id: 'estacion', size: 3 }],
  },
  naval: {
    name: 'Batalla naval', icon: '⛵', tono: 'fantasia', desc: 'Galeones, bergantines, piratas y el kraken.',
    terrains: ['mar', 'costa'],
    sides: ['Armada real', 'Piratas'],
    units: [
      { id: 'galeon', name: 'Galeón', piece: 'galeon', size: 3, a: 1, b: 1 },
      { id: 'bergantin', name: 'Bergantín', piece: 'bergantin', size: 2, a: 1, b: 2 },
      { id: 'bote', name: 'Bote', piece: 'bote', a: 1 },
      { id: 'capitan', name: 'Capitán', species: 'humano', look: { hair: ['tricornio'], outfit: ['gabardina'], acc: ['barba', 'cicatriz', 'pendiente'] } },
      { id: 'pirata', name: 'Pirata', species: 'humano', look: { hair: ['pañuelo'], outfit: ['chaqueta', 'túnica'], acc: ['parche', 'pendiente', 'barba'] } },
      { id: 'kraken', name: 'Kraken', piece: 'kraken', size: 3 },
    ],
    props: [{ id: 'isla', size: 3, n: 1 }, { id: 'arrecife', size: 2, n: 2 }, { id: 'barril', n: 3 }],
  },
  ciudad: {
    name: 'Calles noir', icon: '🕵️', tono: 'noir', desc: 'Agentes, mafiosos, mutantes y coches.',
    terrains: ['asfalto', 'callejon'],
    sides: ['Los vuestros', 'La banda'],
    units: [
      { id: 'agente', name: 'Agente', species: 'humano', look: { outfit: ['gabardina', 'traje'] }, a: 2 },
      { id: 'mafioso', name: 'Mafioso', species: 'humano', look: { outfit: ['traje'], acc: ['cicatriz', 'perilla', 'gafas'] }, b: 3 },
      { id: 'mutante', name: 'Mutante', species: 'humano', look: { acc: ['venas de energía'], eyes: ['#7df9ff', '#ff3b3b'] } },
      { id: 'coche', name: 'Coche', piece: 'coche', size: 2, b: 1 },
    ],
    props: [{ id: 'farola', n: 3 }, { id: 'caja', n: 3 }, { id: 'barricada', n: 1 }],
  },
};

/* Rostro aleatorio de una unidad del kit. */
function unitPortrait(kit, u) {
  const p = randomPortrait(kit.tono, u.species);
  const r = a => a[Math.floor(Math.random() * a.length)];
  const L = u.look || {};
  ['skin', 'hair', 'outfit', 'eyes'].forEach(k => { if (L[k]) p[k] = r(L[k]); });
  if (L.acc) p.acc = [r(L.acc)];
  return p;
}
