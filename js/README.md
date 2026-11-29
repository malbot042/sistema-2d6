# Código JavaScript

La web es **JavaScript sin dependencias ni paso de compilación**: los archivos se cargan tal cual con `<script>` desde `index.html`, de modo que funciona también abriendo el archivo desde el disco. Todo el código está en español, igual que la interfaz.

| Archivo | Líneas aprox. | Qué contiene |
|---|---|---|
| [`js/data.js`](#jsdatajs) | 290 | Reglas como datos: Atributos, Estados, Maniobras, ambientaciones, estilos, pregenerados y aventuras |
| [`js/portraits.js`](#jsportraitsjs) | 190 | Generador de rostros ilustrados en SVG |
| [`js/layouts.js`](#jslayoutsjs) | 170 | Fondos, estilos de suelos y muros, planos de ejemplo y conjuntos |
| [`js/pieces.js`](#jspiecesjs) | 610 | Dibujos de piezas vistas desde arriba, kits de escena y la biblioteca de elementos |
| [`js/manual.js`](#jsmanualjs) | 120 | Manual completo, **generado** desde `docs/manual.md` |
| [`js/prompt.js`](#jspromptjs) | 15 | Copia de la guía del narrador, **generada** desde `prompts/narrador.md` |
| [`js/narrador.js`](#jsnarradorjs) | 820 | Narrador IA con Claude (asistente o DJ completo) y ⚙️ Opciones |
| [`js/app.js`](#jsappjs) | 4500 | La aplicación: estado, vistas, mapa, eventos |
| [`sw.js`](#swjs) (raíz) | 50 | Service worker: uso sin conexión |
| [`tools/screenshots.mjs`](#toolsscreenshotsmjs) | 210 | Capturas de la documentación (Node, fuera de la web) |
| [`tools/build-manual.py`](#herramientas) | 60 | Genera `js/manual.js` (Python) |
| [`tools/build-prompt.py`](#herramientas) | 30 | Genera `js/prompt.js` (Python, sin dependencias) |

---

## Cómo encajan

```
index.html
  ├─ fonts/fonts.css, style.css, themes/<estilo>.css
  └─ <script> en este orden (cada uno usa lo de los anteriores):
       js/data.js        ← sin dependencias
       js/portraits.js   ← sin dependencias
       js/layouts.js     ← usa svgURL (portraits.js)
       js/pieces.js      ← usa svgURL, randomPortrait (portraits.js) y TILE_STYLES (layouts.js)
       js/manual.js      ← sin dependencias
       js/narrador.js    ← solo declara funciones; usa app.js al ejecutarse
       js/app.js         ← usa todo lo anterior; arranca la web
sw.js                    ← lo registra app.js (solo por http/https)
```

- **Sin módulos ni `import`**: cada archivo declara constantes y funciones globales con `'use strict'`. Por eso **el orden de carga importa** y los nombres no deben repetirse entre archivos.
- Todos los recursos llevan `?v=N` (el mismo número en `index.html`). Al publicar cambios hay que subirlo: evita mezclar archivos viejos y nuevos en caché y renueva la copia sin conexión.
- `app.js` lee ese número de su propia URL (`ASSET_V`) para pedir el tema (`themes/<estilo>.css?v=N`) y registrar `sw.js?v=N`.

---

## js/data.js

Las reglas del juego y el contenido, como datos. No tiene lógica.

| Nombre | Contenido |
|---|---|
| `ATTRS`, `ATTR`, `ATTR_MAX` | Los cuatro Atributos (`fue`, `agi`, `int`, `pre`) con nombre, nombre completo y pista, y el máximo |
| `REPARTOS` | Repartos válidos de Atributos al crear personaje |
| `ESTADOS` | Estados con clave y descripción (los nombres visibles dependen de la ambientación) |
| `TONOS` | Ambientaciones (`noir`, `scifi`, `fantasia`): etiqueta, nombres de Estados, estilo por defecto |
| `SKINS` | Los seis estilos visuales y la ambientación de cada uno |
| `MANIOBRA_TIPOS`, `MANIOBRAS`, `M()` | Catálogo de Maniobras especiales y atajo para copiar una por nombre |
| `CLOCK_TYPES` | Tipos de Reloj (amenaza, ruta, investigación…) |
| `BANDS` | Las tres bandas de resultado (10+, 7–9, 6−) con textos |
| `COLORS`, `RANDOM` | Colores de ficha y tablas para personajes aleatorios |
| `P()`, `PREGENS` | Atajo para describir rostros y la lista de personajes pregenerados |
| `ADVENTURES` | Las tres aventuras: personajes, Relojes, amenazas y escenarios (por plano de `LAYOUTS`) |
| `SCENES` | Escenas sueltas que se añaden a una partida |

**Para añadir una aventura**: un objeto más en `ADVENTURES` con `id`, `tono`, `title`, `pcs` (ids de `PREGENS`), `clocks`, `threats` y `boards` (cada uno con `name` y `layout`). Si tiene capítulo en el manual, `manual` apunta a su id en `MANUAL`.

---

## js/portraits.js

Rostros vectoriales generados a partir de una descripción, sin imágenes externas.

| Nombre | Qué hace |
|---|---|
| `PORTRAIT_OPTS` | Opciones del editor: tonos de piel, especies, peinados, colores, ropa, accesorios, fondos, expresiones |
| `TONO_PORTRAIT`, `SPECIES` | Qué es probable en cada ambientación y los rasgos de cada especie (orejas, colmillos…) |
| `shade(hex, amt)` | Aclara u oscurece un color |
| `randomPortrait(tono, species)` | Descripción al azar coherente con la ambientación |
| `portraitSVG(p)` | Dibuja el rostro como SVG |
| `svgURL(svg)` | Convierte un SVG en `data:` URL (lo usan todos los demás archivos) |
| `portraitURL(p)` | `portraitSVG` + `svgURL`, con caché |

Un retrato es un objeto plano (`{ skin, species, hair, hairColor, outfit, outfitColor, acc, bg, eyes, mood }`) que se guarda en la partida; la imagen se genera al vuelo.

---

## js/layouts.js

Todo lo que es «suelo» del mapa y los grupos de elementos.

| Nombre | Qué hace |
|---|---|
| `TINTS`, `tintColor(t)` | Colores de fondo neutros del tablero |
| `TILE_STYLES` | Estilos de suelos, caminos, ríos y muros: nombre y color (el dibujo de cada uno está en `style.css`, clases `.tile-<estilo>`) |
| `LAYOUTS` | Planos de ejemplo: fondo, género y elementos `[id, x, y, ancho, alto, giro]` |
| `thumbURL(spec)` | Miniatura SVG de un plano o tablero (suelos en color y un punto por objeto) |
| `SETS` | Conjuntos predefinidos de la biblioteca (mesa de taberna, campamento, celda…), con el mismo formato que los planos |

**Para añadir un suelo o muro**: entrada en `TILE_STYLES`, su clase `.board .tile-<estilo>` en `style.css` y un elemento con `tile: '<estilo>'` en `ELEMENTS` (`pieces.js`). Si es un muro, añádelo también a `WALL_STYLES` en `app.js`.

---

## js/pieces.js

Dibujos y catálogo de todo lo que se coloca en el mapa.

| Nombre | Qué hace |
|---|---|
| `PIECE_ART` | 167 dibujos SVG vistos desde arriba, en un lienzo 100×100 mirando hacia arriba; reciben `c`, el color del bando |
| `hull()`, `shadowBox()` | Ayudas de dibujo (casco de barco, caja con sombra) |
| `PIECE_NAMES` | Nombre en español de cada dibujo |
| `pieceURL(id, color)` | La pieza como imagen, con caché |
| `KITS`, `unitPortrait()` | Kits del creador de escenas (fantasía, espacio, naval, calles): bandos, unidades y atrezo |
| `GENRES`, `GENRE_TONO` | Géneros de la biblioteca y su ambientación |
| `ELEMENT_CATS`, `ELEMENTS` | **La biblioteca**: 212 elementos con categoría, géneros (`g`) y lo que son (`piece`, `tile` con ancho/alto, `species` para personajes, `size` en casillas, `note` para el texto) |
| `SIDES`, `elementHasSide()`, `elementInGenre()` | Bandos (aliado, enemigo, neutral), qué elementos llevan color de bando y filtro por género |

**Para añadir un elemento**: su dibujo en `PIECE_ART`, el nombre en `PIECE_NAMES` y una línea en `ELEMENTS` (`{ id, cat, g, piece }`). Si debe llevar el color del bando, añade su id a `elementHasSide`.

---

## js/manual.js

`MANUAL`: lista de secciones (`id`, `group`, `title`, `html`, `text` para el buscador) generada desde `docs/manual.md`. **No se edita a mano**: tras cambiar `docs/manual.md`, ejecuta

```
uv run --with markdown-it-py python tools/build-manual.py
```

---

## js/prompt.js

`AI_GUIDE_FALLBACK`: el texto de `prompts/narrador.md` tal cual. **No se edita a mano**: tras cambiar la guía, ejecuta `python3 tools/build-prompt.py`. Solo se usa si la web no puede leer el `.md` (abierta desde el disco, donde el navegador no deja hacer `fetch` de archivos).

---

## js/narrador.js

El narrador IA. Llama a la **API de Claude** (`POST https://api.anthropic.com/v1/messages`) directamente desde el navegador con la clave de quien juega; no hay servidor.

- **Por qué `fetch` y no el SDK oficial**: la web no tiene paso de compilación ni dependencias externas y funciona sin conexión; el SDK habría que empaquetarlo o cargarlo de fuera. Las cabeceras: `x-api-key`, `anthropic-version: 2026-10-21` y `anthropic-dangerous-direct-browser-access: true` (necesaria para llamar desde un navegador).
- **Guía y post-prompt** (`aiLoadGuide`, `aiSystem`): la guía de cómo hacer de DJ o de asistente está en [`prompts/narrador.md`](../prompts/narrador.md), no en el código. `aiSend` la vuelve a leer con `fetch` al empezar cada partida (cuando la conversación está vacía) y `aiRequest` si aún no se ha cargado; sin el `.md`, usa `AI_GUIDE_FALLBACK` (`js/prompt.js`). El comentario `<!-- -->` de cabecera no se envía. El `system` va en este orden: guía, reglas del manual, aventura en juego y, al final, el post-prompt de quien juega (`aiCfg().post`, «Qué partida queréis»), con la caché en el último bloque. Se escribe en ⚙️ Opciones o en la franja antes de empezar (`#ai-post`).
- **Clave**: en `localStorage` (`sd2d6-ia-clave`), aparte del estado de la partida, así no sale al exportar.
- **Petición** (`aiRequest`): para el menor coste, fija y sin opción de cambiarla: `claude-haiku-5-5` (`AI_MODEL`), `thinking: {type: "disabled"}`, esfuerzo `low`, `max_tokens` 8192 (cabe un SVG de escena), streaming SSE y caché de prompt (`cache_control` en el último bloque fijo del `system` y automática en la conversación). Haiku 5.5 no tiene `fallbacks`.
- **Control del coste** (solo mide y muestra; el cuerpo de las peticiones no cambia y las anotaciones de coste del registro, de tipo `gasto`, no entran en el `<contexto>`):
  - **Tarifas**: una sola constante, `AI_PRICE` (Haiku 5.5, $/M: entrada 0,10, salida 0,50, lectura de caché 0,01, escritura 5 min 0,125, escritura 1 h 0,20; con el prompt por encima de `tramo` = 100.000 tokens, todo ×`recargo` = 5).
  - **Petición**: `aiRequest(messages, onText, signal, kind)` con `kind` `turno`, `herramienta` (vueltas tras usar herramientas) o `resumen`. `aiMeter` la sigue en el stream (estimación de la salida en directo, `AI_CHARS_TOKEN`) y al acabar llama a `aiAddUsage` con el `usage` final; `aiUsageCost` reparte la escritura en caché entre 5 min y 1 h (`cache_creation`) y calcula tramo y coste. Si se corta, se cuenta con la salida estimada (`est`). Cada petición deja una fila en `ai.costLog` (hasta 2000).
  - **Interacción** (`aiInteractionStart`/`aiInteractionEnd`): suma las peticiones de un turno de `aiTurn` (con su bucle de herramientas) o del resumen de `aiReset` (interacción propia, tipo `resumen`) y guarda `entry.cost = { tipo, llamadas, tokens: { input, cacheRead, cacheWrite, output }, coste }`. Anota el coste en el registro (`addLog(…, 'gasto')`, si `aiCfg().costLog`) y, por encima de `AI_AVISO` (0,01 $ o 10.000 tokens escritos en caché), avisa con el motivo probable (`aiCostWhy`: primera petición, caché caducada por más de 5 minutos sin hablar, conversación nueva, cambio de la parte fija, tramo caro, muchas vueltas de herramientas, respuesta larga).
  - **Sesión** (`aiUsage`, `aiCostReset`): `ai.usage` con tokens y `costBy` por clase, `cost`, `calls`, `turns` (interacciones) y `warned`. Límite opcional `aiCfg().budget`: `aiBudgetWarn` avisa al 80 % y al 100 %, y `aiCheckBudget` pide confirmación (`choiceBox`) antes de cada petición desde el 100 %; si se rechaza, el turno se detiene sin enviar nada.
  - **Pantalla**: `aiCostHTML` (cabecera: total, interacción en curso y cuenta atrás de la caché, `AI_CACHE_TTL`), `aiCostLine` (bajo cada respuesta), `aiCostFootHTML` (pie de la franja desplegada: sesión, interacciones, media, Poner a cero, CSV), `aiCostTableHTML` (Opciones). `aiPaintCost` los repinta en su sitio; un temporizador mueve la cuenta atrás cada segundo. `aiExportCsv` descarga una fila por petición (`;` y coma decimal).
- **Coste** (`aiWire`, `aiAddUsage`, `AI_RESUMIR`): el bloque `<contexto>` solo se envía en el mensaje actual (en los anteriores se omite, así no se acumula una copia por mensaje; cada mensaje cambia una vez y la caché sigue valiendo para lo anterior). `aiAddUsage` calcula el coste en dólares con la tarifa de Haiku 5.5 (`AI_PRICE`; por encima de 100K tokens de petición es 5 veces más cara) y, si la última petición pasó de 60K tokens, `aiTurn` llama a `aiReset(true, true)`: resume la partida, empieza otra conversación y conserva el chat visible.
- **System** (`aiSystem`): el papel del narrador (`AI_ROLE`), las reglas del manual como texto y, si hay una aventura en juego (`state.adventure`), su guía. Es fijo durante la partida para aprovechar la caché.
- **Contexto** (`aiContext`): en cada mensaje del usuario va un bloque `<contexto>` con modo, jugadores, personajes, Relojes, amenazas, el mapa (piezas con casilla y si están ocultas) y el registro reciente.
- **Herramientas** (`aiTools`, `aiApply`): todo lo que se hace a mano en la mesa salvo tirar dados: `pedir_tirada`, `aplicar_consecuencia`, `reloj`, `crear_amenaza`, `gestionar_amenaza`, `personaje` (crear con hoja completa, editar, colocar, borrar: `aiPersonaje`), `colocar` (elementos, conjuntos, amenazas, emoji), `mover` y `quitar` (también personajes jugadores y entre escenarios: `aiTokenAnywhere`, `aiBoard`), `visibilidad`, `construir` (salas, paredes, suelos, puertas, borrar), `niebla`, `escenario` (ir, generar, crear, renombrar, tamaño, fondo, escala, actualizar varias a la vez, borrar, e `imagen`/`quitar_imagen`: un SVG que dibuja Claude, limpiado por `aiSvgImage` —sin scripts, eventos ni enlaces externos— y puesto de fondo; el mapa anterior queda en `mapPrev`; con «Imagen realista (Google)» en Opciones y clave en `sd2d6-img-clave`, `aiImgGenerate` la pide a la API de Gemini —`/v1beta/interactions`, modelos `IMG_MODELS`— en segundo plano, la pasa a WebP y la pone con `aiSetSceneImage`), `escena`, `anotar`, `estilo`. `escenario` también crea escenas con el creador (`crear_escena`: `newSceneDraft` + `buildScene`) y añade escenas preparadas (`anadir_escena`: `addSceneData`). Se aplican al momento en DJ completo y, en asistente, si `aiCfg().auto` (por defecto; «aplicar sin pedir permiso» en Opciones): `aiAuto`; si no, quedan como propuestas. Borrar personajes queda siempre pendiente de que el DJ lo confirme (`aiNeedsConfirm`); un escenario borrado va a la papelera de la sesión (`aiTrash`, en memoria) y su acción ofrece «↶ Recuperar» (`aiTakeTrash`, `aiRestoreBoard`). Llevan `eager_input_streaming`, así que la entrada se analiza de forma estricta y se valida contra su esquema (`aiValidate`) antes de ejecutarla; si falla, vuelve a Claude como error.
- **Turno** (`aiSend`, `aiTurn`): bucle de hasta 8 vueltas mientras Claude pida herramientas; todas las respuestas a herramientas van juntas en un mensaje. En modo asistente las herramientas (salvo pedir tirada) quedan como propuestas (`aiResolve`).
- **Historial**: solo se añade; al enviarlo se quitan los `<contexto>` antiguos y los bloques de razonamiento de conversaciones anteriores con otros modelos (`aiWire`). Si la respuesta es `refusal`, no se ejecuta nada. **🧹 Nueva** (`aiReset`) empieza otra conversación con un resumen.
- **Tiradas** (`aiOnRoll`): app.js la llama al fijar una tirada; en modo DJ completo se envía sola al narrador.
- **En la mesa**: `aiDockHTML` es la franja bajo el tablero (plegada o desplegada con `state.ui.aiFull`; se abre con `setAiDock`, `state.ui.ai`); `onAiPointer` la despliega o pliega al deslizar o tocar su cabecera; en tableta y móvil, desplegada es una hoja sobre el tablero (solo CSS); `renderAiPanel` la repinta sola y `paintLive` el texto que llega. `aiBoardHTML` pinta en el tablero las propuestas fantasma con ✓/✕ (`aiGhostOf`), lo que acaba de cambiar (`aiApplyShown` compara el mapa antes y después de cada herramienta y guarda las zonas en `aiFx`; `aiFocusFx` lleva la vista allí), la tarjeta de la tirada pedida (`state.ai.roll`, `aiRollCardHTML`, `aiRollNow`) y el resultado sobre la ficha (`state.ai.lastRoll`). `aiNameLinker` enlaza en el chat los nombres de las fichas del mapa (`aiFocusToken`) y `aiMention` escribe «@Nombre» al tocar una ficha con el cuadro activo. `onAiClick`; `openOptions` y `onOptionsEvent` para ⚙️ Opciones. Voz con `speechSynthesis` y dictado con `SpeechRecognition`, si el navegador los tiene.
- **Estado**: `state.aiCfg` (modo, jugadores, voz, rótulo, límites, `post`, `costLog`, `budget`) y `state.ai` (`messages` para la API, `chat` para la pantalla, `usage` con tokens por clase, `costBy`, `cost`, `calls`, `turns` y `warned`, `costLog` (una fila por petición), `lastPrompt`, `lastCallAt`, `lastTurn`, `caption` para la vista de jugadores, `roll` y `lastRoll`).

---

## js/app.js

La aplicación completa. Está ordenado por bloques, señalados con comentarios `/* ---------- Nombre ---------- */`:

| Bloque | Qué hace |
|---|---|
| Utilidades (inicio) | `$`, `$$`, `uid`, `clamp`, `pick`, `shuffle`, `esc` (escapar HTML) |
| **Estado** | `defaultState`, `normalize` (completa partidas antiguas o importadas), `load`, `save` (guardado con retardo y registro de deshacer), `commit` (guardar + pintar). Variables de sesión que no se guardan: selección, herramienta, regla, arrastre… |
| Utilidades de interfaz | `toast`, `choiceBox`, `confirmBox`, `promptBox`, `readImage`, `addAssets` (imágenes propias) |
| Probabilidades | Distribución de 2d6 y porcentajes por banda |
| Relojes · Personajes (lógica) | Dibujo de un Reloj, avanzar, Impulso, Heridas, Estados, reparto válido, pregenerados |
| Tableros | Medidas de las fichas (`tW`, `tH`), capas (`LAYER_RANK`, `stackOrder`, `topZ`), huecos libres, `applyLayout` |
| Aventuras y escenas | Cargar una aventura, añadir escenas y planos |
| Escenas a medida | El creador de escenas (kits, terreno, unidades por bando) |
| Render | `render()` y la barra superior; una función `render<Sección>` por pestaña |
| Tirador | Panel de dados: construir la tirada, tirar, Impulso, fijar y aplicar costes |
| **Mesa** | `renderMesa`, `boardHTML` (tablero, fichas, niebla, regla), `finishBoard` (zoom), franja del mapa, `tokenHTML`, panel lateral (Fichas, Añadir, Mapa, Relojes), biblioteca (`findEl`, favoritos, recientes, emoji) |
| Vista de jugadores | `PLAYER`, `renderPlayer`, `pvSave` (solo posiciones de los personajes) y `applyExternal` (sincronía entre ventanas por el evento `storage`) |
| Niebla de guerra | `fogSVG`, pincel y zonas |
| Mapa: arrastre, zoom, regla… | Puntero unificado (ratón y táctil): `onBoardPointerDown/Move/Up`, pellizco, `setZoom`, `applyView`, colocación con vista previa, `setTool` |
| Selección múltiple y conjuntos | `selectIds`, marco, mover y girar grupos, `makeSet`, `placeSet`, `multiAction` |
| Construir | Salas, paredes, puertas (`toggleDoor`, `cutTile`), pincel y relleno del suelo (`b.paint`), goma |
| Generador de planos | `GEN.mazmorra/taberna/cueva/calle/nave/bosque`, `generateMap` |
| Exportar e importar un mapa | `exportBoard`, `importBoard`, `boardPNG` (lienzo) |
| Menú contextual | Botón derecho / mantener pulsado: una pieza, varias o una casilla |
| Atajos de teclado | `mapKey` |
| Deshacer y rehacer | Instantáneas del tablero activo (`trackUndo`, `undo`) |
| Personajes, Relojes, Amenazas, Reglas, Manual (vistas) | Pantallas de cada pestaña y sus diálogos |
| Direcciones navegables | `#mapa/<escenario>`, `#dados`, `#personajes/<nombre>`, `#reglas/manual/<sección>`…: `routeOf` calcula la dirección del estado, `syncRoute` la escribe al pintar (añadiendo al historial) y `applyRoute` la aplica al abrir un enlace o ir atrás |
| **Eventos** | `bind()`: un oyente por zona (delegación de eventos) que despacha por `data-*` |
| Arranque (final) | Registro de `sw.js` y del manifiesto, `bind()`, primer `render()` |

### Cómo funciona

- **Pintado imperativo**: cada vista se reconstruye entera con plantillas de texto (`innerHTML`). No hay framework; tras cambiar el estado se llama a `commit()` (o `save()` + el `render…` concreto). En el arrastre, el zoom y el pincel se toca el DOM directamente para ir fluido y se guarda al soltar.
- **Eventos delegados**: los botones llevan `data-*` (`data-tk`, `data-ctx`, `data-build`, `data-el`…) y un oyente por zona decide qué hacer. Por eso el HTML se puede regenerar sin volver a enlazar nada.
- **Guardado**: todo el estado es un objeto JSON en `localStorage` (`sd2d6-state-v2`). Exportar e importar partida es ese mismo JSON.
- **Sin conexión**: solo cuando se sirve por http/https se añade el manifiesto y se registra `sw.js`.

### El estado (`state`)

```js
{
  version: 2, tono: 'noir' | 'scifi' | 'fantasia', skin, tab,
  zoom,                       // tamaño de casilla para que el mapa quepa (lo recalcula fitZoom)
  ui: { dice, drawer, zoomMul, snap, names, libGenre, side, kit, build, floorMat, wallMat,
        roomFloor, fogMode, favs, recent, playersMove, manual, rules },
  characters: [ { id, name, concept, color, reparto, attrs: { fue, agi, int, pre }, aspects,
                  impulso, impulsoMax, heridas, heridasMax, estados, maniobras, notes, portrait, photo } ],
  clocks:  [ { id, name, segments, filled, type, consequence } ],
  threats: [ { id, name, trait, clockId, coste, fallo, full, portrait, color } ],
  boards:  [ tablero ],  activeBoard,
  sets:    [ { id, name, items: [ficha relativa], w, h } ],   // conjuntos guardados
  assets:  [ { id, name, src } ],                              // imágenes propias (data: URL)
  log, roller,
}
```

**Tablero**

```js
{ id, name, cols, rows, scale /* m por casilla */, tint, showGrid, coords,
  bg, bgW, bgH, bgS, bgX, bgY,                  // imagen de fondo y ajuste de la rejilla
  paint: { 'x,y': estilo },                     // suelo pintado con el pincel
  fog: { on, open: { 'x,y': 1 } },              // niebla: casillas reveladas
  tokens: [ ficha ] }
```

**Ficha** (todo lo que hay en el mapa: personajes, piezas, suelos, muros, textos…)

| Campo | Significado |
|---|---|
| `id`, `label`, `kind` | Identificador, nombre y tipo (`npc`, `ally`, `marker`) |
| `x`, `y`, `size` · `w`, `h` | Posición en casillas (con decimales sin rejilla); huella cuadrada, o ancho × alto en suelos y muros |
| `charId` | Si es un personaje jugador (sus datos están en `characters`) |
| `piece` · `portrait` · `img` · `emoji` · `note` · `tile` | Qué se dibuja: pieza, rostro, imagen propia, emoji, texto o suelo/muro |
| `color` | Color del bando o de la ficha |
| `layer`, `z` | Capa (`floor`, `obj`, `char`, `top`) y orden dentro de ella |
| `rot`, `scale`, `op`, `tone`, `elev` | Giro, escala del dibujo, opacidad, variante de color y altura en metros |
| `lock`, `hidden`, `grp`, `wallStyle` | Bloqueada, oculta a los jugadores, grupo (sala o conjunto) y muro que ocupaba una puerta |

---

## sw.js

Service worker para el uso sin conexión. Va en la **raíz** (no en `js/`) porque un service worker solo controla las páginas de su carpeta y las de debajo.

- Se registra como `sw.js?v=N`, con el número de `index.html`; lo lee de su propia URL.
- **install**: guarda en la caché `sd2d6-N` la lista `ASSETS` (página, scripts, estilos, temas, tipografías e iconos).
- **activate**: borra las cachés de versiones anteriores.
- **fetch**: la página se pide primero a la red y, si no hay, se sirve la guardada (también para `?vista=jugadores`); el resto de archivos, primero de la caché.

**Si añades un archivo** que la web necesite, añádelo a `ASSETS`.

---

## tools/screenshots.mjs

Script de Node (22+) que abre la web en Chromium sin ventana, prepara una partida de ejemplo (la aventura de fantasía y una mazmorra generada con azar de semilla fija) y guarda las capturas de `docs/mapas.md` y `docs/ui.md` en `docs/img/` como WebP.

```
node tools/screenshots.mjs          # CHROME=/ruta/al/navegador si no es «chromium»
```

Habla con el navegador por el protocolo de depuración de Chrome (WebSocket), sin dependencias. Si cambia la interfaz, basta con volver a ejecutarlo.

## Herramientas

- `tools/build-manual.py`: convierte `docs/manual.md` en `js/manual.js` (ver arriba).
- `tools/build-prompt.py`: copia `prompts/narrador.md` en `js/prompt.js` (ver arriba).
