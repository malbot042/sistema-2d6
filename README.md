# Mesa 2d6

Web para dirigir y jugar partidas con el **Sistema Dinámico 2d6**, un juego de rol narrativo, táctico y rápido: se tira `2d6 + Atributo` y el resultado cae en **10+** (éxito limpio), **7–9** (éxito con coste) o **6−** (fallo o giro duro).

🎲 **Jugar ahora:** [malbot042.github.io/sistema-2d6](https://malbot042.github.io/sistema-2d6/)

📖 **Reglas, manual y aventuras completas:** dentro de la web, en **📖 Reglas → 📚 Manual y aventuras** (se abre en una pestaña nueva), o aquí en [docs/manual.md](docs/manual.md).

🗺 **Guía para crear mapas:** [docs/mapas.md](docs/mapas.md) · 🧭 **Cómo funciona la interfaz, sección a sección:** [docs/ui.md](docs/ui.md)

## Cómo usarla

Entra en **https://malbot042.github.io/sistema-2d6/** o, sin conexión, abre `index.html` en el navegador (doble clic o arrastrándolo a una pestaña). Funciona sin servidor y sin conexión: nada se carga de fuera.

**Sin conexión**: la web publicada se puede **instalar como aplicación** (en Chrome/Edge, el icono de instalar de la barra de direcciones; en Android, *Añadir a pantalla de inicio*; en iPhone/iPad, *Compartir → Añadir a pantalla de inicio*). Tras abrirla una vez con conexión funciona sin ella y se actualiza sola al volver la conexión. También funciona sin conexión abriendo `index.html` directamente. Las tipografías van incluidas, así que no se carga nada de fuera.

La partida se guarda sola en el navegador de quien la abre. Para pasarla a otro equipo, o hacer copia de seguridad, usa **⋯ → Exportar / Importar** (archivo JSON).

## Qué incluye

- **Mesa limpia al abrir** (o tu partida en curso).
- **Escenas a medida** (ventana 🧭 Escenas): eliges ambiente (fantasía, batalla espacial, batalla naval o calles noir), terreno y tamaño del tablero N×M, y cuántos elfos, orcos, enanos, naves, barcos o coches pone cada bando; también puedes abrir un plano de ejemplo como escenario nuevo.
- **Tablero virtual**: el mapa se abre completo, sobre un fondo neutro, y se acerca con la rueda, los botones + / − o dos dedos, manteniendo fijo el punto bajo el puntero. Con zoom, arrastrar desplaza el mapa; las piezas se tocan primero para moverlas. Ríos, senderos, carreteras, muros y suelos son elementos que se colocan y se estiran; los planos de ejemplo son editables, hechos con ellos. Fichas con rostro o piezas vistas desde arriba que se arrastran, se giran y se pasan de un escenario a otro; varios frentes a la vez y mapas propios.
- **Composición del mapa**: eliges un elemento y lo colocas con clic (varios seguidos; en suelos, ríos y muros, arrastrar dibuja el tramo). Con el botón derecho (o manteniendo pulsado en el móvil) cada elemento se gira libremente, se escala, se hace transparente, se le da altura en metros, se cambia de capa (suelo, objetos, personajes, por encima de todo) y de orden, se duplica, se copia o se bloquea. Ajuste a la rejilla activable, deshacer y rehacer.
- **Construir rápido** (🔨): salas de un arrastre (suelo y paredes), paredes rectas, pincel y cubo de relleno para el suelo, y goma; tocar una pared abre o cierra una puerta. **Generador de planos** (mazmorra, taberna, cueva, calle, nave, bosque) según el género, listo para retocar.
- **Varias piezas a la vez** (⬚ o Mayús + arrastrar): se mueven, giran, duplican, ocultan o se guardan como **conjunto** en la biblioteca. Trae conjuntos hechos (mesa de taberna, barra de bar, campamento, celda, puente de mando…).
- **Para el DJ y los jugadores**: piezas ocultas (🙈) que solo ve el DJ, **niebla de guerra** (🌫) que se revela con pincel o por zonas, y una **vista de jugadores** en otra ventana (tele, proyector) sin controles, que se actualiza sola y donde cada uno puede mover su personaje.
- **Medidas reales**: escala configurable (por defecto 1 casilla = 1,5 m), regla 📏 en metros que tiene en cuenta la altura, distancia recorrida al mover una ficha, barra de escala, medidas de suelos y muros y coordenadas A1, B2… en los bordes.
- **Biblioteca de elementos** (panel ➕ Añadir): favoritos ★, recientes (también sobre el mapa, teclas 1–9), **imágenes propias** (subidas o arrastradas al mapa), más de 470 **emoji** en 13 tipos, filtrables por tipo y con buscador por palabra (y cualquier otro pegándolo) y variantes de color (claro, oscuro, rojizo, piedra, dorado…); y 212 elementos: suelos, caminos, ríos y muros, personajes, criaturas, vehículos, estructuras, mobiliario, naturaleza, tecnología, magia, ciberespacio y marcadores, filtrables por género (fantasía, magia, futurista, contemporáneo, ciberespacio) y con buscador.
- **Narrador IA** (🎭, con Claude y tu propia clave de Anthropic): **asistente del DJ** que describe, propone complicaciones y da voz a los PNJ, o **DJ completo** que narra, pide tiradas y aplica consecuencias en la mesa; en solitario o en grupo. Se configura en **⚙️ Opciones**. Ver [docs/ui.md](docs/ui.md#narrador-ia).
- **Mapas propios y compartir**: imagen de fondo con la rejilla ajustable (columnas, desplazamiento y escala), exportar e importar un escenario (con sus imágenes) y descargarlo como PNG, completo o como lo ven los jugadores.
- **Tirador de dados guiado**: quién actúa, con qué Atributo, Aspecto favorable y Estados; probabilidades en vivo, gasto de Impulso antes de fijar el resultado y aplicación del coste (Estado, Herida o Reloj).
- **Personajes**: creación con comprobación del reparto de Atributos, Aspectos, Maniobras, Impulso, Heridas y avance al cerrar la sesión; editor de rostro (especie, pelo, ropa, rasgos) o foto propia.
- **Relojes y amenazas** de 4, 6 u 8 segmentos.
- **Reglas**: hoja rápida de una página y el manual completo con buscador (reglas, módulos 1–5, apéndices, aventuras y pregenerados), en una pestaña propia para consultarlos sin tapar la mesa.
- **Seis estilos visuales** agrupados por ambientación: Expediente, Neón mutante, Puente holográfico, Terminal, Pergamino y Grimorio.

**Organización**: el **mapa** es la vista principal y a la derecha un **lateral** muestra un panel cada vez (🎲 Dados, 👥 Personajes, ⏱️ Relojes, 💀 Amenazas, ♟ Fichas, ➕ Añadir, 🗺️ Mapa o 🎭 Narrador), sin vistas repetidas; **Escenas** se abre en una ventana sobre el mapa y **📖 Reglas** (con el manual) en una pestaña nueva, así la partida sigue en la suya.

Cada pantalla tiene su dirección (`#mapa`, `#mapa/<escenario>`, `#dados`, `#personajes`, `#relojes`, `#amenazas`, `#narrador`, `#reglas/manual/<sección>`…), así que se puede enlazar y el botón **atrás** del navegador funciona; la lista completa está en [docs/ui.md](docs/ui.md#direcciones-de-cada-pantalla).

Atajos: **R** tira los dados y **Esc** cierra los menús. En la mesa: rueda o **+ − 0** para el zoom, **M** regla, **Supr** quita, **Ctrl+D** duplica, **Ctrl+C / Ctrl+V** copia y pega, **Ctrl+Z / Ctrl+Y** deshace y rehace, **Ctrl+A** selecciona todo, **Q / E** giran, **[ ]** cambian el orden, las flechas mueven lo seleccionado, **B** construir, **N** niebla, **H** ocultar a los jugadores y **1–9** colocan un elemento reciente.

## Estructura

| Archivo | Contenido |
|---|---|
| `index.html` | Página y diálogos |
| `js/` | El código de la web; cada archivo está documentado en [js/README.md](js/README.md) |
| `js/app.js` | Estado, reglas, vistas, mapa y eventos |
| `js/data.js` | Atributos, Estados, Maniobras, ambientaciones y estilos |
| `js/portraits.js` | Rostros ilustrados en SVG |
| `js/layouts.js` | Fondos, suelos y muros estirables, planos de ejemplo y conjuntos |
| `js/pieces.js` | Piezas vistas desde arriba, kits de escena y la biblioteca de elementos |
| `js/manual.js` | Manual completo para la web, **generado** desde `docs/manual.md` |
| `js/narrador.js` | Narrador IA con la API de Claude y el diálogo ⚙️ Opciones |
| `prompts/narrador.md` | **Guía del narrador IA** (su prompt de sistema): cómo hacer de DJ o de asistente. Se carga al empezar cada partida |
| `js/prompt.js` | Copia de la guía, **generada** desde `prompts/narrador.md`, para cuando la web se abre desde el disco |
| `sw.js`, `manifest.webmanifest`, `icons/` | Uso sin conexión y aplicación instalable (`sw.js` va en la raíz para controlar toda la web) |
| `fonts/` | Tipografías incluidas (licencias en `fonts/LICENCIAS.md`) |
| `style.css`, `themes/` | Estilo base y los seis temas |
| `tools/build-manual.py` | Regenera `js/manual.js`: `uv run --with markdown-it-py python tools/build-manual.py` |
| `tools/build-prompt.py` | Regenera `js/prompt.js`: `python3 tools/build-prompt.py` |
| `docs/` | Documentación: manual del juego (`manual.md`), guía de mapas (`mapas.md`), interfaz (`ui.md`) y sus capturas (`img/`) |
| `tools/screenshots.mjs` | Capturas de las guías: `node tools/screenshots.mjs` las regenera (Node 22+ y Chromium) |

Si editas `docs/manual.md`, vuelve a generar `js/manual.js` con el comando de la tabla para que la web muestre los cambios. Si editas `prompts/narrador.md`, la web servida lo lee tal cual, pero regenera `js/prompt.js` para que la copia (la que se usa abriendo la web desde el disco) no quede atrás.

Al publicar cambios, sube el número `?v=` de los `<link>` y `<script>` de `index.html` para que los navegadores (sobre todo en el móvil) no mezclen archivos nuevos con otros viejos guardados en caché. Ese mismo número renueva la copia sin conexión (`sw.js` se registra con él); si añades un archivo nuevo a la web, añádelo también a la lista de `sw.js`.
