// Chat con quienes están en el mismo mapa o sala. El servidor limpia y reenvía; no se guarda nada.
import { T } from './idioma.js';

const MAX = 6, DURA = 9000; // líneas a la vista, y cuánto se ven durante la carrera
export function crearChat(raiz, { enviar, solo, enCarrera }) {
  const lineas = raiz.querySelector('#lineas'), caja = raiz.querySelector('#escribir'), boton = raiz.querySelector('#ir-chat'), pista = raiz.querySelector('#chat-pista');
  const callados = new Set(); let abierto = false, activo = true;
  try { activo = localStorage.getItem('colgado:chat') !== 'no'; } catch {}
  caja.placeholder = T('Message|Mensaje'); raiz.hidden = !activo;

  function agregar(n, nombre, texto) {
    const p = document.createElement('p'); p.n = n;
    if (nombre) {
      const b = document.createElement(n ? 'button' : 'b'); b.textContent = nombre; p.append(b, ' ');
      if (n) { b.setAttribute('aria-label', `${T('Mute|Silenciar a')} ${nombre}`); b.onclick = () => callar(n, nombre); }
    }
    p.append(texto); lineas.append(p); while (lineas.children.length > MAX) lineas.firstChild.remove();
    setTimeout(() => p.classList.add('vieja'), DURA); pista.hidden = ![...lineas.children].some((x) => x.n); return p;
  }
  function callar(n, nombre) {
    callados.add(n); for (const p of [...lineas.children]) if (p.n === n) p.remove();
    const p = agregar(0, '', `${T('You muted|Silenciaste a')} ${nombre}. `), b = document.createElement('button'); b.textContent = T('Undo|Deshacer'); b.onclick = () => { callados.delete(n); p.remove(); }; p.append(b);
  }
  const cerrar = () => { if (!abierto) return; abierto = false; raiz.classList.remove('escribiendo'); caja.hidden = true; boton.hidden = false; };
  function abrir() { if (!activo) return; abierto = true; raiz.classList.add('escribiendo'); caja.hidden = false; boton.hidden = true; caja.focus(); }
  function mandar() {
    const x = caja.value.trim(); caja.value = '';
    if (x) { if (!enviar(x)) agregar(0, '', T('Offline: the message was not sent|Sin conexión: el mensaje no se envió')); else if (solo()) agregar(0, '', T('Nobody else is on this map right now|Ahora no hay nadie más en este mapa')); }
    if (!x || enCarrera()) cerrar();
  }
  // Lo que se escribe no llega a los controles del juego
  caja.onkeydown = (ev) => { ev.stopPropagation(); if (ev.isComposing) return; if (ev.key === 'Enter') mandar(); else if (ev.key === 'Escape') cerrar(); };
  caja.onkeyup = (ev) => ev.stopPropagation(); caja.onblur = cerrar; boton.onclick = abrir;
  return {
    abrir, cerrar, abierto: () => abierto, activo: () => activo,
    activar(s) { activo = s; raiz.hidden = !s; if (!s) cerrar(); try { localStorage.setItem('colgado:chat', s ? 'si' : 'no'); } catch {} },
    llego(o) { if (activo && !callados.has(o.n)) agregar(o.yo ? 0 : o.n, o.nombre, o.x); },
    freno() { agregar(0, '', T('Too fast: wait a moment|Muy rápido: espera un momento')); },
  };
}
