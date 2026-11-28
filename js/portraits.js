'use strict';

/* =========================================================
   js/portraits.js — Rostros ilustrados en SVG
   ---------------------------------------------------------
   Un retrato es un objeto plano que se guarda en la partida
   ({ skin, species, hair, hairColor, outfit, outfitColor, acc,
   bg, eyes, mood }); la imagen se dibuja al vuelo, sin archivos.
     PORTRAIT_OPTS ........... opciones del editor de rostro
     TONO_PORTRAIT, SPECIES .. probabilidades por ambientación y rasgos por especie
     randomPortrait() ........ descripción al azar coherente con la ambientación
     portraitSVG() ........... dibuja el rostro
     portraitURL() ........... lo mismo como imagen (data: URL), con caché
     svgURL() ................ convierte cualquier SVG en data: URL (lo usan todos)
   No depende de nada; layouts.js, pieces.js y app.js lo usan.
   ========================================================= */

const PORTRAIT_OPTS = {
  skin: ['#f3d2b3', '#e8b98f', '#c99067', '#a86c45', '#7c4a2d', '#563222', '#d8dde2', '#9fc7b5', '#ddd5c2'],
  species: ['humano', 'elfo', 'enano', 'orco', 'goblin', 'alien', 'androide'],
  hair: ['corto', 'largo', 'rizado', 'moño', 'cresta', 'rapado', 'trenzas', 'capucha', 'casco', 'tricornio', 'pañuelo'],
  hairColor: ['#1b1b1b', '#3a2a22', '#4a2f1d', '#8a5a2b', '#c9a15b', '#a3362a', '#b8b8b8', '#f0f0f0', '#5b7bd6', '#d94fa0', '#39a86b'],
  outfit: ['gabardina', 'chaqueta', 'traje', 'sudadera', 'mono', 'armadura', 'túnica'],
  outfitColor: ['#2f3237', '#26262b', '#8a6a44', '#6b4a2b', '#3d5a80', '#2c3e50', '#c96f2d', '#56606b', '#3f5a2e', '#2f4f7f', '#7a2a2a', '#6d5a45'],
  acc: ['gafas', 'visor', 'ojo cibernético', 'parche', 'cicatriz', 'barba', 'perilla', 'venas de energía', 'pendiente', 'diadema', 'pintura de guerra'],
  eyes: ['#3b2a1a', '#2f6f9f', '#3f8a4c', '#7a7a7a', '#c08a2a', '#7df9ff', '#ff3b3b'],
  mood: ['serio', 'sonrisa', 'mueca'],
  bg: ['#5a4632', '#2e3b4e', '#1f2a44', '#3a2f2a', '#1c2a36', '#24343f', '#2a2238', '#4a2a1e', '#2d3b24', '#3b3226', '#22304a', '#4a1a1a'],
};

const TONO_PORTRAIT = {
  noir: { outfit: ['gabardina', 'chaqueta', 'traje', 'sudadera'], acc: ['gafas', 'cicatriz', 'barba', 'perilla', 'pendiente', 'venas de energía', 'parche'] },
  scifi: { outfit: ['mono', 'chaqueta', 'armadura'], acc: ['visor', 'ojo cibernético', 'cicatriz', 'gafas', 'pendiente'] },
  fantasia: { outfit: ['túnica', 'armadura', 'gabardina'], acc: ['barba', 'diadema', 'pintura de guerra', 'cicatriz', 'parche', 'pendiente'] },
};

/* Rasgos de cada especie: tonos de piel y opciones que encajan. */
const SPECIES = {
  humano: {},
  elfo: { skin: ['#f3dcc4', '#e9c9a8', '#d9b48f', '#c7d6c0'], hair: ['largo', 'trenzas', 'moño', 'largo'], hairColor: ['#f0e2a8', '#d9d9d9', '#1b1b1b', '#c9a15b', '#8a5a2b'], outfit: ['túnica', 'gabardina'], acc: ['diadema', 'pendiente'], eyes: ['#3f8a4c', '#2f6f9f', '#c08a2a'], noAcc: ['barba', 'perilla'] },
  enano: { skin: ['#e8b98f', '#c99067', '#d9a07a'], hair: ['casco', 'corto', 'rapado', 'trenzas'], hairColor: ['#a3362a', '#8a5a2b', '#3a2a22', '#b8b8b8', '#c9a15b'], outfit: ['armadura', 'túnica'], acc: ['cicatriz', 'pendiente', 'pintura de guerra'], force: ['barba'] },
  orco: { skin: ['#7a9a5a', '#6b8f4e', '#5d7d44', '#8a9e6a', '#7f8c6a'], hair: ['cresta', 'rapado', 'trenzas', 'rapado'], hairColor: ['#1b1b1b', '#3a2a22', '#56606b'], outfit: ['armadura', 'túnica'], acc: ['pintura de guerra', 'cicatriz', 'parche', 'pendiente'], eyes: ['#ff3b3b', '#c08a2a', '#3b2a1a'], mood: ['mueca', 'serio'], noAcc: ['barba', 'perilla', 'diadema'] },
  goblin: { skin: ['#a5b55a', '#8fa64f', '#b3a95a'], hair: ['rapado', 'capucha', 'rapado'], hairColor: ['#1b1b1b', '#3a2a22'], outfit: ['túnica', 'gabardina'], acc: ['pendiente', 'parche', 'cicatriz'], eyes: ['#c08a2a', '#ff3b3b'], mood: ['sonrisa', 'mueca'], noAcc: ['barba', 'diadema'] },
  alien: { skin: ['#9bb7c9', '#b6a6d6', '#a9c9a4', '#c9b39b'], hair: ['rapado'], outfit: ['mono', 'túnica', 'armadura'], acc: ['venas de energía', 'diadema'], mood: ['serio'], noAcc: ['barba', 'perilla', 'gafas', 'parche', 'ojo cibernético', 'visor'] },
  androide: { skin: ['#c9d1d9', '#aab4bf', '#d8dde2'], hair: ['rapado', 'casco', 'corto'], hairColor: ['#56606b', '#f0f0f0', '#1b1b1b'], outfit: ['mono', 'armadura'], acc: ['ojo cibernético', 'visor'], eyes: ['#7df9ff', '#ff3b3b'], mood: ['serio'], noAcc: ['barba', 'perilla', 'cicatriz'] },
};

function shade(hex, amt) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const n = parseInt(c, 16);
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  const ch = v => Math.round((t - v) * p + v);
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function randomPortrait(tono = 'noir', species = 'humano') {
  const O = PORTRAIT_OPTS, T = TONO_PORTRAIT[tono] || TONO_PORTRAIT.noir, S = SPECIES[species] || {};
  const r = a => a[Math.floor(Math.random() * a.length)];
  const pool = (S.acc || T.acc).filter(a => !(S.noAcc || []).includes(a));
  let acc = Math.random() < 0.75 ? [r(pool)] : [];
  if (Math.random() < 0.25) acc.push(r(pool));
  acc = [...new Set([...(S.force || []), ...acc])].slice(0, 2);
  return {
    species,
    skin: r(S.skin || O.skin.slice(0, 6)),
    hair: r(S.hair || O.hair.filter(h => !['casco', 'tricornio', 'pañuelo'].includes(h))),
    hairColor: r(S.hairColor || O.hairColor),
    outfit: r(S.outfit || T.outfit),
    outfitColor: r(O.outfitColor),
    acc,
    bg: r(O.bg),
    eyes: r(S.eyes || O.eyes.slice(0, 5)),
    mood: r(S.mood || O.mood),
  };
}

function portraitSVG(p) {
  const skin = p.skin, sd = shade(skin, -0.18), hc = p.hairColor, hd = shade(hc, -0.3);
  const oc = p.outfitColor, od = shade(oc, -0.35), ol = shade(oc, 0.25);
  const acc = p.acc || [];
  const glow = acc.includes('venas de energía');
  let s = `<defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${shade(p.bg, 0.25)}"/><stop offset="1" stop-color="${shade(p.bg, -0.45)}"/></radialGradient>
    <radialGradient id="face" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="${shade(skin, 0.08)}"/><stop offset="1" stop-color="${shade(skin, -0.08)}"/></radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="100" height="100" fill="url(#bg)"/>`;

  // Capas traseras: pelo largo, capucha, moño
  if (p.hair === 'largo' || p.hair === 'trenzas') s += `<path d="M27,44 C23,18 77,18 73,44 L77,${p.hair === 'largo' ? 82 : 62} C66,88 34,88 23,${p.hair === 'largo' ? 82 : 62} Z" fill="${hd}"/>`;
  if (p.hair === 'capucha') s += `<path d="M18,64 C12,14 88,14 82,64 L88,100 L12,100 Z" fill="${od}"/>`;
  if (p.hair === 'moño') s += `<circle cx="50" cy="16" r="10" fill="${hc}"/><circle cx="47" cy="13" r="3" fill="${shade(hc, 0.2)}"/>`;
  if (p.hair === 'rizado') {
    for (let a = 150; a <= 390; a += 24) {
      const rad = a * Math.PI / 180;
      s += `<circle cx="${(50 + 25 * Math.cos(rad)).toFixed(1)}" cy="${(40 + 22 * Math.sin(rad)).toFixed(1)}" r="9" fill="${hd}"/>`;
    }
  }

  // Hombros y ropa
  s += `<path d="M6,100 C8,80 27,70 50,70 C73,70 92,80 94,100 Z" fill="${oc}"/>`;
  const outfits = {
    gabardina: `<path d="M33,71 L50,94 L45,100 L27,100 Z" fill="${od}"/><path d="M67,71 L50,94 L55,100 L73,100 Z" fill="${od}"/><path d="M32,72 L38,60 L44,73 Z M68,72 L62,60 L56,73 Z" fill="${ol}"/>`,
    chaqueta: `<path d="M40,71 L50,80 L60,71" fill="none" stroke="${od}" stroke-width="3"/><line x1="50" y1="80" x2="50" y2="100" stroke="${ol}" stroke-width="1.6"/><rect x="60" y="84" width="9" height="5" rx="1" fill="${od}"/>`,
    traje: `<path d="M41,71 L50,90 L59,71 Z" fill="#e9e6df"/><path d="M48.5,74 L51.5,74 L53,88 L50,93 L47,88 Z" fill="#7a1f1f"/><path d="M36,71 L50,95 L42,100 L28,100 Z M64,71 L50,95 L58,100 L72,100 Z" fill="${od}"/>`,
    sudadera: `<path d="M30,74 Q50,92 70,74" fill="none" stroke="${od}" stroke-width="7" stroke-linecap="round"/><path d="M44,82 L43,94 M56,82 L57,94" stroke="#ddd" stroke-width="1.4"/>`,
    mono: `<path d="M38,71 L50,77 L62,71" fill="none" stroke="${od}" stroke-width="4"/><path d="M8,92 L92,92" stroke="${ol}" stroke-width="3"/><rect x="59" y="80" width="11" height="7" rx="1" fill="${od}"/><circle cx="64.5" cy="83.5" r="1.6" fill="${ol}"/>`,
    armadura: `<ellipse cx="22" cy="86" rx="15" ry="11" fill="${ol}" stroke="${od}" stroke-width="1.5"/><ellipse cx="78" cy="86" rx="15" ry="11" fill="${ol}" stroke="${od}" stroke-width="1.5"/><path d="M37,71 Q50,80 63,71 L61,84 Q50,90 39,84 Z" fill="${shade(oc, 0.4)}" stroke="${od}" stroke-width="1.2"/><circle cx="22" cy="86" r="1.5" fill="${od}"/><circle cx="78" cy="86" r="1.5" fill="${od}"/>`,
    túnica: `<path d="M39,71 L50,88 L61,71" fill="none" stroke="#d4af37" stroke-width="2.6"/><path d="M50,88 L50,100" stroke="#d4af37" stroke-width="1.4"/><path d="M14,100 C16,90 22,82 30,77" fill="none" stroke="${od}" stroke-width="3"/><path d="M86,100 C84,90 78,82 70,77" fill="none" stroke="${od}" stroke-width="3"/>`,
  };
  s += outfits[p.outfit] || '';

  // Cuello, orejas y cabeza
  const sp = p.species || 'humano';
  s += `<path d="M43,57 L43,73 Q50,78 57,73 L57,57 Z" fill="${sd}"/>`;
  const ears = {
    humano: `<ellipse cx="29" cy="47" rx="4" ry="6" fill="${sd}"/><ellipse cx="71" cy="47" rx="4" ry="6" fill="${sd}"/>`,
    elfo: `<path d="M31,43 L12,24 L27,53 Z M69,43 L88,24 L73,53 Z" fill="${sd}"/><path d="M29,44 L17,30 L27,50 M71,44 L83,30 L73,50" fill="none" stroke="${shade(skin, -0.3)}" stroke-width="1"/>`,
    enano: `<ellipse cx="28.5" cy="47" rx="4.6" ry="6.5" fill="${sd}"/><ellipse cx="71.5" cy="47" rx="4.6" ry="6.5" fill="${sd}"/>`,
    orco: `<path d="M30,42 L17,34 L28,54 Z M70,42 L83,34 L72,54 Z" fill="${sd}"/>`,
    goblin: `<path d="M32,42 L2,30 L10,42 L30,54 Z M68,42 L98,30 L90,42 L70,54 Z" fill="${sd}"/><path d="M28,44 L8,34 M72,44 L92,34" stroke="${shade(skin, -0.35)}" stroke-width="1.2"/>`,
    alien: '',
    androide: `<rect x="24" y="41" width="7" height="12" rx="2" fill="#5c646d"/><rect x="69" y="41" width="7" height="12" rx="2" fill="#5c646d"/><circle cx="27.5" cy="47" r="1.6" fill="#7df9ff"/><circle cx="72.5" cy="47" r="1.6" fill="#7df9ff"/>`,
  };
  if (p.hair !== 'casco' || sp === 'elfo' || sp === 'goblin') s += ears[sp] ?? ears.humano;
  const head = { orco: [24, 25], enano: [23, 24], goblin: [19, 22], alien: [19, 28] }[sp] || [21, 25];
  s += `<ellipse cx="50" cy="${sp === 'alien' ? 40 : 44}" rx="${head[0]}" ry="${head[1]}" fill="url(#face)"/>`;
  if (sp === 'androide') s += `<path d="M30,52 L40,52 L43,60 M70,52 L60,52 L57,60 M50,19 L50,28" fill="none" stroke="${shade(skin, -0.3)}" stroke-width="1"/>`;
  s += `<path d="M33,58 Q50,72 67,58 Q60,69 50,69 Q40,69 33,58 Z" fill="${sd}" opacity=".35"/>`;

  // Ojos
  const eye = p.eyes || '#3b2a1a';
  const glowEyes = glow || eye === '#7df9ff' || eye === '#ff3b3b';
  if (sp === 'alien') s += [41, 59].map(x => `<ellipse cx="${x}" cy="44" rx="6.5" ry="4" transform="rotate(${x < 50 ? 18 : -18} ${x} 44)" fill="#0b0b12"/><circle cx="${x + 1.5}" cy="42.6" r="1.1" fill="#fff" opacity=".8"/>`).join('');
  else for (const x of [41, 59]) {
    if (x === 41 && acc.includes('parche')) continue;
    if (x === 59 && acc.includes('ojo cibernético')) continue;
    s += `<ellipse cx="${x}" cy="45" rx="4.2" ry="2.7" fill="#f4f1ea"/><circle cx="${x}" cy="45" r="2.1" fill="${eye}" ${glowEyes ? 'filter="url(#glow)"' : ''}/><circle cx="${x}" cy="45" r=".9" fill="#111"/><circle cx="${x + 0.8}" cy="44.2" r=".5" fill="#fff"/>`;
  }
  // Cejas según expresión
  const browC = p.hair === 'rapado' || p.hair === 'casco' ? shade(skin, -0.5) : hd;
  if (sp === 'alien') { /* sin cejas */ }
  else if (p.mood === 'serio') s += `<path d="M36,38.5 L46,40.5 M64,38.5 L54,40.5" stroke="${browC}" stroke-width="2" stroke-linecap="round"/>`;
  else if (p.mood === 'mueca') s += `<path d="M36,39 Q41,37 46,39.5 M54,38.5 Q59,35.5 64,37.5" fill="none" stroke="${browC}" stroke-width="2" stroke-linecap="round"/>`;
  else s += `<path d="M36,39 Q41,36.5 46,38.5 M54,38.5 Q59,36.5 64,39" fill="none" stroke="${browC}" stroke-width="2" stroke-linecap="round"/>`;
  // Nariz y boca
  if (sp === 'alien') s += `<circle cx="48.5" cy="53" r=".9" fill="${sd}"/><circle cx="51.5" cy="53" r=".9" fill="${sd}"/>`;
  else s += `<path d="M50,46 L47.8,54 Q50,55.6 52.2,54" fill="none" stroke="${sd}" stroke-width="1.5" stroke-linecap="round"/>`;
  const mouths = { serio: 'M45,61 Q50,61.6 55,61', sonrisa: 'M44,59.5 Q50,65 56,59.5', mueca: 'M44.5,61.2 Q50,62 56,58.4' };
  s += `<path d="${mouths[p.mood] || mouths.serio}" fill="none" stroke="${shade(skin, -0.45)}" stroke-width="1.8" stroke-linecap="round"/>`;
  if (sp === 'orco') s += `<path d="M43,62 L41.5,54.5 L45.5,61 Z M57,62 L58.5,54.5 L54.5,61 Z" fill="#f1ead0" stroke="#8c8466" stroke-width=".6"/><path d="M34,38 Q41,34 47,38 M53,38 Q59,34 66,38" fill="none" stroke="${shade(skin, -0.4)}" stroke-width="3" stroke-linecap="round"/>`;
  if (sp === 'goblin') s += `<path d="M50,45 Q57,54 50,56 Q47,55 48,52" fill="${shade(skin, -0.08)}" stroke="${sd}" stroke-width="1.2"/><path d="M46,60.5 L47.5,63 L49,60.8 M51,60.8 L52.5,63 L54,60.5" fill="#fff"/>`;

  // Barba (antes del pelo frontal)
  if (acc.includes('barba') && sp === 'enano') s += `<path d="M27,46 C26,70 34,96 50,98 C66,96 74,70 73,46 C68,62 60,66 50,66 C40,66 32,62 27,46 Z" fill="${hc}"/><path d="M44,72 L44,92 M56,72 L56,92" stroke="${hd}" stroke-width="1.4"/><circle cx="50" cy="92" r="3" fill="#d4af37"/><path d="M42.5,58.5 Q50,55 57.5,58.5 Q50,61 42.5,58.5 Z" fill="${hc}"/><path d="M45,61.6 Q50,62.4 55,61.6" fill="none" stroke="${shade(skin, -0.45)}" stroke-width="1.4"/>`;
  else if (acc.includes('barba')) s += `<path d="M29,47 C30,74 70,74 71,47 C67,62 60,66 50,66 C40,66 33,62 29,47 Z" fill="${hc}"/><path d="M42.5,58.5 Q50,55 57.5,58.5 Q50,61 42.5,58.5 Z" fill="${hc}"/><path d="M45,61.6 Q50,62.4 55,61.6" fill="none" stroke="${shade(skin, -0.45)}" stroke-width="1.4"/>`;
  if (acc.includes('perilla')) s += `<path d="M45.5,63.5 Q50,73 54.5,63.5 Q50,66 45.5,63.5 Z" fill="${hc}"/>`;

  // Pelo frontal
  const fronts = {
    corto: `<path d="M28,44 C25,16 75,16 72,44 C70,33 62,27 50,27 C40,27 31,32 28,44 Z" fill="${hc}"/><path d="M38,24 Q50,20 60,25" fill="none" stroke="${shade(hc, 0.2)}" stroke-width="1.5"/>`,
    largo: `<path d="M28,48 C24,16 76,16 72,48 C69,31 57,26 45,30 C37,33 31,39 28,48 Z" fill="${hc}"/><path d="M28,48 C26,58 27,66 30,72 L33,52 Z M72,48 C74,58 73,66 70,72 L67,52 Z" fill="${hc}"/>`,
    rizado: `<path d="M29,42 C28,22 72,22 71,42 C66,32 34,32 29,42 Z" fill="${hc}"/>` +
      [34, 42, 50, 58, 66].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 26 : 29}" r="7" fill="${hc}"/>`).join(''),
    moño: `<path d="M29,41 C29,19 71,19 71,41 C64,29 36,29 29,41 Z" fill="${hc}"/>`,
    cresta: `<path d="M44.5,34 L43,10 Q50,3 57,10 L55.5,34 Z" fill="${hc}"/><path d="M30,40 C31,26 40,21 44,20 L44,32 C38,32 33,35 30,40 Z M70,40 C69,26 60,21 56,20 L56,32 C62,32 67,35 70,40 Z" fill="${hc}" opacity=".28"/>`,
    rapado: `<path d="M29,40 C30,19 70,19 71,40 C64,28 36,28 29,40 Z" fill="${hc}" opacity=".45"/>`,
    trenzas: `<path d="M28,46 C25,16 75,16 72,46 C68,30 56,27 46,30 C38,33 31,38 28,46 Z" fill="${hc}"/>` +
      [27, 73].map(x => `<path d="M${x},50 L${x},86" stroke="${hc}" stroke-width="6.5" stroke-dasharray="5 1.6" stroke-linecap="round"/><circle cx="${x}" cy="88" r="2.6" fill="#a3362a"/>`).join(''),
    capucha: `<path d="M22,62 C17,12 83,12 78,62 C76,30 65,21 50,21 C35,21 24,30 22,62 Z" fill="${oc}"/><path d="M22,62 C24,36 34,24 50,23 C66,24 76,36 78,62" fill="none" stroke="${od}" stroke-width="2"/>`,
    tricornio: `<path d="M28,40 C28,28 72,28 72,40 Z" fill="${hc}"/><path d="M10,34 Q30,42 50,30 Q70,42 90,34 Q78,20 50,14 Q22,20 10,34 Z" fill="#1d1a17" stroke="#d4af37" stroke-width="1.6"/><circle cx="50" cy="24" r="3" fill="#f0f0f0"/>`,
    pañuelo: `<path d="M27,42 C25,16 75,16 73,42 C66,33 34,33 27,42 Z" fill="#a3281b"/><path d="M71,36 L83,44 L78,48 L70,41 Z" fill="#a3281b"/>` + [36, 46, 56, 64].map(x => `<circle cx="${x}" cy="27" r="1.3" fill="#f0f0f0"/>`).join('') + `<path d="M27,44 L26,56 M73,44 L74,56" stroke="${hc}" stroke-width="3"/>`,
    casco: `<path d="M25,47 C22,12 78,12 75,47 L71,44 C68,29 32,29 29,44 Z" fill="#7d8691"/><path d="M50,13 L50,30" stroke="#5c646d" stroke-width="3"/><path d="M25,47 L29,62 L33,60 L30,45 Z M75,47 L71,62 L67,60 L70,45 Z" fill="#6a737d"/>`,
  };
  if (sp !== 'alien' || p.hair !== 'rapado') s += fronts[p.hair] || '';

  // Accesorios
  const accs = {
    gafas: `<g fill="rgba(200,225,255,.22)" stroke="#1d1d1d" stroke-width="1.6"><circle cx="41" cy="45" r="6"/><circle cx="59" cy="45" r="6"/></g><path d="M47,45 L53,45 M35,44 L29,42 M65,44 L71,42" stroke="#1d1d1d" stroke-width="1.6"/>`,
    visor: `<rect x="29" y="40" width="42" height="9.5" rx="4.5" fill="#3ff0c8" opacity=".72" stroke="#1d3a3c" stroke-width="1.4" filter="url(#glow)"/><path d="M33,43 L44,43" stroke="#fff" stroke-width="1" opacity=".7"/>`,
    'ojo cibernético': `<circle cx="59" cy="45" r="5" fill="#1d1f22" stroke="#8b939c" stroke-width="1.4"/><circle cx="59" cy="45" r="2.3" fill="#ff3b3b" filter="url(#glow)"/><path d="M63,49 L68,54 L68,60 M55,40 L52,35 L46,35" fill="none" stroke="#8b939c" stroke-width="1.1"/>`,
    parche: `<path d="M31,38 L70,35" stroke="#111" stroke-width="1.3"/><ellipse cx="41" cy="45" rx="5.8" ry="4.8" fill="#151515"/>`,
    cicatriz: `<path d="M57,34 L64,55" stroke="#8a3a34" stroke-width="1.6" stroke-linecap="round"/><path d="M58.5,40 L62,38.8 M60.5,46 L64,44.8 M62.3,51 L65.6,49.8" stroke="#8a3a34" stroke-width="1"/>`,
    'venas de energía': `<path d="M33,49 L37.5,55 L34.5,61 M67,51 L62.5,57 L66,63 M46,70 L44,76 L47,80" fill="none" stroke="#7df9ff" stroke-width="1.3" filter="url(#glow)"/>`,
    pendiente: `<circle cx="29" cy="54.5" r="1.9" fill="#d4af37"/><circle cx="71" cy="54.5" r="1.9" fill="#d4af37"/>`,
    diadema: `<path d="M29.5,33 Q50,24 70.5,33" fill="none" stroke="#d4af37" stroke-width="2.4"/><path d="M50,24.5 L47.2,28.6 L50,32.6 L52.8,28.6 Z" fill="#5cc8ff" stroke="#d4af37" stroke-width=".8"/>`,
    'pintura de guerra': `<path d="M33,50 L45,52.5 M55,52.5 L67,50" stroke="#a3281b" stroke-width="3.2" stroke-linecap="round" opacity=".85"/><path d="M50,26 L50,36" stroke="#a3281b" stroke-width="2.6" opacity=".85"/>`,
  };
  acc.forEach(a => { if (accs[a]) s += accs[a]; });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${s}</svg>`;
}

const svgURL = svg => 'data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27');
const _portraitCache = new Map();
function portraitURL(p) {
  if (!p) return '';
  const key = JSON.stringify(p);
  if (!_portraitCache.has(key)) _portraitCache.set(key, svgURL(portraitSVG(p)));
  return _portraitCache.get(key);
}
