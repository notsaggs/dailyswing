// Parte en línea del juego, para Cloudflare Workers. Un solo objeto guarda los rankings y pasa
// las posiciones entre los jugadores de cada grupo. Los archivos de juego/ se sirven aparte y sin pasar por acá.
import { DurableObject } from 'cloudflare:workers';
import { mundoDe, temaDe, numeroDia, fechaDe, partes, comienza, clavesDe, claveEn, CON_SEMILLA } from '../juego/src/mapa.js';
import { TEMAS } from '../juego/src/temas.js';
import { repetir } from '../juego/src/repeticion.js';
import { sanear } from '../juego/src/aspecto.js';
import { limpiarNombre, nombreFeo, inventarNombre, limpiarMensaje, claveNombre, LARGO_NOMBRE } from '../juego/src/nombre.js';

const GRUPO = 12, MAX_TOTAL = 600, MAX_POR_IP = 16, MAX_TEXTO = 400_000, GRACIA = 10 * 60e3, DIA = 864e5, GUARDA_NOMBRE = 60 * DIA;
const ROL_AVISO = '1585405309655056464'; // rol "Daily map" del Discord: solo lo tiene quien pidió el aviso

// Qué mapa se juega y su semilla. Si se pide uno que todavía no abrió, o ninguno, contesta el actual
const semillas = new Map(); // no cambian: con preguntarlas una vez alcanza
async function mapa(k, env) {
  const a = Date.now(); if (!partes(k || '') || env.PRUEBAS !== 'si' && (comienza(k) > a || numeroDia(k) < 1)) k = claveEn(a);
  let s = semillas.get(k); if (s === undefined) { s = await env.MUNDO.get(env.MUNDO.idFromName('mundo')).semilla(k); if (s === null) return new Response('Todavía no abrió', { status: 403 }); semillas.set(k, s); }
  return Response.json({ mapa: k, semilla: s, ahora: Date.now() }, { headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/mapa') return mapa(url.searchParams.get('k'), env);
    if (url.pathname !== '/api/vivo') return new Response('No encontrado', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Falta WebSocket', { status: 426 });
    // Solo desde la propia página, para que otro sitio no gaste el cupo
    if (env.PRUEBAS !== 'si') { let h; try { h = new URL(req.headers.get('Origin')).host; } catch {} if (h !== url.host) return new Response('Origen no permitido', { status: 403 }); }
    return env.MUNDO.get(env.MUNDO.idFromName('mundo')).fetch(req);
  },
  // Mensaje diario en Discord, uno solo con los cuatro mapas. Sale a las 00:11 UTC: hasta las 00:10 todavía entran carreras de ayer
  async scheduled(ev, env) {
    if (!env.DISCORD_WEBHOOK) return;
    const hoy = fechaDe(ev.scheduledTime), { top, total } = await env.MUNDO.get(env.MUNDO.idFromName('mundo')).podio(fechaDe(ev.scheduledTime - DIA));
    const limpio = (n) => n.replace(/[\\*_~`|>#@[\]()]/g, '\\$&'), lista = top.map(([n, tics, h], i) => `${['🥇', '🥈', '🥉'][i]} ${limpio(n)}: ${h} ${h === 1 ? 'map' : 'maps'}, ${(tics / 120).toFixed(2)} s`).join('\n');
    const mapas = clavesDe(hoy).map((k, i) => `${i + 1}. ${TEMAS[temaDe(k)].nombre.split('|')[0]}, <t:${comienza(k) / 1000}:t>`).join('\n'); // Discord muestra la hora de cada uno
    const r = await fetch(env.DISCORD_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: `<@&${ROL_AVISO}>`, allowed_mentions: { roles: [ROL_AVISO] }, embeds: [{
      color: 0xffcb1f, title: `Day ${numeroDia(hoy)}: four new maps`, url: 'https://dailyswing.lol', description: `A new map opens every six hours, and all of them count until <t:${Date.parse(hoy) / 1000 + 86400}:t>.\n\n${mapas}\n\n**[Play now](https://dailyswing.lol)**`,
      fields: total ? [{ name: `Yesterday's podium (${total} ${total === 1 ? 'player' : 'players'})`, value: lista }] : [],
    }] }) });
    if (!r.ok) throw new Error('Discord respondió ' + r.status);
  },
};

export class Mundo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS carreras (fecha TEXT, id TEXT, nombre TEXT, aspecto TEXT, tics INTEGER, cuando INTEGER, PRIMARY KEY (fecha, id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS rastros (fecha TEXT, id TEXT, rastro TEXT, PRIMARY KEY (fecha, id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS semillas (mapa TEXT PRIMARY KEY, semilla TEXT) WITHOUT ROWID;`);
    if (![...this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'nombres'")].length) { // la primera vez, los nombres son de quienes ya corrieron, por orden de llegada
      this.sql.exec('CREATE TABLE nombres (clave TEXT PRIMARY KEY, id TEXT, nombre TEXT, cuando INTEGER) WITHOUT ROWID; CREATE INDEX nombres_id ON nombres (id)');
      for (const x of [...this.sql.exec('SELECT id, nombre, cuando FROM carreras ORDER BY cuando')]) this.reservar(x.nombre, x.id, x.cuando);
    }
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // no despierta al objeto
    // Al despertar, los jugadores conectados se recuperan de lo guardado en cada conexión
    this.gente = new Map(); this.grupos = new Map(); this.ritmo = new Map(); this.tablas = new Map(); this.dias = new Map(); this.mundos = new Map(); this.charla = new WeakMap();
    for (const ws of ctx.getWebSockets()) { const d = ws.deserializeAttachment(); if (d) this.sumar(ws, d); }
  }

  async fetch(req) {
    const ip = 'ip:' + (req.headers.get('CF-Connecting-IP') || 'local');
    if (this.ctx.getWebSockets().length >= MAX_TOTAL || this.ctx.getWebSockets(ip).length >= MAX_POR_IP) return new Response('Lleno', { status: 503 });
    const [cliente, ws] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ws, [ip]);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  // ---------- Grupos ----------
  sumar(ws, d) { this.gente.set(ws, d); if (!this.grupos.has(d.g)) this.grupos.set(d.g, new Set()); this.grupos.get(d.g).add(ws); }
  sacar(ws) {
    const d = this.gente.get(ws); this.ritmo.delete(ws); if (!d) return;
    this.gente.delete(ws); const g = this.grupos.get(d.g); g?.delete(ws); if (!g?.size) this.grupos.delete(d.g);
    this.avisar(d.g, null, { t: 'sale', n: d.n }); if (d.mira) this.contarOjos(d.g, d.mira);
  }
  mandar(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch {} }
  avisar(g, menos, o) { const m = JSON.stringify(o); for (const w of this.grupos.get(g) || []) if (w !== menos) this.mandar(w, m); }

  // Fichas: cada mensaje gasta una y se recuperan con el tiempo
  puede(ws, costo) {
    const a = Date.now(), r = this.ritmo.get(ws) || { f: 40, a }; r.f = Math.min(40, r.f + (a - r.a) * 0.01); r.a = a; r.f -= costo; this.ritmo.set(ws, r);
    if (r.f < -60) { this.sacar(ws); ws.close(1008, 'Demasiados mensajes'); }
    return r.f >= 0;
  }

  webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > MAX_TEXTO) { this.sacar(ws); ws.close(1009, 'Mensaje inválido'); return; }
    let o; try { o = JSON.parse(m); } catch { return; }
    if (!o || typeof o !== 'object') return;
    const d = this.gente.get(ws);
    if (o.t === 'm') { if (d && m.length < 1500 && this.puede(ws, 1)) this.mover(ws, d, o); return; }
    if (!this.puede(ws, o.t === 'carrera' ? 12 : 4)) return;
    if (o.t === 'hola') this.hola(ws, o);
    else if (d && o.t === 'carrera') this.carrera(ws, d, o);
    else if (d && o.t === 'ranking') this.mandar(ws, this.ranking(d, o.mapa));
    else if (d && o.t === 'rival') this.rival(ws, d, o.mapa);
    else if (d && o.t === 'ver') this.ver(ws, o);
    else if (d && o.t === 'miro') this.miro(ws, d, o.n);
    else if (d && o.t === 'chat') this.chat(ws, d, o.x);
  }
  webSocketClose(ws, codigo) { this.sacar(ws); try { ws.close(codigo === 1005 || codigo === 1006 ? 1000 : codigo); } catch {} }
  webSocketError(ws) { this.sacar(ws); }

  // Cada nombre es de una sola persona mientras lo use. Se libera al cambiarlo o tras dos meses sin entrar
  reservar(nombre, id, a = Date.now()) {
    const clave = claveNombre(nombre), x = [...this.sql.exec('SELECT id, nombre, cuando FROM nombres WHERE clave = ?', clave)][0];
    if (x && x.id !== id && x.cuando > a - GUARDA_NOMBRE) return false;
    if (x?.id === id && x.nombre === nombre && a - x.cuando < DIA) return true;
    this.sql.exec('DELETE FROM nombres WHERE id = ? OR cuando < ?', id, a - GUARDA_NOMBRE); this.sql.exec('INSERT OR REPLACE INTO nombres VALUES (?, ?, ?, ?)', clave, id, nombre, a); return true;
  }
  // Si el pedido está ocupado, sigue con el que ya tenía; si no tenía, el mismo con un número
  nombrar(quiere, id) {
    let n = limpiarNombre(quiere); if (!n || nombreFeo(n)) n = ''; if (n && this.reservar(n, id)) return { nombre: n };
    const mio = [...this.sql.exec('SELECT nombre FROM nombres WHERE id = ?', id)][0]?.nombre; if (mio && this.reservar(mio, id)) return { nombre: mio, ocupado: n || undefined };
    if (n) for (let i = 2; i < 100; i++) { const v = `${[...n].slice(0, LARGO_NOMBRE - 1 - String(i).length).join('').trim()} ${i}`; if (!nombreFeo(v) && this.reservar(v, id)) return { nombre: v, ocupado: n }; }
    for (;;) { const v = inventarNombre(); if (this.reservar(v, id)) return { nombre: v, ocupado: n || undefined }; }
  }
  hola(ws, o) {
    if (!/^[0-9a-f]{32}$/.test(o.id) || !/^[\w-]{1,40}$/.test(o.mapa) || !/^[a-z0-9]{0,8}$/.test(o.sala ?? '')) return;
    const { nombre, ocupado } = this.nombrar(o.nombre, o.id);
    const aspecto = sanear(o.aspecto), clave = `${o.mapa}|${o.sala ?? ''}|`, antes = this.gente.get(ws);
    let d = antes;
    if (antes && antes.g.startsWith(clave) && antes.id === o.id) Object.assign(d, { nombre, aspecto });
    else {
      if (antes) this.sacar(ws);
      let k = 0; while ((this.grupos.get(clave + k)?.size ?? 0) >= GRUPO) k++;
      d = { n: crypto.getRandomValues(new Uint32Array(1))[0], id: o.id, nombre, aspecto, g: clave + k };
      this.sumar(ws, d);
    }
    ws.serializeAttachment(d);
    this.avisar(d.g, ws, { t: 'entra', n: d.n, nombre, aspecto });
    this.mandar(ws, { t: 'sala', nombre, ocupado, gente: [...this.grupos.get(d.g)].filter((w) => w !== ws).map((w) => { const x = this.gente.get(w); return { n: x.n, nombre: x.nombre, aspecto: x.aspecto }; }) });
    this.contarOjos(d.g, d.n);
    // Un cambio de nombre también se ve en las tablas de ese día
    if (this.mapaVale(o.mapa)) for (const k of clavesDe(partes(o.mapa).dia)) {
      const f = this.tabla(k).find((x) => x.id === o.id);
      if (f && (f.nombre !== nombre || JSON.stringify(f.aspecto) !== JSON.stringify(aspecto))) { Object.assign(f, { nombre, aspecto }); this.dias.clear(); this.sql.exec('UPDATE carreras SET nombre = ?, aspecto = ? WHERE fecha = ? AND id = ?', nombre, JSON.stringify(aspecto), k, o.id); }
    }
  }

  mover(ws, d, o) {
    const vale = Array.isArray(o.q) && o.q.length <= 8 && o.q.every((q) => Array.isArray(q) && (q.length === 4 || q.length === 7) && q.every((v) => typeof v === 'number' && Math.abs(v) < 1e12));
    if (vale) this.avisar(d.g, ws, { t: 'm', n: d.n, e: o.e === 1 ? 1 : 0, q: o.q, a: Number.isInteger(o.a) && o.a > 0 && o.a < 10 ? o.a : undefined }); // a: animación
  }

  // A quién está mirando cada uno. El mirado recibe cuántos son, no quiénes
  miro(ws, d, n) {
    const antes = d.mira, hay = n !== d.n && [...this.grupos.get(d.g)].some((w) => this.gente.get(w).n === n); d.mira = hay ? n : 0; if (antes === d.mira) return;
    ws.serializeAttachment(d); if (antes) this.contarOjos(d.g, antes); if (d.mira) this.contarOjos(d.g, d.mira);
  }
  contarOjos(g, n) {
    let el = null, c = 0; for (const w of this.grupos.get(g) || []) { const x = this.gente.get(w); if (x.n === n) el = w; if (x.mira === n) c++; }
    if (el) this.mandar(el, { t: 'ojos', c });
  }

  // Chat del grupo: se reenvía y no se guarda. Tres seguidos y después uno cada dos segundos, sin repetir
  chat(ws, d, texto) {
    const x = typeof texto === 'string' ? limpiarMensaje(texto) : ''; if (!x) return;
    const a = Date.now(), c = this.charla.get(ws) || { f: 3, a: a, x: '', cuando: 0 }; c.f = Math.min(3, c.f + (a - c.a) / 2000); c.a = a; this.charla.set(ws, c);
    if (c.f < 1 || c.x === x && a - c.cuando < 15e3) return this.mandar(ws, { t: 'freno' });
    c.f--; c.x = x; c.cuando = a; const m = { t: 'chat', n: d.n, nombre: d.nombre, x };
    this.avisar(d.g, ws, m); this.mandar(ws, { ...m, yo: 1 });
  }

  // ---------- Mapas ----------
  // La semilla se inventa la primera vez que alguien pide el mapa, nunca antes de que abra. null: todavía no abrió
  semilla(k) {
    if (comienza(k) < CON_SEMILLA) return ''; if (this.env.PRUEBAS !== 'si' && comienza(k) > Date.now()) return null;
    const hay = [...this.sql.exec('SELECT semilla FROM semillas WHERE mapa = ?', k)][0]; if (hay) return hay.semilla;
    const yaCorrido = [...this.sql.exec('SELECT 1 FROM carreras WHERE fecha = ? LIMIT 1', k)].length; // si ya tiene tiempos de antes de que hubiera semillas, no se cambia
    const s = yaCorrido ? '' : [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
    this.sql.exec('INSERT INTO semillas VALUES (?, ?)', k, s); return s;
  }

  // ---------- Ranking ----------
  // Suman los mapas de hoy que ya abrieron; los de ayer, unos minutos más para quien estaba terminando
  mapaVale(k) { const p = partes(k), a = Date.now(); return !!p && (this.env.PRUEBAS === 'si' || comienza(k) <= a && (p.dia === fechaDe(a) || p.dia === fechaDe(a - GRACIA))); }
  tabla(f) {
    let t = this.tablas.get(f); if (t) return t;
    t = [...this.sql.exec('SELECT id, nombre, aspecto, tics, cuando FROM carreras WHERE fecha = ?', f)].map((x) => ({ ...x, aspecto: JSON.parse(x.aspecto) })).sort((a, b) => a.tics - b.tics || a.cuando - b.cuando);
    if (this.tablas.size > 11) this.tablas.clear();
    this.tablas.set(f, t); this.sql.exec('DELETE FROM rastros WHERE fecha < ?', fechaDe(Date.now() - 3 * DIA));
    return t;
  }
  // Global del día: primero quien completó más mapas y, si empatan, quien suma menos tiempo
  global(dia) {
    let t = this.dias.get(dia); if (t) return t; const quien = new Map();
    for (const k of clavesDe(dia)) for (const x of this.tabla(k)) { const y = quien.get(x.id) || { id: x.id, tics: 0, hechos: 0, cuando: 0 }; y.nombre = x.nombre; y.tics += x.tics; y.hechos++; y.cuando = Math.max(y.cuando, x.cuando); quien.set(x.id, y); }
    t = [...quien.values()].sort((a, b) => b.hechos - a.hechos || a.tics - b.tics || a.cuando - b.cuando);
    if (this.dias.size > 3) this.dias.clear(); this.dias.set(dia, t); return t;
  }
  podio(dia) { const t = this.global(dia); return { top: t.slice(0, 3).map((x) => [x.nombre, x.tics, x.hechos]), total: t.length }; }
  ranking(d, mapa) {
    if (!this.mapaVale(mapa)) return { t: 'ranking', mapa, top: [], total: 0, conectados: this.gente.size };
    const t = this.tabla(mapa), i = t.findIndex((x) => x.id === d.id), g = this.global(partes(mapa).dia), j = g.findIndex((x) => x.id === d.id);
    return { t: 'ranking', mapa, top: t.slice(0, 10).map((x) => [x.nombre, x.tics]), puesto: i + 1, tics: t[i]?.tics, total: t.length, conectados: this.gente.size,
      dia: { top: g.slice(0, 10).map((x) => [x.nombre, x.tics, x.hechos]), puesto: j + 1, tics: g[j]?.tics, hechos: g[j]?.hechos, total: g.length } };
  }
  // El fantasma a seguir es el mejor de ese mapa. Quien ya es el primero corre contra el bot
  rival(ws, d, mapa) {
    if (!this.mapaVale(mapa)) return;
    const p = this.tabla(mapa)[0], r = p?.id === d.id ? null : p;
    const f = r && [...this.sql.exec('SELECT rastro FROM rastros WHERE fecha = ? AND id = ?', mapa, r.id)][0];
    this.mandar(ws, f ? { t: 'rival', mapa, nombre: r.nombre, aspecto: r.aspecto, tics: r.tics, rastro: JSON.parse(f.rastro) } : { t: 'rival', mapa });
  }
  // Repetición de uno de los diez primeros, para mirarla
  ver(ws, o) {
    if (!this.mapaVale(o.mapa) || !Number.isInteger(o.puesto) || o.puesto < 1 || o.puesto > 10) return;
    const r = this.tabla(o.mapa)[o.puesto - 1], f = r && [...this.sql.exec('SELECT rastro FROM rastros WHERE fecha = ? AND id = ?', o.mapa, r.id)][0];
    this.mandar(ws, f ? { t: 'ver', puesto: o.puesto, nombre: r.nombre, aspecto: r.aspecto, tics: r.tics, rastro: JSON.parse(f.rastro) } : { t: 'ver', puesto: o.puesto });
  }
  carrera(ws, d, o) {
    const mapa = o.mapa, no = (motivo) => this.mandar(ws, { t: 'rechazo', motivo, mapa });
    if (!this.mapaVale(mapa)) return no('fecha');
    if (typeof o.datos !== 'string') return no('datos');
    let mundo = this.mundos.get(mapa); if (!mundo) { if (this.mundos.size >= 4) this.mundos.clear(); this.mundos.set(mapa, mundo = mundoDe(mapa, this.semilla(mapa))); }
    const c = repetir(mundo, o.datos); if (!c) return no('datos');
    const t = this.tabla(mapa), viejo = t.findIndex((x) => x.id === d.id), mejora = viejo < 0 || c.tics < t[viejo].tics;
    if (mejora) {
      const cuando = Date.now(), fila = { id: d.id, nombre: d.nombre, aspecto: d.aspecto, tics: c.tics, cuando };
      if (viejo >= 0) t.splice(viejo, 1);
      const i = t.findIndex((x) => x.tics > c.tics); t.splice(i < 0 ? t.length : i, 0, fila); this.dias.clear();
      this.sql.exec('INSERT OR REPLACE INTO carreras VALUES (?, ?, ?, ?, ?, ?)', mapa, d.id, d.nombre, JSON.stringify(d.aspecto), c.tics, cuando);
      this.sql.exec('INSERT OR REPLACE INTO rastros VALUES (?, ?, ?)', mapa, d.id, JSON.stringify(c.rastro));
    }
    const g = this.global(partes(mapa).dia), j = g.findIndex((x) => x.id === d.id);
    this.mandar(ws, { t: 'puesto', mapa, tics: c.tics, puesto: t.findIndex((x) => x.id === d.id) + 1, total: t.length, mejora, dia: { puesto: j + 1, total: g.length, hechos: g[j].hechos } });
    this.avisar(d.g, ws, { t: 'llego', nombre: d.nombre, tics: c.tics });
  }
}
