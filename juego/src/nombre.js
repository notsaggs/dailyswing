// Nombre de jugador: lo limpian igual el navegador y el servidor
export const LARGO_NOMBRE = 14;
const FEAS = ['puta', 'puto', 'mierda', 'verga', 'concha', 'pija', 'culiad', 'maric', 'negrodemier', 'nazi', 'hitler', 'fuck', 'nigg', 'fagg', 'cunt', 'bitch', 'rape', 'violador', 'pedofil', 'porn'];
// Letras de otros alfabetos que se ven igual que las nuestras
const GEMELAS = new Map([...'аaаaвbсcԁdеeһhнhіiӏiјjкkмmоoрpԛqѕsтtуyүyԝwхxαaβbεeηhιiκkμmνnοoρpτtυyχxζzıiɩiɑaɡgօoոnսuհhցgԍgɢg'.matchAll(/(.)(.)/gu)].map((x) => [x[1], x[2]]));
const OTROS = /[\p{sc=Cyrl}\p{sc=Grek}\p{sc=Armn}\p{sc=Copt}\p{sc=Cher}\p{sc=Lisu}]/gu;
// Dos nombres son el mismo si solo cambian mayúsculas, acentos, espacios o letras que se confunden
export const claveNombre = (n) => n.normalize('NFKD').toLowerCase().replace(/\p{L}/gu, (c) => GEMELAS.get(c) ?? c).replace(/[^\p{L}\p{N}]/gu, '').replace(/[1l|]/g, 'i').replace(/0/g, 'o') || n;
const PROPIOS = ['Bot', 'Dailyswing', 'Admin', 'Moderator'].map((n) => claveNombre(n));
const BICHOS = ['Sparrow', 'Monkey', 'Gecko', 'Cricket', 'Octopus', 'Kitten', 'Toucan', 'Fox', 'Owl', 'Panda', 'Frog', 'Koala'];
export function limpiarNombre(t) {
  // Sin letras invisibles ni adornos que parecen parte de otra; y con letras latinas las de alfabetos parecidos pasan a la nuestra, porque mezcladas sirven para copiar nombres
  let n = String(t ?? '').slice(0, 200).normalize('NFC').replace(/[^\p{L}\p{N} ._-]|[\u02b0-\u02ff\u115f\u1160\u3164\uffa0\ua717-\ua721\ua788-\ua78c]/gu, '');
  if (/\p{sc=Latn}/u.test(n)) n = n.replace(OTROS, (c) => { const m = c.toLowerCase(), g = GEMELAS.get(m) ?? ''; return c === m ? g : g.toUpperCase(); }); n = n.replace(/\s+/g, ' ').trim();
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
