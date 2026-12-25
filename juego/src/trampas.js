// Trampas y cosas que se mueven, cada mapa con las de su temática. Acá está solo lo que afecta a la carrera; cómo se ven está en mecanismos.js.
// Todo depende del reloj de la carrera, así que en cada intento hacen lo mismo y el servidor puede repetirlo.
import { sin, cos, hypot } from './mate.js';

const TAU = 6.283185307179586, PASO = 1 / 120, suave = (k) => k * k * (3 - 2 * k), acotar = (k) => Math.max(0, Math.min(1, k)), fraccion = (k) => k - Math.floor(k);

// Cuánto se abre la prensa: abierta casi todo el tiempo, avisa, se cierra de golpe y vuelve a abrirse despacio
export const ABRE = 9.5, MURO = [5.5, 13, 2.2]; // hasta dónde se abre cada lado, y medio tamaño de cada muro
export function abertura(l, t) {
  const k = fraccion(t / l.dura + l.fase);
  return ABRE * (k < 0.55 ? 1 : k < 0.63 ? 1 - suave((k - 0.55) / 0.08) : k < 0.74 ? 0 : k < 1 ? suave((k - 0.74) / 0.26) : 1);
}

// Cada trampa dice qué piezas tiene en el instante t, con el centro en el recorrido: x hacia la derecha, y hacia arriba, z hacia atrás.
//  bola: [x, y, z, x, y, z, radio], de una punta a la otra. caja: [x, y, z, medio ancho, medio alto, medio fondo]
// Todas entran en 22 m a la redonda y por encima de los -22: es el lugar que siempre queda libre entre los edificios
export const MAZAS = [[4.5, 27, 1], [-4.5, 19, -1]], VAIVEN = 0.52, CANONES = [-12, -6, 0, 6, 12], TIRO = 19, SUBE = 12.5; // z, largo y sentido de cada péndulo; altura de cada cañón
// Lo que cuelga de cada péndulo: medio ancho y radio
export const CABEZA = { disco: [1.6, 3.4], ancla: [2.6, 2.6], barco: [5, 2.9], demolicion: [0, 4.2], tronco: [6, 2.1], campana: [0.8, 3.7], chupetin: [1.2, 3.6] };
// Lo que gira: ángulo de cada brazo, de dónde a dónde va y qué tan grueso es. Las agujas del reloj van a distinta velocidad
export const BRAZOS = {
  agujas: (a) => [[a, -8, 17, 1.7], [a * 0.3 + 2, -6, 13, 1.9]],
  molino: (a) => [0, 1, 2, 3].map((i) => [a + i * TAU / 4, 3, 17, 1.4]),
  neon: (a) => [0, 1, 2].map((i) => [a + i * TAU / 3, 3, 17, 1.3]),
};
// La planta que muerde: vive en un costado, se echa para atrás con la boca abierta, se lanza hasta pasar la mitad de la calle, mastica y vuelve.
// Cada vez muerde a otra altura, y el aviso ya la muestra a esa altura. Mientras se lanza, si te agarra explotas; el resto del tiempo solo empuja
export const MORDIDA = { radio: 3.7, raiz: 19.5, abajo: -19 };
export function boca(l, t) { // [x, y, cuánto abre la boca, en qué parte de la vuelta va]
  const v = t / l.dura + l.fase, n = Math.floor(v), k = v - n, alto = 8.5 * sin(n * 2.4 + l.fase * 9), calma = -1 + 1.2 * sin(t * 1.7 + l.fase * 5); let x = 15, y = calma, a = 0.35;
  if (k >= 0.72) { const j = suave((k - 0.72) / 0.28); x = -6 + 21 * j; y = alto + (calma - alto) * j; a = 0.35 * j; }
  else if (k >= 0.6) { x = -6; y = alto; a = 0.22 * sin((k - 0.6) / 0.12 * TAU) ** 2; }
  else if (k >= 0.5) { const j = (k - 0.5) / 0.1; x = 17.5 - 23.5 * suave(j); y = alto; a = j < 0.65 ? 1 : (1 - j) / 0.35; }
  else if (k >= 0.3) { const j = suave((k - 0.3) / 0.2); x = 15 + 2.5 * j; y = calma + (alto - calma) * j; a = 0.35 + 0.65 * j; }
  return [x * l.sentido, y, a, k];
}
export const muerde = (k) => k >= 0.5 && k < 0.66;
// El tallo es una curva de la raíz a la nuca: sus cuatro puntos
export const tallo = (l, [x, y]) => { const s = l.sentido, d = x * s; return [[MORDIDA.raiz * s, MORDIDA.abajo], [21 * s, -5], [Math.min(d + 9, 20.5) * s, y + 2], [(d + 3.4) * s, y]]; };
export const PIEZAS = {
  martillo: (l, t) => MAZAS.map(([z, largo, m]) => { // dos que cuelgan de arriba y van de lado a lado, uno al revés que el otro
    const a = VAIVEN * m * sin((t / l.dura + l.fase) * TAU), s = sin(a), c = cos(a), x = s * largo, y = 25 - c * largo, [w, r] = CABEZA[l.piel];
    return [x - c * w, y - s * w, z, x + c * w, y + s * w, z, r];
  }),
  aspas: (l, t) => { // gira como un molino
    return [[0, 0, 0, 0, 0, 0, 2.3], ...BRAZOS[l.piel]((t / l.dura + l.fase) * TAU * l.sentido).map(([a, d, h, r]) => { const c = cos(a), s = sin(a); return [c * d, s * d, 0, c * h, s * h, 0, r]; })];
  },
  prensa: (l, t) => { const x = MURO[0] + abertura(l, t); return [[-x, 0, 0, ...MURO], [x, 0, 0, ...MURO]]; }, // dos paredes que se cierran
  bolas: (l, t) => CANONES.map((y, i) => { // cañones de los dos lados
    const k = fraccion(t / l.dura + l.fase + i * 0.37), x = (k * 2 - 1) * TIRO * (i % 2 ? -1 : 1); return [x, y + 5 * k * (1 - k) * 4 - 2, 0, x, y + 5 * k * (1 - k) * 4 - 2, 0, 2.2];
  }),
  rebote: (l, t) => l.puntos.map(([x, y, z, f]) => { const b = y + sin((t / 3 + f) * TAU) * 1.6; return [x, b, z, x, b, z, 2.9]; }), // te lanzan y devuelven el dash
  bloques: (l, t) => [-11.5, 0, 11.5].map((x, i) => [x, SUBE * sin((t / l.dura + l.fase + i / 3) * TAU), 0, 4.2, 3.2, 5]), // suben y bajan
  mordida: (l, t) => { const b = boca(l, t), [p, q, u, v] = tallo(l, b), mx = (p[0] + 3 * q[0] + 3 * u[0] + v[0]) / 8, my = (p[1] + 3 * q[1] + 3 * u[1] + v[1]) / 8; return [[b[0], b[1], 0, b[0], b[1], 0, MORDIDA.radio], [p[0], p[1], 0, mx, my, 0, 1.1], [mx, my, 0, v[0], v[1], 0, 0.9]]; },
  viento: () => [], turbo: () => [], corriente: () => [],
};
// Un golpe nunca conviene: por fuerte que venga la pieza, sales a lo sumo a esta velocidad (m/s). Las pelotas de rebote sí pueden dar un empujón
export const TRAS_GOLPE = { porrazo: 34, rebota: 58 };
const SOLIDOS = { prensa: 1, bloques: 1 }, PATADA = { martillo: 25, aspas: 17, bolas: 21, rebote: 26, mordida: 17 };
export const TIPOS = Object.keys(PIEZAS);

// El aire que sale de una chimenea: un chorro angosto a un costado de la calle, así que se puede esquivar. Sostiene más de lo que empuja
export const VIENTO = { radio: 4.6, lado: 9.5, abajo: -21, arriba: 7, fuerza: 40, tope: 13 };
export function soplo(mundo, e) { // cuánto empuja hacia arriba en ese lugar
  for (const l of mundo.trampas) if (l.tipo === 'viento') {
    const v = e.y - l.y; if (v < VIENTO.abajo || v > VIENTO.arriba) continue;
    const dx = e.x - l.x - VIENTO.lado * l.sentido * cos(l.yaw), dz = e.z - l.z + VIENTO.lado * l.sentido * sin(l.yaw); if (dx * dx + dz * dz > VIENTO.radio ** 2) continue;
    return (VIENTO.fuerza * (1 - (v - VIENTO.abajo) / (VIENTO.arriba - VIENTO.abajo)) + 8) * (mundo.gravedad ?? 26) / 26;
  }
  return 0;
}

// ---------- Impulsos ----------
// turbo: aros chicos fuera del camino fácil; cruzar uno te dispara. corriente: un túnel que te acelera mientras vas adentro
export const TURBO = { radio: 4.6, suma: 13, minimo: 46, tope: 64, dura: 1.3 }, CORRIENTE = { radio: 9, largo: 21, fuerza: 46, tope: 60, flota: 0.7 };
// Devuelve 'turbo' en el paso en que cruza uno. e.turbo: segundos en los que puede ir por encima de la velocidad máxima
export function impulsar(mundo, e, t) {
  let que = '';
  for (const l of mundo.trampas) {
    if (l.tipo !== 'turbo' && l.tipo !== 'corriente') continue;
    const dx = e.x - l.x, dz = e.z - l.z, y = e.y - l.y; if (dx * dx + dz * dz > 900 || Math.abs(y) > 30) continue;
    const c = cos(l.yaw), s = sin(l.yaw), x = dx * c - dz * s, z = dx * s + dz * c;
    if (l.tipo === 'corriente') {
      if (Math.abs(z) > CORRIENTE.largo || x * x + y * y > CORRIENTE.radio ** 2) continue;
      const v = hypot(e.vx, e.vy, e.vz), va = -(e.vx * s + e.vz * c); if (va < CORRIENTE.tope) { e.vx -= s * CORRIENTE.fuerza * PASO; e.vz -= c * CORRIENTE.fuerza * PASO; }
      e.vy += (mundo.gravedad ?? 26) * CORRIENTE.flota * PASO; e.turbo = Math.max(e.turbo ?? 0, 0.8); if (!e.corriente || t - e.corriente > 0.5) que = 'corriente'; e.corriente = t; if (v > CORRIENTE.tope) { e.vx *= CORRIENTE.tope / v; e.vy *= CORRIENTE.tope / v; e.vz *= CORRIENTE.tope / v; }
    } else if (!(e.turbo > TURBO.dura - 0.4)) for (const [px, py, pz] of l.puntos) {
      if (Math.abs(z - pz) > 0.8 || hypot(x - px, y - py) > TURBO.radio) continue;
      const v = hypot(e.vx, e.vy, e.vz) || 1, k = Math.min(TURBO.tope, Math.max(TURBO.minimo, v + TURBO.suma)) / v; e.vx *= k; e.vy *= k; e.vz *= k; e.turbo = TURBO.dura; e.dash = e.saltos = 1; que = 'turbo'; break;
    }
  }
  return que;
}

// ¿Hay alguna cerca? La más grande llega a 32 m; el resto es lo que uno puede correrse en un paso. Si no hay, el paso no las mira
export const aMano = (mundo, e) => { for (const l of mundo.trampas) { const dx = e.x - l.x, dz = e.z - l.z; if (dx * dx + dz * dz < 1600) return true; } return false; };
// Hasta dónde llega cada una a lo largo de la calle, desde su centro. Las que no están no chocan
const FONDO = { martillo: Math.max(...MAZAS.map(([z]) => Math.abs(z))) + Math.max(...Object.values(CABEZA).map(([, r]) => r)), aspas: 2.3, prensa: MURO[2], bolas: 2.2, rebote: 7 + 2.9, bloques: 5, mordida: MORDIDA.radio };

// Choca al jugador con las piezas. Devuelve '' si no tocó nada, o qué le pasó: 'porrazo', 'rebota', 'toca' o 'aplasta'
export function chocarTrampas(mundo, e, t, radio) {
  let que = '';
  for (const l of mundo.trampas) {
    const dx = e.x - l.x, dz = e.z - l.z; if (dx * dx + dz * dz > 1000 || Math.abs(e.y - l.y) > 34 || !FONDO[l.tipo]) continue;
    const c = cos(l.yaw), s = sin(l.yaw); let x = dx * c - dz * s, y = e.y - l.y, z = dx * s + dz * c, vx = e.vx * c - e.vz * s, vy = e.vy, vz = e.vx * s + e.vz * c, hubo = false;
    if (Math.abs(z) > FONDO[l.tipo] + radio + 0.01) continue;
    const solido = SOLIDOS[l.tipo], ahora = PIEZAS[l.tipo](l, t); let antes = null;
    for (let i = 0; i < ahora.length; i++) {
      const p = ahora[i]; let qx, qy, qz, k = 0, r = radio;
      if (solido) { qx = Math.max(p[0] - p[3], Math.min(x, p[0] + p[3])); qy = Math.max(p[1] - p[4], Math.min(y, p[1] + p[4])); qz = Math.max(p[2] - p[5], Math.min(z, p[2] + p[5])); }
      else { const ex = p[3] - p[0], ey = p[4] - p[1], ez = p[5] - p[2]; k = acotar(((x - p[0]) * ex + (y - p[1]) * ey + (z - p[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1)); qx = p[0] + ex * k; qy = p[1] + ey * k; qz = p[2] + ez * k; r += p[6]; }
      let nx = x - qx, ny = y - qy, nz = z - qz, m = hypot(nx, ny, nz), sale = r - m; if (sale <= 0) continue; if (i === 0 && l.tipo === 'mordida' && muerde(boca(l, t)[3])) return 'aplasta';
      if (m < 1e-6) { // quedó adentro: sale por la cara más cercana
        if (solido) { const fx = p[3] - Math.abs(x - p[0]), fy = p[4] - Math.abs(y - p[1]), fz = p[5] - Math.abs(z - p[2]); nx = ny = nz = 0; if (fx <= fy && fx <= fz) { nx = x < p[0] ? -1 : 1; sale = fx + r; } else if (fy <= fz) { ny = y < p[1] ? -1 : 1; sale = fy + r; } else { nz = z < p[2] ? -1 : 1; sale = fz + r; } }
        else { nx = nz = 0; ny = 1; }
      } else { nx /= m; ny /= m; nz /= m; }
      // Con qué velocidad se mueve la pieza en ese punto. Si saltó de una punta a la otra, no cuenta
      antes ??= PIEZAS[l.tipo](l, t - PASO); const o = antes[i], de = (j) => (solido ? p[j] - o[j] : p[j] - o[j] + (p[j + 3] - p[j] - o[j + 3] + o[j]) * k) / PASO; let ux = de(0), uy = de(1), uz = de(2); if (hypot(ux, uy, uz) > 90) ux = uy = uz = 0;
      x += nx * sale; y += ny * sale; z += nz * sale; hubo = true;
      const vn = (vx - ux) * nx + (vy - uy) * ny + (vz - uz) * nz;
      if (vn < 0) {
        if (solido) { vx -= nx * vn; vy -= ny * vn; vz -= nz * vn; if (ny > 0.6) e.piso = true; if (vn < -9 && !que) que = 'toca'; }
        else { const f = Math.max(-vn * 0.6, PATADA[l.tipo]) - vn; vx += nx * f; vy += ny * f; vz += nz * f; que = l.tipo === 'rebote' ? 'rebota' : 'porrazo'; }
      }
    }
    if (hubo) { e.x = l.x + x * c + z * s; e.y = l.y + y; e.z = l.z - x * s + z * c; e.vx = vx * c + vz * s; e.vy = vy; e.vz = vz * c - vx * s; }
    if (l.tipo === 'prensa' && abertura(l, t) < radio + 0.15 && Math.abs(y) < MURO[1] && Math.abs(z) < MURO[2] + radio * 0.4 && Math.abs(x) < 6) return 'aplasta';
  }
  return que;
}

// ---------- Aros y globos que se mueven ----------
// o.mueve: { x, y, z: el centro; lx, lz: hacia dónde es «al costado»; lado, alto: cuánto; dura, fase; vuelta: en círculo }
export function dondeVa(m, t, o) {
  const a = (t / m.dura + m.fase) * TAU, k = sin(a) * m.lado;
  o.x = m.x + m.lx * k; o.z = m.z + m.lz * k; o.y = m.y + (m.vuelta ? cos(a) : sin(a)) * m.alto; return o;
}
// En un paso importan un aro y a lo sumo un globo, así que cada cosa se ubica recién cuando alguien la mira.
// mundo.hora: el momento que se está simulando. o.hora: el de la última vez que se la ubicó. colocar las pone todas, para dibujarlas
export const enHora = (mundo, o) => { if (o.mueve && o.hora !== mundo.hora) { dondeVa(o.mueve, mundo.hora, o); o.hora = mundo.hora; } return o; };
export const colocar = (mundo, t) => { mundo.hora = t; for (const o of mundo.moviles) enHora(mundo, o); };

// ---------- Dónde va cada una ----------
export const REVIENTA = 0.95, VUELVE = 3; // segundos que aguanta un globo frágil, y los que tarda en volver
const mezclar = (l, r) => { const s = [...l]; for (let j = s.length - 1; j > 0; j--) { const h = Math.floor(r() * (j + 1)); [s[j], s[h]] = [s[h], s[j]]; } return s; };
const repartir = (cuantos, total, r) => new Set(mezclar(Array.from({ length: total }, (_, i) => i), r).slice(0, cuantos));

// plan: { tipos, cuantas, aros, globos, fragiles }. Los aros y globos se eligen antes de poner las casas, para dejarles lugar
export function moverCosas(plan, aros, globos, pts, r) {
  const moviles = [], q = repartir(plan.aros || 0, aros.length - 2, r), g = repartir(plan.globos || 0, globos.length - 2, r), f = repartir(plan.fragiles || 0, globos.length - 2, r);
  const costado = (yaw) => ({ lx: cos(yaw), lz: -sin(yaw) }), fase = () => r();
  aros.forEach((a, i) => { if (!q.has(i - 1)) return; const alto = r() < 0.4; a.mueve = { x: a.x, y: a.y, z: a.z, ...costado(a.yaw), lado: alto ? 0 : 9, alto: alto ? 8 : 0, dura: 4.2 + r() * 1.2, fase: fase() }; moviles.push(a); });
  globos.forEach((o, i) => {
    if (g.has(i - 2)) { const vuelta = r() < 0.4; o.mueve = { x: o.x, y: o.y, z: o.z, ...costado(pts[i + 1].rumbo), lado: vuelta ? 6 : 9, alto: vuelta ? 5 : 0, vuelta, dura: 3.6 + r() * 1.4, fase: fase() }; moviles.push(o); }
    if (f.has(i - 2)) o.fragil = REVIENTA;
  });
  return moviles;
}
// Cada una se pide como "tipo:aspecto". El aspecto sale del mapa, y en algunas cambia también la forma que choca
const DE_FABRICA = { martillo: 'disco', aspas: 'agujas', prensa: 'reloj', bolas: 'circo', rebote: 'playa', bloques: 'carga', mordida: 'planta', viento: 'burbujas', turbo: 'neon', corriente: 'coral' };
export function ponerTrampas(plan, pts, r) {
  const lugares = []; for (let i = 3; i < pts.length; i += 2) lugares.push(i);
  const van = [...repartir(plan.cuantas ?? 0, lugares.length, r)].sort((a, b) => a - b), tipos = []; while (tipos.length < van.length && plan.tipos?.length) tipos.push(...mezclar(plan.tipos, r));
  const DURA = { martillo: 2.8, aspas: 6.4, prensa: 3.6, bolas: 1.8, rebote: 3, bloques: 5, mordida: 3.6, viento: 1, turbo: 1, corriente: 1 };
  return van.map((k, n) => {
    const i = lugares[k], p = pts[i], [tipo, piel = DE_FABRICA[tipo]] = tipos[n].split(':'), l = { tipo, piel, x: p.x, y: p.y, z: p.z, yaw: p.rumbo + (pts[i + 1]?.giro ?? 0) / 2, fase: r(), sentido: r() < 0.5 ? -1 : 1, dura: DURA[tipo] * (0.92 + r() * 0.16) };
    if (piel === 'agujas') { l.sentido = -1; l.dura *= 0.55; } // como un reloj
    if (tipo === 'rebote') { const e = l.sentido; l.puntos = [[-13, 5, 5], [0, -9, 0], [13, 5, -5], [-7, -2, -7], [8, -4, 7], [0, 12, -3]].map(([x, y, z]) => [(x + (r() - 0.5) * 4) * e, y + (r() - 0.5) * 4, z, r()]); }
    if (tipo === 'turbo') l.puntos = [[-9 * l.sentido, 5, 6], [8 * l.sentido, -7, -4]].map(([x, y, z]) => [x + (r() - 0.5) * 3, y + (r() - 0.5) * 4, z]);
    return l;
  });
}
