// Barreras de láser: van entre aro y aro, y al tocarlas explotas y vuelves al último aro.
// Se mueven con el reloj de la carrera, así que en cada intento hacen exactamente lo mismo.
import { sin, cos, hypot } from './mate.js';

export const RADIO = 0.85, PAUSA = 0.75; // a qué distancia del rayo explotas, y segundos hasta volver
const TAU = 6.283185307179586, ALTO = 19, JUNTOS = 2.5; // separación entre rayos: por el medio no se pasa
const fila = (a, b) => Array.from({ length: Math.floor((b - a) / JUNTOS) + 1 }, (_, i) => a + i * JUNTOS), PISO = fila(-14, -6.5), TECHO = fila(6.5, 14), // los quietos dejan libre el camino al aro
   MEDIO = fila(-15, 15);

// Cada tipo dice dónde están sus rayos en el instante t: [x0, y0, x1, y1, fuerza], en el plano de la barrera y con el
// centro en el recorrido. Con fuerza 1 quema; con menos, solo avisa que está por encenderse.
const TIPOS = {
  piso: (l) => PISO.map((y) => [-l.izq, y, l.der, y, 1]), // se pasa por arriba
  techo: (l) => TECHO.map((y) => [-l.izq, y, l.der, y, 1]), // se pasa por abajo
  ventana: (l) => { // tres postes de cada lado y un hueco para apuntar
    const s = [];
    for (const d of [0, 1, 2]) for (const x of [l.hueco - 7 - d * JUNTOS, l.hueco + 7 + d * JUNTOS]) if (x > -l.izq && x < l.der) s.push([x, -12, x, 12, 1]);
    return s;
  },
  barrido: (l, t) => { const y = sin((t / l.dura + l.fase) * TAU) * 13 - 2; return [-1.6, 1.6].map((d) => [-l.izq, y + d, l.der, y + d, 1]); }, // sube y baja
  vaiven: (l, t) => { const x = sin((t / l.dura + l.fase) * TAU) * (Math.min(l.izq, l.der) - 3); return [-1.6, 1.6].map((d) => [x + d, -ALTO, x + d, ALTO, 1]); }, // va de lado a lado
  aspa: (l, t) => { // gira como una hélice
    const a = (t / l.dura + l.fase) * TAU * l.sentido, r = Math.min(l.izq, l.der, 15);
    return [0, 1].map((k) => { const c = cos(a + k * TAU / 4) * r, s = sin(a + k * TAU / 4) * r; return [-c, -s, c, s, 1]; });
  },
  alterna: (l, t) => { // se enciende una mitad y después la otra
    const k = (t / l.dura + l.fase) % 1, izq = k < 0.5, falta = (0.5 - (k % 0.5)) * l.dura, s = [];
    for (const y of MEDIO) { s.push(izq ? [-l.izq, y, -0.5, y, 1] : [0.5, y, l.der, y, 1]); if (falta < 0.45) s.push(izq ? [0.5, y, l.der, y, 0.3] : [-l.izq, y, -0.5, y, 0.3]); }
    return s;
  },
};
export const rayosDe = (l, t) => TIPOS[l.tipo](l, t);

// pts: los puntos del recorrido; los impares quedan a mitad de camino entre dos aros
// ancho: cuánto lugar hay desde el punto hacia una dirección, hasta la primera pared
// todos: una barrera antes de cada aro desde el segundo; si no, dos o tres repartidas
export function ponerLaseres(pts, r, todos, ancho) {
  const mezclar = (l) => { const s = [...l]; for (let j = s.length - 1; j > 0; j--) { const h = Math.floor(r() * (j + 1)); [s[j], s[h]] = [s[h], s[j]]; } return s; };
  const quietos = ['ventana', 'piso', 'techo'], vivos = ['aspa', 'barrido', 'vaiven', 'alterna'], q = mezclar(quietos);
  // Empieza uno quieto, para entender de qué se trata; el resto casi todos se mueven
  const orden = [q[0], ...mezclar(vivos), q[1], ...mezclar(vivos)], l = [];
  for (let i = 3, n = 0; i < pts.length; i += 2, n++) {
    const p = pts[i], yaw = p.rumbo + (pts[i + 1]?.giro ?? 0) / 2, c = cos(yaw), s = sin(yaw);
    l.push({
      x: p.x, y: p.y, z: p.z, yaw, tipo: orden[n % orden.length], fase: r(), sentido: r() < 0.5 ? -1 : 1, hueco: (r() - 0.5) * 9, dura: 2.6 + r() * 0.9,
      izq: Math.max(12, Math.min(19, ancho(p, -c, s))), der: Math.max(12, Math.min(19, ancho(p, c, -s))),
    });
  }
  if (todos) return l;
  const cuantas = r() < 0.5 ? 2 : 3, quedan = [];
  for (const i of mezclar(l.map((_, i) => i))) if (quedan.length < cuantas && quedan.every((j) => Math.abs(i - j) > 1)) quedan.push(i);
  return quedan.sort((a, b) => a - b).map((i) => l[i]);
}

// ¿El jugador está tocando un rayo encendido?
export function quema(laseres, x, y, z, t, radio = RADIO) {
  for (const l of laseres) {
    const dx = x - l.x, dz = z - l.z; if (dx * dx + dz * dz > 600) continue; // más lejos que los 22 m de abajo: no hace falta girar nada
    const c = cos(l.yaw), s = sin(l.yaw), n = dx * s + dz * c;
    if (n > radio || n < -radio) continue;
    const u = dx * c - dz * s, v = y - l.y;
    if (Math.abs(u) > 22 || Math.abs(v) > 22) continue;
    for (const [x0, y0, x1, y1, f] of rayosDe(l, t)) {
      if (f < 1) continue;
      const ex = x1 - x0, ey = y1 - y0, k = Math.max(0, Math.min(1, ((u - x0) * ex + (v - y0) * ey) / (ex * ex + ey * ey || 1)));
      if (hypot(u - x0 - ex * k, v - y0 - ey * k, n) < radio) return true;
    }
  }
  return false;
}
