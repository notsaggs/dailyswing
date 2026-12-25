// Servidor para jugar en tu computadora: node servidor.mjs
// Con --red también lo ven otros equipos de la misma red (solo la carpeta juego/ y la parte en línea)
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const base = path.dirname(fileURLToPath(import.meta.url)), raiz = path.join(base, 'juego');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
const enRed = process.argv.includes('--red');
const puerto = Number(process.env.PORT) || 5180, puertoVivo = puerto + 1;

// La parte en línea corre en el simulador de Cloudflare, igual que publicada. PRUEBAS permite rankear cualquier fecha.
const vivo = spawn(process.execPath, [path.join(base, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--ip', '127.0.0.1', '--port', String(puertoVivo), '--var', 'PRUEBAS:si', '--var', 'KOFI_TOKEN:token-de-prueba', '--var', 'KOFI_PRODUCTOS:hilos=prueba1,orgullo=prueba2,paises=prueba3', '--show-interactive-dev-session=false'], { cwd: base, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
vivo.on('error', (e) => console.log('Sin parte en línea:', e.message));
for (const s of [vivo.stdout, vivo.stderr]) s.on('data', (d) => process.stdout.write('[en línea] ' + d));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { vivo.kill(); process.exit(); });
process.on('exit', () => vivo.kill());

const servidor = http.createServer(async (req, res) => {
  try {
    if (req.url.startsWith('/api/')) return req.pipe(http.request({ host: '127.0.0.1', port: puertoVivo, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }).on('error', () => { if (res.headersSent) return res.destroy(); res.writeHead(502); res.end(); }));
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(raiz, p));
    if (!f.startsWith(raiz + path.sep)) throw 0;
    const datos = await readFile(f);
    res.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(datos);
  } catch { res.writeHead(404); res.end('No encontrado'); }
});
servidor.on('upgrade', (req, cliente, resto) => {
  if (!req.url.startsWith('/api/')) return cliente.destroy();
  const s = net.connect(puertoVivo, '127.0.0.1', () => {
    s.write(`${req.method} ${req.url} HTTP/1.1\r\n` + Object.entries(req.headers).map(([k, v]) => `${k}: ${v}\r\n`).join('') + '\r\n'); s.write(resto); s.pipe(cliente).pipe(s);
  });
  for (const [a, b] of [[s, cliente], [cliente, s]]) { a.on('error', () => b.destroy()); a.on('close', () => b.destroy()); }
});
servidor.listen(puerto, enRed ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Juego en http://localhost:${puerto}`);
  if (enRed) for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`En tu red: http://${l.address}:${puerto}`);
});
