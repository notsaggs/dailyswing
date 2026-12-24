// Jugadores simulados que entran a una sala y juegan las partidas de diez rondas, para probarlas sin juntar gente.
// Uso: node pruebas/amigos.mjs <sala> [cuántos] [segundos] [empezar] (con el servidor andando)
import { mundoDe, fechaHoy } from '../juego/src/mapa.js';
import { crearEstado, paso } from '../juego/src/sim.js';
import { crearGrabadora, fino } from '../juego/src/repeticion.js';
import { alAzar } from '../juego/src/aspecto.js';
const [sala, n = 2, dura = 300, empezar] = process.argv.slice(2), f = (v) => Math.round(v * 100) / 100, espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
for (let i = 0; i < n; i++) {
  const ws = new WebSocket('ws://localhost:5180/api/vivo'), id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''), manda = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
  const hola = (mapa) => manda({ t: 'hola', id, nombre: ['Sofi', 'Tomi_22', 'La Pulga', 'Nacho', 'Vale', 'Fede'][i % 6], mapa, sala, aspecto: alAzar() }); let en = '', corrio = '', visto = '';
  ws.onopen = () => { hola(fechaHoy()); if (empezar && !i) setTimeout(() => manda({ t: 'partida' }), 1500); };
  ws.onmessage = async (m) => {
    const o = JSON.parse(m.data); if (o.t !== 'partida' || !o.fase) return;
    if (!i && visto !== o.r + o.fase) { visto = o.r + o.fase; if (o.fase === 'tabla' || o.fase === 'fin') console.log(`ronda ${o.r + 1} ${o.fase}:`, o.jugadores.map((j) => `${j.nombre} ${(j.tics[o.r] / 120).toFixed(2)} (${(j.tics.reduce((a, b) => a + b, 0) / 120).toFixed(2)})`).join(', ')); }
    if (o.fase === 'carga' && en !== o.mapa) { en = o.mapa; hola(en); await espera(800); manda({ t: 'listo', mapa: en }); }
    if (o.fase !== 'corre' || corrio === o.mapa) return; corrio = o.mapa; if (en !== o.mapa) { en = o.mapa; hola(en); } // entró con la ronda empezada
    const mapa = o.mapa, mundo = mundoDe(mapa, ''); await espera(Math.max(0, o.salida) + 300 + i * 200);
    let y = 0, cola = []; const e = crearEstado(mundo), g = crearGrabadora(), t0 = performance.now(), suelta = 0.5 + i * 0.12, en2 = { yaw: 0, pitch: fino(0.06), adelante: 1, lado: 0, salto: false, dash: false, volver: false, gancho: false };
    while (!e.termino && e.tick < 120 * 86) {
      while (!e.termino && e.tick / 0.12 < performance.now() - t0) {
        const a = mundo.aros[e.aro], d = Math.atan2(-(a.x - e.x), -(a.z - e.z)) - y; y += Math.max(-0.03, Math.min(0.03, Math.atan2(Math.sin(d), Math.cos(d)))); en2.yaw = fino(y);
        en2.gancho = e.gancho ? !(e.tGancho > 0.5 && Math.atan2(e.vy, Math.hypot(e.vx, e.vz)) > suelta || e.tGancho > 3) : !e.apretado && (e.vy < -8 || e.piso); paso(mundo, e, en2); if (e.empezo) g.anotar(en2); if (!e.empezo) break;
        if (e.tick % 10 === 0) { const q = [Math.round(t0 + e.tick / 0.12), f(e.x), f(e.y), f(e.z)]; if (e.gancho) q.push(f(e.gancho.x), f(e.gancho.y), f(e.gancho.z)); cola.push(q); }
      }
      while (cola.length) manda({ t: 'm', e: 1, q: cola.splice(0, 8) }); await espera(250);
    }
    if (e.termino) manda({ t: 'ronda', mapa, datos: g.texto() }); manda({ t: 'm', e: 0, q: [] });
  };
}
setTimeout(() => process.exit(0), dura * 1000);
