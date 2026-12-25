// Comprueba los mapas que vienen: que todos se puedan terminar, que la misma fecha dé siempre los mismos y que no se repita el ambiente en el día.
import assert from 'node:assert/strict';
import { mapaDelDia, generar, correrBot, clavesDe, temaDe, partes, comienza, CON_SEMILLA, CON_NIVELES, CON_TRAMPAS, FACIL, MEDIO } from '../juego/src/mapa.js';
import { P, crearEstado, paso } from '../juego/src/sim.js';
import { PAUSA } from '../juego/src/laseres.js';

for (const k of ['2026-12-23-1', '2026-12-23-5', '2026-02-30', '2026-12-23-22', 'noche-ab12', '']) assert.equal(partes(k), null, k);
for (const k of clavesDe('2026-12-23')) assert.equal(comienza(k), Date.UTC(2026, 11, 23), 'los cuatro abren juntos'); assert.equal(temaDe('2026-12-23'), 'desierto', 'el primer mapa publicado no cambia');
assert.deepEqual(['2026-12-23', '2026-12-24', '2026-12-25'].flatMap(clavesDe).map(temaDe).join(' '), 'desierto otono dulce volcan islas selva noche barrio nieve islas desierto otono', 'los ambientes de los días ya jugados no cambian');

const DIAS = Number(process.argv[2]) || 15, DESDE = Number(process.argv[3]) || 0; // cuántos días y desde cuál
const tiempos = [], intentos = [], costo = [];
for (let i = 0; i < DIAS; i++) {
  const claves = clavesDe(new Date(Date.UTC(2026, 11, 23 + DESDE + i)).toISOString().slice(0, 10)); assert.equal(new Set(claves.map(temaDe)).size, 4, 'cuatro ambientes distintos por día');
  for (const fecha of claves) {
  const t0 = performance.now();
  const semilla = comienza(fecha) < CON_SEMILLA ? '' : crypto.randomUUID(), m = mapaDelDia(fecha, semilla); // con semillas al azar, como las del servidor
  costo.push(performance.now() - t0);
  const n = m.laseres?.length ?? 0, q = m.trampas?.length ?? 0; if (comienza(fecha) >= CON_TRAMPAS) assert(m.nivel === FACIL ? !n && (q === 2 || q === 1 && m.tema === 'desierto') : m.nivel === MEDIO ? q === 3 && (n === 2 || n === 3) : q === 4 && n === 4, `trampas y láseres según el nivel: ${fecha} nivel ${m.nivel}, ${q} y ${n}`); else if (assert(!m.trampas, 'sin trampas antes de tiempo'), comienza(fecha) < CON_NIVELES) assert(m.antes && m.nivel === undefined && !n, 'los días ya jugados no cambian'); else assert(!m.antes && [n === 0, n === 2 || n === 3, n === 8][m.nivel], 'láseres según el nivel');
  tiempos.push(m.bot.tiempo); intentos.push(m.intento);
  if (i < 2) {
    const otra = mapaDelDia(fecha, semilla); if (semilla) assert.notDeepEqual(mapaDelDia(fecha, semilla + 'x').ruta, m.ruta, 'otra semilla, otro recorrido');
    assert.deepEqual(otra, m, 'la misma fecha debe dar el mismo mapa y la misma carrera');
  }
  }
}
// Tocar un láser: explota, el reloj sigue y vuelve al último aro. Los tres niveles salen, y el difícil es el menos común
{
  const m = generar('noche-laser2/0'), i = m.laseres.findIndex((l) => l.tipo === 'piso'), l = m.laseres[i], e = crearEstado(m), en = { yaw: l.yaw, pitch: 0, adelante: 1, lado: 0 }; let explota = 0, espera = 0;
  Object.assign(e, { empezo: true, piso: false, aro: i + 1, x: l.x + Math.sin(l.yaw) * 4, z: l.z + Math.cos(l.yaw) * 4, y: l.y - 9, vx: -Math.sin(l.yaw) * 30, vz: -Math.cos(l.yaw) * 30 });
  for (let k = 0; k < 200 && !e.caidas; k++) { paso(m, e, en); if (e.eventos.includes('explota')) explota++; else if (explota) espera++; }
  assert.deepEqual([explota, e.caidas, e.aro, Math.abs(espera / 120 - PAUSA) < 0.02], [1, 1, i + 1, true]); assert(Math.hypot(e.x - m.aros[i].x, e.z - m.aros[i].z) < 1, 'vuelve al último aro');
  const c = [0, 0, 0]; for (let k = 0; k < 300; k++) c[generar(`noche-n${k}/0`).nivel]++; assert(c[0] > c[2] && c[1] > 60 && c[2] > 45, 'los tres niveles: ' + c);
}
// Tocar un aro alcanza, aunque el centro del cuerpo pase por fuera del borde. En la meta cuenta también la banda a cuadros. De más lejos, no
{
  const m = generar('toque/0'), ult = m.aros.length - 1; m.cajas = []; m.trampas = m.moviles = m.laseres = undefined; for (const a of m.aros) delete a.mueve;
  const pasa = (i, lejos, mundo = m) => {
    const a = m.aros[i], s = Math.sin(a.yaw), c = Math.cos(a.yaw), e = crearEstado(m), en = { yaw: a.yaw, pitch: 0, adelante: 0, lado: 0 };
    return [[c, 0, -s], [-c, 0, s], [0, 1, 0]].map(([x, y, z]) => { const f = { ...e, parciales: [], eventos: [], empezo: true, piso: false, aro: i, x: a.x + x * (a.r + lejos) + s * 6, y: a.y + y * (a.r + lejos), z: a.z + z * (a.r + lejos) + c * 6, vx: -s * 40, vy: 3.4, vz: -c * 40, fijo: 0 }; for (let k = 0; k < 36; k++) paso(mundo, f, en); return f.aro > i; });
  };
  assert.deepEqual([pasa(3, 1.5), pasa(3, 2.6), pasa(ult, P.banda + 1.5), pasa(ult, P.banda + 2.6)], [[true, true, true], [false, false, false], [true, true, true], [false, false, false]]);
  assert.deepEqual([pasa(3, -1, { ...m, sinToque: true }), pasa(3, 1.5, { ...m, sinToque: true })], [[true, true, true], [false, false, false]], 'la regla de antes, para quien no recargó');
}
let sinCaidas = 0;
for (let i = 0; i < 60 && !DESDE; i++) { const b = correrBot(generar('prueba' + i)); if (b.termino) sinCaidas++; }
const r = (a) => { const s = [...a].sort((x, y) => x - y); return `min ${s[0].toFixed(1)}  mediana ${s[s.length >> 1].toFixed(1)}  max ${s.at(-1).toFixed(1)}`; };
console.log(`${DIAS} días, cuatro por día, todos con un mapa que el bot termina sin caerse`);
console.log('tiempo del bot (s):', r(tiempos));
console.log('carga (ms):', r(costo)); console.log('mapas que al bot le costaron más de una búsqueda:', intentos.filter((i) => i).length);
if (!DESDE) console.log(`mapas al azar que el bot pasa a la primera: ${sinCaidas}/60`);
