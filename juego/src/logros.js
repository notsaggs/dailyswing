// Logros: se guardan en el navegador. Algunos dan una prenda, que hasta entonces está cerrada en el vestuario.
import { T } from './idioma.js';
import { PARTES, PREMIOS } from './aspecto.js';
import { NOMBRES } from './temas.js';

// hasta: los que se van juntando. secreto: no dice qué es hasta conseguirlo
const LOGROS = {
  llegada: { nombre: 'First landing|Primer aterrizaje', que: 'Finish your first race|Terminar tu primera carrera' },
  limpio: { nombre: 'Clean run|Carrera limpia', que: 'Finish a race with no fails|Terminar una carrera sin fallos' },
  bot: { nombre: 'Faster than the bot|Más rápido que el bot', que: 'Beat the bot on any map|Ganarle al bot en cualquier mapa' },
  cuatro: { nombre: 'Full day|Día completo', que: 'Finish the four maps of a day|Terminar los cuatro mapas de un día', hasta: 4 },
  racha3: { nombre: 'Three in a row|Tres seguidos', que: 'Finish a daily map 3 days in a row|Terminar un mapa del día 3 días seguidos', hasta: 3 },
  racha7: { nombre: 'Full week|Semana completa', que: 'Finish a daily map 7 days in a row|Terminar un mapa del día 7 días seguidos', hasta: 7 },
  racha30: { nombre: 'Full month|Mes completo', que: 'Finish a daily map 30 days in a row|Terminar un mapa del día 30 días seguidos', hasta: 30 },
  temas: { nombre: 'World tour|Vuelta al mundo', que: 'Finish a map of every theme|Terminar un mapa de cada temática', hasta: NOMBRES.length },
  ganador: { nombre: 'Match winner|Partida ganada', que: 'Win a match against someone|Ganarle una partida a alguien' },
  podio: { nombre: 'Top three|Entre los tres primeros', que: 'Reach the top 3 of a daily map with 5 players or more|Quedar entre los 3 primeros de un mapa del día con 5 jugadores o más' },
  justos: { nombre: 'Perfect timing|En el momento justo', que: 'Get 5 Perfects in a row|Hacer 5 «¡Justo!» seguidos' },
  caidas: { nombre: 'Gravity wins|Gana la gravedad', que: 'Fall 10 times|Caerte 10 veces', hasta: 10 },
  fr: { nombre: 'are u fr?', que: 'Secret emote unlocked|Animación secreta desbloqueada', secreto: true },
};
export const premio = (id) => PREMIOS[id] && PARTES[PREMIOS[id][0]][PREMIOS[id][1]];
const leer = (k, si) => { try { return JSON.parse(localStorage.getItem('colgado:' + k)) ?? si; } catch { return si; } };
const escribir = (k, v) => { try { localStorage.setItem('colgado:' + k, JSON.stringify(v)); } catch {} };

export function crearLogros(el, sonar, alGanar = () => {}) {
  let tengo = leer('logros', []); if (!Array.isArray(tengo)) tengo = [];
  let van = leer('avances', {}); if (!van || typeof van !== 'object') van = {}; van.caidas ??= Number(leer('caidas', 0)) || 0;
  const cola = []; let mostrando = false;
  function mostrar() {
    if (cola.length && document.body.dataset.estado === 'video') { mostrando = true; return void setTimeout(mostrar, 1000); } // espera a que termine de ver el video
    const id = cola.shift(); mostrando = !!id; if (!id) return; const l = LOGROS[id], p = premio(id), [b, que, da] = el.querySelectorAll('b, span');
    b.textContent = T(l.nombre); que.textContent = T(l.que); da.textContent = p ? `${T('New in your locker|Nuevo en el vestuario')}: ${T(p)}` : ''; el.hidden = false; sonar();
    setTimeout(() => { el.hidden = true; setTimeout(mostrar, 300); }, cola.length ? 2800 : 4500);
  }
  const tiene = (id) => tengo.includes(id);
  const dar = (id) => { if (tiene(id)) return; tengo.push(id); escribir('logros', tengo); alGanar(id); cola.push(id); if (!mostrando) mostrar(); };
  // Cuánto lleva de uno que se junta. Queda lo más alto que alcanzó
  const llevar = (id, n) => { if (n > (van[id] ?? 0)) { van[id] = n; escribir('avances', van); } if (n >= LOGROS[id].hasta) dar(id); };
  const uno = (id) => { const l = LOGROS[id], hecho = tiene(id), tapado = l.secreto && !hecho; return { id, hecho, nombre: tapado ? T('Secret|Secreto') : T(l.nombre), que: tapado ? T('Something you can wear unlocks it|Se consigue con algo que te pones') : T(l.que), hasta: l.hasta, va: hecho ? l.hasta : Math.min(l.hasta, van[id] ?? 0) }; };
  return {
    dar, tiene, uno, llevar, caida: () => llevar('caidas', van.caidas + 1), cuantos: () => Object.keys(LOGROS).filter(tiene).length, total: Object.keys(LOGROS).length,
    lista: () => Object.keys(LOGROS).map(uno),
  };
}
export const avance = (l) => (l.hasta ? T(`${l.va} of ${l.hasta}|${l.va} de ${l.hasta}`) : '');

// La lista de logros. ropa: foto(lienzo, id) dibuja al personaje con el premio, puesto(id) y ponerse(id)
export function crearPanel(raiz, logros, ropa) {
  const lista = raiz.querySelector('ol'), nodo = (tipo, clase, texto = '') => { const x = document.createElement(tipo); x.className = clase; x.textContent = texto; return x; };
  function pintar() {
    const fotos = [], alto = lista.scrollTop;
    lista.replaceChildren(...logros.lista().map((l) => {
      const li = nodo('li', l.hecho ? 'hecho' : ''), d = nodo('div', ''), da = premio(l.id), va = avance(l); let foto = nodo('i', 'medalla');
      if (da) { foto = nodo('span', l.hecho ? 'foto' : 'foto cerrado'); const c = document.createElement('canvas'); c.width = c.height = 112; foto.append(c); fotos.push([c, l.id]); }
      d.append(nodo('b', '', l.nombre), nodo('span', '', l.que)); if (da) d.append(nodo('span', 'da', `${T('Reward|Premio')}: ${T(da)}`)); li.append(foto, d);
      if (l.hecho && da) { const b = nodo('button', 'chico', ropa.puesto(l.id) ? T('Take off|Sacar') : T('Wear|Usar')); b.setAttribute('aria-label', `${b.textContent}: ${T(da)}`); b.onclick = () => { ropa.ponerse(l.id); pintar(); lista.children[logros.lista().findIndex((x) => x.id === l.id)].querySelector('button').focus({ preventScroll: true }); }; li.append(b); } else li.append(nodo('strong', '', l.hecho ? '' : va));
      if (!l.hecho && l.hasta) { const p = nodo('em', ''); p.style.setProperty('--va', l.va / l.hasta); d.append(p); } return li;
    }));
    lista.scrollTop = alto; const una = () => { const f = fotos.shift(); if (!f || !f[0].isConnected) return; ropa.foto(...f); requestAnimationFrame(una); }; una(); // de a una por cuadro
  }
  return { pintar };
}
