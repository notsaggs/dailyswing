// Inglés por defecto; español si se elige en el menú. En el código, cada texto va como 'English|Español'.
// En index.html el texto está en inglés y la traducción en data-es (o data-es-label para lectores de pantalla).
let guardado; try { guardado = localStorage.getItem('colgado:idioma'); } catch {}
export const idioma = guardado === 'es' ? 'es' : 'en';
export const T = (t) => { const [en, es] = t.split('|'); return idioma === 'es' && es ? es : en; };
export const segundos = (t) => (idioma === 'es' ? t.toFixed(2).replace('.', ',') : t.toFixed(2));
export function traducirPagina() {
  document.documentElement.lang = idioma; if (idioma !== 'es') return;
  for (const x of document.querySelectorAll('[data-es]')) x.textContent = x.dataset.es;
  for (const x of document.querySelectorAll('[data-es-label]')) x.setAttribute('aria-label', x.dataset.esLabel);
}
export function cambiarIdioma() { try { localStorage.setItem('colgado:idioma', idioma === 'es' ? 'en' : 'es'); } catch {} location.reload(); }
