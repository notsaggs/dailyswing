// Prueba los gráficos en automático con equipos simulados: cuánto tarda cada cuadro según el nivel, y si alguien está corriendo.
import assert from 'node:assert/strict';
import { crearAutomatico } from '../juego/src/calidad.js';
let reloj = 0; const cajon = () => { let m = null; return { leer: () => m, guardar: (o) => (m = o), ver: () => m }; };
// equipo(nivel, t) -> segundos por cuadro
function jugar(a, inicial, segundos, equipo, corriendo = () => true) {
  let n = inicial, res = 0; const cambios = []; for (let t = 0; t < segundos;) { const dt = equipo(n, t); t += dt; reloj += dt * 1000; const r = a.medir(dt, !corriendo(t)); if (r === 'resolucion') res++; else if (r !== null) { n = r; cambios.push([Math.round(t), n]); } } return { n, res, cambios };
}
const sesion = (mem, max, ...r) => { const a = crearAutomatico(mem, () => reloj); return jugar(a, a.empezar(max), ...r); }, HZ = 1 / 60, menu = () => false;

let m = cajon(), r = sesion(m, 2, 120, () => HZ); assert.deepEqual([r.n, r.cambios.length, m.ver()], [2, 0, null], 'un equipo rápido se queda en alto');
r = sesion(cajon(), 2, 60, (n, t) => (t > 10 && t < 11.5 ? 0.04 : HZ)); assert.equal(r.cambios.length, 0, 'un segundo y medio lento no cambia nada');
// Otro programa ocupa la placa quince segundos en plena carrera, y después se vuelve al menú
m = cajon(); r = sesion(m, 2, 200, (n, t) => (t > 10 && t < 25 ? 0.04 : HZ), (t) => t < 60); assert.equal(r.n, 2, 'se recupera'); assert(Math.min(...r.cambios.map((c) => c[1])) < 2 && r.cambios.every(([t, n], i, l) => !i || n < l[i - 1][1] || t >= 60), 'y no sube en medio de una carrera'); assert.equal(m.ver(), null, 'no queda guardado');
// Quedó en bajo la última vez, pero ahora anda bien
m = cajon(); m.guardar({ n: 0, veces: 1, t: reloj }); r = sesion(m, 2, 150, () => HZ, menu); assert.equal(r.n, 2, 'vuelve a alto');
// Un equipo que de verdad solo puede con medio: sube una vez, falla y no insiste
const medio = (n) => [HZ, HZ, 0.034][n]; m = cajon(); r = sesion(m, 2, 60, medio); assert.equal(r.n, 1); r = sesion(m, 2, 120, medio, menu); assert.equal(r.n, 1); assert(r.cambios.length <= 2); r = sesion(m, 2, 300, medio, menu); assert.deepEqual([r.n, r.cambios.length], [1, 0], 'ya sabe que no puede'); reloj += 8 * 864e5; r = sesion(m, 2, 120, medio, menu); assert.deepEqual([r.n, r.cambios.length], [1, 2], 'a la semana prueba otra vez');
// Muy lento: llega a bajo pronto y después achica la resolución
r = sesion(cajon(), 2, 60, (n) => [0.045, 0.06, 0.09][n]); assert.equal(r.n, 0); assert(r.cambios.at(-1)[0] < 32 && r.res > 0);
// Pantalla o batería limitada a 30: bajar no ayuda, así que se queda en alto
m = cajon(); r = sesion(m, 2, 90, () => 1 / 30); assert.equal(r.n, 2); assert.equal(r.res, 0); r = sesion(m, 2, 90, () => 1 / 30); assert.deepEqual([r.n, r.cambios.length], [2, 0], 'y la próxima vez ni lo intenta');
r = sesion(cajon(), 0, 60, () => 0.04); assert.equal(r.n, 0); assert(r.res > 0);
console.log('gráficos en automático bien: rápido, tirones, recuperación, equipo medio, lento y limitado a 30');
