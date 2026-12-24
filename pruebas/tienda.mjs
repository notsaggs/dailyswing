// Prueba la tienda con jugadores simulados y pagos de prueba. Necesita el servidor andando: node servidor.mjs
// Uso: node pruebas/tienda.mjs [ws://localhost:5180/api/vivo] [cerrada]   cerrada: comprueba que un servidor sin PRUEBAS no venda ni regale nada
import assert from 'node:assert/strict';
import { TIENDA, PARTES, conjuntoDe, permitido, ORGULLO, PAISES } from '../juego/src/aspecto.js';
const URL_ = process.argv[2] || 'ws://localhost:5180/api/vivo', cerrada = process.argv[3] === 'cerrada', X = Math.random().toString(36).slice(2, 6);
const id = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
const TODO = { hilo: 4, estela: PAISES, aura: 2 }, sala = 'v' + X; let cuantos = 0;
function entrar(aspecto = TODO, quien = id()) {
  const ws = new WebSocket(URL_, { headers: { Origin: URL_.replace(/^ws/, 'http').replace(/\/api.*/, '') } }), cola = [], esperan = [], nombre = `T${++cuantos}${X}`;
  ws.onmessage = (m) => { const o = JSON.parse(m.data), i = esperan.findIndex((x) => x.t === o.t); if (i >= 0) esperan.splice(i, 1)[0].ok(o); else cola.push(o); };
  const j = { id: quien, manda: (o) => ws.send(JSON.stringify(o)), cierra: () => ws.close(), saluda: (a) => j.manda({ t: 'hola', id: quien, nombre, mapa: 'islas-t1', sala, aspecto: a }),
    espera: (t) => new Promise((ok, mal) => { const i = cola.findIndex((x) => x.t === t); if (i >= 0) return ok(cola.splice(i, 1)[0]); esperan.push({ t, ok }); setTimeout(() => mal(new Error(`${nombre} no recibió ${t}`)), 8000).unref(); }),
    nada: async (t) => { await new Promise((r) => setTimeout(r, 350)); assert(!cola.some((x) => x.t === t), `llegó ${t} y no debía`); } };
  return new Promise((ok, mal) => { ws.onerror = () => mal(new Error('No se pudo conectar a ' + URL_)); ws.onopen = async () => { j.saluda(aspecto); j.sala = await j.espera('sala'); ok(j); }; });
}
const KOFI = URL_.replace(/^ws/, 'http').replace('/api/vivo', '/api/kofi');
// Un aviso como los de Ko-fi, con los datos de prueba que pone servidor.mjs
const avisar = async (items, message, mas = {}) => { const tx = crypto.randomUUID(); const r = await fetch(KOFI, { method: 'POST', body: new URLSearchParams({ data: JSON.stringify({ verification_token: 'token-de-prueba', message_id: crypto.randomUUID(), kofi_transaction_id: tx, type: 'Shop Order', from_name: 'Jo', email: 'jo@example.com', amount: '2.00', currency: 'USD', message, shop_items: items.map((direct_link_code) => ({ direct_link_code, quantity: 1 })), ...mas }) }) }); return { tx: mas.kofi_transaction_id ?? tx, estado: r.status }; };
const luce = (o) => [o.aspecto.hilo, o.aspecto.estela, o.aspecto.aura];

// El catálogo: cada hilo y bandera en un conjunto, sin huecos ni repetidos
PARTES.hilo.forEach((_, i) => assert.equal(conjuntoDe('hilo', i), i ? 'hilos' : null)); PARTES.estela.forEach((_, i) => assert.equal(conjuntoDe('estela', i), !i ? null : i < ORGULLO ? undefined : i < PAISES ? 'orgullo' : 'paises'));
assert.equal(conjuntoDe('corte', 3), null); assert.deepEqual(permitido({ ...TODO, corte: 3 }, [], false), { hilo: 0, estela: 0, aura: 0, corte: 3 }); assert.deepEqual(permitido(TODO, ['hilos', 'paises'], false), { hilo: 4, estela: PAISES, aura: 0 });

const mira = await entrar({}), a = await entrar();
if (cerrada) {
  assert.deepEqual(luce(await mira.espera('entra')), [0, 0, 0], 'sin tienda no se ve ningún efecto'); assert.deepEqual([a.sala.prueba, a.sala.vende], [undefined, []]); assert.deepEqual(a.sala.tiene, []);
  a.manda({ t: 'comprar', p: 'hilos' }); await a.nada('pago'); a.manda({ t: 'pagar', orden: crypto.randomUUID() }); await a.nada('mio');
  assert.equal((await fetch(KOFI, { method: 'POST', body: 'data={}' })).status, 404);
  console.log('tienda cerrada bien: ni efectos ni compras'); process.exit();
}
assert.equal(a.sala.prueba, true); assert.equal(a.sala.vende.length, 3); assert.deepEqual(luce(await mira.espera('entra')), [0, 0, 2], 'lo que no compró no lo ven los demás');
for (const p of ['nada', 'toString', null, 7]) a.manda({ t: 'comprar', p }); await a.nada('pago');

// Compra: la orden es de quien la pidió, y vale una vez
a.manda({ t: 'comprar', p: 'hilos' }); const pago = await a.espera('pago'); assert.equal(pago.precio, TIENDA.hilos.precio);
mira.manda({ t: 'pagar', orden: pago.orden }); await mira.nada('mio'); a.manda({ t: 'pagar', orden: 'x' }); await a.nada('mio');
a.manda({ t: 'pagar', orden: pago.orden }); const mio = await a.espera('mio'); assert.deepEqual([mio.tiene, mio.nuevo], [['hilos'], 'hilos']); assert.match(mio.codigo, /^[A-HJKMNP-Z2-9]{12}$/);
a.manda({ t: 'pagar', orden: pago.orden }); await a.nada('mio');
a.saluda(TODO); await a.espera('sala'); assert.deepEqual(luce(await mira.espera('entra')), [4, 0, 2], 'el hilo comprado se ve, la bandera no');
a.manda({ t: 'comprar', p: 'hilos' }); assert.equal((await a.espera('mio')).nuevo, undefined); await a.nada('pago'); // ya lo tiene: no se cobra otra vez

// El código en otro navegador, escrito con guiones y en minúsculas: la compra se muda, y el anterior la pierde en el momento
const conGuiones = mio.codigo.match(/.{4}/g).join('-').toLowerCase(), pausa = () => new Promise((r) => setTimeout(r, 2500)); // el servidor frena a quien prueba muchos códigos seguidos
const b = await entrar(); await mira.espera('entra'); b.manda({ t: 'recuperar', codigo: 'AAAA-AAAA-AAAA' }); await b.espera('sincodigo'); b.manda({ t: 'recuperar', codigo: { a: 1 } }); await b.espera('sincodigo'); assert.deepEqual(b.sala.tiene, []);
b.manda({ t: 'comprar', p: 'paises' }); b.manda({ t: 'pagar', orden: (await b.espera('pago')).orden }); const suyo = await b.espera('mio'); assert.notEqual(suyo.codigo, mio.codigo);
await pausa(); b.manda({ t: 'recuperar', codigo: conGuiones }); const junto = await b.espera('mio'); assert.deepEqual([junto.tiene, junto.codigo], [['hilos', 'paises'], mio.codigo], 'lo que ya tenía se suma');
const quita = await a.espera('mio'); assert.deepEqual([quita.quitado, quita.tiene, quita.codigo], [true, [], undefined]); assert.deepEqual(luce(await mira.espera('entra')), [0, 0, 2], 'los demás dejan de verlo sin que haga nada');
a.saluda(TODO); assert.deepEqual((await a.espera('sala')).tiene, []); assert.deepEqual(luce(await mira.espera('entra')), [0, 0, 2]); b.saluda(TODO); assert.deepEqual(luce(await mira.espera('entra')), [4, PAISES, 2]);

// El código viejo del segundo lleva a la misma cuenta: con dos códigos tampoco hay dos dueños a la vez
a.manda({ t: 'recuperar', codigo: suyo.codigo }); const vuelta = await a.espera('mio'); assert.deepEqual([vuelta.tiene, vuelta.codigo], [['hilos', 'paises'], mio.codigo]); assert.equal((await b.espera('mio')).quitado, true);
b.saluda(TODO); await b.espera('sala'); assert.deepEqual((await b.espera('sala')).tiene, []);
// Volver a escribir el propio no quita nada
await pausa(); a.manda({ t: 'recuperar', codigo: mio.codigo }); const igual = await a.espera('mio'); assert.deepEqual([igual.quitado, igual.tiene.length], [undefined, 2]);

// Ko-fi: el pago queda esperando y se reclama una vez, con el correo. Un token falso, otro producto o una propina no entregan nada
const azar = () => `p${crypto.randomUUID().slice(0, 8)}@example.com`, k = await entrar(), mail = azar(), pide = async (j, codigo) => { await pausa(); j.manda({ t: 'recuperar', codigo }); };
k.manda({ t: 'comprar', p: 'orgullo' }); const suya = await k.espera('pago'); assert.equal(suya.url, 'https://ko-fi.com/s/prueba2'); k.manda({ t: 'comprar', p: 'orgullo' }); assert.equal((await k.espera('pago')).orden, suya.orden, 'el pedido no cambia');
assert.equal((await avisar(['prueba2'], null, { email: mail, verification_token: 'otro' })).estado, 403); assert.equal((await avisar(['ajeno'], null, { email: mail })).estado, 200); await avisar([], null, { email: mail, type: 'Donation', shop_items: null });
for (const [body, method] of [['data=no', 'POST'], ['x'.repeat(30000), 'POST'], [undefined, 'GET']]) assert.equal((await fetch(KOFI, { method, body })).status, 400);
await pide(k, mail); assert.equal((await k.espera('sincodigo')).correo, true);
const p1 = await avisar(['PRUEBA2'], null, { email: mail }); await avisar(['prueba2'], null, { email: mail, kofi_transaction_id: p1.tx }); // el mismo aviso dos veces
await pide(k, azar()); assert.equal((await k.espera('sincodigo')).correo, true); await pide(k, `  ${mail.toUpperCase()} `); const llego = await k.espera('mio'); assert.deepEqual([llego.tiene, llego.nuevo], [['orgullo'], 'orgullo']);
const l = await entrar({}); await pide(l, mail); assert.equal((await l.espera('sincodigo')).correo, true, 'el correo sirve una vez'); await pide(l, crypto.randomUUID()); assert.equal((await l.espera('sincodigo')).usado, undefined);
// Otra compra con el mismo correo se suma. También vale el número de transacción, aunque peguen el enlace entero
await avisar(['prueba1'], null, { email: mail }); await pide(k, mail); assert.deepEqual((await k.espera('mio')).tiene, ['orgullo', 'hilos']);
const p2 = await avisar(['prueba3'], null, { email: null }); await pide(k, `https://ko-fi.com/x?txid=${p2.tx}`); assert.deepEqual((await k.espera('mio')).tiene, ['orgullo', 'hilos', 'paises']); await pide(k, p2.tx); assert.equal((await k.espera('sincodigo')).usado, true, 'el número sirve una vez');
// Con el número de transacción, quien pagó recupera lo que otro reclamó con su correo; el otro conserva lo demás
const q = await entrar({}); await pide(q, p1.tx); assert.deepEqual((await q.espera('mio')).tiene, ['orgullo']); const sin = await k.espera('mio'); assert.deepEqual([sin.quitado, sin.tiene], [true, ['hilos', 'paises']]);
// Dos compras juntas antes de reclamar llegan las dos
const dos = azar(); await avisar(['prueba1'], null, { email: dos }); await avisar(['prueba3'], null, { email: dos }); await pide(l, dos); assert.deepEqual((await l.espera('mio')).tiene.sort(), ['hilos', 'paises']);
console.log('tienda bien: Ko-fi, catálogo, bloqueo, compra, órdenes ajenas y repetidas, mudanza, suma y códigos viejos'); process.exit();
