'use strict';

/* =========================================================
   js/pieces.js — Piezas del mapa y biblioteca de elementos
   ---------------------------------------------------------
   Dibujos vistos desde arriba (naves, barcos, monstruos, muebles,
   terreno…) y el catálogo de todo lo que se coloca en la mesa.
   Todas las piezas miran hacia arriba en un lienzo de 100×100;
   «c» es el color del bando.
     PIECE_ART, PIECE_NAMES .. dibujos SVG y su nombre en español
     hull(), shadowBox() ..... ayudas de dibujo
     pieceURL() .............. una pieza como imagen, con caché
     KITS, unitPortrait() .... kits del creador de escenas (bandos, unidades, atrezo)
     GENRES, GENRE_TONO ...... géneros de la biblioteca y su ambientación
     ELEMENT_CATS, ELEMENTS .. la biblioteca: categoría, géneros («g», '*' = todos)
                               y qué es: piece, tile (con w/h), species, size, note
     SIDES ................... bandos: aliado, enemigo, neutral
     elementHasSide(), elementInGenre()
   Depende de svgURL y randomPortrait (portraits.js) y de TILE_STYLES (layouts.js).
   Para añadir un elemento: dibujo en PIECE_ART, nombre en PIECE_NAMES
   y una línea en ELEMENTS; si lleva color de bando, en elementHasSide.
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

/* ---------- Piezas para la biblioteca de elementos ---------- */
Object.assign(PIECE_ART, {
  /* Estructuras */
  puerta: () => `<rect x="2" y="42" width="22" height="16" fill="#6e6a62"/><rect x="76" y="42" width="22" height="16" fill="#6e6a62"/><rect x="24" y="46" width="50" height="8" rx="2" fill="#8a5a2b" stroke="#3a2412" stroke-width="2" transform="rotate(-35 26 50)"/><path d="M26,50 A50,50 0 0 1 72,26" fill="none" stroke="#3a2412" stroke-width="1.5" stroke-dasharray="4 3"/><circle cx="62" cy="31" r="2.4" fill="#d4af37"/>`,
  ventana: () => `<rect x="2" y="42" width="96" height="16" fill="#6e6a62"/><rect x="22" y="45" width="56" height="10" fill="#9fd3ef" stroke="#e8f6ff" stroke-width="2"/><path d="M50,45 L50,55" stroke="#e8f6ff" stroke-width="2"/>`,
  escalera: () => `<rect x="18" y="8" width="64" height="84" fill="#8b8478" stroke="#4a463f" stroke-width="3"/>` + [20, 32, 44, 56, 68, 80].map(y => `<path d="M18,${y} L82,${y}" stroke="#4a463f" stroke-width="3"/>`).join('') + `<path d="M50,74 L50,26 M40,36 L50,24 L60,36" fill="none" stroke="#f0f0f0" stroke-width="5" stroke-linecap="round"/>`,
  columna: () => `<circle cx="53" cy="53" r="34" fill="rgba(0,0,0,.3)"/><circle cx="50" cy="50" r="34" fill="#b5ae9f" stroke="#6b665c" stroke-width="4"/><circle cx="50" cy="50" r="24" fill="none" stroke="#8f897c" stroke-width="3"/><circle cx="50" cy="50" r="10" fill="#cfc8b8"/>`,
  /* Mobiliario */
  mesa: () => `<rect x="10" y="22" width="80" height="56" rx="5" fill="#9a6a3a" stroke="#4a2e14" stroke-width="3"/><path d="M14,36 L86,36 M14,50 L86,50 M14,64 L86,64" stroke="#80562c" stroke-width="2"/>`,
  silla: () => `<rect x="24" y="30" width="52" height="48" rx="6" fill="#9a6a3a" stroke="#4a2e14" stroke-width="3"/><rect x="22" y="16" width="56" height="14" rx="4" fill="#6b4220" stroke="#4a2e14" stroke-width="3"/>`,
  cama: () => `<rect x="18" y="6" width="64" height="88" rx="6" fill="#6b4220" stroke="#3a2412" stroke-width="3"/><rect x="24" y="12" width="52" height="18" rx="6" fill="#efe6d0"/><rect x="22" y="36" width="56" height="54" rx="4" fill="#3d5a80"/><path d="M22,48 L78,48" stroke="#2c3e50" stroke-width="3"/>`,
  estanteria: () => `<rect x="4" y="34" width="92" height="32" fill="#6b4220" stroke="#3a2412" stroke-width="3"/>` + ['#a3362a', '#3d5a80', '#c9a15b', '#3f5a2e', '#7a2a2a', '#56606b', '#a3362a', '#2f4f7f', '#c96f2d', '#3f5a2e', '#7a2a2a'].map((c, i) => `<rect x="${8 + i * 8}" y="38" width="6" height="24" fill="${c}"/>`).join(''),
  sofa: c => `<rect x="8" y="24" width="84" height="56" rx="10" fill="${c}" stroke="rgba(0,0,0,.5)" stroke-width="3"/><rect x="8" y="24" width="84" height="16" rx="8" fill="${shade(c, -0.25)}"/><rect x="8" y="24" width="14" height="56" rx="7" fill="${shade(c, -0.25)}"/><rect x="78" y="24" width="14" height="56" rx="7" fill="${shade(c, -0.25)}"/><path d="M50,42 L50,78" stroke="${shade(c, -0.35)}" stroke-width="2"/>`,
  /* Naturaleza */
  arbusto: () => [[36, 40, 18], [60, 38, 16], [50, 60, 20], [30, 62, 14], [70, 62, 13]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#4f7a3a"/><circle cx="${x - 3}" cy="${y - 3}" r="${r * 0.5}" fill="#6b9a4c"/>`).join(''),
  agua: () => `<path d="M14,50 C10,22 40,10 60,16 C86,22 94,48 84,68 C74,90 40,92 24,80 C14,72 16,62 14,50 Z" fill="#3d7fb0" stroke="#a8d4f0" stroke-width="3"/><path d="M30,44 q8,-6 16,0 t16,0 M36,62 q8,-6 16,0 t16,0" fill="none" stroke="#a8d4f0" stroke-width="3" stroke-linecap="round"/>`,
  /* Tecnología */
  terminal: () => `<rect x="10" y="30" width="80" height="48" rx="4" fill="#3d454e" stroke="#1d2126" stroke-width="3"/><rect x="18" y="18" width="64" height="30" rx="3" fill="#0e2a33" stroke="#5cc8ff" stroke-width="3"/><path d="M24,28 L46,28 M24,36 L60,36" stroke="#5cc8ff" stroke-width="3"/><rect x="22" y="56" width="56" height="14" rx="2" fill="#56606b"/>`,
  servidor: () => `<rect x="22" y="6" width="56" height="88" rx="4" fill="#2f353c" stroke="#111" stroke-width="3"/>` + [16, 30, 44, 58, 72].map(y => `<rect x="28" y="${y}" width="44" height="9" fill="#3d454e"/><circle cx="64" cy="${y + 4.5}" r="2.4" fill="${y % 28 ? '#39ff7a' : '#ff3b3b'}"/>`).join(''),
  torreta: c => `<circle cx="50" cy="56" r="30" fill="#56606b" stroke="#2f353c" stroke-width="4"/><rect x="44" y="6" width="12" height="44" rx="3" fill="#3d454e" stroke="#1d2126" stroke-width="2"/><circle cx="50" cy="56" r="16" fill="${c}" stroke="#1d2126" stroke-width="3"/><circle cx="50" cy="56" r="5" fill="#ff3b3b"/>`,
  camara: () => `<path d="M50,50 L14,8 L86,8 Z" fill="rgba(255,235,120,.3)"/><rect x="38" y="46" width="24" height="34" rx="5" fill="#2f353c" stroke="#111" stroke-width="2"/><circle cx="50" cy="52" r="5" fill="#ff3b3b"/>`,
  holograma: () => `<circle cx="50" cy="50" r="40" fill="rgba(92,200,255,.15)" stroke="#5cc8ff" stroke-width="2" stroke-dasharray="6 4"/><circle cx="50" cy="50" r="26" fill="none" stroke="#7df9ff" stroke-width="2"/><circle cx="50" cy="50" r="12" fill="#2f353c" stroke="#7df9ff" stroke-width="3"/><circle cx="50" cy="50" r="4" fill="#ffffff"/>`,
  mech: c => `<rect x="14" y="58" width="22" height="34" rx="5" fill="#56606b" stroke="#1d2126" stroke-width="3"/><rect x="64" y="58" width="22" height="34" rx="5" fill="#56606b" stroke="#1d2126" stroke-width="3"/><rect x="22" y="22" width="56" height="44" rx="10" fill="${c}" stroke="#1d2126" stroke-width="3"/><rect x="36" y="30" width="28" height="10" rx="3" fill="#5cc8ff"/><rect x="4" y="30" width="18" height="10" rx="3" fill="#3d454e"/><rect x="78" y="30" width="18" height="10" rx="3" fill="#3d454e"/><rect x="6" y="8" width="6" height="24" fill="#2f353c"/><rect x="88" y="8" width="6" height="24" fill="#2f353c"/>`,
  moto: c => `<rect x="42" y="8" width="16" height="84" rx="8" fill="#1d1d1d"/><rect x="38" y="28" width="24" height="44" rx="10" fill="${c}" stroke="rgba(0,0,0,.6)" stroke-width="3"/><path d="M26,30 L74,30" stroke="#8b939c" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="12" r="5" fill="#fff3b0"/>`,
  /* Magia */
  circulo: () => `<circle cx="50" cy="50" r="44" fill="rgba(150,90,255,.12)" stroke="#b98cff" stroke-width="3"/><circle cx="50" cy="50" r="34" fill="none" stroke="#b98cff" stroke-width="1.5" stroke-dasharray="3 5"/><path d="M50,14 L81,68 L19,68 Z M50,86 L19,32 L81,32 Z" fill="none" stroke="#d9c2ff" stroke-width="2.5"/>`,
  runa: () => `<path d="M30,12 L72,16 L84,52 L66,88 L26,84 L16,46 Z" fill="#6b665c" stroke="#3a3732" stroke-width="3"/><path d="M42,30 L58,30 L46,50 L60,70 M50,50 L40,70" fill="none" stroke="#7df9ff" stroke-width="5" stroke-linecap="round"/>`,
  portal: () => `<ellipse cx="50" cy="50" rx="34" ry="44" fill="#2a1450" stroke="#b98cff" stroke-width="5"/><path d="M50,22 C70,30 66,62 50,64 C38,64 36,48 48,46 C56,46 56,54 50,54" fill="none" stroke="#e7d4ff" stroke-width="4" stroke-linecap="round"/>`,
  cristal: () => `<path d="M50,8 L64,30 L58,78 L42,78 L36,30 Z" fill="#7df9ff" stroke="#2a8aa0" stroke-width="3"/><path d="M26,40 L36,52 L34,82 L22,80 L18,52 Z M74,40 L82,52 L78,80 L66,82 L64,52 Z" fill="#5cc8ff" stroke="#2a8aa0" stroke-width="3"/><path d="M50,8 L50,78" stroke="#e8fbff" stroke-width="2"/>`,
  altar: () => `<rect x="14" y="30" width="72" height="40" rx="4" fill="#8b8478" stroke="#4a463f" stroke-width="3"/><rect x="22" y="38" width="56" height="24" fill="#a39d90"/>` + [22, 78].map(x => `<circle cx="${x}" cy="26" r="6" fill="#efe6d0"/><circle cx="${x}" cy="20" r="4" fill="#ffb347"/>`).join('') + `<circle cx="50" cy="50" r="7" fill="#a3281b"/>`,
  pocion: () => `<circle cx="50" cy="60" r="28" fill="#4ad97b" stroke="#1d5a33" stroke-width="3"/><rect x="42" y="14" width="16" height="22" fill="#cfe9ff" stroke="#5b7b8c" stroke-width="3"/><rect x="40" y="8" width="20" height="8" rx="2" fill="#8a5a2b"/><circle cx="40" cy="52" r="6" fill="#b5f5c8"/>`,
  libro: () => `<path d="M50,24 C38,16 20,16 10,22 L10,80 C20,74 38,74 50,82 C62,74 80,74 90,80 L90,22 C80,16 62,16 50,24 Z" fill="#efe6d0" stroke="#5a3a1c" stroke-width="3"/><path d="M50,24 L50,82" stroke="#5a3a1c" stroke-width="2"/><path d="M18,34 L42,34 M18,44 L42,44 M58,34 L82,34 M58,44 L82,44 M58,54 L76,54" stroke="#8c7a5a" stroke-width="2"/><circle cx="30" cy="60" r="7" fill="none" stroke="#a3281b" stroke-width="2"/>`,
  caldero: () => `<circle cx="50" cy="54" r="38" fill="#1d1d1d" stroke="#000" stroke-width="3"/><circle cx="50" cy="54" r="28" fill="#4ad97b"/>` + [[40, 48, 6], [58, 58, 5], [52, 42, 4], [44, 64, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#b5f5c8"/>`).join(''),
  /* Ciberespacio */
  nodo: () => `<path d="M50,8 L86,29 L86,71 L50,92 L14,71 L14,29 Z" fill="#052b12" stroke="#39ff7a" stroke-width="3"/><path d="M50,8 L50,92 M14,29 L86,71 M86,29 L14,71" stroke="#39ff7a" stroke-width="1" opacity=".5"/><circle cx="50" cy="50" r="12" fill="#39ff7a"/>`,
  firewall: () => `<rect x="4" y="30" width="92" height="40" fill="rgba(255,59,59,.18)" stroke="#ff3b3b" stroke-width="3"/>` + [16, 30, 44, 58, 72, 86].map(x => `<path d="M${x},30 L${x},70" stroke="#ff3b3b" stroke-width="2"/>`).join('') + `<path d="M4,50 L96,50" stroke="#ff3b3b" stroke-width="2"/>`,
  programa: c => `<path d="M50,8 L88,50 L50,92 L12,50 Z" fill="${shade(c, -0.6)}" stroke="${c}" stroke-width="4"/><path d="M50,24 L72,50 L50,76 L28,50 Z" fill="none" stroke="${c}" stroke-width="2"/><circle cx="50" cy="50" r="7" fill="${c}"/>`,
  salida: () => `<circle cx="50" cy="50" r="40" fill="#052b12" stroke="#39ff7a" stroke-width="4"/><path d="M32,36 C32,30 38,28 42,32 L46,40 C48,44 44,46 42,48 C46,56 52,60 58,62 C60,58 62,56 66,58 L72,62 C76,66 72,72 66,72 C46,72 32,56 32,36 Z" fill="#39ff7a"/>`,
  codigo: () => `<rect x="6" y="6" width="88" height="88" rx="4" fill="#020a04" stroke="#39ff7a" stroke-width="2"/>` + [16, 30, 44, 58, 72, 86].map((x, i) => `<path d="M${x},${10 + (i * 13) % 30} L${x},${50 + (i * 17) % 40}" stroke="#39ff7a" stroke-width="5" stroke-dasharray="4 4" opacity="${0.5 + (i % 3) * 0.2}"/>`).join(''),
  glitch: () => `<rect x="18" y="22" width="40" height="22" fill="#ff3fa4" opacity=".85"/><rect x="34" y="40" width="48" height="20" fill="#3ff0ff" opacity=".85"/><rect x="12" y="58" width="36" height="18" fill="#39ff7a" opacity=".85"/><rect x="52" y="66" width="30" height="10" fill="#ffffff" opacity=".8"/>`,
  /* Marcadores */
  objetivo: () => `<circle cx="50" cy="50" r="40" fill="none" stroke="#e05a4f" stroke-width="7"/><circle cx="50" cy="50" r="24" fill="none" stroke="#e05a4f" stroke-width="7"/><circle cx="50" cy="50" r="8" fill="#e05a4f"/>`,
  peligro: () => `<path d="M50,10 L92,86 L8,86 Z" fill="#ffd23f" stroke="#1d1d1d" stroke-width="5" stroke-linejoin="round"/><path d="M50,36 L50,62" stroke="#1d1d1d" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="75" r="5" fill="#1d1d1d"/>`,
  pista: () => `<circle cx="42" cy="42" r="26" fill="rgba(160,210,255,.35)" stroke="#2f353c" stroke-width="7"/><path d="M60,60 L88,88" stroke="#6b4220" stroke-width="11" stroke-linecap="round"/>`,
  trampa: () => `<circle cx="50" cy="50" r="38" fill="#56606b" stroke="#2f353c" stroke-width="4"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M50,16 L55,34 L45,34 Z" fill="#d8dde2" transform="rotate(${a} 50 50)"/>`).join('') + `<circle cx="50" cy="50" r="8" fill="#2f353c"/>`,
  niebla: () => [[34, 44, 24], [62, 40, 22], [50, 62, 26], [26, 64, 16], [76, 62, 16]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#cfd5db" opacity=".55"/>`).join(''),
  fuego: () => `<path d="M50,6 C62,26 80,34 76,62 C74,82 60,94 50,94 C36,94 22,82 24,62 C26,46 38,40 40,24 C46,34 48,40 50,6 Z" fill="#ff7a1f"/><path d="M50,40 C58,52 66,58 62,74 C60,84 56,88 50,88 C42,88 36,82 38,72 C40,62 48,58 50,40 Z" fill="#ffd23f"/>`,
  llave: () => `<circle cx="30" cy="50" r="18" fill="none" stroke="#d4af37" stroke-width="9"/><path d="M48,50 L92,50 M78,50 L78,64 M88,50 L88,60" stroke="#d4af37" stroke-width="9" stroke-linecap="round"/>`,
  tesoro: () => [[34, 60], [52, 64], [68, 58], [44, 46], [60, 44], [52, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#e8c14a" stroke="#9a7a1a" stroke-width="3"/><circle cx="${x}" cy="${y}" r="6" fill="none" stroke="#9a7a1a" stroke-width="2"/>`).join(''),
});


/* ---------- Mobiliario y objetos de distintas épocas ---------- */
Object.assign(PIECE_ART, {
  /* Medieval / fantasía */
  banco: () => `<rect x="6" y="34" width="88" height="22" rx="3" fill="#9a6a3a" stroke="#4a2e14" stroke-width="3"/><rect x="6" y="62" width="88" height="8" rx="2" fill="#6b4220"/><path d="M14,34 L14,56 M86,34 L86,56" stroke="#4a2e14" stroke-width="3"/>`,
  trono: () => `<rect x="20" y="10" width="60" height="22" rx="4" fill="#8a2a2a" stroke="#d4af37" stroke-width="3"/><rect x="24" y="30" width="52" height="50" rx="5" fill="#a3362a" stroke="#d4af37" stroke-width="3"/><rect x="12" y="30" width="12" height="46" rx="3" fill="#7a2a2a" stroke="#d4af37" stroke-width="2"/><rect x="76" y="30" width="12" height="46" rx="3" fill="#7a2a2a" stroke="#d4af37" stroke-width="2"/><path d="M38,10 L44,2 L50,10 L56,2 L62,10" fill="#d4af37"/>`,
  chimenea: () => `<rect x="14" y="14" width="72" height="72" fill="#7d786f" stroke="#45433e" stroke-width="4"/><rect x="26" y="26" width="48" height="48" fill="#1d1a17"/><circle cx="50" cy="52" r="14" fill="#ff9a2e"/><circle cx="50" cy="54" r="7" fill="#fff3b0"/>`,
  armero: () => `<rect x="8" y="36" width="84" height="28" fill="#6b4220" stroke="#3a2412" stroke-width="3"/>` + [20, 36, 52, 68, 84].map((x, i) => `<path d="M${x},18 L${x},82" stroke="${i % 2 ? '#c0c6cc' : '#8b939c'}" stroke-width="4" stroke-linecap="round"/><path d="M${x - 6},28 L${x + 6},28" stroke="#5a3a1c" stroke-width="4"/>`).join(''),
  estandarte: c => `<circle cx="50" cy="16" r="6" fill="#d4af37"/><rect x="47" y="14" width="6" height="76" fill="#5a3a1c"/><path d="M53,22 L90,22 L80,40 L90,58 L53,58 Z" fill="${c}" stroke="${shade(c, -0.4)}" stroke-width="2"/>`,
  yunque: () => `<path d="M14,36 L70,36 C82,36 92,42 92,48 L70,48 L66,58 L74,72 L26,72 L34,58 L30,48 L14,48 Z" fill="#4d555e" stroke="#1d2126" stroke-width="3"/><rect x="24" y="72" width="52" height="12" fill="#6b4220"/>`,
  caballo: c => `<ellipse cx="50" cy="58" rx="16" ry="28" fill="#8a5a2b" stroke="#4a2e14" stroke-width="3"/><ellipse cx="50" cy="20" rx="8" ry="14" fill="#8a5a2b" stroke="#4a2e14" stroke-width="3"/><path d="M50,8 L50,34" stroke="#3a2412" stroke-width="4"/><rect x="38" y="48" width="24" height="16" rx="3" fill="${c}"/><path d="M50,86 L50,96" stroke="#3a2412" stroke-width="5" stroke-linecap="round"/>`,
  sarcofago: () => `<path d="M30,6 L70,6 L80,30 L74,94 L26,94 L20,30 Z" fill="#8b8478" stroke="#4a463f" stroke-width="3"/><path d="M38,16 L62,16 L68,32 L64,84 L36,84 L32,32 Z" fill="#a39d90"/><circle cx="50" cy="30" r="7" fill="#8b8478"/><path d="M50,40 L50,74 M40,52 L60,52" stroke="#6b665c" stroke-width="3"/>`,
  candelabro: () => `<circle cx="50" cy="50" r="30" fill="url(#cg)"/><defs><radialGradient id="cg"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="12" fill="#5a4a2a" stroke="#d4af37" stroke-width="3"/>` + [[50, 30], [33, 60], [67, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#efe6d0"/><circle cx="${x}" cy="${y}" r="3" fill="#ffb347"/>`).join(''),
  estatua: () => `<rect x="18" y="18" width="64" height="64" fill="#8b8478" stroke="#4a463f" stroke-width="3"/><circle cx="50" cy="44" r="14" fill="#b5ae9f" stroke="#6b665c" stroke-width="2"/><path d="M30,74 C32,58 68,58 70,74 Z" fill="#b5ae9f" stroke="#6b665c" stroke-width="2"/>`,
  mesa_alquimia: () => `<rect x="8" y="24" width="84" height="52" rx="4" fill="#6b4220" stroke="#3a2412" stroke-width="3"/><circle cx="26" cy="44" r="9" fill="#4ad97b" stroke="#1d5a33" stroke-width="2"/><circle cx="46" cy="58" r="7" fill="#b98cff" stroke="#4a2a80" stroke-width="2"/><rect x="60" y="34" width="22" height="16" fill="#efe6d0" stroke="#8c7a5a"/><circle cx="74" cy="64" r="6" fill="#ff7a1f"/>`,
  espejo: () => `<ellipse cx="50" cy="50" rx="30" ry="40" fill="#d4af37"/><ellipse cx="50" cy="50" rx="23" ry="33" fill="#b9d6e8"/><path d="M38,30 L52,22 M36,44 L58,30" stroke="#fff" stroke-width="3" opacity=".7"/>`,
  /* Contemporáneo */
  escritorio: () => `<rect x="6" y="22" width="88" height="56" rx="3" fill="#7a5a3a" stroke="#3a2412" stroke-width="3"/><rect x="34" y="28" width="32" height="20" rx="2" fill="#1d2126" stroke="#5cc8ff" stroke-width="2"/><rect x="30" y="54" width="40" height="10" rx="2" fill="#56606b"/><circle cx="80" cy="64" r="5" fill="#efe6d0"/>`,
  silla_oficina: () => `<circle cx="50" cy="50" r="38" fill="none" stroke="#2f3237" stroke-width="5" stroke-dasharray="6 18"/><rect x="26" y="30" width="48" height="46" rx="12" fill="#2f3237" stroke="#111" stroke-width="3"/><rect x="24" y="18" width="52" height="16" rx="6" fill="#1d1d1d"/>`,
  nevera: () => `<rect x="20" y="10" width="60" height="80" rx="6" fill="#e6edf2" stroke="#8b939c" stroke-width="3"/><path d="M20,38 L80,38" stroke="#8b939c" stroke-width="3"/><rect x="70" y="18" width="4" height="14" fill="#8b939c"/><rect x="70" y="46" width="4" height="22" fill="#8b939c"/>`,
  tele: () => `<rect x="6" y="40" width="88" height="14" rx="3" fill="#1d1d1d"/><rect x="36" y="54" width="28" height="22" rx="3" fill="#56606b"/><path d="M10,40 L90,40" stroke="#5cc8ff" stroke-width="2"/>`,
  lampara: () => `<circle cx="50" cy="50" r="40" fill="url(#lg)"/><defs><radialGradient id="lg"><stop offset="0" stop-color="#fff3b0" stop-opacity=".8"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="16" fill="#efe6d0" stroke="#c9a15b" stroke-width="3"/>`,
  planta: () => `<circle cx="50" cy="50" r="18" fill="#8a4a33" stroke="#4a2e14" stroke-width="3"/>` + [0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="50" cy="26" rx="9" ry="20" fill="#4f8a3a" transform="rotate(${a} 50 50)"/>`).join('') + `<circle cx="50" cy="50" r="8" fill="#3f7a33"/>`,
  papelera: () => `<circle cx="50" cy="50" r="26" fill="#56606b" stroke="#2f353c" stroke-width="4"/><circle cx="50" cy="50" r="18" fill="#2f353c"/><path d="M40,46 L58,54 M44,58 L56,42" stroke="#c9c2b0" stroke-width="3"/>`,
  antena: () => `<circle cx="50" cy="50" r="10" fill="#56606b" stroke="#1d2126" stroke-width="3"/><path d="M50,50 L50,8 M50,50 L14,80 M50,50 L86,80" stroke="#8b939c" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="8" r="5" fill="#ff3b3b"/>`,
  mesa_billar: () => `<rect x="6" y="20" width="88" height="60" rx="6" fill="#5a3a1c"/><rect x="14" y="28" width="72" height="44" fill="#2f7a3f"/>` + [[14, 28], [50, 28], [86, 28], [14, 72], [50, 72], [86, 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#111"/>`).join('') + `<circle cx="40" cy="50" r="4" fill="#fff"/><circle cx="62" cy="46" r="4" fill="#a3281b"/>`,
  /* Futurista */
  consola: () => `<path d="M10,70 L20,30 L80,30 L90,70 Z" fill="#3d454e" stroke="#1d2126" stroke-width="3"/><rect x="26" y="36" width="48" height="14" rx="2" fill="#0e2a33" stroke="#5cc8ff" stroke-width="2"/>` + [30, 42, 54, 66].map((x, i) => `<rect x="${x}" y="56" width="8" height="6" fill="${['#39ff7a', '#ffd23f', '#ff3b3b', '#5cc8ff'][i]}"/>`).join(''),
  criogenia: () => `<rect x="24" y="6" width="52" height="88" rx="24" fill="#a9b3bd" stroke="#3d454e" stroke-width="3"/><rect x="32" y="16" width="36" height="62" rx="16" fill="#9fd3ef" opacity=".85"/><path d="M40,30 L60,30 M38,46 L62,46 M40,62 L60,62" stroke="#e8f6ff" stroke-width="2"/><circle cx="50" cy="86" r="3" fill="#39ff7a"/>`,
  silla_mando: c => `<rect x="24" y="30" width="52" height="46" rx="10" fill="${c}" stroke="#1d2126" stroke-width="3"/><rect x="22" y="14" width="56" height="18" rx="8" fill="#3d454e"/><rect x="10" y="40" width="14" height="30" rx="4" fill="#56606b"/><rect x="76" y="40" width="14" height="30" rx="4" fill="#56606b"/><circle cx="17" cy="48" r="3" fill="#39ff7a"/><circle cx="83" cy="48" r="3" fill="#ff3b3b"/>`,
  mesa_holo: () => `<circle cx="50" cy="50" r="40" fill="#3d454e" stroke="#1d2126" stroke-width="3"/><circle cx="50" cy="50" r="30" fill="rgba(92,200,255,.25)" stroke="#5cc8ff" stroke-width="2"/><path d="M50,26 L70,62 L30,62 Z" fill="none" stroke="#7df9ff" stroke-width="2"/><circle cx="50" cy="50" r="5" fill="#ffffff"/>`,
  contenedor: c => `<rect x="8" y="14" width="84" height="72" rx="3" fill="${c}" stroke="rgba(0,0,0,.55)" stroke-width="3"/>` + [22, 36, 50, 64, 78].map(x => `<path d="M${x},18 L${x},82" stroke="rgba(0,0,0,.3)" stroke-width="3"/>`).join(''),
  reactor: () => `<circle cx="50" cy="50" r="40" fill="#2f353c" stroke="#111" stroke-width="3"/><circle cx="50" cy="50" r="28" fill="none" stroke="#ffd23f" stroke-width="6" stroke-dasharray="10 6"/><circle cx="50" cy="50" r="14" fill="#7df9ff"/><circle cx="50" cy="50" r="6" fill="#fff"/>`,
  silla_red: () => `<rect x="26" y="26" width="48" height="56" rx="10" fill="#3d454e" stroke="#111" stroke-width="3"/><rect x="28" y="12" width="44" height="18" rx="8" fill="#2f353c"/><path d="M50,12 C50,0 80,4 90,14 M50,12 C50,0 20,4 10,14" fill="none" stroke="#39ff7a" stroke-width="3"/><circle cx="50" cy="20" r="4" fill="#39ff7a"/>`,
});

const PIECE_NAMES = {
  galeon: 'Galeón', bergantin: 'Bergantín', bote: 'Bote', kraken: 'Kraken', isla: 'Isla', arrecife: 'Arrecife', barril: 'Barril',
  caza: 'Caza estelar', fragata: 'Fragata', crucero: 'Crucero', estacion: 'Estación', asteroide: 'Asteroide', mina: 'Mina espacial', dron: 'Dron',
  dragon: 'Dragón', arbol: 'Árbol', roca: 'Roca', cofre: 'Cofre', hoguera: 'Hoguera', muro: 'Muro',
  coche: 'Coche', farola: 'Farola', caja: 'Caja', barricada: 'Barricada',
  puerta: 'Puerta', ventana: 'Ventana', escalera: 'Escalera', columna: 'Columna',
  mesa: 'Mesa', silla: 'Silla', cama: 'Cama', estanteria: 'Estantería', sofa: 'Sofá',
  arbusto: 'Arbusto', agua: 'Agua', terminal: 'Terminal', servidor: 'Servidor', torreta: 'Torreta', camara: 'Cámara', holograma: 'Holograma',
  mech: 'Mecha', moto: 'Moto', circulo: 'Círculo mágico', runa: 'Runa', portal: 'Portal', cristal: 'Cristal', altar: 'Altar', pocion: 'Poción',
  libro: 'Grimorio', caldero: 'Caldero', nodo: 'Nodo de datos', firewall: 'Cortafuegos', programa: 'Programa', salida: 'Salida',
  codigo: 'Lluvia de código', glitch: 'Fallo (glitch)', objetivo: 'Objetivo', peligro: 'Peligro', pista: 'Pista', trampa: 'Trampa',
  niebla: 'Niebla', fuego: 'Fuego', llave: 'Llave', tesoro: 'Tesoro',
  banco: 'Banco', trono: 'Trono', chimenea: 'Chimenea', armero: 'Armero', estandarte: 'Estandarte', yunque: 'Yunque', caballo: 'Caballo',
  sarcofago: 'Sarcófago', candelabro: 'Candelabro', estatua: 'Estatua', mesa_alquimia: 'Mesa de alquimia', espejo: 'Espejo mágico',
  escritorio: 'Escritorio', silla_oficina: 'Silla de oficina', nevera: 'Nevera', tele: 'Televisor', lampara: 'Lámpara', planta: 'Planta',
  papelera: 'Papelera', antena: 'Antena', mesa_billar: 'Mesa de billar', consola: 'Consola', criogenia: 'Cápsula criogénica',
  silla_mando: 'Silla de mando', mesa_holo: 'Mesa holográfica', contenedor: 'Contenedor', reactor: 'Reactor', silla_red: 'Silla de conexión',
};

/* ---------- Tercera tanda: elementos comunes y no tan comunes ---------- */
const shadowBox = (x, y, w, h, rx = 4) => `<rect x="${x + 3}" y="${y + 3}" width="${w}" height="${h}" rx="${rx}" fill="rgba(0,0,0,.3)"/>`;
Object.assign(PIECE_ART, {
  /* Estructuras */
  puerta_doble: () => `<rect x="0" y="42" width="14" height="16" fill="#6e6a62"/><rect x="86" y="42" width="14" height="16" fill="#6e6a62"/><rect x="14" y="45" width="36" height="10" rx="2" fill="#8a5a2b" stroke="#3a2412" stroke-width="2" transform="rotate(-30 15 50)"/><rect x="50" y="45" width="36" height="10" rx="2" fill="#8a5a2b" stroke="#3a2412" stroke-width="2" transform="rotate(30 85 50)"/><path d="M16,50 A34,34 0 0 1 46,32 M84,50 A34,34 0 0 0 54,32" fill="none" stroke="#3a2412" stroke-width="1.5" stroke-dasharray="3 3"/>`,
  porton: () => `<rect x="0" y="40" width="12" height="20" fill="#5f5a51"/><rect x="88" y="40" width="12" height="20" fill="#5f5a51"/><path d="M12,50 L88,50" stroke="#2b2b2b" stroke-width="4"/>` + [18, 28, 38, 48, 58, 68, 78].map(x => `<path d="M${x},43 L${x},57" stroke="#2b2b2b" stroke-width="3"/><circle cx="${x}" cy="42" r="2.5" fill="#2b2b2b"/>`).join(''),
  arco: () => `<path d="M8,64 L8,46 A42,30 0 0 1 92,46 L92,64 L78,64 L78,48 A28,18 0 0 0 22,48 L22,64 Z" fill="#8b8478" stroke="#4a463f" stroke-width="3"/><path d="M50,16 L50,26" stroke="#4a463f" stroke-width="3"/>`,
  pozo: () => `<circle cx="53" cy="53" r="38" fill="rgba(0,0,0,.3)"/><circle cx="50" cy="50" r="38" fill="#8b8478" stroke="#4a463f" stroke-width="3"/><circle cx="50" cy="50" r="26" fill="#1d3b55"/><circle cx="50" cy="50" r="26" fill="none" stroke="#5f5a51" stroke-width="3" stroke-dasharray="8 3"/><rect x="8" y="46" width="84" height="8" fill="#6b4220" stroke="#3a2412" stroke-width="2"/><rect x="42" y="42" width="16" height="16" fill="#8a5a2b" stroke="#3a2412" stroke-width="2"/>`,
  tienda: c => `<path d="M50,8 L92,86 L8,86 Z" fill="rgba(0,0,0,.3)" transform="translate(3,3)"/><path d="M50,8 L92,86 L8,86 Z" fill="#b59a62" stroke="#5a4a2c" stroke-width="3"/><path d="M50,8 L50,86" stroke="#5a4a2c" stroke-width="3"/><path d="M50,8 L32,86 M50,8 L68,86" stroke="#9c834f" stroke-width="2"/><path d="M42,86 L50,66 L58,86" fill="#3a2e1c"/><circle cx="50" cy="8" r="4" fill="${c}"/>`,
  torre: c => `<circle cx="53" cy="53" r="44" fill="rgba(0,0,0,.35)"/><circle cx="50" cy="50" r="44" fill="#7d786f" stroke="#3f3b35" stroke-width="3"/>` + Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return `<rect x="${(50 + Math.cos(a) * 40 - 5).toFixed(1)}" y="${(50 + Math.sin(a) * 40 - 5).toFixed(1)}" width="10" height="10" fill="#5f5a51"/>`; }).join('') + `<circle cx="50" cy="50" r="30" fill="#9a6a3a"/><path d="M20,50 L80,50 M50,20 L50,80" stroke="#80562c" stroke-width="2"/><rect x="42" y="42" width="16" height="16" fill="#3a2412"/><path d="M50,30 L62,36 L50,42 Z" fill="${c}"/>`,
  escotilla: () => `<circle cx="50" cy="50" r="40" fill="#4d555e" stroke="#2f353c" stroke-width="4"/><circle cx="50" cy="50" r="30" fill="#6c757e" stroke="#2f353c" stroke-width="2"/><circle cx="50" cy="50" r="10" fill="none" stroke="#d9c35a" stroke-width="4"/><path d="M50,22 L50,40 M50,60 L50,78 M22,50 L40,50 M60,50 L78,50" stroke="#2f353c" stroke-width="4"/>`,
  ascensor: () => `<rect x="10" y="10" width="80" height="80" rx="4" fill="#5c6670" stroke="#2f353c" stroke-width="3"/><rect x="18" y="18" width="64" height="64" fill="#8b949e"/><path d="M50,18 L50,82" stroke="#2f353c" stroke-width="3"/><path d="M36,46 L42,38 L48,46 Z M52,54 L58,62 L64,54 Z" fill="#fff"/>`,
  compuerta: () => `<rect x="0" y="34" width="100" height="32" fill="#3d454e" stroke="#111" stroke-width="3"/><rect x="6" y="38" width="42" height="24" fill="#6c757e"/><rect x="52" y="38" width="42" height="24" fill="#6c757e"/>` + [10, 22, 34, 56, 68, 80].map(x => `<path d="M${x},38 L${x + 8},62" stroke="#d9c35a" stroke-width="4"/>`).join('') + `<circle cx="50" cy="50" r="4" fill="#ff3b3b"/>`,
  campo_fuerza: () => `<rect x="2" y="38" width="96" height="24" rx="12" fill="rgba(90,200,255,.28)" stroke="#5ac8ff" stroke-width="2"/><path d="M6,50 Q20,40 34,50 T62,50 T94,50" fill="none" stroke="#cfefff" stroke-width="2"/><circle cx="4" cy="50" r="6" fill="#2f353c" stroke="#5ac8ff" stroke-width="2"/><circle cx="96" cy="50" r="6" fill="#2f353c" stroke="#5ac8ff" stroke-width="2"/>`,
  lapida: () => shadowBox(28, 20, 44, 60, 20) + `<path d="M28,80 L28,40 A22,22 0 0 1 72,40 L72,80 Z" fill="#8b8478" stroke="#4a463f" stroke-width="3"/><path d="M50,36 L50,62 M40,46 L60,46" stroke="#4a463f" stroke-width="4"/><rect x="22" y="80" width="56" height="8" fill="#6f8f4e"/>`,
  jaula: () => `<rect x="12" y="12" width="76" height="76" fill="rgba(0,0,0,.2)" stroke="#2b2b2b" stroke-width="4"/>` + [27, 42, 58, 73].map(v => `<path d="M${v},12 L${v},88 M12,${v} L88,${v}" stroke="#3a3a3a" stroke-width="3"/>`).join('') + `<circle cx="88" cy="50" r="5" fill="#b38b2d"/>`,
  ruinas: () => `<path d="M8,20 L40,20 L40,30 L18,30 L18,62 L8,62 Z" fill="#8b8478" stroke="#4a463f" stroke-width="3"/><path d="M60,86 L92,86 L92,50 L82,50 L82,76 L60,76 Z" fill="#8b8478" stroke="#4a463f" stroke-width="3"/>` + [[50, 44, 7], [62, 30, 5], [30, 74, 6], [44, 62, 4], [70, 60, 4]].map(([x, y, r]) => `<rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 1.6}" rx="2" fill="#a39d90" stroke="#4a463f" stroke-width="1.5" transform="rotate(${x * 3} ${x} ${y})"/>`).join(''),
  /* Mobiliario */
  taburete: () => `<circle cx="53" cy="53" r="22" fill="rgba(0,0,0,.3)"/><circle cx="50" cy="50" r="22" fill="#9a6a3a" stroke="#4a2e14" stroke-width="3"/><circle cx="50" cy="50" r="14" fill="none" stroke="#80562c" stroke-width="2"/>`,
  mesa_redonda: () => `<circle cx="53" cy="53" r="38" fill="rgba(0,0,0,.3)"/><circle cx="50" cy="50" r="38" fill="#9a6a3a" stroke="#4a2e14" stroke-width="3"/><circle cx="50" cy="50" r="28" fill="none" stroke="#80562c" stroke-width="2"/><circle cx="50" cy="50" r="6" fill="#efe6d0"/><circle cx="50" cy="45" r="3" fill="#ffb347"/>`,
  barra: () => shadowBox(4, 30, 92, 40) + `<rect x="4" y="30" width="92" height="40" rx="6" fill="#6b4220" stroke="#3a2412" stroke-width="3"/><rect x="4" y="30" width="92" height="12" rx="4" fill="#9a6a3a"/>` + [16, 36, 56, 76].map(x => `<circle cx="${x}" cy="56" r="5" fill="#cfe9ff" stroke="#5b7b8c" stroke-width="2"/>`).join(''),
  piano: () => shadowBox(10, 14, 80, 72, 10) + `<path d="M10,20 L90,20 L90,86 L60,86 C50,60 24,62 10,50 Z" fill="#1d1d1d" stroke="#000" stroke-width="3"/><rect x="10" y="14" width="80" height="10" fill="#efe6d0"/>` + Array.from({ length: 12 }, (_, i) => `<rect x="${13 + i * 6.5}" y="14" width="3" height="6" fill="#111"/>`).join('') + `<rect x="36" y="2" width="28" height="9" rx="2" fill="#4a2e14"/>`,
  banera: () => shadowBox(22, 6, 56, 88, 26) + `<rect x="22" y="6" width="56" height="88" rx="26" fill="#f3f3f0" stroke="#8b949e" stroke-width="3"/><rect x="30" y="16" width="40" height="70" rx="20" fill="#9fd3e8"/><circle cx="50" cy="22" r="4" fill="#8b949e"/>`,
  vater: () => `<rect x="30" y="8" width="40" height="22" rx="4" fill="#f3f3f0" stroke="#8b949e" stroke-width="3"/><ellipse cx="50" cy="60" rx="22" ry="28" fill="#f3f3f0" stroke="#8b949e" stroke-width="3"/><ellipse cx="50" cy="62" rx="13" ry="18" fill="#9fd3e8"/>`,
  lavabo: () => `<rect x="14" y="20" width="72" height="56" rx="10" fill="#f3f3f0" stroke="#8b949e" stroke-width="3"/><ellipse cx="50" cy="52" rx="24" ry="16" fill="#cfe9ff" stroke="#8b949e" stroke-width="2"/><rect x="47" y="24" width="6" height="16" rx="2" fill="#8b949e"/>`,
  cocina: () => shadowBox(10, 14, 80, 72) + `<rect x="10" y="14" width="80" height="72" rx="4" fill="#d8d8d4" stroke="#5c6670" stroke-width="3"/>` + [[32, 36], [68, 36], [32, 66], [68, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" fill="#2b2b2b"/><circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#d2541e" stroke-width="2"/>`).join(''),
  horno: () => `<path d="M10,90 L10,46 A40,40 0 0 1 90,46 L90,90 Z" fill="#8a4a33" stroke="#4a2414" stroke-width="3"/><path d="M30,90 L30,62 A20,18 0 0 1 70,62 L70,90 Z" fill="#1d1d1d"/><path d="M40,90 Q44,74 50,82 Q56,70 60,90 Z" fill="#ffb347"/><circle cx="50" cy="26" r="6" fill="#3a3a3a"/>`,
  archivador: () => shadowBox(20, 10, 60, 80) + `<rect x="20" y="10" width="60" height="80" rx="3" fill="#8b949e" stroke="#4a5058" stroke-width="3"/>` + [12, 38, 64].map(y => `<rect x="24" y="${y + 2}" width="52" height="22" fill="#a7b0ba" stroke="#4a5058" stroke-width="1.5"/><rect x="42" y="${y + 10}" width="16" height="4" rx="2" fill="#4a5058"/>`).join(''),
  maquina: c => shadowBox(18, 12, 64, 76) + `<rect x="18" y="12" width="64" height="76" rx="5" fill="${c}" stroke="#222" stroke-width="3"/><rect x="24" y="18" width="36" height="58" fill="#cfe9ff" opacity=".8"/>` + [26, 38, 50, 62].map(y => `<path d="M26,${y} L58,${y}" stroke="#4a5058" stroke-width="2"/><circle cx="32" cy="${y - 4}" r="3" fill="#e05a4f"/><circle cx="44" cy="${y - 4}" r="3" fill="#ffd35c"/><circle cx="54" cy="${y - 4}" r="3" fill="#4ad97b"/>`).join('') + `<rect x="64" y="24" width="12" height="22" fill="#2b2b2b"/>`,
  cajero: () => `<rect x="20" y="20" width="60" height="62" rx="5" fill="#5c6670" stroke="#2f353c" stroke-width="3"/><rect x="28" y="26" width="44" height="22" fill="#4ad97b" opacity=".7"/><rect x="30" y="54" width="22" height="20" fill="#2f353c"/><rect x="58" y="56" width="14" height="4" fill="#111"/><rect x="58" y="66" width="14" height="6" fill="#d9c35a"/>`,
  taquillas: () => shadowBox(6, 26, 88, 48, 2) + `<rect x="6" y="26" width="88" height="48" fill="#6c7f8e" stroke="#2f353c" stroke-width="3"/>` + [6, 28, 50, 72].map(x => `<rect x="${x + 2}" y="28" width="18" height="44" fill="#7f93a3" stroke="#2f353c" stroke-width="1.5"/><path d="M${x + 6},34 L${x + 16},34 M${x + 6},38 L${x + 16},38" stroke="#2f353c" stroke-width="1.5"/><circle cx="${x + 16}" cy="52" r="2" fill="#d9c35a"/>`).join(''),
  camilla: () => shadowBox(26, 6, 48, 88) + `<rect x="26" y="6" width="48" height="88" rx="6" fill="#d8dde2" stroke="#5c6670" stroke-width="3"/><rect x="30" y="10" width="40" height="22" rx="5" fill="#fff"/><rect x="30" y="38" width="40" height="52" rx="3" fill="#8fc1d9"/><path d="M44,60 L56,60 M50,54 L50,66" stroke="#e05a4f" stroke-width="4"/>`,
  hidroponia: () => `<rect x="8" y="22" width="84" height="56" rx="8" fill="#cfe9ff" stroke="#5b7b8c" stroke-width="3" opacity=".9"/>` + [22, 40, 58, 76].map(x => [36, 64].map(y => `<circle cx="${x}" cy="${y}" r="8" fill="#4f9a3d"/><circle cx="${x - 2}" cy="${y - 2}" r="3" fill="#8fd16b"/>`).join('')).join('') + `<path d="M8,50 L92,50" stroke="#c48ad6" stroke-width="2"/>`,
  sacos: () => [[34, 40], [64, 38], [48, 64]].map(([x, y]) => `<ellipse cx="${x + 2}" cy="${y + 3}" rx="18" ry="16" fill="rgba(0,0,0,.3)"/><ellipse cx="${x}" cy="${y}" rx="18" ry="16" fill="#c9ad7a" stroke="#6b5530" stroke-width="2.5"/><path d="M${x - 5},${y - 12} L${x + 5},${y - 12}" stroke="#6b5530" stroke-width="3"/>`).join(''),
  alfombra_redonda: () => `<circle cx="50" cy="50" r="44" fill="#7a2a2a"/><circle cx="50" cy="50" r="38" fill="none" stroke="#d4af37" stroke-width="3"/><circle cx="50" cy="50" r="24" fill="#a3362a"/><path d="M50,30 L70,50 L50,70 L30,50 Z" fill="none" stroke="#d4af37" stroke-width="2"/>`,
  /* Vehículos */
  carro: c => shadowBox(26, 16, 48, 66) + `<rect x="26" y="16" width="48" height="66" rx="3" fill="#8a5a2b" stroke="#3a2412" stroke-width="3"/><path d="M26,32 L74,32 M26,48 L74,48 M26,64 L74,64" stroke="#5a3a1c" stroke-width="2"/><rect x="18" y="26" width="8" height="20" rx="2" fill="#3a2412"/><rect x="74" y="26" width="8" height="20" rx="2" fill="#3a2412"/><rect x="18" y="56" width="8" height="20" rx="2" fill="#3a2412"/><rect x="74" y="56" width="8" height="20" rx="2" fill="#3a2412"/><path d="M42,16 L42,2 M58,16 L58,2" stroke="#5a3a1c" stroke-width="3"/><rect x="34" y="70" width="32" height="8" fill="${c}"/>`,
  furgoneta: c => `<rect x="22" y="4" width="56" height="92" rx="8" fill="rgba(0,0,0,.35)" transform="translate(3,3)"/><rect x="22" y="4" width="56" height="92" rx="8" fill="${c}" stroke="rgba(0,0,0,.6)" stroke-width="3"/><rect x="28" y="12" width="44" height="14" rx="4" fill="#9fc1d9" opacity=".85"/><rect x="28" y="32" width="44" height="58" rx="3" fill="rgba(255,255,255,.15)"/><path d="M50,32 L50,90" stroke="rgba(0,0,0,.3)" stroke-width="2"/>`,
  helicoptero: c => `<ellipse cx="50" cy="44" rx="16" ry="24" fill="${c}" stroke="#222" stroke-width="3"/><ellipse cx="50" cy="34" rx="10" ry="10" fill="#9fc1d9"/><rect x="47" y="64" width="6" height="30" fill="${c}" stroke="#222" stroke-width="2"/><path d="M40,92 L60,92" stroke="#222" stroke-width="4"/><path d="M8,8 L92,80 M92,8 L8,80" stroke="#333" stroke-width="4" stroke-linecap="round" opacity=".75"/><circle cx="50" cy="44" r="4" fill="#222"/><path d="M26,30 L26,62 M74,30 L74,62" stroke="#444" stroke-width="3"/>`,
  lancha: c => `<path d="M50,6 C70,24 70,70 66,92 L34,92 C30,70 30,24 50,6 Z" fill="${c}" stroke="#222" stroke-width="3"/><path d="M50,16 C62,30 62,52 60,60 L40,60 C38,52 38,30 50,16 Z" fill="#f3f3f0"/><rect x="38" y="44" width="24" height="10" rx="3" fill="#9fc1d9"/><rect x="42" y="84" width="16" height="10" fill="#2b2b2b"/>`,
  capsula: c => `<path d="M50,6 C74,20 78,60 70,90 L30,90 C22,60 26,20 50,6 Z" fill="#d8dde2" stroke="#4a5058" stroke-width="3"/><circle cx="50" cy="38" r="12" fill="#9fc1d9" stroke="#4a5058" stroke-width="2"/><path d="M30,74 L70,74" stroke="${c}" stroke-width="5"/><path d="M38,90 L44,98 L56,98 L62,90" fill="#ff9f3f"/>`,
  tanque: c => shadowBox(18, 14, 64, 76, 6) + `<rect x="14" y="14" width="14" height="76" rx="5" fill="#3a3a3a"/><rect x="72" y="14" width="14" height="76" rx="5" fill="#3a3a3a"/>` + [20, 32, 44, 56, 68, 80].map(y => `<path d="M14,${y} L28,${y} M72,${y} L86,${y}" stroke="#555" stroke-width="2"/>`).join('') + `<rect x="26" y="20" width="48" height="66" rx="6" fill="${c}" stroke="#222" stroke-width="3"/><circle cx="50" cy="56" r="16" fill="${c}" stroke="#222" stroke-width="3"/><rect x="46" y="2" width="8" height="42" rx="2" fill="#333"/>`,
  bicicleta: c => `<ellipse cx="50" cy="20" rx="5" ry="14" fill="#222"/><ellipse cx="50" cy="80" rx="5" ry="14" fill="#222"/><path d="M50,24 L50,76" stroke="${c}" stroke-width="5"/><path d="M36,30 L64,30" stroke="#444" stroke-width="4" stroke-linecap="round"/><ellipse cx="50" cy="62" rx="5" ry="8" fill="#333"/>`,
  /* Naturaleza */
  pino: () => `<circle cx="54" cy="56" r="34" fill="rgba(0,0,0,.25)"/>` + [36, 26, 16].map((r, i) => `<path d="${Array.from({ length: 16 }, (_, k) => { const a = k / 16 * Math.PI * 2, rr = k % 2 ? r * 0.72 : r; return `${k ? 'L' : 'M'}${(50 + Math.cos(a) * rr).toFixed(1)},${(50 + Math.sin(a) * rr).toFixed(1)}`; }).join(' ')} Z" fill="${['#1f4a2a', '#2a5f36', '#357444'][i]}"/>`).join('') + `<circle cx="50" cy="50" r="4" fill="#5a3a1c"/>`,
  palmera: () => `<circle cx="54" cy="56" r="10" fill="rgba(0,0,0,.3)"/>` + Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2; const x = 50 + Math.cos(a) * 42, y = 50 + Math.sin(a) * 42; return `<path d="M50,50 Q${(50 + Math.cos(a + .4) * 26).toFixed(1)},${(50 + Math.sin(a + .4) * 26).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}" fill="none" stroke="#3f7a33" stroke-width="10" stroke-linecap="round"/><path d="M50,50 Q${(50 + Math.cos(a + .4) * 26).toFixed(1)},${(50 + Math.sin(a + .4) * 26).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}" fill="none" stroke="#6faa4f" stroke-width="2"/>`; }).join('') + `<circle cx="50" cy="50" r="7" fill="#7a5a33"/>`,
  tocon: () => `<circle cx="53" cy="53" r="24" fill="rgba(0,0,0,.3)"/><circle cx="50" cy="50" r="24" fill="#6b4220" stroke="#3a2412" stroke-width="3"/><circle cx="50" cy="50" r="18" fill="#c9a06a"/><circle cx="50" cy="50" r="12" fill="none" stroke="#9a7040" stroke-width="2"/><circle cx="50" cy="50" r="5" fill="none" stroke="#9a7040" stroke-width="2"/>`,
  tronco: () => `<rect x="8" y="38" width="84" height="24" rx="12" fill="rgba(0,0,0,.3)" transform="translate(3,3)"/><rect x="8" y="38" width="84" height="24" rx="12" fill="#6b4220" stroke="#3a2412" stroke-width="3"/><path d="M20,44 L60,44 M30,56 L78,56" stroke="#4a2e14" stroke-width="2"/><ellipse cx="86" cy="50" rx="6" ry="12" fill="#c9a06a" stroke="#3a2412" stroke-width="2"/>`,
  cactus: () => `<circle cx="53" cy="53" r="20" fill="rgba(0,0,0,.25)"/><circle cx="50" cy="50" r="20" fill="#4f8a3d" stroke="#2f5d27" stroke-width="3"/><circle cx="26" cy="40" r="10" fill="#4f8a3d" stroke="#2f5d27" stroke-width="2"/><circle cx="74" cy="60" r="10" fill="#4f8a3d" stroke="#2f5d27" stroke-width="2"/>` + Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return `<path d="M50,50 L${(50 + Math.cos(a) * 18).toFixed(1)},${(50 + Math.sin(a) * 18).toFixed(1)}" stroke="#2f5d27" stroke-width="1.5"/>`; }).join('') + `<circle cx="50" cy="50" r="4" fill="#ff7fbf"/>`,
  seta: () => `<circle cx="54" cy="54" r="38" fill="rgba(0,0,0,.3)"/><circle cx="50" cy="50" r="38" fill="#c0392b" stroke="#6e1f17" stroke-width="3"/>` + [[36, 36, 7], [62, 32, 6], [64, 60, 8], [38, 64, 6], [50, 48, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6f0dc"/>`).join(''),
  flores: () => [[30, 30, '#ff7fbf'], [62, 26, '#ffd35c'], [44, 54, '#c48ad6'], [72, 62, '#ff7fbf'], [28, 70, '#ffd35c'], [56, 80, '#7fc8ff']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="11" fill="#4f9a3d"/>` + [0, 1, 2, 3, 4].map(k => `<circle cx="${(x + Math.cos(k * 1.256) * 5).toFixed(1)}" cy="${(y + Math.sin(k * 1.256) * 5).toFixed(1)}" r="3.5" fill="${c}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="2.5" fill="#ffe27a"/>`).join(''),
  charco: () => `<path d="M18,50 C14,30 36,20 52,26 C70,18 90,34 84,52 C92,70 70,84 54,76 C36,86 16,72 18,50 Z" fill="#4a7fa8" opacity=".8" stroke="#8fc1d9" stroke-width="2"/><path d="M34,44 Q44,38 54,44" fill="none" stroke="#cfe9ff" stroke-width="2"/>`,
  crater: () => `<circle cx="50" cy="50" r="44" fill="#6f6a60"/><circle cx="50" cy="50" r="44" fill="none" stroke="#a39d90" stroke-width="6"/><circle cx="54" cy="54" r="28" fill="#3f3b35"/><circle cx="50" cy="50" r="28" fill="#55504a"/>` + [[22, 30, 4], [78, 68, 5], [70, 22, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#55504a"/>`).join(''),
  cueva: () => `<path d="M6,94 C6,40 24,10 50,10 C76,10 94,40 94,94 Z" fill="#6f6a60" stroke="#3f3b35" stroke-width="3"/><path d="M24,94 C24,56 34,34 50,34 C66,34 76,56 76,94 Z" fill="#111"/><path d="M36,40 L40,52 L44,40 M56,40 L60,52 L64,40" fill="#6f6a60"/>`,
  rocas: () => [[30, 36, 18], [66, 42, 14], [44, 70, 16], [74, 72, 9]].map(([x, y, r]) => `<circle cx="${x + 3}" cy="${y + 3}" r="${r}" fill="rgba(0,0,0,.3)"/><path d="M${x - r},${y} L${x - r * .5},${y - r} L${x + r * .6},${y - r * .9} L${x + r},${y + r * .1} L${x + r * .4},${y + r} L${x - r * .6},${y + r * .8} Z" fill="#8b8478" stroke="#4a463f" stroke-width="2"/>`).join(''),
  /* Tecnología y calle */
  generador: () => shadowBox(14, 20, 72, 60) + `<rect x="14" y="20" width="72" height="60" rx="6" fill="#d9c35a" stroke="#5a4a1c" stroke-width="3"/><circle cx="38" cy="50" r="16" fill="#3a3a3a"/>` + [0, 1, 2, 3, 4, 5].map(k => `<path d="M38,50 L${(38 + Math.cos(k * 1.05) * 14).toFixed(1)},${(50 + Math.sin(k * 1.05) * 14).toFixed(1)}" stroke="#888" stroke-width="2"/>`).join('') + `<rect x="62" y="30" width="16" height="10" fill="#2b2b2b"/><path d="M66,48 L74,48 L68,62 L76,62 L64,76 L68,64 L62,64 Z" fill="#2b2b2b"/>`,
  teletransporte: () => `<circle cx="50" cy="50" r="44" fill="#2f353c" stroke="#111" stroke-width="3"/><circle cx="50" cy="50" r="34" fill="#5ac8ff" opacity=".35"/><circle cx="50" cy="50" r="34" fill="none" stroke="#5ac8ff" stroke-width="3" stroke-dasharray="6 4"/><circle cx="50" cy="50" r="18" fill="#cfefff" opacity=".6"/>` + [0, 1, 2, 3].map(k => `<rect x="46" y="4" width="8" height="10" fill="#5ac8ff" transform="rotate(${k * 90} 50 50)"/>`).join(''),
  panel_solar: () => `<rect x="6" y="20" width="88" height="60" fill="#1d3b6b" stroke="#8b949e" stroke-width="3"/>` + [28, 50, 72].map(x => `<path d="M${x},20 L${x},80" stroke="#8b949e" stroke-width="1.5"/>`).join('') + [40, 60].map(y => `<path d="M6,${y} L94,${y}" stroke="#8b949e" stroke-width="1.5"/>`).join('') + `<path d="M10,24 L40,24" stroke="#7fb2ff" stroke-width="2" opacity=".6"/>`,
  robot: c => `<rect x="22" y="22" width="56" height="56" rx="10" fill="#8b949e" stroke="#2f353c" stroke-width="3"/><rect x="32" y="30" width="36" height="16" rx="4" fill="#111"/><circle cx="42" cy="38" r="4" fill="${c}"/><circle cx="58" cy="38" r="4" fill="${c}"/><rect x="10" y="40" width="12" height="26" rx="4" fill="#5c6670"/><rect x="78" y="40" width="12" height="26" rx="4" fill="#5c6670"/><path d="M38,58 L62,58" stroke="#2f353c" stroke-width="3"/><path d="M50,22 L50,10" stroke="#2f353c" stroke-width="3"/><circle cx="50" cy="8" r="4" fill="${c}"/>`,
  portatil: () => `<rect x="14" y="20" width="72" height="30" rx="3" fill="#2f353c" stroke="#111" stroke-width="2"/><rect x="18" y="24" width="64" height="22" fill="#39a0ff" opacity=".7"/><rect x="10" y="50" width="80" height="34" rx="3" fill="#8b949e" stroke="#4a5058" stroke-width="2"/>` + [56, 63, 70].map(y => `<path d="M16,${y} L84,${y}" stroke="#5c6670" stroke-width="3" stroke-dasharray="5 2"/>`).join('') + `<rect x="40" y="74" width="20" height="7" rx="1" fill="#5c6670"/>`,
  semaforo: () => `<rect x="34" y="8" width="32" height="84" rx="8" fill="#2b2b2b" stroke="#111" stroke-width="3"/><circle cx="50" cy="26" r="10" fill="#e05a4f"/><circle cx="50" cy="50" r="10" fill="#5a4a1c"/><circle cx="50" cy="74" r="10" fill="#1f4a2a"/>`,
  cabina: () => shadowBox(18, 18, 64, 64, 4) + `<rect x="18" y="18" width="64" height="64" rx="4" fill="#c0392b" stroke="#6e1f17" stroke-width="3"/><rect x="26" y="26" width="48" height="48" fill="#cfe9ff" opacity=".6"/><rect x="40" y="36" width="20" height="26" rx="3" fill="#2b2b2b"/><rect x="18" y="18" width="64" height="8" fill="#e8d39a"/>`,
  buzon: () => `<rect x="30" y="24" width="40" height="52" rx="18" fill="#d9b42a" stroke="#5a4a1c" stroke-width="3"/><rect x="38" y="38" width="24" height="5" rx="2" fill="#2b2b2b"/><path d="M40,58 L60,58" stroke="#5a4a1c" stroke-width="2"/>`,
  hidrante: () => `<circle cx="50" cy="50" r="22" fill="#c0392b" stroke="#6e1f17" stroke-width="3"/><rect x="18" y="44" width="14" height="12" fill="#a33024" stroke="#6e1f17" stroke-width="2"/><rect x="68" y="44" width="14" height="12" fill="#a33024" stroke="#6e1f17" stroke-width="2"/><circle cx="50" cy="50" r="8" fill="#e8d39a"/>`,
  contenedor_basura: c => shadowBox(10, 22, 80, 56) + `<rect x="10" y="22" width="80" height="56" rx="4" fill="${c}" stroke="#222" stroke-width="3"/><path d="M50,22 L50,78" stroke="rgba(0,0,0,.4)" stroke-width="3"/>` + [20, 32, 64, 76].map(x => `<path d="M${x},30 L${x},70" stroke="rgba(0,0,0,.2)" stroke-width="2"/>`).join(''),
  /* Magia */
  bola_cristal: () => `<rect x="30" y="64" width="40" height="16" rx="4" fill="#5a3a1c" stroke="#2b1a0b" stroke-width="2"/><circle cx="50" cy="48" r="26" fill="#c48ad6" opacity=".85" stroke="#5b2a6b" stroke-width="3"/><circle cx="42" cy="40" r="8" fill="#f2dcff" opacity=".8"/><path d="M40,54 Q50,44 60,54" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>`,
  obelisco: () => `<rect x="20" y="20" width="60" height="60" fill="rgba(0,0,0,.3)" transform="translate(4,4)"/><path d="M20,20 L80,20 L80,80 L20,80 Z" fill="#3a3550" stroke="#1d1a2b" stroke-width="3"/><path d="M20,20 L50,50 L80,20 M20,80 L50,50 L80,80" stroke="#1d1a2b" stroke-width="2"/><circle cx="50" cy="50" r="7" fill="#c48ad6"/>` + [[50, 30], [70, 50], [50, 70], [30, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#c48ad6"/>`).join(''),
  totem: c => `<circle cx="50" cy="50" r="30" fill="#8a5a2b" stroke="#3a2412" stroke-width="3"/><path d="M14,40 L32,48 L14,56 Z M86,40 L68,48 L86,56 Z" fill="${c}" stroke="#3a2412" stroke-width="2"/><circle cx="40" cy="44" r="6" fill="#efe6d0"/><circle cx="60" cy="44" r="6" fill="#efe6d0"/><circle cx="40" cy="44" r="2.5" fill="#111"/><circle cx="60" cy="44" r="2.5" fill="#111"/><rect x="38" y="58" width="24" height="8" fill="#111"/>`,
  pergamino: () => `<rect x="22" y="16" width="56" height="68" fill="#efe1b8" stroke="#8a6a35" stroke-width="2"/><rect x="16" y="10" width="68" height="10" rx="5" fill="#c9a06a" stroke="#8a6a35" stroke-width="2"/><rect x="16" y="80" width="68" height="10" rx="5" fill="#c9a06a" stroke="#8a6a35" stroke-width="2"/>` + [32, 42, 52, 62].map(y => `<path d="M30,${y} L70,${y}" stroke="#8a6a35" stroke-width="2" stroke-dasharray="6 3"/>`).join(''),
  /* Ciberespacio */
  hielo: () => `<path d="M50,6 L90,28 L90,72 L50,94 L10,72 L10,28 Z" fill="rgba(150,220,255,.3)" stroke="#9fe3ff" stroke-width="3"/><path d="M50,6 L50,94 M10,28 L90,72 M90,28 L10,72" stroke="#9fe3ff" stroke-width="1.5"/><path d="M30,40 L50,30 L70,40 L70,60 L50,70 L30,60 Z" fill="rgba(200,240,255,.5)" stroke="#fff" stroke-width="2"/>`,
  puerta_trasera: () => `<rect x="22" y="12" width="56" height="76" fill="#052b12" stroke="#39ff7a" stroke-width="3" stroke-dasharray="6 3"/><rect x="34" y="22" width="32" height="66" fill="#0b3d1c"/><circle cx="58" cy="56" r="3" fill="#39ff7a"/><path d="M30,50 L42,50 M36,44 L42,50 L36,56" stroke="#39ff7a" stroke-width="3" fill="none"/>`,
  virus: () => `<circle cx="50" cy="50" r="20" fill="#ff3b3b" stroke="#6e1f17" stroke-width="3"/>` + Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return `<path d="M${(50 + Math.cos(a) * 20).toFixed(1)},${(50 + Math.sin(a) * 20).toFixed(1)} L${(50 + Math.cos(a) * 36).toFixed(1)},${(50 + Math.sin(a) * 36).toFixed(1)}" stroke="#ff3b3b" stroke-width="3"/><circle cx="${(50 + Math.cos(a) * 38).toFixed(1)}" cy="${(50 + Math.sin(a) * 38).toFixed(1)}" r="4" fill="#ff8a8a"/>`; }).join('') + `<circle cx="44" cy="46" r="4" fill="#ffd2d2"/>`,
  paquete: () => `<path d="M50,14 L84,32 L84,68 L50,86 L16,68 L16,32 Z" fill="#0b3d1c" stroke="#39ff7a" stroke-width="3"/><path d="M16,32 L50,50 L84,32 M50,50 L50,86" stroke="#39ff7a" stroke-width="2"/><text x="50" y="40" font-family="monospace" font-size="11" fill="#39ff7a" text-anchor="middle">01</text>`,
  /* Marcadores */
  area: c => `<circle cx="50" cy="50" r="47" fill="${c}" fill-opacity=".28" stroke="${c}" stroke-width="2.5" stroke-dasharray="7 5"/><circle cx="50" cy="50" r="3" fill="${c}"/>`,
  cono: c => `<path d="M50,96 L8,8 A92,92 0 0 1 92,8 Z" fill="${c}" fill-opacity=".28" stroke="${c}" stroke-width="2.5" stroke-dasharray="7 5"/><circle cx="50" cy="94" r="3" fill="${c}"/>`,
  luz: () => `<defs><radialGradient id="lz"><stop offset="0" stop-color="#fff3b0" stop-opacity=".85"/><stop offset=".5" stop-color="#ffd35c" stop-opacity=".35"/><stop offset="1" stop-color="#ffd35c" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#lz)"/>`,
  oscuridad: () => `<defs><radialGradient id="os"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".7" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#os)"/>`,
  flecha: c => `<path d="M50,6 L86,46 L62,46 L62,94 L38,94 L38,46 L14,46 Z" fill="${c}" stroke="rgba(0,0,0,.5)" stroke-width="3"/>`,
  bandera: c => `<circle cx="34" cy="86" r="8" fill="rgba(0,0,0,.3)"/><path d="M30,10 L30,88" stroke="#3a2412" stroke-width="5" stroke-linecap="round"/><path d="M32,12 L84,26 L32,44 Z" fill="${c}" stroke="rgba(0,0,0,.5)" stroke-width="2"/>`,
  sangre: () => `<path d="M30,40 C26,24 48,18 56,28 C66,20 82,32 74,46 C88,54 74,74 60,68 C52,82 30,78 34,64 C18,62 18,46 30,40 Z" fill="#8a1c1c" opacity=".85"/><circle cx="82" cy="24" r="4" fill="#8a1c1c"/><circle cx="18" cy="76" r="5" fill="#8a1c1c"/><circle cx="76" cy="82" r="3" fill="#8a1c1c"/>`,
  huellas: () => [[34, 80, -8], [58, 62, 8], [36, 42, -8], [60, 22, 8]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="7" ry="11" fill="#3a2412" opacity=".75"/><circle cx="${x}" cy="${y - 15}" r="4" fill="#3a2412" opacity=".75"/></g>`).join(''),
  inicio: c => `<circle cx="50" cy="50" r="40" fill="none" stroke="${c}" stroke-width="6"/><circle cx="50" cy="50" r="28" fill="${c}" fill-opacity=".35"/><path d="M40,32 L66,50 L40,68 Z" fill="${c}"/>`,
});
Object.assign(PIECE_NAMES, {
  puerta_doble: 'Puerta doble', porton: 'Verja', arco: 'Arco de piedra', pozo: 'Pozo', tienda: 'Tienda de campaña', torre: 'Torre de vigía',
  escotilla: 'Escotilla', ascensor: 'Ascensor', compuerta: 'Compuerta blindada', campo_fuerza: 'Campo de fuerza', lapida: 'Lápida', jaula: 'Jaula', ruinas: 'Ruinas',
  taburete: 'Taburete', mesa_redonda: 'Mesa redonda', barra: 'Barra de bar', piano: 'Piano', banera: 'Bañera', vater: 'Váter', lavabo: 'Lavabo',
  cocina: 'Cocina', horno: 'Horno de leña', archivador: 'Archivador', maquina: 'Máquina expendedora', cajero: 'Cajero automático',
  taquillas: 'Taquillas', camilla: 'Camilla médica', hidroponia: 'Tanque hidropónico', sacos: 'Sacos', alfombra_redonda: 'Alfombra redonda',
  carro: 'Carro', furgoneta: 'Furgoneta', helicoptero: 'Helicóptero', lancha: 'Lancha', capsula: 'Cápsula de escape', tanque: 'Tanque', bicicleta: 'Bicicleta',
  pino: 'Pino', palmera: 'Palmera', tocon: 'Tocón', tronco: 'Tronco caído', cactus: 'Cactus', seta: 'Seta gigante', flores: 'Flores',
  charco: 'Charco', crater: 'Cráter', cueva: 'Entrada de cueva', rocas: 'Pedregal',
  generador: 'Generador', teletransporte: 'Teletransportador', panel_solar: 'Panel solar', robot: 'Robot', portatil: 'Portátil',
  semaforo: 'Semáforo', cabina: 'Cabina telefónica', buzon: 'Buzón', hidrante: 'Boca de incendios', contenedor_basura: 'Contenedor de basura',
  bola_cristal: 'Bola de cristal', obelisco: 'Obelisco', totem: 'Tótem', pergamino: 'Pergamino',
  hielo: 'Hielo (ICE)', puerta_trasera: 'Puerta trasera', virus: 'Virus', paquete: 'Paquete de datos',
  area: 'Área de efecto', cono: 'Cono de efecto', luz: 'Luz', oscuridad: 'Oscuridad', flecha: 'Flecha', bandera: 'Bandera',
  sangre: 'Sangre', huellas: 'Huellas', inicio: 'Punto de inicio',
});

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
    tints: ['hierba', 'piedra', 'arena', 'gris'],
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
    tints: ['noche', 'pizarra'],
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
    tints: ['agua', 'arena'],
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
    tints: ['pizarra', 'gris'],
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
  ['skin', 'hair', 'hairColor', 'outfit', 'outfitColor', 'eyes', 'mood'].forEach(k => { if (L[k]) p[k] = r(L[k]); });
  if (L.acc) p.acc = [r(L.acc)];
  return p;
}

/* =========================================================
   Biblioteca de elementos: todo lo que se puede poner en la
   mesa, ordenado por categoría y filtrable por género.
   «g» lista los géneros ('*' = todos).
   ========================================================= */

const GENRES = [
  ['fantasia', '🧝', 'Fantasía'], ['magia', '✨', 'Magia'], ['futurista', '🚀', 'Futurista'],
  ['contemporaneo', '🏙️', 'Contemporáneo'], ['ciber', '💾', 'Ciberespacio'],
];
const GENRE_TONO = { fantasia: 'fantasia', magia: 'fantasia', futurista: 'scifi', contemporaneo: 'noir', ciber: 'scifi' };

const ELEMENT_CATS = [
  ['suelos', 'Suelos y zonas'], ['caminos', 'Caminos, ríos y muros'], ['personajes', 'Personajes'], ['criaturas', 'Criaturas'], ['vehiculos', 'Vehículos'], ['estructuras', 'Estructuras'],
  ['mobiliario', 'Mobiliario'], ['naturaleza', 'Naturaleza'], ['tecnologia', 'Tecnología'], ['magia', 'Magia'],
  ['ciber', 'Ciberespacio'], ['marcadores', 'Marcadores'],
];

const ELEMENTS = [
  /* Suelos y zonas (se estiran a cualquier tamaño) */
  { id: 'suelo-madera', cat: 'suelos', g: '*', tile: 'madera', w: 4, h: 3 },
  { id: 'suelo-baldosa', cat: 'suelos', g: ['contemporaneo', 'futurista'], tile: 'baldosa', w: 4, h: 3 },
  { id: 'suelo-losas', cat: 'suelos', g: ['fantasia', 'magia'], tile: 'losas', w: 4, h: 3 },
  { id: 'suelo-metal', cat: 'suelos', g: ['futurista', 'ciber'], tile: 'metal', w: 4, h: 3 },
  { id: 'suelo-alfombra', cat: 'suelos', g: '*', tile: 'alfombra', w: 3, h: 2 },
  { id: 'suelo-hierba', cat: 'suelos', g: '*', tile: 'hierba', w: 4, h: 3 },
  { id: 'suelo-arena', cat: 'suelos', g: '*', tile: 'arena', w: 4, h: 3 },
  { id: 'suelo-nieve', cat: 'suelos', g: '*', tile: 'nieve', w: 4, h: 3 },
  { id: 'suelo-agua', cat: 'suelos', g: '*', tile: 'lago', w: 4, h: 3 },
  { id: 'suelo-lava', cat: 'suelos', g: ['fantasia', 'magia'], tile: 'lava', w: 3, h: 2 },
  { id: 'suelo-asfalto', cat: 'suelos', g: ['contemporaneo', 'futurista'], tile: 'asfalto', w: 4, h: 3 },
  { id: 'suelo-tejado', cat: 'suelos', g: ['contemporaneo', 'fantasia'], tile: 'tejado', w: 4, h: 3 },
  { id: 'suelo-datos', cat: 'suelos', g: ['ciber'], tile: 'datos', w: 4, h: 3 },
  /* Caminos, ríos y muros (tiras) */
  { id: 'rio', cat: 'caminos', g: '*', tile: 'rio', w: 10, h: 2 },
  { id: 'sendero', cat: 'caminos', g: ['fantasia', 'magia', 'contemporaneo'], tile: 'sendero', w: 10, h: 1 },
  { id: 'carretera', cat: 'caminos', g: ['contemporaneo', 'futurista'], tile: 'carretera', w: 12, h: 3 },
  { id: 'via', cat: 'caminos', g: ['contemporaneo', 'futurista'], tile: 'via', w: 12, h: 2 },
  { id: 'puente', cat: 'caminos', g: '*', tile: 'puente', w: 2, h: 1 },
  { id: 'muro-piedra', cat: 'caminos', g: ['fantasia', 'magia'], tile: 'muro_piedra', w: 6, h: 1 },
  { id: 'muro-ladrillo', cat: 'caminos', g: ['contemporaneo'], tile: 'muro_ladrillo', w: 6, h: 1 },
  { id: 'pared-metal', cat: 'caminos', g: ['futurista', 'ciber'], tile: 'pared_metal', w: 6, h: 1 },
  { id: 'valla', cat: 'caminos', g: '*', tile: 'valla', w: 6, h: 1 },
  { id: 'muro-codigo', cat: 'caminos', g: ['ciber'], tile: 'muro_codigo', w: 6, h: 1 },
  /* Personajes (rostro generado) */
  { id: 'elfo', cat: 'personajes', g: ['fantasia', 'magia'], name: 'Elfo', species: 'elfo' },
  { id: 'enano', cat: 'personajes', g: ['fantasia'], name: 'Enano', species: 'enano' },
  { id: 'caballero', cat: 'personajes', g: ['fantasia'], name: 'Caballero', species: 'humano', look: { hair: ['casco'], outfit: ['armadura'] } },
  { id: 'orco', cat: 'personajes', g: ['fantasia'], name: 'Orco', species: 'orco' },
  { id: 'goblin', cat: 'personajes', g: ['fantasia'], name: 'Goblin', species: 'goblin' },
  { id: 'troll', cat: 'personajes', g: ['fantasia'], name: 'Troll', species: 'orco', size: 2, look: { skin: ['#6e8a8c', '#7b8c74'], hair: ['rapado'] } },
  { id: 'mago', cat: 'personajes', g: ['fantasia', 'magia'], name: 'Mago', species: 'humano', look: { hair: ['capucha', 'largo'], outfit: ['túnica'], acc: ['barba', 'diadema'] } },
  { id: 'hechicera', cat: 'personajes', g: ['magia'], name: 'Hechicera', species: 'humano', look: { hair: ['largo', 'trenzas'], outfit: ['túnica'], acc: ['diadema', 'venas de energía'], eyes: ['#7df9ff'] } },
  { id: 'nigromante', cat: 'personajes', g: ['magia'], name: 'Nigromante', species: 'humano', look: { hair: ['capucha'], outfit: ['túnica'], outfitColor: ['#26262b', '#2a2238'], acc: ['venas de energía', 'cicatriz'], eyes: ['#ff3b3b'], skin: ['#d8dde2', '#ddd5c2'] } },
  { id: 'piloto', cat: 'personajes', g: ['futurista'], name: 'Piloto', species: 'humano', look: { hair: ['casco', 'corto'], outfit: ['mono'], acc: ['visor'] } },
  { id: 'soldado', cat: 'personajes', g: ['futurista'], name: 'Soldado', species: 'humano', look: { hair: ['casco'], outfit: ['armadura'], acc: ['visor', 'cicatriz'] } },
  { id: 'androide', cat: 'personajes', g: ['futurista', 'ciber'], name: 'Androide', species: 'androide' },
  { id: 'alien', cat: 'personajes', g: ['futurista'], name: 'Alienígena', species: 'alien' },
  { id: 'policia', cat: 'personajes', g: ['contemporaneo'], name: 'Policía', species: 'humano', look: { hair: ['corto', 'rapado'], outfit: ['chaqueta'], outfitColor: ['#2c3e50', '#22304a'] } },
  { id: 'civil', cat: 'personajes', g: ['contemporaneo'], name: 'Civil', species: 'humano', look: { outfit: ['sudadera', 'chaqueta'] } },
  { id: 'mafioso', cat: 'personajes', g: ['contemporaneo'], name: 'Mafioso', species: 'humano', look: { outfit: ['traje'], acc: ['cicatriz', 'perilla', 'gafas'] } },
  { id: 'detective', cat: 'personajes', g: ['contemporaneo'], name: 'Detective', species: 'humano', look: { outfit: ['gabardina'], acc: ['barba', 'perilla', 'cicatriz'] } },
  { id: 'mutante', cat: 'personajes', g: ['contemporaneo'], name: 'Mutante', species: 'humano', look: { acc: ['venas de energía'], eyes: ['#7df9ff', '#ff3b3b'] } },
  { id: 'hacker', cat: 'personajes', g: ['ciber', 'futurista'], name: 'Hacker', species: 'humano', look: { hair: ['rapado', 'cresta'], outfit: ['sudadera'], acc: ['gafas', 'ojo cibernético'] } },
  { id: 'agente', cat: 'personajes', g: ['ciber'], name: 'Agente', species: 'humano', look: { hair: ['corto'], outfit: ['traje'], outfitColor: ['#26262b'], acc: ['gafas'], mood: ['serio'] } },
  { id: 'rebelde', cat: 'personajes', g: ['ciber'], name: 'Rebelde', species: 'humano', look: { hair: ['rapado', 'corto'], outfit: ['gabardina'], outfitColor: ['#26262b', '#2f3237'], acc: ['gafas'] } },
  /* Criaturas */
  { id: 'caballo', cat: 'criaturas', g: ['fantasia', 'contemporaneo'], piece: 'caballo' },
  { id: 'dragon', cat: 'criaturas', g: ['fantasia', 'magia'], piece: 'dragon', size: 3 },
  { id: 'kraken', cat: 'criaturas', g: ['fantasia'], piece: 'kraken', size: 3 },
  /* Vehículos */
  { id: 'coche', cat: 'vehiculos', g: ['contemporaneo', 'futurista'], piece: 'coche', size: 2 },
  { id: 'moto', cat: 'vehiculos', g: ['contemporaneo', 'futurista'], piece: 'moto' },
  { id: 'mech', cat: 'vehiculos', g: ['futurista'], piece: 'mech', size: 2 },
  { id: 'dron', cat: 'vehiculos', g: ['futurista', 'ciber'], piece: 'dron' },
  { id: 'caza', cat: 'vehiculos', g: ['futurista'], piece: 'caza' },
  { id: 'fragata', cat: 'vehiculos', g: ['futurista'], piece: 'fragata', size: 2 },
  { id: 'crucero', cat: 'vehiculos', g: ['futurista'], piece: 'crucero', size: 3 },
  { id: 'bote', cat: 'vehiculos', g: ['fantasia', 'contemporaneo'], piece: 'bote' },
  { id: 'bergantin', cat: 'vehiculos', g: ['fantasia'], piece: 'bergantin', size: 2 },
  { id: 'galeon', cat: 'vehiculos', g: ['fantasia'], piece: 'galeon', size: 3 },
  /* Estructuras */
  { id: 'muro', cat: 'estructuras', g: '*', piece: 'muro' },
  { id: 'puerta', cat: 'estructuras', g: '*', piece: 'puerta' },
  { id: 'ventana', cat: 'estructuras', g: '*', piece: 'ventana' },
  { id: 'escalera', cat: 'estructuras', g: '*', piece: 'escalera' },
  { id: 'columna', cat: 'estructuras', g: ['fantasia', 'magia', 'contemporaneo'], piece: 'columna' },
  { id: 'barricada', cat: 'estructuras', g: ['contemporaneo', 'futurista'], piece: 'barricada' },
  { id: 'estacion', cat: 'estructuras', g: ['futurista'], piece: 'estacion', size: 3 },
  /* Mobiliario */
  { id: 'banco', cat: 'mobiliario', g: '*', piece: 'banco' },
  { id: 'trono', cat: 'mobiliario', g: ['fantasia', 'magia'], piece: 'trono' },
  { id: 'chimenea', cat: 'mobiliario', g: ['fantasia', 'magia', 'contemporaneo'], piece: 'chimenea' },
  { id: 'armero', cat: 'mobiliario', g: ['fantasia'], piece: 'armero' },
  { id: 'estandarte', cat: 'mobiliario', g: ['fantasia'], piece: 'estandarte' },
  { id: 'yunque', cat: 'mobiliario', g: ['fantasia'], piece: 'yunque' },
  { id: 'sarcofago', cat: 'mobiliario', g: ['fantasia', 'magia'], piece: 'sarcofago' },
  { id: 'candelabro', cat: 'mobiliario', g: ['fantasia', 'magia'], piece: 'candelabro' },
  { id: 'estatua', cat: 'mobiliario', g: ['fantasia', 'magia', 'contemporaneo'], piece: 'estatua' },
  { id: 'escritorio', cat: 'mobiliario', g: ['contemporaneo', 'futurista', 'ciber'], piece: 'escritorio' },
  { id: 'silla-oficina', cat: 'mobiliario', g: ['contemporaneo', 'ciber'], piece: 'silla_oficina' },
  { id: 'nevera', cat: 'mobiliario', g: ['contemporaneo'], piece: 'nevera' },
  { id: 'tele', cat: 'mobiliario', g: ['contemporaneo'], piece: 'tele' },
  { id: 'lampara', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'lampara' },
  { id: 'planta', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'planta' },
  { id: 'papelera', cat: 'mobiliario', g: ['contemporaneo'], piece: 'papelera' },
  { id: 'mesa-billar', cat: 'mobiliario', g: ['contemporaneo'], piece: 'mesa_billar', size: 2 },
  { id: 'silla-mando', cat: 'mobiliario', g: ['futurista'], piece: 'silla_mando' },
  { id: 'mesa-holo', cat: 'mobiliario', g: ['futurista', 'ciber'], piece: 'mesa_holo' },
  { id: 'criogenia', cat: 'mobiliario', g: ['futurista'], piece: 'criogenia' },
  { id: 'contenedor', cat: 'mobiliario', g: ['futurista', 'contemporaneo'], piece: 'contenedor' },
  { id: 'mesa', cat: 'mobiliario', g: '*', piece: 'mesa' },
  { id: 'silla', cat: 'mobiliario', g: '*', piece: 'silla' },
  { id: 'cama', cat: 'mobiliario', g: '*', piece: 'cama' },
  { id: 'estanteria', cat: 'mobiliario', g: '*', piece: 'estanteria' },
  { id: 'sofa', cat: 'mobiliario', g: ['contemporaneo', 'futurista', 'ciber'], piece: 'sofa' },
  { id: 'cofre', cat: 'mobiliario', g: ['fantasia', 'magia'], piece: 'cofre' },
  { id: 'caja', cat: 'mobiliario', g: '*', piece: 'caja' },
  { id: 'barril', cat: 'mobiliario', g: ['fantasia', 'contemporaneo'], piece: 'barril' },
  { id: 'farola', cat: 'mobiliario', g: ['contemporaneo'], piece: 'farola' },
  /* Naturaleza */
  { id: 'arbol', cat: 'naturaleza', g: '*', piece: 'arbol' },
  { id: 'arbusto', cat: 'naturaleza', g: '*', piece: 'arbusto' },
  { id: 'roca', cat: 'naturaleza', g: '*', piece: 'roca' },
  { id: 'agua', cat: 'naturaleza', g: '*', piece: 'agua' },
  { id: 'hoguera', cat: 'naturaleza', g: ['fantasia', 'magia', 'contemporaneo'], piece: 'hoguera' },
  { id: 'asteroide', cat: 'naturaleza', g: ['futurista'], piece: 'asteroide' },
  { id: 'isla', cat: 'naturaleza', g: ['fantasia'], piece: 'isla', size: 3 },
  { id: 'arrecife', cat: 'naturaleza', g: ['fantasia'], piece: 'arrecife', size: 2 },
  { id: 'mesa-alquimia', cat: 'magia', g: ['magia', 'fantasia'], piece: 'mesa_alquimia' },
  { id: 'espejo', cat: 'magia', g: ['magia'], piece: 'espejo' },
  /* Tecnología */
  { id: 'consola', cat: 'tecnologia', g: ['futurista', 'ciber'], piece: 'consola' },
  { id: 'reactor', cat: 'tecnologia', g: ['futurista'], piece: 'reactor' },
  { id: 'antena', cat: 'tecnologia', g: ['contemporaneo', 'futurista', 'ciber'], piece: 'antena' },
  { id: 'silla-red', cat: 'ciber', g: ['ciber'], piece: 'silla_red' },
  { id: 'terminal', cat: 'tecnologia', g: ['futurista', 'contemporaneo', 'ciber'], piece: 'terminal' },
  { id: 'servidor', cat: 'tecnologia', g: ['futurista', 'contemporaneo', 'ciber'], piece: 'servidor' },
  { id: 'camara', cat: 'tecnologia', g: ['futurista', 'contemporaneo', 'ciber'], piece: 'camara' },
  { id: 'torreta', cat: 'tecnologia', g: ['futurista'], piece: 'torreta' },
  { id: 'holograma', cat: 'tecnologia', g: ['futurista', 'ciber'], piece: 'holograma' },
  { id: 'mina', cat: 'tecnologia', g: ['futurista'], piece: 'mina' },
  /* Magia */
  { id: 'circulo', cat: 'magia', g: ['magia', 'fantasia'], piece: 'circulo', size: 2 },
  { id: 'runa', cat: 'magia', g: ['magia', 'fantasia'], piece: 'runa' },
  { id: 'portal', cat: 'magia', g: ['magia', 'fantasia', 'futurista'], piece: 'portal' },
  { id: 'cristal', cat: 'magia', g: ['magia', 'fantasia'], piece: 'cristal' },
  { id: 'altar', cat: 'magia', g: ['magia', 'fantasia'], piece: 'altar' },
  { id: 'pocion', cat: 'magia', g: ['magia', 'fantasia'], piece: 'pocion' },
  { id: 'libro', cat: 'magia', g: ['magia', 'fantasia'], piece: 'libro' },
  { id: 'caldero', cat: 'magia', g: ['magia'], piece: 'caldero' },
  /* Ciberespacio */
  { id: 'nodo', cat: 'ciber', g: ['ciber'], piece: 'nodo' },
  { id: 'firewall', cat: 'ciber', g: ['ciber'], piece: 'firewall' },
  { id: 'programa', cat: 'ciber', g: ['ciber'], piece: 'programa' },
  { id: 'salida', cat: 'ciber', g: ['ciber'], piece: 'salida' },
  { id: 'codigo', cat: 'ciber', g: ['ciber'], piece: 'codigo' },
  { id: 'glitch', cat: 'ciber', g: ['ciber'], piece: 'glitch' },
  /* Marcadores */
  { id: 'objetivo', cat: 'marcadores', g: '*', piece: 'objetivo' },
  { id: 'peligro', cat: 'marcadores', g: '*', piece: 'peligro' },
  { id: 'pista', cat: 'marcadores', g: '*', piece: 'pista' },
  { id: 'trampa', cat: 'marcadores', g: '*', piece: 'trampa' },
  { id: 'llave', cat: 'marcadores', g: '*', piece: 'llave' },
  { id: 'tesoro', cat: 'marcadores', g: '*', piece: 'tesoro' },
  { id: 'fuego', cat: 'marcadores', g: '*', piece: 'fuego' },
  { id: 'niebla', cat: 'marcadores', g: '*', piece: 'niebla', size: 2 },
  /* Tercera tanda: más estructuras, mobiliario, vehículos, naturaleza y marcadores */
  { id: 'puerta-doble', cat: 'estructuras', g: '*', piece: 'puerta_doble' },
  { id: 'verja', cat: 'estructuras', g: ['fantasia', 'contemporaneo'], piece: 'porton' },
  { id: 'arco', cat: 'estructuras', g: ['fantasia', 'magia'], piece: 'arco' },
  { id: 'pozo', cat: 'estructuras', g: ['fantasia', 'magia'], piece: 'pozo' },
  { id: 'tienda', cat: 'estructuras', g: ['fantasia', 'contemporaneo'], piece: 'tienda' },
  { id: 'torre', cat: 'estructuras', g: ['fantasia'], piece: 'torre', size: 2 },
  { id: 'escotilla', cat: 'estructuras', g: ['futurista', 'contemporaneo'], piece: 'escotilla' },
  { id: 'ascensor', cat: 'estructuras', g: ['contemporaneo', 'futurista'], piece: 'ascensor' },
  { id: 'compuerta', cat: 'estructuras', g: ['futurista'], piece: 'compuerta' },
  { id: 'campo-fuerza', cat: 'estructuras', g: ['futurista', 'ciber'], piece: 'campo_fuerza' },
  { id: 'lapida', cat: 'estructuras', g: ['fantasia', 'magia', 'contemporaneo'], piece: 'lapida' },
  { id: 'jaula', cat: 'estructuras', g: ['fantasia', 'magia'], piece: 'jaula' },
  { id: 'ruinas', cat: 'estructuras', g: ['fantasia', 'magia'], piece: 'ruinas', size: 2 },
  { id: 'taburete', cat: 'mobiliario', g: '*', piece: 'taburete' },
  { id: 'mesa-redonda', cat: 'mobiliario', g: '*', piece: 'mesa_redonda' },
  { id: 'barra', cat: 'mobiliario', g: ['fantasia', 'contemporaneo', 'futurista'], piece: 'barra' },
  { id: 'piano', cat: 'mobiliario', g: ['contemporaneo'], piece: 'piano' },
  { id: 'banera', cat: 'mobiliario', g: ['contemporaneo'], piece: 'banera' },
  { id: 'vater', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'vater' },
  { id: 'lavabo', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'lavabo' },
  { id: 'cocina', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'cocina' },
  { id: 'horno', cat: 'mobiliario', g: ['fantasia'], piece: 'horno' },
  { id: 'archivador', cat: 'mobiliario', g: ['contemporaneo'], piece: 'archivador' },
  { id: 'maquina', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'maquina' },
  { id: 'cajero', cat: 'mobiliario', g: ['contemporaneo'], piece: 'cajero' },
  { id: 'taquillas', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'taquillas' },
  { id: 'camilla', cat: 'mobiliario', g: ['contemporaneo', 'futurista'], piece: 'camilla' },
  { id: 'hidroponia', cat: 'mobiliario', g: ['futurista'], piece: 'hidroponia' },
  { id: 'sacos', cat: 'mobiliario', g: ['fantasia', 'contemporaneo'], piece: 'sacos' },
  { id: 'alfombra-redonda', cat: 'mobiliario', g: '*', piece: 'alfombra_redonda' },
  { id: 'carro', cat: 'vehiculos', g: ['fantasia'], piece: 'carro' },
  { id: 'furgoneta', cat: 'vehiculos', g: ['contemporaneo'], piece: 'furgoneta' },
  { id: 'helicoptero', cat: 'vehiculos', g: ['contemporaneo', 'futurista'], piece: 'helicoptero', size: 2 },
  { id: 'lancha', cat: 'vehiculos', g: ['contemporaneo'], piece: 'lancha' },
  { id: 'capsula', cat: 'vehiculos', g: ['futurista'], piece: 'capsula' },
  { id: 'tanque', cat: 'vehiculos', g: ['contemporaneo', 'futurista'], piece: 'tanque', size: 2 },
  { id: 'bicicleta', cat: 'vehiculos', g: ['contemporaneo'], piece: 'bicicleta' },
  { id: 'pino', cat: 'naturaleza', g: '*', piece: 'pino' },
  { id: 'palmera', cat: 'naturaleza', g: ['fantasia', 'contemporaneo'], piece: 'palmera' },
  { id: 'tocon', cat: 'naturaleza', g: '*', piece: 'tocon' },
  { id: 'tronco', cat: 'naturaleza', g: '*', piece: 'tronco' },
  { id: 'cactus', cat: 'naturaleza', g: ['fantasia', 'contemporaneo'], piece: 'cactus' },
  { id: 'seta', cat: 'naturaleza', g: ['fantasia', 'magia'], piece: 'seta' },
  { id: 'flores', cat: 'naturaleza', g: '*', piece: 'flores' },
  { id: 'charco', cat: 'naturaleza', g: '*', piece: 'charco' },
  { id: 'crater', cat: 'naturaleza', g: ['futurista', 'contemporaneo'], piece: 'crater', size: 2 },
  { id: 'cueva', cat: 'naturaleza', g: ['fantasia', 'magia'], piece: 'cueva' },
  { id: 'rocas', cat: 'naturaleza', g: '*', piece: 'rocas' },
  { id: 'generador', cat: 'tecnologia', g: ['contemporaneo', 'futurista'], piece: 'generador' },
  { id: 'teletransporte', cat: 'tecnologia', g: ['futurista'], piece: 'teletransporte' },
  { id: 'panel-solar', cat: 'tecnologia', g: ['futurista', 'contemporaneo'], piece: 'panel_solar' },
  { id: 'robot', cat: 'tecnologia', g: ['futurista', 'ciber'], piece: 'robot' },
  { id: 'portatil', cat: 'tecnologia', g: ['contemporaneo', 'futurista', 'ciber'], piece: 'portatil' },
  { id: 'semaforo', cat: 'tecnologia', g: ['contemporaneo'], piece: 'semaforo' },
  { id: 'cabina', cat: 'tecnologia', g: ['contemporaneo'], piece: 'cabina' },
  { id: 'buzon', cat: 'tecnologia', g: ['contemporaneo'], piece: 'buzon' },
  { id: 'hidrante', cat: 'tecnologia', g: ['contemporaneo'], piece: 'hidrante' },
  { id: 'contenedor-basura', cat: 'tecnologia', g: ['contemporaneo'], piece: 'contenedor_basura' },
  { id: 'bola-cristal', cat: 'magia', g: ['magia', 'fantasia'], piece: 'bola_cristal' },
  { id: 'obelisco', cat: 'magia', g: ['magia', 'fantasia'], piece: 'obelisco' },
  { id: 'totem', cat: 'magia', g: ['magia', 'fantasia'], piece: 'totem' },
  { id: 'pergamino', cat: 'magia', g: ['magia', 'fantasia'], piece: 'pergamino' },
  { id: 'hielo', cat: 'ciber', g: ['ciber'], piece: 'hielo' },
  { id: 'puerta-trasera', cat: 'ciber', g: ['ciber'], piece: 'puerta_trasera' },
  { id: 'virus', cat: 'ciber', g: ['ciber'], piece: 'virus' },
  { id: 'paquete', cat: 'ciber', g: ['ciber'], piece: 'paquete' },
  { id: 'area', cat: 'marcadores', g: '*', piece: 'area', size: 3 },
  { id: 'cono', cat: 'marcadores', g: '*', piece: 'cono', size: 3 },
  { id: 'luz', cat: 'marcadores', g: '*', piece: 'luz', size: 3 },
  { id: 'oscuridad', cat: 'marcadores', g: '*', piece: 'oscuridad', size: 3 },
  { id: 'flecha', cat: 'marcadores', g: '*', piece: 'flecha' },
  { id: 'bandera', cat: 'marcadores', g: '*', piece: 'bandera' },
  { id: 'sangre', cat: 'marcadores', g: '*', piece: 'sangre' },
  { id: 'huellas', cat: 'marcadores', g: '*', piece: 'huellas' },
  { id: 'inicio', cat: 'marcadores', g: '*', piece: 'inicio' },
  { id: 'texto', cat: 'marcadores', g: '*', note: true, name: 'Texto / etiqueta' },
].map(e => ({ ...e, name: e.name || (e.tile ? TILE_STYLES[e.tile].name : PIECE_NAMES[e.piece]) }));

/* Personajes y criaturas tienen bando; el resto son objetos del escenario. */
/* Colores de bando (aliado, enemigo, neutral). */
const SIDES = { a: ['Aliado', '#4f8fe0'], b: ['Enemigo', '#e05a4f'], n: ['Neutral', '#8d8a80'] };

const elementHasSide = e => e.cat === 'personajes' || e.cat === 'criaturas' || e.cat === 'vehiculos' || ['torreta', 'mech', 'programa', 'estandarte', 'silla-mando', 'contenedor', 'robot', 'tienda', 'torre', 'maquina', 'contenedor-basura', 'totem', 'area', 'cono', 'flecha', 'bandera', 'inicio'].includes(e.id);
const elementInGenre = (e, g) => !g || e.g === '*' || e.g.includes(g);
