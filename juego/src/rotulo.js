// El nombre de un jugador con su estilo: letra, color, borde y animación. Se usa sobre los personajes, en las tablas y en el chat.
import { LETRAS, TINTAS, BORDES, ANIMACIONES } from './aspecto.js';

export const ARCOIRIS = ANIMACIONES.length - 1;
// Separar letras rompe las escrituras que se unen (árabe, hindi): esas se animan enteras
const SUELTA = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N} ._-]+$/u;

// e: [letra, color, borde, animación], o nada si es el de siempre. mover: con animación, o quieto
export function ponerNombre(el, texto, e, mover = false) {
  if (!e) { el.textContent = texto; return; }
  const [letra, color, borde, anima] = e, n = document.createElement('bdi'); n.className = `nom l${letra in LETRAS ? letra : 0}`; if (mover && anima) n.classList.add('a' + anima);
  n.style.setProperty('--nc', TINTAS[color] ?? TINTAS[0]); n.style.setProperty('--nb', BORDES[borde] ?? BORDES[0]); if (color === 0) n.style.setProperty('--nd', TINTAS[1]); // el brillo del blanco es amarillo
  if (anima === ARCOIRIS || mover && anima) {
    n.setAttribute('role', 'img'); n.setAttribute('aria-label', texto);
    (SUELTA.test(texto) ? [...texto] : [texto]).forEach((c, i) => { const l = document.createElement('em'); l.textContent = c; l.style.setProperty('--i', i); if (anima === ARCOIRIS) l.style.color = TINTAS[1 + i % (TINTAS.length - 1)]; n.append(l); });
  } else n.textContent = texto;
  el.replaceChildren(n);
}
