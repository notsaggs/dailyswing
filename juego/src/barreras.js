// Cómo se ven las barreras de láser y la explosión. Dónde están y cuándo queman lo dice laseres.js.
import * as THREE from 'three';
import { rayosDe } from './laseres.js';

export function crearBarreras(esc, mundo) {
  const L = mundo.laseres, col = (h, k) => new THREE.Color(h).multiplyScalar(k), MAX = L.length * 28;
  const planos = L.map((l) => new THREE.Matrix4().makeRotationY(l.yaw).setPosition(l.x, l.y, l.z));
  const varias = (geo, mat, n, orden = 0) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = orden; m.count = 0; esc.add(m); return m; };
  const tubo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateZ(Math.PI / 2);
  const brillo = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
  const centro = varias(tubo, new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), MAX), halo = varias(tubo.clone(), brillo({ color: col('#ff0a28', 1.25), opacity: 0.5, blending: THREE.NormalBlending }), MAX, 3);
  const punta = varias(new THREE.OctahedronGeometry(0.62), new THREE.MeshLambertMaterial({ color: '#2b2f45', emissive: '#ff2a3a', emissiveIntensity: 0.5 }), MAX * 2);
  const VIVO = col('#ff2a3c', 3.6), AVISO = col('#ff5a4a', 0.9);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), s = new THREE.Vector3(), quieta = new THREE.Quaternion();

  // Explosión: una bola que crece, y restos que salen volando
  // (hasta cuatro a la vez: también explotan los demás jugadores)
  const POR = 26, BOLAS = 4, bolas = Array.from({ length: BOLAS }, () => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), brillo({ color: col('#ff7a1e', 1.9), blending: THREE.NormalBlending })); b.visible = false; b.renderOrder = 4; esc.add(b); return { b, t: 1 }; });
  const restos = varias(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshLambertMaterial({ color: '#ffffff' }), POR * BOLAS); let trozos = [], turno = 0;
  const COLORES = ['#e8503a', '#ffbe4d', '#ffffff', '#2b2f45'].map((c) => new THREE.Color(c));

  return {
    explotar(donde, vel) {
      const o = bolas[turno++ % BOLAS]; o.b.position.copy(donde); o.t = 0; trozos = trozos.slice(-POR * (BOLAS - 1));
      for (let i = 0; i < POR; i++) {
        const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(8 + Math.random() * 15).addScaledVector(vel, 0.25);
        trozos.push({ p: donde.clone(), v: d, e: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), k: 0.6 + Math.random(), c: COLORES[i % 4] });
      }
    },
    limpiar() { for (const o of bolas) { o.t = 1; o.b.visible = false; } trozos = []; restos.count = 0; },
    dibujar(t, dt, reloj) {
      let n = 0, k = 0;
      L.forEach((l, i) => {
        for (const [x0, y0, x1, y1, f] of rayosDe(l, t)) {
          if (n >= MAX) return;
          const largo = Math.hypot(x1 - x0, y1 - y0), g = f < 1 ? 0.04 : 0.15 + Math.sin(reloj * 31 + n * 2.1) * 0.02;
          q.setFromAxisAngle(Z, Math.atan2(y1 - y0, x1 - x0)); p.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
          centro.setMatrixAt(n, m.compose(p, q, s.set(largo, g, g)).premultiply(planos[i])); centro.setColorAt(n, f < 1 ? AVISO : VIVO);
          const h = f < 1 ? 0.001 : 0.42; halo.setMatrixAt(n, m.compose(p, q, s.set(largo, h, h)).premultiply(planos[i])); n++;
          for (const [x, y] of [[x0, y0], [x1, y1]]) punta.setMatrixAt(k++, m.compose(p.set(x, y, 0), quieta, s.set(1, 1, 1)).premultiply(planos[i]));
        }
      });
      centro.count = halo.count = n; punta.count = k; centro.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = punta.instanceMatrix.needsUpdate = true; if (centro.instanceColor) centro.instanceColor.needsUpdate = true;
      for (const o of bolas) if (o.t < 1) { o.t = Math.min(1, o.t + dt * 2.4); o.b.visible = o.t < 1; o.b.scale.setScalar(0.8 + 3.6 * (1 - (1 - o.t) ** 3)); o.b.material.opacity = (1 - o.t) ** 1.5 * 0.9; }
      let j = 0;
      for (const o of trozos) { o.k -= dt * 0.8; if (o.k <= 0) continue; o.v.y -= 24 * dt; o.p.addScaledVector(o.v, dt); o.e.x += dt * 7; o.e.y += dt * 5; restos.setMatrixAt(j, m.compose(o.p, q.setFromEuler(o.e), s.setScalar(Math.min(1, o.k * 2.5)))); restos.setColorAt(j, o.c); j++; }
      restos.count = j; restos.instanceMatrix.needsUpdate = true; if (j) restos.instanceColor.needsUpdate = true;
    },
  };
}
