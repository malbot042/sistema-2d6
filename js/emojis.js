/* Emojis para colocar en el mapa, agrupados por tipo.
   Cada tipo: [id, nombre, icono, 'emoji palabras clave | emoji palabras clave | …'].
   Las palabras clave (en español y sin tildes: la búsqueda no las tiene en cuenta) sirven para buscar. */
const EMOJI_CATS = [
  ['criaturas', 'Criaturas', '🐉', `
    🐉 dragon | 🐲 dragon cara | 🦖 dinosaurio t-rex | 🦕 dinosaurio | 🐺 lobo | 🦊 zorro | 🐻 oso | 🐗 jabali | 🐍 serpiente | 🦎 lagarto |
    🐊 cocodrilo caiman | 🐢 tortuga | 🕷️ arana | 🕸️ telarana | 🦂 escorpion | 🦇 murcielago | 🐀 rata | 🐁 raton | 🐈‍⬛ gato negro | 🐈 gato |
    🐕 perro | 🐴 caballo montura | 🦄 unicornio | 🐎 caballo carrera | 🐂 toro buey | 🐐 cabra | 🐑 oveja | 🐖 cerdo | 🐓 gallo gallina | 🦅 aguila |
    🦉 buho lechuza | 🐦‍⬛ cuervo | 🦜 loro | 🕊️ paloma | 🦢 cisne | 🐙 pulpo kraken | 🦑 calamar kraken | 🦈 tiburon | 🐋 ballena | 🐬 delfin |
    🐟 pez | 🦀 cangrejo | 🦞 langosta | 🐌 caracol | 🐛 gusano oruga | 🪱 gusano | 🦟 mosquito | 🪳 cucaracha | 🐝 abeja | 🦋 mariposa |
    🐜 hormiga | 🦍 gorila | 🐒 mono | 🐘 elefante | 🦏 rinoceronte | 🐫 camello | 🦌 ciervo | 🦁 leon | 🐅 tigre | 🐆 leopardo |
    🦬 bisonte | 🦣 mamut | 🐸 rana sapo | 🦠 microbio virus plaga`],
  ['monstruos', 'Monstruos y no muertos', '👻', `
    👻 fantasma espectro | 💀 calavera esqueleto | ☠️ calavera huesos veneno | 🧟 zombi no muerto | 🧛 vampiro | 🧌 trol ogro | 👹 ogro demonio oni | 👺 demonio tengu goblin |
    👿 demonio diablo | 😈 diablillo demonio | 👽 alien extraterrestre | 👾 monstruo alien | 🤖 robot androide | 🦾 cibernetico brazo | 🎃 calabaza | 🤡 payaso |
    👁️ ojo vigilante | 🫥 invisible | 🦴 hueso | 🧠 cerebro | 🩸 sangre | 🕳️ agujero foso`],
  ['personas', 'Personas y personajes', '🧙', `
    🧙 mago hechicero | 🧝 elfo | 🧚 hada | 🧜 sirena tritón | 🧞 genio | 🦸 heroe | 🦹 villano | 🥷 ninja asesino | 💂 guardia soldado | 👮 policia agente |
    🕵️ detective espia | 👷 obrero | 🧑‍🚀 astronauta | 🧑‍✈️ piloto | 🧑‍🔬 cientifico | 🧑‍⚕️ medico | 🧑‍🔧 mecanico | 🧑‍🍳 cocinero tabernero | 🧑‍🌾 granjero campesino | 🧑‍⚖️ juez |
    🤴 principe | 👸 princesa reina | 🫅 rey monarca noble | 🧔 hombre barba enano | 👴 anciano viejo | 👵 anciana vieja | 🧒 nino | 👶 bebe | 🧑 persona | 🏴‍☠️ pirata bandera |
    🤠 vaquero | 🧑‍🎤 rockero punk | 🧑‍💻 hacker programador | 🧑‍🏫 profesor | 🙋 aldeano | 🧍 de pie figura | 🚶 caminante | 🏃 corredor huida | 🧎 arrodillado | 🛌 dormido herido |
    👥 grupo multitud | 🫂 abrazo`],
  ['armas', 'Armas y equipo', '⚔️', `
    🗡️ daga cuchillo | ⚔️ espadas combate | 🏹 arco flecha | 🛡️ escudo | 🪓 hacha | 🔨 martillo | ⛏️ pico | 🪃 bumeran | 🔫 pistola arma | 💣 bomba |
    🧨 dinamita explosivo | 🪖 casco militar | 🦺 chaleco | 🥽 gafas | ⛓️ cadena grilletes | 🪝 gancho | 🔪 cuchillo | 🏏 maza garrote | 🪄 varita magia | 🔱 tridente |
    🎯 diana objetivo | 🧰 caja herramientas | 🔧 llave inglesa | 🪛 destornillador | 🪚 sierra | 🧲 iman | 🪢 cuerda nudo | 🔦 linterna | 🎒 mochila | 👢 botas`],
  ['tesoros', 'Objetos y tesoros', '💰', `
    💰 oro bolsa dinero | 💎 gema diamante | 👑 corona | 💍 anillo | 📿 amuleto collar | 🗝️ llave antigua | 🔑 llave | 🪙 moneda | 💵 billetes dinero | 🏺 anfora vasija |
    🪞 espejo | 🕰️ reloj antiguo | ⌛ reloj arena tiempo | 📜 pergamino mapa | 📖 libro | 📕 libro cerrado | ✉️ carta sobre | 🗺️ mapa | 🧭 brujula | 🔮 bola cristal |
    🕯️ vela | 🪔 lampara aceite | 💡 bombilla | 📦 caja paquete | 🎁 regalo cofre | 🧳 maleta | 🪣 cubo | 🧺 cesta | 🪑 silla | 🛏️ cama |
    🚪 puerta | 🪟 ventana | 🪜 escalera mano | 🧱 ladrillo muro | 🪤 trampa ratonera | 🔒 cerrado candado | 🔓 abierto | 📯 cuerno | 🔔 campana | 🎻 violin musica |
    🎲 dado | 🃏 carta comodin | 🧸 osito juguete | 🖼️ cuadro | 🗿 estatua moai | ⚱️ urna | ⚰️ ataud | 🪦 lapida tumba`],
  ['magia', 'Magia y misterio', '✨', `
    ✨ magia brillo | 🌟 estrella | ⭐ estrella | 💫 aturdido | 🌀 portal vortice | 🔮 adivinacion | 🧿 amuleto ojo | 🪬 hamsa proteccion | 🧪 pocion | ⚗️ alquimia alambique |
    📿 rosario | ☯️ equilibrio | ✡️ estrella simbolo | 🔯 hexagrama | ☮️ paz | ♾️ infinito | 🌙 luna | 🌑 luna nueva oscuridad | ☀️ sol | 🪐 planeta |
    🧬 adn genetica mutante | ⚛️ atomo | 🕉️ om | 🔆 luz | 🌈 arcoiris`],
  ['naturaleza', 'Naturaleza y terreno', '🌲', `
    🌲 pino arbol bosque | 🌳 arbol | 🌴 palmera | 🌵 cactus desierto | 🌿 hierba | ☘️ trebol | 🍀 suerte | 🍄 seta hongo | 🌾 trigo campo | 🌻 girasol flor |
    🌹 rosa | 🌷 tulipan | 🪴 planta maceta | 🪵 tronco madera | 🪨 roca piedra | 🏔️ montana nevada | ⛰️ montana | 🌋 volcan | 🏝️ isla | 🏜️ desierto |
    🌊 ola agua mar | 💧 gota agua | 🫧 burbujas | ❄️ nieve hielo | ☃️ muneco nieve | 🔥 fuego llama | ☁️ nube | 🌫️ niebla | 🌪️ tornado | ⛈️ tormenta |
    🌧️ lluvia | ⚡ rayo electricidad | 🌬️ viento | 🪸 coral | 🐚 concha | 🍂 hojas otono | 🌱 brote`],
  ['lugares', 'Edificios y lugares', '🏰', `
    🏰 castillo | 🏯 castillo japones | 🏛️ templo clasico | ⛪ iglesia | 🕌 mezquita | 🛕 templo | ⛩️ santuario torii | 🏠 casa | 🏡 casa jardin | 🏚️ casa abandonada ruina |
    🏘️ pueblo aldea | 🏢 oficinas edificio | 🏬 tienda centro | 🏦 banco | 🏥 hospital | 🏨 hotel | 🏪 tienda | 🏫 escuela | 🏭 fabrica | 🗼 torre |
    🗽 estatua | ⛲ fuente | ⛺ tienda campamento | 🛖 cabana choza | 🏟️ estadio arena | 🎪 circo | 🌉 puente | 🌁 niebla ciudad | 🏗️ obras grua | 🧱 muro |
    🛤️ via tren | 🛣️ carretera | 🗻 monte | 🏕️ campamento | 🌃 ciudad noche | 🌆 ciudad`],
  ['vehiculos', 'Vehículos', '🚀', `
    🚀 cohete nave | 🛸 ovni platillo | 🛰️ satelite | ✈️ avion | 🚁 helicoptero | 🛩️ avioneta | 🪂 paracaidas | 🎈 globo | 🚗 coche | 🚓 coche policia |
    🚑 ambulancia | 🚒 bomberos | 🚕 taxi | 🚙 todoterreno | 🚌 autobus | 🚚 camion | 🚜 tractor | 🏍️ moto | 🛵 scooter | 🚲 bicicleta |
    🚂 tren locomotora | 🚇 metro | 🚃 vagon | 🛶 canoa | ⛵ velero barco | 🚤 lancha | 🛥️ yate | 🚢 barco buque | ⚓ ancla | 🛞 rueda |
    🛻 furgoneta pickup | 🦽 silla ruedas | 🛒 carro`],
  ['comida', 'Comida y bebida', '🍺', `
    🍺 cerveza jarra | 🍻 brindis | 🍷 vino | 🥃 licor whisky | 🍶 sake | ☕ cafe | 🫖 tetera | 🍞 pan | 🧀 queso | 🍖 carne |
    🍗 pollo muslo | 🥩 filete | 🍎 manzana | 🍇 uvas | 🥕 zanahoria | 🌽 maiz | 🥚 huevo | 🍲 estofado olla | 🥖 baguette | 🍯 miel |
    🧂 sal | 🫙 tarro | 🍾 botella champan | 🥫 lata conserva | 🍕 pizza | 🍔 hamburguesa`],
  ['tecnologia', 'Tecnología', '💻', `
    💻 ordenador portatil | 🖥️ pantalla terminal | ⌨️ teclado | 🖱️ raton | 💾 disquete datos | 💿 disco | 📱 movil telefono | ☎️ telefono | 📡 antena radar | 📻 radio |
    📺 television | 📷 camara foto | 🎥 camara video | 📹 videocamara vigilancia | 🔋 bateria | 🔌 enchufe | 🧯 extintor | ⚙️ engranaje maquina | 🛠️ herramientas | 🔬 microscopio |
    🔭 telescopio | 💉 jeringa | 💊 pastilla medicina | 🩹 venda tirita curacion | 🩺 estetoscopio | 🧫 placa laboratorio | 🕹️ joystick mando | 🎮 mando consola | 🔐 cerradura segura | 🚨 alarma sirena`],
  ['efectos', 'Peligros y efectos', '💥', `
    💥 explosion golpe | 🔥 fuego | ☢️ radiactivo | ☣️ biopeligro | ⚠️ peligro aviso | 💨 humo rapido | 💦 salpicadura | 💤 sueno dormido | 💢 enfado | 💬 dialogo bocadillo |
    💭 pensamiento | 🗯️ grito | 🩸 sangre herida | ❤️ vida corazon | 💔 corazon roto | 🖤 corazon negro | 💚 curacion | 💙 escudo azul | 💛 amarillo | 💜 morado |
    🛑 alto stop | 🚧 obras barrera | 🚫 prohibido | ⛔ prohibido paso | 🎆 fuegos artificiales | 🌩️ rayo | 🫠 derretido | 😵 aturdido | 😱 miedo terror | 😡 furia`],
  ['simbolos', 'Señales y símbolos', '❗', `
    ❗ exclamacion | ❓ interrogacion pregunta | ❕ aviso | ❔ duda | ‼️ doble exclamacion | ✖️ cruz | ❌ cruz error | ✔️ visto | ✅ hecho correcto | ➕ mas |
    ➖ menos | ➡️ flecha derecha | ⬅️ flecha izquierda | ⬆️ flecha arriba | ⬇️ flecha abajo | ↗️ flecha diagonal | ↩️ volver | 🔄 girar ciclo | 🔁 repetir | 📍 chincheta posicion |
    📌 chincheta | 🚩 bandera objetivo | 🏁 meta bandera | 🏳️ bandera blanca rendicion | 🏴 bandera negra | 🔴 rojo circulo | 🟠 naranja | 🟡 amarillo | 🟢 verde | 🔵 azul |
    🟣 morado | ⚫ negro | ⚪ blanco | 🟥 cuadrado rojo | 🟦 cuadrado azul | 🟩 cuadrado verde | 🟨 cuadrado amarillo | 🔺 triangulo | 🔷 rombo | ⭕ circulo |
    1️⃣ uno numero | 2️⃣ dos | 3️⃣ tres | 4️⃣ cuatro | 5️⃣ cinco | 6️⃣ seis | 🅰️ a letra | 🅱️ b letra | 🆘 socorro sos | 🔞 adultos`],
].map(([id, name, icon, list]) => ({
  id, name, icon,
  items: list.split('|').map(s => s.trim()).filter(Boolean).map(s => {
    const i = s.indexOf(' ');
    return i < 0 ? { ch: s, kw: '' } : { ch: s.slice(0, i), kw: s.slice(i + 1) };
  }),
}));
