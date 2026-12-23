# Dailyswing

Carrera diaria con gancho. El mapa sale de la fecha (UTC), así que todos juegan el mismo.

## Jugar en tu computadora
`node servidor.mjs` y abrir http://localhost:5180
Para jugar desde otro equipo de la misma red: `node servidor.mjs --red` y abrir la dirección que muestra.
En la pausa, «Show FPS» muestra el rendimiento.
Para probar otro día: http://localhost:5180/?dia=2026-12-26

Con `?mapa=noche-abc` se abre un mapa al azar (temáticas: barrio, nieve, desierto, noche, selva).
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
  - `src/idioma.js`: inglés por defecto y español. Los textos van como `'English|Español'`.
  - `src/barrio.js`: luz, casas, aros y niveles de gráficos (`NIVELES`). `src/nubes.js`: nubes. `src/efectos.js`: brillo, desenfoque y color.
  - `src/personaje.js`: personaje. `src/aspecto.js`: opciones del vestuario. `src/vestuario.js`: su panel.
  - `src/main.js`: controles, cámara e interfaz. `src/sonido.js`: sonidos.
- `servidor/worker.js`: ranking y salas en vivo (Cloudflare). Vuelve a simular cada carrera antes de aceptarla. `wrangler.jsonc`: su configuración.
- `pruebas/enlinea.mjs`: prueba la parte en línea. `pruebas/acompanar.mjs`: jugadores simulados para ver el multijugador.
- `pruebas/publicado.mjs`: prueba el juego ya publicado sin dejar tiempos en el ranking.
- `pruebas/mapas.mjs`: comprueba que los mapas se puedan terminar. `node pruebas/mapas.mjs 60 0` revisa 60 días desde el primero.
- `pruebas/piloto.mjs`: mide cuatro estilos de juego. El técnico tiene que ganar; el recto y el spam, perder.

Cambiar `sim.js`, `mapa.js` o `temas.js` cambia los mapas: publícalo todo junto y cerca del cambio de día (00:00 UTC), porque las carreras ya guardadas dejan de coincidir. El servidor usa siempre el primer intento de cada fecha, así que `pruebas/mapas.mjs` tiene que mostrar 0 mapas descartados.

Three.js (MIT) y las fuentes Chango y Sofia Sans (OFL) incluyen su licencia en su carpeta.
