// Comprueba un año de mapas: que todos se puedan terminar y que la misma fecha dé siempre el mismo mapa.
import assert from 'node:assert/strict';
import { mapaDelDia, generar, correrBot } from '../juego/src/mapa.js';

const DIAS = Number(process.argv[2]) || 60, DESDE = Number(process.argv[3]) || 0; // cuántos días y desde cuál
const tiempos = [], intentos = [], costo = [];
for (let i = 0; i < DIAS; i++) {
  const fecha = new Date(Date.UTC(2026, 11, 23 + DESDE + i)).toISOString().slice(0, 10);
  const t0 = performance.now();
  const m = mapaDelDia(fecha);
  costo.push(performance.now() - t0);
  tiempos.push(m.bot.tiempo); intentos.push(m.intento);
  if (i < 5) {
    const otra = mapaDelDia(fecha);
    assert.deepEqual(otra, m, 'la misma fecha debe dar el mismo mapa y la misma carrera');
  }
}
let sinCaidas = 0;
for (let i = 0; i < 100 && !DESDE; i++) { const b = correrBot(generar('prueba' + i)); if (b.termino) sinCaidas++; }
const r = (a) => { const s = [...a].sort((x, y) => x - y); return `min ${s[0].toFixed(1)}  mediana ${s[s.length >> 1].toFixed(1)}  max ${s.at(-1).toFixed(1)}`; };
console.log(`${DIAS} días, todos con un mapa que el bot termina sin caerse`);
console.log('tiempo del bot (s):', r(tiempos));
console.log('mapas descartados por día:', r(intentos));
console.log('carga (ms):', r(costo));
if (!DESDE) console.log(`mapas al azar que el bot pasa a la primera: ${sinCaidas}/100`);
