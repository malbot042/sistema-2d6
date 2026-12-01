/* =========================================================
   tools/screenshots.mjs — Capturas de las guías (docs/mapas.md y docs/ui.md)
   ---------------------------------------------------------
   Uso:  node tools/screenshots.mjs
         (Node 22+ y Chromium o Chrome; CHROME=/ruta si no se llama «chromium»)
   Abre la web en Chromium sin ventana, prepara una partida de
   ejemplo (una partida de fantasía con el plano de las catacumbas
   y una mazmorra generada con azar de semilla fija, así salen
   siempre igual) y guarda las capturas en docs/img/*.webp.
   Habla con el navegador por el protocolo de depuración de
   Chrome (WebSocket), sin dependencias. Cada orden tiene un
   límite de 30 s para no quedarse colgado.
   Para añadir una captura: prepara la pantalla con D.ev(...)
   y llama a D.shot('nombre', recorte); luego enlázala en el .md.
   ========================================================= */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs/img');
mkdirSync(outDir, { recursive: true });
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = process.env.CHROME || 'chromium';
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'sd2d6-shots-'));
const chrome = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const pend = {};
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description);
  };
  // Con límite de tiempo: si el navegador no responde, mejor fallar que quedarse colgado
  const send = (method, params = {}) => new Promise((r, j) => {
    const i = ++id;
    const timer = setTimeout(() => { delete pend[i]; j(new Error(`Sin respuesta: ${method}`)); }, 30000);
    pend[i] = d => { clearTimeout(timer); r(d); };
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(`${expr.slice(0, 80)}: ${r.result.exceptionDetails.exception?.description}`);
    return r.result?.result?.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  const mouse = (type, [x, y], extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
  const t = {
    ws, send, ev, mouse,
    async viewport(width, height, scale = 1, mobile = false) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
      await sleep(600);
    },
    // Rectángulo de un elemento (con margen), para recortar la captura
    rect: (sel, pad = 0) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; const r=e.getBoundingClientRect(); return {x:Math.max(0,r.x-${pad}),y:Math.max(0,r.y-${pad}),width:r.width+${pad}*2,height:r.height+${pad}*2}})()`),
    async shot(name, clip, scale = 1) {
      await ev(`document.querySelector('#toasts').innerHTML=''`);
      await sleep(250);
      const params = { format: 'webp', quality: 80 };
      if (clip) params.clip = { ...clip, scale };
      const r = await send('Page.captureScreenshot', params);
      writeFileSync(join(outDir, name + '.webp'), Buffer.from(r.result.data, 'base64'));
      console.log('✓', name);
    },
    cell: (x, y) => ev(`(()=>{const r=document.querySelector('#board').getBoundingClientRect(), c=cellSize(); return [r.left+(${x})*c, r.top+(${y})*c]})()`),
    async click(p) { await mouse('mouseMoved', p, { buttons: 0, button: 'none' }); await mouse('mousePressed', p); await mouse('mouseReleased', p); await sleep(200); },
    async right(p) {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p[0], y: p[1], button: 'right', buttons: 2, clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p[0], y: p[1], button: 'right', buttons: 0, clickCount: 1 });
      await sleep(300);
    },
    async key(k) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k }); await sleep(200); },
  };
  return t;
}

try {
  await sleep(1500);
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const D = await connect(tabs.find(x => x.type === 'page').webSocketDebuggerUrl);
  await D.viewport(1440, 900);
  await D.send('Page.navigate', { url });
  for (let i = 0; i < 50 && (await D.ev('typeof openSide').catch(() => '')) !== 'function'; i++) await sleep(200);
  await sleep(500);
  // Avisos fuera de las capturas y azar con semilla fija (mismos mapas en cada ejecución)
  await D.ev(`(()=>{const s=document.createElement('style'); s.textContent='#toasts{display:none!important}'; document.head.append(s);
    let a=20251128; Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};})()`);

  /* Partida de ejemplo: fantasía, plano de las catacumbas y cuatro personajes */
  await D.ev(`(()=>{
    state.tono='fantasia'; state.skin=TONOS.fantasia.skin;
    const b=applyLayout(newBoard('Catacumbas'),'catacumbas');
    state.boards=[b]; state.activeBoard=b.id;
    for(let i=0;i<4;i++){ const c=randomCharacter('fantasia'); addCharacter(c); addCharToBoard(c,b); }
    const cl=newClock('El ritual avanza', 6, 'amenaza', 'Al completarse, el sello se rompe.');
    state.clocks.push(cl);
    state.threats.push({ id:uid(), name:'Sacerdote de ceniza', trait:'Canta el ritual desde el altar', clockId:cl.id, coste:'', fallo:'', full:'', portrait:null, color:'#b07ad6' });
    const th=state.threats[0];
    b.tokens.push(threatToken(th,b,{x:11,y:7}));
    state.tab='mesa'; pendingFit=true; openSide('fichas'); commit();
  })()`);
  await sleep(700);
  await D.shot('ui-general');

  /* Mapa generado con el grupo en la sala de entrada */
  await D.ev(`(()=>{const b=newBoard('Cripta'); b.cols=24; b.rows=16; state.boards.push(b); state.activeBoard=b.id; GEN.mazmorra(b, genMats());
    const s=b.tokens.find(t=>t.piece==='inicio'); state.characters.forEach((c,i)=>{addCharToBoard(c,b); const t=b.tokens[b.tokens.length-1]; if(s){t.x=s.x+(i%2); t.y=s.y+Math.floor(i/2);} clampToBoard(b,t);});
    clearSel(); pendingFit=true; openSide('anadir'); commit();})()`);
  await sleep(600);
  const mesa = await D.rect('#tab-mesa', 4);
  await D.shot('mapa-pantalla');
  await D.shot('mapa-franja', await D.rect('.map-bar', 4));

  // Construir: una sala a medio arrastrar (se ve la vista previa con sus medidas)
  await D.key('b');
  // Primer hueco de 6×4 sin nada (ni suelos ni suelo pintado)
  const free = await D.ev(`(()=>{const b=activeBoard(), W=6, H=4; for(let y=0;y<=b.rows-H;y++) for(let x=0;x<=b.cols-W;x++){
    if(!b.tokens.some(t=>x<t.x+tW(t)&&t.x<x+W&&y<t.y+tH(t)&&t.y<y+H) && !Object.keys(b.paint).some(k=>{const [px,py]=k.split(',').map(Number); return px>=x&&px<x+W&&py>=y&&py<y+H})) return [x,y]; } return [0,0]})()`);
  const a = await D.cell(free[0] + 0.5, free[1] + 0.5), z = await D.cell(free[0] + 5.5, free[1] + 3.5);
  await D.mouse('mouseMoved', a, { buttons: 0, button: 'none' });
  await D.mouse('mousePressed', a);
  for (let i = 1; i <= 6; i++) await D.mouse('mouseMoved', [a[0] + (z[0] - a[0]) * i / 6, a[1] + (z[1] - a[1]) * i / 6]);
  await sleep(200);
  await D.shot('mapa-construir', mesa);
  await D.mouse('mouseReleased', z);
  await sleep(300);
  await D.click(await D.cell(free[0] + 2.5, free[1] + 0.5));   // puerta en la pared de arriba
  await D.key('Escape');

  // Biblioteca con favoritos y recientes
  await D.ev(`state.ui.favs=['antorcha','cofre','barril','set:taberna'].filter(id=>findEl(id)); state.ui.recent=['cofre','mesa','set:campamento','emoji:🐉','barril']; renderMesa()`);
  await D.shot('mapa-biblioteca', await D.rect('#side-anadir', 2));

  // Menú contextual sobre una pieza
  const prop = await D.ev(`(()=>{const t=activeBoard().tokens.find(t=>t.piece && !t.charId && !t.hidden && !['puerta','compuerta','inicio'].includes(t.piece)); return [t.x+(t.size||1)/2, t.y+(t.size||1)/2]})()`);
  await D.right(await D.cell(prop[0], prop[1]));
  await D.shot('mapa-menu', mesa);
  await D.key('Escape');

  // Varias piezas: una sala entera seleccionada
  await D.ev(`(()=>{const b=activeBoard(); const w=b.tokens.find(t=>t.grp && t.tile); selectIds(b.tokens.filter(t=>t.grp===w.grp).map(t=>t.id)); renderMesa()})()`);
  await D.shot('mapa-varias', mesa);
  await D.key('Escape'); await D.key('Escape');

  // Regla desde un personaje
  const pc = await D.ev(`(()=>{const t=activeBoard().tokens.find(t=>t.charId); return [t.x+.5,t.y+.5]})()`);
  await D.key('m');
  const p0 = await D.cell(pc[0], pc[1]), p1 = await D.cell(Math.min(pc[0] + 7, 23), Math.min(pc[1] + 4, 15));
  await D.mouse('mouseMoved', p0, { buttons: 0, button: 'none' }); await D.mouse('mousePressed', p0);
  for (let i = 1; i <= 6; i++) await D.mouse('mouseMoved', [p0[0] + (p1[0] - p0[0]) * i / 6, p0[1] + (p1[1] - p0[1]) * i / 6]);
  await D.mouse('mouseReleased', p1);
  await D.shot('mapa-regla', await D.rect('#board-wrap', 2));
  await D.key('Escape');

  // Niebla: revelada la sala de entrada y un tramo de pasillo
  await D.ev(`(()=>{const b=activeBoard(); b.fog={on:true,open:{}}; const s=b.tokens.find(t=>t.piece==='inicio');
    for(let x=s.x-4;x<=s.x+6;x++) for(let y=s.y-3;y<=s.y+3;y++) if(x>=0&&y>=0&&x<b.cols&&y<b.rows) b.fog.open[x+','+y]=1; commit();})()`);
  await D.key('n');
  await D.shot('mapa-niebla-dj', mesa);
  await D.key('Escape');

  // Vista de jugadores en otra ventana
  const tgt = await D.send('Target.createTarget', { url: url + '?vista=jugadores' });
  await sleep(2000);
  const tabs2 = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const P = await connect(tabs2.find(x => x.id === tgt.result.targetId).webSocketDebuggerUrl);
  await P.viewport(1280, 720);
  await sleep(500);
  await P.shot('mapa-vista-jugadores');
  P.ws.close();
  // La ventana de jugadores queda delante: se cierra y se vuelve a la del DJ (si no, deja de pintar)
  await D.send('Target.closeTarget', { targetId: tgt.result.targetId });
  await D.send('Page.bringToFront');
  await sleep(500);

  // Panel Mapa: generador, escala, jugadores y exportar
  await D.ev(`openSide('escenario')`);
  await D.shot('mapa-panel', await D.rect('#side-escenario', 2));

  // Mapa propio de fondo con la rejilla ajustada
  await D.ev(`(()=>{const c=document.createElement('canvas'); c.width=1280; c.height=896; const g=c.getContext('2d');
    g.fillStyle='#e9dcc0'; g.fillRect(0,0,1280,896); const m=40, n=28, s=60;
    g.fillStyle='#b9a37c'; [[2,1,6,5],[10,1,8,4],[3,8,5,5],[11,7,7,6]].forEach(([x,y,w,h])=>g.fillRect(m+x*s,n+y*s,w*s,h*s));
    g.fillStyle='#8a7350'; g.fillRect(m+8*s,n+3*s,2*s,s); g.fillRect(m+5*s,n+6*s,s,2*s); g.fillRect(m+14*s,n+5*s,s,2*s);
    g.strokeStyle='rgba(60,40,20,.45)'; g.lineWidth=2; for(let x=m;x<=1280-m;x+=s){g.beginPath();g.moveTo(x,n);g.lineTo(x,896-n);g.stroke();} for(let y=n;y<=896-n;y+=s){g.beginPath();g.moveTo(m,y);g.lineTo(1280-m,y);g.stroke();}
    g.fillStyle='#5a4128'; g.font='bold 30px serif'; g.fillText('Mapa dibujado, con su propia cuadrícula', m+15, 896-n-18);
    // 20×14 casillas de 60 px con márgenes de 40 y 28 px: la rejilla casa con escala 1280/1200 y el desplazamiento de los márgenes
    const b=newBoard('Mapa propio'); Object.assign(b,{bg:c.toDataURL('image/jpeg',.85),bgW:1280,bgH:896,cols:20,rows:14,bgS:1280/1200,bgX:-40/60,bgY:-28/60,showGrid:true});
    state.boards.push(b); state.activeBoard=b.id; pendingFit=true; openSide('escenario'); commit();})()`);
  await sleep(500);
  await D.ev(`document.querySelector('.bg-fit').scrollIntoView({block:'center'})`);
  await D.shot('mapa-fondo', mesa);

  /* Móvil */
  await D.ev(`state.activeBoard=state.boards.find(b=>b.name==='Cripta').id; activeBoard().fog.on=false; pendingFit=true; commit()`);
  await D.viewport(390, 844, 2, true);
  await D.ev(`pendingFit=true; render()`);
  await sleep(600);
  await D.shot('movil-mesa', { x: 0, y: 0, width: 390, height: 844 }, 0.75);
  await D.ev(`setSheet(true,'anadir')`);
  await sleep(500);
  await D.shot('movil-biblioteca', { x: 0, y: 0, width: 390, height: 844 }, 0.75);
  await D.ev(`setSheet(false)`);

  /* Resto de secciones (escritorio) */
  await D.viewport(1440, 900);
  await D.ev(`window.scrollTo(0,0); state.activeBoard=state.boards[0].id; pendingFit=true; state.roller={...state.roller, charId: state.characters[0].id, attr:'agi', aspect:'', estados:[]}; commit(); doRoll()`);
  await sleep(1500);
  await D.shot('ui-dados', await D.rect('#side', 0));
  await D.ev(`document.querySelector('#result').scrollIntoView({block:'start'})`);
  await D.shot('ui-resultado', await D.rect('#result', 4));
  for (const win of ['escenas']) {
    await D.ev(`openWindow('${win}'); window.scrollTo(0,0)`);
    await sleep(500);
    await D.shot('ui-' + win, { x: 0, y: 0, width: 1440, height: 900 });
  }
  await D.ev(`openWindow('mesa')`);
  for (const side of ['personajes', 'relojes', 'amenazas']) {
    await D.ev(`openSide('${side}'); window.scrollTo(0,0)`);
    await sleep(500);
    await D.shot('ui-' + side, { x: 0, y: 0, width: 1440, height: 900 });
  }

  /* Narrador IA: respuestas de la API simuladas (no se llama a Claude ni hace falta clave real) */
  await D.ev(`(()=>{
    const sse = evs => evs.map(e => 'event: ' + e.type + '\\ndata: ' + JSON.stringify(e) + '\\n\\n').join('');
    window.__queue = [];
    window.__reply = (blocks, stop) => sse([{type:'message_start', message:{id:'m', model:'claude-opus-5-5', usage:{input_tokens:120, cache_read_input_tokens:9000, output_tokens:1}}},
      ...blocks.flatMap((b, i) => b.text
        ? [{type:'content_block_start', index:i, content_block:{type:'text', text:''}}, {type:'content_block_delta', index:i, delta:{type:'text_delta', text:b.text}}, {type:'content_block_stop', index:i}]
        : [{type:'content_block_start', index:i, content_block:{type:'tool_use', id:b.id, name:b.name, input:{}}}, {type:'content_block_delta', index:i, delta:{type:'input_json_delta', partial_json:JSON.stringify(b.input)}}, {type:'content_block_stop', index:i}]),
      {type:'message_delta', delta:{stop_reason:stop}, usage:{output_tokens:80}}, {type:'message_stop'}]);
    window.fetch = async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(window.__queue.shift() || __reply([{text:'…'}], 'end_turn'))); c.close(); } }), { status: 200 });
    localStorage.setItem('sd2d6-ia-clave', 'sk-ant-ejemplo');
    state.aiCfg = { mode: 'dj', players: 'grupo' }; state.ai = null; state.tab = 'mesa'; state.ui.aiFull = false;
    // En la cripta generada, con el grupo en la entrada y una amenaza cerca
    const b = state.boards.find(x => x.name === 'Cripta'), s = b.tokens.find(t => t.charId);
    if (!b.tokens.some(t => t.label === state.threats[0].name)) b.tokens.push(threatToken(state.threats[0], b, { x: s.x + 4, y: s.y + 2 }));
    state.activeBoard = b.id; pendingFit = true; current = null; openSide('ia'); commit();
  })()`);
  const who = await D.ev(`state.characters[1].name`), npc = await D.ev(`state.threats[0].name`);
  const mesaIA = await D.rect('#tab-mesa', 4);
  await D.ev(`__queue.push(__reply([{text:'La losa de la entrada se cierra a vuestra espalda. Al fondo de la sala, **${npc}** levanta la lanza y os da el alto.'}], 'end_turn'),
    __reply([{text:'${who.split(' ')[0]} se pega a la pared y busca un hueco entre las columnas.'}, {id:'r1', name:'pedir_tirada', input:{personaje:'${who}', atributo:'agi', motivo:'colarse sin que la vean'}}], 'tool_use'),
    __reply([{text:'**${who}**, tira Agilidad: un paso en falso y el eco te delata.'}], 'end_turn'))`);
  await D.ev(`aiSend('Empieza la partida.')`);
  await D.ev(`aiSend('Intento rodearlo sin que me vea', { who: '${who}' })`);
  await sleep(400);
  await D.shot('narrador-mesa', mesaIA);
  await D.ev(`state.ui.aiFull = true; renderMesaSide()`);
  await D.shot('narrador-franja', await D.rect('#ai-dock', 2));
  // Modo asistente: propuestas en el mapa
  const sp = await D.ev(`(()=>{const t=activeBoard().tokens.find(t=>t.charId); return [t.x, t.y]})()`);
  await D.ev(`state.ui.aiFull = false; state.ai.roll = null; state.aiCfg = { ...state.aiCfg, mode: 'asistente' }; openSide('ia'); commit();
    __queue.push(__reply([{text:'Para un 7–9: el guardia da la alarma y aparece un segundo centinela.'}, {id:'p1', name:'colocar', input:{elemento:'orco', x:${sp[0] + 6}, y:${sp[1] + 3}}}, {id:'p2', name:'mover', input:{ficha:'${npc}', x:${sp[0] + 3}, y:${sp[1]}}}], 'tool_use'),
      __reply([{text:'Acéptalas en el mapa o aquí.'}], 'end_turn'))`);
  await D.ev(`aiSend('Dame una complicación para un 7–9.', { who: 'DJ' })`);
  await sleep(400);
  await D.shot('narrador-propuestas', mesaIA);
  // Móvil: plegada y desplegada
  await D.viewport(390, 844, 2, true);
  await D.ev(`pendingFit=true; render()`);
  await sleep(600);
  await D.shot('narrador-movil', { x: 0, y: 0, width: 390, height: 844 }, 0.75);
  await D.ev(`state.ui.aiFull = true; renderMesaSide()`);
  await sleep(300);
  await D.shot('narrador-movil-desplegado', { x: 0, y: 0, width: 390, height: 844 }, 0.75);

  // Reglas y manual: su propia pestaña (?solo=1), sin mesa ni barra
  await D.viewport(1440, 900);
  await D.send('Page.navigate', { url: url + '?solo=1#reglas' });
  for (let i = 0; i < 40 && !(await D.ev(`document.querySelector('#tab-reglas')?.innerHTML.length > 0`).catch(() => false)); i++) await sleep(200);
  await sleep(500);
  await D.ev('window.scrollTo(0,0)');
  await D.shot('ui-reglas', { x: 0, y: 0, width: 1440, height: 900 });
  D.ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
  if (errors.length) { console.error('Errores en la página:', errors); process.exitCode = 1; }
}
