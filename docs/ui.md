# Cómo funciona la interfaz

Recorrido por la web, sección a sección. Las reglas del juego están en [manual.md](manual.md), y la guía detallada del editor de mapas, en [mapas.md](mapas.md).

- [Vista general](#vista-general)
- [Barra superior](#barra-superior)
- [Mesa](#mesa)
- [El lateral derecho](#el-lateral-derecho)
- [Panel de dados y registro](#panel-de-dados-y-registro)
- [Escenas](#escenas)
- [Personajes](#personajes)
- [Relojes](#relojes)
- [Amenazas](#amenazas)
- [Reglas](#reglas)
- [Móvil y tableta](#móvil-y-tableta)
- [Narrador IA](#narrador-ia)
- [Opciones](#opciones)
- [Guardado y copias](#guardado-y-copias)
- [Direcciones de cada pantalla](#direcciones-de-cada-pantalla)

---

## Vista general

![Vista general: el mapa y el lateral derecho](img/ui-general.webp)

- El **mapa** es la vista principal: siempre está a la vista.
- A la derecha, un **lateral** muestra **un panel cada vez**: Dados, Personajes, Relojes, Amenazas, Fichas, Añadir, Mapa o Narrador. Se elige con los botones de la barra superior; pulsar el que ya está abierto (o **×**) lo cierra y el mapa se agranda.
- **Escenas** se abre en una **ventana** sobre el mapa, que se cierra con **×**, **Esc** o tocando fuera. **📖 Reglas** (hoja rápida y manual) se abre en una **pestaña nueva** del navegador: la mesa sigue en la suya.
- En el móvil y la tableta el lateral se abre por encima del mapa (ver [Móvil y tableta](#móvil-y-tableta)).
- La web abre la **Mesa**, con tu partida en curso o limpia si es la primera vez.

---

## Barra superior

| Elemento | Qué hace |
|---|---|
| Logotipo | Vuelve a la Mesa |
| 🎲 👥 ⏱️ 💀 ♟ ➕ 🗺️ 🎭 | Eligen el panel del lateral derecho: Dados, Personajes, Relojes, Amenazas, Fichas, Añadir, Mapa y Narrador (uno cada vez). En el móvil van abajo |
| **🧭 Escenas** | Abre su ventana sobre el mapa |
| **📖 Reglas** | Abre la hoja rápida y el manual en una pestaña nueva del navegador (la mesa sigue en la suya) |
| **⚙️ Opciones** | Configuración del narrador IA: clave, modo de juego y voz (ver [Opciones](#opciones)) |
| **🎨 Estilo** | Elige uno de los seis estilos visuales: Expediente, Neón mutante, Puente holográfico, Terminal, Pergamino y Grimorio. Cada estilo pertenece a una **ambientación** (urbano-noir, ciencia ficción o fantasía), que fija los nombres de los Estados, los rostros generados y el género por defecto de la biblioteca |
| **⇥** | Muestra u oculta el lateral derecho |
| **⋯** | Exportar partida, importar partida y reiniciar todo |

---

## Mesa

![La Mesa](img/mapa-pantalla.webp)

Es la pantalla de juego y siempre está a la vista. De arriba abajo:

1. **Barra de escenarios**
   - Una pestaña por mapa.
   - **🗑** borra la escena abierta, tras confirmarlo. Si era la única, queda un tablero vacío.
   - **+ Escena** abre el creador de escenas: ambiente, tamaño, terreno y unidades por bando.
   - **📺 Vista de jugadores** abre el mapa para la tele o el proyector.
   - **+ Tablero vacío** crea un mapa en blanco.
2. **Franja del mapa**: herramientas (🔨 construir, 🌫 niebla, ⬚ selección, 📏 regla, 🧲 rejilla, ↶ ↷, Aa, escala), lo seleccionado o los elementos recientes, y el zoom.
3. **Tablero**: el mapa en sí. Con el narrador activo, encima salen sus propuestas (✓/✕) y la tirada que pide.

## El lateral derecho

Muestra **un panel cada vez**; cada uno es la única vista de lo suyo (no hay vistas repetidas):

| Panel | Contenido |
|---|---|
| **🎲 Dados** | Tirador guiado, resultado y registro (ver [Panel de dados y registro](#panel-de-dados-y-registro)). Al tirar (botón o tecla **R**) se abre solo |
| **👥 Personajes** | Las hojas de todos los personajes (ver [Personajes](#personajes)) |
| **⏱️ Relojes** | Crear y llevar los Relojes (ver [Relojes](#relojes)) |
| **💀 Amenazas** | Amenazas y PNJ (ver [Amenazas](#amenazas)) |
| **♟ Fichas** | Detalles de la ficha seleccionada. En un personaje: Impulso, Heridas, Estados, 🎲 Tirar. En un PNJ o un objeto: nombre, color, rostro, tamaño y pasarlo a otro escenario. Además: rostros de personajes y amenazas para colocarlos, y la lista de quién está en el mapa |
| **➕ Añadir** | Biblioteca: favoritos, recientes, conjuntos, mis imágenes, 212 elementos por categoría, más de 470 emoji en 13 tipos (criaturas, monstruos, personas, armas, tesoros, magia, naturaleza, lugares, vehículos, comida, tecnología, peligros, símbolos), filtrables por tipo y con buscador por palabra («dragón», «barco»…), y ficha personalizada |
| **🗺️ Mapa** | Nombre, fondo e imagen propia (con ajuste de rejilla), acceso a 🗺 Planos (abre Escenas), tamaño N×M, rejilla, coordenadas, escala en metros, vista de jugadores, exportar/importar/PNG y ayuda de manejo |
| **🎭 Narrador** | La conversación con el narrador IA (ver [Narrador IA](#narrador-ia)) |

Seleccionar una ficha no cambia el panel que tengas abierto: sus detalles están en **♟ Fichas** (o en **Detalles**, en la franja del mapa).

**Usar el mapa**
- **Tocar** una pieza la selecciona y **arrastrar** la mueve.
- El **botón derecho** o **mantener pulsado** abre su menú: girar, escalar, opacidad, altura, tono, capa, orden, duplicar, ocultar…
- **Rueda o pellizco** hace zoom.

Todo lo demás está en [mapas.md](mapas.md).

**Desde la Mesa al dado**

Seleccionar la ficha de un personaje lo pone como «quién actúa» en el panel de dados. El botón **🎲 Tirar** de la franja tira directamente con él y abre el panel de Dados.

---

## Panel de dados y registro

<img src="img/ui-dados.webp" alt="Panel de dados" width="300" align="right">

La tirada se construye en tres pasos y se ven las probabilidades en vivo (barra roja, ámbar y verde para 6−, 7–9 y 10+).

1. **¿Quién actúa?** Elige un personaje o **Libre**, para una tirada sin hoja.
2. **¿Cómo lo hace?**
   - Elige el Atributo: Fuerza, Agilidad, Intelecto o Presencia. Su valor se toma de la hoja (en una tirada libre lo escribes tú).
   - Marca un **Aspecto** que ayude: +1, como máximo uno por tirada.
   - Usa **⚡** si un Aspecto complica: no cambia la tirada, pero da +1 de Impulso.
3. **Ayudas y trabas**
   - **Estados** que chocan con la acción: −1 cada uno.
   - **Otros modificadores**.

Pulsa **Tirar 2d6** (o la tecla **R**). Después, en el resultado:

<img src="img/ui-resultado.webp" alt="Resultado de una tirada con las opciones de Impulso" width="300">

- **Gastar 1 Impulso: +2** antes de fijar, para subir de banda. **Deshacer +2** lo devuelve.
- **✓ Fijar resultado**: queda en el registro.
- **Aplicar coste / consecuencia**: en un 7–9 o un 6−, aplica un Estado, una Herida o avanza un Reloj al personaje o a la escena.

El **Registro** guarda las tiradas y los cambios importantes. **Limpiar** lo vacía.

---

## Escenas

![Escenas y planos disponibles](img/ui-escenas.webp)

- **Tus escenas**: miniaturas de las escenas de la partida. Tocar una la abre en la mesa; su **🗑** la borra, tras confirmarlo.
- **🎬 Crear escena** abre el creador de escenas a medida: ambiente, terreno, tamaño y unidades.
- **Planos**: **🎲 Al azar** (mazmorra, taberna, cueva, calle, nave, bosque; uno distinto cada vez) y **De ejemplo** (siempre el mismo plano). Cada uno se abre como **escena nueva**: nunca sustituye ni borra lo que ya hay.
- **📖 Guía del DJ** y **📚 Manual** llevan a las secciones correspondientes de Reglas.

Cuando hay una partida en curso aparece un resumen («Partida en curso: N personajes · N escenarios · N relojes») con un botón para volver a la Mesa.

Las aventuras completas y las fichas de personajes pregenerados siguen en el **manual** como material de lectura, pero no se cargan en la mesa desde aquí.

---

## Personajes

![Hojas de personaje](img/ui-personajes.webp)

**Crear**
- **+ Crear personaje** abre el editor:
  1. **Atributos**: reparto con comprobación («✓ Reparto válido»).
  2. **Aspectos**: frases de doble filo.
  3. **Maniobras especiales**.
  4. Nombre, concepto, color de ficha, casillas de Heridas, Impulso máximo y notas.
- **Rostro**: ilustración personalizable (**Personalizar rostro**: especie, pelo, ropa, rasgos; **🎲 Otra cara**) o **📷 Subir foto**. **🎲 Rellenar al azar** completa lo que falte.
- **🎲 Aleatorio** crea un personaje completo al instante.

**La hoja**
- **Impulso**: los rombos se pulsan para marcarlo.
- **Heridas**: las casillas. **✚ Curar** quita una. Al llenarse aparece el aviso «⚠ Fuera de combate».
- **Estados**: se activan y desactivan.
- **Maniobras**: **Activar (−1)** gasta 1 de Impulso.
- **Notas y equipo**.
- **✎ Editar**, **♟ A la mesa** (coloca la ficha en el escenario activo) y **Borrar**.
- **★ Cierre de sesión**: avance al terminar. Ajusta un Atributo, cambia o afina un Aspecto, o gana una Maniobra.

**Botones de escena**
- **🌅 Nueva escena**: todos empiezan con 1 de Impulso.
- **🛡 Escena segura**: limpia los Estados de todos.

---

## Relojes

![Relojes](img/ui-relojes.webp)

- **Crear reloj**: nombre, 4, 6 u 8 segmentos, tipo y la consecuencia al llenarse.
- **+ Par de persecución**: crea de una vez *Ruta / Huida* y *Cerco / Acoso*, de 6 segmentos.
- **Pulsa un segmento** para marcarlo o desmarcarlo. Los botones +1 y +2 avanzan según el resultado: +1 en 7–9 y +2 en 6−.
- Al llenarse muestra **¡Completado!** con su consecuencia. **Vaciar** lo reinicia y **Borrar** lo quita.
- También se manejan desde **Mesa → ⏱ Relojes** y desde el resultado de una tirada.

---

## Amenazas

![Amenazas](img/ui-amenazas.webp)

Las amenazas son PNJ sin hoja: concepto, un Reloj y dos o tres consecuencias.

- **Crear amenaza**: nombre, rasgo («qué es, qué quiere, por qué es peligroso») y Reloj (ninguno, uno nuevo o uno existente).
- **En cada amenaza**:
  - qué paga el jugador en un 7–9;
  - qué hace la amenaza en un 6−;
  - qué ocurre al llenarse su Reloj.
- **♟ A la mesa** pone su ficha en el escenario activo, y también se colocan desde **Mesa → ♟ Fichas**. **Otro rostro** cambia la ilustración.

---

## Reglas

![Reglas: hoja rápida y manual, en su propia pestaña](img/ui-reglas.webp)

**📖 Reglas** abre las reglas en una **pestaña nueva** del navegador: la mesa se queda en su pestaña, con el mapa y el lateral como estaban. La página es solo de lectura, no toca la partida guardada y lleva su enlace **🗺 Mesa** para volver.

- **⚡ Hoja rápida**: todo el sistema en una página (tirada, bandas, Impulso, Estados, Heridas, Relojes).
- **📚 Manual y aventuras**: el manual completo con **buscador** (reglas, módulos 1–5, apéndices, aventuras y pregenerados) y un índice lateral.
- **📚 Manual** (en la ventana 🧭 Escenas) abre directamente el manual en esa misma pestaña.

---

## Narrador IA

Un narrador con **Claude** (la IA de Anthropic), en el panel **🎭 Narrador** del lateral derecho, así el mapa sigue a la vista mientras habláis. Necesita tu clave de la API de Anthropic, que se pone en [⚙️ Opciones](#opciones). Funciona con conexión a internet; lo demás de la web sigue funcionando sin ella.

![El narrador en el lateral, con la tirada que pide junto a la ficha](img/narrador-mesa.webp)

**Cómo sabe hacer su trabajo.** Al empezar cada partida, el narrador carga su guía, [`prompts/narrador.md`](../prompts/narrador.md): cómo hacer de DJ o de asistente, las reglas que nunca rompe, cómo usar las herramientas y ejemplos. Detrás van las reglas del manual. Para retocar cómo se comporta, se edita ese archivo.

**Qué partida queréis (post-prompt).** Antes de empezar, el panel pregunta **🎬 ¿Qué partida queréis?** (también en ⚙️ Opciones). Lo que escribas, por ejemplo «una historia corta de intriga en un puerto, tono pulp, poco combate», va después de la guía y el narrador lo sigue para elegir y preparar la primera escena, sin saltarse las reglas ni los límites.

**Dos modos** (se cambian arriba del panel o en Opciones):

| Modo | Quién dirige | Qué hace la IA |
|---|---|---|
| **Asistente** | Un DJ humano | Describe escenas, propone complicaciones para un 7–9 o un 6−, da voz a los PNJ, inventa ideas y resume. Maneja la mesa con libertad: crea, cambia y borra escenarios, mueve personajes entre ellos, coloca fichas, dibuja imágenes, crea Relojes y amenazas… y **se aplica al momento**. Si en Opciones desmarcas «aplicar sin pedir permiso», sus cambios llegan como **propuesta** con **✓ Aplicar** / **✕**, en el chat y **en el mapa** |
| **DJ** | La IA | Narra, pregunta qué hacéis, **pide tiradas** (prepara el panel de dados con el personaje y el Atributo) y, al fijar el resultado, lo interpreta y **aplica las consecuencias** ella misma |

**Qué puede hacer en la mesa**: todo lo que haces tú a mano, salvo tirar los dados:
- **Personajes**: crearlos con su hoja completa (Atributos, Aspectos, Maniobras, Heridas, Impulso, notas), editarlos, colocarlos en el mapa; Estados, Heridas e Impulso.
- **Amenazas y Relojes**: crear, editar, borrar, avanzar, vaciar, colocar en el mapa.
- **Empezar en modo asistente**: el botón «Preparar partida» pide al narrador el arranque (situación, gancho, PNJ y amenazas, texto para leer) y monta la primera escena, sus Relojes y amenazas.
- **Escenas**: crear una escena con el creador de escenas (kit, tamaño, unidades de cada bando, objetos y el grupo), añadir una escena preparada del catálogo (con sus escenarios y Relojes), generar un plano, ir a otra, cambiar varias cosas a la vez (nombre, tamaño, fondo, escala, rejilla) o borrarla. La guía le pide que **actualice la escena después de cada acción**: mover a quien se mueve, colocar lo que aparece, quitar lo que se va, revelar lo descubierto y cambiar de escena si cambian de lugar.
- **Imagen de la escena**: el narrador puede dibujar la escena como una imagen (SVG) y ponerla en lugar del mapa; las fichas siguen encima y la rejilla toma la proporción de la imagen. Los suelos y muros que había se guardan, y «volver al mapa» los recupera. También puede ponerla bajo el mapa sin quitarlo. Cuando es una propuesta, muestra la miniatura antes de aplicarla. Cada imagen son unos 2.000–4.000 tokens de salida (≈0,001–0,002 $).
- **Imagen realista con Google** (⚙️ Opciones → 🖼 Imágenes de escena): en lugar del dibujo SVG, el narrador describe el lugar y Google (API de Gemini, modelos «Nano Banana») genera un mapa visto desde arriba, que llega unos segundos después. Necesita una clave de la API de Gemini (aistudio.google.com → Get API key) con la facturación activada, porque las imágenes no entran en el nivel gratuito. La clave se guarda solo en el navegador. Cuesta unos 0,03 $ por imagen (estimación; se paga en Google y se anota en el registro). Si falla y el narrador ha dado también un SVG, se pone el dibujo.
- **Borrados**: una escena borrada por el narrador se puede **↶ Recuperar** desde su mensaje durante la sesión. Borrar un personaje (su hoja) lo confirma siempre el DJ.
- **Mapa**: colocar elementos, conjuntos, emoji o fichas propias; mover cualquier ficha (también los personajes, y de un escenario a otro), quitarla del mapa, ocultarla o mostrarla; construir salas, paredes, puertas y suelos; niebla.
- **Escenarios**: ir a otro, generar uno, crear uno vacío, cambiar nombre, tamaño, fondo o escala.
- **Partida**: nueva escena, escena segura, notas en el registro y estilo visual.

**Se ve en el mapa**:
- Lo que cambia la IA (fichas nuevas, movidas, ocultadas o quitadas, salas y suelos) **parpadea** unos segundos. Con el mapa ampliado, la vista se desplaza hasta allí si no estaba a la vista.
- Con propuestas (opción desmarcada), cada propuesta con sitio en el mapa sale como **casilla fantasma** (discontinua) con su etiqueta y **✓ / ✕**. Al mover, una flecha va de la ficha a su destino.

![Propuestas del narrador en el mapa, con ✓ y ✕](img/narrador-propuestas.webp)

Cada cambio queda en el **Registro** con 🎭. **Borrar un personaje** siempre lo confirma el DJ, también en modo DJ completo; un escenario borrado se puede recuperar. **Los dados los tira siempre la web**, nunca la IA.

**Qué sabe**: las reglas del manual y, en cada mensaje, el estado de la partida: personajes, Relojes, amenazas, lo que hay en el mapa (incluido lo oculto, que en modo DJ no revela) y las últimas tiradas.

**Cómo se usa**
- El panel muestra toda la conversación, los botones rápidos, el uso de tokens y **🧹 Nueva**, con el cuadro para escribir abajo. **×** cierra el lateral; las propuestas y la tirada pedida siguen en el mapa aunque abras otro panel (por ejemplo, Dados para tirar).
- **En tableta y móvil** el panel se abre por encima del mapa, como los demás del lateral.
- Los **nombres** de personajes y PNJ que están en el mapa salen enlazados en la conversación: al tocarlos se selecciona su ficha y se centra.
- Con el cuadro de texto activo, **tocar una ficha del mapa escribe su nombre** («Ataco a @Guardia del Concilio») en lugar de moverla.
- Escribe en el cuadro y pulsa **Intro** o **➤** (**Mayús+Intro** salta de línea). Quién habla se elige en el desplegable: el DJ / la mesa, o un personaje (útil en grupo). **🎤** dicta, si el navegador lo permite.
- **Tiradas pedidas**: cuando el narrador pide una tirada, aparece una tarjeta **«Personaje · Atributo · 🎲 Tirar»** junto a su ficha en el mapa (o en el panel del narrador, si no está en el mapa). Al pulsarla se tira con lo pedido; aún puedes gastar Impulso o activar Maniobras en el panel de dados antes de **✓ Fijar**. El resultado se ve unos segundos sobre la ficha y, en modo DJ, le llega solo al narrador.
- Los botones rápidos lanzan peticiones habituales: *Describe la escena*, *Complicación 7–9*, *Voz de PNJ*, *Ideas* (asistente) o *Empezar*, *Continuar*, *¿Dónde estamos?* (DJ).
- En cada respuesta: **🔊** la lee en voz alta y **📺** la muestra en la vista de jugadores. En modo DJ completo, la narración puede aparecer sola en la vista de jugadores (Opciones).
- En modo asistente, al fijar una tirada aparece en el chat con **🎭 Sugerir consecuencias**.
- **■ Detener** corta la respuesta. **🧹 Nueva** empieza otra conversación, con un resumen de lo jugado o desde cero: las conversaciones muy largas son más lentas y caras.
- **Coste en tiempo real** (una estimación en dólares, sin IVA, de lo pedido desde este navegador; la cifra oficial es la de la Console de Anthropic):
  - En la cabecera, **💰 el total de la sesión**, que sube mientras llega cada respuesta, con **+ lo que va costando la interacción en curso** y la **cuenta atrás de la caché** (5 minutos sin usarse; si caduca, la siguiente petición la vuelve a escribir y cuesta algo más). Al pasar el ratón, el desglose por tipo de token. En el móvil, solo la cifra.
  - Bajo cada respuesta, una línea discreta: «💰 0,0008 $ · 2 llamadas · 24.300 ent. (23.900 caché) · 410 sal.». Cuenta todas las llamadas del turno, también las de las herramientas. El resumen automático cuenta como una interacción propia.
  - Desplegada, en el pie: **coste de la sesión, número de interacciones y media**, con **Poner a cero** (solo el contador) y **CSV**.
  - Si una interacción pasa de **0,01 $** o escribe más de **10.000 tokens en caché**, sale un aviso con el motivo probable (por ejemplo, «la caché había caducado: 7 minutos sin hablar»).
  - Si se pulsa Detener a mitad, también se cuenta lo generado hasta ese momento, porque se cobra.
  - En el **registro** de la partida queda una anotación corta con el coste de cada interacción (se puede quitar en Opciones). Estas anotaciones no se envían al narrador.
- En ⚙️ Opciones, **Coste de la sesión**: tokens, tarifa y dólares por tipo (entrada, escritura en caché de 5 min y de 1 h, lectura de caché, salida), interacciones, llamadas y media; **Poner a cero**, **⬇ Exportar costes (CSV)** (una fila por petición: fecha, hora, tipo —turno, herramienta o resumen—, tokens de cada clase, tamaño del prompt, tramo de tarifa y coste), **Límite por sesión ($)** (aviso al 80 % y, desde el 100 %, confirmación antes de cada petición) y la casilla **Mostrar coste en el registro**.

---

## Opciones

**⚙️** en la barra superior.

| Opción | Detalle |
|---|---|
| Clave de la API | Se crea en console.anthropic.com → API Keys. Se guarda **solo en este navegador** (no va en las partidas exportadas) y solo se envía a la API de Anthropic. **Probar la clave** hace una petición mínima; **Borrar la clave** la quita del navegador |
| Modelo | Siempre **Claude Haiku 5.5**, el más económico, sin razonamiento extendido. No se puede cambiar. |
| Coste de la sesión | Desglose por tipo de token, Poner a cero, Exportar costes (CSV), Límite por sesión ($) y Mostrar coste en el registro |
| Cómo se juega | Asistente del DJ o DJ completo; en solitario o grupo en la mesa (en grupo reparte el protagonismo y nombra a quién le toca) |
| Qué partida queréis | El **post-prompt**: lo que queréis en esta partida (tipo de historia, tono, ritmo, temas…). Se añade a la guía del narrador y se aplica desde el siguiente mensaje. También se escribe en el panel del narrador antes de empezar |
| Límites y tono | Lo que quieras evitar o el tono buscado («violencia moderada», «tono pulp»…) |
| Voz y vista de jugadores | Leer las respuestas en voz alta; mostrar la narración del DJ IA en la vista de jugadores |

El uso de la IA se paga en tu cuenta de Anthropic según lo que se hable. Para que cueste poco:
- El estado de la mesa (personajes, Relojes, mapa…) solo se envía con el mensaje actual, no se repite en cada mensaje anterior.
- Las reglas van en caché, que cuesta una décima parte.
- Antes de que una petición se acerque a los 100.000 tokens (a partir de ahí la tarifa es 5 veces más cara), la conversación **se resume sola** y el narrador sigue con el resumen; la conversación visible no se borra.

Una sesión normal debería costar céntimos. La conversación se guarda con la partida (y se exporta con ella); la clave no.

---

## Móvil y tableta

**Distribución**
- Los botones del lateral pasan a una barra inferior.
- El panel elegido se abre por encima del mapa: en la tableta, desde la derecha; en el móvil, como una hoja que sube. Se cierra con ×, tocando fuera o pulsando otra vez su botón.
- Escenas ocupa toda la pantalla. Reglas se abre en una pestaña nueva, así que al cerrarla vuelves a la mesa tal cual.
- La franja del mapa ocupa dos filas: herramientas y zoom arriba, y la selección debajo. Las herramientas se desplazan de lado si no caben.
- El menú contextual sale como una hoja desde abajo.

<p><img src="img/movil-mesa.webp" alt="La Mesa en el móvil" width="260"> <img src="img/movil-biblioteca.webp" alt="Panel de la Mesa abierto en el móvil" width="260"></p>

**Gestos**

| Gesto | Acción |
|---|---|
| Tocar | Seleccionar |
| Arrastrar una pieza seleccionada | Moverla |
| Mantener pulsado medio segundo | Menú contextual (como el botón derecho) |
| Pellizcar | Zoom |
| Dos dedos, o un dedo en zona vacía con zoom | Desplazar el mapa |

> En iPhone y iPad, mantener pulsado puede abrir el menú del sistema en vez del de la web.

---

## Guardado y copias

- La partida se **guarda sola** en el navegador de quien la abre: no hace falta cuenta ni conexión.
- **⋯ → Exportar partida** descarga un `.json` con todo (personajes, relojes, amenazas, mapas, conjuntos e imágenes). **⋯ → Importar partida** lo carga en otro equipo o navegador.
- Para pasar **un solo mapa**: **Mesa → 🗺 Mapa → 💾 Exportar mapa / 📂 Importar mapa**.
- **⋯ → Reiniciar todo** borra la partida y conserva el estilo elegido. Exporta antes si quieres conservarla.
- El navegador limita el espacio a unos 5 MB. Si aparece «No se pudo guardar», exporta la partida y reduce las imágenes grandes.

---

## Direcciones de cada pantalla

Cada pantalla tiene su propia dirección: se puede **enlazar**, **guardar en favoritos** o abrir en otra pestaña, y los botones **atrás** y **adelante** del navegador recorren lo visitado. La dirección de la barra cambia sola al moverte por la web.

| Dirección | Abre |
|---|---|
| `…/#mapa` (o `#mesa`) | La Mesa con el lateral cerrado |
| `…/#mapa/catacumbas` | La Mesa con ese escenario (su nombre en minúsculas, sin tildes y con guiones; si dos se llaman igual, el segundo lleva `-2`) |
| `…/#dados` | La Mesa con el panel de Dados |
| `…/#personajes` | La Mesa con el panel de Personajes |
| `…/#personajes/ilsa-rama-alta` | Personajes, con esa hoja a la vista |
| `…/#relojes` · `#amenazas` · `#fichas` · `#anadir` · `#escenario` | La Mesa con ese panel (Relojes, Amenazas, Fichas, Añadir o Mapa) |
| `…/#narrador` | La Mesa con el panel del narrador IA |
| `…/#escenas` (o `#aventuras`) | La ventana de Escenas |
| `…/#reglas` | La página de Reglas: hoja rápida (modo lectura, `?solo=1`) |
| `…/#reglas/manual` | El manual, en la sección abierta (modo lectura) |
| `…/#reglas/manual/<sección>` | Una sección concreta del manual (modo lectura) |
| `…/?vista=jugadores` | La vista de jugadores (solo el mapa) |

`…` es la dirección de la web, por ejemplo `https://malbot042.github.io/sistema-2d6/#relojes`.

Las direcciones no llevan la partida: abren esa pantalla con la partida guardada en el navegador de quien la abre. Para pasar una partida a otra persona, usa **⋯ → Exportar partida**.
