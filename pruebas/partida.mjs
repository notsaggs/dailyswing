// Prueba las partidas entre amigos, los canales del chat y la lista de conectados con el servidor de verdad, pero con un reloj simulado: no hace falta tenerlo andando.
// Uso: node pruebas/partida.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { mundoDe } from '../juego/src/mapa.js';
import { crearEstado, paso } from '../juego/src/sim.js';
import { crearGrabadora, fino } from '../juego/src/repeticion.js';
registerHooks({ resolve: (e, c, sigue) => (e === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : sigue(e, c)) });
globalThis.WebSocketRequestResponsePair = class {};
const { Mundo } = await import('../servidor/worker.js');
let reloj = Date.UTC(2031, 0, 5, 12), alarma = null; Date.now = () => reloj;
const db = new DatabaseSync(':memory:'), exec = (q, ...v) => { if (!v.length && /;\s*\S/.test(q)) { db.exec(q); return []; } const s = db.prepare(q); return /^\s*SELECT/i.test(q) ? s.all(...v) : (s.run(...v), []); };
const conexiones = [], ctx = { storage: { sql: { exec }, setAlarm: (t) => { alarma = t; }, deleteAlarm: () => { alarma = null; } }, setWebSocketAutoResponse() {}, getWebSockets: () => conexiones, getTags: () => ['ip:local'] };
let mundo = new Mundo(ctx, {});
async function avanzar(ms) { const fin = reloj + ms; while (alarma !== null && alarma <= fin) { reloj = Math.max(reloj, alarma); alarma = null; await mundo.alarm(); } reloj = fin; }
let nIds = 0;
function entrar(nombre, sala = 'amigos', id = (++nIds).toString(16).padStart(32, '0')) {
  const j = { id, nombre, recibido: [], p: null, dato: null, serializeAttachment: (d) => { j.dato = structuredClone(d); }, deserializeAttachment: () => j.dato, close() {},
    send(m) { const o = JSON.parse(m); j.recibido.push(o); if (o.t === 'partida') j.p = o; } };
  j.manda = (o) => mundo.webSocketMessage(j, JSON.stringify(o)); j.hola = (mapa = '2031-01-05') => j.manda({ t: 'hola', id, nombre, mapa, sala, aspecto: {} }); j.irse = () => { conexiones.splice(conexiones.indexOf(j), 1); mundo.webSocketClose(j, 1000); };
  conexiones.push(j); j.hola(); return j;
}
function correr(mapa, suelta) {
  const m = mundoDe(mapa, ''), e = crearEstado(m), g = crearGrabadora(), en = { yaw: 0, pitch: fino(0.06), adelante: 1, lado: 0, gancho: false, salto: false, dash: false, volver: false }; let y = 0;
  while (!e.termino && e.tick < 120 * 85) {
    const a = m.aros[e.aro], d = Math.atan2(-(a.x - e.x), -(a.z - e.z)) - y; y += Math.max(-0.03, Math.min(0.03, Math.atan2(Math.sin(d), Math.cos(d)))); en.yaw = fino(y);
    en.gancho = e.gancho ? !(e.tGancho > 0.5 && Math.atan2(e.vy, Math.hypot(e.vx, e.vz)) > suelta || e.tGancho > 3) : !e.apretado && (e.vy < -8 || e.piso); paso(m, e, en); if (e.empezo) g.anotar(en);
  }
  return { tics: e.tick, datos: g.texto(), termino: e.termino };
}

const ana = entrar('Ana'); assert.deepEqual([ana.p.gente, ana.p.fase], [1, undefined]); ana.manda({ t: 'partida' }); assert.equal(ana.p.fase, undefined, 'sola no empieza');
const beto = entrar('Beto'), otro = entrar('Otro', 'aparte'), libre = entrar('Libre', ''); assert.equal(ana.p.gente, 2); assert.equal(libre.p, null, 'fuera de una sala no hay partida');
ana.manda({ t: 'rondas', n: 10, unico: true }); assert.equal(beto.p.unico, true); beto.manda({ t: 'partida' }); assert.deepEqual([ana.p.r, ana.p.rondas, ana.p.fase, ana.p.jugadores.map((x) => x.nombre), ana.p.yo, beto.p.yo], [0, 10, 'carga', ['Ana', 'Beto'], 0, 1]);
assert.equal(otro.p.fase, undefined, 'la otra sala no se entera'); assert(!JSON.stringify(ana.recibido).includes(beto.id), 'no se filtran las claves');
const mapas = [], suma = [0, 0]; let caro = null, lentas = 0;
for (let r = 0; r < 10; r++) {
  assert.deepEqual([ana.p.r, ana.p.fase], [r, 'carga']); const mapa = ana.p.mapa; mapas.push(mapa); assert.match(mapa, /^[a-z]+-[0-9a-f]{16}$/);
  for (const j of [ana, beto, caro].filter(Boolean)) { await avanzar(400); j.hola(mapa); assert.equal(ana.p.fase, 'carga', 'espera a todos'); j.manda({ t: 'listo', mapa: 'otro-mapa' }); j.manda({ t: 'listo', mapa }); }
  assert.equal(ana.p.fase, 'corre'); assert.equal(ana.p.salida, 4000);
  const a = correr(mapa, 0.55), b = correr(mapa, 0.7); for (const c of [a, b]) if (!c.termino) lentas++;
  if (r === 0) { ana.manda({ t: 'ronda', mapa, datos: a.datos }); assert.equal(ana.p.jugadores[0].tics.length, 0, 'antes de largar no vale'); }
  if (r === 4) mundo = new Mundo(ctx, {}); // el servidor se durmió y volvió: la partida sigue
  await avanzar(4000 + 88e3); if (r !== 3) for (const [j, c] of [[ana, a], [beto, b]]) if (c.termino) j.manda({ t: 'ronda', mapa, datos: c.datos });
  if (caro) caro.manda({ t: 'ronda', mapa, datos: 'basura' });
  if (r === 3 || caro || !a.termino || !b.termino) await avanzar(8000); // falta alguien: se cierra sola
  const ta = r === 3 || !a.termino ? 10800 : a.tics, tb = r === 3 || !b.termino ? 10800 : b.tics; suma[0] += ta; suma[1] += tb;
  assert.equal(ana.p.fase, r === 9 ? 'fin' : 'tabla'); assert.deepEqual(ana.p.jugadores.slice(0, 2).map((x) => x.tics[r]), [ta, tb]);
  ana.manda({ t: 'ronda', mapa, datos: a.datos }); assert.equal(ana.p.jugadores[0].tics.length, r + 1, 'un solo intento');
  if (r === 1) { caro = entrar('Caro'); assert.deepEqual(caro.p.jugadores[2].tics, [10800, 10800], 'el que llega tarde suma el máximo'); }
  if (r === 9) break; await avanzar(9100);
}
assert.equal(new Set(mapas.slice(0, 9).map((x) => x.split('-')[0])).size, 9, 'todas las temáticas'); assert.equal(new Set(mapas).size, 10);
assert.deepEqual(ana.p.jugadores.slice(0, 2).map((x) => x.tics.reduce((x, y) => x + y)), suma); assert.equal(ana.p.jugadores[2].tics.every((x) => x === 10800), true, 'una carrera inválida suma el máximo');

// Revancha, trampa con el reloj, quien se va no frena a los demás, y la sala vacía se limpia
caro.manda({ t: 'partida' }); assert.deepEqual([ana.p.r, ana.p.fase, ana.p.jugadores.length], [0, 'carga', 3]); let mapa = ana.p.mapa; for (const j of [ana, beto]) j.manda({ t: 'listo', mapa }); assert.equal(ana.p.fase, 'carga'); caro.irse(); assert.equal(ana.p.fase, 'corre', 'no se espera a quien se fue'); assert.equal(ana.p.jugadores[2].aca, false);
const c = correr(mapa, 0.55); await avanzar(6000); if (c.termino) ana.manda({ t: 'ronda', mapa, datos: c.datos }); assert.equal(ana.p.jugadores[0].tics[0], undefined, 'no puede durar más que lo que pasó');
beto.irse(); await avanzar(60e3); assert.equal(ana.p.fase, 'corre'); if (c.termino) { ana.manda({ t: 'ronda', mapa, datos: c.datos }); await avanzar(7100); assert.equal(ana.p.fase, 'tabla', 'no se espera a quien se fue'); } await avanzar(100e3); assert(['carga', 'corre', 'tabla'].includes(ana.p.fase));
const b2 = entrar('Beto', 'amigos', beto.id); assert.equal(b2.p.jugadores.filter((x) => x.nombre === 'Beto').length, 1, 'al volver sigue siendo el mismo'); b2.irse(); ana.irse();
await avanzar(200e3); assert.equal(mundo.partidas.size, 0); assert.equal(exec('SELECT * FROM partidas').length, 0); assert.equal(alarma, null);

// Rondas a elección: solo las cambia quien creó la sala, o el siguiente mientras no está
const eva = entrar('Eva', 'corta'), fito = entrar('Fito', 'corta'); assert.deepEqual([eva.p.elegidas, eva.p.manda, fito.p.manda, fito.p.jefe], [10, true, false, 'Eva']);
fito.manda({ t: 'rondas', n: 3 }); assert.equal(eva.p.elegidas, 10, 'solo quien creó la sala'); for (const n of [0, 21, 2.5, '4', null]) eva.manda({ t: 'rondas', n }); assert.equal(eva.p.elegidas, 10);
eva.irse(); assert.equal(fito.p.manda, true); const eva2 = entrar('Eva', 'corta', eva.id); assert.deepEqual([eva2.p.manda, fito.p.manda], [true, false], 'al volver, manda otra vez');
eva2.manda({ t: 'rondas', n: 2 }); assert.equal(fito.p.elegidas, 2); mundo = new Mundo(ctx, {}); fito.manda({ t: 'partida' }); assert.equal(fito.p.rondas, 2, 'se recuerda aunque el servidor se duerma');
eva2.manda({ t: 'rondas', n: 7 }); assert.deepEqual([fito.p.rondas, fito.p.elegidas], [2, 7], 'no cambia la que ya empezó');
for (let r = 0; r < 2; r++) { for (const j of [eva2, fito]) j.manda({ t: 'listo', mapa: fito.p.mapa }); assert.equal(fito.p.fase, 'corre'); await avanzar(99e3); assert.equal(fito.p.fase, r ? 'fin' : 'tabla'); if (!r) await avanzar(9100); }
eva2.irse(); fito.irse(); await avanzar(3700e3); assert.equal(mundo.partidas.size, 0);

// Con reintentos: vale el mejor, y cuando llegaron todos quedan 30 segundos
let gise, hugo, vueltas; for (let i = 0; ; i++) { // otra sala si en ese mapa el piloto no da dos tiempos cortos distintos
  assert(i < 12, 'ningún mapa sirvió'); gise = entrar('Gise', 'rep' + i); hugo = entrar('Hugo', 'rep' + i); assert.equal(gise.p.unico, false); gise.manda({ t: 'partida' }); mapa = gise.p.mapa; for (const j of [gise, hugo]) j.manda({ t: 'listo', mapa }); assert.equal(gise.p.queda, 94e3);
  vueltas = [0.45, 0.55, 0.7].map((x) => correr(mapa, x)).filter((x) => x.termino && x.tics < 120 * 28).sort((x, y) => x.tics - y.tics); if (vueltas.length > 1 && vueltas[0].tics < vueltas.at(-1).tics) break; gise.irse(); hugo.irse(); await avanzar(300e3);
}
const [veloz, lerda] = [vueltas[0], vueltas.at(-1)];
const mejor = (j) => j.p.jugadores[j.p.yo].tics[0], corre = (j, x) => j.manda({ t: 'ronda', mapa, datos: x.datos });
await avanzar(4000 + lerda.tics / 0.12); corre(gise, lerda); assert.equal(mejor(gise), lerda.tics); assert(gise.p.queda > 40e3, 'mientras falte alguien, sigue el tiempo entero'); corre(gise, veloz); assert.equal(mejor(gise), lerda.tics, 'el segundo intento no entra en el tiempo que pasó');
corre(hugo, lerda); assert.equal(gise.p.queda, 30e3); await avanzar(veloz.tics / 0.12); corre(gise, veloz); corre(hugo, veloz); assert.deepEqual([mejor(gise), mejor(hugo)], [veloz.tics, veloz.tics]); assert(gise.p.queda < 30e3, 'mejorar no alarga la ronda');
assert.equal(gise.p.fase, 'corre'); await avanzar(gise.p.queda + 2100); assert.equal(gise.p.fase, 'tabla'); assert(!JSON.stringify(gise.p).includes('ult')); gise.irse(); hugo.irse(); await avanzar(300e3); assert.equal(mundo.partidas.size, 0);

// Partida pública: siempre hay una andando, quien llega a mitad no califica hasta la siguiente y no se guarda nada
const nombres = (j) => j.p.jugadores.map((x) => x.nombre + (x.nc ? '*' : '') + (x.aca ? '' : '-')), listos = (...l) => { for (const j of l) j.manda({ t: 'listo', mapa: j.p.mapa }); };
const ivo = entrar('Ivo', 'online'); assert.deepEqual([ivo.p.publica, ivo.p.fase, ivo.p.rondas, ivo.p.unico, ivo.p.nueva], [true, 'carga', 5, false, undefined], 'solo, calienta'); listos(ivo); await avanzar(20e3);
const juli = entrar('Juli', 'online'); assert.deepEqual([juli.p.fase, nombres(juli), juli.p.nueva], ['corre', ['Ivo', 'Juli*'], true]); for (const o of [{ t: 'partida' }, { t: 'rondas', n: 1, unico: true }]) ivo.manda(o); assert.deepEqual([ivo.p.rondas, ivo.p.fase], [5, 'corre'], 'nadie manda');
await avanzar(77e3); assert.equal(ivo.p.fase, 'tabla'); await avanzar(9100); assert.deepEqual([ivo.p.r, ivo.p.fase, nombres(ivo), ivo.p.nueva], [0, 'carga', ['Ivo', 'Juli'], undefined], 'con dos empieza una que vale');
const kary = entrar('Kary', 'online'); assert.deepEqual(nombres(kary), ['Ivo', 'Juli', 'Kary'], 'antes de la primera ronda todavía califica'); listos(ivo, juli); assert.equal(ivo.p.fase, 'carga'); await avanzar(15100); assert.equal(ivo.p.fase, 'corre', 'no se espera de más a uno lento');
const leo = entrar('Leo', 'online5'), mapaP = ivo.p.mapa, cp = correr(mapaP, 0.55); assert.deepEqual(nombres(ivo), ['Ivo', 'Juli', 'Kary', 'Leo*'], 'pedir una pública a mano lleva a la misma'); leo.hola(mapaP); await avanzar(90e3); if (cp.termino) { leo.manda({ t: 'ronda', mapa: mapaP, datos: cp.datos }); assert.equal(ivo.p.jugadores[3].tics[0], cp.tics, 'también corre'); }
if (cp.termino) { for (const j of [ivo, juli]) j.manda({ t: 'ronda', mapa: mapaP, datos: cp.datos }); } kary.irse(); const moni = entrar('Moni', 'online'); moni.irse(); assert.deepEqual(nombres(ivo), ['Ivo', 'Juli', 'Kary-', 'Leo*'], 'quien no calificaba y se va no queda en la tabla'); mundo = new Mundo(ctx, {}); await avanzar(8000);
const k2 = entrar('Kary', 'online', kary.id); assert.deepEqual(nombres(ivo), ['Ivo', 'Juli', 'Kary', 'Leo*'], 'si vuelve, sigue calificando');
libre.manda({ t: 'quienes', mapa: '2031-01-05' }); assert.deepEqual([libre.recibido.at(-1).publicas, libre.recibido.at(-1).salas], [4, 1]); libre.manda({ t: 'ranking', mapa: '2031-01-05' }); assert.equal(libre.recibido.at(-1).publicas, 4);
for (let r = 0; r < 5; r++) { if (r) { for (let i = 0; i < 12 && ivo.p.fase === 'tabla'; i++) await avanzar(1000); assert.deepEqual([ivo.p.r, ivo.p.fase], [r, 'carga']); listos(ivo, juli, k2, leo); await avanzar(4000 + 92100); } assert.equal(ivo.p.fase, r === 4 ? 'fin' : 'tabla'); }
const nico = entrar('Nico', 'online'); assert.deepEqual([nico.p.fase, nico.p.yo, nombres(nico)], ['fin', -1, ['Ivo', 'Juli', 'Kary', 'Leo*']], 'al final se ve la tabla y se espera'); await avanzar(15100); assert.deepEqual([ivo.p.r, ivo.p.fase, nombres(ivo).sort()], [0, 'carga', ['Ivo', 'Juli', 'Kary', 'Leo', 'Nico']], 'la siguiente empieza sola y todos califican');
listos(ivo, juli, k2, leo, nico); for (const j of [ivo, juli, k2, leo]) j.irse(); assert.equal(nico.p.nueva, undefined, 'solo, sigue la suya'); const olga = entrar('Olga', 'online'); assert.equal(olga.p.nueva, true);
const llenan = Array.from({ length: 11 }, (_, i) => entrar('Lleno ' + i, 'online')); assert.equal(new Set(llenan.map((j) => j.dato.g.split('|')[1])).size, 2, 'de a doce por partida'); const vuelta = entrar('Olga', 'online', olga.id); assert.equal(vuelta.dato.g.split('|')[1], olga.dato.g.split('|')[1], 'al volver, a la misma');
for (const j of [nico, olga, vuelta, ...llenan]) j.irse(); await avanzar(300e3); assert.equal(mundo.partidas.size, 0); assert.equal(alarma, null); assert.equal(exec('SELECT * FROM carreras').length + exec("SELECT * FROM salas WHERE sala LIKE 'online%'").length, 0, 'no se guarda nada');

// Chat: el del mapa o sala queda ahí; el global llega a todos los conectados
const chats = (j) => j.recibido.filter((x) => x.t === 'chat').map((x) => [x.x, x.c]); for (const j of [libre, otro]) j.recibido.length = 0;
libre.manda({ t: 'chat', x: 'solo acá', c: 0 }); libre.manda({ t: 'chat', x: 'a todos', c: 1 }); assert.deepEqual(chats(otro), [['a todos', 1]]); assert.deepEqual(chats(libre), [['solo acá', 0], ['a todos', 1]]);
otro.manda({ t: 'chat', x: 'de la sala' }); assert.equal(chats(libre).length, 2, 'lo de una sala no sale'); assert(!JSON.stringify(libre.recibido).includes('aparte'));

// Conectados: en público no se ven los de las salas; en pausa el aviso llega a los demás
const l2 = entrar('Libre dos', ''); l2.recibido.length = libre.recibido.length = 0; libre.manda({ t: 'quienes', mapa: '2031-01-05' }); let q = libre.recibido.at(-1); assert.deepEqual([q.t, q.total, q.lista.map((x) => x.nombre).sort(), q.lista.find((x) => x.yo).nombre], ['quienes', 2, ['Libre', 'Libre dos'], 'Libre']); assert(!JSON.stringify(q).includes(l2.id));
assert.equal(q.salas, 1, 'cuántos hay en salas, sin decir quiénes'); otro.manda({ t: 'quienes', mapa: '2031-01-05' }); assert.deepEqual([otro.recibido.at(-1).total, otro.recibido.at(-1).salas], [1, 0]);
const lejos = entrar('Lejos', ''); lejos.hola('2031-01-05-3'); lejos.manda({ t: 'estoy', c: 1 }); l2.manda({ t: 'estoy', c: 0 }); l2.manda({ t: 'estoy', c: 9 }); libre.manda({ t: 'quienes', mapa: '2031-01-05' }); q = libre.recibido.at(-1).lista; assert.deepEqual(q.map((x) => [x.nombre, x.aca, x.m, x.c]).slice(-2), [['Libre dos', true, 1, 0], ['Lejos', false, 3, 1]], 'dónde está cada uno, primero los del mismo mapa'); lejos.irse();
libre.manda({ t: 'm', e: 2, q: [[0, 1, 2, 3]] }); assert.deepEqual(l2.recibido.find((x) => x.t === 'm'), { t: 'm', n: libre.dato.n, e: 2, q: [[0, 1, 2, 3]] });
console.log(`partida: diez rondas, ${suma.map((x) => (x / 120).toFixed(2)).join(' y ')} s, tiempos máximos, revancha, salidas, reconexión, limpieza, rondas a elección, reintentos, públicas, chat y conectados bien (${lentas} carreras del piloto sin llegar)`);
