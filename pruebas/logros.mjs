// La racha, los premios de los logros y el archivo del video. node pruebas/logros.mjs
import assert from 'node:assert/strict';
import { sumar, vigente, deDias, leer } from '../juego/src/racha.js';
import { PARTES, PREMIOS, logroDe, alAzar, sanear } from '../juego/src/aspecto.js';
import { empaquetar } from '../juego/src/mp4.js';

// Racha: suma una vez por día, sigue si el último fue ayer, y se corta si faltó uno
let r = sumar(null, '2026-12-30'); assert.deepEqual(r, { dia: '2026-12-30', n: 1, mejor: 1 });
assert.equal(sumar(r, '2026-12-30'), r); assert.equal(sumar(r, '2026-12-29'), r); // el mismo día o uno viejo no cambian nada
r = sumar(sumar(r, '2026-12-31'), '2027-01-01'); assert.deepEqual(r, { dia: '2027-01-01', n: 3, mejor: 3 }); // pasa de año
assert.equal(vigente(r, '2027-01-01'), 3); assert.equal(vigente(r, '2027-01-02'), 3); assert.equal(vigente(r, '2027-01-03'), 0); assert.equal(vigente(null, '2027-01-03'), 0);
assert.deepEqual(sumar(r, '2027-01-03'), { dia: '2027-01-03', n: 1, mejor: 3 });
assert.deepEqual(deDias(['2026-12-25', '2026-12-23', '2026-12-24', '2026-12-24', '2026-12-20']), { dia: '2026-12-25', n: 3, mejor: 3 }); assert.equal(deDias([]), null);
assert.equal(leer(null), null); assert.equal(leer({ dia: '2026-12-25', n: 'x' }), null); assert.equal(leer({ dia: '2026-12-25', n: 4 }).mejor, 4);

// Premios: cada uno existe, ninguno se repite, y al azar no salen los que faltan ganar
const todos = Object.values(PREMIOS); assert.equal(new Set(todos.map(String)).size, todos.length);
for (const [logro, [k, i]] of Object.entries(PREMIOS)) { assert.ok(PARTES[k][i], logro); assert.equal(logroDe(k, i), logro); assert.equal(sanear({ [k]: i })[k], i); }
assert.equal(logroDe('cabeza', 1), undefined); assert.equal(sanear({ cabeza: 99 }).cabeza, sanear({}).cabeza);
for (let n = 0; n < 400; n++) { const a = alAzar((k, i) => !logroDe(k, i)); assert.ok(!logroDe('cabeza', a.cabeza) && !logroDe('espalda', a.espalda)); }

// Video: las cajas encajan justo, y el índice apunta a donde está cada cuadro
const cuadros = Array.from({ length: 95 }, (_, i) => ({ datos: new Uint8Array(20 + i).fill(i + 1), dura: 1000, pts: i * 1000, clave: i % 30 === 0 })), sonidos = Array.from({ length: 80 }, (_, i) => ({ datos: new Uint8Array(9).fill(200), dura: 1024, pts: i * 1024, clave: true }));
const b = Buffer.from(await empaquetar({ ancho: 720, alto: 1280, tasa: 30000, desc: new Uint8Array(12), color: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709' }, m: cuadros }, { tipo: 'aac', canales: 1, tasa: 48000, bits: 128e3, desc: new Uint8Array([17, 136]), m: sonidos }).arrayBuffer());
const dentro = (desde, hasta) => { const l = []; while (desde < hasta) { const n = b.readUInt32BE(desde); assert.ok(n >= 8 && desde + n <= hasta); l.push([b.toString('latin1', desde + 4, desde + 8), desde + 8, desde + n]); desde += n; } assert.equal(desde, hasta); return l; };
const busca = (l, ...ruta) => { const [, i, f] = l.find((x) => x[0] === ruta[0]); return ruta.length > 1 ? busca(dentro(i, f), ...ruta.slice(1)) : [i, f]; };
const raiz = dentro(0, b.length); assert.deepEqual(raiz.map((x) => x[0]), ['ftyp', 'moov', 'mdat']);
const pistas = dentro(...busca(raiz, 'moov')).filter((x) => x[0] === 'trak'); assert.equal(pistas.length, 2);
for (const [p, m] of [[pistas[0], cuadros], [pistas[1], sonidos]]) {
  const tabla = dentro(...busca(dentro(p[1], p[2]), 'mdia', 'minf', 'stbl')), en = (n) => busca(tabla, n)[0] + 4, inicios = [], grupos = [];
  for (let i = 0, c = b.readUInt32BE(en('stco')); i < c; i++) inicios.push(b.readUInt32BE(en('stco') + 4 + i * 4));
  for (let i = 0, c = b.readUInt32BE(en('stsc')); i < c; i++) { const o = en('stsc') + 4 + i * 12, hasta = i + 1 < c ? b.readUInt32BE(o + 12) - 1 : inicios.length; while (grupos.length < hasta) grupos.push(b.readUInt32BE(o + 4)); }
  let k = 0; inicios.forEach((d, i) => { for (let q = 0; q < grupos[i]; q++) { const x = m[k]; assert.equal(b.readUInt32BE(en('stsz') + 8 + k * 4), x.datos.length); assert.ok(b.subarray(d, d + x.datos.length).equals(Buffer.from(x.datos))); d += x.datos.length; k++; } }); assert.equal(k, m.length);
}
console.log('logros y video bien');
