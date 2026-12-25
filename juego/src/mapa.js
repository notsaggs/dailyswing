// El mapa sale de la fecha (UTC): misma fecha, mismo mapa para todos. Hay cuatro por día y abren todos juntos.
// El primero se llama como la fecha ("2026-12-23") y los otros llevan su número ("2026-12-23-2").
import { DT, P, crearEstado, paso, tiempo, rayo } from './sim.js';
import { ponerLaseres } from './laseres.js';
import { ponerTrampas, moverCosas, colocar, enHora, TIPOS } from './trampas.js';
import { sin, cos, atan2, hypot } from './mate.js';
import { TEMAS, PRIMEROS, NOMBRES, PROPIAS } from './temas.js';

const PRIMER_DIA = Date.UTC(2026, 11, 23), SAL = 's193', SAL2 = 'n14590'; // elegidas: con SAL el primer día empieza en el cañón, y con SAL2 los mapas nuevos salen primero

export const MAPAS = 4, DIA = 864e5;
// El reloj del servidor manda: el de la computadora puede estar mal
let desfase = 0; export const ahora = () => Date.now() + desfase, ajustarReloj = (ms) => { desfase = ms - Date.now(); };
export const fechaDe = (ms) => new Date(ms).toISOString().slice(0, 10), fechaHoy = () => fechaDe(ahora());
export const claveDe = (dia, n) => (n > 1 ? `${dia}-${n}` : dia), clavesDe = (dia) => Array.from({ length: MAPAS }, (_, i) => claveDe(dia, i + 1));
// Día y número de un mapa diario, o null si la clave es de un mapa al azar
export function partes(clave) {
  const m = /^(\d{4}-\d{2}-\d{2})(?:-([2-4]))?$/.exec(clave), t = m && Date.parse(m[1] + 'T00:00:00Z');
  return m && !isNaN(t) && fechaDe(t) === m[1] ? { dia: m[1], n: Number(m[2] || 1) } : null;
}
// Desde este momento, el recorrido depende además de una semilla que el servidor inventa cuando empieza el día.
// Así nadie puede calcular antes un mapa, ni con este código. La temática sí se sabe por la fecha.
export const CON_SEMILLA = Date.UTC(2026, 11, 24);
// Desde este día los mapas tienen un nivel al azar (con más o menos láseres) y el aro atrae menos. Los anteriores no
// cambian, para que sus tiempos sigan valiendo
export const CON_NIVELES = Date.UTC(2026, 11, 25), FACIL = 0, MEDIO = 1, DIFICIL = 2;
// Desde este día salen también los cinco mapas nuevos, y todos traen trampas de su temática además de los láseres
export const CON_TRAMPAS = Date.UTC(2026, 11, 26);
export const comienza = (clave) => Date.parse(partes(clave).dia + 'T00:00:00Z');
export const numeroDia = (f) => Math.round((Date.parse(f.slice(0, 10) + 'T00:00:00Z') - PRIMER_DIA) / 864e5) + 1;

export function azar(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tramos con los que se arma el recorrido. giro: radianes por punto; el signo se elige al azar.
const TRAMOS = {
  curva: { puntos: [3, 4], giro: [0.36, 0.52] },
  horquilla: { puntos: [3, 3], giro: [0.62, 0.76] },
  ese: { puntos: [4, 4], giro: [0.42, 0.6], alterna: true },
  callejon: { puntos: [2, 3], giro: [0.05, 0.25], angosto: true },
  picada: { puntos: [2, 2], giro: [0.1, 0.35], baja: true },
  // De los mapas nuevos
  montana: { puntos: [4, 4], giro: [0.12, 0.3], sube: [15, -13] }, // sube y baja como una montaña rusa
  escalera: { puntos: [3, 4], giro: [0.42, 0.56], sube: [10, 10] },
  sima: { puntos: [3, 3], giro: [0.15, 0.4], sube: [-15, -11] },
  recta: { puntos: [3, 4], giro: [0, 0.08] },
};
const ANILLOS = 9, PASO = 50;

function trazar(r, T) {
  const entre = (a, b) => a + (b - a) * r();
  let rumbo = 0, x = 0, y = 7, z = -6, ultimo = '', lado = r() < 0.5 ? -1 : 1;
  const pts = [{ x, y, z, rumbo, giro: 0 }], total = ANILLOS * 2;
  let cola = [{ giro: 0.05 }];
  while (pts.length <= total) {
    if (!cola.length) {
      const nombres = T.tramos.filter((n) => n !== ultimo);
      ultimo = nombres[Math.floor(r() * nombres.length)];
      const t = TRAMOS[ultimo], n = Math.round(entre(...t.puntos)), g = entre(...t.giro);
      lado = r() < 0.7 ? -lado : lado;
      for (let i = 0; i < n; i++) cola.push({ giro: g * lado * (t.alterna && i >= n / 2 ? -1 : 1), angosto: t.angosto, baja: t.baja, alto: t.sube?.[Math.floor(i / 2) % 2] });
    }
    const c = cola.shift();
    rumbo += c.giro;
    x -= sin(rumbo) * PASO; z -= cos(rumbo) * PASO;
    y = Math.max(T.fondo ?? -22, Math.min(T.techo ?? 48, y + (c.alto !== undefined ? c.alto + entre(-2, 2) : c.baja ? entre(-13, -8) : entre(...T.sube))));
    // El recorrido no puede volver a pasar por donde ya pasó
    for (let i = 0; i < pts.length - 2; i++) if (hypot(pts[i].x - x, pts[i].z - z) < 78) return null;
    pts.push({ x, y, z, rumbo, giro: c.giro, angosto: c.angosto });
  }
  return pts;
}

// Los mapas diarios pasan por todas las temáticas antes de repetir, en distinto orden, y nunca hay dos
// iguales entre cuatro seguidos. Una clave como "noche-ab12" fija la suya.
const rondas = [[], []]; // la primera época, con nueve temáticas, y la segunda, con todas
function ronda(epoca, k) {
  const l0 = rondas[epoca], temas = epoca ? NOMBRES : PRIMEROS;
  for (let i = l0.length; i <= k; i++) {
    const r = azar('ronda' + (epoca ? SAL2 : SAL) + i), l = [...temas], fin = l0[i - 1]?.slice(1 - MAPAS) || (epoca ? ultimos() : []);
    for (let j = l.length - 1; j > 0; j--) { const h = Math.floor(r() * (j + 1)); [l[j], l[h]] = [l[h], l[j]]; }
    const primeros = l.filter((n) => !fin.includes(n)).slice(0, MAPAS - 1);
    l0.push([...primeros, ...l.filter((n) => !primeros.includes(n))]);
  }
  return l0[k];
}
const enRonda = (epoca, g) => { const n = epoca ? NOMBRES.length : PRIMEROS.length; return ronda(epoca, Math.floor(g / n))[g % n]; };
const DESDE = Math.round((CON_TRAMPAS - PRIMER_DIA) / DIA) * MAPAS, ultimos = () => Array.from({ length: MAPAS - 1 }, (_, i) => enRonda(0, DESDE - MAPAS + 1 + i)); // cuántos mapas hubo antes, y los tres últimos
export function temaDe(clave) {
  const pre = clave.split('-')[0], p = partes(clave), g = p && (numeroDia(p.dia) - 1) * MAPAS + p.n - 1;
  if (TEMAS[pre]) return pre;
  if (!p || g < 0 || g > 1e5) return NOMBRES[Math.floor(azar(clave + 'tema')() * NOMBRES.length)];
  return g < DESDE ? enRonda(0, g) : enRonda(1, g - DESDE);
}

function nivelDe(semilla) {
  if (/-laser/.test(semilla)) return DIFICIL; // para probar: "noche-laser2"
  const n = azar(semilla.replace(/\/\d+$/, '') + 'nivel')();
  return n < 0.4 ? FACIL : n < 0.75 ? MEDIO : DIFICIL;
}

// Qué trampas trae un recorrido según su nivel. Fácil: dos que no hacen explotar (o una, si el mapa solo tiene de esas).
// Los láseres van en los tramos que quedan libres: ninguno en fácil, dos o tres en medio y todos en difícil
const EXPLOTAN = /^(prensa|mordida):/, CUANTAS = [2, 3, 4], PARTE = [0.34, 0.67, 1];
// Para probar: "noche-trampas1" trae todas las suyas, "noche-turbo1" una sola clase y "noche-laser1" solo láseres
const UNA_SOLA = { aros: { aros: 6 }, globos: { globos: 12 }, fragiles: { fragiles: 12 } }, PRUEBA = new RegExp(`^[a-z]+-(${['trampas', ...TIPOS, ...Object.keys(UNA_SOLA)].join('|')})\\d*$`);
function planDe(clave, tema, nivel) {
  const suyas = TEMAS[tema].trampas || PROPIAS[tema], q = PRUEBA.exec(clave)?.[1], dia = partes(clave);
  if (q) return q === 'trampas' ? suyas : { ...UNA_SOLA[q] ?? { tipos: [suyas.tipos.find((t) => t.startsWith(q + ':')) ?? q], cuantas: 6 }, globo: suyas.globo };
  if (/-laser/.test(clave) || dia && comienza(clave) < CON_TRAMPAS) return null;
  const suaves = suyas.tipos.filter((t) => !EXPLOTAN.test(t)), parte = (n) => n && Math.max(1, Math.round(n * PARTE[nivel]));
  return { ...suyas, ...nivel === FACIL ? { tipos: suaves.length ? suaves : suyas.tipos, cuantas: suaves.length ? CUANTAS[0] : 1 } : { cuantas: CUANTAS[nivel] }, aros: parte(suyas.aros), fragiles: parte(suyas.fragiles) };
}

export function generar(semilla) {
  const tema = temaDe(semilla.split(/[~/]/)[0]), T = TEMAS[tema];
  const r = azar(semilla), entre = (a, b) => a + (b - a) * r();
  let pts = null;
  while (!pts) pts = trazar(r, T);
  const inicio = { x: 0, y: P.radio, z: 0, yaw: 0 };
  const cajas = [{ x: 0, y: -4, z: 0, hx: 8, hy: 4, hz: 8, tipo: 'salida' }];
  const globos = [], aros = [];

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    // El globo va del lado de adentro de la curva: colgarse de él te hace doblar
    const giro = (b.giro + (pts[i + 1]?.giro ?? b.giro)) / 2, dentro = Math.max(-11, Math.min(11, giro * 20)) + entre(-2, 2);
    globos.push({
      x: (a.x + b.x) / 2 - cos(b.rumbo) * dentro, z: (a.z + b.z) / 2 + sin(b.rumbo) * dentro,
      y: (a.y + b.y) / 2 + entre(21, 26),
    });
    if (i % 2 === 0) {
      const ult = i === pts.length - 1;
      aros.push({ x: b.x, y: b.y, z: b.z, r: ult ? 13.5 : 12.5, yaw: b.rumbo + (pts[i + 1]?.giro ?? 0) / 2 });
    }
  }
  const ruta = pts.map(({ x, y, z }) => ({ x, y, z })), clave = semilla.split(/[~/]/)[0], nivel = nivelDe(semilla), plan = planDe(clave, tema, nivel), rt = plan && azar(semilla + 'trampas');
  const moviles = plan && moverCosas(plan, aros, globos, pts, rt), trampas = plan && ponerTrampas(plan, pts, rt);

  // Ni la ruta ni el atajo directo entre aros pueden quedar tapados
  const tramosLibres = [];
  for (let i = 1; i < ruta.length; i++) tramosLibres.push([ruta[i - 1], ruta[i], 11]);
  [inicio, ...aros].forEach((a, i, l) => { if (i) tramosLibres.push([l[i - 1], a, 8]); });
  if (plan) for (const o of [...trampas, ...aros.filter((a) => a.mueve)]) tramosLibres.push([o, o, 24]);
  const libre = (c) => tramosLibres.every(([a, b, margen]) => {
    for (let t = 0; t <= 1; t += 0.05) {
      const dx = Math.max(0, Math.abs(a.x + (b.x - a.x) * t - c.x) - c.hx), dz = Math.max(0, Math.abs(a.z + (b.z - a.z) * t - c.z) - c.hz);
      if (hypot(dx, dz) < margen) return false;
    }
    return true;
  });
  const separada = (c) => cajas.every((o) =>
    Math.abs(o.x - c.x) > o.hx + c.hx + 3 || Math.abs(o.z - c.z) > o.hz + c.hz + 3 || Math.abs(o.y - c.y) > o.hy + c.hy + 8);
  const tapaGlobo = (c) => globos.some((g) => { const m = g.mueve ? 14 : 5; return Math.abs(g.x - c.x) < c.hx + m && Math.abs(g.z - c.z) < c.hz + m; });

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], m = hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / m, uz = (b.z - a.z) / m;
    for (let d = 4; d < m; d += 16) for (const lado of [-1, 1]) for (let intento = 0; intento < 3; intento++) {
      const hx = entre(...T.lado), hz = entre(...T.lado), t = d / m;
      const fuera = (b.angosto ? entre(17, 21) + Math.max(0, T.lado[1] - 9) : entre(...T.calle)) + intento * 6;
      const c = {
        x: a.x + ux * d - uz * fuera * lado, z: a.z + uz * d + ux * fuera * lado,
        hx, hz, hy: b.angosto ? entre(Math.max(22, T.alto[0]), Math.max(34, T.alto[1])) : entre(...T.alto), y: a.y + (b.y - a.y) * t + entre(-13, 7), tipo: 'casa',
      };
      if (libre(c) && separada(c) && !tapaGlobo(c)) { cajas.push(c); break; }
    }
    if (r() < T.terrazas) {
      const t = entre(0.35, 0.65);
      const c = {
        x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t - entre(26, 31),
        hx: entre(6, 9), hy: 5, hz: entre(6, 9), tipo: 'terraza',
      };
      if (separada(c) && !(trampas && trampas.some((o) => hypot(o.x - c.x, o.z - c.z) < 36))) cajas.push(c); // debajo de una trampa no va nada
    }
  }
  const mundo = { semilla, tema, inicio, cajas, globos, aros, ruta };
  if (partes(clave) && comienza(clave) < CON_NIVELES) { mundo.antes = true; return mundo; }
  if (T.gravedad) mundo.gravedad = T.gravedad;
  if (plan) { mundo.moviles = moviles; mundo.globo = plan.globo; if (trampas.length) mundo.trampas = trampas; colocar(mundo, 0); if (PRUEBA.test(clave)) return mundo; }
  mundo.nivel = nivel;
  if (nivel) {
    const rl = azar(semilla + 'laser'), ancho = (p, dx, dz) => Math.min(...[-14, -7, 0, 7, 14].map((h) => rayo(mundo, p.x, p.y + h, p.z, { x: dx, y: 0, z: dz }, 20)));
    mundo.laseres = ponerLaseres(pts, rl, !!plan || nivel === DIFICIL, ancho);
    if (plan) { mundo.laseres = mundo.laseres.filter((l) => !trampas.some((o) => o.x === l.x && o.z === l.z)); if (nivel === MEDIO) for (let sobran = mundo.laseres.length - (rl() < 0.5 ? 2 : 3); sobran > 0; sobran--) mundo.laseres.splice(Math.floor(rl() * mundo.laseres.length), 1); }
  }
  return mundo;
}

// Un jugador automático que prueba varias jugadas y se queda con las mejores.
// Garantiza que el mapa se puede terminar y da un rival a quien todavía no tiene fantasma.
const ESPERAS = [0, 0.3, 0.6, 1], DESVIOS = [-0.55, -0.22, 0, 0.22, 0.55], SUELTAS = [0.5, 0.8, 1.1, 1.4, 1.8, 2.3];

function pilotear(mundo, e, en, desvio) {
  const a = enHora(mundo, mundo.aros[e.aro]), dx = a.x - e.x, dz = a.z - e.z, d = hypot(dx, dz) || 1;
  const meta = atan2(-dx / d, -dz / d) + desvio;
  const dif = atan2(sin(meta - en.yaw), cos(meta - en.yaw));
  en.yaw += Math.max(-3.5 * DT, Math.min(3.5 * DT, dif));
}

export function correrBot(mundo, ancho = 3) {
  const { aros } = mundo, hasta = [];
  let suma = 0, antes = mundo.inicio;
  for (const a of aros) { suma += hypot(a.x - antes.x, a.y - antes.y, a.z - antes.z); hasta.push(suma); antes = a; }
  const nota = (e) => {
    if (mundo.moviles) mundo.hora = tiempo(e);
    if (e.termino) return suma + 60 - tiempo(e) * 26;
    const a = enHora(mundo, aros[e.aro]), dx = a.x - e.x, dy = a.y - e.y, dz = a.z - e.z, d = hypot(dx, dy, dz) || 1;
    return hasta[e.aro] - d + (e.vx * dx + e.vz * dz) / d * 0.7 + Math.min(0, e.y - a.y + 4) * 0.7 - tiempo(e) * 26;
  };
  const copia = (e) => ({ ...e, gancho: e.gancho && { ...e.gancho }, parciales: [...e.parciales], eventos: [] });
  let haz = [{ e: crearEstado(mundo), yaw: 0, tramo: [], padre: null }], mejor = null, extra = 2;

  for (let vuelta = 0; vuelta < 45 && haz.length && extra > 0; vuelta++) {
    const hijos = [];
    for (const nodo of haz) for (const espera of ESPERAS) for (const desvio of DESVIOS) {
      const e = copia(nodo.e), tramo = [];
      const en = { yaw: nodo.yaw, pitch: 0.12, adelante: 1, lado: 0, gancho: false, salto: false };
      const avanzar = (seg) => {
        for (let i = Math.round(seg / DT); i > 0 && !e.termino && !e.caidas && !e.roto; i--) {
          pilotear(mundo, e, en, desvio);
          paso(mundo, e, en);
          if (e.tick % 4 === 0 || e.termino) tramo.push([e.x, e.y, e.z, e.gancho]);
        }
      };
      avanzar(espera + 1.5 * DT);
      en.gancho = true; avanzar(DT);
      let t = 0;
      for (const s of SUELTAS) {
        avanzar(s - t); t = s;
        if (e.caidas || e.roto) break;
        const f = copia(e);
        if (!f.termino) paso(mundo, f, { ...en, gancho: false });
        if (f.roto) continue;
        hijos.push({ e: f, yaw: en.yaw, tramo: tramo.slice(), padre: nodo, nota: nota(f) });
        if (e.termino || !e.gancho) break;
      }
    }
    hijos.sort((a, b) => b.nota - a.nota);
    haz = [];
    for (const h of hijos) {
      if (h.e.termino) { if (!mejor || h.e.tick < mejor.e.tick) mejor = h; continue; }
      if (haz.length < ancho && haz.every((o) => hypot(o.e.x - h.e.x, o.e.y - h.e.y, o.e.z - h.e.z) > 3)) haz.push(h);
    }
    if (mejor) extra--;
  }
  if (!mejor) return { termino: false, tiempo: 0, rastro: [], parciales: [] };
  const tramos = [];
  for (let n = mejor; n; n = n.padre) tramos.unshift(n.tramo);
  return { termino: true, tiempo: tiempo(mejor.e), parciales: mejor.e.parciales, rastro: tramos.flat().map(([x, y, z, gancho]) => foto({ x, y, z, gancho })) }; // se redondea solo el que quedó
}

// Una muestra del recorrido, 30 por segundo
export const foto = (e) => [e.x, e.y, e.z, e.gancho ? [e.gancho.x, e.gancho.y, e.gancho.z] : 0]
  .map((v) => Array.isArray(v) ? v.map((n) => +n.toFixed(1)) : +(+v).toFixed(2));

// El mapa sin el bot: es lo que usa el servidor para repetir las carreras
export const mundoDe = (clave, semilla) => generar(`${clave}${semilla ? '~' + semilla : ''}/0`);
// Un mapa de un solo recorrido, sin esperar al bot: main.js lo prueba en otro hilo
export const mapaUnico = (clave, semilla) => ({ ...mundoDe(clave, semilla), fecha: clave, intento: 0 });
// clave: la de un mapa diario o cualquier texto. Los diarios tienen un solo recorrido, el que conoce el servidor:
// si el bot no llega, prueba con más jugadas en vez de cambiarlo
// Los de las partidas entre amigos (fijo) también
export function mapaDelDia(clave, semilla = '', fijo = false) {
  const diario = fijo || !!partes(clave);
  for (let i = 0; i < (diario ? 5 : 60); i++) {
    const mundo = diario ? mundoDe(clave, semilla) : generar(`${clave}/${i}`), bot = correrBot(mundo, diario ? 3 * (i + 1) ** 2 : 3);
    if (bot.termino) return { ...mundo, fecha: clave, intento: i, bot };
  }
  throw new Error('No se encontró un mapa posible para ' + clave);
}
