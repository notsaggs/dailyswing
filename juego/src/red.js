// Conexión con la parte en línea. Si no hay servidor el juego sigue igual: reintenta y manda después lo que quedó pendiente.
import { cargar } from './aspecto.js';
import { limpiarNombre, nombreFeo, inventarNombre } from './nombre.js';

const leer = (k) => { try { return localStorage.getItem('colgado:' + k); } catch { return null; } };
const escribir = (k, v) => { try { if (v === null) localStorage.removeItem('colgado:' + k); else localStorage.setItem('colgado:' + k, v); } catch {} };

// La identidad es una clave al azar que solo conocen este navegador y el servidor
let id = leer('id'); if (!/^[0-9a-f]{32}$/.test(id || '')) { id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''); escribir('id', id); }
let nombre = limpiarNombre(leer('nombre')); if (!nombre) { nombre = inventarNombre(); escribir('nombre', nombre); }

export function crearRed(mapa, recibir) {
  let ws, lista = false, espera = 2000, otros = 0, cola = [], tCola = 0, tics = 0, salio = false;
  let sala = new URLSearchParams(location.search).get('sala') || ''; if (!/^[a-z0-9]{1,8}$/.test(sala)) sala = ''; if (new URLSearchParams(location.search).has('online')) sala = 'online'; // la partida pública
  const mandar = (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
  const saludar = () => mandar({ t: 'hola', id, nombre, aspecto: cargar(), mapa, sala });
  // Lo que falta enviar: la mejor carrera de cada mapa. Se manda de a una para no pasar el límite de mensajes
  const pendientes = () => { let p; try { p = JSON.parse(leer('pendiente')); } catch {} return !p || typeof p !== 'object' ? {} : typeof p.mapa === 'string' ? { [p.mapa]: p } : p; };
  const guardarPendientes = (p) => escribir('pendiente', Object.keys(p).length ? JSON.stringify(p) : null);
  const enviarPendiente = () => { if (lista) Object.entries(pendientes()).forEach(([k, p], i) => setTimeout(() => mandar({ t: 'carrera', mapa: k, datos: p.datos }), i * 1500)); };
  function abrir() {
    try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/vivo`); } catch { return; }
    ws.onopen = () => saludar();
    ws.onmessage = (m) => {
      if (m.data === 'pong') return; let o; try { o = JSON.parse(m.data); } catch { return; }
      if (o.t === 'sala') { if (o.nombre !== nombre) { nombre = o.nombre; escribir('nombre', nombre); } const nueva = !lista; lista = true; espera = 2000; otros = o.gente.length; if (nueva) enviarPendiente(); }
      else if (o.t === 'entra') otros++; else if (o.t === 'sale') otros--;
      else if (o.t === 'puesto' || o.t === 'rechazo') { const p = pendientes(); delete p[o.mapa]; guardarPendientes(p); }
      recibir(o);
    };
    ws.onclose = () => { lista = false; otros = 0; recibir({ t: 'corte' }); setTimeout(abrir, espera * (0.7 + Math.random() * 0.6)); espera = Math.min(60e3, espera * 2); };
  }
  abrir(); setInterval(() => { if (ws?.readyState === 1) ws.send('ping'); }, 30e3);
  return {
    lista: () => lista, sala: () => sala, nombre: () => nombre, saludar, pedir: (t, mas) => { if (lista) mandar({ t, mapa, ...mas }); },
    // Devuelve false si el nombre no sirve
    llamarse(n) { n = limpiarNombre(n); if (!n || nombreFeo(n)) return false; if (n !== nombre) { nombre = n; escribir('nombre', n); saludar(); } return true; },
    publica: () => sala === 'online', entrarPublica() { sala = 'online'; lista = false; saludar(); },
    abrirSala() { sala = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''); lista = false; saludar(); return sala; },
    // Si había una carrera mejor esperando, se queda esa
    carrera(tics, datos) { const p = pendientes(); if (!(p[mapa]?.tics <= tics)) { p[mapa] = { tics, datos }; guardarPendientes(p); } enviarPendiente(); },
    // Junta varias posiciones por mensaje, y no manda nada si no hay nadie mirando
    posicion(ms, e, gesto) {
      if (!lista || !otros) { cola = []; salio = false; return; }
      const u = cola.at(-1); if (!u || ms - u[0] >= 80) { const f = (v) => Math.round(v * 100) / 100, q = [Math.round(ms), f(e.x), f(e.y), f(e.z)]; if (e.gancho) q.push(f(e.gancho.x), f(e.gancho.y), f(e.gancho.z)); cola.push(q); tics = e.tick; }
      if (ms - tCola > 250 && cola.length) { tCola = ms; mandar({ t: 'm', e: 1, q: cola, k: tics, ...(gesto ? { a: gesto } : {}) }); cola = []; salio = true; }
    },
    estoy(c) { if (lista) mandar({ t: 'estoy', c }); },
    // En pausa los demás te siguen viendo donde quedaste
    pausa(e) { if (!lista) return; const f = (v) => Math.round(v * 100) / 100; cola = []; salio = true; mandar({ t: 'm', e: 2, q: [[0, f(e.x), f(e.y), f(e.z), ...(e.gancho ? [f(e.gancho.x), f(e.gancho.y), f(e.gancho.z)] : [])]] }); },
    cambiarMapa(m) { mapa = m; cola = []; salio = false; saludar(); },
    quieto() { if (salio && lista) { salio = false; cola = []; mandar({ t: 'm', e: 0, q: [] }); } },
  };
}
