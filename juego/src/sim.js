// Física del juego. No depende de gráficos ni del navegador, así que el mismo
// código puede correr en un servidor para volver a simular y verificar una carrera.
import { sin, cos, atan2, hypot } from './mate.js';
import { quema, PAUSA } from './laseres.js';
import { enHora, aMano, soplo, chocarTrampas, TRAS_GOLPE, impulsar, VUELVE, VIENTO } from './trampas.js';

export const DT = 1 / 120;

export const P = {
  gravedad: 26,
  radio: 0.8,
  alcance: 68,          // largo máximo del gancho
  recoger: 4,           // metros por segundo que se acorta la cuerda
  cuerdaMin: 7,
  fondo: 13,            // el arco toca fondo a esta distancia por debajo del próximo aro
  ajuste: 20,           // metros por segundo que se acorta la cuerda hasta lograrlo
  empujeColgado: 4,
  bombeo: 13,           // aceleración extra al bajar en el arco: de acá sale la velocidad
  premio: 3, premioRacha: 1.5, premioMax: 9, // m/s que suma soltar justo, y cuánto crece al encadenar
  empujeAire: 20,
  velAire: 24,          // el control en el aire no acelera más allá de esto
  giroColgado: 2.7,     // radianes por segundo que la trayectoria gira hacia donde miras
  giroAire: 2.7,
  ladeo: 20,            // empuje de A y D mientras cuelgas
  corrimiento: 12,      // cuánto se corre el punto de giro de la cuerda para no tirarte de costado
  dash: 32,             // velocidad mínima del dash
  dashDura: 0.2,
  pausaGancho: 0.3,     // segundos entre soltar y volver a engancharse
  imanFijo: 0.6, margen: 1.12, arcoMin: 6, // al soltar subiendo, tras bajar arcoMin metros, y pasar a menos de margen x radio, el vuelo se curva hasta el aro
  iman: 0.25,         // sin haber soltado bien, cuánto se curva el vuelo hacia el próximo aro, solo de costado
  cerca: 16, alivio: 0.2, // tras soltar bien y a menos de estos metros del aro, qué parte de la caída alivia. En los demás casos nada: si pasas por debajo, no te sube
  toque: 2, banda: 3.4, // el aro también cuenta si lo tocas: a menos de estos metros de lo dibujado. La meta lleva una banda por fuera
  velPiso: 14,
  salto: 11,
  roce: 0.0015,
  velMax: 54,          // por encima de esto se frena de a poco
  camAtras: 8.5,
  camArriba: 2.6,
};

const ANTES = { iman: 3.2, imanFijo: 9, margen: 2.4 }; // la ayuda para entrar al aro en los mapas de los primeros días
const G = Math.PI / 180;

export function direccion(yaw, pitch) {
  const c = cos(pitch);
  return { x: -sin(yaw) * c, y: sin(pitch), z: -cos(yaw) * c };
}

export function crearEstado(mundo) {
  const s = mundo.inicio;
  return {
    x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0,
    piso: true, gancho: null, cuerda: 0, tGancho: 0, apretado: false, saltoAntes: false, dashAntes: false,
    dash: 1, saltos: 1, tDash: 0, racha: 0, fijo: 0, tSuelto: 9,
    aro: 0, tick: 0, empezo: false, termino: false, caidas: 0, roto: 0, parciales: [], eventos: [],
  };
}

export const tiempo = (e) => e.tick * DT;

// Rayo contra cajas alineadas a los ejes. Devuelve la distancia o Infinity.
export function rayo(mundo, ox, oy, oz, d, max) {
  let mejor = Infinity;
  const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
  for (const b of mundo.cajas) {
    const dx = b.x - ox, dz = b.z - oz, lim = max + b.hx + b.hz;
    if (dx * dx + dz * dz > lim * lim) continue;
    const ax = (dx - b.hx) * ix, bx = (dx + b.hx) * ix;
    const ay = (b.y - b.hy - oy) * iy, by = (b.y + b.hy - oy) * iy;
    const az = (dz - b.hz) * iz, bz = (dz + b.hz) * iz;
    const cerca = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz));
    const lejos = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
    if (lejos >= Math.max(cerca, 0) && cerca >= 0 && cerca < mejor && cerca <= max) mejor = cerca;
  }
  return mejor;
}

// Las casas que hay alrededor de un punto, en el mismo orden de siempre: así un paso no revisa las que están lejos.
// SOBRA: además de lo que mide el jugador, lo que lo pueden correr varios choques en un mismo paso
const CELDA = 16, SOBRA = 6, cercanas = new WeakMap(), NADA = []; let ultimas = null, celdas = null;
const clave = (i, j) => (i + 4096) * 8192 + j + 4096;
function casasCerca(cajas, x, z) {
  if (cajas !== ultimas) {
    ultimas = cajas; celdas = cercanas.get(cajas);
    if (!celdas) {
      cercanas.set(cajas, celdas = new Map());
      for (const b of cajas) for (let i = Math.floor((b.x - b.hx - SOBRA) / CELDA); i <= Math.floor((b.x + b.hx + SOBRA) / CELDA); i++) for (let j = Math.floor((b.z - b.hz - SOBRA) / CELDA); j <= Math.floor((b.z + b.hz + SOBRA) / CELDA); j++) { const k = clave(i, j); if (celdas.has(k)) celdas.get(k).push(b); else celdas.set(k, [b]); }
    }
  }
  return celdas.get(clave(Math.floor(x / CELDA), Math.floor(z / CELDA))) ?? NADA;
}

const giro = (a) => atan2(sin(a), cos(a));

// Dónde se engancharía si apretaras ahora. Los globos tienen ayuda de puntería:
// alcanza con mirar hacia ellos en horizontal, aunque estén más arriba.
export function buscarEnganche(mundo, e, yaw, pitch) {
  if (mundo.moviles) mundo.hora = tiempo(e);
  const d = direccion(yaw, pitch);
  const ojo = { x: e.x - d.x * P.camAtras, y: e.y + P.camArriba - d.y * P.camAtras, z: e.z - d.z * P.camAtras };
  let mejor = null, puntaje = Infinity;
  for (let i = 0; i < mundo.globos.length; i++) {
    const a = enHora(mundo, mundo.globos[i]);
    const px = a.x - e.x, py = a.y - e.y, pz = a.z - e.z;
    const dist = hypot(px, py, pz);
    if (dist > P.alcance || dist < 5 || py < 1) continue;
    if (a.fragil && e.reventado?.[0] === i && tiempo(e) - e.reventado[1] < VUELVE) continue; // recién explotó
    const ex = a.x - ojo.x, ey = a.y - ojo.y, ez = a.z - ojo.z;
    const dy = Math.abs(giro(atan2(-ex, -ez) - yaw));
    const dp = atan2(ey, hypot(ex, ez)) - pitch;
    const exacto = hypot(dy, dp) < 7 * G;
    if (!exacto && (dy > 30 * G || dp > 58 * G || dp < -20 * G)) continue;
    const pt = exacto ? hypot(dy, dp) - 10 : dy + Math.abs(dp) * 0.3 + dist * 0.004;
    if (pt >= puntaje) continue;
    const u = { x: px / dist, y: py / dist, z: pz / dist };
    if (rayo(mundo, e.x, e.y, e.z, u, dist) < dist - 0.5) continue;
    puntaje = pt; mejor = { x: a.x, y: a.y, z: a.z, globo: i };
  }
  if (mejor) return mejor;
  for (const extra of [0, 22 * G]) {
    const r = extra ? direccion(yaw, Math.min(pitch + extra, 1.4)) : d;
    const ox = e.x, oy = e.y + 0.5, oz = e.z;
    const t = rayo(mundo, ox, oy, oz, r, P.alcance);
    if (t < Infinity && t > 4 && r.y * t > 1) return { x: ox + r.x * t, y: oy + r.y * t, z: oz + r.z * t, globo: -1 };
  }
  return null;
}

function reaparecer(mundo, e) {
  const a = e.aro > 0 ? mundo.aros[e.aro - 1] : null;
  const sig = enHora(mundo, mundo.aros[e.aro]);
  if (a) {
    enHora(mundo, a);
    const dx = sig.x - a.x, dz = sig.z - a.z, m = hypot(dx, dz);
    e.x = a.x; e.y = a.y + 3; e.z = a.z;
    e.vx = dx / m * 15; e.vy = 9; e.vz = dz / m * 15;
  } else {
    e.x = mundo.inicio.x; e.y = mundo.inicio.y; e.z = mundo.inicio.z;
    e.vx = e.vy = e.vz = 0;
  }
  e.gancho = null; e.dash = e.saltos = 1; e.tDash = 0; e.racha = 0; e.fijo = 0; e.caidas++; if (e.turbo) e.turbo = 0;
  e.eventos.push('caida');
}

// Gira la velocidad horizontal hacia (wx, wz) sin perder rapidez
function doblar(e, wx, wz, ritmo) {
  const h = hypot(e.vx, e.vz);
  if (h < 2) return;
  if (wx !== ultX || wz !== ultZ) { ultX = wx; ultZ = wz; rumboW = atan2(wx, wz); }
  const dif = giro(rumboW - atan2(e.vx, e.vz)), max = ritmo * DT;
  const a = Math.max(-max, Math.min(max, dif)), c = cos(a), s = sin(a);
  const k = Math.abs(dif) > 1.9 ? 1 - 2 * DT : 1; // para dar la vuelta, frena
  const x = e.vx, z = e.vz;
  e.vx = (x * c + z * s) * k; e.vz = (z * c - x * s) * k;
}

// Curva la velocidad en 3D hacia la dirección u, sin cambiar la rapidez
function curvar(e, ux, uy, uz, k) {
  const v = hypot(e.vx, e.vy, e.vz);
  const x = e.vx / v + ux * k, y = e.vy / v + uy * k, z = e.vz / v + uz * k, m = hypot(x, y, z);
  e.vx = x / m * v; e.vy = y / m * v; e.vz = z / m * v;
}

// La ayuda para entrar al aro: curva el vuelo hacia él, pero como mucho aliviana la caída, no te levanta
function atraer(e, ux, uy, uz, k, alivio, g) {
  const v = hypot(e.vx, e.vy, e.vz), tope = Math.min(v, e.vy + alivio * g * DT);
  curvar(e, ux, uy, uz, k);
  const h = hypot(e.vx, e.vz);
  if (e.vy > tope && h > 0.1) { const s = Math.sqrt(v * v - tope * tope) / h; e.vx *= s; e.vz *= s; e.vy = tope; }
}

// ¿Está tocando el aro? Sin esto, pasar con el centro del cuerpo apenas por fuera del borde no contaba
function toca(e, a, meta) {
  const x = e.x - a.x, y = e.y - a.y, z = e.z - a.z, r = a.r + (meta ? P.banda : 0), d2 = x * x + y * y + z * z;
  if (d2 > (r + P.toque) * (r + P.toque)) return false;
  const n = x * sin(a.yaw) + z * cos(a.yaw);
  return hypot(Math.max(0, Math.sqrt(Math.max(0, d2 - n * n)) - r), n) < P.toque;
}

// ¿La caída libre desde acá pasa cerca del próximo aro?
function encaminado(mundo, e) {
  const a = mundo.aros[e.aro], lim = a.r * (mundo.antes ? ANTES : P).margen, g = mundo.gravedad ?? P.gravedad;
  for (let t = 0.08; t < 1.8; t += 0.08)
    if (hypot(e.x + e.vx * t - a.x, e.y + e.vy * t - g * t * t / 2 - a.y, e.z + e.vz * t - a.z) < lim) return true;
  return false;
}

let ultYaw = 0, senYaw = 0, cosYaw = 1, ultX = 0, ultZ = 1, rumboW = 0;
// Un paso fijo. entrada: { yaw, pitch, adelante, lado, gancho, salto, dash, volver }
export function paso(mundo, e, en) {
  e.eventos.length = 0;
  if (e.termino) return;
  if (!e.empezo) {
    if (!(en.adelante || en.lado || en.gancho || en.salto)) return;
    e.empezo = true; e.eventos.push('salida');
  }
  e.tick++;
  const seg = tiempo(e), gravedad = mundo.gravedad ?? P.gravedad; if (mundo.moviles) { mundo.hora = seg; enHora(mundo, mundo.aros[e.aro]); }
  if (e.roto > 0) { e.roto -= DT; if (e.roto <= 0) { e.roto = 0; reaparecer(mundo, e); } return; } // explotó: el tiempo sigue corriendo
  if (en.volver) { reaparecer(mundo, e); return; }

  if (en.yaw !== ultYaw) { ultYaw = en.yaw; senYaw = sin(ultYaw); cosYaw = cos(ultYaw); } // al predecir no cambia en todo el vuelo
  const sy = senYaw, cy = cosYaw;
  let wx = -sy * en.adelante + cy * en.lado, wz = -cy * en.adelante - sy * en.lado;
  const wm = hypot(wx, wz);
  if (wm > 1) { wx /= wm; wz /= wm; }

  // Colgado de un globo que se mueve, el enganche va con él. Uno frágil aguanta un rato y explota
  if (e.gancho?.globo >= 0 && mundo.moviles) {
    const g = e.gancho, a = enHora(mundo, mundo.globos[g.globo]);
    if (a.mueve) { const x = a.x - g.x, y = a.y - g.y, z = a.z - g.z; g.x = a.x; g.y = a.y; g.z = a.z; g.gx += x; g.gz += z; g.vx = x / DT; g.vy = y / DT; g.vz = z / DT; }
    if (a.fragil && e.tGancho > a.fragil) { e.reventado = [g.globo, seg]; e.gancho = null; e.eventos.push('revienta'); }
  }

  // Enganchar y soltar. Si aprietas durante la pausa, se engancha apenas termina
  if (!e.gancho) e.tSuelto += DT; else e.tSuelto = 0;
  if (en.gancho && !e.apretado && !e.gancho && e.tSuelto >= P.pausaGancho) {
    const g = buscarEnganche(mundo, e, en.yaw, en.pitch);
    if (g) {
      e.gancho = g; e.tGancho = 0; e.tDash = 0; e.fijo = 0;
      g.alto = g.fondo = e.y; g.gx = g.x; g.gz = g.z; // punto de giro: arranca en el enganche y se corre
      e.cuerda = Math.max(P.cuerdaMin, hypot(g.x - e.x, g.y - e.y, g.z - e.z));
      if (e.piso) { e.vy = 10; e.piso = false; }
      e.eventos.push('engancha');
    } else e.eventos.push('nada');
  }
  if (!en.gancho && e.gancho) {
    const v = hypot(e.vx, e.vy, e.vz), h = hypot(e.vx, e.vz);
    const ang = atan2(e.vy, h) / G;
    if (e.tGancho > 0.35 && ang > 5) {
      // Justo: haber bajado de verdad en el arco y soltar subiendo, ni muy pronto ni muy tarde
      const justo = e.gancho.alto - e.gancho.fondo >= P.arcoMin && ang > 20 && ang < 50 && v > 18;
      e.racha = justo ? e.racha + 1 : 0;
      if (justo) e.dash = e.saltos = 1; // el dash se gana con un buen balanceo, un aro o el suelo
      const k = 1 + (justo ? Math.min(P.premioMax, P.premio + P.premioRacha * (e.racha - 1)) : 0) / v;
      e.vx *= k; e.vy *= k; e.vz *= k;
      e.eventos.push(justo ? 'justo' : 'suelta');
    } else { e.racha = 0; e.eventos.push('suelta'); }
    e.fijo = e.gancho.alto - e.gancho.fondo >= P.arcoMin && e.vy > 2 && encaminado(mundo, e) ? 1.8 : 0;
    e.gancho = null;
  }
  e.apretado = en.gancho && (e.gancho !== null || e.tSuelto >= P.pausaGancho);

  // Salto y doble salto
  if (en.salto && !e.saltoAntes) {
    if (e.piso) { e.vy = P.salto; e.piso = false; e.eventos.push('salta'); }
    else if (e.saltos > 0) { e.saltos--; e.gancho = null; e.vy = Math.max(e.vy + 4, P.salto + 2); e.eventos.push('salta'); }
  }
  e.saltoAntes = en.salto;

  // Dash hacia donde miras; si apuntas cerca del próximo aro, va derecho a él
  if (en.dash && !e.dashAntes && e.dash > 0) {
    let d = direccion(en.yaw, Math.min(1.2, en.pitch + 0.06));
    const a = mundo.aros[e.aro], ax = a.x - e.x, ay = a.y - e.y, az = a.z - e.z, m = hypot(ax, ay, az);
    const frente = -sin(en.yaw) * ax - cos(en.yaw) * az, llano = hypot(ax, az);
    if (m < 65 && llano > 1 && frente / llano > 0.92 && Math.abs(atan2(ay, llano) - en.pitch) < 0.6) d = { x: ax / m, y: ay / m, z: az / m };
    const r = Math.min(P.velMax, Math.max(P.dash, hypot(e.vx, e.vy, e.vz)));
    e.vx = d.x * r; e.vy = d.y * r; e.vz = d.z * r;
    e.dash--; e.tDash = P.dashDura; e.gancho = null; e.piso = false; e.eventos.push('dash');
  }
  e.dashAntes = en.dash;
  if (e.piso) e.dash = e.saltos = 1;
  if (e.piso) e.racha = 0;

  // Fuerzas
  if (e.piso) {
    const k = Math.min(1, 9 * DT);
    e.vx += (wx * P.velPiso - e.vx) * k; e.vz += (wz * P.velPiso - e.vz) * k;
  } else if (e.gancho) {
    e.vx += wx * P.empujeColgado * DT; e.vz += wz * P.empujeColgado * DT;
    // Cuánto bajó en este balanceo
    if (e.vy > 0 && e.y > e.gancho.alto && e.gancho.fondo === e.gancho.alto) e.gancho.alto = e.gancho.fondo = e.y;
    e.gancho.fondo = Math.min(e.gancho.fondo, e.y);
    e.vx += cy * en.lado * P.ladeo * DT; e.vz -= sy * en.lado * P.ladeo * DT;
    if (wm > 0 && en.adelante >= 0) {
      // Bombeo: empuja a lo largo de la trayectoria mientras bajas y al pasar por el fondo
      const r = hypot(e.vx, e.vy, e.vz);
      if (r > 4 && e.vy < r * 0.25 && e.y < e.gancho.y) { const k = 1 + P.bombeo * DT / r; e.vx *= k; e.vy *= k; e.vz *= k; }
      doblar(e, wx, wz, P.giroColgado * (en.lado ? 1.5 : 1));
      // El punto de giro se alinea con la mirada, así el balanceo va hacia adelante y no de costado
      const g = e.gancho, m = hypot(wx, wz), lx = -wz / m, lz = wx / m;
      const costado = (g.gx - e.x) * lx + (g.gz - e.z) * lz, k = costado * Math.min(1, 4.5 * DT);
      const nx = g.gx - lx * k, nz = g.gz - lz * k;
      if (hypot(nx - g.x, nz - g.z) < P.corrimiento) { g.gx = nx; g.gz = nz; }
    }
  } else if (e.tDash <= 0 && wm > 0) {
    if (en.adelante >= 0) doblar(e, wx, wz, P.giroAire);
    // Se puede girar siempre, pero acelerar solo hasta velAire
    const antes = hypot(e.vx, e.vz);
    e.vx += wx * P.empujeAire * DT; e.vz += wz * P.empujeAire * DT;
    const ahora = hypot(e.vx, e.vz), tope = Math.max(antes, P.velAire);
    if (ahora > tope) { e.vx *= tope / ahora; e.vz *= tope / ahora; }
  }
  if (e.tDash > 0) e.tDash -= DT; else e.vy -= gravedad * DT;
  const trampas = mundo.trampas && aMano(mundo, e);
  if (trampas) { const s = soplo(mundo, e); if (s) { e.vy += s * (e.gancho ? 0.45 : 1) * DT; if (e.vy > VIENTO.tope) e.vy = Math.max(VIENTO.tope, e.vy - s * DT); } }
  if (!e.piso && !e.gancho) {
    const a = mundo.aros[e.aro], ax = a.x - e.x, ay = a.y - e.y, az = a.z - e.z, m = hypot(ax, ay, az), r = hypot(e.vx, e.vy, e.vz);
    const cos = (ax * e.vx + ay * e.vy + az * e.vz) / (m * r || 1);
    if (e.fijo > 0) { e.fijo -= DT; if (r > 8 && m > 1 && cos > 0.2) if (mundo.antes) curvar(e, ax / m, ay / m, az / m, ANTES.imanFijo * DT); else atraer(e, ax / m, ay / m, az / m, P.imanFijo * DT, m < P.cerca ? P.alivio : 0, gravedad); }
    else if (m < 36 && m > 1 && r > 8 && cos > 0.7) if (mundo.antes) curvar(e, ax / m, ay / m, az / m, ANTES.iman * DT); else atraer(e, ax / m, ay / m, az / m, P.iman * DT, 0, gravedad);
  }
  let tope = P.velMax;
  if (mundo.trampas) { if (e.turbo > 0) { e.turbo -= DT; tope = 64; } const q = trampas && impulsar(mundo, e, seg); if (q) e.eventos.push(q); }
  const v = hypot(e.vx, e.vy, e.vz);
  const f = Math.max(0, 1 - P.roce * v * DT) * (v > tope && e.tDash <= 0 ? Math.max(tope / v, 1 - 22 * DT / v) : 1);
  e.vx *= f; e.vy *= f; e.vz *= f;

  const px = e.x, py = e.y, pz = e.z;
  e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;

  // La cuerda es rígida cuando está tensa
  if (e.gancho) {
    e.tGancho += DT;
    // Sin esto la cuerda queda tan larga que el arco termina muy por debajo del aro
    const ideal = Math.max(12, e.gancho.y - (mundo.aros[e.aro].y - P.fondo));
    e.cuerda = Math.max(P.cuerdaMin, e.cuerda - (e.cuerda > ideal ? P.ajuste : P.recoger) * DT);
    const g = e.gancho, dx = e.x - g.gx, dy = e.y - g.y, dz = e.z - g.gz;
    const m = hypot(dx, dy, dz);
    if (m > e.cuerda) {
      const nx = dx / m, ny = dy / m, nz = dz / m, k = e.cuerda;
      e.x = g.gx + nx * k; e.y = g.y + ny * k; e.z = g.gz + nz * k;
      let vr = e.vx * nx + e.vy * ny + e.vz * nz; if (g.vx !== undefined) vr -= g.vx * nx + g.vy * ny + g.vz * nz;
      // La cuerda que se acorta también arrastra hacia el enganche
      const quita = vr + P.recoger;
      if (quita > 0) {
        const antes = hypot(e.vx, e.vy, e.vz);
        e.vx -= nx * quita; e.vy -= ny * quita; e.vz -= nz * quita;
        // Al tensarse, la caída se convierte en impulso en vez de frenarte en seco
        const queda = hypot(e.vx, e.vy, e.vz);
        if (queda < antes && queda > antes * 0.35) { const s = 1 + (antes / queda - 1) * 0.85; e.vx *= s; e.vy *= s; e.vz *= s; }
      }
    }
  }

  // Choques: esfera contra cajas
  e.piso = false;
  for (const b of casasCerca(mundo.cajas, e.x, e.z)) {
    const cx = Math.max(b.x - b.hx, Math.min(e.x, b.x + b.hx));
    const cz = Math.max(b.z - b.hz, Math.min(e.z, b.z + b.hz));
    let nx = e.x - cx, nz = e.z - cz;
    if (nx * nx + nz * nz > P.radio * P.radio) continue;
    const cyy = Math.max(b.y - b.hy, Math.min(e.y, b.y + b.hy));
    let ny = e.y - cyy, m = hypot(nx, ny, nz);
    if (m >= P.radio) continue;
    let sale = P.radio - m;
    if (m < 1e-6) { nx = 0; ny = 1; nz = 0; sale = b.y + b.hy + P.radio - e.y; } else { nx /= m; ny /= m; nz /= m; }
    e.x += nx * sale; e.y += ny * sale; e.z += nz * sale;
    const vn = e.vx * nx + e.vy * ny + e.vz * nz;
    if (vn < 0) {
      if (vn < -9) e.eventos.push('golpe');
      e.vx -= nx * vn; e.vy -= ny * vn; e.vz -= nz * vn;
    }
    if (ny > 0.6) e.piso = true;
  }

  if (trampas) {
    const que = chocarTrampas(mundo, e, seg, P.radio);
    if (que === 'aplasta') { e.roto = PAUSA; e.vx = e.vy = e.vz = 0; e.gancho = null; e.tDash = 0; e.eventos.push('explota'); return; }
    if (que === 'toca') e.eventos.push('golpe');
    else if (que) { const v = hypot(e.vx, e.vy, e.vz), k = v > TRAS_GOLPE[que] ? TRAS_GOLPE[que] / v : 1; e.vx *= k; e.vy *= k; e.vz *= k; e.gancho = null; e.fijo = e.tDash = 0; if (que === 'rebota') e.dash = e.saltos = 1; else e.racha = 0; e.eventos.push(que); }
  }
  if (mundo.laseres && quema(mundo.laseres, e.x, e.y, e.z, tiempo(e))) { e.roto = PAUSA; e.vx = e.vy = e.vz = 0; e.gancho = null; e.tDash = 0; e.eventos.push('explota'); return; }

  // Aros, en orden
  const a = mundo.aros[e.aro];
  const sx = e.x - px, syy = e.y - py, sz = e.z - pz, l2 = sx * sx + syy * syy + sz * sz || 1e-9;
  const t = Math.max(0, Math.min(1, ((a.x - px) * sx + (a.y - py) * syy + (a.z - pz) * sz) / l2));
  if (hypot(px + sx * t - a.x, py + syy * t - a.y, pz + sz * t - a.z) < a.r || !mundo.sinToque && toca(e, a, e.aro === mundo.aros.length - 1)) {
    e.dash = e.saltos = 1; e.fijo = 0;
    e.aro++; e.parciales.push(tiempo(e));
    if (e.aro === mundo.aros.length) { e.termino = true; e.gancho = null; e.eventos.push('meta'); return; }
    e.eventos.push('aro');
  }

  const ref = Math.min(enHora(mundo, mundo.aros[e.aro]).y, e.aro ? enHora(mundo, mundo.aros[e.aro - 1]).y : mundo.inicio.y);
  if (e.y < ref - 42) reaparecer(mundo, e);
}

// Qué pasaría si soltaras ahora: el vuelo de los próximos segundos y si entra en el aro
export function predecir(mundo, e, en, segundos = 1.4) {
  const f = { ...e, gancho: e.gancho && { ...e.gancho }, parciales: [...e.parciales], eventos: [] };
  const mandos = { ...en, gancho: false, salto: false, dash: false, volver: false }, puntos = [];
  let firme = !e.gancho; // colgado, solo cuenta si soltar activa la ayuda: así el verde aguanta la demora de tu mano
  for (let i = 1; i <= segundos / DT; i++) {
    paso(mundo, f, mandos);
    if (f.fijo > 0) firme = true;
    if (f.aro > e.aro) return { puntos, entra: firme };
    if (f.caidas > e.caidas || f.roto || f.piso) break;
    if (i % 10 === 0) puntos.push([f.x, f.y, f.z]);
  }
  return { puntos, entra: false };
}
