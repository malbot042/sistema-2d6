'use strict';

/* =========================================================
   js/narrador.js — Narrador IA (Claude): asistente del DJ o DJ completo
   ---------------------------------------------------------
   Habla con la API de Claude directamente desde el navegador,
   con la clave de quien juega (⚙️ Opciones). No hay servidor:
   la clave se guarda solo en este navegador (localStorage, fuera
   de la partida, así no sale al exportar).

   Por qué fetch y no el SDK oficial: la web no tiene paso de
   compilación ni dependencias y funciona sin conexión; el SDK
   necesitaría empaquetarse o cargarse de fuera. La petición es la
   del Messages API tal cual (POST /v1/messages con streaming SSE).

   Guía del narrador: prompts/narrador.md (cómo hacer de DJ o de
   asistente), leída al empezar cada partida (aiLoadGuide; si no se
   puede, la copia de js/prompt.js). En el system van la guía, las
   reglas, la aventura y el post-prompt de quien juega (aiCfg().post).

   Cómo funciona un turno (aiSend → aiTurn):
   1. Se añade un mensaje «user» con el contexto actual de la
      partida (personajes, relojes, amenazas, mapa, últimas
      tiradas) y lo que dice el jugador o el DJ. Al enviar, el
      contexto de los mensajes anteriores se omite (aiWire).
   2. Se pide la respuesta en streaming: el texto va apareciendo
      en el chat. Las reglas (manual) van en el «system» con caché.
   3. Si Claude usa herramientas (pedir una tirada, aplicar una
      consecuencia, avanzar un Reloj, colocar fichas, niebla…):
      - en modo DJ completo se aplican al momento;
      - en modo asistente también, salvo que en Opciones se pida que sean
        propuestas que el DJ acepta (aiAuto);
      - borrar un personaje lo confirma siempre el DJ.
      Los resultados vuelven a Claude y el turno sigue (máx. 8 vueltas).
   4. Los dados los tira siempre la aplicación. Al fijar una tirada,
      en modo DJ completo el resultado se envía solo a Claude.

   En pantalla vive en la Mesa, como una franja bajo el tablero
   (aiDockHTML): el mapa y el grupo siguen a la vista. La tirada que
   pide el narrador sale como tarjeta «🎲 Tirar» junto a la ficha del
   personaje en el mapa (aiBoardHTML).
   Coste: siempre Claude Haiku 5.5 sin razonamiento (no se puede
   cambiar). El contexto de la mesa solo viaja en el mensaje actual
   (aiWire), lo fijo va en caché y, al pasar de AI_RESUMIR tokens, la
   conversación se resume sola; «🧹 Nueva» hace lo mismo a mano.
   Control del coste (solo mide y muestra; no cambia lo que se envía):
   cada petición se cuenta según llega por el stream y, al acabar, con
   su «usage» y las tarifas de AI_PRICE (aiAddUsage, una fila por
   petición en ai.costLog para el CSV). Las peticiones de un turno, con
   su bucle de herramientas, o de un resumen forman una interacción
   (aiInteractionStart/End): su coste va bajo el mensaje, en el
   registro (si está activado) y, si pasa de AI_AVISO, en un aviso con
   el motivo probable. La sesión tiene contador en la cabecera y en el
   pie de la franja, límite opcional (aviso al 80 %, confirmación desde
   el 100 %) y exportación CSV. Es una estimación en dólares sin IVA;
   la cifra oficial es la de la Console de Anthropic.

   Depende de app.js (estado y acciones de la mesa) en tiempo de
   ejecución; aquí solo se declaran funciones, así que puede cargarse
   antes que app.js.
   ========================================================= */

const AI_KEY = 'sd2d6-ia-clave';
const AI_API = 'https://api.anthropic.com/v1/messages';
const AI_VERSION = '2026-10-21';
/* Coste mínimo, fijo y sin opción de cambiarlo: el modelo más barato (Claude Haiku 5.5), sin
   razonamiento (thinking desactivado) y con esfuerzo bajo. Haiku 5.5 cobra 5 veces más si la petición
   pasa de 100.000 tokens, así que la conversación se resume sola antes (AI_RESUMIR). */
const AI_MODEL = 'claude-haiku-5-5';
const AI_EFFORT = 'low';
const AI_MAX_TOKENS = 8192;       // tope de cada respuesta (narraciones cortas y herramientas; un SVG de escena cabe)
const AI_RESUMIR = 60000;          // tokens de la petición a partir de los que se resume y empieza otra conversación
/* Tarifas de Claude Haiku 5.5 en dólares por millón de tokens, con el prompt de la petición hasta
   `tramo` tokens; si lo pasa, todas se multiplican por `recargo`. Es la única fuente de precios. */
const AI_PRICE = { input: 0.10, output: 0.50, cacheRead: 0.01, cacheWrite5m: 0.125, cacheWrite1h: 0.20, tramo: 100000, recargo: 5 };
const AI_TOKEN_KINDS = ['input', 'cacheWrite5m', 'cacheWrite1h', 'cacheRead', 'output'];
const AI_AVISO = { coste: 0.01, escrituraCache: 10000 }; // una interacción por encima de esto avisa (y dice por qué)
const AI_MAX_LOOPS = 8;
const AI_SVG_MAX = 20000;          // tamaño máximo del SVG con el que el narrador dibuja una escena (caracteres)
const AI_CACHE_TTL = 5 * 60 * 1000; // lo que dura la caché sin usarse (la de 5 minutos)
const AI_CHARS_TOKEN = 3;           // estimación de la salida mientras llega (caracteres por token)

const aiCfg = () => ({ mode: 'asistente', players: 'solo', voice: false, caption: true, limits: '', post: '', costLog: true, budget: 0, auto: true, img: 'svg', imgModel: '', ...(state.aiCfg || {}) });
/* ¿Se aplican al momento los cambios del narrador en la mesa? En DJ completo siempre; en asistente, según Opciones. */
const aiAuto = (cfg = aiCfg()) => cfg.mode === 'dj' || cfg.auto;
const aiState = () => (state.ai ||= { messages: [], chat: [], usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 } });
/* Imágenes de escena con Google (API de Gemini, modelos «Nano Banana»): opcional, con su propia clave. */
const IMG_KEY = 'sd2d6-img-clave';
const IMG_API = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const IMG_REVISION = '2026-05-20';
const IMG_MODELS = { // id → [nombre, $ por imagen de 1K, estimación]
  'gemini-nano-banana-2.1': ['Nano Banana 2.1 (recomendado)', 0.034],
  'gemini-3.1-flash-lite-image': ['Nano Banana 2 Lite (el más rápido)', 0.034],
  'gemini-3-pro-image': ['Nano Banana Pro (más calidad, más caro)', 0.134],
};
const IMG_RATIOS = ['1:1', '5:4', '4:3', '3:2', '16:9', '4:5', '3:4', '2:3', '9:16'];
function imgKey() { try { return localStorage.getItem(IMG_KEY) || ''; } catch (e) { return ''; } }
function setImgKey(v) { try { if (v) localStorage.setItem(IMG_KEY, v); else localStorage.removeItem(IMG_KEY); } catch (e) { /* sin almacenamiento */ } }
const aiImgGoogle = () => aiCfg().img === 'google' && !!imgKey();
const aiImgModel = () => (IMG_MODELS[aiCfg().imgModel] ? aiCfg().imgModel : Object.keys(IMG_MODELS)[0]);
function aiKey() { try { return localStorage.getItem(AI_KEY) || ''; } catch (e) { return ''; } }
function setAiKey(v) { try { if (v) localStorage.setItem(AI_KEY, v); else localStorage.removeItem(AI_KEY); } catch (e) { /* sin almacenamiento */ } }

let aiAbort = null;          // turno en curso (AbortController)
let aiLive = null;           // respuesta que está llegando: { text, status }
let aiDraft = '';            // lo que se está escribiendo en el chat
let aiSpeaker = '';          // quién habla: '' (DJ / mesa) o el id de un personaje
let aiTrash = new Map();     // escenarios borrados por el narrador en esta sesión: id → { board, index }
let aiTrashLast = null;      // el último que se ha borrado (para ligarlo a su acción en el chat)
let aiTurnCost = null;       // la interacción en curso: { tipo, llamadas, tokens, coste, idle, fresh, tramo }
let aiFlight = null;         // la petición que está llegando: { u (uso al empezar), out (salida estimada) }

/* ---------- Instrucciones fijas (system) ---------- */

/* La guía del narrador (cómo hacer de DJ o de asistente) vive en prompts/narrador.md: se lee al
   empezar cada partida (cada conversación nueva) y va la primera en el system. Si no se puede leer
   (web abierta desde el disco), se usa la copia generada en js/prompt.js (AI_GUIDE_FALLBACK). */
const AI_GUIDE_URL = 'prompts/narrador.md';
const AI_POST_HINT = 'Ej.: una aventura corta de intriga en una ciudad portuaria, tono pulp, con mucha persecución y poco combate; 2 o 3 escenas.';
let aiGuideText = '';        // la guía cargada (sin el comentario de cabecera)
let aiGuideFrom = '';        // de dónde salió: «prompts/narrador.md» o «copia de js/prompt.js»
async function aiLoadGuide() {
  let md = '';
  try {
    const v = new URL(document.querySelector('script[src*="narrador.js"]')?.src || location.href).searchParams.get('v');
    const res = await fetch(`${AI_GUIDE_URL}${v ? `?v=${v}` : ''}`, { cache: 'no-cache' });
    if (res.ok) md = await res.text();
  } catch (e) { /* desde el disco el navegador no deja leerlo: se usa la copia */ }
  aiGuideFrom = md ? AI_GUIDE_URL : 'copia de js/prompt.js';
  if (!md) md = typeof AI_GUIDE_FALLBACK === 'string' ? AI_GUIDE_FALLBACK : '';
  aiGuideText = md.replace(/<!--[\s\S]*?-->/g, '').trim();
  return aiGuideText;
}

/* El manual (reglas, sin las aventuras) como texto, para el system. */
let _aiRules = null;
function htmlToText(html) {
  const d = document.createElement('div');
  d.innerHTML = html.replace(/<\/(p|li|h\d|tr|div)>/g, '\n').replace(/<br\s*\/?>/g, '\n').replace(/<\/t[dh]>/g, ' | ');
  return d.textContent.replace(/\n{3,}/g, '\n\n').trim();
}
function aiSystem() {
  _aiRules ||= MANUAL.filter(m => m.group !== 'Aventuras').map(m => `## ${m.title}\n${htmlToText(m.html)}`).join('\n\n');
  const blocks = [{ type: 'text', text: aiGuideText || AI_GUIDE_FALLBACK }, { type: 'text', text: '# Reglas del Sistema Dinámico 2d6\n\n' + _aiRules }];
  const adv = ADVENTURES.find(a => a.id === state.adventure);
  const sec = adv && adv.manual && MANUAL.find(m => m.id === adv.manual);
  if (adv) blocks.push({ type: 'text', text: `# Aventura en juego: ${adv.title} (información del DJ)\n\n${adv.premise || ''}\n\n${sec ? htmlToText(sec.html) : ''}` });
  // El post-prompt de quien juega va el último: lo que quieren en esta partida
  const post = aiCfg().post.trim();
  if (post) blocks.push({ type: 'text', text: `# Partida que quiere quien juega (post-prompt)\n\n${post}` });
  // Todo lo fijo se guarda en caché: las siguientes peticiones lo leen mucho más barato
  blocks[blocks.length - 1].cache_control = { type: 'ephemeral' };
  return blocks;
}

/* ---------- Contexto de la partida (va en cada mensaje) ---------- */

function aiContext() {
  const cfg = aiCfg(), b = activeBoard(), sc = b.scale || DEFAULT_SCALE;
  const charLine = c => `- ${c.name} (${c.concept || 'sin concepto'}): ${ATTRS.map(a => `${a.name} ${sign(c.attrs[a.key])}`).join(', ')}`
    + ` · Aspectos: ${c.aspects.filter(Boolean).map(x => `«${x}»`).join(', ') || 'ninguno'}`
    + ` · Impulso ${c.impulso}/${c.impulsoMax} · Heridas ${c.heridas}/${c.heridasMax}${isDown(c) ? ' (fuera de combate)' : ''}`
    + ` · Estados: ${c.estados.map(estadoName).join(', ') || 'ninguno'}`
    + ` · Maniobras: ${c.maniobras.map(m => m.name).join(', ') || 'ninguna'}`
    + ` · ${pcWhere(c)}`;
  const pcWhere = c => {
    const ob = state.boards.find(x => x.tokens.some(t => t.charId === c.id));
    if (!ob) return 'no está en ningún mapa';
    const t = ob.tokens.find(x => x.charId === c.id);
    return ob === b ? 'en el escenario activo' : `en el escenario «${ob.name}», ${cellName(t.x, t.y)} [x=${Math.floor(t.x)}, y=${Math.floor(t.y)}]`;
  };
  const where = t => `${cellName(t.x, t.y)} [x=${Math.floor(t.x)}, y=${Math.floor(t.y)}]`;
  const pieces = stackOrder(b).filter(t => !t.tile);
  const tokLine = t => {
    const c = t.charId && charById(t.charId);
    const what = c ? 'personaje jugador' : t.kind === 'npc' ? 'enemigo / PNJ' : t.kind === 'ally' ? 'aliado' : 'objeto';
    return `- ${c ? c.name : t.label} (${what}) en ${where(t)}${(t.size || 1) > 1 ? `, ocupa ${t.size}×${t.size}` : ''}${t.hidden ? ' — OCULTO a los jugadores' : ''}`;
  };
  const fog = b.fog?.on ? `sí (${Object.keys(b.fog.open).length} de ${b.cols * b.rows} casillas reveladas)` : 'no';
  return `<contexto>
modo: ${cfg.mode === 'dj' ? 'DJ completo' : 'asistente del DJ'}${cfg.mode === 'dj' ? '' : aiAuto(cfg) ? ' (tus herramientas se aplican al momento en la mesa)' : ' (tus herramientas son propuestas que el DJ acepta)'}
jugadores: ${cfg.players === 'grupo' ? 'grupo en la mesa' : 'solitario (una persona lleva a todo el grupo)'}
ambientación: ${TONOS[state.tono].label}
imágenes de escena: ${aiImgGoogle() ? 'las genera Google a partir de «descripcion» (no hace falta svg)' : 'las dibujas tú en SVG'}${cfg.limits ? `\nlímites y tono pedidos: ${cfg.limits}` : ''}
personajes:
${state.characters.map(charLine).join('\n') || '- (ninguno todavía)'}
relojes:
${state.clocks.map(k => `- «${k.name}» ${k.filled}/${k.segments} (${(CLOCK_TYPES[k.type] || {}).label || k.type})${k.consequence ? ` → al llenarse: ${k.consequence}` : ''}`).join('\n') || '- (ninguno)'}
amenazas:
${state.threats.map(th => `- ${th.name}: ${th.trait || ''}${th.coste ? ` · en 7–9: ${th.coste}` : ''}${th.fallo ? ` · en 6−: ${th.fallo}` : ''}`).join('\n') || '- (ninguna)'}
escenario activo: «${b.name}», ${b.cols}×${b.rows} casillas (1 casilla = ${fmtM(sc)}), niebla: ${fog}${b.bg ? `, fondo: ${b.bgNote ? `imagen de la escena («${b.bgNote}»)` : 'imagen'}${b.mapPrev ? ' (su mapa está guardado: quitar_imagen)' : ''}` : ''}${b.tokens.some(t => t.tile) ? `, ${b.tokens.filter(t => t.tile).length} suelos, muros y caminos` : ''}
en el mapa:
${pieces.slice(0, 80).map(tokLine).join('\n') || '- (nada)'}${pieces.length > 80 ? `\n- … y ${pieces.length - 80} piezas más` : ''}
otros escenarios: ${state.boards.filter(x => x !== b).map(x => `«${x.name}» (${x.cols}×${x.rows}${x.bg ? ', con imagen' : ''}${x.tokens.some(t => t.charId) ? ', con ' + x.tokens.filter(t => t.charId).map(t => charById(t.charId)?.name).filter(Boolean).join(', ') : ''})`).join(', ') || 'ninguno'}
últimas anotaciones del registro (la más reciente primero):
${state.log.filter(l => l.kind !== 'gasto').slice(0, 6).map(l => `- ${l.text}`).join('\n') || '- (vacío)'}
</contexto>`;
}

/* ---------- Herramientas: lo que el narrador puede hacer en la mesa ---------- */

/* Se construyen la primera vez que hacen falta: usan constantes de app.js, que se carga después. */
let _aiTools = null;
const aiTools = () => (_aiTools ||= [
  {
    name: 'pedir_tirada',
    description: 'Pide a un personaje jugador una tirada de 2d6 + Atributo. Prepara el panel de dados; la tirada la hace el jugador en la aplicación y su resultado llegará en un mensaje posterior. Después de pedirla, espera.',
    input_schema: { type: 'object', properties: {
      personaje: { type: 'string', description: 'Nombre del personaje que tira' },
      atributo: { type: 'string', enum: ['fue', 'agi', 'int', 'pre'], description: 'fue = Fuerza, agi = Agilidad, int = Intelecto, pre = Presencia' },
      aspecto: { type: 'string', description: 'Texto del Aspecto del personaje que ayuda (+1), si alguno encaja' },
      motivo: { type: 'string', description: 'Qué intenta el personaje, en pocas palabras' },
    }, required: ['personaje', 'atributo', 'motivo'] },
  },
  {
    name: 'aplicar_consecuencia',
    description: 'Aplica a un personaje jugador una Herida, una curación, un Estado (o lo quita) o un cambio de Impulso.',
    input_schema: { type: 'object', properties: {
      personaje: { type: 'string' },
      tipo: { type: 'string', enum: ['herida', 'curar', 'estado', 'quitar_estado', 'impulso', 'gastar_impulso'] },
      estado: { type: 'string', enum: ESTADOS.map(e => e.key), description: 'Solo con tipo estado o quitar_estado' },
      cantidad: { type: 'integer', minimum: 1, maximum: 3, description: 'Heridas, curación o Impulso (por defecto 1)' },
    }, required: ['personaje', 'tipo'] },
  },
  {
    name: 'reloj',
    description: 'Crea, avanza, retrocede o borra un Reloj de la partida.',
    input_schema: { type: 'object', properties: {
      accion: { type: 'string', enum: ['crear', 'avanzar', 'retroceder', 'editar', 'vaciar', 'borrar'] },
      nuevo_nombre: { type: 'string', description: 'Al editar' },
      nombre: { type: 'string' },
      segmentos: { type: 'integer', enum: [4, 6, 8], description: 'Al crear' },
      cantidad: { type: 'integer', minimum: 1, maximum: 4, description: 'Al avanzar o retroceder (por defecto 1)' },
      tipo: { type: 'string', enum: Object.keys(CLOCK_TYPES), description: 'Al crear' },
      consecuencia: { type: 'string', description: 'Qué ocurre al llenarse (al crear o editar)' },
    }, required: ['accion', 'nombre'] },
  },
  {
    name: 'crear_amenaza',
    description: 'Crea una amenaza o PNJ importante (sin hoja: concepto y consecuencias) y, si se indica, coloca su ficha en el mapa.',
    input_schema: { type: 'object', properties: {
      nombre: { type: 'string' },
      rasgo: { type: 'string', description: 'Qué es, qué quiere, por qué es peligroso' },
      coste: { type: 'string', description: 'Qué paga el jugador en un 7–9' },
      fallo: { type: 'string', description: 'Qué hace la amenaza en un 6−' },
      x: { type: 'integer' }, y: { type: 'integer' },
      oculta: { type: 'boolean', description: 'Si su ficha queda oculta a los jugadores' },
    }, required: ['nombre', 'rasgo'] },
  },
  {
    name: 'colocar',
    description: 'Pone una ficha en el mapa del escenario activo: un elemento de la biblioteca (por nombre: «orco», «cofre», «puerta», «barril», «guardia»…), un emoji, o una ficha con nombre propio.',
    input_schema: { type: 'object', properties: {
      elemento: { type: 'string', description: 'Nombre del elemento de la biblioteca, de un conjunto («Mesa de taberna», «Campamento»…), de una amenaza existente, o un emoji' },
      nombre: { type: 'string', description: 'Nombre propio de la ficha (opcional)' },
      x: { type: 'integer' }, y: { type: 'integer' },
      bando: { type: 'string', enum: ['aliado', 'enemigo', 'neutral'] },
      oculto: { type: 'boolean', description: 'Solo lo ve el DJ' },
    }, required: ['elemento', 'x', 'y'] },
  },
  {
    name: 'mover',
    description: 'Mueve una ficha (personaje jugador, PNJ u objeto) a otra casilla, en el mismo escenario o en otro. La ficha se busca en el escenario activo y, si no está, en los demás.',
    input_schema: { type: 'object', properties: {
      ficha: { type: 'string', description: 'Nombre de la ficha' },
      x: { type: 'integer' }, y: { type: 'integer' },
      escenario: { type: 'string', description: 'Escenario de destino, si no es en el que ya está la ficha' },
    }, required: ['ficha', 'x', 'y'] },
  },
  {
    name: 'quitar',
    description: 'Quita una ficha del mapa. Si es un personaje jugador, solo sale del mapa: su hoja sigue en la partida y se puede volver a colocar.',
    input_schema: { type: 'object', properties: { ficha: { type: 'string' }, escenario: { type: 'string', description: 'Escenario donde está la ficha, si no es el activo' } }, required: ['ficha'] },
  },
  {
    name: 'visibilidad',
    description: 'Oculta una ficha a los jugadores o la muestra (por ejemplo, cuando descubren una trampa o aparece un enemigo emboscado).',
    input_schema: { type: 'object', properties: { ficha: { type: 'string' }, oculta: { type: 'boolean' } }, required: ['ficha', 'oculta'] },
  },
  {
    name: 'niebla',
    description: 'Niebla de guerra del escenario activo: revela o tapa un rectángulo de casillas, lo revela todo, o la activa o desactiva.',
    input_schema: { type: 'object', properties: {
      accion: { type: 'string', enum: ['revelar', 'tapar', 'revelar_todo', 'activar', 'desactivar'] },
      x: { type: 'integer' }, y: { type: 'integer' }, ancho: { type: 'integer', minimum: 1 }, alto: { type: 'integer', minimum: 1 },
    }, required: ['accion'] },
  },
  {
    name: 'escenario',
    description: 'Escenas y escenarios de la partida (cada escena es un escenario, una pestaña sobre el mapa): crear una escena con el creador de escenas (terreno, tamaño, unidades de cada bando, objetos y el grupo), añadir una escena preparada del catálogo (con sus escenarios y Relojes), generar un plano con el generador, crear uno vacío, ir a uno, borrar uno (el DJ puede recuperarlo), cambiar el nombre, el tamaño, el fondo o la escala del activo (o varias cosas a la vez con «actualizar»), o cambiar el mapa por una imagen que representa la escena (un SVG que dibujas tú) y volver al mapa.'
      + ` Kits del creador de escenas: ${Object.entries(KITS).map(([k, v]) => `${k} (unidades: ${v.units.map(u => u.name).join(', ')}; objetos: ${v.props.map(x => PIECE_NAMES[x.id] || x.id).join(', ')})`).join(' · ')}.`
      + ` Escenas preparadas: ${SCENES.map(x => `«${x.title}»`).join(', ')}.`,
    input_schema: { type: 'object', properties: {
      accion: { type: 'string', enum: ['crear_escena', 'anadir_escena', 'cambiar', 'generar', 'crear', 'renombrar', 'tamano', 'fondo', 'escala', 'actualizar', 'imagen', 'quitar_imagen', 'borrar'] },
      nombre: { type: 'string', description: 'Escenario o escena a la que ir o que borrar; nombre del nuevo (crear_escena, generar, crear, renombrar); título de la escena preparada (anadir_escena); en actualizar, imagen y quitar_imagen, el escenario (por defecto, el activo)' },
      nuevo_nombre: { type: 'string', description: 'actualizar: nombre nuevo del escenario' },
      rejilla: { type: 'boolean', description: 'actualizar: mostrar u ocultar la rejilla' },
      svg: { type: 'string', description: `imagen (si la dibujas tú): la imagen de la escena, un SVG completo (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ancho alto">…</svg>) de menos de ${AI_SVG_MAX} caracteres, sin scripts ni imágenes externas` },
      descripcion: { type: 'string', description: 'imagen: qué representa, en una frase; si las imágenes las genera Google, una descripción detallada del lugar (materiales, luz, elementos y dónde están) y sin svg' },
      quitar_mapa: { type: 'boolean', description: 'imagen: quitar los suelos, muros y caminos del mapa (por defecto, sí); se guardan y vuelven con quitar_imagen' },
      kit: { type: 'string', enum: Object.keys(KITS), description: 'crear_escena: kit de terreno y unidades (por defecto, el de la ambientación)' },
      unidades: { type: 'array', description: 'crear_escena: unidades del kit (si no se dan, las de serie del kit)', items: { type: 'object', properties: { nombre: { type: 'string' }, bando: { type: 'string', enum: ['aliado', 'enemigo'] }, cantidad: { type: 'integer', minimum: 1, maximum: 30 } } } },
      objetos: { type: 'array', description: 'crear_escena: objetos del kit (si no se dan, los de serie)', items: { type: 'object', properties: { nombre: { type: 'string' }, cantidad: { type: 'integer', minimum: 1, maximum: 30 } } } },
      grupo: { type: 'boolean', description: 'crear_escena: llevar a los personajes jugadores a la escena (por defecto, sí si hay personajes)' },
      tipo: { type: 'string', enum: GENERATORS.map(([k]) => k), description: 'Al generar' },
      columnas: { type: 'integer', minimum: 4, maximum: 80 }, filas: { type: 'integer', minimum: 4, maximum: 80 },
      fondo: { type: 'string', enum: Object.keys(TINTS), description: 'Color de fondo' },
      metros: { type: 'number', description: 'Metros por casilla (escala)' },
    }, required: ['accion'] },
  },
  {
    name: 'personaje',
    description: 'Crea, edita o borra un personaje jugador con su hoja. Al crear: Atributos con reparto +2,+2,+1,+1 o +3,+2,+1,+0 (máximo +3), dos Aspectos (frases de doble filo) y una Maniobra; Heridas 3 (o 4) e Impulso máximo 3 (o 4). Al editar solo se cambian los campos que se pasen. Borrar lo confirma el DJ.',
    input_schema: { type: 'object', properties: {
      accion: { type: 'string', enum: ['crear', 'editar', 'borrar', 'colocar'] },
      nombre: { type: 'string', description: 'Nombre del personaje (el nuevo, al crear)' },
      nuevo_nombre: { type: 'string', description: 'Al editar' },
      concepto: { type: 'string' },
      atributos: { type: 'object', description: 'Valores de fue, agi, int y pre (enteros de 0 a 3)', properties: { fue: { type: 'integer' }, agi: { type: 'integer' }, int: { type: 'integer' }, pre: { type: 'integer' } } },
      aspectos: { type: 'array', items: { type: 'string' }, description: 'Lista completa de Aspectos (normalmente 2)' },
      maniobras: { type: 'array', description: 'Lista completa de Maniobras', items: { type: 'object', properties: { nombre: { type: 'string' }, tipo: { type: 'string', enum: MANIOBRA_TIPOS }, descripcion: { type: 'string' } } } },
      heridas_max: { type: 'integer', minimum: 3, maximum: 4 }, impulso_max: { type: 'integer', minimum: 3, maximum: 4 },
      notas: { type: 'string', description: 'Notas y equipo' },
      color: { type: 'string', description: 'Color de la ficha, #rrggbb' },
      x: { type: 'integer' }, y: { type: 'integer' },
      escenario: { type: 'string', description: 'Al crear o colocar: escenario donde poner la ficha, si no es el activo' },
    }, required: ['accion', 'nombre'] },
  },
  {
    name: 'gestionar_amenaza',
    description: 'Edita una amenaza existente (solo los campos que se pasen), la borra de la partida o pone su ficha en el mapa.',
    input_schema: { type: 'object', properties: {
      accion: { type: 'string', enum: ['editar', 'borrar', 'colocar'] },
      nombre: { type: 'string' },
      nuevo_nombre: { type: 'string' }, rasgo: { type: 'string' }, coste: { type: 'string' }, fallo: { type: 'string' },
      al_llenarse: { type: 'string', description: 'Qué ocurre al llenarse su Reloj' },
      reloj: { type: 'string', description: 'Nombre del Reloj que la acompaña' },
      x: { type: 'integer' }, y: { type: 'integer' }, oculta: { type: 'boolean' },
    }, required: ['accion', 'nombre'] },
  },
  {
    name: 'construir',
    description: 'Construye en el escenario activo: una sala (suelo y paredes en un rectángulo de al menos 3×3), una pared recta, suelo pintado en un rectángulo, una puerta (o cerrarla) en una casilla de pared, o borrar lo de encima en un rectángulo.',
    input_schema: { type: 'object', properties: {
      tipo: { type: 'string', enum: ['sala', 'pared', 'suelo', 'puerta', 'borrar'] },
      x: { type: 'integer' }, y: { type: 'integer' },
      ancho: { type: 'integer', minimum: 1 }, alto: { type: 'integer', minimum: 1 },
      suelo: { type: 'string', enum: FLOOR_STYLES, description: 'Material de suelo (sala o suelo)' },
      pared: { type: 'string', enum: WALL_STYLES, description: 'Material de pared (sala o pared)' },
    }, required: ['tipo', 'x', 'y'] },
  },
  {
    name: 'escena',
    description: 'Momentos de la partida, sin tocar los mapas: «nueva_escena» (todos empiezan con 1 de Impulso) o «escena_segura» (se limpian los Estados de todos). Para crear, añadir o borrar escenas (escenarios), usa la herramienta escenario.',
    input_schema: { type: 'object', properties: { accion: { type: 'string', enum: ['nueva_escena', 'escena_segura'] } }, required: ['accion'] },
  },
  {
    name: 'anotar',
    description: 'Escribe una nota en el registro de la partida (pistas, acuerdos, hechos importantes).',
    input_schema: { type: 'object', properties: { texto: { type: 'string' } }, required: ['texto'] },
  },
  {
    name: 'estilo',
    description: 'Cambia el estilo visual y la ambientación de la web.',
    input_schema: { type: 'object', properties: { estilo: { type: 'string', enum: SKINS.map(k => k.id), description: SKINS.map(k => `${k.id} = ${k.name}`).join(', ') } }, required: ['estilo'] },
  },
].map(t => ({ ...t, eager_input_streaming: true })));

/* Con eager_input_streaming la API no valida la entrada: se comprueba aquí antes de usarla. */
function aiValidate(tool, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'la entrada no es un objeto JSON';
  const s = tool.input_schema;
  for (const k of s.required) if (input[k] === undefined || input[k] === '') return `falta «${k}»`;
  for (const [k, v] of Object.entries(input)) {
    const p = s.properties[k];
    if (!p) return `campo desconocido «${k}»`;
    if (p.type === 'string' && typeof v !== 'string') return `«${k}» debe ser texto`;
    if (p.type === 'integer' && !Number.isInteger(v)) return `«${k}» debe ser un número entero`;
    if (p.type === 'boolean' && typeof v !== 'boolean') return `«${k}» debe ser verdadero o falso`;
    if (p.type === 'number' && typeof v !== 'number') return `«${k}» debe ser un número`;
    if (p.type === 'object' && (typeof v !== 'object' || v === null || Array.isArray(v))) return `«${k}» debe ser un objeto`;
    if (p.type === 'array' && !Array.isArray(v)) return `«${k}» debe ser una lista`;
    if (p.enum && !p.enum.includes(v)) return `«${k}» debe ser uno de: ${p.enum.join(', ')}`;
  }
  return '';
}

const aiNorm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
/* Busca por nombre: exacto, luego el que empieza igual, luego el que lo contiene. */
function aiFind(list, name, nameOf) {
  const n = aiNorm(name);
  if (!n) return null;
  return list.find(x => aiNorm(nameOf(x)) === n) || list.find(x => aiNorm(nameOf(x)).startsWith(n) || aiNorm(nameOf(x)).split(' ')[0] === n.split(' ')[0])
    || list.find(x => aiNorm(nameOf(x)).includes(n));
}
const aiChar = name => aiFind(state.characters, name, c => c.name);
const aiToken = (b, name) => aiFind(b.tokens.filter(t => !t.tile), name, t => (t.charId ? charById(t.charId)?.name : t.label) || '');
/* La ficha en el escenario dado o, si no se da, en el activo y luego en los demás. */
function aiTokenAnywhere(name, board) {
  for (const b of board ? [board] : [activeBoard(), ...state.boards.filter(x => x !== activeBoard())]) {
    const t = aiToken(b, name);
    if (t) return { t, b };
  }
  return null;
}
const aiBoard = name => {
  if (!name) return null;
  const b = aiFind(state.boards, name, x => x.name);
  if (!b) throw new Error(`no encuentro el escenario «${name}» (hay: ${state.boards.map(x => `«${x.name}»`).join(', ')})`);
  return b;
};
const aiCell = (b, x, y, s = 1) => ({ x: clamp(x, 0, Math.max(0, b.cols - s)), y: clamp(y, 0, Math.max(0, b.rows - s)) });
/* Tras cambiar el tamaño de un escenario, las fichas que quedan fuera vuelven al borde (los suelos y muros no). */
const aiKeepInside = b => b.tokens.filter(t => !t.tile).forEach(t => { t.x = clamp(t.x, 0, Math.max(0, b.cols - tW(t))); t.y = clamp(t.y, 0, Math.max(0, b.rows - tH(t))); });

/* Pone una imagen de escena de fondo. El mapa de antes se guarda una vez (el original) para volver
   a él con quitar_imagen. Sin el mapa, la rejilla toma la proporción de la imagen; sobre el mapa,
   el tablero no cambia. */
function aiSetSceneImage(tb, im, note, clear) {
  tb.mapPrev ??= { bg: tb.bg, bgW: tb.bgW, bgH: tb.bgH, bgS: tb.bgS, bgX: tb.bgX, bgY: tb.bgY, rows: tb.rows, paint: tb.paint || {}, tiles: tb.tokens.filter(t => t.tile) };
  Object.assign(tb, { bg: im.url, bgW: im.w, bgH: im.h, bgS: 1, bgX: 0, bgY: 0, bgNote: note || '' });
  if (clear) { tb.rows = clamp(Math.round(tb.cols * im.h / im.w), 4, 80); tb.paint = {}; tb.tokens = tb.tokens.filter(t => !t.tile); }
  aiKeepInside(tb);
  if (tb === activeBoard()) pendingFit = true;
}

/* Genera la imagen de una escena con Google y la pone de fondo cuando llega. */
async function aiImgGenerate(boardId, desc, clear, svg) {
  const model = aiImgModel(), b0 = boardById(boardId);
  const ratio = IMG_RATIOS.reduce((a, r) => { const [w, h] = r.split(':'), [aw, ah] = a.split(':'); return Math.abs(Math.log(w / h * b0.rows / b0.cols)) < Math.abs(Math.log(aw / ah * b0.rows / b0.cols)) ? r : a; });
  const prompt = `Top-down battle map for a tabletop role-playing game, seen from directly above (orthographic, no perspective), realistic textures and natural lighting. Setting: ${TONOS[state.tono].label}. Scene: ${desc}. No text or labels, no grid lines, no people or creatures (game tokens go on top), no frame or border.`;
  toast('🖼 Generando la imagen de la escena con Google…');
  try {
    let res;
    try {
      res = await fetch(IMG_API, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': imgKey(), 'Api-Revision': IMG_REVISION },
        body: JSON.stringify({ model, input: [{ type: 'text', text: prompt }], response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: ratio, image_size: '1K' } }),
      });
    } catch (e) { throw new Error('no se pudo conectar con Google (¿sin conexión?)'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `error ${res.status}`);
    const img = aiFindImage(data);
    if (!img) throw new Error('la respuesta no trae imagen (puede que la haya rechazado por su contenido)');
    const bytes = Uint8Array.from(atob(img.data), c => c.charCodeAt(0));
    // Se reduce y se guarda en WebP para no llenar el almacenamiento del navegador
    const im = await readImage(new Blob([bytes], { type: img.mime }), 1600, false, 'image/webp');
    const tb = boardById(boardId);
    if (!tb) return;
    aiSetSceneImage(tb, im, desc, clear);
    addLog(`🎭 Imagen de la escena en «${tb.name}» (Google)`, 'clock');
    if (aiCfg().costLog) addLog(`💰 Imagen de Google (${IMG_MODELS[model][0].replace(/ \(.*/, '')}): ≈${aiUsd(IMG_MODELS[model][1])}, estimación, se paga en Google`, 'gasto');
    commit();
  } catch (e) {
    const tb = boardById(boardId);
    let back = '';
    if (svg && tb) { try { aiSetSceneImage(tb, aiSvgImage(svg, !clear), desc, clear); back = ' Se ha puesto el dibujo del narrador.'; } catch (e2) { /* sin reserva */ } }
    addLog(`⚠️ No se pudo generar la imagen con Google: ${e.message}`, 'clock');
    toast(`No se pudo generar la imagen con Google: ${e.message}.${back}`, true);
    commit();
  }
}
/* Busca en la respuesta el primer bloque de imagen ({ type: 'image', data, mime_type }). */
function aiFindImage(o) {
  if (!o || typeof o !== 'object') return null;
  const mime = o.mime_type || o.mimeType || '';
  if (typeof o.data === 'string' && o.data.length > 100 && (o.type === 'image' || mime.startsWith('image/'))) return { data: o.data, mime: mime || 'image/jpeg' };
  for (const v of Object.values(o)) { const f = aiFindImage(v); if (f) return f; }
  return null;
}

/* El SVG con el que el narrador dibuja una escena: se limpia (sin scripts, eventos ni enlaces
   externos) y se convierte en una imagen de fondo con su proporción. Con «fill» se recorta para
   cubrir el tablero sin deformarse (cuando el tablero conserva su tamaño). */
function aiSvgImage(src, fill = false) {
  src = String(src).trim().replace(/^```\w*\s*|\s*```$/g, '');
  if (src.length > AI_SVG_MAX) throw new Error(`el SVG tiene ${src.length} caracteres y el máximo es ${AI_SVG_MAX}: simplifícalo`);
  if (!/<svg[^>]*\sxmlns=/.test(src)) src = src.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml'), svg = doc.documentElement;
  if (svg.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('el SVG no es válido: debe ser un único <svg viewBox="0 0 ancho alto">…</svg> bien cerrado');
  [...svg.querySelectorAll('script, foreignObject')].forEach(n => n.remove());
  for (const el of [svg, ...svg.querySelectorAll('*')]) for (const a of [...el.attributes]) {
    if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !/^(#|data:image\/)/.test(a.value.trim()))) el.removeAttribute(a.name);
  }
  let [, , w, h] = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  if (!(w > 0 && h > 0)) {
    w = parseFloat(svg.getAttribute('width')); h = parseFloat(svg.getAttribute('height'));
    if (!(w > 0 && h > 0)) throw new Error('el SVG necesita viewBox="0 0 ancho alto"');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  // Con tamaño propio se dibuja igual en el mapa, en la miniatura y al exportar la imagen
  svg.setAttribute('width', w); svg.setAttribute('height', h);
  svg.setAttribute('preserveAspectRatio', fill ? 'xMidYMid slice' : 'none');
  let bin = '';
  for (const c of new TextEncoder().encode(new XMLSerializer().serializeToString(svg))) bin += String.fromCharCode(c);
  return { url: 'data:image/svg+xml;base64,' + btoa(bin), w, h };
}

/* Ejecuta una herramienta sobre la partida. Devuelve el texto que se le devuelve a Claude (o lanza un error). */
function aiApply(name, inp) {
  const b = activeBoard();
  const need = (v, what) => { if (!v) throw new Error(`no encuentro ${what}`); return v; };
  if (name === 'pedir_tirada') {
    const c = need(aiChar(inp.personaje), `al personaje «${inp.personaje}»`);
    const asp = inp.aspecto ? c.aspects.findIndex(a => a && aiNorm(a).includes(aiNorm(inp.aspecto).slice(0, 12))) : -1;
    state.roller = { ...state.roller, charId: c.id, attr: inp.atributo, aspect: asp >= 0 ? String(asp) : '', estados: [], mod: 0 };
    aiState().roll = { charId: c.id, attr: inp.atributo, aspect: asp >= 0 ? c.aspects[asp] : '', motivo: inp.motivo };
    return `Panel de dados preparado: ${c.name} tira ${ATTR[inp.atributo].name}${asp >= 0 ? ` con el Aspecto «${c.aspects[asp]}»` : ''} (${inp.motivo}). Espera al resultado.`;
  }
  if (name === 'aplicar_consecuencia') {
    const c = need(aiChar(inp.personaje), `al personaje «${inp.personaje}»`), n = inp.cantidad || 1;
    if (inp.tipo === 'herida') addWound(c, n);
    else if (inp.tipo === 'curar') addWound(c, -n);
    else if (inp.tipo === 'impulso') gainImpulso(c, n);
    else if (inp.tipo === 'gastar_impulso') c.impulso = Math.max(0, c.impulso - n);
    else {
      const key = need(inp.estado, 'el Estado (falta «estado»)');
      if ((inp.tipo === 'estado') !== c.estados.includes(key)) toggleEstado(c, key);
    }
    const what = { herida: `+${n} Herida`, curar: `−${n} Herida`, impulso: `+${n} Impulso`, gastar_impulso: `−${n} Impulso`, estado: `Estado ${estadoName(inp.estado)}`, quitar_estado: `sin ${estadoName(inp.estado)}` }[inp.tipo];
    return aiLog(`${c.name}: ${what} (Heridas ${c.heridas}/${c.heridasMax}, Impulso ${c.impulso}/${c.impulsoMax})`);
  }
  if (name === 'reloj') {
    let k = aiFind(state.clocks, inp.nombre, x => x.name);
    if (inp.accion === 'crear') {
      k = state.clocks.find(x => aiNorm(x.name) === aiNorm(inp.nombre));
      if (k) return `Ya existe el Reloj «${k.name}» (${k.filled}/${k.segments}).`;
      state.clocks.push(k = newClock(inp.nombre, inp.segmentos || 4, inp.tipo || 'amenaza', inp.consecuencia || ''));
      return aiLog(`Nuevo Reloj «${k.name}» de ${k.segments} segmentos`);
    }
    need(k, `el Reloj «${inp.nombre}»`);
    if (inp.accion === 'borrar') {
      state.clocks = state.clocks.filter(x => x !== k);
      state.threats.forEach(th => { if (th.clockId === k.id) th.clockId = ''; });
      return aiLog(`Reloj «${k.name}» retirado`);
    }
    if (inp.accion === 'vaciar') { k.filled = 0; return aiLog(`Reloj «${k.name}» vaciado`); }
    if (inp.accion === 'editar') {
      if (inp.nuevo_nombre) k.name = inp.nuevo_nombre;
      if (inp.consecuencia !== undefined) k.consequence = inp.consecuencia;
      if (inp.tipo) k.type = inp.tipo;
      if (inp.segmentos) { k.segments = inp.segmentos; k.filled = Math.min(k.filled, k.segments); }
      return aiLog(`Reloj «${k.name}» actualizado`);
    }
    advanceClock(k.id, (inp.cantidad || 1) * (inp.accion === 'retroceder' ? -1 : 1));
    return aiLog(`Reloj «${k.name}»: ${k.filled}/${k.segments}${k.filled >= k.segments ? ` — ¡completado!${k.consequence ? ' ' + k.consequence : ''}` : ''}`);
  }
  if (name === 'crear_amenaza') {
    const th = { id: uid(), name: inp.nombre, trait: inp.rasgo, clockId: '', coste: inp.coste || '', fallo: inp.fallo || '', full: '', portrait: randomPortrait(state.tono), color: '#e57373' };
    state.threats.push(th);
    if (Number.isInteger(inp.x) && Number.isInteger(inp.y)) {
      const tok = { ...threatToken(th, b), ...aiCell(b, inp.x, inp.y) };
      if (inp.oculta) tok.hidden = true;
      b.tokens.push(tok);
    }
    return aiLog(`Nueva amenaza: ${th.name}${Number.isInteger(inp.x) ? ` en ${cellName(inp.x, inp.y)}${inp.oculta ? ' (oculta)' : ''}` : ''}`);
  }
  if (name === 'colocar') {
    const side = { aliado: 'a', enemigo: 'b', neutral: 'n' }[inp.bando] || (/orco|guardia|enemig|monstr|bandid|soldad/.test(aiNorm(inp.elemento)) ? 'b' : 'n');
    const q = aiNorm(inp.elemento);
    let el = /[a-z0-9]/.test(q) ? (ELEMENTS.find(e => e.id === q || aiNorm(e.name) === q) || ELEMENTS.find(e => aiNorm(e.name).startsWith(q)) || ELEMENTS.find(e => aiNorm(e.name).includes(q) || e.id.includes(q.replace(/\s+/g, '-'))))
      : findEl('emoji:' + inp.elemento.trim());
    const set = !el && /[a-z0-9]/.test(q) && (allSets().find(x => aiNorm(x.name) === q) || allSets().find(x => aiNorm(x.name).includes(q)));
    if (set) {
      placeSet(b, set, ...Object.values(aiCell(b, inp.x, inp.y, Math.max(set.w, set.h))));
      if (inp.oculto) selTokens(b).forEach(t => (t.hidden = true));
      clearSel();
      return aiLog(`Conjunto «${set.name}» colocado en ${cellName(inp.x, inp.y)}${inp.oculto ? ' (oculto)' : ''}`);
    }
    const th = !el && aiFind(state.threats, inp.elemento, x => x.name);
    if (th) return aiApply('gestionar_amenaza', { accion: 'colocar', nombre: th.name, x: inp.x, y: inp.y, oculta: inp.oculto });
    let tok;
    if (el) {
      const prev = state.ui.side;
      state.ui.side = side;
      const pos = aiCell(b, inp.x, inp.y, el.size || 1);
      tok = addElement(b, el, pos.x, pos.y);
      state.ui.side = prev;
    } else {
      // Sin elemento que encaje: una ficha con rostro y su nombre
      tok = { id: uid(), label: inp.nombre || inp.elemento, kind: side === 'a' ? 'ally' : side === 'b' ? 'npc' : 'marker', color: SIDES[side][1], portrait: side === 'n' ? null : randomPortrait(state.tono), size: 1, ...aiCell(b, inp.x, inp.y) };
      b.tokens.push(tok);
    }
    if (inp.nombre) tok.label = inp.nombre;
    if (inp.oculto) tok.hidden = true;
    return aiLog(`${tok.label} colocado en ${cellName(tok.x, tok.y)}${tok.hidden ? ' (oculto)' : ''}${el ? '' : ' (ficha propia: no había un elemento con ese nombre)'}`);
  }
  if (name === 'mover') {
    const to = aiBoard(inp.escenario);
    let found = aiTokenAnywhere(inp.ficha);
    // Un personaje jugador que aún no está en ningún mapa se coloca
    if (!found && aiChar(inp.ficha)) return aiPersonaje({ accion: 'colocar', nombre: inp.ficha, x: inp.x, y: inp.y, escenario: inp.escenario }, b);
    const { t, b: from } = need(found, `la ficha «${inp.ficha}» en ningún escenario`);
    const dest = to || from;
    if (dest !== from) { from.tokens = from.tokens.filter(x => x !== t); dest.tokens.push(t); }
    Object.assign(t, aiCell(dest, inp.x, inp.y, tW(t)));
    return aiLog(`${t.charId ? charById(t.charId).name : t.label} se mueve a ${cellName(t.x, t.y)}${dest !== from ? ` de «${dest.name}» (desde «${from.name}»)` : dest !== b ? ` de «${dest.name}»` : ''}`);
  }
  if (name === 'quitar') {
    const { t, b: from } = need(aiTokenAnywhere(inp.ficha, aiBoard(inp.escenario)), `la ficha «${inp.ficha}»${inp.escenario ? ` en «${inp.escenario}»` : ''}`);
    from.tokens = from.tokens.filter(x => x !== t);
    return aiLog(t.charId ? `${charById(t.charId).name} sale del mapa «${from.name}» (su hoja sigue en la partida)` : `${t.label} retirado del mapa${from !== b ? ` «${from.name}»` : ''}`);
  }
  if (name === 'visibilidad') {
    const t = need(aiToken(b, inp.ficha), `la ficha «${inp.ficha}» en «${b.name}»`);
    t.hidden = inp.oculta || undefined;
    return aiLog(`${t.charId ? charById(t.charId).name : t.label}: ${inp.oculta ? 'oculto a los jugadores' : 'visible para los jugadores'}`);
  }
  if (name === 'niebla') {
    if (inp.accion === 'desactivar') { b.fog = { on: false, open: {} }; return aiLog('Niebla quitada'); }
    if (!b.fog?.on) b.fog = { on: true, open: b.fog?.open || {} };
    if (inp.accion === 'activar') return aiLog('Niebla activada');
    const cells = [];
    const all = inp.accion === 'revelar_todo';
    const x0 = all ? 0 : clamp(inp.x ?? 0, 0, b.cols - 1), y0 = all ? 0 : clamp(inp.y ?? 0, 0, b.rows - 1);
    const w = all ? b.cols : inp.ancho || 1, h = all ? b.rows : inp.alto || 1;
    for (let x = x0; x < Math.min(b.cols, x0 + w); x++) for (let y = y0; y < Math.min(b.rows, y0 + h); y++) cells.push(x + ',' + y);
    fogCells(b, cells, inp.accion !== 'tapar');
    return aiLog(all ? 'Niebla: todo visible' : `Niebla: ${inp.accion === 'tapar' ? 'tapado' : 'revelado'} ${cellName(x0, y0)}–${cellName(x0 + w - 1, y0 + h - 1)}`);
  }
  if (name === 'personaje') return aiPersonaje(inp, aiBoard(inp.escenario) || b);
  if (name === 'gestionar_amenaza') {
    const th = need(aiFind(state.threats, inp.nombre, x => x.name), `la amenaza «${inp.nombre}»`);
    if (inp.accion === 'borrar') {
      state.threats = state.threats.filter(x => x !== th);
      const face = JSON.stringify(th.portrait);
      state.boards.forEach(x => (x.tokens = x.tokens.filter(t => !(t.label === th.name && t.kind === 'npc' && JSON.stringify(t.portrait) === face))));
      return aiLog(`Amenaza «${th.name}» borrada`);
    }
    if (inp.accion === 'colocar') {
      if (!Number.isInteger(inp.x) || !Number.isInteger(inp.y)) throw new Error('falta la casilla (x, y) donde colocarla');
      const tok = { ...threatToken(th, b), ...aiCell(b, inp.x, inp.y) };
      if (inp.oculta) tok.hidden = true;
      b.tokens.push(tok);
      return aiLog(`${th.name} en ${cellName(tok.x, tok.y)}${tok.hidden ? ' (oculta)' : ''}`);
    }
    const old = th.name;
    if (inp.nuevo_nombre) {
      th.name = inp.nuevo_nombre;
      state.boards.forEach(x => x.tokens.forEach(t => { if (t.label === old && t.kind === 'npc') t.label = th.name; }));
    }
    if (inp.rasgo !== undefined) th.trait = inp.rasgo;
    if (inp.coste !== undefined) th.coste = inp.coste;
    if (inp.fallo !== undefined) th.fallo = inp.fallo;
    if (inp.al_llenarse !== undefined) th.full = inp.al_llenarse;
    if (inp.reloj) th.clockId = need(aiFind(state.clocks, inp.reloj, x => x.name), `el Reloj «${inp.reloj}»`).id;
    return aiLog(`Amenaza «${th.name}» actualizada`);
  }
  if (name === 'construir') {
    const x = clamp(inp.x, 0, b.cols - 1), y = clamp(inp.y, 0, b.rows - 1);
    const w = clamp(inp.ancho || 1, 1, b.cols - x), h = clamp(inp.alto || 1, 1, b.rows - y);
    const mats = { floor: inp.suelo || buildMats().floor, wall: inp.pared || buildMats().wall };
    if (inp.tipo === 'sala') {
      if (w < 3 || h < 3) throw new Error('una sala necesita al menos 3×3 casillas');
      buildRoom(b, x, y, w, h, mats, true);
      return aiLog(`Sala de ${w}×${h} en ${cellName(x, y)}`);
    }
    if (inp.tipo === 'pared') {
      addTile(b, mats.wall, x, y, w >= h ? w : 1, w >= h ? 1 : h);
      return aiLog(`Pared en ${cellName(x, y)} (${Math.max(w, h)} casillas)`);
    }
    if (inp.tipo === 'suelo') {
      b.paint ||= {};
      for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) b.paint[i + ',' + j] = mats.floor;
      return aiLog(`Suelo de ${TILE_STYLES[mats.floor].name.toLowerCase()} en ${cellName(x, y)} (${w}×${h})`);
    }
    if (inp.tipo === 'puerta') {
      if (!toggleDoor(b, x, y)) throw new Error(`en ${cellName(x, y)} no hay una pared ni una puerta`);
      return aiLog(`Puerta abierta o cerrada en ${cellName(x, y)}`);
    }
    let n = 0;
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) n += eraseCell(b, i, j) ? 1 : 0;
    return aiLog(`Borrado en ${cellName(x, y)} (${w}×${h}): ${n} casillas`);
  }
  if (name === 'escena') {
    if (inp.accion === 'nueva_escena') { state.characters.forEach(c => (c.impulso = Math.min(1, c.impulsoMax))); return aiLog('Nueva escena: todos empiezan con 1 de Impulso'); }
    state.characters.forEach(c => (c.estados = []));
    return aiLog('Escena segura: se limpian todos los Estados');
  }
  if (name === 'anotar') return aiLog(inp.texto);
  if (name === 'estilo') {
    state.skin = inp.estilo;
    state.tono = skinById(inp.estilo).tono;
    return aiLog(`Estilo: ${skinById(inp.estilo).name}`);
  }
  if (name === 'escenario') {
    if (inp.accion === 'crear') {
      const nb = newBoard(inp.nombre || `Escenario ${state.boards.length + 1}`);
      if (inp.columnas) nb.cols = inp.columnas;
      if (inp.filas) nb.rows = inp.filas;
      if (inp.fondo) nb.tint = inp.fondo;
      state.boards.push(nb);
      state.activeBoard = nb.id;
      clearSel();
      pendingFit = true;
      return aiLog(`Nuevo escenario vacío: «${nb.name}» (${nb.cols}×${nb.rows})`);
    }
    if (inp.accion === 'borrar') {
      const nb = need(aiFind(state.boards, inp.nombre || '', x => x.name), `el escenario «${inp.nombre}»`);
      if (state.boards.length < 2) throw new Error('es el único escenario: crea otro antes de borrarlo');
      // Se guarda en la papelera de la sesión para que el DJ pueda recuperarlo
      aiTrash.set(nb.id, { board: nb, index: state.boards.indexOf(nb) });
      aiTrashLast = nb.id;
      state.boards = state.boards.filter(x => x !== nb);
      if (state.activeBoard === nb.id) { state.activeBoard = state.boards[0].id; pendingFit = true; }
      return aiLog(`Escenario «${nb.name}» borrado${nb.tokens.some(t => t.charId) ? ' (los personajes que había quedan fuera del mapa)' : ''}`);
    }
    if (inp.accion === 'crear_escena') {
      const kitId = KITS[inp.kit] ? inp.kit : kitForTono(state.tono), kit = KITS[kitId], d = newSceneDraft(kitId);
      if (inp.nombre) d.name = inp.nombre;
      if (inp.columnas) d.cols = inp.columnas;
      if (inp.filas) d.rows = inp.filas;
      if (inp.fondo) d.tint = inp.fondo;
      if (inp.grupo !== undefined) d.party = inp.grupo && state.characters.length > 0;
      if (inp.unidades) {
        Object.values(d.units).forEach(u => (u.a = u.b = 0));
        for (const x of inp.unidades) {
          const u = need(aiFind(kit.units, x.nombre, v => v.name) || kit.units.find(v => v.id === aiNorm(x.nombre)), `la unidad «${x.nombre}» en el kit ${kit.name} (hay: ${kit.units.map(v => v.name).join(', ')})`);
          d.units[u.id][x.bando === 'aliado' ? 'a' : 'b'] += Number.isInteger(x.cantidad) && x.cantidad > 0 ? Math.min(x.cantidad, 30) : 1;
        }
      }
      if (inp.objetos) {
        Object.keys(d.props).forEach(k => (d.props[k] = 0));
        for (const x of inp.objetos) {
          const pr = need(aiFind(kit.props, x.nombre, v => PIECE_NAMES[v.id] || v.id), `el objeto «${x.nombre}» en el kit ${kit.name} (hay: ${kit.props.map(v => PIECE_NAMES[v.id] || v.id).join(', ')})`);
          d.props[pr.id] += Number.isInteger(x.cantidad) && x.cantidad > 0 ? Math.min(x.cantidad, 30) : 1;
        }
      }
      const nb = buildScene(d);
      state.boards = state.boards.filter(x => !isBlankBoard(x)).concat(nb);
      state.activeBoard = nb.id;
      clearSel();
      pendingFit = true;
      return aiLog(`Escena creada: «${nb.name}» (${kit.name}, ${nb.cols}×${nb.rows}, ${nb.tokens.length} fichas${d.party ? ', con el grupo' : ''})`);
    }
    if (inp.accion === 'anadir_escena') {
      const sc = need(aiFind(SCENES, inp.nombre || '', x => x.title) || SCENES.find(x => x.id === inp.nombre), `la escena preparada «${inp.nombre}» (hay: ${SCENES.map(x => `«${x.title}»`).join(', ')})`);
      const { boards, clocks } = addSceneData(sc);
      clearSel();
      return aiLog(`Escena añadida: ${sc.title} (${boards.map(x => `«${x.name}»`).join(', ')}${clocks.length ? `; Relojes: ${clocks.map(k => `«${k.name}»`).join(', ')}` : ''})`);
    }
    if (inp.accion === 'renombrar') { const old = b.name; b.name = need(inp.nombre, 'el nombre nuevo'); return aiLog(`Escenario «${old}» ahora se llama «${b.name}»`); }
    if (inp.accion === 'tamano') {
      if (inp.columnas) b.cols = inp.columnas;
      if (inp.filas) b.rows = inp.filas;
      pendingFit = true;
      return aiLog(`«${b.name}» mide ${b.cols}×${b.rows} casillas`);
    }
    if (inp.accion === 'actualizar') {
      const tb = inp.nombre ? aiBoard(inp.nombre) : b, done = [];
      if (inp.nuevo_nombre) { tb.name = inp.nuevo_nombre; done.push(`nombre «${tb.name}»`); }
      if (inp.columnas || inp.filas) { tb.cols = inp.columnas || tb.cols; tb.rows = inp.filas || tb.rows; aiKeepInside(tb); pendingFit = true; done.push(`${tb.cols}×${tb.rows} casillas`); }
      if (inp.fondo) { tb.tint = inp.fondo; done.push(`fondo ${TINTS[tb.tint][0]}${tb.bg ? ' (bajo la imagen)' : ''}`); }
      if (inp.metros) { tb.scale = clamp(inp.metros, 0.1, 1000); done.push(`1 casilla = ${fmtM(tb.scale)}`); }
      if (inp.rejilla !== undefined) { tb.showGrid = inp.rejilla; done.push(inp.rejilla ? 'con rejilla' : 'sin rejilla'); }
      if (!done.length) throw new Error('no hay nada que cambiar: da nuevo_nombre, columnas, filas, fondo, metros o rejilla');
      return aiLog(`Escenario «${tb.name}»: ${done.join(', ')}`);
    }
    if (inp.accion === 'imagen') {
      const tb = inp.nombre ? aiBoard(inp.nombre) : b, clear = inp.quitar_mapa !== false;
      if (aiImgGoogle()) {
        // La genera Google en segundo plano; el SVG, si lo hay, queda de reserva por si falla
        aiImgGenerate(tb.id, need(inp.descripcion, 'la descripción de la imagen (con Google basta «descripcion», sin SVG)'), clear, inp.svg);
        return aiLog(`Imagen de la escena encargada a Google para «${tb.name}»: ${inp.descripcion} (llega en unos segundos)`);
      }
      aiSetSceneImage(tb, aiSvgImage(need(inp.svg, 'el SVG de la imagen'), !clear), inp.descripcion, clear);
      return aiLog(`Imagen de la escena en «${tb.name}»${inp.descripcion ? `: ${inp.descripcion}` : ''} (${tb.cols}×${tb.rows} casillas${clear ? ', sin el mapa' : ', sobre el mapa'})`);
    }
    if (inp.accion === 'quitar_imagen') {
      const tb = inp.nombre ? aiBoard(inp.nombre) : b, p = tb.mapPrev;
      if (!tb.bg && !p) throw new Error(`«${tb.name}» no tiene imagen`);
      if (p) {
        Object.assign(tb, { bg: p.bg || '', bgW: p.bgW, bgH: p.bgH, bgS: p.bgS, bgX: p.bgX, bgY: p.bgY, rows: p.rows, paint: p.paint });
        tb.tokens = tb.tokens.filter(t => !t.tile).concat(p.tiles);
      } else tb.bg = '';
      delete tb.mapPrev; delete tb.bgNote;
      aiKeepInside(tb);
      if (tb === b) pendingFit = true;
      return aiLog(`«${tb.name}» vuelve a su mapa`);
    }
    if (inp.accion === 'fondo') { b.tint = need(inp.fondo, 'el fondo'); b.bg = ''; return aiLog(`Fondo de «${b.name}»: ${TINTS[b.tint][0]}`); }
    if (inp.accion === 'escala') { b.scale = clamp(need(inp.metros, 'los metros'), 0.1, 1000); return aiLog(`Escala de «${b.name}»: 1 casilla = ${fmtM(b.scale)}`); }
    if (inp.accion === 'cambiar') {
      const nb = need(aiFind(state.boards, inp.nombre || '', x => x.name), `el escenario «${inp.nombre}»`);
      state.activeBoard = nb.id;
      clearSel();
      pendingFit = true;
      return aiLog(`Escena: «${nb.name}»`);
    }
    const kind = GENERATORS.some(([k]) => k === inp.tipo) ? inp.tipo : 'mazmorra';
    const nb = newBoard(inp.nombre || GENERATORS.find(([k]) => k === kind)[2]);
    nb.cols = 24; nb.rows = 16;
    state.boards.push(nb);
    state.activeBoard = nb.id;
    GEN[kind](nb, genMats());
    clearSel();
    pendingFit = true;
    return aiLog(`Nuevo escenario generado: «${nb.name}» (${kind}, ${nb.cols}×${nb.rows})`);
  }
  throw new Error(`herramienta desconocida «${name}»`);
}
function aiLog(text) { addLog('🎭 ' + text, 'clock'); return text; }

/* Personajes jugadores: hoja completa al crear; al editar, solo lo que llegue. */
function aiPersonaje(inp, b) {
  const sheet = (c, i) => {
    if (i.concepto !== undefined) c.concept = i.concepto;
    if (i.atributos) {
      ATTRS.forEach(a => { if (Number.isInteger(i.atributos[a.key])) c.attrs[a.key] = clamp(i.atributos[a.key], 0, ATTR_MAX); });
      const vals = ATTRS.map(a => c.attrs[a.key]).sort().join(',');
      c.reparto = Object.keys(REPARTOS).find(k => REPARTOS[k].values && [...REPARTOS[k].values].sort().join(',') === vals) || 'libre';
    }
    if (i.aspectos) c.aspects = i.aspectos.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim());
    if (i.maniobras) c.maniobras = i.maniobras.filter(m => m && m.nombre).map(m => ({ name: m.nombre, type: MANIOBRA_TIPOS.includes(m.tipo) ? m.tipo : 'Táctica', desc: m.descripcion || '' }));
    if (i.heridas_max) { c.heridasMax = i.heridas_max; c.heridas = Math.min(c.heridas, c.heridasMax); }
    if (i.impulso_max) { c.impulsoMax = i.impulso_max; c.impulso = Math.min(c.impulso, c.impulsoMax); }
    if (i.notas !== undefined) c.notes = i.notas;
    if (/^#[0-9a-f]{6}$/i.test(i.color || '')) c.color = i.color;
  };
  const place = c => {
    addCharToBoard(c, b);
    const t = b.tokens.find(x => x.charId === c.id);
    if (Number.isInteger(inp.x) && Number.isInteger(inp.y)) Object.assign(t, aiCell(b, inp.x, inp.y));
    return ` y en el mapa en ${cellName(t.x, t.y)}${b !== activeBoard() ? ` de «${b.name}»` : ''}`;
  };
  if (inp.accion === 'crear') {
    if (state.characters.some(x => aiNorm(x.name) === aiNorm(inp.nombre))) throw new Error(`ya existe un personaje llamado «${inp.nombre}»`);
    const c = blankCharacter();
    c.name = inp.nombre;
    sheet(c, inp);
    addCharacter(c);
    const where = place(c);
    const warn = repartoCheck(c);
    return aiLog(`Personaje creado: ${c.name}${where}${warn ? ` (aviso: ${warn})` : ''}`);
  }
  const c = aiChar(inp.nombre);
  if (!c) throw new Error(`no encuentro al personaje «${inp.nombre}»`);
  if (inp.accion === 'borrar') {
    state.characters = state.characters.filter(x => x !== c);
    state.boards.forEach(x => (x.tokens = x.tokens.filter(t => t.charId !== c.id)));
    if (state.roller.charId === c.id) state.roller.charId = '';
    return aiLog(`Personaje borrado: ${c.name}`);
  }
  if (inp.accion === 'colocar') return aiLog(`${c.name}${place(c).replace(' y en el mapa', '')}`);
  if (inp.nuevo_nombre) c.name = inp.nuevo_nombre;
  sheet(c, inp);
  const warn = repartoCheck(c);
  return aiLog(`Hoja de ${c.name} actualizada${warn ? ` (aviso: ${warn})` : ''}`);
}

/* Lo que se borra para siempre lo confirma el DJ también en modo DJ completo (los escenarios borrados se pueden recuperar). */
const aiNeedsConfirm = (name, i) => name === 'personaje' && i.accion === 'borrar';

/* Descripción corta de una herramienta, para las tarjetas del chat. */
function aiCallLabel(name, i) {
  const at = (x, y) => (Number.isInteger(x) && Number.isInteger(y) ? ` en ${cellName(x, y)}` : '');
  return {
    pedir_tirada: () => `🎲 Tirada: ${i.personaje} · ${ATTR[i.atributo]?.name || i.atributo}${i.aspecto ? ` (+ «${i.aspecto}»)` : ''} — ${i.motivo}`,
    aplicar_consecuencia: () => `🩸 ${i.personaje}: ${{ herida: 'Herida', curar: 'curar', estado: 'Estado ' + (i.estado || ''), quitar_estado: 'quitar ' + (i.estado || ''), impulso: '+Impulso', gastar_impulso: '−Impulso' }[i.tipo] || i.tipo}${i.cantidad > 1 ? ' ×' + i.cantidad : ''}`,
    reloj: () => `⏱ Reloj «${i.nombre}»: ${i.accion}${i.cantidad ? ' ' + i.cantidad : ''}${i.segmentos ? ` (${i.segmentos})` : ''}`,
    crear_amenaza: () => `💀 Amenaza: ${i.nombre}${at(i.x, i.y)}${i.oculta ? ' (oculta)' : ''}`,
    colocar: () => `📍 Colocar ${i.nombre || i.elemento}${at(i.x, i.y)}${i.oculto ? ' (oculto)' : ''}`,
    mover: () => `➜ Mover ${i.ficha}${at(i.x, i.y)}${i.escenario ? ` de «${i.escenario}»` : ''}`,
    quitar: () => `🗑 Quitar ${i.ficha} del mapa${i.escenario ? ` «${i.escenario}»` : ''}`,
    visibilidad: () => `${i.oculta ? '🙈 Ocultar' : '👁 Mostrar'} ${i.ficha}`,
    niebla: () => `🌫 Niebla: ${i.accion.replace('_', ' ')}${at(i.x, i.y)}${i.ancho ? ` (${i.ancho}×${i.alto || 1})` : ''}`,
    escenario: () => `🗺 ${{ crear_escena: `Crear escena${i.kit ? ` (${KITS[i.kit]?.name || i.kit})` : ''}`, anadir_escena: 'Añadir escena' }[i.accion] || 'Escenario: ' + ({ generar: `generar ${i.tipo || ''}`, cambiar: 'ir a', crear: 'crear', renombrar: 'renombrar como', tamano: `tamaño ${i.columnas || ''}×${i.filas || ''}`, fondo: `fondo ${i.fondo || ''}`, escala: `${i.metros} m por casilla`, actualizar: 'actualizar', imagen: `🖼 imagen${i.descripcion ? ` (${i.descripcion})` : ''}`, quitar_imagen: 'volver al mapa', borrar: '🗑 borrar' }[i.accion] || i.accion)} ${i.nombre ? `«${i.nombre}»` : ''}`,
    personaje: () => `🧑 Personaje: ${{ crear: 'crear', editar: 'editar', borrar: '🗑 borrar', colocar: 'colocar' }[i.accion]} ${i.nombre}${i.concepto ? ` (${i.concepto})` : ''}`,
    gestionar_amenaza: () => `💀 Amenaza ${i.nombre}: ${{ editar: 'editar', borrar: '🗑 borrar', colocar: 'colocar' }[i.accion]}${at(i.x, i.y)}`,
    construir: () => `🔨 ${{ sala: 'Sala', pared: 'Pared', suelo: 'Suelo', puerta: 'Puerta', borrar: 'Borrar' }[i.tipo]}${at(i.x, i.y)}${i.ancho ? ` (${i.ancho}×${i.alto || 1})` : ''}`,
    escena: () => (i.accion === 'nueva_escena' ? '🌅 Nueva escena' : '🛡 Escena segura'),
    anotar: () => `📝 ${i.texto}`,
    estilo: () => `🎨 Estilo: ${skinById(i.estilo).name}`,
  }[name]?.() || name;
}

/* ---------- Llamada a la API (streaming) ---------- */

/* Lo que se envía de la conversación: el bloque <contexto> (estado de la mesa, ~1.000 tokens) solo va en
   el mensaje que se está contestando; en los anteriores sobra y, si se quedara, cada mensaje lo repetiría.
   Cada mensaje cambia una sola vez (cuando deja de ser el actual), así que la caché sigue sirviendo para
   todo lo anterior. Sin razonamiento no hay bloques «thinking» que conservar (los de conversaciones
   antiguas con otro modelo se quitan). */
const aiIsCtx = b => b.type === 'text' && b.text.startsWith('<contexto>');
function aiWire(messages) {
  let cur = messages.length - 1;
  while (cur > 0 && !(messages[cur].role === 'user' && messages[cur].content.some(aiIsCtx))) cur--;
  return messages.map((m, i) => {
    let content = m.content.filter(b => !['thinking', 'redacted_thinking'].includes(b.type) && (i === cur || !aiIsCtx(b)));
    if (!content.length) content = [{ type: 'text', text: '…' }];
    return content.length === m.content.length ? m : { ...m, content };
  });
}

/* kind: «turno», «herramienta» (las vueltas tras usar herramientas) o «resumen»; solo para medir el coste. */
async function aiRequest(messages, onText, signal, kind = 'turno') {
  await aiCheckBudget();
  if (!aiGuideText) await aiLoadGuide();
  const body = {
    model: AI_MODEL,
    max_tokens: AI_MAX_TOKENS,
    stream: true,
    system: aiSystem(),
    tools: aiTools(),
    messages: aiWire(messages),
    thinking: { type: 'disabled' },
    output_config: { effort: AI_EFFORT },
    cache_control: { type: 'ephemeral' },
  };
  const headers = {
    'content-type': 'application/json',
    'x-api-key': aiKey(),
    'anthropic-version': AI_VERSION,
    'anthropic-dangerous-direct-browser-access': 'true',
  };
  const res = await fetch(AI_API, { method: 'POST', headers, body: JSON.stringify(body), signal });
  if (!res.ok) {
    let msg = `error ${res.status}`;
    try { msg = (await res.json()).error?.message || msg; } catch (e) { /* respuesta sin JSON */ }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  // Se reconstruye el mensaje a partir de los eventos: los bloques tal cual (también los de razonamiento, con su firma)
  const msg = { content: [], stop_reason: null, stop_details: null, model: AI_MODEL, usage: {} };
  const partial = {};
  const reader = res.body.getReader(), dec = new TextDecoder();
  const meter = aiMeter(kind);
  let buf = '';
  try {
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let cut;
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, cut);
      buf = buf.slice(cut + 2);
      const data = chunk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('');
      if (!data) continue;
      const ev = JSON.parse(data);
      if (ev.type === 'message_start') { msg.model = ev.message.model; Object.assign(msg.usage, ev.message.usage); meter.start(msg.usage); }
      else if (ev.type === 'content_block_start') {
        msg.content[ev.index] = { ...ev.content_block };
        if (ev.content_block.type === 'tool_use') partial[ev.index] = '';
      } else if (ev.type === 'content_block_delta') {
        const blk = msg.content[ev.index], d = ev.delta;
        if (d.type === 'text_delta') { blk.text += d.text; meter.stream(d.text.length); onText(d.text); }
        else if (d.type === 'thinking_delta') blk.thinking = (blk.thinking || '') + d.thinking;
        else if (d.type === 'signature_delta') blk.signature = d.signature;
        else if (d.type === 'input_json_delta') { partial[ev.index] += d.partial_json; meter.stream(d.partial_json.length); }
      } else if (ev.type === 'content_block_stop') {
        if (partial[ev.index] !== undefined) {
          // Entrada de la herramienta: se analiza de forma estricta; si no es JSON válido, se marca para devolver un error
          const blk = msg.content[ev.index];
          try { blk.input = partial[ev.index] ? JSON.parse(partial[ev.index]) : {}; }
          catch (e) { blk.input = {}; blk._bad = partial[ev.index]; }
        }
      } else if (ev.type === 'message_delta') {
        msg.stop_reason = ev.delta.stop_reason;
        msg.stop_details = ev.delta.stop_details || null;
        Object.assign(msg.usage, ev.usage || {});
        meter.final(msg.usage);
      } else if (ev.type === 'error') {
        throw new Error(ev.error?.message || 'error en la respuesta');
      }
    }
  }
  } finally { meter.end(); }
  msg.content = msg.content.filter(Boolean);
  return msg;
}

/* Lo que se devuelve a la API en el historial. Si hubo cambio de modelo por un rechazo a mitad de
   respuesta, lo anterior al último bloque «fallback» (razonamiento y herramientas) no se reenvía. */
function aiEcho(content) {
  const last = content.map(b => b.type).lastIndexOf('fallback');
  return content
    .filter((b, i) => i > last || !['thinking', 'redacted_thinking', 'tool_use', 'server_tool_use'].includes(b.type))
    .map(b => { const c = { ...b }; delete c._bad; return c; });
}

/* ---------- Turnos ---------- */

/* Envía un mensaje (del DJ, de un personaje o un aviso de la aplicación) y deja que el narrador responda. */
async function aiSend(text, { who = '', kind = 'pj' } = {}) {
  if (!aiKey()) { toast('Configura tu clave de Claude en ⚙️ Opciones.', true); return openOptions(); }
  if (aiAbort) return toast('El narrador está respondiendo: espera o pulsa Detener.');
  const ai = aiState();
  // Al empezar la partida (conversación nueva) se vuelve a leer la guía, por si ha cambiado
  if (!ai.messages.length || !aiGuideText) await aiLoadGuide();
  ai.chat.push({ kind, who, text });
  ai.messages.push({ role: 'user', content: [{ type: 'text', text: aiContext() }, { type: 'text', text: who ? `${who}: ${text}` : text }] });
  save();
  await aiTurn();
}

async function aiTurn() {
  const ai = aiState(), cfg = aiCfg();
  aiAbort = new AbortController();
  aiFx = null;
  aiLive = { text: '', status: 'Pensando…' };
  aiInteractionStart('turno');
  renderAiPanel();
  const entry = { kind: 'ia', text: '', actions: [], model: AI_MODEL };
  try {
    for (let loop = 0; loop < AI_MAX_LOOPS; loop++) {
      const msg = await aiRequest(ai.messages, t => { aiLive.text += t; aiLive.status = ''; paintLive(); }, aiAbort.signal, loop ? 'herramienta' : 'turno');
      if (msg.stop_reason === 'refusal') {
        // El modelo (y su respaldo) han declinado: no se ejecuta nada y se retira la pregunta para poder reformularla
        if (ai.messages[ai.messages.length - 1]?.role === 'user' && !entry.text) ai.messages.pop();
        entry.text += (entry.text ? '\n\n' : '') + '⚠️ El narrador ha declinado continuar con esto. Prueba a reformularlo.';
        break;
      }
      const echo = aiEcho(msg.content);
      ai.messages.push({ role: 'assistant', content: echo });
      const text = echo.filter(b => b.type === 'text').map(b => b.text).join('');
      entry.text += (entry.text && text ? '\n\n' : '') + text;
      aiLive.text = entry.text;
      const calls = echo.filter(b => b.type === 'tool_use');
      if (msg.stop_reason !== 'tool_use' || !calls.length) {
        if (msg.stop_reason === 'max_tokens') entry.text += '\n\n(La respuesta se ha cortado por largo.)';
        break;
      }
      // Todas las respuestas a las herramientas van juntas en un solo mensaje
      const results = calls.map(call => {
        const raw = msg.content.find(b => b.id === call.id);
        const tool = aiTools().find(t => t.name === call.name);
        const bad = raw?._bad !== undefined ? 'la entrada no es JSON válido' : tool ? aiValidate(tool, call.input) : 'herramienta desconocida';
        if (bad) return { type: 'tool_result', tool_use_id: call.id, is_error: true, content: `No se ha hecho: ${bad}. Corrige la llamada.` };
        const act = { id: call.id, name: call.name, input: call.input, label: aiCallLabel(call.name, call.input) };
        entry.actions.push(act);
        if ((!aiAuto(cfg) && call.name !== 'pedir_tirada') || aiNeedsConfirm(call.name, call.input)) {
          act.status = 'propuesta';
          return { type: 'tool_result', tool_use_id: call.id, content: aiNeedsConfirm(call.name, call.input) ? 'Pendiente de que el DJ confirme el borrado. No lo des por hecho.' : 'Propuesta mostrada al DJ: se aplicará si la acepta. No la des por hecha.' };
        }
        try {
          act.result = aiApplyShown(call.name, call.input);
          aiTakeTrash(act);
          act.status = 'hecha';
          return { type: 'tool_result', tool_use_id: call.id, content: act.result };
        } catch (e) {
          act.status = 'error';
          act.result = e.message;
          return { type: 'tool_result', tool_use_id: call.id, is_error: true, content: `No se ha podido: ${e.message}.` };
        }
      });
      ai.messages.push({ role: 'user', content: results });
      save();
      render();
      aiFocusFx();
      aiLive.status = 'Continuando…';
      paintLive();
    }
  } catch (e) {
    if (e.name === 'AbortError') entry.text += (entry.text ? '\n\n' : '') + (e.budget ? '(Detenido: se ha llegado al límite de gasto de la sesión.)' : '(Detenido.)');
    else entry.text += (entry.text ? '\n\n' : '') + '⚠️ ' + aiErrorText(e);
    // Sin respuesta completa, el último mensaje del usuario queda sin contestar: se retira para no romper el historial
    const last = ai.messages[ai.messages.length - 1];
    if (last?.role === 'user' && !last.content.some(b => b.type === 'tool_result')) ai.messages.pop();
    else if (last?.role === 'user') ai.messages.push({ role: 'assistant', content: [{ type: 'text', text: '(Turno interrumpido.)' }] });
  }
  aiAbort = null;
  aiLive = null;
  // Lo que ha costado la interacción (todas sus vueltas) queda en su mensaje
  const cost = aiInteractionEnd();
  if (cost) entry.cost = cost;
  if (entry.text || entry.actions.length) ai.chat.push(entry);
  ai.chat = ai.chat.slice(-200);
  if (cfg.mode === 'dj' && entry.text && cfg.caption) ai.caption = { text: aiPlain(entry.text).slice(0, 600), at: Date.now() };
  if (cfg.voice && entry.text) aiSpeak(entry.text);
  commit();
  aiScroll();
  // Antes de que la petición se acerque a los 100.000 tokens (tarifa 5 veces más cara), se resume sola
  if ((ai.lastPrompt || 0) > AI_RESUMIR && !aiPendingRoll() && !ai.chat.some(e => (e.actions || []).some(a => a.status === 'propuesta'))) await aiReset(true, true);
}

function aiErrorText(e) {
  if (e.budget) return 'No se ha pedido nada: se ha llegado al límite de gasto de la sesión.';
  if (/credit balance/i.test(e.message)) return 'La cuenta de Anthropic no tiene saldo. Añade crédito en console.anthropic.com → Plans & Billing y vuelve a intentarlo.';
  if (e.status === 401) return 'La clave no es válida. Revísala en ⚙️ Opciones.';
  if (e.status === 403) return 'Esta clave no tiene permiso para ese modelo.';
  if (e.status === 429) return 'Demasiadas peticiones o sin saldo en la cuenta. Espera un momento o revisa tu cuenta de Anthropic.';
  if (e.status === 529 || e.status >= 500) return 'El servicio de Claude está saturado. Inténtalo en unos segundos.';
  if (e instanceof TypeError) return 'No hay conexión con Claude (¿sin internet?).';
  return `No se ha podido hablar con Claude: ${e.message}`;
}

/* ---------- Coste de la API ----------
   Solo mide y muestra: nada de esto cambia lo que se envía.
   - Petición: aiMeter la sigue en el stream (entrada al empezar, salida estimada mientras llega) y,
     al acabar, aiAddUsage calcula su coste con el «usage» final y lo anota en ai.costLog (CSV).
     Si se corta (Detener o error), se cuenta con la salida estimada, porque también se cobra.
   - Interacción: aiInteractionStart/End suman las peticiones de un turno (con su bucle de
     herramientas) o de un resumen; el total va en el mensaje del chat, en el registro y, si es
     caro, en un aviso con el motivo probable.
   - Sesión: ai.usage (tokens y dólares por tipo, llamadas, interacciones), con límite opcional. */

/* Cuenta una petición según llega por el stream. */
function aiMeter(kind) {
  let start = null, chars = 0, done = false;
  return {
    start(u) { start = { ...u }; aiFlight = { u: start, out: 0 }; aiPaintCost(); },
    stream(n) { chars += n; if (aiFlight) aiFlight.out = Math.ceil(chars / AI_CHARS_TOKEN); aiPaintCost(); },
    final(u) { done = true; aiFlight = null; aiAddUsage(u, kind); },
    end() {
      aiFlight = null;
      if (!done && start) aiAddUsage({ ...start, output_tokens: Math.max(start.output_tokens || 0, Math.ceil(chars / AI_CHARS_TOKEN)) }, kind, true);
      aiPaintCost();
    },
  };
}

/* Tokens por clase, tamaño del prompt, tramo y coste de un «usage» de la API. La escritura en caché
   se reparte entre 5 minutos y 1 hora si la API lo detalla (cache_creation); si no, es de 5 minutos. */
function aiUsageCost(u) {
  const wr = u.cache_creation_input_tokens || 0, cc = u.cache_creation || {};
  const w1h = cc.ephemeral_1h_input_tokens || 0;
  const t = { input: u.input_tokens || 0, cacheWrite5m: cc.ephemeral_5m_input_tokens ?? Math.max(0, wr - w1h), cacheWrite1h: w1h, cacheRead: u.cache_read_input_tokens || 0, output: u.output_tokens || 0 };
  const prompt = t.input + t.cacheRead + t.cacheWrite5m + t.cacheWrite1h;
  const tramo = prompt > AI_PRICE.tramo ? 2 : 1, x = tramo === 2 ? AI_PRICE.recargo : 1;
  const parts = Object.fromEntries(AI_TOKEN_KINDS.map(k => [k, t[k] * AI_PRICE[k] * x / 1e6]));
  return { t, prompt, tramo, parts, cost: Object.values(parts).reduce((a, v) => a + v, 0) };
}

/* Contador de la sesión, con los campos que falten (y los de versiones anteriores pasados a los nuevos). */
function aiUsage() {
  const ai = aiState(), u = (ai.usage ||= {});
  for (const k of [...AI_TOKEN_KINDS, 'cost', 'calls', 'turns']) u[k] ||= 0;
  const by = (u.costBy ||= {});
  for (const k of AI_TOKEN_KINDS) by[k] ||= 0;
  if (u.cacheWrite) { u.cacheWrite5m += u.cacheWrite; delete u.cacheWrite; }
  if (by.cacheWrite) { by.cacheWrite5m += by.cacheWrite; delete by.cacheWrite; }
  return u;
}

/* Suma una petición terminada: contador de la sesión, interacción en curso y fila del CSV. */
function aiAddUsage(raw, kind = 'turno', est = false) {
  const ai = aiState(), u = aiUsage(), c = aiUsageCost(raw);
  for (const k of AI_TOKEN_KINDS) { u[k] += c.t[k]; u.costBy[k] += c.parts[k]; }
  u.cost += c.cost;
  u.calls++;
  ai.lastPrompt = c.prompt;
  ai.lastCallAt = Date.now();
  ai.costLog = [...(ai.costLog || []), { at: Date.now(), kind, ...c.t, prompt: c.prompt, tramo: c.tramo, cost: c.cost, ...(est ? { est: true } : {}) }].slice(-2000);
  const k = aiTurnCost;
  if (k) {
    k.llamadas++;
    k.coste += c.cost;
    k.tokens.input += c.t.input;
    k.tokens.cacheRead += c.t.cacheRead;
    k.tokens.cacheWrite += c.t.cacheWrite5m + c.t.cacheWrite1h;
    k.tokens.output += c.t.output;
    k.tramo = Math.max(k.tramo, c.tramo);
    k.prompt = Math.max(k.prompt, c.prompt);
  }
  aiBudgetWarn();
  aiPaintCost();
}

/* Interacción: un turno del narrador (con todas sus vueltas) o un resumen. */
function aiInteractionStart(tipo) {
  const ai = aiState();
  aiTurnCost = { tipo, llamadas: 0, coste: 0, tokens: { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 }, tramo: 1, prompt: 0,
    idle: ai.lastCallAt ? Date.now() - ai.lastCallAt : null, fresh: ai.messages.length <= 3 };
}
/* Cierra la interacción: la cuenta en la sesión, la anota en el registro, avisa si ha salido cara
   y devuelve lo que se guarda en su mensaje ({ tipo, llamadas, tokens, coste }) o null si no hubo petición. */
function aiInteractionEnd() {
  const k = aiTurnCost;
  aiTurnCost = null;
  if (!k || !k.llamadas) return null;
  const ai = aiState(), u = aiUsage();
  const cost = { tipo: k.tipo, llamadas: k.llamadas, tokens: k.tokens, coste: k.coste };
  u.turns++;
  ai.lastTurn = cost;
  if (aiCfg().costLog) addLog(`💰 Narrador${k.tipo === 'resumen' ? ' (resumen)' : ''}: ${aiUsd(k.coste)} · ${k.llamadas} llamada${k.llamadas > 1 ? 's' : ''}`, 'gasto');
  const why = aiCostWhy(k);
  if (why) toast(why);
  return cost;
}

/* Aviso de una interacción cara o que ha escrito mucho en caché, con el motivo probable. */
function aiCostWhy(k) {
  const wr = k.tokens.cacheWrite;
  if (k.coste <= AI_AVISO.coste && wr <= AI_AVISO.escrituraCache) return '';
  const why = [];
  if (k.tramo === 2) why.push(`la petición pasó de ${aiTok(AI_PRICE.tramo)} tokens y la tarifa se multiplica por ${AI_PRICE.recargo}`);
  if (wr > AI_AVISO.escrituraCache) why.push(
    k.idle === null ? 'es la primera petición: se guarda en caché la parte fija (reglas y herramientas)'
      : k.idle > AI_CACHE_TTL ? `la caché había caducado: ${Math.round(k.idle / 60000)} minutos sin hablar (dura 5)`
        : k.fresh ? 'conversación nueva: se vuelve a guardar en caché'
          : 'ha cambiado la parte fija (aventura o reglas), así que se vuelve a guardar en caché');
  if (k.llamadas >= 4) why.push(`${k.llamadas} llamadas seguidas por el uso de herramientas`);
  if (k.tokens.output > 1500) why.push(`respuesta larga (${aiTok(k.tokens.output)} tokens generados)`);
  if (!why.length) why.push(`petición grande (${aiTok(k.prompt)} tokens)`);
  return `💰 ${k.tipo === 'resumen' ? 'El resumen' : 'Esta interacción'} ha costado ${aiUsd(k.coste)}${wr > AI_AVISO.escrituraCache ? ` y ha escrito ${aiTok(wr)} tokens en caché` : ''}: ${why.join('; ')}.`;
}

/* Límite por sesión (opcional): aviso al 80 % y, desde el 100 %, confirmación antes de cada petición. */
const aiBudget = () => Math.max(0, Number(aiCfg().budget) || 0);
function aiBudgetWarn() {
  const lim = aiBudget(), u = aiUsage();
  if (!lim) return;
  const level = u.cost >= lim ? 100 : u.cost >= lim * 0.8 ? 80 : 0;
  if (level <= (u.warned || 0)) return;
  u.warned = level;
  toast(level === 100 ? `💰 Límite de gasto de la sesión alcanzado: ${aiUsd(u.cost)} de ${aiUsd(lim)}. Cada nueva petición pedirá confirmación.` : `💰 Llevas el 80 % del límite de gasto de la sesión: ${aiUsd(u.cost)} de ${aiUsd(lim)}.`, level === 100);
}
async function aiCheckBudget() {
  const lim = aiBudget(), u = aiUsage();
  if (!lim || u.cost < lim) return;
  const ok = await choiceBox(`Se ha llegado al límite de gasto de la sesión (${aiUsd(u.cost)} de ${aiUsd(lim)}, estimado). ¿Hacer otra petición a Claude?`, [['go', 'Sí, seguir'], ['stop', 'No, parar', 'ghost']]);
  if (ok === 'go') return;
  const e = new Error('límite de gasto de la sesión');
  e.name = 'AbortError';
  e.budget = true;
  throw e;
}

/* Pone a cero solo el contador de la sesión (no la conversación ni el detalle para el CSV). */
function aiCostReset() {
  const ai = aiState();
  ai.usage = {};
  aiUsage();
  ai.lastTurn = null;
  commit();
  aiPaintCost();
  toast('Contador de coste a cero.');
}

/* Una fila por petición: fecha, hora, tipo, tokens de cada clase, prompt, tramo y coste (CSV con «;»
   y coma decimal, como lo abre una hoja de cálculo en español). */
function aiExportCsv() {
  const rows = aiState().costLog || [];
  if (!rows.length) return toast('Aún no hay peticiones que exportar.');
  const num = (v, d) => v.toFixed(d).replace('.', ',');
  const head = ['fecha', 'hora', 'tipo', 'entrada', 'escritura_cache_5m', 'escritura_cache_1h', 'lectura_cache', 'salida', 'prompt', 'tramo', 'coste_usd', 'salida_estimada'];
  const lines = rows.map(r => {
    const d = new Date(r.at);
    return [d.toLocaleDateString('sv-SE'), d.toTimeString().slice(0, 8), r.kind, r.input, r.cacheWrite5m, r.cacheWrite1h, r.cacheRead, r.output, r.prompt,
      r.tramo === 2 ? `más de ${AI_PRICE.tramo}` : `hasta ${AI_PRICE.tramo}`, num(r.cost, 6), r.est ? 'sí' : ''].join(';');
  });
  downloadFile(`costes-narrador-${new Date().toISOString().slice(0, 10)}.csv`, new Blob(['﻿' + [head.join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
}

/* Dólares con la precisión que hace falta para verlo subir (un turno con Haiku son milésimas):
   1,25 $ · 0,034 $ · 0,0012 $; por debajo de una diezmilésima, «<0,0001 $». */
const aiUsd = v => {
  const d = v >= 1 ? 2 : v >= 0.01 ? 3 : 4;
  return (v > 0 && v < 0.0001 ? '<0,0001' : (v || 0).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })) + ' $';
};
const aiTok = n => (n || 0).toLocaleString('es-ES');
/* Lo que falta para que caduque la caché (ms; 0 si ya caducó o no hay). */
const aiCacheLeft = () => Math.max(0, (aiState().lastCallAt || 0) + AI_CACHE_TTL - Date.now());
const aiClock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const AI_EST_NOTE = 'Estimación en dólares, sin IVA, de lo pedido desde este navegador. La cifra oficial es la de la Console de Anthropic.';

/* Lo que lleva gastado la petición que está llegando (estimado) y la interacción en curso. */
function aiLiveCost() {
  if (!aiFlight) return 0;
  return aiUsageCost({ ...aiFlight.u, output_tokens: Math.max(aiFlight.u.output_tokens || 0, aiFlight.out) }).cost;
}

/* Contador de la cabecera: total de la sesión, la interacción en curso y la cuenta atrás de la caché. */
function aiCostHTML() {
  const ai = aiState(), u = aiUsage(), left = aiCacheLeft(), fly = aiLiveCost();
  const live = aiTurnCost ? aiTurnCost.coste + fly : null;
  const rewrite = (ai.lastPrompt || 0) * AI_PRICE.cacheWrite5m * (ai.lastPrompt > AI_PRICE.tramo ? AI_PRICE.recargo : 1) / 1e6;
  const by = u.costBy, lim = aiBudget();
  const title = [`Sesión: ${aiUsd(u.cost)} en ${aiTok(u.turns)} interacciones (${aiTok(u.calls)} llamadas)${lim ? ` · límite ${aiUsd(lim)}` : ''}`,
    `· entrada ${aiUsd(by.input)} · escritura en caché ${aiUsd(by.cacheWrite5m + by.cacheWrite1h)} · lectura de caché ${aiUsd(by.cacheRead)} · salida ${aiUsd(by.output)}`,
    ai.lastTurn ? `Última interacción: ${aiUsd(ai.lastTurn.coste ?? ai.lastTurn.cost)}` : '',
    !ai.lastCallAt ? '' : left ? `Caché activa ${aiClock(left)} más: la siguiente petición lee lo anterior de caché, muy barato.`
      : `Caché caducada: la siguiente petición vuelve a escribir unos ${aiTok(ai.lastPrompt)} tokens (≈ ${aiUsd(rewrite)}).`,
    AI_EST_NOTE].filter(Boolean).join('\n');
  return `<small class="ai-cost ${lim && u.cost >= lim ? 'over' : ''}" id="ai-cost" title="${esc(title)}"><span class="ai-cost-ico">💰 </span><b>${aiUsd(u.cost + fly)}</b>${live !== null ? `<span class="ai-cost-live"> · ahora +${aiUsd(live)}</span>` : ''}${ai.lastCallAt ? `<span class="ai-cost-cache ${left ? '' : 'off'}"> · caché ${left ? aiClock(left) : 'caducada'}</span>` : ''}</small>`;
}

/* Línea bajo cada respuesta: «💰 0,0008 $ · 2 llamadas · 24.300 ent. (23.900 caché) · 410 sal.» */
function aiCostLine(c) {
  if (c === undefined || c === null) return '';
  if (typeof c === 'number') c = { coste: c, llamadas: 1 }; // mensajes de la versión anterior
  const t = c.tokens;
  return `<small class="ai-msg-cost" title="${c.tipo === 'resumen' ? 'Coste del resumen' : 'Coste de esta respuesta'} (todas sus llamadas a la API). ${AI_EST_NOTE}">💰 ${aiUsd(c.coste)} · ${c.llamadas} llamada${c.llamadas > 1 ? 's' : ''}${t ? ` · ${aiTok(t.input + t.cacheRead + t.cacheWrite)} ent. (${aiTok(t.cacheRead)} caché) · ${aiTok(t.output)} sal.` : ''}</small>`;
}

/* Pie de la franja desplegada: la sesión, la media por interacción y las acciones. */
function aiCostFootHTML() {
  const u = aiUsage(), lim = aiBudget();
  return `<div class="ai-foot" id="ai-foot" title="${esc(AI_EST_NOTE)}">
    <span>💰 Sesión: <b>${aiUsd(u.cost)}</b>${lim ? ` de ${aiUsd(lim)}` : ''} · ${aiTok(u.turns)} interacci${u.turns === 1 ? 'ón' : 'ones'}${u.turns ? ` · media ${aiUsd(u.cost / u.turns)}` : ''}</span>
    <small class="muted">estimación sin IVA; la oficial, en la Console de Anthropic</small>
    <span class="grow"></span>
    <button class="btn ghost tiny" data-ai-cost-reset title="Pone a cero solo el contador de la sesión">Poner a cero</button>
    <button class="btn ghost tiny" data-ai-csv title="Una fila por petición a la API">CSV</button>
  </div>`;
}

/* Desglose para Opciones. */
function aiCostTableHTML() {
  const ai = aiState(), u = aiUsage(), by = u.costBy;
  const rows = [['Entrada', 'input'], ['Escritura en caché (5 min)', 'cacheWrite5m'], ['Escritura en caché (1 h)', 'cacheWrite1h'], ['Lectura de caché', 'cacheRead'], ['Salida (generado)', 'output']]
    .filter(([, k]) => k !== 'cacheWrite1h' || u[k]);
  const rest = u.cost - AI_TOKEN_KINDS.reduce((a, k) => a + by[k], 0);
  return `<table class="ai-cost-table"><thead><tr><th></th><th>Tokens</th><th>$/M</th><th>Coste</th></tr></thead><tbody>
    ${rows.map(([l, k]) => `<tr><td>${l}</td><td>${aiTok(u[k])}</td><td>${String(AI_PRICE[k]).replace('.', ',')}</td><td>${aiUsd(by[k])}</td></tr>`).join('')}
    ${rest > 0.00005 ? `<tr><td>Sin desglosar (versión anterior)</td><td></td><td></td><td>${aiUsd(rest)}</td></tr>` : ''}
    <tr class="ai-cost-sum"><td>Total</td><td colspan="2">${aiTok(u.turns)} interacciones · ${aiTok(u.calls)} llamadas</td><td>${aiUsd(u.cost)}</td></tr></tbody></table>
    <small class="muted">${u.turns ? `Media por interacción: <b>${aiUsd(u.cost / u.turns)}</b>. ` : ''}${ai.lastTurn ? `Última: <b>${aiUsd(ai.lastTurn.coste ?? ai.lastTurn.cost)}</b>. ` : ''}${ai.lastCallAt ? (aiCacheLeft() ? `Caché activa ${aiClock(aiCacheLeft())} más.` : 'Caché caducada: la próxima petición la vuelve a escribir.') : ''} Tarifas con prompt de hasta ${aiTok(AI_PRICE.tramo)} tokens; por encima, ×${AI_PRICE.recargo}.</small>`;
}

/* Repinta el contador, el pie y el desglose de Opciones sin tocar el resto. */
function aiPaintCost() {
  const c = $('#ai-cost'), f = $('#ai-foot'), o = $('#op-cost');
  // Se actualizan en su sitio (sin cambiar el elemento) para que el aviso al pasar el ratón no parpadee
  for (const [el, html] of [[c, c && aiCostHTML()], [f, f && aiCostFootHTML()]]) {
    if (!el) continue;
    const n = document.createElement('div');
    n.innerHTML = html;
    const x = n.firstElementChild;
    if (el.className !== x.className) el.className = x.className;
    if (el.innerHTML !== x.innerHTML) el.innerHTML = x.innerHTML;
    if (el.title !== x.title) el.title = x.title;
  }
  if (o) o.innerHTML = aiCostTableHTML();
}
// La cuenta atrás de la caché avanza sola mientras se ve
setInterval(() => { if (state.ai?.lastCallAt && ($('#ai-cost') || $('#op-cost'))) aiPaintCost(); }, 1000);

/* Tirada fijada en la mesa: en modo DJ completo se cuenta al narrador; en modo asistente se anota en el chat. */
function aiOnRoll(cur) {
  const total = rollTotal(cur), band = bandOf(total);
  if (state.ai) {
    // El resultado se ve un momento sobre la ficha y la tarjeta de la tirada pedida desaparece
    if (cur.charId) state.ai.lastRoll = { charId: cur.charId, total, band, at: Date.now() };
    if (state.ai.roll?.charId === cur.charId) state.ai.roll = null;
    save();
    if (state.ui.ai && state.tab === 'mesa') render();
  }
  if (!aiKey() || !state.ai?.messages.length) return;
  const text = `[Tirada] ${cur.who} · ${ATTR[cur.attr].name}${cur.aspect ? ` con «${cur.aspect}»` : ''}: ${cur.dice.join('+')} → ${total} — ${BANDS[band].range} ${BANDS[band].label}${cur.impulsoSpent ? ' (gastó Impulso: +2)' : ''}${cur.maniobras.length ? ` · Maniobras: ${cur.maniobras.join(', ')}` : ''}`;
  if (aiCfg().mode === 'dj') return aiSend(text, { kind: 'evento' });
  aiState().chat.push({ kind: 'evento', text, ask: true });
  save();
  renderAiPanel();
}

/* Aceptar o descartar una propuesta (modo asistente). */
function aiResolve(id, ok) {
  for (const e of aiState().chat) for (const a of e.actions || []) {
    if (a.id !== id || a.status !== 'propuesta') continue;
    if (!ok) { a.status = 'descartada'; return commit(); }
    aiFx = null;
    try { a.result = aiApplyShown(a.name, a.input); a.status = 'hecha'; aiTakeTrash(a); }
    catch (err) { a.status = 'error'; a.result = err.message; toast(err.message, true); }
    commit();
    return aiFocusFx();
  }
}

/* Nueva conversación: se pide un resumen y se empieza otra con él (el historial anterior no se edita). */
/* auto: resumen automático por tamaño; la conversación visible se conserva y solo se avisa. */
async function aiReset(summarize, auto = false) {
  const ai = aiState();
  let summary = '';
  if (summarize && ai.messages.length && aiKey()) {
    aiLive = { text: '', status: 'Resumiendo la partida…' };
    renderAiPanel();
    try {
      const msgs = [...ai.messages];
      if (msgs[msgs.length - 1].role === 'user') msgs.push({ role: 'assistant', content: [{ type: 'text', text: '(…)' }] });
      msgs.push({ role: 'user', content: [{ type: 'text', text: 'Resume la partida hasta aquí en 10–15 líneas para continuarla en otra conversación: qué ha pasado, dónde están los personajes, pistas y secretos pendientes, amenazas y PNJ importantes. Solo el resumen, sin herramientas.' }] });
      aiInteractionStart('resumen');
      const msg = await aiRequest(msgs, () => {}, undefined, 'resumen');
      summary = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
    } catch (e) { toast(aiErrorText(e), true); }
    aiLive = null;
  }
  // El resumen cuenta como una interacción propia
  const spent = aiInteractionEnd();
  if (auto && !summary) return renderAiPanel();
  ai.messages = [];
  ai.roll = null;
  const cost = spent ? { cost: spent } : {};
  if (auto) ai.chat.push({ kind: 'evento', text: '📝 La conversación se ha resumido sola para que siga costando poco. El narrador continúa con este resumen:\n\n' + summary, ...cost });
  else ai.chat = summary ? [{ kind: 'evento', text: 'Nueva conversación. Resumen de lo anterior:\n\n' + summary, ...cost }] : [];
  ai.summary = summary;
  if (summary) ai.messages.push({ role: 'user', content: [{ type: 'text', text: aiContext() }, { type: 'text', text: `Seguimos una partida empezada. Resumen de lo jugado:\n\n${summary}\n\nRetoma desde aquí cuando te hablen.` }] }, { role: 'assistant', content: [{ type: 'text', text: 'Entendido: retomo la partida desde ese punto.' }] });
  commit();
}

/* ---------- Voz ---------- */

const aiPlain = t => t.replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/^#+\s*/gm, '');
function aiSpeak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(aiPlain(text));
  u.lang = 'es-ES';
  const v = speechSynthesis.getVoices().find(x => x.lang.startsWith('es'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
let aiRec = null;
function aiListen() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Este navegador no permite dictar.', true);
  if (aiRec) { aiRec.stop(); return; }
  aiRec = new SR();
  aiRec.lang = 'es-ES';
  aiRec.onresult = e => { aiDraft = (aiDraft ? aiDraft + ' ' : '') + e.results[0][0].transcript; const t = $('#ai-in'); if (t) t.value = aiDraft; };
  aiRec.onend = () => { aiRec = null; renderAiPanel(); };
  aiRec.start();
  renderAiPanel();
}

/* ---------- Lo que hace el narrador, visto en el mapa ---------- */

let aiFx = null;   // zonas que acaba de cambiar: { board, rects: [{x, y, w, h, gone}], at, focus }
const AI_FX_MS = 3500;

/* Si la acción ha borrado un escenario, la acción guarda cuál para ofrecer «Recuperar». */
function aiTakeTrash(act) {
  if (aiTrashLast) act.trash = aiTrashLast;
  aiTrashLast = null;
}
/* Devuelve un escenario borrado por el narrador a su sitio. Los personajes que ya estén en otro mapa se quedan allí. */
function aiRestoreBoard(id) {
  const t = aiTrash.get(id);
  if (!t) return toast('Ese escenario ya no se puede recuperar (solo durante esta sesión).', true);
  aiTrash.delete(id);
  const onMap = new Set(state.boards.flatMap(x => x.tokens.filter(k => k.charId).map(k => k.charId)));
  t.board.tokens = t.board.tokens.filter(k => !k.charId || !onMap.has(k.charId));
  state.boards.splice(Math.min(t.index, state.boards.length), 0, t.board);
  state.activeBoard = t.board.id;
  pendingFit = true;
  addLog(`Escenario «${t.board.name}» recuperado`);
  commit();
}

/* Aplica una herramienta y marca en el mapa lo que ha cambiado (fichas nuevas, movidas, ocultadas,
   quitadas y suelo pintado), para que parpadee y la vista lo siga. */
function aiApplyShown(name, inp) {
  const b0 = activeBoard();
  const before = { board: b0.id, toks: new Map(b0.tokens.map(t => [t.id, { x: t.x, y: t.y, w: tW(t), h: tH(t), hidden: !!t.hidden }])), paint: { ...(b0.paint || {}) } };
  const res = aiApply(name, inp);
  const b = activeBoard();
  if (b.id !== before.board) return res;
  let rects = [];
  for (const t of b.tokens) {
    const o = before.toks.get(t.id);
    if (!o || o.x !== t.x || o.y !== t.y || o.hidden !== !!t.hidden) rects.push({ x: t.x, y: t.y, w: tW(t), h: tH(t) });
  }
  const now = new Set(b.tokens.map(t => t.id));
  for (const [id, o] of before.toks) if (!now.has(id)) rects.push({ ...o, gone: true });
  const paint = b.paint || {}, cells = Object.keys({ ...before.paint, ...paint }).filter(k => before.paint[k] !== paint[k]).map(k => k.split(',').map(Number));
  if (cells.length) rects.push(aiBox(cells.map(([x, y]) => ({ x, y, w: 1, h: 1 }))));
  // Una sala son muchas piezas: se marca el conjunto
  if (rects.length > 6) rects = [aiBox(rects)];
  if (rects.length) {
    if (!aiFx || aiFx.board !== b.id || Date.now() - aiFx.at > AI_FX_MS) aiFx = { board: b.id, rects: [] };
    aiFx.rects.push(...rects);
    aiFx.at = Date.now();
    aiFx.focus = true;
  }
  return res;
}

const aiBox = rs => {
  const x = Math.min(...rs.map(r => r.x)), y = Math.min(...rs.map(r => r.y));
  return { x, y, w: Math.max(...rs.map(r => r.x + r.w)) - x, h: Math.max(...rs.map(r => r.y + r.h)) - y };
};

/* Con el mapa ampliado, lleva la vista a lo último que ha cambiado si no está a la vista. */
function aiFocusFx() {
  if (!aiFx?.focus || aiFx.board !== state.activeBoard) return;
  aiFx.focus = false;
  const box = aiBox(aiFx.rects);
  requestAnimationFrame(() => {
    const wrap = $('#board-wrap');
    if (!wrap || (state.ui.zoomMul || 1) <= 1) return;
    const cell = cellSize(), cx = (box.x + box.w / 2) * cell, cy = (box.y + box.h / 2) * cell;
    const inX = view.x + box.x * cell >= 0 && view.x + (box.x + box.w) * cell <= wrap.clientWidth;
    const inY = view.y + box.y * cell >= 0 && view.y + (box.y + box.h) * cell <= wrap.clientHeight;
    if (inX && inY) return;
    view = { x: wrap.clientWidth / 2 - cx, y: wrap.clientHeight / 2 - cy };
    applyView();
  });
}

/* Selecciona una ficha nombrada en el chat, la hace parpadear y la centra si hace falta. */
function aiFocusToken(id) {
  const b = activeBoard(), t = b.tokens.find(x => x.id === id);
  if (!t) return toast('Esa ficha ya no está en este escenario.');
  multi.clear();
  selectedToken = id;
  aiFx = { board: b.id, rects: [{ x: t.x, y: t.y, w: tW(t), h: tH(t) }], at: Date.now(), focus: true };
  renderMesa();
  aiFocusFx();
}

/* Dónde va en el mapa una propuesta del narrador (modo asistente): casilla de destino y, al mover,
   quitar u ocultar, la ficha afectada. */
function aiGhostOf(b, a) {
  const i = a.input || {}, onMap = ['colocar', 'crear_amenaza', 'mover', 'construir', 'niebla', 'personaje', 'gestionar_amenaza'];
  // Lo que ocurre en otro escenario no se dibuja en este
  const other = i.escenario && aiFind(state.boards, i.escenario, x => x.name);
  const tok = ['mover', 'quitar', 'visibilidad'].includes(a.name) ? aiToken(b, i.ficha) : null;
  const dest = (!other || other === b) && onMap.includes(a.name) && Number.isInteger(i.x) && Number.isInteger(i.y) ? { x: i.x, y: i.y, w: i.ancho || 1, h: i.alto || 1 } : null;
  if (!dest && !tok) return null;
  return { dest, from: tok ? { x: tok.x, y: tok.y, w: tW(tok), h: tH(tok) } : null };
}

/* Capa del narrador en el tablero: propuestas fantasma con ✓/✕, lo que acaba de cambiar,
   la tirada pendiente junto a la ficha y el último resultado sobre ella. */
function aiBoardHTML(b, cell) {
  if (!state.ai) return '';
  const px = r => `left:${r.x * cell}px;top:${r.y * cell}px;width:${r.w * cell}px;height:${r.h * cell}px`;
  const mid = r => [(r.x + r.w / 2) * cell, (r.y + r.h / 2) * cell];
  let h = '', lines = '';
  if (state.ui.ai) {
    for (const e of state.ai.chat.slice(-30)) for (const a of e.actions || []) {
      if (a.status !== 'propuesta') continue;
      const g = aiGhostOf(b, a);
      if (!g) continue;
      if (g.from) h += `<div class="ai-ghost from" style="${px(g.from)}"></div>`;
      if (g.from && g.dest) { const [x1, y1] = mid(g.from), [x2, y2] = mid(g.dest); lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#ai-arrow)"/>`; }
      // Etiqueta con ✓/✕ encima de la casilla (debajo si está arriba del todo), sin salirse por los lados
      const at = g.dest || g.from, below = at.y * cell < 36, half = Math.min(130, b.cols * cell / 2);
      if (g.dest) h += `<div class="ai-ghost" style="${px(at)}"></div>`;
      h += `<span class="ai-ghost-tag" style="left:${clamp(mid(at)[0], half, b.cols * cell - half)}px;top:${(below ? at.y + at.h : at.y) * cell}px;transform:translate(-50%, ${below ? '4px' : 'calc(-100% - 4px)'})">
        <span>${esc(a.label)}</span><button class="btn tiny" data-ai-ok="${a.id}" title="Aplicar">✓</button><button class="btn ghost tiny" data-ai-no="${a.id}" title="Descartar">✕</button></span>`;
    }
  }
  if (lines) h = `<svg class="ai-ghost-lines" width="${b.cols * cell}" height="${b.rows * cell}"><defs><marker id="ai-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>${lines}</svg>` + h;
  const age = aiFx ? Date.now() - aiFx.at : 1e9;
  if (aiFx && aiFx.board === b.id && age < AI_FX_MS) h += aiFx.rects.map(r => `<div class="ai-fx ${r.gone ? 'gone' : ''}" style="${px(r)};animation-delay:-${age}ms"></div>`).join('');
  if (!state.ui.ai) return h;
  const at = id => b.tokens.find(t => t.charId === id);
  const r = aiPendingRoll(), t = r && at(r.charId);
  if (t) {
    // Centrada bajo la ficha (o encima, si está en el borde de abajo) sin salirse del tablero por los lados
    const s = t.size || 1, below = (t.y + s) * cell + 56 < b.rows * cell, half = Math.min(120, b.cols * cell / 2);
    h += aiRollCardHTML(r, `left:${clamp((t.x + s / 2) * cell, half, b.cols * cell - half)}px;top:${(below ? t.y + s : t.y) * cell}px;transform:translate(-50%, ${below ? '6px' : 'calc(-100% - 6px)'})`);
  }
  const last = state.ai.lastRoll, lt = last && at(last.charId), lage = last ? Date.now() - last.at : 1e9;
  if (lt && lage < 8000) {
    const s = lt.size || 1;
    h += `<div class="ai-roll-res ${last.band}" style="left:${(lt.x + s / 2) * cell}px;top:${lt.y * cell}px;animation-delay:-${lage}ms">${last.total} · ${esc(BANDS[last.band].label)}</div>`;
  }
  return h;
}

/* Nombres del chat que son fichas del mapa (personajes, también por su nombre de pila, y PNJ):
   devuelve una función que los convierte en enlaces que seleccionan la ficha. */
function aiNameLinker() {
  const b = activeBoard(), ids = new Map();
  const add = (n, id) => { if (n && n.length >= 3 && !ids.has(n)) ids.set(n, id); };
  for (const t of b.tokens) add(t.charId ? charById(t.charId)?.name : t.kind === 'npc' ? t.label : '', t.id);
  for (const t of b.tokens) if (t.charId) add(charById(t.charId)?.name.split(/\s+/)[0], t.id);
  if (!ids.size) return html => html;
  const byEsc = new Map([...ids].map(([n, id]) => [esc(n), id]));
  const alts = [...byEsc.keys()].sort((x, y) => y.length - x.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(?<![\\p{L}\\d])(${alts.join('|')})(?![\\p{L}\\d])`, 'gu');
  return html => html.replace(re, m => `<button class="ai-name" data-ai-focus="${byEsc.get(m)}" title="Ver en el mapa">${m}</button>`);
}

/* Con el cuadro del chat activo, tocar una ficha escribe su nombre («@Guardia») en lugar de moverla. */
function aiMention(e) {
  const ta = $('#ai-in'), el = e.target.closest('[data-token]');
  if (!ta || document.activeElement !== ta || !el) return false;
  const t = activeBoard().tokens.find(x => x.id === el.dataset.token);
  const name = t && (t.charId ? charById(t.charId)?.name : t.label);
  if (!name) return false;
  e.preventDefault();
  const at = ta.selectionStart ?? ta.value.length, pre = ta.value.slice(0, at), tag = `${pre && !/\s$/.test(pre) ? ' ' : ''}@${name} `;
  ta.value = pre + tag + ta.value.slice(ta.selectionEnd ?? at);
  aiDraft = ta.value;
  const pos = at + tag.length;
  setTimeout(() => { ta.focus(); ta.setSelectionRange(pos, pos); });
  return true;
}

/* ---------- Narrador en la mesa: franja bajo el tablero (Mesa → 🎭) ---------- */

function aiMarkdown(t) {
  return esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*([^*\n]+)\*(?=\W|$)/g, '$1<i>$2</i>')
    .split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
}

/* Miniatura de la imagen de escena que dibuja el narrador, para verla antes de aplicarla. */
const aiImgCache = new Map();
function aiActImg(a) {
  if (a.name !== 'escenario' || a.input?.accion !== 'imagen' || !a.input.svg) return '';
  if (!aiImgCache.has(a.id)) { try { aiImgCache.set(a.id, aiSvgImage(a.input.svg).url); } catch { aiImgCache.set(a.id, ''); } }
  const url = aiImgCache.get(a.id);
  return url ? `<img class="ai-act-img" src="${url}" alt="${esc(a.input.descripcion || 'Imagen de la escena')}">` : '';
}

function aiEntryHTML(e, link = h => h) {
  const cost = aiCostLine(e.cost);
  if (e.kind === 'evento') return `<div class="ai-msg ai-ev">${link(aiMarkdown(e.text))}${cost}${e.ask && aiCfg().mode === 'asistente' ? `<button class="btn ghost tiny" data-ai-quick="Sugiere consecuencias para esta tirada (2–3 opciones) y qué Reloj avanzar si procede.">🎭 Sugerir consecuencias</button>` : ''}</div>`;
  if (e.kind === 'ia') return `<div class="ai-msg ai-ia">${link(aiMarkdown(e.text))}
    ${(e.actions || []).map(a => `<div class="ai-act ${a.status}"><span>${esc(a.label)}</span>${aiActImg(a)}
      ${a.status === 'propuesta' ? `<button class="btn tiny" data-ai-ok="${a.id}">✓ Aplicar</button><button class="btn ghost tiny" data-ai-no="${a.id}">✕</button>`
        : `<small>${a.status === 'hecha' ? '✓' : a.status === 'descartada' ? 'descartada' : '⚠️ ' + esc(a.result || '')}</small>`}${a.trash && aiTrash.has(a.trash) ? `<button class="btn ghost tiny" data-ai-restore="${a.trash}" title="Volver a poner el escenario borrado">↶ Recuperar</button>` : ''}</div>`).join('')}
    ${cost}
    ${e.text && !e.text.startsWith('⚠️') ? `<div class="ai-tools"><button class="icon-btn" data-ai-say="${esc(aiPlain(e.text).slice(0, 600))}" title="Leer en voz alta">🔊</button><button class="icon-btn" data-ai-caption="${esc(aiPlain(e.text).slice(0, 600))}" title="Mostrar en la vista de jugadores">📺</button></div>` : ''}</div>`;
  return `<div class="ai-msg ai-pj"><b>${esc(e.who || 'Mesa')}</b> ${aiMarkdown(e.text)}</div>`;
}

const AI_QUICK = {
  asistente: [['Preparar partida', 'Vamos a empezar una partida y yo dirijo. Prepárame el arranque siguiendo lo que hemos pedido para esta partida: en pocas líneas, la situación inicial, el gancho, qué está en juego y 2–3 PNJ o amenazas, y lo primero que puedo leer a los jugadores. Monta con herramientas la primera escena (y su imagen si encaja), los Relojes y las amenazas que hagan falta.'], ['Describe la escena', 'Describe la escena actual en 3–4 frases evocadoras, apoyándote en lo que hay en el mapa.'], ['Complicación 7–9', 'Dame 3 complicaciones posibles para un 7–9 en esta situación.'], ['Voz de PNJ', 'Interpreta al PNJ más relevante de la escena: qué dice y qué quiere.'], ['Ideas', 'Dame 3 ideas para lo que puede pasar ahora: un giro, una pista y un peligro.']],
  dj: [['Empezar', 'Empieza la partida: presenta la situación inicial a los personajes y pregúntales qué hacen.'], ['Continuar', 'Continúa la escena.'], ['¿Dónde estamos?', 'Recuérdanos brevemente dónde estamos, qué sabemos y qué está en juego.']],
};

/* Tirada que ha pedido el narrador y que aún no se ha fijado (o null si el personaje ya no existe). */
const aiPendingRoll = () => { const r = state.ai?.roll; return r && charById(r.charId) ? r : null; };

/* Tarjeta «🎲 Tirar» de la tirada pedida: junto a la ficha en el mapa o, si no está, en la franja. */
function aiRollCardHTML(r, style = '') {
  const c = charById(r.charId);
  return `<div class="ai-roll" style="--c:${esc(c.color)};${style}">
    <span><b>${esc(c.name)}</b> · ${esc(ATTR[r.attr]?.name || r.attr)}${r.aspect ? ` + «${esc(r.aspect)}»` : ''}<small>${esc(r.motivo || '')}</small></span>
    <button class="btn tiny" data-ai-roll title="Tirar 2d6 con lo que pide el narrador">🎲 Tirar</button>
  </div>`;
}

/* Franja del narrador bajo el tablero: plegada muestra lo último; desplegada, toda la conversación. */
function aiDockHTML() {
  if (!state.ui.ai) return '';
  const cfg = aiCfg(), ai = aiState(), full = !!state.ui.aiFull;
  const head = `<div class="ai-dock-head" title="Desliza hacia arriba o abajo (o toca) para desplegar o plegar">
      <b>🎭 <span class="ai-title">Narrador</span></b>
      ${aiKey() ? `<div class="seg ai-mode"><button class="${cfg.mode === 'asistente' ? 'active' : ''}" data-ai-mode="asistente" title="Ayuda a un DJ humano${cfg.auto ? '' : ': propone, no aplica'}">Asistente</button><button class="${cfg.mode === 'dj' ? 'active' : ''}" data-ai-mode="dj" title="La IA dirige la partida">DJ</button></div>` : ''}
      <span class="grow"></span>
      ${aiKey() ? aiCostHTML() : ''}
      ${full && aiKey() ? `<button class="icon-btn" data-ai-reset title="Nueva conversación (con un resumen de la anterior)">🧹</button>` : ''}
      <button class="icon-btn" data-options title="Opciones del narrador">⚙️</button>
      <button class="icon-btn" data-ai-full title="${full ? 'Plegar: ver solo lo último' : 'Desplegar toda la conversación'}" aria-expanded="${full}">${full ? '▼' : '▲'}</button>
      <button class="icon-btn" data-ai-dock title="Cerrar el narrador">×</button>
    </div>`;
  if (!aiKey()) return `<section class="ai-dock" id="ai-dock">${head}
    <p class="muted ai-nokey">Un narrador con Claude que te ayuda a dirigir (asistente del DJ) o dirige la partida él solo (DJ completo). Necesita tu clave de la API de Anthropic, que se guarda solo en este navegador.
      <button class="btn tiny" data-options>⚙️ Configurar</button></p></section>`;
  // Plegada: solo la última respuesta del narrador (o lo que está llegando) y lo que haya detrás de ella
  const lastIa = ai.chat.map(e => e.kind).lastIndexOf('ia');
  const shown = full ? ai.chat : aiLive ? [] : ai.chat.slice(Math.max(0, lastIa));
  const r = aiPendingRoll(), onMap = r && activeBoard().tokens.some(t => t.charId === r.charId);
  const speakers = [['', cfg.mode === 'dj' ? 'Mesa' : 'DJ'], ...state.characters.map(c => [c.id, c.name])];
  const link = aiNameLinker();
  return `<section class="ai-dock ${full ? 'full' : ''}" id="ai-dock">${head}
    <div class="ai-log" id="ai-log">${shown.map(e => aiEntryHTML(e, link)).join('') || (aiLive ? '' : `<p class="muted">${cfg.mode === 'dj' ? 'Pulsa «Empezar» o escribe qué hacéis. El narrador pedirá tiradas y aplicará consecuencias en la mesa.' : `Pulsa «Preparar partida» para que te prepare el arranque (escena, Relojes, amenazas) o pregunta lo que necesites: describir, complicar, dar voz a un PNJ… ${cfg.auto ? 'Sus cambios en la mesa se aplican al momento.' : 'Sus acciones en la mesa llegan como propuestas.'}`}</p>
      <label class="ai-post">🎬 ¿Qué partida queréis? <small class="muted">(opcional; también en ⚙️ Opciones)</small>
        <textarea id="ai-post" rows="2" placeholder="${esc(AI_POST_HINT)}">${esc(cfg.post)}</textarea></label>`)}
      ${aiLive ? `<div class="ai-msg ai-ia live"><div id="ai-live">${aiMarkdown(aiLive.text)}</div><small class="muted" id="ai-status">${esc(aiLive.status)}</small></div>` : ''}
    </div>
    ${r && !onMap ? aiRollCardHTML(r) : ''}
    <div class="ai-quick ${ai.chat.length ? 'has-chat' : ''}">${AI_QUICK[cfg.mode === 'dj' ? 'dj' : 'asistente'].map(([l, p]) => `<button class="chip" data-ai-quick="${esc(p)}">${l}</button>`).join('')}</div>
    <div class="ai-compose">
      <select id="ai-who" aria-label="Quién habla" title="Quién habla (también se elige tocando su retrato arriba)">${speakers.map(([id, n]) => `<option value="${id}" ${id === aiSpeaker ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <textarea id="ai-in" rows="1" placeholder="${cfg.mode === 'dj' ? 'Qué hacéis…' : 'Pregunta o pide algo…'}" title="Intro envía; Mayús+Intro, otra línea. Con el cuadro activo, toca una ficha del mapa para nombrarla." aria-label="Mensaje">${esc(aiDraft)}</textarea>
      ${window.SpeechRecognition || window.webkitSpeechRecognition ? `<button class="icon-btn ${aiRec ? 'active' : ''}" data-ai-mic title="Dictar">🎤</button>` : ''}
      ${aiAbort ? '<button class="btn danger tiny" data-ai-stop>■</button>' : '<button class="btn tiny" data-ai-send title="Enviar (Intro; Mayús+Intro para otra línea)">➤</button>'}
    </div>
    ${full ? aiCostFootHTML() : ''}
  </section>`;
}

/* Repinta solo la franja (si está abierta) y la capa del tablero, sin tocar el resto de la mesa. */
function renderAiPanel() {
  const d = $('#ai-dock');
  if (state.tab !== 'mesa' || !d) return;
  const focus = document.activeElement?.id === 'ai-in';
  d.outerHTML = aiDockHTML();
  if (focus) $('#ai-in')?.focus();
  aiScroll();
}
function paintLive() {
  const l = $('#ai-live'), s = $('#ai-status');
  if (!l) return renderAiPanel();
  l.innerHTML = aiMarkdown(aiLive.text);
  if (s) s.textContent = aiLive.status;
  aiScroll();
}
const aiScroll = () => requestAnimationFrame(() => { const l = $('#ai-log'); if (l) l.scrollTop = l.scrollHeight; });

/* Cabecera de la franja: deslizar hacia arriba la despliega, hacia abajo la pliega; tocarla, alterna. */
let aiSwipe = null;
function onAiPointer(e) {
  if (e.type === 'pointerdown') {
    const head = e.target.closest('.ai-dock-head');
    aiSwipe = head && !e.target.closest('button, select, input') ? { y: e.clientY } : null;
    return;
  }
  if (!aiSwipe) return;
  const dy = e.clientY - aiSwipe.y;
  aiSwipe = null;
  if (e.type === 'pointercancel') return;
  const full = Math.abs(dy) < 12 ? !state.ui.aiFull : dy < 0;
  if (full === !!state.ui.aiFull) return;
  state.ui.aiFull = full;
  save();
  renderAiPanel();
}

/* Abre o cierra la franja del narrador en la mesa. */
function setAiDock(on) {
  state.ui.ai = on;
  if (on) state.tab = 'mesa';
  commit();
  if (on) requestAnimationFrame(() => $('#ai-in')?.focus({ preventScroll: true }));
}

/* Lanza la tirada pedida por el narrador con lo que pidió (el DJ aún puede tocar el panel de dados). */
function aiRollNow() {
  const r = aiPendingRoll();
  if (!r) return;
  const c = charById(r.charId);
  const asp = r.aspect ? c.aspects.findIndex(a => a === r.aspect) : -1;
  state.roller = { ...state.roller, charId: c.id, attr: r.attr, aspect: asp >= 0 ? String(asp) : '', estados: [], mod: 0 };
  doRoll();
}

function onAiClick(e) {
  const t = e.target.closest('button');
  if (!t) return false;
  const d = t.dataset;
  if (d.aiDock !== undefined) setAiDock(!state.ui.ai);
  else if (d.aiFull !== undefined) { state.ui.aiFull = !state.ui.aiFull; save(); renderAiPanel(); }
  else if (d.aiRoll !== undefined) aiRollNow();
  else if (d.aiFocus) aiFocusToken(d.aiFocus);
  else if (d.aiSend !== undefined) {
    const text = ($('#ai-in')?.value || aiDraft).trim();
    if (!text) return true;
    const c = charById(aiSpeaker);
    aiDraft = '';
    aiSend(text, { who: c ? c.name : aiCfg().mode === 'dj' ? '' : 'DJ' });
  } else if (d.aiQuick !== undefined) aiSend(d.aiQuick, { who: aiCfg().mode === 'dj' ? '' : 'DJ' });
  else if (d.aiStop !== undefined) aiAbort?.abort();
  else if (d.aiMode) { state.aiCfg = { ...aiCfg(), mode: d.aiMode }; commit(); }
  else if (d.aiOk) aiResolve(d.aiOk, true);
  else if (d.aiNo) aiResolve(d.aiNo, false);
  else if (d.aiSay !== undefined) aiSpeak(d.aiSay);
  else if (d.aiCaption !== undefined) { aiState().caption = { text: d.aiCaption, at: Date.now() }; save(); toast('Mostrado en la vista de jugadores.'); }
  else if (d.aiMic !== undefined) aiListen();
  else if (d.aiRestore) aiRestoreBoard(d.aiRestore);
  else if (d.aiCostReset !== undefined) aiCostReset();
  else if (d.aiCsv !== undefined) aiExportCsv();
  else if (d.aiReset !== undefined) {
    choiceBox('¿Empezar una conversación nueva con el narrador?', [['sum', 'Sí, con un resumen de lo jugado'], ['clean', 'Sí, desde cero', 'ghost']])
      .then(v => v && aiReset(v === 'sum'));
  } else return false;
  return true;
}

/* ---------- ⚙️ Opciones ---------- */

function openOptions() {
  const dlg = $('#options-dialog'), cfg = aiCfg(), key = aiKey();
  dlg.innerHTML = `<form method="dialog" class="stack options">
    <div class="row between"><h2>⚙️ Opciones</h2><button class="icon-btn" value="" title="Cerrar">×</button></div>
    <section class="stack">
      <div class="sec-title">🎭 Narrador IA (Claude)</div>
      <label>Clave de la API de Anthropic
        <span class="row"><input type="password" id="op-key" class="grow" value="${esc(key)}" placeholder="sk-ant-…" autocomplete="off" spellcheck="false">
        <button type="button" class="icon-btn" data-op="show" title="Mostrar u ocultar">👁</button></span></label>
      <small class="muted">Se crea en <b>console.anthropic.com</b> → API Keys. Se guarda <b>solo en este navegador</b> (no va en las partidas exportadas) y se envía únicamente a la API de Anthropic. El uso se paga en tu cuenta. Usa una clave propia de esta web y bórrala aquí si usas un equipo compartido.</small>
      <div class="row"><button type="button" class="btn ghost tiny" data-op="test">Probar la clave</button>${key ? '<button type="button" class="btn ghost danger tiny" data-op="forget">Borrar la clave</button>' : ''}<small id="op-test" class="muted"></small></div>
      <small class="muted">Modelo: <b>Claude Haiku 5.5</b>, el más económico, sin razonamiento extendido. Las conversaciones largas se resumen solas para que cada petición siga en la tarifa barata.</small>
      <div class="sec-title">💰 Coste de la sesión</div>
      <div id="op-cost">${aiCostTableHTML()}</div>
      <small class="muted">Se calcula al momento con el uso que devuelve la API y las tarifas de Claude Haiku 5.5. Es una <b>estimación en dólares, sin IVA</b>, de lo pedido desde este navegador: la cifra oficial es la de la <b>Console de Anthropic</b>, que tarda un rato en actualizarse.</small>
      <div class="row"><button type="button" class="btn ghost tiny" data-op="cost-reset">Poner a cero</button><button type="button" class="btn ghost tiny" data-op="csv">⬇ Exportar costes (CSV)</button></div>
      <label>Límite por sesión ($) <input type="number" id="op-budget" min="0" step="0.01" inputmode="decimal" value="${cfg.budget || ''}" placeholder="Sin límite"></label>
      <small class="muted">Opcional. Avisa al llegar al 80 % y, desde el 100 %, pide confirmación antes de cada nueva petición.</small>
      <label class="inline"><input type="checkbox" id="op-costlog" ${cfg.costLog ? 'checked' : ''}> Mostrar coste en el registro</label>
      <div class="sec-title">🖼 Imágenes de escena</div>
      <div class="seg"><button type="button" class="${cfg.img !== 'google' ? 'active' : ''}" data-op-img="svg">Dibujo de Claude (SVG)</button><button type="button" class="${cfg.img === 'google' ? 'active' : ''}" data-op-img="google">Imagen realista (Google)</button></div>
      ${cfg.img === 'google' ? `<label>Clave de la API de Gemini (Google)
        <span class="row"><input type="password" id="op-imgkey" class="grow" value="${esc(imgKey())}" placeholder="AIza…" autocomplete="off" spellcheck="false">
        <button type="button" class="icon-btn" data-op="imgshow" title="Mostrar u ocultar">👁</button></span></label>
      <small class="muted">Se crea en <b>aistudio.google.com</b> → Get API key. La generación de imágenes no entra en el nivel gratuito: hay que activar la facturación en el proyecto de Google. Se guarda <b>solo en este navegador</b> y se envía únicamente a Google.${imgKey() ? '' : ' <b>Sin clave, el narrador sigue dibujando en SVG.</b>'}</small>
      ${imgKey() ? '<div class="row"><button type="button" class="btn ghost danger tiny" data-op="imgforget">Borrar la clave de Google</button></div>' : ''}
      <label>Modelo <select id="op-imgmodel">${Object.entries(IMG_MODELS).map(([k, [n, c]]) => `<option value="${k}" ${k === aiImgModel() ? 'selected' : ''}>${n} · ≈${aiUsd(c)}/imagen</option>`).join('')}</select></label>
      <small class="muted">El narrador describe el lugar y Google genera un mapa visto desde arriba, que se pone en lugar del mapa del escenario. Precio orientativo por imagen, sin IVA; la cifra oficial es la de Google. Las imágenes llevan la marca de agua invisible SynthID.</small>`
      : '<small class="muted">El narrador dibuja la escena con formas sencillas. No necesita otra clave y cuesta muy poco (salida de Claude).</small>'}
      <div class="sec-title">Cómo se juega</div>
      <div class="seg"><button type="button" class="${cfg.mode === 'asistente' ? 'active' : ''}" data-op-mode="asistente">Asistente del DJ</button><button type="button" class="${cfg.mode === 'dj' ? 'active' : ''}" data-op-mode="dj">DJ completo</button></div>
      <small class="muted">Asistente: un DJ humano dirige y la IA describe, propone y da voz a PNJ; DJ completo: la IA narra, pide tiradas y aplica consecuencias.</small>
      <label class="inline"><input type="checkbox" id="op-auto" ${cfg.auto ? 'checked' : ''}> En modo asistente, aplicar sus cambios en la mesa sin pedir permiso</label>
      <small class="muted">Escenarios, fichas, mapas, imágenes, Relojes, amenazas… se aplican al momento (puedes deshacer). Sin marcar, llegan como propuestas con ✓/✕. Borrar un personaje lo confirmas siempre tú.</small>
      <div class="seg"><button type="button" class="${cfg.players === 'solo' ? 'active' : ''}" data-op-players="solo">En solitario</button><button type="button" class="${cfg.players === 'grupo' ? 'active' : ''}" data-op-players="grupo">Grupo en la mesa</button></div>
      <small class="muted">En grupo, el narrador reparte el protagonismo y cada mensaje lleva el nombre de quien habla.</small>
      <label>Qué partida queréis (post-prompt) <textarea id="op-post" rows="3" placeholder="${esc(AI_POST_HINT)}">${esc(cfg.post)}</textarea></label>
      <small class="muted">Se añade a la guía del narrador (<code>prompts/narrador.md</code>${aiGuideFrom ? `, cargada desde ${esc(aiGuideFrom)}` : ''}): tipo de aventura, tono, ritmo, temas… Vale para esta partida y se aplica desde el siguiente mensaje.</small>
      <label>Límites y tono <textarea id="op-limits" rows="2" placeholder="Ej.: violencia moderada, sin terror explícito, tono pulp…">${esc(cfg.limits)}</textarea></label>
      <label class="inline"><input type="checkbox" id="op-voice" ${cfg.voice ? 'checked' : ''}> Leer en voz alta las respuestas</label>
      <label class="inline"><input type="checkbox" id="op-caption" ${cfg.caption ? 'checked' : ''}> En modo DJ completo, mostrar la narración en la vista de jugadores</label>
    </section>
    <div class="row between"><small class="muted">Los cambios se guardan al momento.</small><button class="btn" value="">Hecho</button></div>
  </form>`;
  dlg.showModal();
}

function onOptionsEvent(e) {
  const t = e.target, cfg = aiCfg();
  const set = patch => { state.aiCfg = { ...cfg, ...patch }; save(); if (state.tab === 'mesa') renderMesa(); };
  if (e.type === 'click') {
    const b = t.closest('button');
    if (!b) return;
    if (b.dataset.opMode) { set({ mode: b.dataset.opMode }); openOptions(); }
    else if (b.dataset.opImg) { set({ img: b.dataset.opImg }); openOptions(); }
    else if (b.dataset.op === 'imgshow') { const i = $('#op-imgkey'); i.type = i.type === 'password' ? 'text' : 'password'; }
    else if (b.dataset.op === 'imgforget') { setImgKey(''); openOptions(); toast('Clave de Google borrada de este navegador.'); }
    else if (b.dataset.opPlayers) { set({ players: b.dataset.opPlayers }); openOptions(); }
    else if (b.dataset.op === 'show') { const i = $('#op-key'); i.type = i.type === 'password' ? 'text' : 'password'; }
    else if (b.dataset.op === 'forget') { setAiKey(''); openOptions(); renderMesa(); toast('Clave borrada de este navegador.'); }
    else if (b.dataset.op === 'test') aiTestKey();
    else if (b.dataset.op === 'cost-reset') aiCostReset();
    else if (b.dataset.op === 'csv') aiExportCsv();
    return;
  }
  if (t.id === 'op-key') { setAiKey(t.value.trim()); if (state.tab === 'mesa') renderMesa(); }
  else if (t.id === 'op-imgkey') { setImgKey(t.value.trim()); openOptions(); }
  else if (t.id === 'op-imgmodel') set({ imgModel: t.value });
  else if (t.id === 'op-limits') set({ limits: t.value.trim() });
  else if (t.id === 'op-post') set({ post: t.value.trim() });
  else if (t.id === 'op-voice') set({ voice: t.checked });
  else if (t.id === 'op-caption') set({ caption: t.checked });
  else if (t.id === 'op-auto') set({ auto: t.checked });
  else if (t.id === 'op-costlog') set({ costLog: t.checked });
  else if (t.id === 'op-budget') {
    // Un límite nuevo vuelve a avisar al 80 % y al 100 %
    set({ budget: Math.max(0, Number(String(t.value).replace(',', '.')) || 0) });
    aiUsage().warned = 0;
    aiBudgetWarn();
    aiPaintCost();
  }
}

/* Prueba mínima de la clave: una petición corta, sin herramientas. */
async function aiTestKey() {
  const out = $('#op-test'), key = $('#op-key').value.trim();
  if (!key) { out.textContent = 'Escribe la clave primero.'; return; }
  setAiKey(key);
  out.textContent = 'Probando…';
  try {
    const res = await fetch(AI_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': AI_VERSION, 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: AI_MODEL, max_tokens: 16, thinking: { type: 'disabled' }, output_config: { effort: AI_EFFORT }, messages: [{ role: 'user', content: 'Responde solo: OK' }] }),
    });
    if (!res.ok) { const err = new Error((await res.json().catch(() => ({}))).error?.message || res.status); err.status = res.status; throw err; }
    out.textContent = '✓ Funciona.';
  } catch (e) { out.textContent = aiErrorText(e); }
}
