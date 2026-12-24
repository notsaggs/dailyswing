// Chat con dos canales: el del mapa (o la sala) y el global, con todos los conectados. Se ve y se escribe en uno a la vez.
// El servidor limpia y reenvía; no se guarda nada.
import { T } from './idioma.js';
import { ponerNombre } from './rotulo.js';

const MAX = 6, DURA = 9000; // líneas a la vista, y cuánto se ven durante la carrera
export function crearChat(raiz, { enviar, solo, enCarrera, enSala }) {
  const lineas = raiz.querySelector('#lineas'), caja = raiz.querySelector('#escribir'), boton = raiz.querySelector('#ir-chat'), pista = raiz.querySelector('#chat-pista');
  const callados = new Set(); const canales = [[], []], nuevos = [0, 0], botones = [raiz.querySelector('#canal-mapa'), raiz.querySelector('#canal-global')]; let abierto = false, activo = true, canal = 0, estaba = enSala();
  try { if (!enSala()) canal = localStorage.getItem('colgado:canal') === 'global' ? 1 : 0; } catch {} // en una sala se empieza siempre por la sala
  try { activo = localStorage.getItem('colgado:chat') !== 'no'; } catch {}
  raiz.hidden = !activo;
  const nombres = () => [enSala() ? T('Room|Sala') : T('Map|Mapa'), 'Global'];
  function pintar() {
    if (enSala() !== estaba) { estaba = !estaba; if (estaba) canal = nuevos[0] = 0; }
    lineas.replaceChildren(...canales[canal]); pista.hidden = !canales[canal].some((x) => x.n); caja.placeholder = canal ? T('Message everyone|Mensaje para todos') : enSala() ? T('Message your room|Mensaje para la sala') : T('Message this map|Mensaje para este mapa');
    botones.forEach((b, i) => { b.textContent = nombres()[i] + (nuevos[i] ? ` (${nuevos[i]})` : ''); b.setAttribute('aria-pressed', i === canal); });
  }
  function elegir(c) { canal = c; nuevos[c] = 0; if (!enSala()) try { localStorage.setItem('colgado:canal', c ? 'global' : 'mapa'); } catch {} pintar(); }

  function agregar(n, nombre, texto, c = canal, estilo) {
    const p = document.createElement('p'); p.n = n;
    if (nombre) {
      const b = document.createElement(n ? 'button' : 'b'); ponerNombre(b, nombre, estilo); p.append(b, ' ');
      if (n) { b.setAttribute('aria-label', `${T('Mute|Silenciar a')} ${nombre}`); b.onclick = () => callar(n, nombre); }
    }
    p.append(texto); canales[c].push(p); while (canales[c].length > MAX) canales[c].shift(); if (c !== canal) nuevos[c] = Math.min(99, nuevos[c] + 1);
    setTimeout(() => p.classList.add('vieja'), DURA); pintar(); return p;
  }
  function callar(n, nombre) {
    callados.add(n); canales.forEach((l, i) => { canales[i] = l.filter((p) => p.n !== n); });
    const p = agregar(0, '', `${T('You muted|Silenciaste a')} ${nombre}. `), b = document.createElement('button'); b.textContent = T('Undo|Deshacer'); b.onclick = () => { callados.delete(n); canales.forEach((l, i) => { canales[i] = l.filter((x) => x !== p); }); pintar(); }; p.append(b);
  }
  const cerrar = () => { if (!abierto) return; abierto = false; raiz.classList.remove('escribiendo'); caja.hidden = true; boton.hidden = false; };
  function abrir() { if (!activo) return; abierto = true; raiz.classList.add('escribiendo'); caja.hidden = false; boton.hidden = true; caja.focus(); }
  function mandar() {
    const x = caja.value.trim(); caja.value = '';
    if (x) { if (!enviar(x, canal)) agregar(0, '', T('Offline: the message was not sent|Sin conexión: el mensaje no se envió')); else if (!canal && solo()) agregar(0, '', enSala() ? T('Nobody else is in the room right now|Ahora no hay nadie más en la sala') : T('Nobody else is on this map right now. Try Global|Ahora no hay nadie más en este mapa. Prueba en Global')); }
    if (!x || enCarrera()) cerrar();
  }
  // Lo que se escribe no llega a los controles del juego
  caja.onkeydown = (ev) => { ev.stopPropagation(); if (ev.isComposing) return; if (ev.key === 'Enter') mandar(); else if (ev.key === 'Escape') cerrar(); else if (ev.key === 'Tab') { ev.preventDefault(); elegir(1 - canal); } };
  botones.forEach((b, i) => { b.onpointerdown = (ev) => ev.preventDefault(); b.onclick = () => elegir(i); }); pintar(); // sin perder lo que se estaba escribiendo
  caja.onkeyup = (ev) => ev.stopPropagation(); caja.onblur = cerrar; boton.onclick = abrir;
  return {
    abrir, cerrar, abierto: () => abierto, activo: () => activo,
    activar(s) { activo = s; raiz.hidden = !s; if (!s) cerrar(); try { localStorage.setItem('colgado:chat', s ? 'si' : 'no'); } catch {} },
    llego(o) { if (activo && !callados.has(o.n)) agregar(o.yo ? 0 : o.n, o.nombre, o.x, o.c ? 1 : 0, o.e); }, pintar,
    freno() { agregar(0, '', T('Too fast: wait a moment|Muy rápido: espera un momento')); },
  };
}
