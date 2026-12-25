// Graba lo que apretó el jugador en cada paso y permite volver a simular la carrera, igual en el navegador y en el servidor.
import { crearEstado, paso } from './sim.js';
import { foto } from './mapa.js';

export const FINO = 20000;          // la mirada se guarda en pasos de 1/20000 de radián
export const MAX_PASOS = 120 * 300; // cinco minutos
export const fino = (a) => Math.round(a * FINO) / FINO;

const mandos = (en) => (en.adelante + 1) | (en.lado + 1) << 2 | (en.gancho ? 16 : 0) | (en.salto ? 32 : 0) | (en.dash ? 64 : 0) | (en.volver ? 128 : 0);

export function crearGrabadora() {
  let b = [], n = 0, pasos = 0, f = -1, y = 0, p = 0, y0 = 0, p0 = 0;
  const num = (v) => { while (v > 127) { b.push(v & 127 | 128); v = Math.floor(v / 128); } b.push(v); };
  const conSigno = (v) => num(v < 0 ? -v * 2 - 1 : v * 2);
  const cerrar = () => { if (!n) return; num(n); b.push(f); conSigno(y - y0); conSigno(p - p0); y0 = y; p0 = p; n = 0; };
  return {
    // Llamar con la entrada exacta que recibió cada paso que avanzó el reloj
    anotar(en) {
      const g = mandos(en), ny = Math.round(en.yaw * FINO), np = Math.round(en.pitch * FINO);
      if (g !== f || ny !== y || np !== p) { cerrar(); f = g; y = ny; p = np; }
      n++; pasos++;
    },
    entra: () => pasos <= MAX_PASOS,
    texto() { cerrar(); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.slice(i, i + 8192)); return btoa(t); },
  };
}

// Devuelve la carrera simulada, o null si los datos no sirven o no llega a la meta. alPaso recibe lo que se apretó en cada paso
export function repetir(mundo, texto, alPaso) {
  let t; try { t = atob(texto); } catch { return null; }
  let i = 0, y = 0, p = 0;
  const num = () => { let v = 0, k = 1, c; do { if (i >= t.length || k > 2 ** 42) throw 0; c = t.charCodeAt(i++); v += (c & 127) * k; k *= 128; } while (c > 127); return v; };
  const conSigno = () => { const v = num(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const e = crearEstado(mundo), rastro = [foto(e)], en = {};
  try {
    while (i < t.length && !e.termino) {
      const n = num(), f = t.charCodeAt(i++); y += conSigno(); p += conSigno();
      if (!(n > 0) || !(f >= 0) || e.tick + n > MAX_PASOS || Math.abs(y) > FINO * 1e4 || Math.abs(p) > FINO * 1.3) return null;
      en.adelante = Math.min(1, (f & 3) - 1); en.lado = Math.min(1, (f >> 2 & 3) - 1); en.yaw = y / FINO; en.pitch = p / FINO;
      en.gancho = !!(f & 16); en.salto = !!(f & 32); en.dash = !!(f & 64); en.volver = !!(f & 128);
      for (let k = 0; k < n && !e.termino; k++) {
        const antes = e.tick; alPaso?.(en); paso(mundo, e, en);
        if (e.tick === antes) return null; // sin arrancar no hay carrera
        if (e.tick % 4 === 0 || e.termino) rastro.push(foto(e));
      }
    }
  } catch { return null; }
  return e.termino && i >= t.length ? { tics: e.tick, parciales: e.parciales, caidas: e.caidas, rastro } : null;
}
