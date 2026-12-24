// Para quien maneja la tienda: regalar conjuntos (a uno mismo, en un sorteo) o quitar una compra que se devolvió.
//   node herramientas/tienda.mjs regalar todo            también: hilos, orgullo, paises, o varios separados por coma
//   node herramientas/tienda.mjs quitar <transacción de Ko-fi, o código regalado>
// Usa la clave de avisos de Ko-fi, que se lee de un archivo y no se muestra: --clave ruta (si no, Kofi.txt del escritorio).
// Regalar da un código de un solo uso, para escribir en Locker > Effects > Your purchases. --local prueba en esta computadora
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import path from 'node:path';
import { TIENDA } from '../juego/src/aspecto.js';
const arg = process.argv.slice(2), local = arg.includes('--local'), i = arg.indexOf('--clave'), ruta = i >= 0 ? arg.splice(i, 2)[1] : path.join(homedir(), 'Desktop', 'Kofi.txt'), [orden, que] = arg.filter((x) => x !== '--local');
const salir = (x) => { console.error(x); process.exit(1); }, UUID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i;
if (!['regalar', 'quitar'].includes(orden) || !que) salir('Uso: node herramientas/tienda.mjs regalar todo   |   node herramientas/tienda.mjs quitar <transacción>');
let clave = 'token-de-prueba'; if (!local) { try { clave = UUID.exec(readFileSync(ruta, 'utf8'))?.[0]; } catch { salir(`No pude leer la clave de Ko-fi en ${ruta}. Indica dónde está con --clave`); } if (!clave) salir('Ese archivo no tiene una clave de Ko-fi'); }
const mandar = async (o) => { const r = await fetch(`${local ? 'http://localhost:5180' : 'https://dailyswing.lol'}/api/kofi`, { method: 'POST', body: new URLSearchParams({ data: JSON.stringify({ verification_token: clave, ...o }) }) }); if (r.status === 403) salir('El servidor no aceptó la clave'); if (!r.ok) salir(`El servidor respondió ${r.status}`); return r.text(); };
if (orden === 'regalar') {
  const lista = que === 'todo' ? Object.keys(TIENDA) : que.split(','); for (const p of lista) if (!Object.hasOwn(TIENDA, p)) salir(`No existe el conjunto ${p}. Hay: ${Object.keys(TIENDA).join(', ')}`);
  const codigos = new Map((local ? 'hilos=prueba1,orgullo=prueba2,paises=prueba3' : /"KOFI_PRODUCTOS": "([^"]+)"/.exec(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'))[1]).split(',').map((x) => x.split('='))), tx = randomUUID();
  await mandar({ type: 'Shop Order', kofi_transaction_id: tx, shop_items: lista.map((p) => ({ direct_link_code: codigos.get(p) })) });
  console.log(`Código de regalo (${lista.join(', ')}), sirve una vez:\n\n  ${tx}\n\nEn el juego: Locker > Effects > abajo de todo, Your purchases > Restore`);
} else { const r = await mandar({ type: 'Dailyswing quitar', kofi_transaction_id: que }); console.log(r === 'quitado' ? 'Listo: esa compra ya no vale.' : 'No hay ninguna compra con ese número.'); }
