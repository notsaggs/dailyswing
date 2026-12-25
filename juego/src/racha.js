// La racha: cuántos días seguidos terminó al menos un mapa del día. Se guarda en el navegador.
import { fechaDe, DIA } from './mapa.js';

const ayer = (dia) => fechaDe(Date.parse(dia) - DIA);
// r: { dia: el último que contó, n: días seguidos hasta ese, mejor }
export const sumar = (r, dia) => { if (r && r.dia >= dia) return r; const n = r?.dia === ayer(dia) ? r.n + 1 : 1; return { dia, n, mejor: Math.max(n, r?.mejor ?? 0) }; };
// Sigue en pie si el último fue hoy o ayer
export const vigente = (r, hoy) => (r && r.dia >= ayer(hoy) ? r.n : 0);
// Para quien ya venía jugando: la arma con los días en que tiene marcas
export const deDias = (dias) => [...new Set(dias)].sort().reduce(sumar, null);
export const leer = (o) => (typeof o?.dia === 'string' && Number.isInteger(o.n) && o.n > 0 ? { dia: o.dia, n: o.n, mejor: Math.max(o.n, Number(o.mejor) || 0) } : null);
