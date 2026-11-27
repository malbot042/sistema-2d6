'use strict';

/* =========================================================
   Mapas pregenerados en SVG. Todos miden 20×14 casillas
   (100 unidades por casilla) y se generan con semilla fija.
   ========================================================= */

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const W = 2000, H = 1400;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const txt = (x, y, t, size = 34, fill = 'rgba(255,255,255,.35)', font = 'monospace', extra = '') =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" text-anchor="middle" letter-spacing="4" ${extra}>${t}</text>`;
const glowDot = (x, y, r, color, id = 'lamp') => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;

function rain(r, n = 260, color = 'rgba(170,200,255,.16)', w = W, h = H) {
  let s = `<g stroke="${color}" stroke-width="3">`;
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, l = 30 + r() * 40;
    s += `<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x - l * 0.3).toFixed(0)}" y2="${(y + l).toFixed(0)}"/>`;
  }
  return s + '</g>';
}

function car(x, y, color, vertical = false) {
  const w = vertical ? 90 : 190, h = vertical ? 190 : 90;
  const ws = vertical ? rect(x + 12, y + 40, 66, 34, '#9fc1d9', 'rx="8" opacity=".75"') : rect(x + 120, y + 12, 34, 66, '#9fc1d9', 'rx="8" opacity=".75"');
  const rear = vertical ? rect(x + 12, y + 140, 66, 22, '#9fc1d9', 'rx="6" opacity=".45"') : rect(x + 24, y + 12, 22, 66, '#9fc1d9', 'rx="6" opacity=".45"');
  return `<g><rect x="${x + 6}" y="${y + 8}" width="${w}" height="${h}" rx="20" fill="rgba(0,0,0,.45)"/>${rect(x, y, w, h, color, 'rx="20" stroke="rgba(0,0,0,.5)" stroke-width="4"')}${ws}${rear}</g>`;
}

const MAPS = {
  /* ---------- Urbano-noir ---------- */
  archivo: {
    name: 'Archivo Sur (oficinas)', tono: 'noir',
    draw(r) {
      let s = `<defs>
        <pattern id="tiles" width="100" height="100" patternUnits="userSpaceOnUse">${rect(0, 0, 100, 100, '#47443e')}<path d="M0,0 L100,0 L100,100" fill="none" stroke="#3a3832" stroke-width="3"/></pattern>
        <pattern id="carpet" width="40" height="40" patternUnits="userSpaceOnUse">${rect(0, 0, 40, 40, '#3c3546')}<circle cx="20" cy="20" r="3" fill="#433b4e"/></pattern>
        <pattern id="hazard" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${rect(0, 0, 20, 40, '#d6a923')}${rect(20, 0, 20, 40, '#1b1b1b')}</pattern>
        <radialGradient id="lamp"><stop offset="0" stop-color="rgba(255,220,150,.35)"/><stop offset="1" stop-color="rgba(255,220,150,0)"/></radialGradient>
      </defs>`;
      s += rect(0, 0, W, H, 'url(#tiles)');
      // Suelos de las salas
      s += rect(600, 0, 800, 800, 'url(#carpet)') + rect(1400, 0, 600, 600, '#5a4632') + rect(0, 800, 600, 600, '#2e3338');
      // Recepción: mostrador, sillas, planta
      s += `<path d="M120,320 L420,320 L420,380 L180,380 L180,460 L120,460 Z" fill="#6b4a2b" stroke="#2a1d10" stroke-width="6"/>`;
      [[100, 120], [180, 120], [260, 120]].forEach(([x, y]) => (s += rect(x, y, 60, 60, '#2b4a5a', 'rx="10"')));
      s += `<circle cx="520" cy="80" r="45" fill="#2f5a2f"/><circle cx="505" cy="70" r="20" fill="#3e7a3e"/>`;
      // Archivo: filas de archivadores
      for (const y of [80, 240, 400, 560]) {
        s += rect(660, y, 660, 70, '#77756c', 'stroke="#2b2a26" stroke-width="5"');
        for (let x = 660; x < 1320; x += 55) s += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 70}" stroke="#4d4b45" stroke-width="3"/><rect x="${x + 20}" y="${y + 30}" width="15" height="8" fill="#c9c4b4"/>`;
      }
      // Despacho
      s += rect(1560, 180, 300, 140, '#5b3a22', 'stroke="#2a1a0e" stroke-width="6"') + `<circle cx="1710" cy="380" r="45" fill="#262626"/>`;
      s += rect(1420, 20, 560, 50, '#3d2a1a') + rect(1500, 0, 400, 14, '#8fb7d8', 'opacity=".7"');
      s += rect(1600, 210, 90, 60, '#d9d2bf', 'transform="rotate(-8 1645 240)"');
      // Sala de servidores
      for (const x of [60, 220, 380]) {
        s += rect(x, 900, 120, 420, '#1d2126', 'stroke="#0b0d0f" stroke-width="6"');
        for (let y = 930; y < 1300; y += 40) s += `<circle cx="${x + 25}" cy="${y}" r="6" fill="${r() < 0.2 ? '#ff4a4a' : '#45e08a'}"/><line x1="${x + 45}" y1="${y}" x2="${x + 100}" y2="${y}" stroke="#3a4048" stroke-width="5"/>`;
      }
      // Escaleras y montacargas
      s += rect(1000, 1000, 300, 400, '#5c5850');
      for (let y = 1010; y < 1400; y += 40) s += `<line x1="1000" y1="${y}" x2="1300" y2="${y}" stroke="#3e3b35" stroke-width="8"/>`;
      s += rect(1400, 1000, 600, 400, 'url(#hazard)') + rect(1440, 1040, 520, 320, '#34383d') + `<path d="M1440,1040 L1960,1360 M1960,1040 L1440,1360" stroke="#24272b" stroke-width="10"/>`;
      // Muros
      s += `<g fill="none" stroke="#15140f" stroke-width="20">
        <rect x="10" y="10" width="1980" height="1380"/>
        <path d="M600,0 L600,180 M600,300 L600,800 M0,800 L280,800 M400,800 L600,800 L600,1400"/>
        <path d="M600,800 L850,800 M970,800 L1400,800 L1400,700 M1400,560 L1400,0"/>
        <path d="M1400,600 L1600,600 M1720,600 L2000,600"/>
        <path d="M1400,1000 L1600,1000 M1800,1000 L2000,1000 M1400,1000 L1400,1400 M1000,1000 L1300,1000"/>
      </g>`;
      // Papeles por el suelo
      for (let i = 0; i < 40; i++) {
        const x = 620 + r() * 1300, y = 820 + r() * 160;
        s += rect(x.toFixed(0), y.toFixed(0), 30, 40, '#e8e2d0', `opacity=".7" transform="rotate(${(r() * 90).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"`);
      }
      [[300, 650], [1000, 900], [1700, 900], [1700, 300]].forEach(([x, y]) => (s += glowDot(x, y, 260, '', 'lamp')));
      s += txt(300, 560, 'RECEPCIÓN') + txt(1000, 760, 'ARCHIVO') + txt(1700, 560, 'DESPACHO') + txt(300, 880, 'SERVIDORES') + txt(1150, 980, 'ESCALERAS') + txt(1700, 1210, 'MONTACARGAS', 40, 'rgba(255,255,255,.55)');
      return s;
    },
  },

  calles: {
    name: 'Calles bajo la lluvia', tono: 'noir',
    draw(r) {
      let s = `<defs>
        <radialGradient id="lamp"><stop offset="0" stop-color="rgba(255,210,120,.5)"/><stop offset="1" stop-color="rgba(255,210,120,0)"/></radialGradient>
        <radialGradient id="neon"><stop offset="0" stop-color="rgba(255,63,164,.55)"/><stop offset="1" stop-color="rgba(255,63,164,0)"/></radialGradient>
      </defs>`;
      s += rect(0, 0, W, H, '#25272c');
      // Aceras y manzanas
      const blocks = [[0, 0, 860, 460], [1340, 0, 660, 460], [0, 940, 860, 460], [1340, 940, 660, 460]];
      blocks.forEach(([x, y, w, h]) => {
        s += rect(x, y, w, h, '#4a4c52');
        const ix = x + 40, iy = y + 40, iw = w - 80, ih = h - 80;
        let cx = ix;
        while (cx < ix + iw - 40) {
          const bw = Math.min(160 + r() * 220, ix + iw - cx);
          const col = ['#1b1c21', '#202228', '#18191d', '#23252b'][Math.floor(r() * 4)];
          s += rect(cx, iy, bw - 8, ih, col, 'stroke="#2e3037" stroke-width="6"');
          if (r() < 0.6) s += rect(cx + 30, iy + 30, 70, 50, '#33363e');
          cx += bw;
        }
      });
      // Marcas viales
      for (let x = 20; x < W; x += 120) if (x < 880 || x > 1320) s += rect(x, 695, 70, 10, '#d6b13a');
      for (let y = 20; y < H; y += 120) if (y < 480 || y > 920) s += rect(1095, y, 10, 70, '#d6b13a');
      for (let i = 0; i < 7; i++) {
        s += rect(880, 500 + i * 60, 80, 30, '#c9c9c9', 'opacity=".55"') + rect(1240, 500 + i * 60, 80, 30, '#c9c9c9', 'opacity=".55"');
        s += rect(900 + i * 60, 480, 30, 80, '#c9c9c9', 'opacity=".55"') + rect(900 + i * 60, 840, 30, 80, '#c9c9c9', 'opacity=".55"');
      }
      // Charcos
      for (let i = 0; i < 14; i++) s += `<ellipse cx="${(r() * W).toFixed(0)}" cy="${(480 + r() * 440).toFixed(0)}" rx="${(40 + r() * 80).toFixed(0)}" ry="${(15 + r() * 25).toFixed(0)}" fill="rgba(130,170,230,.16)"/>`;
      // Coches
      s += car(160, 520, '#7a1f1f') + car(560, 760, '#c9c3b2') + car(1500, 520, '#1f3d6b') + car(1760, 760, '#2d2d2d');
      s += car(960, 160, '#d6b13a', true) + car(1150, 1100, '#3e6b4a', true);
      // Farolas y neón
      [[860, 460], [1340, 460], [860, 940], [1340, 940], [400, 470], [1650, 930]].forEach(([x, y]) => (s += glowDot(x, y, 180, '', 'lamp') + `<circle cx="${x}" cy="${y}" r="14" fill="#fff3c4"/>`));
      s += glowDot(700, 470, 220, '', 'neon') + rect(600, 440, 200, 30, '#ff3fa4', 'rx="6"') + txt(700, 465, 'BAR 13', 26, '#fff', 'monospace');
      s += rain(r, 320);
      return s;
    },
  },

  tejados: {
    name: 'Tejados de la ciudad vieja', tono: 'noir',
    draw(r) {
      let s = `<defs>
        <radialGradient id="neon"><stop offset="0" stop-color="rgba(63,240,255,.45)"/><stop offset="1" stop-color="rgba(63,240,255,0)"/></radialGradient>
      </defs>`;
      s += rect(0, 0, W, H, '#0b0c10');
      const cols = [[0, 520], [590, 1090], [1170, 1500], [1570, 2000]], rows = [[0, 640], [720, 1400]];
      rows.forEach(([y0, y1]) => cols.forEach(([x0, x1]) => {
        const shadeC = ['#3a3d44', '#43464e', '#4d5058', '#363940', '#4a4338'][Math.floor(r() * 5)];
        s += rect(x0 + 12, y0 + 12, x1 - x0 - 24, y1 - y0 - 24, shadeC, 'stroke="#6a6d75" stroke-width="16"');
        // Gravilla
        for (let i = 0; i < 40; i++) s += `<circle cx="${(x0 + 30 + r() * (x1 - x0 - 60)).toFixed(0)}" cy="${(y0 + 30 + r() * (y1 - y0 - 60)).toFixed(0)}" r="3" fill="rgba(0,0,0,.25)"/>`;
        const k = r();
        const cx = x0 + 60 + r() * (x1 - x0 - 260), cy = y0 + 60 + r() * (y1 - y0 - 260);
        if (k < 0.35) s += `<circle cx="${cx + 90}" cy="${cy + 90}" r="90" fill="#5d4a36" stroke="#2c2218" stroke-width="10"/><circle cx="${cx + 90}" cy="${cy + 90}" r="55" fill="none" stroke="#2c2218" stroke-width="6"/>`;
        else if (k < 0.7) s += rect(cx, cy, 150, 110, '#8b9097', 'stroke="#3c3f44" stroke-width="6"') + `<circle cx="${cx + 75}" cy="${cy + 55}" r="38" fill="#3c3f44"/><path d="M${cx + 45},${cy + 55} L${cx + 105},${cy + 55} M${cx + 75},${cy + 25} L${cx + 75},${cy + 85}" stroke="#6b7076" stroke-width="6"/>`;
        else s += rect(cx, cy, 180, 120, '#5b7fa6', 'opacity=".75" stroke="#2c3e50" stroke-width="8"') + `<path d="M${cx + 90},${cy} L${cx + 90},${cy + 120} M${cx},${cy + 60} L${cx + 180},${cy + 60}" stroke="#2c3e50" stroke-width="6"/>`;
        s += rect(x1 - 110, y0 + 40, 50, 50, '#6b3a2a', 'stroke="#2a1510" stroke-width="5"');
      }));
      // Tablones entre edificios y antenas
      s += rect(480, 280, 150, 36, '#8a6a44', 'stroke="#3d2a14" stroke-width="5"') + rect(1050, 980, 160, 36, '#8a6a44', 'stroke="#3d2a14" stroke-width="5"') + rect(1310, 600, 36, 160, '#8a6a44', 'stroke="#3d2a14" stroke-width="5"');
      s += `<path d="M1800,200 L1800,60 M1760,100 L1840,100 M1770,140 L1830,140" stroke="#9aa0a6" stroke-width="6"/>`;
      s += glowDot(1100, 660, 300, '', 'neon') + rect(960, 645, 280, 30, '#3ff0ff', 'rx="6" opacity=".85"');
      s += rain(r, 300);
      return s;
    },
  },

  tuneles: {
    name: 'Túneles del metro', tono: 'noir',
    draw(r) {
      let s = `<defs>
        <linearGradient id="mouthL" x1="0" x2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></linearGradient>
        <linearGradient id="mouthR" x1="1" x2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></linearGradient>
        <radialGradient id="lamp"><stop offset="0" stop-color="rgba(255,240,200,.3)"/><stop offset="1" stop-color="rgba(255,240,200,0)"/></radialGradient>
      </defs>`;
      s += rect(0, 0, W, 440, '#6b665c') + rect(0, 420, W, 30, '#c9a227');
      s += rect(0, 450, W, 600, '#4d463c');
      for (let i = 0; i < 500; i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(450 + r() * 600).toFixed(0)}" r="${(2 + r() * 4).toFixed(1)}" fill="${r() < 0.5 ? '#5c554a' : '#3a352e'}"/>`;
      for (const [a, b] of [[560, 660], [840, 940]]) {
        for (let x = 0; x < W; x += 70) s += rect(x, a - 30, 30, b - a + 60, '#4a3a2a');
        s += rect(0, a - 6, W, 12, '#9aa0a6') + rect(0, b - 6, W, 12, '#9aa0a6');
      }
      s += rect(0, 1050, W, 350, '#5f5a51') + rect(0, 1050, W, 26, '#c9a227');
      // Columnas, bancos y vagón abandonado
      for (let x = 150; x < W; x += 350) s += rect(x, 150, 70, 70, '#8a857a', 'stroke="#4d493f" stroke-width="6"') + rect(x, 1220, 70, 70, '#8a857a', 'stroke="#4d493f" stroke-width="6"');
      for (let x = 300; x < W; x += 700) s += rect(x, 40, 220, 50, '#5b3a22');
      s += rect(320, 790, 900, 200, '#6d7b86', 'rx="20" stroke="#323b42" stroke-width="10"');
      for (let x = 360; x < 1180; x += 110) s += rect(x, 815, 80, 50, '#22303a', 'rx="6"');
      s += `<path d="M420,960 Q520,930 600,970 M900,950 Q980,920 1080,960" stroke="#8a4b2a" stroke-width="14" fill="none" opacity=".7"/>`;
      s += rect(0, 450, 260, 600, 'url(#mouthL)') + rect(W - 260, 450, 260, 600, 'url(#mouthR)');
      s += rect(800, 250, 400, 90, '#1f3a6b', 'rx="8" stroke="#ddd" stroke-width="5"') + txt(1000, 310, 'COTA CERO', 46, '#fff', 'sans-serif');
      [[500, 200], [1500, 200], [600, 1250], [1500, 1250]].forEach(([x, y]) => (s += glowDot(x, y, 240, '', 'lamp')));
      for (let i = 0; i < 6; i++) s += `<ellipse cx="${(r() * W).toFixed(0)}" cy="${(1100 + r() * 280).toFixed(0)}" rx="70" ry="22" fill="rgba(120,160,210,.18)"/>`;
      return s;
    },
  },

  /* ---------- Ciencia ficción ---------- */
  modulo: {
    name: 'Módulo Sur (estación)', tono: 'scifi',
    draw(r) {
      let s = `<defs>
        <pattern id="plate" width="100" height="100" patternUnits="userSpaceOnUse">${rect(0, 0, 100, 100, '#1d2733')}<rect x="4" y="4" width="92" height="92" fill="none" stroke="#283646" stroke-width="3"/><circle cx="12" cy="12" r="3" fill="#33465a"/><circle cx="88" cy="88" r="3" fill="#33465a"/></pattern>
        <pattern id="hazard" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${rect(0, 0, 20, 40, '#e0b020')}${rect(20, 0, 20, 40, '#111')}</pattern>
        <radialGradient id="cyan"><stop offset="0" stop-color="rgba(63,240,200,.45)"/><stop offset="1" stop-color="rgba(63,240,200,0)"/></radialGradient>
        <radialGradient id="red"><stop offset="0" stop-color="rgba(255,60,60,.45)"/><stop offset="1" stop-color="rgba(255,60,60,0)"/></radialGradient>
      </defs>`;
      s += rect(0, 0, W, H, '#0b1016');
      s += rect(0, 600, W, 200, 'url(#plate)') + rect(900, 0, 200, H, 'url(#plate)');
      const rooms = [[80, 80, 740, 440, 'LABORATORIO'], [1180, 80, 740, 440, 'PUENTE'], [80, 880, 740, 440, 'SOPORTE VITAL'], [1180, 880, 740, 440, 'ESCLUSA']];
      rooms.forEach(([x, y, w, h, l]) => (s += rect(x, y, w, h, 'url(#plate)', 'rx="40" stroke="#4a6072" stroke-width="16"') + txt(x + w / 2, y + h - 30, l, 34, 'rgba(160,220,255,.45)')));
      // Puertas con franjas de peligro
      [[440, 520, 120, 80], [1500, 520, 120, 80], [440, 800, 120, 80], [1500, 800, 120, 80]].forEach(([x, y, w, h]) => (s += rect(x, y, w, h, 'url(#hazard)')));
      // Laboratorio
      s += `<circle cx="450" cy="280" r="110" fill="#2b3a4a" stroke="#5cc8ff" stroke-width="6"/><circle cx="450" cy="280" r="40" fill="#3ff0c8" opacity=".5"/>`;
      s += rect(120, 120, 60, 300, '#22303e') + rect(720, 120, 60, 300, '#22303e');
      // Puente
      s += `<path d="M1300,420 Q1550,180 1800,420" fill="none" stroke="#3ff0c8" stroke-width="40" opacity=".35"/><path d="M1300,420 Q1550,180 1800,420" fill="none" stroke="#5cc8ff" stroke-width="6"/>`;
      s += `<circle cx="1550" cy="380" r="45" fill="#33465a" stroke="#5cc8ff" stroke-width="5"/>` + rect(1250, 110, 600, 60, '#5cc8ff', 'opacity=".35" rx="10"');
      // Soporte vital
      for (const x of [200, 380, 560]) s += `<circle cx="${x}" cy="1060" r="70" fill="#1f4a3a" stroke="#45e08a" stroke-width="6"/><circle cx="${x}" cy="1060" r="30" fill="#45e08a" opacity=".35"/>`;
      s += `<path d="M130,1200 L760,1200 M200,1130 L200,1200 M380,1130 L380,1200 M560,1130 L560,1200" stroke="#8b939c" stroke-width="12"/>`;
      // Esclusa
      s += `<circle cx="1550" cy="1090" r="150" fill="#22303e" stroke="#8b939c" stroke-width="14"/><circle cx="1550" cy="1090" r="95" fill="none" stroke="#e0b020" stroke-width="8" stroke-dasharray="30 20"/>`;
      // Luces
      for (let x = 100; x < W; x += 300) s += glowDot(x, 700, 120, '', x % 600 ? 'red' : 'cyan');
      [[450, 280], [1550, 300]].forEach(([x, y]) => (s += glowDot(x, y, 260, '', 'cyan')));
      return s;
    },
  },

  hangar: {
    name: 'Hangar de lanzaderas', tono: 'scifi',
    draw(r) {
      let s = `<defs>
        <pattern id="plate" width="200" height="200" patternUnits="userSpaceOnUse">${rect(0, 0, 200, 200, '#252c33')}<rect x="5" y="5" width="190" height="190" fill="none" stroke="#2f3841" stroke-width="5"/></pattern>
        <pattern id="grate" width="30" height="30" patternUnits="userSpaceOnUse">${rect(0, 0, 30, 30, '#3a434c')}<path d="M0,15 L30,15 M15,0 L15,30" stroke="#262c32" stroke-width="5"/></pattern>
        <pattern id="hazard" width="50" height="50" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${rect(0, 0, 25, 50, '#e0b020')}${rect(25, 0, 25, 50, '#111')}</pattern>
        <radialGradient id="cyan"><stop offset="0" stop-color="rgba(92,200,255,.35)"/><stop offset="1" stop-color="rgba(92,200,255,0)"/></radialGradient>
      </defs>`;
      s += rect(0, 0, W, H, 'url(#plate)');
      s += rect(0, 0, W, 140, 'url(#grate)') + `<line x1="0" y1="140" x2="${W}" y2="140" stroke="#8b939c" stroke-width="8"/>`;
      s += rect(0, 1310, W, 90, 'url(#hazard)');
      // Plataforma de aterrizaje
      s += `<circle cx="1050" cy="720" r="420" fill="none" stroke="#e0b020" stroke-width="14" stroke-dasharray="60 30"/><circle cx="1050" cy="720" r="340" fill="rgba(224,176,32,.06)" stroke="#e0b020" stroke-width="4"/>`;
      // Lanzadera
      s += `<g transform="translate(1050 720)">
        <path d="M0,-330 C80,-260 110,-120 110,40 L330,180 L330,240 L110,200 L80,300 L-80,300 L-110,200 L-330,240 L-330,180 L-110,40 C-110,-120 -80,-260 0,-330 Z" fill="#c9cfd6" stroke="#5c646d" stroke-width="10"/>
        <path d="M0,-280 C45,-230 60,-170 60,-120 L-60,-120 C-60,-170 -45,-230 0,-280 Z" fill="#3ff0c8" opacity=".6"/>
        <rect x="-60" y="-40" width="120" height="200" fill="#a9b0b8"/><rect x="-60" y="60" width="120" height="16" fill="#e0624f"/>
        <rect x="-70" y="300" width="50" height="40" fill="#5cc8ff"/><rect x="20" y="300" width="50" height="40" fill="#5cc8ff"/>
      </g>`;
      s += glowDot(1000, 1080, 160, '', 'cyan') + glowDot(1100, 1080, 160, '', 'cyan');
      // Cajas
      for (let i = 0; i < 9; i++) {
        const x = 60 + (i % 3) * 130, y = 260 + Math.floor(i / 3) * 130;
        if (r() < 0.85) s += rect(x, y, 110, 110, '#6b5a3a', 'stroke="#3a2f1c" stroke-width="6"') + `<path d="M${x},${y} L${x + 110},${y + 110} M${x + 110},${y} L${x},${y + 110}" stroke="#3a2f1c" stroke-width="5"/>`;
      }
      for (let i = 0; i < 4; i++) s += rect(1700 + (i % 2) * 130, 900 + Math.floor(i / 2) * 130, 110, 110, '#4a5a6a', 'stroke="#2a3440" stroke-width="6"');
      // Mangueras de combustible
      s += `<path d="M1900,200 C1700,260 1600,420 1420,520" fill="none" stroke="#c96f2d" stroke-width="18"/><rect x="1860" y="160" width="100" height="120" fill="#5a3a20" stroke="#2a1a0e" stroke-width="6"/>`;
      s += txt(1050, 100, 'BAHÍA 3 · SECTOR CERO', 44, 'rgba(160,220,255,.6)');
      return s;
    },
  },

  /* ---------- Fantasía ancestral ---------- */
  catacumbas: {
    name: 'Catacumbas rúnicas', tono: 'fantasia',
    draw(r) {
      let s = `<defs>
        <pattern id="stone" width="120" height="80" patternUnits="userSpaceOnUse">${rect(0, 0, 120, 80, '#4c453c')}<path d="M0,0 L120,0 M0,40 L120,40 M60,0 L60,40 M0,40 L0,80 M90,40 L90,80 M30,40 L30,80" stroke="#352f28" stroke-width="4"/></pattern>
        <radialGradient id="candle"><stop offset="0" stop-color="rgba(255,190,90,.55)"/><stop offset="1" stop-color="rgba(255,190,90,0)"/></radialGradient>
        <radialGradient id="rune"><stop offset="0" stop-color="rgba(120,230,255,.4)"/><stop offset="1" stop-color="rgba(120,230,255,0)"/></radialGradient>
      </defs>`;
      s += rect(0, 0, W, H, '#16130f');
      for (let i = 0; i < 300; i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H).toFixed(0)}" r="${(3 + r() * 10).toFixed(0)}" fill="#1e1a15"/>`;
      // Pasillos tallados
      s += `<g fill="none" stroke="url(#stone)" stroke-width="180" stroke-linecap="square" stroke-linejoin="round">
        <path d="M350,300 L1050,300 L1050,700"/><path d="M1050,700 L1700,700 L1700,350"/><path d="M1050,700 L1050,1150 L350,1150"/><path d="M1050,1150 L1650,1150"/></g>`;
      // Cámaras
      s += rect(100, 100, 520, 420, 'url(#stone)', 'stroke="#2a241e" stroke-width="16"');
      s += rect(1480, 100, 440, 500, 'url(#stone)', 'stroke="#2a241e" stroke-width="16"');
      s += rect(100, 900, 520, 420, 'url(#stone)', 'stroke="#2a241e" stroke-width="16"');
      s += rect(1420, 960, 480, 360, 'url(#stone)', 'stroke="#2a241e" stroke-width="16"');
      s += `<circle cx="1050" cy="700" r="300" fill="url(#stone)" stroke="#2a241e" stroke-width="16"/>`;
      // Círculo rúnico central
      s += glowDot(1050, 700, 330, '', 'rune') + `<circle cx="1050" cy="700" r="210" fill="none" stroke="#7de6ff" stroke-width="6" opacity=".8"/><circle cx="1050" cy="700" r="160" fill="none" stroke="#7de6ff" stroke-width="3" opacity=".6"/>`;
      'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ'.split('').forEach((g, i) => {
        const a = (i / 12) * Math.PI * 2;
        s += `<text x="${(1050 + 185 * Math.cos(a)).toFixed(0)}" y="${(712 + 185 * Math.sin(a)).toFixed(0)}" font-size="40" fill="#7de6ff" text-anchor="middle" font-family="serif">${g}</text>`;
      });
      s += rect(1000, 640, 100, 120, '#2a241e', 'stroke="#7de6ff" stroke-width="4"');
      // Sarcófagos
      [[160, 960], [330, 960], [160, 1150], [330, 1150], [1520, 160], [1700, 160]].forEach(([x, y]) => {
        s += rect(x, y, 130, 150, '#6b6257', 'rx="10" stroke="#2a241e" stroke-width="8"') + `<path d="M${x + 65},${y + 25} L${x + 65},${y + 125} M${x + 30},${y + 60} L${x + 100},${y + 60}" stroke="#2a241e" stroke-width="8"/>`;
      });
      // Escaleras de entrada
      for (let y = 140; y < 480; y += 40) s += rect(140, y, 200, 24, '#5d554b');
      // Huesos
      for (let i = 0; i < 30; i++) {
        const x = 150 + r() * 1700, y = 150 + r() * 1100, a = r() * 180;
        s += `<g transform="rotate(${a.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" stroke="#d8cfb8" stroke-width="7" stroke-linecap="round" opacity=".7"><line x1="${(x - 18).toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x + 18).toFixed(0)}" y2="${y.toFixed(0)}"/></g>`;
      }
      // Velas
      [[600, 140], [600, 480], [1880, 140], [140, 1280], [1880, 1280], [1450, 1000], [820, 560], [1280, 840]].forEach(([x, y]) => (s += glowDot(x, y, 150, '', 'candle') + `<circle cx="${x}" cy="${y}" r="9" fill="#ffe2a6"/>`));
      return s;
    },
  },

  bosque: {
    name: 'Ruinas en el bosque', tono: 'fantasia',
    draw(r) {
      let s = rect(0, 0, W, H, '#4b6b34');
      for (let i = 0; i < 260; i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H).toFixed(0)}" r="${(20 + r() * 60).toFixed(0)}" fill="${r() < 0.5 ? '#55783a' : '#43612f'}" opacity=".6"/>`;
      // Río y puente
      s += `<path d="M1300,-40 C1200,300 1600,520 1480,820 C1380,1080 1560,1250 1500,1440" fill="none" stroke="#2f5f80" stroke-width="170"/>`;
      s += `<path d="M1300,-40 C1200,300 1600,520 1480,820 C1380,1080 1560,1250 1500,1440" fill="none" stroke="#4a86ab" stroke-width="90" opacity=".7"/>`;
      s += `<g transform="rotate(-12 1470 860)">${rect(1310, 820, 330, 90, '#7a5a34', 'stroke="#3d2a14" stroke-width="8"')}${[1350, 1410, 1470, 1530, 1590].map(x => `<line x1="${x}" y1="820" x2="${x}" y2="910" stroke="#3d2a14" stroke-width="5"/>`).join('')}</g>`;
      // Camino de tierra
      s += `<path d="M0,1180 C300,1150 500,950 800,900 C1100,850 1250,880 1470,860 C1700,840 1800,600 2040,520" fill="none" stroke="#8a7148" stroke-width="110" stroke-linecap="round"/>`;
      s += `<path d="M0,1180 C300,1150 500,950 800,900 C1100,850 1250,880 1470,860 C1700,840 1800,600 2040,520" fill="none" stroke="#9c8256" stroke-width="50" stroke-linecap="round" opacity=".6"/>`;
      // Ruinas: muros rotos, columnas y círculo de piedras
      s += `<g fill="#8d8a80" stroke="#4d4a42" stroke-width="8">
        <rect x="500" y="200" width="420" height="50"/><rect x="500" y="200" width="50" height="300"/><rect x="870" y="250" width="50" height="160"/><rect x="560" y="480" width="180" height="50"/>
      </g>`;
      [[620, 330], [780, 330], [620, 420]].forEach(([x, y]) => (s += `<circle cx="${x}" cy="${y}" r="32" fill="#a7a397" stroke="#4d4a42" stroke-width="6"/>`));
      s += `<circle cx="820" cy="430" r="26" fill="#6b685f"/>`;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        s += rect((300 + 150 * Math.cos(a) - 25).toFixed(0), (620 + 150 * Math.sin(a) - 35).toFixed(0), 50, 70, '#8d8a80', 'rx="12" stroke="#4d4a42" stroke-width="6"');
      }
      s += `<circle cx="300" cy="620" r="40" fill="#5a3a5a" opacity=".55"/>`;
      // Árboles
      const trees = [];
      for (let i = 0; i < 70; i++) {
        const x = r() * W, y = r() * H;
        const onPath = (y > 820 && y < 1220 && x < 1500) || (x > 1150 && x < 1700 && y < 1400 && Math.abs(x - 1420) < 180) || (x > 450 && x < 960 && y > 160 && y < 560) || (Math.hypot(x - 300, y - 620) < 230);
        if (!onPath) trees.push([x, y, 55 + r() * 50]);
      }
      trees.sort((a, b) => a[1] - b[1]).forEach(([x, y, rad]) => {
        s += `<circle cx="${(x + 14).toFixed(0)}" cy="${(y + 18).toFixed(0)}" r="${rad.toFixed(0)}" fill="rgba(0,0,0,.28)"/>`;
        s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rad.toFixed(0)}" fill="#2d4a22"/><circle cx="${(x - rad * 0.25).toFixed(0)}" cy="${(y - rad * 0.25).toFixed(0)}" r="${(rad * 0.6).toFixed(0)}" fill="#3a5e2b"/>`;
      });
      return s;
    },
  },
};

const _mapCache = new Map();
function mapSVG(id) {
  const m = MAPS[id];
  if (!m) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${m.draw(seeded(id.length * 7919 + id.charCodeAt(0)))}</svg>`;
}
function mapURL(id) {
  if (!_mapCache.has(id)) _mapCache.set(id, svgURL(mapSVG(id)));
  return _mapCache.get(id);
}

/* =========================================================
   Terrenos de tamaño libre (N×M casillas) para las escenas
   a medida. Se dibujan a 100 unidades por casilla.
   ========================================================= */

const scatter = (r, w, h, perCell, max) => Math.min(max, Math.round((w / 100) * (h / 100) * perCell));
const blobs = (r, w, h, n, minR, maxR, colors, opacity = 0.6) => {
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(minR + r() * (maxR - minR)).toFixed(0)}" fill="${colors[Math.floor(r() * colors.length)]}" opacity="${opacity}"/>`;
  return s;
};
const stars = (r, w, h, n) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const big = r() < 0.06;
    s += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(big ? 3 + r() * 3 : 0.8 + r() * 1.8).toFixed(1)}" fill="${r() < 0.15 ? '#ffd9a8' : r() < 0.3 ? '#a8d0ff' : '#fff'}" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
  }
  return s;
};
const waves = (r, w, h, n, color) => {
  let s = `<g fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round">`;
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, l = 30 + r() * 50;
    s += `<path d="M${x.toFixed(0)},${y.toFixed(0)} q${(l / 2).toFixed(0)},-14 ${l.toFixed(0)},0 t${l.toFixed(0)},0"/>`;
  }
  return s + '</g>';
};

const TERRAINS = {
  pradera: {
    name: 'Pradera', color: '#5f8a3e',
    draw(r, w, h) {
      let s = rect(0, 0, w, h, '#5f8a3e') + blobs(r, w, h, scatter(r, w, h, 1.2, 900), 30, 90, ['#6b9846', '#557d36', '#719c4c']);
      s += `<path d="M-50,${h * (0.3 + r() * 0.4)} C${w * 0.3},${h * r()} ${w * 0.6},${h * r()} ${w + 50},${h * (0.3 + r() * 0.4)}" fill="none" stroke="#9c8256" stroke-width="80" stroke-linecap="round" opacity=".75"/>`;
      for (let i = 0; i < scatter(r, w, h, 0.6, 500); i++) s += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="5" fill="${r() < 0.5 ? '#f2e27a' : '#f4f1ea'}" opacity=".8"/>`;
      return s;
    },
  },
  bosque: {
    name: 'Bosque', color: '#3d5e2c',
    draw(r, w, h) {
      let s = rect(0, 0, w, h, '#3d5e2c') + blobs(r, w, h, scatter(r, w, h, 1.2, 900), 30, 80, ['#466b33', '#355426', '#4f7438']);
      // Copas solo en los bordes para dejar el centro jugable
      for (let i = 0; i < scatter(r, w, h, 0.35, 260); i++) {
        const x = r() * w, y = r() * h, rad = 40 + r() * 45;
        if (x > w * 0.18 && x < w * 0.82 && y > h * 0.18 && y < h * 0.82) continue;
        s += `<circle cx="${(x + 12).toFixed(0)}" cy="${(y + 14).toFixed(0)}" r="${rad.toFixed(0)}" fill="rgba(0,0,0,.28)"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rad.toFixed(0)}" fill="#2a4520"/><circle cx="${(x - rad / 4).toFixed(0)}" cy="${(y - rad / 4).toFixed(0)}" r="${(rad * 0.6).toFixed(0)}" fill="#37592a"/>`;
      }
      return s;
    },
  },
  mazmorra: {
    name: 'Mazmorra', color: '#4a4640',
    draw(r, w, h) {
      let s = rect(0, 0, w, h, '#4a4640');
      for (let y = 0; y < h; y += 100) for (let x = 0; x < w; x += 100) {
        const v = Math.floor(r() * 3);
        s += rect(x + 3, y + 3, 94, 94, ['#55514a', '#5c5850', '#4f4b45'][v], 'rx="6"');
        if (r() < 0.08) s += `<path d="M${x + 20},${y + 30} l20,15 l-6,22 l24,18" fill="none" stroke="#3a3732" stroke-width="3"/>`;
      }
      s += `<rect x="0" y="0" width="${w}" height="${h}" fill="none" stroke="#2c2a26" stroke-width="40"/>`;
      return s;
    },
  },
  desierto: {
    name: 'Desierto', color: '#d2b27a',
    draw(r, w, h) {
      let s = rect(0, 0, w, h, '#d2b27a');
      for (let i = 0; i < scatter(r, w, h, 0.12, 120); i++) {
        const x = r() * w, y = r() * h, l = 200 + r() * 300;
        s += `<path d="M${x.toFixed(0)},${y.toFixed(0)} q${(l / 2).toFixed(0)},-60 ${l.toFixed(0)},0" fill="none" stroke="#b8955c" stroke-width="14" opacity=".55"/>`;
      }
      return s + blobs(r, w, h, scatter(r, w, h, 0.6, 500), 10, 40, ['#dcbd86', '#c7a46a'], 0.5);
    },
  },
  mar: {
    name: 'Mar abierto', color: '#1f4f78',
    draw(r, w, h) {
      let s = `<defs><radialGradient id="sea" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#2d6e9e"/><stop offset="1" stop-color="#173b5c"/></radialGradient></defs>${rect(0, 0, w, h, 'url(#sea)')}`;
      s += blobs(r, w, h, scatter(r, w, h, 0.4, 300), 60, 160, ['#24618e', '#1b4a70'], 0.5);
      return s + waves(r, w, h, scatter(r, w, h, 1.1, 900), 'rgba(220,240,255,.28)');
    },
  },
  costa: {
    name: 'Costa', color: '#2d6e9e',
    draw(r, w, h) {
      let s = TERRAINS.mar.draw(r, w, h);
      const cx = w * 0.12;
      const shore = `M-20,-20 L${cx + w * 0.08},-20 C${cx + w * 0.02},${h * 0.3} ${cx + w * 0.12},${h * 0.6} ${cx},${h + 20} L-20,${h + 20} Z`;
      s += `<path d="${shore}" fill="#f4f0e0" opacity=".6" transform="translate(30,0)"/><path d="${shore}" fill="#e3cd92"/>`;
      s += `<path d="M-20,-20 L${cx},-20 C${cx - w * 0.04},${h * 0.3} ${cx + w * 0.04},${h * 0.6} ${cx - w * 0.06},${h + 20} L-20,${h + 20} Z" fill="#6f9b4a"/>`;
      return s;
    },
  },
  espacio: {
    name: 'Espacio profundo', color: '#05070f',
    draw(r, w, h) {
      let s = rect(0, 0, w, h, '#05070f') + stars(r, w, h, scatter(r, w, h, 4, 4000));
      const px = w * (0.75 + r() * 0.15), py = h * (0.15 + r() * 0.2), pr = Math.min(w, h) * 0.12;
      s += `<defs><radialGradient id="pl" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#c98b5c"/><stop offset=".7" stop-color="#6b3b2a"/><stop offset="1" stop-color="#1d0f0a"/></radialGradient></defs>`;
      s += `<circle cx="${px.toFixed(0)}" cy="${py.toFixed(0)}" r="${pr.toFixed(0)}" fill="url(#pl)"/><ellipse cx="${px.toFixed(0)}" cy="${py.toFixed(0)}" rx="${(pr * 1.7).toFixed(0)}" ry="${(pr * 0.35).toFixed(0)}" fill="none" stroke="#d9b48f" stroke-width="10" opacity=".55" transform="rotate(-18 ${px.toFixed(0)} ${py.toFixed(0)})"/>`;
      return s;
    },
  },
  nebulosa: {
    name: 'Nebulosa', color: '#120a22',
    draw(r, w, h) {
      let s = `<defs><filter id="nb"><feGaussianBlur stdDeviation="${Math.min(w, h) * 0.04}"/></filter></defs>${rect(0, 0, w, h, '#0b0716')}`;
      s += `<g filter="url(#nb)">${blobs(r, w, h, 14, Math.min(w, h) * 0.12, Math.min(w, h) * 0.32, ['#6a2c8a', '#2c4a9a', '#9a2c6a', '#1f6a7a'], 0.45)}</g>`;
      return s + stars(r, w, h, scatter(r, w, h, 3, 3000));
    },
  },
  asfalto: {
    name: 'Cruce de calles', color: '#2b2d31',
    draw(r, w, h) {
      let s = rect(0, 0, w, h, '#3a3c40');
      const sx = Math.round(w / 200) * 100, sy = Math.round(h / 200) * 100;
      s += rect(sx - 200, 0, 400, h, '#2b2d31') + rect(0, sy - 200, w, 400, '#2b2d31');
      s += `<path d="M${sx},0 L${sx},${h} M0,${sy} L${w},${sy}" stroke="#d9c35a" stroke-width="8" stroke-dasharray="50 40"/>`;
      for (let i = -160; i <= 160; i += 64) s += rect(sx + i - 20, sy + 215, 40, 80, '#d8d8d8', 'opacity=".5"') + rect(sx + i - 20, sy - 295, 40, 80, '#d8d8d8', 'opacity=".5"');
      for (let y = 0; y < h; y += 100) for (let x = 0; x < w; x += 100) if (Math.abs(x + 50 - sx) > 200 && Math.abs(y + 50 - sy) > 200) s += rect(x + 2, y + 2, 96, 96, 'none', 'stroke="#47494e" stroke-width="3"');
      return s + rain(r, scatter(r, w, h, 1, 600), undefined, w, h);
    },
  },
  callejon: {
    name: 'Callejón', color: '#26221f',
    draw(r, w, h) {
      let s = rect(0, 0, w, h, '#2e2a26');
      for (let y = 0; y < h; y += 50) for (let x = (y / 50) % 2 ? -50 : 0; x < w; x += 100) s += rect(x + 2, y + 2, 96, 46, ['#36312c', '#332e29', '#3a342e'][Math.floor(r() * 3)]);
      s += blobs(r, w, h, scatter(r, w, h, 0.2, 200), 30, 90, ['#1a2a3a'], 0.55);
      return s + rain(r, scatter(r, w, h, 1, 600), undefined, w, h);
    },
  },
};

const _terrainCache = new Map();
function terrainURL(kind, cols, rows, seed = 1) {
  const t = TERRAINS[kind];
  if (!t) return '';
  const key = [kind, cols, rows, seed].join(':');
  if (!_terrainCache.has(key)) {
    const w = cols * 100, h = rows * 100;
    _terrainCache.set(key, svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${t.draw(seeded(seed), w, h)}</svg>`));
  }
  return _terrainCache.get(key);
}
