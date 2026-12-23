// Nombre de jugador: lo limpian igual el navegador y el servidor
export const LARGO_NOMBRE = 14;
const FEAS = ['puta', 'puto', 'mierda', 'verga', 'concha', 'pija', 'culiad', 'maric', 'negrodemier', 'nazi', 'hitler', 'fuck', 'nigg', 'fagg', 'cunt', 'bitch', 'rape', 'violador', 'pedofil', 'porn'];
const BICHOS = ['Sparrow', 'Monkey', 'Gecko', 'Cricket', 'Octopus', 'Kitten', 'Toucan', 'Fox', 'Owl', 'Panda', 'Frog', 'Koala'];
export function limpiarNombre(t) {
  const n = String(t ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();
  return [...n].slice(0, LARGO_NOMBRE).join('').trim();
}
export function nombreFeo(n) {
  const s = n.normalize('NFD').toLowerCase().replace(/[013457]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[c]).replace(/[^a-z]/g, '');
  return FEAS.some((f) => s.includes(f));
}
export const inventarNombre = () => `${BICHOS[Math.floor(Math.random() * BICHOS.length)]} ${Math.floor(Math.random() * 900) + 100}`;
