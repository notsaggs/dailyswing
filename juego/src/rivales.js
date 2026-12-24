// Los demás jugadores en vivo, y los nombres que flotan sobre ellos y sobre los fantasmas.
import * as THREE from 'three';
import { crearPersonaje } from './personaje.js';
import { estiloNombre } from './aspecto.js';
import { ponerNombre } from './rotulo.js';
import { pantalla } from './pantalla.js';

const RETRASO = 450; // ms: se muestran un poco atrás para que siempre haya posiciones que unir
// quemado(p, t): si ahí hay un láser prendido en ese momento de su carrera, o lo había recién (algunos giran). alExplotar(j): cuando toca uno
export function crearRivales(esc, cam, caja, quemado = () => false, alExplotar = () => {}) {
  const gente = new Map(), libres = [], rotulos = new Map(), v = new THREE.Vector3();
  const soltar = (j) => { if (j.f) { j.f.ver(false); libres.push(j.f); j.f = null; } };
  function rotular(clave, texto, p, clase = '', estilo = undefined, cerca = 0) { // cerca: tamaño fijo, para el vestuario
    v.copy(p); v.y += 1.35; const d = v.distanceTo(cam.position); v.project(cam);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || !cerca && Math.abs(v.y) > 1.05 || !cerca && d < 6 || d > 230) return;
    let r = rotulos.get(clave); if (!r) { r = { el: caja.appendChild(document.createElement('span')) }; rotulos.set(clave, r); }
    r.usado = true; if (r.texto !== texto || r.estilo !== estilo) ponerNombre(r.el, r.texto = texto, r.estilo = estilo, true); if (r.clase !== clase) r.el.className = r.clase = clase;
    r.el.style.transform = `translate(${((v.x + 1) / 2 * pantalla.ancho).toFixed(1)}px,${Math.max((1 - v.y) / 2 * pantalla.alto, cerca && 28 * cerca).toFixed(1)}px) translate(-50%,-100%) scale(${cerca || Math.max(0.72, Math.min(1.1, 26 / d)).toFixed(2)})`;
  }
  const cat = (a, b, c, d, k) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);
  return {
    rotular, cuantos: () => gente.size, quienes: () => [...gente.values()], corriendo: () => [...gente.values()].filter((j) => j.hay), uno: (n) => gente.get(n),
    entra({ n, nombre, aspecto }) { const j = gente.get(n); if (j) { Object.assign(j, { nombre, aspecto, e: estiloNombre(aspecto) }); j.f?.vestir(aspecto); } else gente.set(n, { n, nombre, aspecto, e: estiloNombre(aspecto), b: [], t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), g: null, h: new THREE.Vector3(), f: null, quieto: 9, gesto: 0, avisado: 0, gestos: [] }); },
    sale(n) { const j = gente.get(n); if (j) { soltar(j); gente.delete(n); } },
    vaciar() { gente.forEach(soltar); gente.clear(); },
    mover(n, activo, q, a = 0, tics = 0) { // tics: su tiempo de carrera en la última posición
      const j = gente.get(n); if (!j) return; if (activo !== 1) { j.afk = activo === 2 ? q[0] : null; j.b = []; j.gestos = []; j.gesto = j.avisado = 0; return; }
      if (q.length) j.desde = q.at(-1)[0] - tics * 1000 / 120;
      if (a !== j.avisado && q.length) { j.avisado = a; j.gestos.push([q[0][0], a]); } // empieza cuando se muestre esa posición
      for (const m of q) if (!j.b.length || m[0] > j.b.at(-1)[0]) j.b.push(m); else if (m[0] < j.b.at(-1)[0] - 2000) j.b = [m];
      if (j.b.length > 40) j.b.splice(0, j.b.length - 40); j.quieto = 0; if (j.b.length > 3) j.afk = null; // hasta poder seguirlo, queda donde estaba
    },
    // Primero se calcula dónde está cada uno; se dibuja después de mover la cámara
    calcular(dt, visibles) {
      for (const r of rotulos.values()) r.usado = false;
      for (const j of gente.values()) {
        if (j.afk) { const q = j.afk; j.hay = visibles; j.p.set(q[1], q[2], q[3]); j.v.set(0, 0, 0); j.g = q.length > 4 ? j.h.set(q[4], q[5], q[6]) : null; continue; } // en pausa: quieto donde quedó
        j.quieto += dt; const b = j.b; j.hay = visibles && b.length >= 4 && j.quieto <= 3; if (!j.hay) continue;
        const meta = b.at(-1)[0] - RETRASO + j.quieto * 1000; j.t += dt * 1000; if (Math.abs(meta - j.t) > 900) j.t = meta; else j.t += (meta - j.t) * Math.min(1, dt * 1.5);
        j.carrera = Math.max(0, (j.t - j.desde) / 1000);
        while (j.gestos.length && (j.t >= j.gestos[0][0] || j.gestos[0][0] > b.at(-1)[0])) j.gesto = j.gestos.shift()[1];
        let i = b.length - 2; while (i > 0 && b[i][0] > j.t) i--;
        const B = b[i], C = b[i + 1], A = b[i - 1] || B, D = b[i + 2] || C, k = Math.max(0, Math.min(1, (j.t - B[0]) / (C[0] - B[0])));
        const salto = Math.hypot(C[1] - B[1], C[2] - B[2], C[3] - B[3]) > 0.09 * (C[0] - B[0]) + 4; // volvió al aro: no se une con una línea
        if (salto) j.p.set(C[1], C[2], C[3]); else { j.p.set(cat(A[1], B[1], C[1], D[1], k), cat(A[2], B[2], C[2], D[2], k), cat(A[3], B[3], C[3], D[3], k)); j.v.set(C[1] - B[1], C[2] - B[2], C[3] - B[3]).multiplyScalar(1000 / (C[0] - B[0])); }
        // Quieto en el aire junto a un láser: explotó, y no se lo ve hasta que vuelve al aro
        const frenado = !salto && B[1] === C[1] && B[2] === C[2] && B[3] === C[3], toca = frenado && (j.roto || quemado(j.p, j.carrera)); if (toca && !j.roto) alExplotar(j); j.roto = toca;
        j.g = B.length > 4 ? j.h.set(B[4], B[5], B[6]) : null;
      }
    },
    dibujar(dt, t, max) {
      let vestidos = 0; for (const j of gente.values()) j.d = j.hay ? j.p.distanceTo(cam.position) : Infinity;
      // Solo se dibujan los más cercanos; del resto queda el nombre. Se viste a uno por cuadro, para que no se trabe cuando entran varios juntos
      [...gente.values()].sort((a, b) => (a.d === b.d ? 0 : a.d - b.d)).forEach((j, i) => {
        if (i >= max || j.d > 260) return soltar(j);
        if (!j.f) { if (vestidos++) return; j.f = libres.pop() || crearPersonaje(esc); j.f.vestir(j.aspecto); j.f.reset(j.p); }
        j.f.ver(j.d > 4.5 && !j.roto); j.f.poner(j.p, j.v, j.g, !j.g && Math.abs(j.v.y) < 0.4, dt, t, { cam: cam.position, gesto: j.gesto });
      });
      for (const j of gente.values()) if (j.hay && !j.roto) rotular(j.n, j.nombre, j.p, j.afk ? 'afk' : '', j.e);
    },
    terminar() { for (const [k, r] of rotulos) if (!r.usado) { r.el.remove(); rotulos.delete(k); } },
  };
}
