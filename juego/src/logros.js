// Logros: se guardan en el navegador y cada uno se muestra una sola vez.
import { T } from './idioma.js';

const LOGROS = {
  fr: ['are u fr?', 'Secret emote unlocked|Desbloqueaste una animación secreta'],
  llegada: ['First landing|Primer aterrizaje', 'Finish your first race|Terminaste tu primera carrera'],
  caidas: ['Gravity wins|Gana la gravedad', 'Fall 10 times|Te caíste 10 veces'],
};
const leer = (k, si) => { try { return JSON.parse(localStorage.getItem('colgado:' + k)) ?? si; } catch { return si; } };
const escribir = (k, v) => { try { localStorage.setItem('colgado:' + k, JSON.stringify(v)); } catch {} };

export function crearLogros(el, sonar) {
  let tengo = leer('logros', []); if (!Array.isArray(tengo)) tengo = [];
  const cola = []; let mostrando = false;
  function mostrar() {
    const id = cola.shift(); mostrando = !!id; if (!id) return;
    el.querySelector('b').textContent = T(LOGROS[id][0]); el.querySelector('span').textContent = T(LOGROS[id][1]); el.hidden = false; sonar();
    setTimeout(() => { el.hidden = true; setTimeout(mostrar, 300); }, 4500);
  }
  const dar = (id) => { if (tengo.includes(id)) return; tengo.push(id); escribir('logros', tengo); cola.push(id); if (!mostrando) mostrar(); };
  return { dar, caida() { const n = (Number(leer('caidas', 0)) || 0) + 1; escribir('caidas', n); if (n >= 10) dar('caidas'); } };
}
