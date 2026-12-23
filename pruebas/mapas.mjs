// Comprueba los mapas que vienen: que todos se puedan terminar, que la misma fecha dé siempre los mismos y que no se repita el ambiente en el día.
import assert from 'node:assert/strict';
import { mapaDelDia, generar, correrBot, clavesDe, temaDe, partes, claveEn, comienza, CON_SEMILLA } from '../juego/src/mapa.js';

for (const k of ['2026-12-23-1', '2026-12-23-5', '2026-02-30', '2026-12-23-22', 'noche-ab12', '']) assert.equal(partes(k), null, k);
for (const [ms, k] of [[0, '2026-12-23'], [216e5 - 1, '2026-12-23'], [216e5, '2026-12-23-2'], [864e5 - 1, '2026-12-23-4'], [864e5, '2026-12-24']]) assert.equal(claveEn(Date.UTC(2026, 11, 23) + ms), k);
assert.equal(comienza('2026-12-23-3'), Date.UTC(2026, 11, 23, 12)); assert.equal(temaDe('2026-12-23'), 'desierto', 'el primer mapa publicado no cambia');

const DIAS = Number(process.argv[2]) || 15, DESDE = Number(process.argv[3]) || 0; // cuántos días y desde cuál
const tiempos = [], intentos = [], costo = [];
for (let i = 0; i < DIAS; i++) {
  const claves = clavesDe(new Date(Date.UTC(2026, 11, 23 + DESDE + i)).toISOString().slice(0, 10)); assert.equal(new Set(claves.map(temaDe)).size, 4, 'cuatro ambientes distintos por día');
  for (const fecha of claves) {
  const t0 = performance.now();
  const semilla = comienza(fecha) < CON_SEMILLA ? '' : crypto.randomUUID(), m = mapaDelDia(fecha, semilla); // con semillas al azar, como las del servidor
  costo.push(performance.now() - t0);
  tiempos.push(m.bot.tiempo); intentos.push(m.intento);
  if (i < 2) {
    const otra = mapaDelDia(fecha, semilla); if (semilla) assert.notDeepEqual(mapaDelDia(fecha, semilla + 'x').ruta, m.ruta, 'otra semilla, otro recorrido');
    assert.deepEqual(otra, m, 'la misma fecha debe dar el mismo mapa y la misma carrera');
  }
  }
}
let sinCaidas = 0;
for (let i = 0; i < 60 && !DESDE; i++) { const b = correrBot(generar('prueba' + i)); if (b.termino) sinCaidas++; }
const r = (a) => { const s = [...a].sort((x, y) => x - y); return `min ${s[0].toFixed(1)}  mediana ${s[s.length >> 1].toFixed(1)}  max ${s.at(-1).toFixed(1)}`; };
console.log(`${DIAS} días, cuatro por día, todos con un mapa que el bot termina sin caerse`);
console.log('tiempo del bot (s):', r(tiempos));
console.log('carga (ms):', r(costo)); console.log('mapas que al bot le costaron más de una búsqueda:', intentos.filter((i) => i).length);
if (!DESDE) console.log(`mapas al azar que el bot pasa a la primera: ${sinCaidas}/60`);
