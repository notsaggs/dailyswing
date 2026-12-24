// Prueba el juego ya publicado sin dejar tiempos en el ranking: las carreras llevan un byte de más,
// así el servidor las repite enteras y al final las rechaza.
// Uso: node pruebas/publicado.mjs https://direccion-del-juego
import assert from 'node:assert/strict';
import { mapaDelDia, fechaDe, clavesDe } from '../juego/src/mapa.js';
import { crearEstado, paso } from '../juego/src/sim.js';
import { crearGrabadora, repetir, fino } from '../juego/src/repeticion.js';
const base = process.argv[2].replace(/\/$/, ''), url = base.replace('http', 'ws') + '/api/vivo', { mapa, semilla } = await (await fetch(base + '/api/mapa')).json(), mundo = mapaDelDia(mapa, semilla);
const e = crearEstado(mundo), g = crearGrabadora(), en = { yaw: 0, pitch: 0.06, adelante: 1, lado: 0, gancho: false, salto: false, dash: false, volver: false }; let y = 0;
while (!e.termino && e.tick < 120 * 200) {
  const a = mundo.aros[e.aro], d = Math.atan2(-(a.x - e.x), -(a.z - e.z)) - y; y += Math.max(-0.03, Math.min(0.03, Math.atan2(Math.sin(d), Math.cos(d)))); en.yaw = fino(y);
  en.gancho = e.gancho ? !(e.tGancho > 0.5 && Math.atan2(e.vy, Math.hypot(e.vx, e.vz)) > 0.55 || e.tGancho > 3) : !e.apretado && (e.vy < -8 || e.piso);
  paso(mundo, e, en); if (e.empezo) g.anotar(en);
}
for (const k of clavesDe(mapa)) assert.equal((await (await fetch(base + '/api/mapa?k=' + k)).json()).mapa, k, 'los cuatro de hoy están abiertos');
const futuro = fechaDe(Date.now() + 7 * 864e5); assert.equal((await (await fetch(base + '/api/mapa?k=' + futuro)).json()).mapa, mapa, 'un mapa futuro no se entrega');
const datos = g.texto(); assert(repetir(mundo, datos), 'la carrera de prueba llega'); const conSobra = btoa(atob(datos) + '\x01'); assert.equal(repetir(mundo, conSobra), null);
const sala = Math.random().toString(36).slice(2, 8), id = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
const conectar = (nombre) => new Promise((ok, mal) => {
  const ws = new WebSocket(url, { headers: { Origin: base } }), esperan = [], cola = [];
  ws.onmessage = (m) => { const o = JSON.parse(m.data), i = esperan.findIndex((x) => x.t === o.t); if (i >= 0) esperan.splice(i, 1)[0].ok(o); else cola.push(o); };
  const j = { ws, manda: (o) => ws.send(JSON.stringify(o)), espera: (t) => new Promise((ok, mal) => { const i = cola.findIndex((x) => x.t === t); if (i >= 0) return ok(cola.splice(i, 1)[0]); esperan.push({ t, ok }); setTimeout(() => mal(new Error(`${nombre} no recibió ${t}`)), 8000).unref(); }) };
  ws.onerror = () => mal(new Error('No se pudo conectar')); ws.onopen = () => { j.manda({ t: 'hola', id: id(), nombre, mapa, sala, aspecto: {} }); ok(j); };
});
const medir = async (f) => { const t = performance.now(); await f(); return Math.round(performance.now() - t); };
const a = await conectar('Ana'); await a.espera('sala'); const b = await conectar('Beto'); assert.equal((await b.espera('sala')).gente.length, 1); await a.espera('entra');
const vivo = []; for (let i = 0; i < 15; i++) { vivo.push(await medir(async () => { b.manda({ t: 'm', e: 1, q: [[i, 2, 3, 4]] }); await a.espera('m'); })); await new Promise((r) => setTimeout(r, 120)); }
const antes = (a.manda({ t: 'ranking', mapa }), await a.espera('ranking')).total;
const reps = []; for (let i = 0; i < 15; i++) { const j = i % 2 ? a : b; reps.push(await medir(async () => { j.manda({ t: 'carrera', mapa, datos: conSobra }); assert.equal((await j.espera('rechazo')).motivo, 'datos'); })); await new Promise((r) => setTimeout(r, 900)); }
a.manda({ t: 'ranking', mapa }); assert.equal((await a.espera('ranking')).total, antes, 'el ranking queda igual');
const orden = (l) => l.sort((x, y) => x - y); orden(vivo); orden(reps);
console.log(`posiciones entre dos jugadores: ${vivo[7]} ms, la peor ${vivo.at(-1)} ms`); console.log(`carrera de ${(e.tick / 120).toFixed(1)} s repetida 15 veces en el servidor: ${reps[7]} ms, la peor ${reps.at(-1)} ms`); console.log(`ranking sin cambios: ${antes} tiempos`);
process.exit(0);
