// Parte en línea del juego, para Cloudflare Workers. Un solo objeto guarda los rankings y pasa
// las posiciones entre los jugadores de cada grupo. Los archivos de juego/ se sirven aparte y sin pasar por acá.
import { DurableObject } from 'cloudflare:workers';
import { mundoDe, temaDe, numeroDia, fechaDe, partes, comienza, clavesDe, CON_SEMILLA, DIA } from '../juego/src/mapa.js';
import { TEMAS, NOMBRES } from '../juego/src/temas.js';
import { repetir } from '../juego/src/repeticion.js';
import { sanear, estiloNombre, permitido, TIENDA } from '../juego/src/aspecto.js';
import { limpiarNombre, nombreFeo, inventarNombre, limpiarMensaje, claveNombre, LARGO_NOMBRE } from '../juego/src/nombre.js';

const GRUPO = 12, MAX_TOTAL = 600, MAX_POR_IP = 16, MAX_TEXTO = 400_000, GRACIA = 10 * 60e3, GUARDA_NOMBRE = 60 * DIA;
// Lo que se acepta de una misma conexión a internet: jugadores nuevos, salas nuevas y códigos errados por hora, y jugadores distintos en el ranking de cada mapa
const HORA = 3600e3, MAX_NUEVOS = 30, MAX_SALAS = 40, MAX_FALLOS = 15, MAX_MARCAS = 8;
// Partidas de una sala: cuántas rondas, lo que dura cada una como mucho (en tics de 1/120 s) y las esperas, en milisegundos
const RONDAS = 10, MAX_RONDAS = 20, LIMITE = 90 * 120, CARGA = 30e3, CUENTA = 4e3, COLCHON = 2e3, ENTRE = 9e3, ULTIMO = 30e3, CORTE = 7e3, MAX_JUGADORES = 24;
// Partidas públicas: salas online1, online2… a las que entra cualquiera. Siempre hay una andando
const RONDAS_PUBLICAS = 5, CARGA_PUBLICA = 15e3, ENTRE_PARTIDAS = 15e3, PUBLICA = 'online', esPublica = (s) => s.startsWith(PUBLICA);
const alAzar = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const ROL_AVISO = '1585405309655056464'; // rol "Daily map" del Discord: solo lo tiene quien pidió el aviso

// Qué mapa se juega y su semilla. Si se pide uno que todavía no abrió, o ninguno, contesta el primero de hoy
const semillas = new Map(); // no cambian: con preguntarlas una vez alcanza
async function mapa(k, env) {
  const a = Date.now(); if (!partes(k || '') || env.PRUEBAS !== 'si' && (comienza(k) > a || numeroDia(k) < 1)) k = fechaDe(a);
  let s = semillas.get(k); if (s === undefined) { s = await env.MUNDO.get(env.MUNDO.idFromName('mundo')).semilla(k); if (s === null) return new Response('Todavía no abrió', { status: 403 }); semillas.set(k, s); }
  return Response.json({ mapa: k, semilla: s, ahora: Date.now() }, { headers: { 'Cache-Control': 'no-store' } });
}

// Productos de Ko-fi que entregan algo. KOFI_PRODUCTOS dice cuál es cada uno: hilos=código,orgullo=código (lo que sigue a ko-fi.com/s/)
const deKofi = (env) => (env.KOFI_TOKEN ? new Map((env.KOFI_PRODUCTOS || '').split(',').map((x) => x.trim().split('=')).filter(([p, c]) => Object.hasOwn(TIENDA, p) && c)) : new Map());
const resumen = async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)));

// Aviso de pago de Ko-fi: un formulario con un campo data en JSON. Si no contesta 200, Ko-fi lo manda otra vez
async function kofi(req, env) {
  if (!env.KOFI_TOKEN) return new Response('No encontrado', { status: 404 });
  if (req.method !== 'POST' || Number(req.headers.get('Content-Length')) > 20_000) return new Response('Pedido inválido', { status: 400 });
  let o; try { let t = ''; const d = new TextDecoder(); for await (const x of req.body) { t += d.decode(x, { stream: true }); if (t.length > 20_000) throw 0; } o = JSON.parse(new URLSearchParams(t).get('data')); } catch {} if (!o || typeof o !== 'object') return new Response('Pedido inválido', { status: 400 });
  if (!crypto.subtle.timingSafeEqual(await resumen(String(o.verification_token)), await resumen(env.KOFI_TOKEN))) return new Response('Token inválido', { status: 403 });
  // No es de Ko-fi: lo manda herramientas/tienda.mjs cuando se devuelve la plata
  if (o.type === 'Dailyswing quitar') return new Response(await env.MUNDO.get(env.MUNDO.idFromName('mundo')).quitar(pelar(o.kofi_transaction_id)));
  const codigos = new Map([...deKofi(env)].map(([p, c]) => [c.toLowerCase(), p])), productos = o.type === 'Shop Order' && Array.isArray(o.shop_items) ? [...new Set(o.shop_items.map((x) => codigos.get(String(x?.direct_link_code).toLowerCase())).filter(Boolean))] : [];
  const tx = pelar(o.kofi_transaction_id); if (productos.length && tx) await env.MUNDO.get(env.MUNDO.idFromName('mundo')).cobrado(tx, productos, typeof o.email === 'string' && o.email.includes('@') ? await huella(o.email, env.KOFI_TOKEN) : null);
  return new Response('ok');
}
// Del correo de quien paga queda solo una huella con clave, para reconocerlo cuando lo escriba en el juego
// Quien abrió el juego antes de que los aros contaran al tocarlos corre todavía con la regla de antes: su carrera también vale
const rehacer = (mundo, datos) => repetir(mundo, datos) ?? repetir({ ...mundo, sinToque: true }, datos);
const huella = async (correo, clave) => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(correo.trim().toLowerCase())))].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const pelar = (x) => (typeof x === 'string' ? (x.match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0] ?? x).slice(0, 80).toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

// De qué conexión a internet viene, sin guardar la dirección: una huella que cambia cada día. En IPv6 cuenta la red entera, porque cada casa tiene millones de direcciones
const redDe = (ip) => { if (!ip.includes(':')) return ip; const [a, b] = ip.split('::').map((x) => x.split(':').filter(Boolean)); return (b ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a).slice(0, 4).map((x) => parseInt(x, 16)).join(':'); };
const LOCAL = 'ip:local';
async function conexion(req, env) {
  const prueba = env.PRUEBAS === 'si', ip = prueba ? req.headers.get('X-IP-Prueba') : req.headers.get('CF-Connecting-IP') || '?'; // en la computadora no hay límites, salvo en las pruebas que los miran
  return ip ? 'ip:' + (await huella(`${redDe(ip)}|${fechaDe(Date.now())}`, env.KOFI_TOKEN || 'sin tienda')).slice(0, 24) : LOCAL;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/mapa') return mapa(url.searchParams.get('k'), env);
    if (url.pathname === '/api/kofi') return kofi(req, env);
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
    const mapas = clavesDe(hoy).map((k, i) => `${i + 1}. ${TEMAS[temaDe(k)].nombre.split('|')[0]}`).join('\n');
    const r = await fetch(env.DISCORD_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: `<@&${ROL_AVISO}>`, allowed_mentions: { roles: [ROL_AVISO] }, embeds: [{
      color: 0xffcb1f, title: `Day ${numeroDia(hoy)}: four new maps`, url: 'https://dailyswing.lol', description: `You can play all of them until <t:${Date.parse(hoy) / 1000 + 86400}:t>.\n\n${mapas}\n\n**[Play now](https://dailyswing.lol)**`,
      fields: total ? [{ name: `Yesterday's podium (${total} ${total === 1 ? 'player' : 'players'})`, value: lista }] : [],
    }] }) });
    if (!r.ok) throw new Error('Discord respondió ' + r.status);
  },
};

const inventar = (n) => Array.from({ length: n }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[alAzar(31)]).join('');
const salaDe = (d) => (d ? d.g.split('|')[1] : ''), mapaDe = (d) => d.g.split('|')[0];

export class Mundo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS carreras (fecha TEXT, id TEXT, nombre TEXT, aspecto TEXT, tics INTEGER, cuando INTEGER, PRIMARY KEY (fecha, id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS rastros (fecha TEXT, id TEXT, rastro TEXT, PRIMARY KEY (fecha, id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS semillas (mapa TEXT PRIMARY KEY, semilla TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS partidas (sala TEXT PRIMARY KEY, datos TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS salas (sala TEXT PRIMARY KEY, dueno TEXT, rondas INTEGER, cuando INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS cuentas (codigo TEXT PRIMARY KEY, tiene TEXT, cuando INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS equipos (id TEXT PRIMARY KEY, codigo TEXT, cuando INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS ordenes (orden TEXT PRIMARY KEY, id TEXT, producto TEXT, precio INTEGER, estado TEXT, cuando INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS cuotas (clave TEXT PRIMARY KEY, n INTEGER, cuando INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS pagos (tx TEXT PRIMARY KEY, productos TEXT, id TEXT, cuando INTEGER) WITHOUT ROWID;`);
    for (const x of ['correo', 'cuenta', 'via']) if (![...this.sql.exec("SELECT 1 FROM pragma_table_info('pagos') WHERE name = ?", x)].length) this.sql.exec(`ALTER TABLE pagos ADD COLUMN ${x} TEXT`);
    if (![...this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'nombres'")].length) { // la primera vez, los nombres son de quienes ya corrieron, por orden de llegada
      this.sql.exec('CREATE TABLE nombres (clave TEXT PRIMARY KEY, id TEXT, nombre TEXT, cuando INTEGER) WITHOUT ROWID; CREATE INDEX nombres_id ON nombres (id)');
      for (const x of [...this.sql.exec('SELECT id, nombre, cuando FROM carreras ORDER BY cuando')]) this.reservar(x.nombre, x.id, x.cuando);
    }
    try { this.sql.exec('ALTER TABLE salas ADD COLUMN unico INTEGER DEFAULT 0'); } catch {} // ya la tiene
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // no despierta al objeto
    // Al despertar, los jugadores conectados se recuperan de lo guardado en cada conexión
    this.gente = new Map(); this.grupos = new Map(); this.ritmo = new Map(); this.tablas = new Map(); this.dias = new Map(); this.mundos = new Map(); this.charla = new WeakMap(); this.baldes = new Map();
    for (const ws of ctx.getWebSockets()) { const d = ws.deserializeAttachment(); if (d) this.sumar(ws, d); }
    this.salas = new Map([...this.sql.exec('SELECT sala, dueno, rondas, cuando, unico FROM salas')].map((x) => [x.sala, x])); this.partidas = new Map([...this.sql.exec('SELECT sala, datos FROM partidas')].map((x) => [x.sala, JSON.parse(x.datos)]));
  }

  async fetch(req) {
    const ip = await conexion(req, this.env);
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

  ipDe(ws) { return this.ctx.getTags(ws)[0]; }
  // Como puede, pero entre todas las pestañas de una misma conexión a internet
  juntos(ws, que, tope, porMs, costo) {
    const ip = this.ipDe(ws); if (ip === LOCAL) return true; const a = Date.now(), k = que + ip, r = this.baldes.get(k) || { f: tope, a }; r.f = Math.min(tope, r.f + (a - r.a) * porMs); r.a = a;
    if (this.baldes.size > 2000) for (const [x, y] of this.baldes) if (a - y.a > 60e3) this.baldes.delete(x);
    this.baldes.set(k, r); if (r.f < costo) return false; r.f -= costo; return true;
  }
  // Cuántas veces se hizo algo en esta hora o en este día. Queda guardado, para que no se borre cuando el objeto se duerme. Con suma en 0 solo pregunta
  cuota(ws, que, max, ventana = HORA, suma = 1) {
    const ip = this.ipDe(ws); if (ip === LOCAL) return true; const a = Date.now(), k = `${que}|${Math.floor(a / ventana)}|${ip}`, n = [...this.sql.exec('SELECT n FROM cuotas WHERE clave = ?', k)][0]?.n ?? 0; if (n >= max) return false;
    if (suma) { if (!n) this.sql.exec('DELETE FROM cuotas WHERE cuando < ?', a - 2 * DIA); this.sql.exec('INSERT OR REPLACE INTO cuotas VALUES (?, ?, ?)', k, n + suma, a); } return true;
  }

  webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > MAX_TEXTO) { this.sacar(ws); ws.close(1009, 'Mensaje inválido'); return; }
    let o; try { o = JSON.parse(m); } catch { return; }
    if (!o || typeof o !== 'object') return;
    const d = this.gente.get(ws);
    if (o.t === 'm') { if (d && m.length < 1500 && this.puede(ws, 1)) this.mover(ws, d, o); return; }
    if (o.t === 'estoy') { if (d && [0, 1, 2, 3].includes(o.c) && this.puede(ws, 1) && d.c !== o.c) { d.c = o.c; ws.serializeAttachment(d); } return; } // 0: en el menú, 1: corre, 2: en pausa, 3: mira
    const caro = ['carrera', 'ronda', 'recuperar'].includes(o.t); if (!this.puede(ws, caro ? 12 : ['ver', 'rival'].includes(o.t) ? 8 : 4) || caro && !this.juntos(ws, 'caro', 16, 0.001, 1)) return;
    if (o.t === 'hola') this.hola(ws, o);
    else if (d && o.t === 'carrera') this.carrera(ws, d, o);
    else if (d && o.t === 'ranking') this.mandar(ws, this.ranking(d, o.mapa));
    else if (d && o.t === 'rival') this.rival(ws, d, o.mapa);
    else if (d && o.t === 'ver') this.ver(ws, o);
    else if (d && o.t === 'miro') this.miro(ws, d, o.n);
    else if (d && o.t === 'chat') this.chat(ws, d, o.x, o.c === 1);
    else if (d && o.t === 'quienes') this.quienes(ws, d, o.mapa);
    else if (d && o.t === 'partida') this.empezarPartida(d);
    else if (d && o.t === 'rondas') this.elegir(d, o.n, o.unico);
    else if (d && o.t === 'listo') this.listo(d, o.mapa);
    else if (d && o.t === 'ronda') this.ronda(d, o);
    else if (d && o.t === 'comprar') this.comprar(ws, d, o.p);
    else if (d && o.t === 'pagar') this.pagar(ws, d, o.orden);
    else if (d && o.t === 'recuperar') this.recuperar(ws, d, o.codigo);
  }
  webSocketClose(ws, codigo) { this.irse(ws); try { ws.close(codigo === 1005 || codigo === 1006 ? 1000 : codigo); } catch {} }
  webSocketError(ws) { this.irse(ws); }
  irse(ws) { const s = salaDe(this.gente.get(ws)); this.sacar(ws); if (s) this.salio(s); }

  // Cada nombre es de una sola persona mientras lo use. Se libera al cambiarlo o tras dos meses sin entrar
  reservar(nombre, id, a = Date.now()) {
    const clave = claveNombre(nombre), x = [...this.sql.exec('SELECT id, nombre, cuando FROM nombres WHERE clave = ?', clave)][0];
    if (x && x.id !== id && x.cuando > a - GUARDA_NOMBRE) return false;
    if (x?.id === id && x.nombre === nombre && a - x.cuando < DIA) return true;
    this.sql.exec('DELETE FROM nombres WHERE id = ? OR cuando < ?', id, a - GUARDA_NOMBRE); this.sql.exec('INSERT OR REPLACE INTO nombres VALUES (?, ?, ?, ?)', clave, id, nombre, a); return true;
  }
  // Si el pedido está ocupado, sigue con el que ya tenía; si no tenía, el mismo con un número
  nombrar(ws, quiere, id) {
    const nuevo = ![...this.sql.exec('SELECT 1 FROM nombres WHERE id = ?', id)].length; if (nuevo && !this.cuota(ws, 'nuevos', MAX_NUEVOS)) return { nombre: /^Guest [A-Z2-9]{5}$/.test(quiere) ? quiere : `Guest ${inventar(5)}` }; // juega igual, pero sin reservar otro nombre
    let n = limpiarNombre(quiere); if (!n || nombreFeo(n)) n = ''; if (n && this.reservar(n, id)) return { nombre: n };
    const mio = [...this.sql.exec('SELECT nombre FROM nombres WHERE id = ?', id)][0]?.nombre; if (mio && this.reservar(mio, id)) return { nombre: mio, ocupado: n || undefined };
    if (n) for (let i = 2; i < 100; i++) { const v = `${[...n].slice(0, LARGO_NOMBRE - 1 - String(i).length).join('').trim()} ${i}`; if (!nombreFeo(v) && this.reservar(v, id)) return { nombre: v, ocupado: n }; }
    for (let i = 0; ; i++) { const v = i < 20 ? inventarNombre() : `Player ${inventar(7)}`; if (this.reservar(v, id)) return { nombre: v, ocupado: n || undefined }; } // los inventados son pocos: si están casi todos tomados, letras al azar
  }
  // ---------- Tienda ----------
  // Lo comprado queda en una cuenta sin datos personales: se llega a ella con un código, y equipos dice qué navegador la está usando
  // Se paga en Ko-fi. En la computadora además hay pagos de prueba; publicada y sin los productos de Ko-fi puestos, no hay tienda
  mio(id) {
    const c = [...this.sql.exec('SELECT c.codigo, c.tiene FROM equipos e JOIN cuentas c ON c.codigo = e.codigo WHERE e.id = ?', id)][0];
    const prueba = this.env.PRUEBAS === 'si' || undefined, vende = Object.keys(TIENDA).filter((p) => prueba || deKofi(this.env).has(p));
    return { prueba, vende, tiene: c ? JSON.parse(c.tiene) : [], codigo: c?.codigo };
  }
  comprar(ws, d, p) {
    const m = this.mio(d.id); if (!m.vende.includes(p)) return;
    if (m.tiene.includes(p)) return this.mandar(ws, { t: 'mio', ...m });
    const { precio } = TIENDA[p], a = Date.now(), item = deKofi(this.env).get(p); this.sql.exec("DELETE FROM ordenes WHERE estado = 'abierta' AND cuando < ?", a - GUARDA_NOMBRE);
    let orden = [...this.sql.exec("SELECT orden FROM ordenes WHERE id = ? AND producto = ? AND estado = 'abierta'", d.id, p)][0]?.orden;
    if (!orden) { orden = 'DS' + inventar(8); this.sql.exec("INSERT INTO ordenes VALUES (?, ?, ?, ?, 'abierta', ?)", orden, d.id, p, precio, a); }
    this.mandar(ws, { t: 'pago', orden, p, precio, url: item && `https://ko-fi.com/s/${encodeURIComponent(item)}` });
  }
  // El pago de prueba se da por hecho. Solo en la computadora
  pagar(ws, d, orden) {
    if (this.env.PRUEBAS !== 'si' || typeof orden !== 'string') return;
    const o = [...this.sql.exec("SELECT producto FROM ordenes WHERE orden = ? AND id = ? AND estado = 'abierta'", orden, d.id)][0]; if (!o) return;
    this.sql.exec("UPDATE ordenes SET estado = 'pagada', cuando = ? WHERE orden = ?", Date.now(), orden); this.entregar(d.id, o.producto); this.mandar(ws, { t: 'mio', ...this.mio(d.id), nuevo: o.producto });
  }
  // Ko-fi confirmó un pago. Al comprar no se puede escribir nada, así que no dice qué jugador es: queda guardado hasta que lo reclame con su correo o con el número de transacción
  cobrado(tx, productos, correo) { this.sql.exec('INSERT OR IGNORE INTO pagos (tx, productos, cuando, correo) VALUES (?, ?, ?, ?)', tx, JSON.stringify(productos), Date.now(), correo); } // Ko-fi puede avisar dos veces
  entregar(id, p) {
    const m = this.mio(id), codigo = m.codigo ?? inventar(12);
    this.sql.exec('INSERT OR REPLACE INTO cuentas VALUES (?, ?, ?)', codigo, JSON.stringify([...new Set([...m.tiene, p])]), Date.now()); if (!m.codigo) this.anotar(id, codigo);
  }
  // La compra está en un solo navegador a la vez: al usarla en otro se va del anterior en el momento, también a la vista de los demás
  anotar(id, codigo) {
    const antes = [...this.sql.exec('SELECT id FROM equipos WHERE codigo = ? AND id <> ?', codigo, id)]; this.sql.exec('DELETE FROM equipos WHERE codigo = ?', codigo); this.sql.exec('INSERT OR REPLACE INTO equipos VALUES (?, ?, ?)', id, codigo, Date.now());
    for (const x of antes) this.perdio(x.id);
  }
  // Si está conectado, deja de lucir en el momento lo que ya no tiene
  perdio(id) {
    for (const [w, d] of this.gente) if (d.id === id) {
      const m = this.mio(d.id); d.aspecto = permitido(d.aspecto, m.tiene, m.prueba); w.serializeAttachment(d);
      this.avisar(d.g, w, { t: 'entra', n: d.n, nombre: d.nombre, aspecto: d.aspecto }); this.mandar(w, { t: 'mio', ...m, quitado: true });
    }
  }
  // La cuenta de un código, siguiendo los códigos viejos hasta el que vale
  abrir(codigo) { for (;;) { const c = [...this.sql.exec('SELECT tiene FROM cuentas WHERE codigo = ?', codigo)][0], t = c && JSON.parse(c.tiene); if (typeof t !== 'string') return t && { codigo, tiene: t }; codigo = t; } }
  // Le saca a quien reclamó un pago lo que ese pago le dio, salvo que lo tenga también por otro
  retirar(x) {
    const c = this.abrir(x.cuenta ?? this.mio(x.id).codigo ?? ''); if (!c) return; const suyos = JSON.parse(x.productos);
    const otros = new Set([...this.sql.exec('SELECT cuenta, productos FROM pagos WHERE cuenta IS NOT NULL AND tx <> ?', x.tx)].flatMap((y) => (this.abrir(y.cuenta)?.codigo === c.codigo ? JSON.parse(y.productos) : [])));
    this.sql.exec('UPDATE cuentas SET tiene = ? WHERE codigo = ?', JSON.stringify(c.tiene.filter((p) => !suyos.includes(p) || otros.has(p))), c.codigo); for (const e of [...this.sql.exec('SELECT id FROM equipos WHERE codigo = ?', c.codigo)]) this.perdio(e.id);
  }
  // Se devolvió la plata: ese pago deja de valer, lo haya reclamado alguien o no
  quitar(tx) {
    const x = [...this.sql.exec('SELECT * FROM pagos WHERE tx = ?', tx)][0]; if (!x) return 'no existe'; if (x.id) this.retirar(x);
    this.sql.exec("UPDATE pagos SET productos = '[]', correo = NULL WHERE tx = ?", tx); return 'quitado';
  }
  fallo(ws, mas) { this.cuota(ws, 'fallos', MAX_FALLOS); this.mandar(ws, { t: 'sincodigo', ...mas }); }
  // Lo que ya tenía este navegador se suma a la cuenta del código, y su código viejo pasa a llevar a la misma cuenta: si quedara suelto, la compra se podría duplicar
  recuperar(ws, d, codigo) {
    if (!this.cuota(ws, 'fallos', MAX_FALLOS, HORA, 0)) return this.mandar(ws, { t: 'sincodigo', espera: true });
    if (typeof codigo === 'string' && codigo.includes('@')) return this.porCorreo(ws, d, codigo.slice(0, 254));
    codigo = typeof codigo === 'string' ? pelar(codigo.slice(0, 200)) : ''; const c = this.abrir(codigo); if (!c) return this.reclamar(ws, d, codigo); const t = c.tiene; codigo = c.codigo;
    const m = this.mio(d.id); if (m.codigo !== codigo) {
      if (m.codigo) { this.sql.exec('UPDATE cuentas SET tiene = ? WHERE codigo = ?', JSON.stringify([...new Set([...t, ...m.tiene])]), codigo); this.sql.exec('UPDATE cuentas SET tiene = ? WHERE codigo = ?', JSON.stringify(codigo), m.codigo); }
      this.anotar(d.id, codigo);
    }
    this.mandar(ws, { t: 'mio', ...this.mio(d.id), recuperado: true });
  }

  // Cada pago se reclama una sola vez, y desde ahí manda el código de compra. El número de transacción solo lo tiene quien pagó,
  // así que si alguien se adelantó con su correo, le gana
  reclamar(ws, d, tx) {
    const x = [...this.sql.exec('SELECT * FROM pagos WHERE tx = ?', tx)][0]; if (!x || x.productos === '[]' || x.id && x.via !== 'correo') return this.fallo(ws, { usado: !!x || undefined });
    if (x.id && x.id !== d.id) this.retirar(x); this.dar(ws, d, [x], 'numero');
  }
  async porCorreo(ws, d, correo) {
    const h = this.env.KOFI_TOKEN && await huella(correo, this.env.KOFI_TOKEN), l = h ? [...this.sql.exec('SELECT tx, productos FROM pagos WHERE correo = ? AND id IS NULL', h)] : [];
    if (l.length) this.dar(ws, d, l, 'correo'); else this.fallo(ws, { correo: true });
  }
  dar(ws, d, pagos, via) {
    const l = pagos.flatMap((x) => JSON.parse(x.productos)); for (const p of l) this.entregar(d.id, p);
    const m = this.mio(d.id); for (const x of pagos) this.sql.exec('UPDATE pagos SET id = ?, cuenta = ?, via = ?, correo = NULL WHERE tx = ?', d.id, m.codigo, via, x.tx); this.mandar(ws, { t: 'mio', ...m, nuevo: l[0] });
  }

  hola(ws, o) {
    if ([o.id, o.mapa, o.sala ?? ''].some((x) => typeof x !== 'string') || !/^[0-9a-f]{32}$/.test(o.id) || !/^[\w-]{1,40}$/.test(o.mapa) || !/^[a-z0-9]{0,8}$/.test(o.sala ?? '')) return;
    if (this.gente.has(ws) && this.gente.get(ws).id !== o.id) return; // cada conexión es de un solo jugador
    if (o.sala && !esPublica(o.sala) && !this.salas.has(o.sala) && !this.cuota(ws, 'salas', MAX_SALAS)) o.sala = '';
    const { nombre, ocupado } = this.nombrar(ws, o.nombre, o.id);
    const mio = this.mio(o.id), aspecto = permitido(sanear(o.aspecto), mio.tiene, mio.prueba), antes = this.gente.get(ws), salaAntes = salaDe(antes), sala = esPublica(o.sala ?? '') ? this.publicaPara(o.id, salaAntes) : o.sala ?? '', clave = `${o.mapa}|${sala}|`;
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
    this.mandar(ws, { t: 'sala', nombre, ocupado, ...mio, gente: [...this.grupos.get(d.g)].filter((w) => w !== ws).map((w) => { const x = this.gente.get(w); return { n: x.n, nombre: x.nombre, aspecto: x.aspecto }; }) });
    this.contarOjos(d.g, d.n);
    if (salaAntes && salaAntes !== salaDe(d)) this.salio(salaAntes); if (salaDe(d)) this.llego(d);
    // Un cambio de nombre también se ve en las tablas de ese día
    if (this.mapaVale(o.mapa)) for (const k of clavesDe(partes(o.mapa).dia)) {
      const f = this.tabla(k).find((x) => x.id === o.id);
      if (f && (f.nombre !== nombre || JSON.stringify(f.aspecto) !== JSON.stringify(aspecto))) { Object.assign(f, { nombre, aspecto }); this.dias.clear(); this.sql.exec('UPDATE carreras SET nombre = ?, aspecto = ? WHERE fecha = ? AND id = ?', nombre, JSON.stringify(aspecto), k, o.id); }
    }
  }

  mover(ws, d, o) {
    const vale = Array.isArray(o.q) && o.q.length <= 8 && o.q.every((q) => Array.isArray(q) && (q.length === 4 || q.length === 7) && q.every((v) => typeof v === 'number' && Math.abs(v) < 1e12));
    if (vale) this.avisar(d.g, ws, { t: 'm', n: d.n, e: o.e === 1 || o.e === 2 ? o.e : 0, q: o.q, a: Number.isInteger(o.a) && o.a > 0 && o.a < 10 ? o.a : undefined, k: Number.isInteger(o.k) && o.k > 0 && o.k < 1e6 ? o.k : undefined }); // a: animación, k: su tiempo de carrera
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

  // Chat del grupo (mapa o sala) o de todos los conectados: se reenvía y no se guarda. Tres seguidos y después uno cada dos segundos, sin repetir
  chat(ws, d, texto, todos) {
    const x = typeof texto === 'string' ? limpiarMensaje(texto) : ''; if (!x) return;
    const a = Date.now(), c = this.charla.get(ws) || { f: 3, a: a, x: '', cuando: 0 }; c.f = Math.min(3, c.f + (a - c.a) / 2000); c.a = a; this.charla.set(ws, c);
    if (c.f < 1 || c.x === x && a - c.cuando < 15e3 || !this.juntos(ws, 'chat', 8, 0.001, 1)) return this.mandar(ws, { t: 'freno' });
    c.f--; c.x = x; c.cuando = a; const m = { t: 'chat', n: d.n, nombre: d.nombre, e: estiloNombre(d.aspecto), x, c: todos ? 1 : 0 };
    if (todos) { const s = JSON.stringify(m); for (const w of this.gente.keys()) if (w !== ws) this.mandar(w, s); } else this.avisar(d.g, ws, m); this.mandar(ws, { ...m, yo: 1 });
  }

  // ---------- Partidas entre amigos ----------
  // Todos los de una sala corren a la vez los mismos mapas al azar. En cada ronda se puede repetir hasta que se acaba el tiempo y
  // vale lo mejor de cada uno; cuando ya llegaron todos, queda un rato para un último intento. Gana quien suma menos tiempo.
  // Con «unico» hay un solo intento por ronda, y termina apenas llegan todos.
  // Fases: carga (espera a que todos tengan el mapa), corre, tabla (entre rondas) y fin. La alarma cierra la que se demora
  enSala(s) { const r = new Map(); for (const [ws, d] of this.gente) if (salaDe(d) === s) r.set(ws, d); return r; }
  presentes(s) { return new Set([...this.enSala(s).values()].map((d) => d.id)); }
  // A qué partida pública va: a la suya si ya estaba en una; si no, a la que tenga más gente y lugar
  publicaPara(id, estaba) {
    if (esPublica(estaba)) return estaba; for (const [s, p] of this.partidas) if (esPublica(s) && p.jug[id] && this.presentes(s).size) return s;
    let mejor = '', cuantos = -1; for (let i = 1; !mejor || i <= this.partidas.size + 1; i++) { const n = this.presentes(PUBLICA + i).size; if (n < GRUPO && n > cuantos) { mejor = PUBLICA + i; cuantos = n; } }
    return mejor;
  }
  enPublicas() { return new Set([...this.gente.values()].filter((d) => esPublica(salaDe(d))).map((d) => d.id)).size; }
  // Quien entra a una partida pública empezada corre, pero no califica hasta la siguiente. Si hay gente y queda menos de dos que
  // califiquen (uno estaba solo y llegó otro, o se fueron los demás), después de esta ronda empieza una partida nueva para todos
  seReinicia(s) { const p = this.partidas.get(s), hay = this.presentes(s); return esPublica(s) && !!p && hay.size > 1 && [...hay].filter((id) => p.jug[id] && !p.jug[id].nc).length < 2; }
  // Quien crea la sala elige cuántas rondas. Si no está, manda el que lleva más tiempo, hasta que vuelva
  sala(s, id) {
    let x = this.salas.get(s); const a = Date.now(); if (x && a - x.cuando < DIA / 2) return x;
    if (!x || this.presentes(s).size < 2) x = { sala: s, dueno: id, rondas: RONDAS, cuando: a, unico: 0 }; else x.cuando = a; // una sala vieja y vacía empieza de nuevo
    this.salas.set(s, x); this.guardarSala(x);
    for (const [k, v] of this.salas) if (a - v.cuando > DIA && !this.presentes(k).size) { this.salas.delete(k); this.sql.exec('DELETE FROM salas WHERE sala = ?', k); }
    return x;
  }
  guardarSala(x) { this.sql.exec('INSERT OR REPLACE INTO salas (sala, dueno, rondas, cuando, unico) VALUES (?, ?, ?, ?, ?)', x.sala, x.dueno, x.rondas, x.cuando, x.unico); }
  manda(s) { const x = this.salas.get(s), hay = this.presentes(s); return x && hay.has(x.dueno) ? x.dueno : [...hay][0]; }
  elegir(d, n, unico) {
    const s = salaDe(d); if (!s || esPublica(s) || !Number.isInteger(n) || n < 1 || n > MAX_RONDAS || this.manda(s) !== d.id) return;
    const x = this.sala(s, d.id); x.rondas = n; x.unico = unico === true ? 1 : 0; this.guardarSala(x); this.contarPartida(s);
  }
  guardarPartida(s) {
    const p = this.partidas.get(s);
    if (p) this.sql.exec('INSERT OR REPLACE INTO partidas VALUES (?, ?)', s, JSON.stringify(p)); else this.sql.exec('DELETE FROM partidas WHERE sala = ?', s);
    if (this.partidas.size) this.ctx.storage.setAlarm(Math.min(...[...this.partidas.values()].map((x) => x.hasta))); else this.ctx.storage.deleteAlarm();
    this.contarPartida(s);
  }
  // Cada uno recibe la partida entera y cuál es él. Las claves de los jugadores no salen de acá
  contarPartida(s) {
    const p = this.partidas.get(s), sala = this.enSala(s), hay = this.presentes(s), a = Date.now(), ids = p ? Object.keys(p.jug) : [];
    const jefe = this.manda(s), m = { t: 'partida', gente: hay.size, elegidas: this.salas.get(s)?.rondas ?? RONDAS, publica: esPublica(s) || undefined, nueva: this.seReinicia(s) || undefined, unico: !!(p && p.fase !== 'fin' ? p.unico : this.salas.get(s)?.unico), jefe: [...sala.values()].find((d) => d.id === jefe)?.nombre };
    if (p) Object.assign(m, { r: p.r, rondas: p.rondas ?? RONDAS, limite: LIMITE, mapa: p.mapa, fase: p.fase, faltan: p.hasta - a, salida: p.salida - a, queda: p.fin - a, jugadores: ids.map((id) => ({ nombre: p.jug[id].nombre, e: p.jug[id].e, tics: p.jug[id].tics, aca: hay.has(id), listo: p.listos.includes(id), nc: p.jug[id].nc })) });
    for (const [ws, d] of sala) this.mandar(ws, { ...m, yo: ids.indexOf(d.id), manda: d.id === jefe });
  }
  empezarPartida(d) {
    const s = salaDe(d), p = this.partidas.get(s); if (!s || esPublica(s) || p && p.fase !== 'fin' || this.presentes(s).size < 2) return; this.arrancar(s);
  }
  arrancar(s) {
    const jug = {}; for (const x of this.enSala(s).values()) if (Object.keys(jug).length < MAX_JUGADORES) jug[x.id] = { nombre: x.nombre, e: estiloNombre(x.aspecto), tics: [] };
    const temas = [...NOMBRES]; for (let i = temas.length - 1; i > 0; i--) { const j = alAzar(i + 1); [temas[i], temas[j]] = [temas[j], temas[i]]; } // todas las temáticas antes de repetir una
    this.partidas.set(s, { temas, jug, rondas: esPublica(s) ? RONDAS_PUBLICAS : this.salas.get(s)?.rondas ?? RONDAS, unico: this.salas.get(s)?.unico ?? 0 }); this.nuevaRonda(s, 0);
  }
  nuevaRonda(s, r) {
    const p = this.partidas.get(s), clave = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
    Object.assign(p, { r, mapa: `${p.temas[r % p.temas.length]}-${clave}`, fase: 'carga', hasta: Date.now() + (esPublica(s) ? CARGA_PUBLICA : CARGA), salida: 0, fin: 0, listos: [] }); for (const j of Object.values(p.jug)) delete j.ult; this.guardarPartida(s);
  }
  // Quien entra con la partida empezada juega desde la ronda actual, con el tiempo máximo en las que se perdió
  llego(d) {
    const s = salaDe(d), p = this.partidas.get(s), e = estiloNombre(d.aspecto);
    if (esPublica(s)) {
      if (!p || !p.jug[d.id] && this.presentes(s).size < 2) return this.arrancar(s); // no hay nadie corriendo: empieza ahora
      if (p.jug[d.id]) Object.assign(p.jug[d.id], { nombre: d.nombre, e }); else if (p.fase !== 'fin') { const aTiempo = p.r === 0 && p.fase === 'carga'; p.jug[d.id] = { nombre: d.nombre, e, tics: Array(p.fase === 'tabla' ? p.r + 1 : p.r).fill(LIMITE), nc: aTiempo ? undefined : 1 }; }
      if (p.fase === 'carga' && this.seReinicia(s)) return this.arrancar(s); // nadie corre todavía: no hace falta esperar
      return this.guardarPartida(s);
    }
    this.sala(s, d.id); if (!p) return this.contarPartida(s);
    if (p.jug[d.id]) Object.assign(p.jug[d.id], { nombre: d.nombre, e }); else if (p.fase !== 'fin' && Object.keys(p.jug).length < MAX_JUGADORES) p.jug[d.id] = { nombre: d.nombre, e, tics: Array(p.fase === 'tabla' ? p.r + 1 : p.r).fill(LIMITE) };
    this.guardarPartida(s);
  }
  salio(s) {
    const p = this.partidas.get(s); if (!p || !this.presentes(s).size) return this.contarPartida(s); // si no queda nadie, la borra la alarma
    if (esPublica(s) && p.fase !== 'fin') { const hay = this.presentes(s); for (const id in p.jug) if (p.jug[id].nc && !hay.has(id)) delete p.jug[id]; }
    if (p.fase === 'corre') this.acortar(s);
    if (p.fase === 'carga' && this.todosListos(s)) this.largar(s); else this.guardarPartida(s);
  }
  todosListos(s) { const p = this.partidas.get(s), hay = this.presentes(s); return Object.keys(p.jug).every((id) => !hay.has(id) || p.listos.includes(id)); }
  // A quien no califica no se lo espera, salvo que esté solo. Si todos los que están ya tienen un tiempo, la ronda termina en un rato. Con un solo intento, enseguida: se espera un momento a quien se cortó
  acortar(s) { const p = this.partidas.get(s), hay = this.presentes(s), aca = Object.entries(p.jug).filter(([id]) => hay.has(id)).map((x) => x[1]), valen = aca.filter((j) => !j.nc); if ((valen.length ? valen : aca).every((j) => j.tics.length > p.r)) { if (p.unico) p.hasta = Math.min(p.hasta, Date.now() + CORTE); else { p.fin = Math.min(p.fin || p.hasta, Date.now() + ULTIMO); p.hasta = p.fin + COLCHON; } } }
  listo(d, mapa) {
    const s = salaDe(d), p = this.partidas.get(s); if (!p?.jug[d.id] || p.fase !== 'carga' || p.mapa !== mapa || p.listos.includes(d.id)) return;
    p.listos.push(d.id); if (this.todosListos(s)) this.largar(s); else this.guardarPartida(s);
  }
  largar(s) { const p = this.partidas.get(s); p.fase = 'corre'; p.salida = Date.now() + CUENTA; p.fin = p.salida + LIMITE / 0.12; p.hasta = p.fin + COLCHON; this.guardarPartida(s); }
  ronda(d, o) {
    const s = salaDe(d), p = this.partidas.get(s), j = p?.jug[d.id], a = Date.now(); if (!j || p.fase !== 'corre' || o.mapa !== p.mapa || a < p.salida) return;
    if (p.unico && j.tics.length > p.r) return;
    const c = typeof o.datos === 'string' && rehacer(this.mundo(p.mapa, ''), o.datos); if (!c || c.tics > LIMITE) return;
    if (c.tics / 0.12 > a - Math.max(p.salida, j.ult ?? 0) + 1500) return; // un intento no puede durar más que lo que pasó desde la largada o desde el anterior
    j.ult = a; const antes = j.tics[p.r]; if (antes <= c.tics) return; j.tics[p.r] = c.tics;
    if (p.unico && Object.values(p.jug).every((x) => x.tics.length > p.r)) return this.cerrarRonda(s); if (antes === undefined) this.acortar(s); this.guardarPartida(s);
  }
  cerrarRonda(s) {
    const p = this.partidas.get(s); for (const j of Object.values(p.jug)) while (j.tics.length <= p.r) j.tics.push(LIMITE);
    p.fase = p.r + 1 >= (p.rondas ?? RONDAS) ? 'fin' : 'tabla'; p.hasta = Date.now() + (p.fase !== 'fin' ? ENTRE : esPublica(s) ? ENTRE_PARTIDAS : 3600e3); this.guardarPartida(s);
  }
  async alarm() {
    const a = Date.now(); for (const [s, p] of [...this.partidas]) {
      if (p.hasta > a + 20) continue;
      if (esPublica(s) && this.presentes(s).size && (p.fase === 'fin' || p.fase === 'tabla' && this.seReinicia(s))) this.arrancar(s);
      else if (p.fase === 'fin' || !this.presentes(s).size) { this.partidas.delete(s); this.guardarPartida(s); }
      else if (p.fase === 'carga') this.largar(s); else if (p.fase === 'corre') this.cerrarRonda(s); else this.nuevaRonda(s, p.r + 1);
    }
    if (this.partidas.size) this.ctx.storage.setAlarm(Math.max(a + 20, Math.min(...[...this.partidas.values()].map((x) => x.hasta))));
  }

  // ---------- Mapas ----------
  mundo(mapa, semilla) { let m = this.mundos.get(mapa); if (!m) { if (this.mundos.size >= 4) this.mundos.clear(); this.mundos.set(mapa, m = mundoDe(mapa, semilla)); } return m; }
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
    for (const k of clavesDe(dia)) for (const x of this.tabla(k)) { const y = quien.get(x.id) || { id: x.id, tics: 0, hechos: 0, cuando: 0 }; y.nombre = x.nombre; y.e = estiloNombre(x.aspecto); y.tics += x.tics; y.hechos++; y.cuando = Math.max(y.cuando, x.cuando); quien.set(x.id, y); }
    t = [...quien.values()].sort((a, b) => b.hechos - a.hechos || a.tics - b.tics || a.cuando - b.cuando);
    if (this.dias.size > 3) this.dias.clear(); this.dias.set(dia, t); return t;
  }
  podio(dia) { const t = this.global(dia); return { top: t.slice(0, 3).map((x) => [x.nombre, x.tics, x.hechos]), total: t.length }; }
  personas() { return new Set([...this.gente.values()].map((d) => d.id)).size; } // quien tiene dos pestañas cuenta una vez
  ranking(d, mapa) {
    if (!this.mapaVale(mapa)) return { t: 'ranking', mapa, top: [], total: 0, conectados: this.personas(), publicas: this.enPublicas() };
    const t = this.tabla(mapa), i = t.findIndex((x) => x.id === d.id), g = this.global(partes(mapa).dia), j = g.findIndex((x) => x.id === d.id);
    return { t: 'ranking', mapa, top: t.slice(0, 10).map((x) => { const e = estiloNombre(x.aspecto); return e ? [x.nombre, x.tics, 0, e] : [x.nombre, x.tics]; }), puesto: i + 1, tics: t[i]?.tics, total: t.length, conectados: this.personas(), publicas: this.enPublicas(),
      dia: { top: g.slice(0, 10).map((x) => (x.e ? [x.nombre, x.tics, x.hechos, x.e] : [x.nombre, x.tics, x.hechos])), puesto: j + 1, tics: g[j]?.tics, hechos: g[j]?.hechos, total: g.length } };
  }
  // Quiénes están conectados y dónde, con su mejor tiempo en ese mapa y lo que llevan en el día. Primero los del mismo mapa.
  // Los de salas privadas solo se ven entre ellos; a los demás se les dice cuántos son
  quienes(ws, d, mapa) {
    const s = salaDe(d), vale = this.mapaVale(mapa), de = (l) => new Map(l.map((x) => [x.id, x])), t = de(vale ? this.tabla(mapa) : []), g = de(vale ? this.global(partes(mapa).dia) : []), vistos = new Map();
    const aca = mapaDe(d), hoy = fechaDe(Date.now()), otros = new Set(), cual = (k) => { const p = partes(k); return p?.dia === hoy ? p.n : 0; };
    for (const x of this.gente.values()) if (salaDe(x) === s) { if (!vistos.has(x.id) || x === d) vistos.set(x.id, x); } else if (salaDe(x) && !esPublica(salaDe(x))) otros.add(x.id);
    const l = [...vistos.values()].map((x) => ({ n: x.n, nombre: x.nombre, e: estiloNombre(x.aspecto), aca: mapaDe(x) === aca, m: cual(mapaDe(x)), c: x.c, tics: t.get(x.id)?.tics, hechos: g.get(x.id)?.hechos, suma: g.get(x.id)?.tics, yo: x === d || undefined }))
      .sort((a, b) => b.aca - a.aca || (a.tics ?? 1e9) - (b.tics ?? 1e9) || (b.hechos ?? 0) - (a.hechos ?? 0));
    this.mandar(ws, { t: 'quienes', mapa, total: l.length, salas: s ? 0 : otros.size, publicas: s ? 0 : this.enPublicas(), lista: l.filter((x, i) => i < 24 || x.yo) });
  }
  // El fantasma a seguir es el mejor de ese mapa. Quien ya es el primero corre contra el bot
  rival(ws, d, mapa) {
    if (!this.mapaVale(mapa)) return;
    const p = this.tabla(mapa)[0], r = p?.id === d.id ? null : p;
    const f = r && [...this.sql.exec('SELECT rastro FROM rastros WHERE fecha = ? AND id = ?', mapa, r.id)][0];
    this.mandar(ws, f ? { t: 'rival', mapa, nombre: r.nombre, aspecto: r.aspecto, tics: r.tics, rastro: JSON.parse(f.rastro) } : { t: 'rival', mapa });
  }
  // Repetición de uno de los tres primeros, para mirarla
  ver(ws, o) {
    if (!this.mapaVale(o.mapa) || !Number.isInteger(o.puesto) || o.puesto < 1 || o.puesto > 3) return;
    const r = this.tabla(o.mapa)[o.puesto - 1], f = r && [...this.sql.exec('SELECT rastro FROM rastros WHERE fecha = ? AND id = ?', o.mapa, r.id)][0];
    this.mandar(ws, f ? { t: 'ver', puesto: o.puesto, nombre: r.nombre, aspecto: r.aspecto, tics: r.tics, rastro: JSON.parse(f.rastro) } : { t: 'ver', puesto: o.puesto });
  }
  carrera(ws, d, o) {
    const mapa = o.mapa, no = (motivo) => this.mandar(ws, { t: 'rechazo', motivo, mapa });
    if (!this.mapaVale(mapa)) return no('fecha');
    if (typeof o.datos !== 'string') return no('datos');
    const c = rehacer(this.mundo(mapa, this.mundos.has(mapa) ? '' : this.semilla(mapa)), o.datos); if (!c) return no('datos');
    const t = this.tabla(mapa), viejo = t.findIndex((x) => x.id === d.id), mejora = viejo < 0 || c.tics < t[viejo].tics;
    if (viejo < 0 && !this.cuota(ws, 'marcas ' + mapa, MAX_MARCAS, DIA * 2)) return no('limite'); // nadie llena la tabla inventando jugadores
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
