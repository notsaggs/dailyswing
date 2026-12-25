// Prueba la parte en línea con jugadores simulados. Necesita el servidor andando: node servidor.mjs
// Uso: node pruebas/enlinea.mjs [ws://localhost:5180/api/vivo]
import assert from 'node:assert/strict';
import { mapaDelDia, claveDe } from '../juego/src/mapa.js';
import { DT, crearEstado, paso } from '../juego/src/sim.js';
import { crearGrabadora, repetir, fino } from '../juego/src/repeticion.js';
const URL_ = process.argv[2] || 'ws://localhost:5180/api/vivo';
const mapa = new Date(Date.UTC(2031, 0, 1 + Math.floor(Math.random() * 3e4))).toISOString().slice(0, 10), HTTP = URL_.replace(/^ws/, 'http').replace('/api/vivo', '/api/mapa?k=');
const delServidor = async (k) => { const o = await (await fetch(HTTP + k)).json(); assert.equal(o.mapa, k); assert.match(o.semilla, /^[0-9a-f]{24}$/); return mapaDelDia(k, o.semilla); }, mundo = await delServidor(mapa); // una fecha lejana, para no tocar el ranking de hoy
const id = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');

// Corre con un piloto sencillo y graba
function correr(suelta, mapaDe = mundo) {
  const mundo = mapaDe;
  const e = crearEstado(mundo), g = crearGrabadora(), en = { yaw: 0, pitch: 0.06, adelante: 1, lado: 0, gancho: false, salto: false, dash: false, volver: false };
  let y = 0;
  while (!e.termino && e.tick < 120 * 200) {
    const a = mundo.aros[e.aro], d = Math.atan2(-(a.x - e.x), -(a.z - e.z)) - y; y += Math.max(-0.03, Math.min(0.03, Math.atan2(Math.sin(d), Math.cos(d)))); en.yaw = fino(y);
    en.gancho = e.gancho ? !(e.tGancho > 0.5 && Math.atan2(e.vy, Math.hypot(e.vx, e.vz)) > suelta || e.tGancho > 3) : !e.apretado && (e.vy < -8 || e.piso);
    paso(mundo, e, en); if (e.empezo) g.anotar(en);
  }
  return { tics: e.tick, datos: g.texto(), termino: e.termino };
}
function conectar(nombre, extra = {}) {
  const ws = new WebSocket(URL_), cola = [], esperan = [];
  ws.onmessage = (m) => { const o = JSON.parse(m.data), i = esperan.findIndex((x) => x.t === o.t); if (i >= 0) esperan.splice(i, 1)[0].ok(o); else cola.push(o); };
  const j = { ws, id: id(), manda: (o) => ws.send(JSON.stringify(o)), cola,
    espera: (t) => new Promise((ok, mal) => { const i = cola.findIndex((x) => x.t === t); if (i >= 0) return ok(cola.splice(i, 1)[0]); esperan.push({ t, ok }); setTimeout(() => mal(new Error(`${nombre} no recibió ${t}`)), 8000).unref(); }) };
  return new Promise((ok, mal) => { ws.onerror = () => mal(new Error('No se pudo conectar a ' + URL_)); ws.onopen = () => { j.manda({ t: 'hola', id: j.id, nombre, mapa, sala: '', aspecto: {}, ...extra }); ok(j); }; });
}

// Los nombres quedan reservados, así que cada corrida usa otros
const X = Math.random().toString(36).slice(2, 6), ANA = 'Ana' + X, BETO = `bBeto${X}b`, CARO = 'Caro' + X;
const carreras = [0.55, 0.45, 0.65, 0.75].map((s) => correr(s)).filter((c) => c.termino).sort((a, b) => a.tics - b.tics);
assert(carreras.length >= 2);
let t = performance.now(); for (const c of carreras) assert.equal(repetir(mundo, c.datos).tics, c.tics, 'repetir da el mismo tiempo');
console.log(`repetición exacta en ${carreras.length} carreras, ${((performance.now() - t) / carreras.length).toFixed(1)} ms y ${(carreras[0].datos.length / 1024).toFixed(1)} KB cada una`);

const a = await conectar(ANA); assert.equal((await a.espera('sala')).gente.length, 0);
const b = await conectar(`<b>Beto${X}</b>`); const s = await b.espera('sala');
assert.equal(s.nombre, BETO, 'el nombre llega limpio'); assert.equal(s.gente[0].nombre, ANA); assert.equal((await a.espera('entra')).nombre, BETO);
const c = await conectar(CARO, { sala: 'amigos' }); assert.equal((await c.espera('sala')).gente.length, 0, 'la sala de amigos está aparte');
b.manda({ t: 'm', e: 1, q: [[1, 2, 3, 4], [80, 2, 3, 4, 5, 6, 7]] }); assert.deepEqual((await a.espera('m')).q[1], [80, 2, 3, 4, 5, 6, 7]);
b.manda({ t: 'm', e: 1, q: [['x', 2, 3, 4]] }); // inválido: no se reenvía

// Chat: llega limpio al grupo, no sale de la sala, y se frena a quien repite o va muy rápido
b.manda({ t: 'chat', x: '  hola\n  <b>che</b>\u202e ' }); let m = await a.espera('chat'); assert.deepEqual([m.nombre, m.x, m.yo], [BETO, 'hola <b>che</b>', undefined]); assert.equal((await b.espera('chat')).yo, 1);
b.manda({ t: 'chat', x: 'fvck fuck F.U puta computadora grape mira discord.gg/abc y https://x.co/1' }); assert.equal((await a.espera('chat')).x, 'fvck *** F.U *** computadora grape mira *** y ***');
b.manda({ t: 'chat', x: 7 }); b.manda({ t: 'chat', x: ' \n ' }); b.manda({ t: 'chat', x: 'ñ'.repeat(300) }); assert.equal((await a.espera('chat')).x.length, 90);
b.manda({ t: 'chat', x: 'cuarto seguido' }); await b.espera('freno'); assert.equal(a.cola.filter((x) => x.t === 'chat').length, 0); assert.equal(c.cola.filter((x) => x.t === 'chat').length, 0, 'el chat no sale de la sala'); await new Promise((ok) => setTimeout(ok, 2500)); // recupera el cupo de mensajes

// Ojito: el mirado sabe cuántos lo miran, y se descuenta al dejar de mirar o al irse
const nAna = s.gente[0].n; b.cola.length = a.cola.length = 0;
b.manda({ t: 'miro', n: nAna }); assert.equal((await a.espera('ojos')).c, 1); b.manda({ t: 'miro', n: 0 }); assert.equal((await a.espera('ojos')).c, 0);
const d = await conectar('Dana'); await d.espera('sala'); d.manda({ t: 'miro', n: nAna }); assert.equal((await a.espera('ojos')).c, 1); d.ws.close(); assert.equal((await a.espera('ojos')).c, 0);
c.manda({ t: 'miro', n: nAna }); a.manda({ t: 'miro', n: nAna }); await new Promise((ok) => setTimeout(ok, 1500)); assert.equal(a.cola.filter((x) => x.t === 'ojos').length, 0, 'ni desde otra sala ni a uno mismo'); a.cola.length = b.cola.length = 0;

const [rapida, lenta] = [carreras[0], carreras.at(-1)];
a.manda({ t: 'carrera', mapa, datos: lenta.datos }); let p = await a.espera('puesto'); assert.deepEqual([p.puesto, p.total, p.tics], [1, 1, lenta.tics]); assert.equal((await b.espera('llego')).nombre, ANA);
b.manda({ t: 'rival', mapa }); let r = await b.espera('rival'); assert.equal(r.nombre, ANA); assert(r.rastro.length > 100);
b.manda({ t: 'carrera', mapa, datos: rapida.datos }); p = await b.espera('puesto'); assert.equal(p.puesto, 1); assert.equal(p.total, 2);
a.manda({ t: 'ranking', mapa }); r = await a.espera('ranking'); assert.deepEqual([r.puesto, r.total, r.top[0][0], r.conectados >= 3], [2, 2, BETO, true]);
c.manda({ t: 'rival', mapa }); r = await c.espera('rival'); assert.equal(r.nombre, BETO, 'quien no corrió ve al mejor, no al último'); b.manda({ t: 'rival', mapa }); assert.equal((await b.espera('rival')).rastro, undefined, 'el primero corre contra el bot');
a.manda({ t: 'ver', mapa, puesto: 1 }); r = await a.espera('ver'); assert.deepEqual([r.nombre, r.tics, r.rastro.length > 100], [BETO, rapida.tics, true]);
await new Promise((ok) => setTimeout(ok, 2500)); // recupera el cupo de mensajes
for (const puesto of [9, 4, 3]) a.manda({ t: 'ver', mapa, puesto }); r = await a.espera('ver'); assert.deepEqual([r.puesto, r.rastro], [3, undefined], 'solo se miran los tres primeros');
// Global del día: más mapas primero, y con la misma cantidad, menos tiempo en total
assert.deepEqual(p.dia, { puesto: 1, total: 2, hechos: 1 });
await new Promise((ok) => setTimeout(ok, 2500)); const otro = claveDe(mapa, 3), segunda = correr(0.55, await delServidor(otro)); assert(segunda.termino);
a.manda({ t: 'carrera', mapa: otro, datos: segunda.datos }); p = await a.espera('puesto'); assert.deepEqual([p.mapa, p.puesto, p.total, p.dia], [otro, 1, 1, { puesto: 1, total: 2, hechos: 2 }]);
b.manda({ t: 'ranking', mapa }); r = await b.espera('ranking'); assert.equal(r.puesto, 1); assert.deepEqual(r.dia, { top: [[ANA, lenta.tics + segunda.tics, 2], [BETO, rapida.tics, 1]], puesto: 2, tics: rapida.tics, hechos: 1, total: 2 });
a.manda({ t: 'carrera', mapa: mapa + '-5', datos: segunda.datos }); p = await a.espera('rechazo'); assert.deepEqual([p.motivo, p.mapa], ['fecha', mapa + '-5']);
await new Promise((ok) => setTimeout(ok, 3000));
// Un cambio chico a veces igual llega a la meta, y ahí es una carrera válida: se busca uno que no llegue
const roto = [4, 40, 200, 400, 800].map((n) => rapida.datos.slice(0, 400) + 'A'.repeat(n) + rapida.datos.slice(400 + n)).find((x) => !repetir(mundo, x)); assert(roto);
for (const datos of [roto, 'basura!', '', 7, rapida.datos.slice(0, 1000)]) { c.manda({ t: 'carrera', mapa, datos }); assert.equal((await c.espera('rechazo')).motivo, 'datos'); await new Promise((ok) => setTimeout(ok, 1300)); }
assert.equal(a.cola.filter((x) => x.t === 'm').length, 0, 'lo inválido no llega a los demás');
// Nombres: uno por persona, aunque cambien mayúsculas, acentos o espacios. Quien lo pide segundo queda con un número o con el que ya tenía
const u = 'Zoe' + Math.random().toString(36).slice(2, 7), n1 = await conectar(u); r = await n1.espera('sala'); assert.deepEqual([r.nombre, r.ocupado], [u, undefined]);
const n2 = await conectar(u.toUpperCase().replace('Z', 'Z ').replace('E', 'É')); r = await n2.espera('sala'); assert.notEqual(r.nombre, u); assert.match(r.nombre, / 2$/); assert(r.ocupado); const quedo = r.nombre;
const saluda = async (j, nombre, id = j.id) => { j.manda({ t: 'hola', id, nombre, mapa, sala: '', aspecto: {} }); return j.espera('sala'); };
r = await saluda(n2, u); assert.deepEqual([r.nombre, r.ocupado], [quedo, u], 'sigue con el suyo'); assert.equal((await saluda(n1, u)).nombre, u, 'el dueño lo conserva');
assert.equal((await saluda(n1, u + 'b')).nombre, u + 'b'); assert.equal((await saluda(n2, u)).nombre, u, 'al cambiarlo queda libre'); assert.notEqual((await saluda(n2, 'B0T')).nombre, 'B0T'); n1.ws.close(); n2.ws.close();
const feo = await conectar('Hitl3r'); assert(!/hitl/i.test((await feo.espera('sala')).nombre));

// Grupos de 12, y corte a quien inunda
// Estilo del nombre: llega a los demás, al chat y a la lista; lo que no existe se ignora y el de siempre no ocupa nada
const e1 = await conectar('Estilo', { sala: 'estilos', aspecto: { nletra: 2, ncolor: 4, nborde: 99, nanima: 5 } }), e2 = await conectar('Comun', { sala: 'estilos' }); await e1.espera('sala'); r = await e2.espera('sala');
assert.deepEqual(['nletra', 'ncolor', 'nborde', 'nanima'].map((k) => r.gente[0].aspecto[k]), [2, 4, 0, 5]); e1.manda({ t: 'chat', x: 'hola' }); assert.deepEqual((await e2.espera('chat')).e, [2, 4, 0, 5]); assert.deepEqual((await e1.espera('chat')).e, [2, 4, 0, 5]); e2.manda({ t: 'chat', x: 'buenas' }); assert.equal((await e1.espera('chat')).e, undefined);
e2.manda({ t: 'quienes', mapa }); assert.deepEqual((await e2.espera('quienes')).lista.map((x) => x.e ?? 0).sort(), [0, [2, 4, 0, 5]].sort()); e1.ws.close(); e2.ws.close();
const muchos = await Promise.all(Array.from({ length: 9 }, (_, i) => conectar('J' + i))); const cuantos = await Promise.all(muchos.map(async (j) => (await j.espera('sala')).gente.length)); assert(Math.max(...cuantos) <= 11);
const cerro = new Promise((ok) => (muchos[0].ws.onclose = (ev) => ok(ev.code))); for (let i = 0; i < 400; i++) muchos[0].manda({ t: 'm', e: 1, q: [] }); assert.equal(await cerro, 1008);
b.ws.close(); await a.espera('sale');
for (const j of [a, c, feo, ...muchos]) j.ws.close();
console.log('en línea: sala, amigos, posiciones, rankings, fantasma, chat, ojito, nombres, rechazos y límites bien'); process.exit(0);
