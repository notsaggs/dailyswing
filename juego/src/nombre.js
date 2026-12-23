// Nombre de jugador: lo limpian igual el navegador y el servidor
export const LARGO_NOMBRE = 14;
const FEAS = ['puta', 'puto', 'mierda', 'verga', 'concha', 'pija', 'culiad', 'maric', 'negrodemier', 'nazi', 'hitler', 'fuck', 'nigg', 'fagg', 'cunt', 'bitch', 'rape', 'violador', 'pedofil', 'porn'];
// Dos nombres son el mismo si solo cambian mayúsculas, acentos, espacios o letras que se confunden
export const claveNombre = (n) => n.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/[1l|]/g, 'i').replace(/0/g, 'o') || n;
const PROPIOS = ['Bot', 'Dailyswing', 'Admin', 'Moderator'].map((n) => claveNombre(n));
const BICHOS = ['Sparrow', 'Monkey', 'Gecko', 'Cricket', 'Octopus', 'Kitten', 'Toucan', 'Fox', 'Owl', 'Panda', 'Frog', 'Koala'];
export function limpiarNombre(t) {
  const n = String(t ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();
  return [...n].slice(0, LARGO_NOMBRE).join('').trim();
}
export function nombreFeo(n) {
  const s = n.normalize('NFD').toLowerCase().replace(/[013457]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[c]).replace(/[^a-z]/g, '');
  return FEAS.some((f) => s.includes(f)) || PROPIOS.includes(claveNombre(n));
}
// Mensajes del chat: sin caracteres invisibles ni enlaces, y con los insultos tapados palabra por palabra
export const LARGO_MENSAJE = 90;
const TAPAR = /^(?:puta|puto|mierda|verga|concha|pija|culiad|marica|maricon|nazi|bitch|porn|violador|rapist)|^rape[ds]?$|fuck|nigg|fagg|cunt|hitler|pedofil/;
const ENLACE = /(?:https?:\/\/|www\.)\S*|[\w-]+\.(?:com|net|org|gg|io|xyz|link|ru|ly|site|click)(?![\p{L}\p{N}])\S*/giu;
export function limpiarMensaje(t) {
  const m = String(t ?? '').slice(0, 1000).normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/\p{C}/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(ENLACE, '***');
  const s = m.replace(/[\p{L}\p{N}]+/gu, (p) => (TAPAR.test(p.normalize('NFD').toLowerCase().replace(/[013457]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[c]).replace(/[^a-z]/g, '')) ? '***' : p));
  return [...s.replace(/\s+/g, ' ').trim()].slice(0, LARGO_MENSAJE).join('').trim();
}
export const inventarNombre = () => `${BICHOS[Math.floor(Math.random() * BICHOS.length)]} ${Math.floor(Math.random() * 900) + 100}`;
