# Dailyswing

Carreras diarias con gancho. Todos juegan los mismos mapas: cuatro por día, que abren juntos a las 00:00 UTC. La temática sale de la fecha; el recorrido, de una semilla al azar que el servidor inventa cuando empieza el día (`/api/mapa`), así nadie puede verlo antes. El primero se llama como la fecha y los otros llevan su número (`2026-12-26-3`).

## Jugar en tu computadora
`node servidor.mjs` y abrir http://localhost:5180
Para jugar desde otro equipo de la misma red: `node servidor.mjs --red` y abrir la dirección que muestra.
En la pausa, «Show FPS» muestra el rendimiento.
Para probar otro día: http://localhost:5180/?dia=2026-12-26 (o `?dia=2026-12-26-3` para su tercer mapa). `?mapa=3` es el tercero de hoy

Con `?mapa=noche-abc` se abre un mapa al azar (temáticas: barrio, nieve, desierto, noche, selva, islas, otono, volcan, dulce).
La primera vez hace falta `npm install`: trae el simulador de Cloudflare que usa la parte en línea.

## Publicar
1. `npx wrangler login` (una sola vez, con tu cuenta de Cloudflare).
2. `npx wrangler deploy`. Publica en https://dailyswing.lol.
3. `node pruebas/publicado.mjs https://dailyswing.lol` comprueba que todo funcione.

El mensaje diario de Discord sale a las 00:11 UTC y usa el secreto `DISCORD_WEBHOOK`.

## Archivos
- `juego/`: la página. No necesita compilarse.
  - `src/sim.js`: física. Los números para ajustar cómo se siente están en `P`, arriba de todo.
  - `src/mapa.js`: generador del mapa diario y bot. `src/temas.js`: forma del recorrido en cada temática. `src/estilos.js`: colores, fachadas y adornos.
  - `src/mate.js`: seno, coseno y demás, idénticos en todos los navegadores. `src/repeticion.js`: graba y repite una carrera.
  - `src/raton.js`: filtra los saltos falsos del ratón. El modo espectador está en `src/main.js` («Mirar carreras»).
  - `src/red.js`: conexión en línea. `src/rivales.js`: los demás jugadores. `src/nombre.js`: reglas del nombre.
  - `src/partida.js`: partidas de varias rondas entre amigos. `src/conectados.js`: lista de jugadores (Tab).
  - `src/idioma.js`: inglés por defecto y español. Los textos van como `'English|Español'`.
  - `src/barrio.js`: luz, casas, aros y niveles de gráficos (`NIVELES`). `src/calidad.js`: cuándo bajan o suben los gráficos en automático. `src/nubes.js`: nubes. `src/efectos.js`: brillo, desenfoque y color.
  - `src/personaje.js`: personaje. `src/adornos.js` y `src/banderas.js`: hilos, estelas (también de banderas) y auras. `src/aspecto.js`: opciones del vestuario. `src/vestuario.js`: su panel. `src/tienda.js`: la compra de efectos y el código para recuperarla; qué se vende y a cuánto está en `TIENDA`, de `aspecto.js`. Se paga en Ko-fi, que avisa a `/api/kofi`; la tienda publicada abre recién con el secreto `KOFI_TOKEN` y los productos de `KOFI_PRODUCTOS` (`wrangler.jsonc`). En la computadora hay además pagos de prueba.
  - `src/racha.js`: días seguidos. `src/logros.js`: los logros y su lista; lo que se gana con cada uno está en `PREMIOS`, en `aspecto.js`. Todo queda en el navegador del jugador.
  - `src/video.js`: arma el video de una carrera y lo que lleva escrito. `src/mp4.js`: el archivo. La carrera la vuelve a correr `main.js` con lo que se apretó en cada paso.
  - `src/main.js`: controles, cámara e interfaz. `src/sonido.js`: sonidos.
- `herramientas/preparar.mjs`: arma la copia reducida de Three.js que se descarga y la lista de archivos de `index.html`. Corre `npm run preparar` al usar algo nuevo de Three.js o al agregar un módulo; `npm test` avisa si falta. Three.js completo está en `herramientas/three/`.
- `servidor/worker.js`: ranking y salas en vivo (Cloudflare). Vuelve a simular cada carrera antes de aceptarla. `wrangler.jsonc`: su configuración.
- `pruebas/enlinea.mjs`: prueba la parte en línea. `pruebas/tienda.mjs`: prueba la tienda. `pruebas/trampas.mjs`: intenta copiar nombres, llenar rankings y quedarse con compras ajenas. `herramientas/tienda.mjs`: regala conjuntos o quita una compra devuelta (pide la clave de Ko-fi). `pruebas/acompanar.mjs`: jugadores simulados para ver el multijugador.
- `pruebas/logros.mjs`: prueba la racha, los premios y el archivo del video.
- `pruebas/partida.mjs`: prueba una partida entera con un reloj simulado, sin servidor. `pruebas/amigos.mjs <sala>`: jugadores simulados que juegan partidas en una sala.
- `pruebas/publicado.mjs`: prueba el juego ya publicado sin dejar tiempos en el ranking.
- `pruebas/mapas.mjs`: comprueba que los mapas se puedan terminar. `node pruebas/mapas.mjs 60 0` revisa 60 días desde el primero.
- `pruebas/piloto.mjs`: mide cuatro estilos de juego. El técnico tiene que ganar; el recto y el spam, perder.

Cambiar `sim.js`, `mapa.js` o `temas.js` cambia los mapas: publícalo todo junto, porque las carreras ya guardadas de ese día dejan de coincidir. `pruebas/mapas.mjs` avisa si cambia la temática del primer mapa. Cada mapa diario tiene un solo recorrido, y `pruebas/mapas.mjs` falla si alguno no se puede terminar.

El juego no es de código abierto: se puede leer y usar en privado, pero no publicarlo, copiarlo ni redistribuirlo (ver LICENSE). Three.js (MIT) y las fuentes Chango, Sofia Sans, Grandstander, Bungee, Oleo Script y Jersey 10 (OFL) incluyen su licencia en su carpeta.
