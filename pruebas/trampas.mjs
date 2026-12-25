// Intenta hacer trampa contra el servidor: nombres copiados, jugadores inventados, rankings llenos y compras ajenas.
// Necesita el servidor andando: node servidor.mjs. Uso: node pruebas/trampas.mjs [ws://localhost:5180/api/vivo] [una sola: nombres, acaparar, ranking, compras o charla]
import { mapaDelDia } from '../juego/src/mapa.js';
import { crearEstado, paso } from '../juego/src/sim.js';
import { crearGrabadora, fino } from '../juego/src/repeticion.js';
const URL_ = process.argv[2] || 'ws://localhost:5180/api/vivo', HTTP = URL_.replace(/^ws/, 'http').replace('/api/vivo', ''), X = Math.random().toString(36).slice(2, 6).replace(/[^a-z]/g, 'k');
const id = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''), red = () => `prueba-${crypto.randomUUID()}`, dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const mapa = new Date(Date.UTC(2031, 0, 1 + Math.floor(Math.random() * 3e4))).toISOString().slice(0, 10); let mal = 0;
const ver = (que, bien, detalle = '') => { if (!bien) mal++; console.log(`${bien ? 'bien     ' : 'SE PUEDE '} ${que} ${detalle}`); };
// Cada prueba simula venir de otra conexión a internet: los límites por conexión solo se miran si viene este encabezado, y solo en la computadora
function entrar(ip, nombre, extra = {}) {
  const ws = new WebSocket(URL_, { headers: { 'X-IP-Prueba': ip } }), cola = [], esperan = []; ws.onmessage = (m) => { const o = JSON.parse(m.data), i = esperan.findIndex((x) => x.t === o.t); if (i >= 0) esperan.splice(i, 1)[0].ok(o); else cola.push(o); };
  const j = { id: id(), cola, manda: (o) => ws.send(JSON.stringify(o)), cierra: () => ws.close(), espera: (t, ms = 4000) => new Promise((ok) => { const i = cola.findIndex((x) => x.t === t); if (i >= 0) return ok(cola.splice(i, 1)[0]); const e = { t, ok }; esperan.push(e); setTimeout(() => { if (esperan.includes(e)) esperan.splice(esperan.indexOf(e), 1); ok(null); }, ms); }) };
  return new Promise((ok, no) => { ws.onerror = () => no(new Error('No se pudo conectar')); ws.onopen = async () => { j.manda({ t: 'hola', id: j.id, nombre, mapa, sala: 't' + X, aspecto: {}, ...extra }); j.sala = await j.espera('sala'); ok(j); }; });
}
const avisar = (o) => fetch(HTTP + '/api/kofi', { method: 'POST', body: new URLSearchParams({ data: JSON.stringify({ verification_token: 'token-de-prueba', type: 'Shop Order', ...o }) }) });

async function nombres() {
  const n = 'Nora' + X, a = await entrar(red(), n), l = await Promise.all([n.replace('o', 'о'), n + '\u3164', n + 'ʹ', n.replace('a', 'ɑ')].map((x) => entrar(red(), x)));
  const visto = (x) => x.replace(/[оο]/g, 'o').replace(/ɑ/g, 'a').replace(/[\u3164ʹ]/g, ''); ver('copiar un nombre con letras iguales de otro alfabeto o invisibles', l.every((j) => visto(j.sala.nombre) !== n), l.map((j) => j.sala.nombre).join(', '));
  const b = await entrar(red(), 'coca' + 'xo'.repeat(2) + X.replace(/[^aceopxy]/g, 'a')), c = await entrar(red(), b.sala.nombre.replace(/[aceopxy]/gi, (x) => ({ a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у' })[x.toLowerCase()])); ver('copiarlo entero en otro alfabeto', / \d+$/.test(c.sala.nombre), c.sala.nombre);
  const v = await entrar(red(), '\u3164\u3164'); ver('nombre vacío a la vista', !v.sala.nombre.includes('\u3164')); const m = await entrar(red(), 'Аdmin'); ver('hacerse pasar por Admin', !/dmin/.test(m.sala.nombre), m.sala.nombre);
  a.manda({ t: 'hola', id: id(), nombre: 'Otro' + X, mapa, sala: 't' + X, aspecto: {} }); ver('ser varios jugadores en una sola conexión', !(await a.espera('sala', 700)));
  for (const mas of [{ id: [a.id] }, { mapa: [mapa] }, { sala: ['x'] }, { sala: 7 }]) a.manda({ t: 'hola', id: a.id, nombre: n, mapa, sala: 't' + X, aspecto: {}, ...mas }); ver('entrar con datos de otro tipo', !(await a.espera('sala', 700)));
  a.manda({ t: 'ranking', mapa }); ver('sigue atendiendo después', !!(await a.espera('ranking')));
}
async function acaparar() {
  const ip = red(); let suyos = 0; for (let v = 0; v < 5; v++) { const l = await Promise.all(Array.from({ length: 8 }, (_, i) => entrar(ip, `Q${v}${i}q${X}`))); suyos += l.filter((j) => /^Q\d/.test(j.sala.nombre)).length; l.forEach((j) => j.cierra()); await dormir(150); }
  ver('reservar nombres sin límite', suyos <= 30, `${suyos} de 40`);
}
async function ranking() {
  const { semilla } = await (await fetch(`${HTTP}/api/mapa?k=${mapa}`)).json(), mundo = mapaDelDia(mapa, semilla); let datos;
  for (const suelta of [0.55, 0.45, 0.65, 0.75]) { const e = crearEstado(mundo), g = crearGrabadora(), en = { yaw: 0, pitch: 0.06, adelante: 1, lado: 0, gancho: false, salto: false, dash: false, volver: false }; let y = 0;
    while (!e.termino && e.tick < 24000) { const a = mundo.aros[e.aro], d = Math.atan2(-(a.x - e.x), -(a.z - e.z)) - y; y += Math.max(-0.03, Math.min(0.03, Math.atan2(Math.sin(d), Math.cos(d)))); en.yaw = fino(y); en.gancho = e.gancho ? !(e.tGancho > 0.5 && Math.atan2(e.vy, Math.hypot(e.vx, e.vz)) > suelta || e.tGancho > 3) : !e.apretado && (e.vy < -8 || e.piso); paso(mundo, e, en); if (e.empezo) g.anotar(en); }
    if (e.termino) { datos = g.texto(); break; } }
  const ip = red(), l = await Promise.all(Array.from({ length: 12 }, (_, i) => entrar(ip, `R${i}r${X}`))), r = []; for (const j of l) { j.manda({ t: 'carrera', mapa, datos }); r.push(await Promise.race([j.espera('puesto', 2500), j.espera('rechazo', 2500)])); }
  const n = r.filter((x) => x?.t === 'puesto').length; ver('llenar el ranking repitiendo una carrera', !!datos && n > 0 && n <= 8, `${n} de 12`);
  l[0].manda({ t: 'carrera', mapa, datos }); ver('quien ya está puede volver a mandar', !!(await l[0].espera('puesto'))); l.forEach((j) => j.cierra());
}
async function compras() {
  const ip = red(), l = await Promise.all(Array.from({ length: 6 }, (_, i) => entrar(ip, `C${i}c${X}`))); let probados = 0, frenado = false;
  for (let v = 0; v < 4; v++) for (const j of l) { j.manda({ t: 'recuperar', codigo: `x${v}${j.id.slice(0, 5)}@example.com` }); const o = await j.espera('sincodigo', 900); if (o?.espera) frenado = true; else if (o) probados++; }
  ver('probar correos o códigos sin límite', frenado || probados <= 15, `${probados} intentos`); l.forEach((j) => j.cierra());
  const mail = `v${crypto.randomUUID().slice(0, 8)}@example.com`, tx = crypto.randomUUID(), ladron = await entrar(red(), 'L' + X), dueno = await entrar(red(), 'D' + X), otro = await entrar(red(), 'O' + X);
  await avisar({ kofi_transaction_id: tx, email: mail, shop_items: [{ direct_link_code: 'prueba1' }] }); ladron.manda({ t: 'recuperar', codigo: mail }); const robo = await ladron.espera('mio');
  dueno.manda({ t: 'recuperar', codigo: tx }); const vuelve = await dueno.espera('mio', 1500), pierde = await ladron.espera('mio', 1500); ver('quedarse con una compra ajena por saber el correo', robo?.tiene[0] === 'hilos' && vuelve?.tiene[0] === 'hilos' && pierde?.tiene.length === 0);
  otro.manda({ t: 'recuperar', codigo: tx }); ver('usar dos veces el número de transacción', !!(await otro.espera('sincodigo'))?.usado);
  const falso = await fetch(HTTP + '/api/kofi', { method: 'POST', body: new URLSearchParams({ data: JSON.stringify({ verification_token: 'no', type: 'Dailyswing quitar', kofi_transaction_id: tx }) }) }); ver('sacarle la compra a otro sin la clave', falso.status === 403);
  await avisar({ type: 'Dailyswing quitar', kofi_transaction_id: tx }); const fin = await dueno.espera('mio', 1500); dueno.manda({ t: 'recuperar', codigo: vuelve?.codigo }); const de = await dueno.espera('mio', 1500); ver('quedarse con lo comprado después de la devolución', fin?.tiene.length === 0 && de?.tiene.length === 0);
  await avisar({ kofi_transaction_id: tx, email: mail, shop_items: [{ direct_link_code: 'prueba1' }] }); otro.manda({ t: 'recuperar', codigo: mail }); ver('volver a cobrar un pago devuelto', !!(await otro.espera('sincodigo')));
  const largo = new ReadableStream({ start(c) { for (let i = 0; i < 40; i++) c.enqueue(new Uint8Array(50_000).fill(65)); c.close(); } }); const g = await fetch(HTTP + '/api/kofi', { method: 'POST', body: largo, duplex: 'half' }).catch(() => ({ status: 400 })); ver('mandar un aviso enorme', g.status >= 400, 'responde ' + g.status); // al cortar el envío, el simulador local a veces contesta con un 5xx propio
}
async function charla() {
  const sala = 'h' + X, oye = await entrar(red(), 'E' + X, { sala }), ip = red(), l = await Promise.all(Array.from({ length: 6 }, (_, i) => entrar(ip, `H${i}h${X}`, { sala }))); for (const [i, j] of l.entries()) for (let k = 0; k < 3; k++) j.manda({ t: 'chat', x: `mensaje ${i} ${k}` }); await dormir(800);
  const n = oye.cola.filter((x) => x.t === 'chat').length; ver('inundar el chat con varias pestañas', n > 0 && n <= 9, `${n} de 18`);
}
const todas = { nombres, acaparar, ranking, compras, charla }; await Promise.all((process.argv[3] ? [process.argv[3]] : Object.keys(todas)).map((k) => todas[k]()));
console.log(mal ? `trampas: ${mal} se pueden hacer` : 'trampas bien: ninguna funciona'); process.exit(mal ? 1 : 0);
