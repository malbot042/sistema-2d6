'use strict';

/* =========================================================
   sw.js — Service worker: la web sin conexión
   ---------------------------------------------------------
   Guarda la web en el navegador para usarla sin red y que se
   pueda instalar como aplicación (con manifest.webmanifest).
   Va en la raíz, no en js/: un service worker solo controla
   las páginas de su carpeta y las de debajo.
   - Lo registra js/app.js como sw.js?v=N, con el número de
     index.html (solo si la web se sirve por http/https).
   - install: guarda la lista ASSETS en la caché «sd2d6-N».
   - activate: borra las cachés de versiones anteriores.
   - fetch: la página, primero de la red (se ve siempre la última
     versión) y si no hay, la guardada; el resto, primero de la
     caché (sus direcciones llevan ?v=N, así que nunca caducan).
   Al subir el ?v= de index.html se instala una versión nueva;
   no hay que tocar este archivo salvo para añadir a ASSETS los
   archivos nuevos que necesite la web.
   ========================================================= */

const VERSION = new URL(location).searchParams.get('v') || '0';
const CACHE = 'sd2d6-' + VERSION;
const V = '?v=' + VERSION;
const THEMES = ['expediente', 'neon', 'holo', 'terminal', 'pergamino', 'grimorio'];
const FONTS = ['bebas-neue-400', 'cinzel-500', 'eb-garamond-400', 'exo-2-400', 'ibm-plex-sans-400', 'orbitron-500', 'share-tech-mono-400', 'special-elite-400', 'vt323-400'];
const ASSETS = [
  './', 'manifest.webmanifest',
  ...['style.css', 'fonts/fonts.css', ...['data', 'portraits', 'layouts', 'pieces', 'manual', 'prompt', 'emojis', 'narrador', 'app'].map(f => `js/${f}.js`), 'prompts/narrador.md'].map(f => f + V),
  ...THEMES.map(t => `themes/${t}.css${V}`),
  ...FONTS.map(f => `fonts/${f}.woff2`),
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('sd2d6-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // La página, primero de la red (para ver siempre la última versión); sin conexión, la guardada
    e.respondWith(fetch(req)
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return res; })
      .catch(() => caches.match('./')));
    return;
  }
  // El resto lleva el número de versión en la dirección: primero lo guardado
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
