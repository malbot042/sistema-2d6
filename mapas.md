# Cómo crear mapas

Guía práctica del editor de mapas de la **Mesa**. Para el resto de la interfaz, consulta [ui.md](ui.md).

> Las capturas se regeneran con `node tools/screenshots.mjs`.

- [La pantalla del mapa](#la-pantalla-del-mapa)
- [Cinco formas de empezar un mapa](#cinco-formas-de-empezar-un-mapa)
- [Construir: salas, paredes y suelo](#construir-salas-paredes-y-suelo)
- [Colocar elementos](#colocar-elementos)
- [Editar una pieza](#editar-una-pieza)
- [Varias piezas y conjuntos](#varias-piezas-y-conjuntos)
- [Imágenes propias y mapas de fondo](#imágenes-propias-y-mapas-de-fondo)
- [Medidas, escala y altura](#medidas-escala-y-altura)
- [Preparar la partida: ocultos y niebla](#preparar-la-partida-ocultos-y-niebla)
- [La vista de jugadores](#la-vista-de-jugadores)
- [Guardar, compartir e imprimir](#guardar-compartir-e-imprimir)
- [Moverse por el mapa](#moverse-por-el-mapa)
- [Atajos de teclado](#atajos-de-teclado)
- [Recetas rápidas](#recetas-rápidas)

---

## La pantalla del mapa

![La Mesa con un mapa generado, la franja de herramientas y la biblioteca](docs/img/mapa-pantalla.webp)

**Franja sobre el mapa**

![Franja de herramientas sobre el mapa](docs/img/mapa-franja.webp)

Nunca tapa el tablero. A la izquierda están las herramientas:

| Botón | Qué hace |
|---|---|
| 🔨 | **Construir**: salas, paredes, pincel, relleno y goma |
| 🌫 | **Niebla de guerra** |
| ⬚ | **Seleccionar varias** piezas |
| 📏 | **Regla** en metros |
| 🧲 | **Ajuste a la rejilla** (si se apaga, la posición es libre, en cuartos de casilla) |
| ↶ ↷ | Deshacer y rehacer |
| Aa | Mostrar siempre los nombres |
| ═2 m═ | Barra de escala |

El centro de la franja cambia según lo que estés haciendo:

- la pieza seleccionada;
- lo que estás colocando;
- la barra de la herramienta activa;
- los **elementos recientes**, si no hay nada seleccionado.

A la derecha está el **zoom**.

**Panel lateral**

- **♟ Fichas**: personajes, amenazas y los detalles de la pieza seleccionada.
- **➕ Añadir**: la biblioteca de elementos.
- **🗺 Mapa**: fondo, tamaño, escala, generador, jugadores y exportar.
- **⏱ Relojes**.

En el móvil, ese panel se abre desde la fila de botones inferior y la franja ocupa dos filas.

<p><img src="docs/img/movil-mesa.webp" alt="La Mesa en el móvil" width="280"> <img src="docs/img/movil-biblioteca.webp" alt="La biblioteca en el móvil" width="280"></p>

---

## Cinco formas de empezar un mapa

1. **Generar un plano.** En **🗺 Mapa → Generar plano** elige *Mazmorra, Taberna, Cueva, Calle, Nave* o *Bosque*.
   - Los materiales siguen el género elegido en la biblioteca, o la ambientación de la partida.
   - Si pulsas otra vez, sale un plano distinto.
   - Si el escenario ya tenía cosas, pregunta si **sustituirlas** o **añadir el plano encima**. Los personajes jugadores se conservan.
   - Las mazmorras traen trampas y tesoros **ocultos** (🙈), que solo ve el DJ.
2. **Construir a mano** con 🔨. Ver [Construir](#construir-salas-paredes-y-suelo).
3. **Un plano de ejemplo**: en **🗺 Mapa → Planos de ejemplo**, el plano elegido se añade al tablero actual.
4. **Una escena a medida** con **+ Escena**. Eliges ambiente, tamaño N×M y terreno, y cuántas unidades pone cada bando.
5. **Tu propia imagen**: en **🗺 Mapa → 📷 Imagen de fondo propia**, con la rejilla ajustable encima. Ver [Imágenes propias](#imágenes-propias-y-mapas-de-fondo).

Cada pestaña de la barra de escenarios es un mapa distinto. **+ Tablero vacío** crea uno en blanco, y en **🗺 Mapa** le cambias el nombre, el tamaño (de 4 a 80 casillas por lado) y el fondo.

> Todo lo que crean el generador, los planos y las escenas son piezas normales: se mueven, se estiran, se giran o se borran.

---

## Construir: salas, paredes y suelo

Pulsa **🔨** (o la tecla **B**). En el centro de la franja aparece la barra de construir, con las herramientas, el **material de suelo**, el **material de pared** y **Hecho**.

![Arrastrando una sala nueva: la vista previa muestra sus medidas en metros](docs/img/mapa-construir.webp)

| Herramienta | Tecla | Cómo se usa |
|---|---|---|
| 🏠 **Sala** | 1 | Arrastra un rectángulo de al menos 3×3. Crea el suelo y las cuatro paredes, agrupados. Con «Sin suelo» solo pone las paredes. |
| 🧱 **Pared** | 2 | Arrastra en línea: sale un muro recto siguiendo el eje en el que más arrastres. Un toque en vacío pone una pared de una casilla. |
| 🖌️ **Pincel** | 3 | Arrastra para pintar el suelo casilla a casilla. |
| 🪣 **Relleno** | 4 | Toca una casilla: se pinta toda la zona del mismo suelo. **Las paredes la cierran**. |
| 🧽 **Goma** | 5 | Arrastra: en cada casilla quita lo de más arriba (una pieza, un trozo de pared o de suelo, o el suelo pintado). No borra personajes ni lo bloqueado. Si pasas otra vez, borra la capa siguiente. |

**Puertas**

Con la Sala o la Pared activas, **toca una pared** para abrir una puerta. La pared se parte y la puerta queda girada según el muro. En paredes metálicas o de código sale una compuerta. **Toca la puerta** para volver a cerrarla.

**Materiales**

- Suelos: madera, baldosas, losas, metal, alfombra, hierba, arena, nieve, agua, lava, asfalto, tejado y rejilla de datos.
- Paredes: piedra, ladrillo, metal, valla y código.

**Más detalles**

- El suelo pintado con el pincel va por debajo de todo y casa entre casillas vecinas.
- Las salas y paredes son piezas «suelo» estirables: con el tirador de la esquina cambias su tamaño.
- Para mover una sala entera, abre el menú de una de sus paredes y pulsa **⬚ Todo el grupo**.
- **Esc**, el botón derecho o **Hecho** vuelven a seleccionar y mover.

---

## Colocar elementos

<img src="docs/img/mapa-biblioteca.webp" alt="La biblioteca con conjuntos" width="300" align="right">

**➕ Añadir** es la biblioteca. Arriba están los filtros de **género** (Todos, Fantasía, Magia, Futurista, Contemporáneo, Ciberespacio), el **buscador**, que busca en todos los géneros, y el **bando** (Aliado, Enemigo, Neutral), que da color a personajes y vehículos.

| Sección | Qué contiene |
|---|---|
| ⭐ Favoritos | Lo que marques con la ★ de cada elemento |
| 🕘 Recientes | Lo último que has usado |
| 🧩 Conjuntos | Grupos listos (ver [Conjuntos](#varias-piezas-y-conjuntos)) |
| 🖼 Mis imágenes | Tus imágenes subidas |
| Suelos y zonas · Caminos, ríos y muros | Rectángulos estirables |
| Personajes · Criaturas · Vehículos | Con el color del bando |
| Estructuras · Mobiliario · Naturaleza · Tecnología · Magia · Ciberespacio | Piezas vistas desde arriba |
| Marcadores | Objetivo, peligro, trampa, área, cono, luz, flecha, texto… |
| 😀 Emoji y símbolos | Cualquier emoji como ficha. Elige uno de la cuadrícula o pega el tuyo y pulsa *Colocar* |

**Para colocar**

1. Pulsa un elemento. La franja muestra «Colocando: …».
2. **Pulsa en el tablero**: cada pulsación pone uno. En **suelos, ríos, caminos y muros** puedes **arrastrar** para dibujar el tramo; se ve su medida en metros.
3. **Hecho**, **Esc** o el botón derecho terminan. **Al centro** pone uno en el centro del mapa.

**Atajos para colocar**

- Los **recientes** aparecen en la franja cuando no hay nada seleccionado; las teclas **1–9** los colocan.
- **Botón derecho en una casilla → ➕ Añadir aquí…** pone el siguiente elemento que elijas justo en esa casilla.
- Lo que colocas se pone **encima** de lo que hubiera en su capa.

---

## Editar una pieza

**Toca o haz clic** para seleccionarla; la franja muestra su nombre y su casilla. **Arrástrala** para moverla: verás la distancia recorrida en metros. El **tirador de la esquina** escala una pieza o estira un suelo o muro.

El **botón derecho** (o **mantener pulsado** en táctil) abre el menú completo:

![Menú contextual de una ficha](docs/img/mapa-menu.webp)

| Opción | Detalle |
|---|---|
| Nombre | Se ve al pasar por encima (o siempre, con **Aa**) |
| Girar | Ángulo libre, de 5 en 5 grados (Q / E giran de 15 en 15) |
| Escala / Tamaño | Escala del dibujo del 20 al 400 % y huella de 1×1 a 4×4. En suelos y muros, ancho × alto, con ⇄ para intercambiarlos |
| Opacidad | Del 10 al 100 % |
| Altura | Metros sobre el suelo: tejado, plataforma, vuelo. Se ve como ▲ y la regla la tiene en cuenta |
| Tono | Variante de color: claro, oscuro, cálido, rojizo, verdoso, azulado, gris, piedra o dorado |
| Capa | Suelo → Objetos → Personajes → Por encima de todo |
| Orden | Al fondo, bajar, subir o al frente dentro de su capa (también con las teclas [ y ]) |
| Acciones | Duplicar, copiar, ⭐ guardar en la biblioteca, ⬚ todo el grupo, medir desde aquí, bloquear, 🙈 ocultar a los jugadores, detalles y quitar |

Una pieza **bloqueada** ya no se mueve al arrastrar: se arrastra el mapa. Es útil para suelos grandes o fondos.

Las **etiquetas de texto** (Marcadores → *Texto / etiqueta*) sirven para nombres de salas, notas o números. Su texto se cambia en el menú, en *Nombre*.

---

## Varias piezas y conjuntos

**Seleccionar varias**
- Con **⬚**: arrastra un marco (cuenta el centro de cada pieza) o toca piezas una a una para añadirlas o quitarlas.
- Con el ratón: **Mayús + arrastrar** o **Mayús + clic**.
- **Ctrl+A** selecciona todo lo que no está bloqueado.

![Una sala entera seleccionada con «Todo el grupo»](docs/img/mapa-varias.webp)

**Con varias seleccionadas**
- Se ven en la franja como «N elementos».
- **Arrastra una** para mover todas.
- La franja tiene ↻ girar 90° alrededor del centro, ⧉ duplicar, ⭐ guardar como conjunto, 🙈 ocultar, 🔒 bloquear, 🗑 quitar y × deseleccionar.
- El botón derecho sobre una de ellas cambia a la vez la opacidad, el tono o la capa.
- Con el teclado: las flechas mueven, Q / E giran 90°, Supr quita, Ctrl+D duplica y Ctrl+C / Ctrl+V copian y pegan.

**Conjuntos**

Un conjunto es un grupo que se coloca de una vez.

- **Los que vienen hechos**: mesa de taberna, mesa con sillas, barra de bar, campamento, altar ritual, celda, puesto de mercado, dormitorio, puesto de oficina, cocina, puente de mando, laboratorio, barricada y claro del bosque.
- **Los tuyos**: selecciona las piezas, pulsa **⭐** y ponle nombre. Aparecerá en **➕ Añadir → 🧩 Conjuntos**, con una × para borrarlo. Los personajes jugadores no entran en un conjunto.

Al colocar un conjunto, sus piezas quedan seleccionadas y agrupadas, listas para moverlas o girarlas.

---

## Imágenes propias y mapas de fondo

**Imágenes como piezas**

- **➕ Añadir → 🖼 Mis imágenes → 📷 Subir imágenes**: admite PNG, JPG y SVG, y varias a la vez.
- O **arrástralas** desde el ordenador al tablero: se añaden a la biblioteca y se colocan donde las sueltes.
- Se reducen a 256 px, conservan la transparencia y se guardan con la partida.
- Se usan como cualquier pieza: girar, escalar, tono, capa, conjuntos…
- La × de la biblioteca borra la imagen y las fichas que la usan.

**Mapa dibujado como fondo** (*🗺 Mapa → 📷 Imagen de fondo propia*)

![Imagen propia con la rejilla de la Mesa ajustada a su cuadrícula](docs/img/mapa-fondo.webp)

1. Al subirla, las filas se ajustan a la proporción de la imagen.
2. Si el mapa ya trae cuadrícula, ve a **Ajustar la rejilla a la imagen** y pon tantas **Columnas** como casillas tenga de ancho. **↕ Filas según la imagen** recalcula las filas sin deformarla.
3. Afina con **Desplazar** (← → ↑ ↓, en décimas de casilla) y la **Escala** (del 50 al 200 %) hasta que las líneas casen.
4. Ajusta la **Escala** del tablero (metros por casilla) para que la regla mida bien.

> El navegador guarda la partida con un límite de unos 5 MB. Las imágenes de fondo grandes ocupan bastante: si aparece el aviso «No se pudo guardar», exporta la partida o el mapa.

---

## Medidas, escala y altura

- **Escala** (*🗺 Mapa → Escala*): metros por casilla. Por defecto, 1,5 m. El panel indica cuánto mide el tablero entero.
![La regla mide en metros y casillas, con el radio de alcance](docs/img/mapa-regla.webp)

- **📏 Regla** (tecla **M**): arrastra para medir. Muestra la distancia en metros, las casillas y un círculo con el radio, útil para áreas y alcances.
  - Si empiezas o terminas sobre una pieza, mide desde su centro y suma la diferencia de **altura**.
  - **Medir desde aquí** (menú contextual) fija el origen y sigue al puntero.
- Al **mover una ficha** se ve la regla del movimiento.
- Los suelos y muros muestran su medida real en la etiqueta.
- **Coordenadas** A1, B2… en los bordes: *🗺 Mapa → Mostrar coordenadas*.

---

## Preparar la partida: ocultos y niebla

**🙈 Piezas ocultas**

Usa el menú contextual o la tecla **H**.

- **El DJ** las ve semitransparentes, con borde morado y 🙈.
- **Los jugadores** no las ven en la vista de jugadores ni en el PNG «como la ven los jugadores».
- Sirven para trampas, emboscadas, pasadizos secretos o el tesoro.
- Se muestran cuando toque con la misma opción.

**🌫 Niebla de guerra** (botón 🌫 o tecla **N**)

![Niebla vista por el DJ: lo tapado queda velado](docs/img/mapa-niebla-dj.webp)

La primera vez se activa en ese escenario y **todo queda tapado** para los jugadores. Tú lo ves con un velo.

| Modo | Uso |
|---|---|
| 👁 Revelar | Pincel de 3×3 casillas: arrastra por donde avanza el grupo |
| 🌫 Tapar | Vuelve a cubrir |
| ⬚ Revelar zona | Arrastra un rectángulo (una sala entera) |
| Todo visible / Todo tapado | De golpe |
| Sin niebla | Desactiva la niebla en ese escenario |

- Los **personajes jugadores** siempre se ven por encima de la niebla.
- Las demás piezas cuyo centro está tapado no aparecen para los jugadores.

---

## La vista de jugadores

**📺 Vista de jugadores**, en la barra de escenarios o en *🗺 Mapa → Jugadores*, abre **otra ventana** solo con el mapa. Llévala a la tele, al proyector o a una segunda pantalla.

![La misma cripta en la vista de jugadores: solo se ve lo revelado](docs/img/mapa-vista-jugadores.webp)

**Qué muestra**
- El escenario activo del DJ. Si cambias de escena, cambia sola.
- Sin controles de edición, sin piezas ocultas y con la niebla **opaca**.

**Qué pueden hacer los jugadores**
- **Zoom** (rueda, botones o pellizco), **desplazarse**, usar la **📏 regla** y ver a **⛶ pantalla completa**.
- **Mover sus personajes**, si está marcado «Pueden mover sus personajes». Lo demás no se puede tocar.

**Cómo se sincroniza**
- Cada cambio del DJ se ve al momento en la vista de jugadores, y los movimientos de los jugadores llegan a la mesa del DJ.
- Funciona entre ventanas **del mismo navegador y ordenador**. Si el navegador bloquea la ventana, permite las ventanas emergentes para la web.

---

## Guardar, compartir e imprimir

<img src="docs/img/mapa-panel.webp" alt="Panel Mapa: fondo, planos, generador" width="300" align="right">

Todo se guarda solo en el navegador. Desde **🗺 Mapa → Guardar y compartir**:

- **💾 Exportar mapa**: un archivo `.json` con el escenario y sus imágenes, sin los personajes de la partida.
- **📂 Importar mapa**: lo añade como **escenario nuevo**.
- **🖼 Imagen PNG**: la versión **completa (DJ)** o **como la ven los jugadores** (sin ocultos y con niebla). Los suelos salen en color liso.

La **partida entera** (personajes, relojes, todos los mapas y los conjuntos) se exporta desde **⋯ → Exportar partida**.

---

## Moverse por el mapa

- El mapa se abre **completo**. **Rueda**, **+ / −** o **pellizco** acercan hacia el puntero o los dedos; **Completo** (o **0**) vuelve a verlo entero.
- **Con zoom**, arrastrar desplaza el mapa. También se desplaza con **dos dedos**, el **botón central** o **Espacio + arrastrar**.
- **Para mover una pieza con zoom**, tócala primero y luego arrástrala.
- Los **suelos y muros** también se tocan primero para moverlos, así no se arrastran sin querer.

---

## Atajos de teclado

| Tecla | Acción |
|---|---|
| B · N · M | Construir · Niebla · Regla |
| 1–9 | Colocar un reciente (con 🔨 activo, elegir herramienta) |
| Esc | Terminar o cerrar, y luego deseleccionar |
| Supr | Quitar lo seleccionado |
| Flechas (Mayús = cuartos) | Mover lo seleccionado |
| Q / E | Girar (15°, o 90° con varias piezas) |
| [ / ] | Bajar o subir en su capa |
| H | Ocultar o mostrar a los jugadores |
| Ctrl+C / Ctrl+V | Copiar y pegar donde esté el puntero |
| Ctrl+D | Duplicar |
| Ctrl+A | Seleccionar todo |
| Ctrl+Z / Ctrl+Y | Deshacer y rehacer |
| + / − / 0 | Zoom / mapa completo |
| Espacio + arrastrar | Desplazar |

---

## Recetas rápidas

**Una mazmorra en dos minutos**
1. *🗺 Mapa → Generar → Mazmorra* (repite hasta que te guste).
2. 🔨 → Sala para añadir una cámara extra; toca su pared para abrirle una puerta.
3. Pon el jefe desde ➕ Añadir → Criaturas y ocúltalo con **H**.
4. 🌫 → todo tapado. Revela la sala de entrada con *Revelar zona*.
5. 📺 Vista de jugadores.

**Una taberna a medida**
1. 🔨 Sala grande con suelo de madera y pared de piedra; abre una puerta.
2. ➕ Añadir → 🧩 Conjuntos → *Barra de bar*, y varias *Mesa de taberna*.
3. Marcadores → *Texto*: «La Jarra Rota».
4. Selecciona todo con ⬚ → ⭐ guárdalo como «Taberna» para reutilizarlo en otras partidas.

**Tu mapa impreso o descargado**
1. 🗺 Mapa → Imagen de fondo propia.
2. Columnas = casillas del dibujo → Filas según la imagen → afina el desplazamiento.
3. Escala: 1,5 m (o lo que indique el mapa).
4. Bloquea lo que no deba moverse y coloca encima a los personajes y las amenazas.
