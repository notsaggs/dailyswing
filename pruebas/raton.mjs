// Mueve un ratón simulado a distintos Hz: los saltos falsos no deben girar la vista y los giros reales no deben perderse.
import assert from 'node:assert/strict';
import { crearFiltro } from '../juego/src/raton.js';
const correr = (hz, pasos) => { let x = 0; const f = crearFiltro((dx) => (x += dx)); f.reiniciar(0); let t = 100; for (const dx of pasos) f.mover(dx, 0, t += 1000 / hz); return x; };
const suma = (l) => l.reduce((a, b) => a + b, 0);
for (const hz of [60, 125, 500, 1000]) {
  const k = 1000 / hz, suave = Array.from({ length: 200 }, (_, i) => Math.round(Math.sin(i / 20) * 1.2 * k) || 1);
  assert.equal(correr(hz, suave), suma(suave), `movimiento normal a ${hz} Hz`);
  for (const salto of [150, -400, 960, -3000]) { const con = [...suave]; con.splice(77, 0, salto); assert.equal(correr(hz, con), suma(suave), `salto de ${salto} a ${hz} Hz`); }
  const doble = [...suave]; doble.splice(77, 0, 700, -700); assert(Math.abs(correr(hz, doble) - suma(suave)) < 1, `ida y vuelta a ${hz} Hz`);
  // Giro brusco: arranca de quieto hasta 9 px por ms
  const giro = [...Array(20).fill(1), ...Array.from({ length: Math.ceil(120 / k) }, (_, i, l) => Math.round(9 * k * Math.sin(Math.PI * (i + 0.5) / Math.ceil(120 / k)))), ...Array(20).fill(1)];
  const queda = correr(hz, giro) / suma(giro); assert(queda > 0.97 && queda < 1.01, `giro brusco a ${hz} Hz conserva ${(queda * 100).toFixed(0)} %`);
}
console.log('ratón bien: 60, 125, 500 y 1000 Hz');
