// Jugadores simulados que corren en vivo, para ver el multijugador sin juntar gente.
// Uso: node pruebas/acompanar.mjs 2027-03-06 [cuántos] [segundos] [sala] (con el servidor andando)
import { mapaDelDia } from '../juego/src/mapa.js';
import { crearEstado, paso } from '../juego/src/sim.js';
import { crearGrabadora, fino } from '../juego/src/repeticion.js';
import { alAzar } from '../juego/src/aspecto.js';
const [mapa, n = 4, dura = 60, sala = ''] = process.argv.slice(2), mundo = mapaDelDia(mapa, (await (await fetch('http://localhost:5180/api/mapa?k=' + mapa)).json()).semilla), f = (v) => Math.round(v * 100) / 100;
for (let i = 0; i < n; i++) {
  const ws = new WebSocket('ws://localhost:5180/api/vivo'), id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''), manda = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
  ws.onmessage = (m) => { const o = JSON.parse(m.data); if (['puesto', 'rechazo'].includes(o.t)) console.log(`J${i}`, m.data); };
  ws.onopen = () => {
    manda({ t: 'hola', id, nombre: ['Sofi', 'Tomi_22', 'La Pulga', 'Nacho', 'Vale', 'Fede'][i % 6], mapa, sala, aspecto: alAzar() });
    let e, g, y, cola, t0; const suelta = 0.42 + i * 0.09, en = { pitch: 0.06, adelante: 1, lado: 0, salto: false, dash: false, volver: false, gancho: false };
    const nueva = () => { e = crearEstado(mundo); g = crearGrabadora(); y = 0; cola = []; en.gancho = false; t0 = performance.now() + i * 700; }; nueva();
    setInterval(() => {
      while (!e.termino && e.tick / 120 * 1000 < performance.now() - t0) {
        const a = mundo.aros[e.aro], d = Math.atan2(-(a.x - e.x), -(a.z - e.z)) - y; y += Math.max(-0.03, Math.min(0.03, Math.atan2(Math.sin(d), Math.cos(d)))); en.yaw = fino(y); en.pitch = fino(0.06);
        en.gancho = e.gancho ? !(e.tGancho > 0.5 && Math.atan2(e.vy, Math.hypot(e.vx, e.vz)) > suelta || e.tGancho > 3) : !e.apretado && (e.vy < -8 || e.piso);
        paso(mundo, e, en); g.anotar(en);
        if (e.tick % 10 === 0) { const q = [Math.round(t0 + e.tick / 0.12), f(e.x), f(e.y), f(e.z)]; if (e.gancho) q.push(f(e.gancho.x), f(e.gancho.y), f(e.gancho.z)); cola.push(q); }
      }
      if (cola.length) { while (cola.length) manda({ t: 'm', e: 1, q: cola.splice(0, 8) }); }
      if (e.termino) { manda({ t: 'carrera', mapa, datos: g.texto() }); manda({ t: 'm', e: 0, q: [] }); nueva(); t0 += 2500; }
    }, 250);
  };
}
setTimeout(() => process.exit(0), dura * 1000);
