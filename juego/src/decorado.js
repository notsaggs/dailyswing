// Lo grande que rodea a cada uno de los mapas nuevos. No afecta a la carrera.
import * as THREE from 'three';
import { mergeGeometries } from 'three'; // viene en el mismo archivo: herramientas/preparar.mjs
import { azar } from './mapa.js';
import { RUIDO } from './nubes.js';

const TAU = Math.PI * 2;

export function crearDecorado(esc, mundo, { u, pintar, deforma, niebla, dirSol, vis }) {
  const HACER = { reloj, mar, feria, puerto, hongos }[mundo.tema]; if (!HACER) return null;
  const r = azar(mundo.semilla + 'decorado'), entre = (a, b) => a + (b - a) * r(), elegir = (l) => l[Math.floor(r() * l.length)], mueven = [], grupos = [], v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const juntar = (l) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))), mates = {}, lam = (o = {}) => (mates[JSON.stringify(o)] ??= new THREE.MeshLambertMaterial({ vertexColors: true, ...o })), luz = (c, k = 1.8) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
  const caja = (w, h, d, x, y, z, c) => pintar(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), bola = (s, x, y, z, c, n = 16) => pintar(new THREE.SphereGeometry(s, n, n * 0.7 | 0).translate(x, y, z), c);
  const tubo = (a, b, h, x, y, z, c, n = 14) => pintar(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c);
  const malla = (geo, mat, padre = esc, sombra = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; padre.add(m); return m; };
  const grupo = (x, y, z, giro = 0, s = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; g.scale.setScalar(s); esc.add(g); grupos.push(g); return g; };
  // Lo que mueve a un grupo se anota con él: si no se ve, no hace falta moverlo, salvo que lleve su propia cuenta
  const mover = (f, g = null, siempre = !g) => mueven.push({ f, g, siempre });
  // Un lugar a esa distancia del recorrido que no toque ninguna casa ni otro adorno
  const usados = [], tramo = (x, z) => { let m = 1e9; mundo.ruta.forEach((q, i) => { const n = mundo.ruta[i + 1] || q; for (let t = 0; t < 1; t += 0.2) m = Math.min(m, Math.hypot(q.x + (n.x - q.x) * t - x, q.z + (n.z - q.z) * t - z)); }); return m; };
  function lugar(desde, hasta, radio, casas = true) {
    for (let i = 0; i < 80; i++) {
      const k = Math.floor(r() * (mundo.ruta.length - 1)), p = mundo.ruta[k], a = r() * TAU, d = entre(desde, hasta), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (tramo(x, z) < desde || usados.some((o) => Math.hypot(o.x - x, o.z - z) < o.radio + radio) || casas && mundo.cajas.some((c) => Math.abs(c.x - x) < c.hx + radio && Math.abs(c.z - z) < c.hz + radio)) continue;
      const o = { x, z, y: p.y, radio, mira: Math.atan2(p.x - x, p.z - z) }; usados.push(o); return o; // mira: giro para quedar de frente al recorrido
    }
    return null;
  }
  const varias = (n, desde, hasta, radio, f, casas) => { for (let i = 0; i < n; i++) { const o = lugar(desde, hasta, radio, casas); if (o) f(o, i); } };
  const terron = (s, c1, c2) => [pintar(deforma(new THREE.ConeGeometry(s, s * 1.5, 11, 4).rotateX(Math.PI).translate(0, -s * 0.75, 0), 0.1), c1), pintar(new THREE.CylinderGeometry(s * 1.02, s, s * 0.14, 14).translate(0, -s * 0.03, 0), c2)];

  // ---------- Torres de reloj: engranajes que giran encajados ----------
  function reloj() {
    const engranaje = (R, dientes, grosor, color) => {
      const s = new THREE.Shape(), n = dientes * 4; for (let i = 0; i <= n; i++) { const a = i / n * TAU, k = i % 4 < 2 ? R : R * 0.88; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
      const rayos = R > 8 ? 6 : 4; for (let i = 0; i < rayos; i++) { const h = new THREE.Path(), a0 = i / rayos * TAU + 0.16, a1 = (i + 1) / rayos * TAU - 0.16; h.absarc(0, 0, R * 0.68, a0, a1, false); h.absarc(0, 0, R * 0.28, a1, a0, true); s.holes.push(h); }
      return juntar([pintar(new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -grosor / 2), color), pintar(new THREE.CylinderGeometry(R * 0.16, R * 0.16, grosor + 1.2, 14).rotateX(Math.PI / 2), '#5a3a34')]);
    };
    const COBRE = ['#d49a44', '#b8703a', '#8f6a3c', '#c9823c'], formas = [[15, 22], [9, 13], [6, 9]].map(([R, n]) => COBRE.map((c) => engranaje(R, n, R * 0.16, c)));
    varias(13, 30, 62, 17, (o, i) => {
      const g = grupo(o.x, o.y + entre(-6, 26), o.z, o.mira + entre(-0.35, 0.35), entre(0.8, 1.25)), v = entre(0.12, 0.24) * (i % 2 ? -1 : 1), a = malla(formas[0][i % 4], lam(), g, true), b = malla(formas[1][(i + 1) % 4], lam(), g, true), c = malla(formas[2][(i + 2) % 4], lam(), g, true), an = entre(0.3, 2.6), an2 = an + 1.9;
      b.position.set(Math.cos(an) * 22.8, Math.sin(an) * 22.8, 0); c.position.set(b.position.x + Math.cos(an2) * 14.2, b.position.y + Math.sin(an2) * 14.2, 0.4); mover((t) => { a.rotation.z = t * v; b.rotation.z = -t * v * 22 / 13 + 0.14; c.rotation.z = t * v * 22 / 9; }, g);
    });
    // Péndulos largos que cuelgan de una viga
    varias(5, 34, 66, 12, (o) => { const g = grupo(o.x, o.y + 34, o.z, o.mira), p = malla(una('pendulo', () => juntar([tubo(0.4, 0.4, 34, 0, -17, 0, '#8f6a3c', 8), pintar(new THREE.CylinderGeometry(5, 5, 1.4, 32).rotateX(Math.PI / 2).translate(0, -36, 0), '#e0a848'), pintar(new THREE.TorusGeometry(5, 0.5, 8, 36).translate(0, -36, 0), '#8f4636'), pintar(new THREE.CylinderGeometry(2.2, 2.2, 1.9, 24).rotateX(Math.PI / 2).translate(0, -36, 0), '#fff0cc')])), lam(), g, true), f = r() * 6; malla(una('viga', () => juntar([caja(20, 1.4, 1.8, 0, 0.6, 0, '#5a3a34'), ...[-10, 10].map((x) => bola(1.6, x, 0.6, 0, '#e0a848', 12))])), lam(), g, true); mover((t) => { p.rotation.z = Math.sin(t * 1.5 + f) * 0.34; }, g); });
  }
  const guardadas = {}; function una(k, f) { return (guardadas[k] ??= f()); }

  // ---------- Ciudad hundida: superficie del agua, cardúmenes, algas y una ballena ----------
  function mar() {
    const arriba = Math.max(...mundo.ruta.map((p) => p.y)) + 95;
    const agua = malla(new THREE.PlaneGeometry(2600, 2600).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: u.uT, uCam: u.uCam, uNiebla: u.uNiebla, uSol: u.uSol }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 vP; uniform float uT; uniform vec3 uCam, uNiebla, uSol; ${RUIDO} void main(){ vec2 q = vP.xz * .026; q += (vec2(ruido(q * 1.4 + uT * .16), ruido(q * 1.4 + 9. - uT * .13)) - .5) * 1.3; float a = abs(ruido(q + uT * .06) - .5), b = abs(ruido(q * 2.1 - uT * .09 + 4.) - .5), l = smoothstep(.1, 0., a) + .6 * smoothstep(.09, 0., b);
        float d = distance(vP, uCam), k = exp(-d * .0042); gl_FragColor = vec4(mix(vec3(.25, .75, .85), vec3(1.5, 1.7, 1.5), l) , k * (.35 + .65 * min(1., l))); }` })); agua.position.y = arriba; agua.renderOrder = 8; agua.frustumCulled = false; mover((t, cam) => { agua.position.x = cam.x; agua.position.z = cam.z; });
    // Peces: cuerpo y cola, en grupos que dan vueltas
    const pez = juntar([pintar(new THREE.SphereGeometry(1, 10, 7).scale(0.32, 0.62, 1.15), '#ffffff'), pintar(new THREE.ConeGeometry(0.6, 0.9, 4).rotateX(Math.PI / 2).scale(0.2, 1, 1).translate(0, 0, -1.45), '#ffd9a0'), pintar(new THREE.SphereGeometry(0.12, 6, 5).translate(0.26, 0.12, 0.72), '#152030'), pintar(new THREE.SphereGeometry(0.12, 6, 5).translate(-0.26, 0.12, 0.72), '#152030')]);
    const N = 168, peces = new THREE.InstancedMesh(pez, lam(), N), bancos = [], C = ['#ff8a4a', '#ffd04a', '#ff6fa0', '#5ff0e0', '#a88aff', '#ffffff']; peces.frustumCulled = false; esc.add(peces);
    for (let i = 0; i < 7; i++) { const p = mundo.ruta[1 + Math.floor(i * (mundo.ruta.length - 2) / 7)], d = i % 2 ? -1 : 1; bancos.push({ x: p.x + entre(-24, 24), y: p.y + entre(6, 26), z: p.z + entre(-24, 24), R: entre(24, 36), v: entre(0.16, 0.3) * d, c: C[i % 6] }); }
    const cada = Array.from({ length: N }, (_, i) => ({ b: bancos[i % 7], a: r() * 1.5, d: entre(-5, 5), h: entre(-3.5, 3.5), s: entre(0.7, 1.35), f: r() * 6 })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = v3(0, 1, 0), p = v3(0, 0, 0), s = v3(1, 1, 1); cada.forEach((o, i) => peces.setColorAt(i, new THREE.Color(o.b.c)));
    mover((t) => { cada.forEach((o, i) => { const { b } = o, a = o.a + t * b.v, R = b.R + o.d; p.set(b.x + Math.cos(a) * R, b.y + o.h + Math.sin(t * 1.2 + o.f) * 0.8, b.z + Math.sin(a) * R); q.setFromAxisAngle(eje, -a + (b.v > 0 ? 0 : Math.PI) + Math.sin(t * 7 + o.f) * 0.16); peces.setMatrixAt(i, m.compose(p, q, s.setScalar(o.s))); }); peces.instanceMatrix.needsUpdate = true; });
    // Algas altas que se mecen
    const cinta = new THREE.PlaneGeometry(1.7, 1, 1, 14).translate(0, 0.5, 0), algas = new THREE.InstancedMesh(cinta, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 150); algas.frustumCulled = false; algas.material.onBeforeCompile = (x) => { x.uniforms.uT = u.uT; x.vertexShader = 'uniform float uT;\n' + x.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fa = instanceMatrix[3].x * .7 + instanceMatrix[3].z; transformed.x *= 1. - .75 * position.y; transformed.x += sin(uT * 1.1 + position.y * 6. + fa) * position.y * 1.9; transformed.z += cos(uT * .9 + position.y * 5. + fa) * position.y * 1.6;'); };
    let n = 0; const casas = mundo.cajas.filter((c) => c.tipo === 'casa'); for (; n < 150; n++) { const c = elegir(casas), lx = r() < 0.5, k = r() < 0.5 ? -1 : 1; algas.setMatrixAt(n, m.compose(p.set(c.x + (lx ? k * c.hx * 1.12 : entre(-1, 1) * c.hx), c.y - c.hy + 0.6, c.z + (lx ? entre(-1, 1) * c.hz : k * c.hz * 1.12)), q.setFromAxisAngle(eje, r() * TAU), s.set(1, entre(9, Math.min(26, c.hy * 1.7)), 1))); algas.setColorAt(n, new THREE.Color(elegir(['#2f9a62', '#4fb86a', '#1f8068', '#7ac85a']))); } esc.add(algas);
    // Ballena
    const cuerpo = new THREE.SphereGeometry(1, 30, 18).scale(4.6, 4.2, 14), pc = cuerpo.attributes.position; for (let i = 0; i < pc.count; i++) { const z = pc.getZ(i), k = z < 0 ? 1 - 0.78 * (-z / 14) ** 1.5 : 1; pc.setX(i, pc.getX(i) * k); pc.setY(i, pc.getY(i) * k + (z < 0 ? (z / 14) ** 2 * 1.8 : 0)); } cuerpo.computeVertexNormals();
    const col = new Float32Array(pc.count * 3), a1 = new THREE.Color('#3f6fa8'), a2 = new THREE.Color('#dff0f4'), ax = new THREE.Color(); for (let i = 0; i < pc.count; i++) ax.copy(a1).lerp(a2, pc.getY(i) < -1.1 ? 1 : 0).toArray(col, i * 3); cuerpo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const b = lugar(60, 95, 20, false); if (b) { const g = grupo(b.x, b.y + 34, b.z, 0, 1.5); malla(juntar([cuerpo, ...[-1, 1].flatMap((d) => [pintar(new THREE.SphereGeometry(1, 10, 6).scale(4.4, 0.35, 1.7).rotateY(d * 0.5).rotateZ(-d * 0.35).translate(d * 6.6, -2, 3.5), '#3f6fa8'), bola(0.42, d * 4.15, -0.5, 8, '#101828', 8)])]), lam(), g); const cola = new THREE.Group(); cola.position.set(0, 1.5, -13); g.add(cola); malla(juntar([-1, 1].map((d) => pintar(new THREE.SphereGeometry(1, 10, 6).scale(4, 0.4, 1.8).rotateY(-d * 0.5).translate(d * 3.2, 0, -1.6), '#3f6fa8'))), lam(), cola); mover((t) => { const a = t * 0.05, R = 34; g.position.set(b.x + Math.cos(a) * R, b.y + 34 + Math.sin(t * 0.4) * 4, b.z + Math.sin(a) * R); g.rotation.set(Math.sin(t * 0.8) * 0.05, -a, 0.12); cola.rotation.x = Math.sin(t * 1.6) * 0.4; }, g); }
  }

  // ---------- Parque: ruedas gigantes, montañas rusas y calesitas ----------
  function feria() {
    const COL = ['#e33f3c', '#2f72d4', '#f4b82e', '#2fa88c', '#8c52c4', '#ff8a3a'];
    varias(4, 46, 74, 24, (o, k) => {
      const g = grupo(o.x, o.y + 12, o.z, o.mira + entre(-0.5, 0.5), entre(0.95, 1.25)), rueda = new THREE.Group(); g.add(rueda); const R = 24;
      malla(una('soporte', () => juntar([...[-3.4, 3.4].flatMap((z) => [-1, 1].map((d) => caja(1, 36, 1, 0, -17, 0, '#fff2dc').rotateZ(d * 0.42).translate(0, 0, z))), pintar(new THREE.CylinderGeometry(1.6, 1.6, 8.4, 16).rotateX(Math.PI / 2), '#f4b82e'), ...terron(17, '#8f5a48', '#7fb04c').map((x) => x.translate(0, -33, 0))])), lam(), g, true);
      malla(una('rueda' + k % 3, () => juntar([...[-2.4, 2.4].flatMap((z) => [pintar(new THREE.TorusGeometry(R, 0.42, 7, 60).translate(0, 0, z), COL[k % 6]), pintar(new THREE.TorusGeometry(R * 0.62, 0.26, 6, 44).translate(0, 0, z), '#fff2dc'), ...Array.from({ length: 12 }, (_, i) => caja(R, 0.34, 0.34, R / 2, 0, z, i % 2 ? '#fff2dc' : COL[(k + 1) % 6]).rotateZ(i / 12 * TAU))])])), lam(), rueda, true);
      malla(una('bombitas', () => juntar(Array.from({ length: 48 }, (_, i) => pintar(new THREE.SphereGeometry(0.42, 6, 5).translate(Math.cos(i / 48 * TAU) * R, Math.sin(i / 48 * TAU) * R, i % 2 ? 2.9 : -2.9), '#ffffff')))), luz('#ffd27a', 2.2), rueda);
      const cab = Array.from({ length: 12 }, (_, i) => malla(una('cabina' + i % 6, () => juntar([pintar(new THREE.CylinderGeometry(1.7, 1.2, 2, 12).translate(0, -2.6, 0), COL[i % 6]), pintar(new THREE.ConeGeometry(2.1, 1.3, 12).translate(0, -0.1, 0), '#fff2dc'), tubo(0.1, 0.1, 1.6, 1.3, -1.3, 0, '#5a3a5c', 4), tubo(0.1, 0.1, 1.6, -1.3, -1.3, 0, '#5a3a5c', 4)])), lam(), g, true)), v = entre(0.13, 0.2);
      mover((t) => { const a = t * v; rueda.rotation.z = a; cab.forEach((c, i) => { const b = a + i / 12 * TAU; c.position.set(Math.cos(b) * R, Math.sin(b) * R, 0); c.rotation.z = Math.sin(t * 1.4 + i) * 0.07; }); }, g);
    });
    varias(3, 52, 84, 30, (o, k) => { // vía cerrada con lomas, y un trencito
      const pts = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU, R = 26 + 5 * Math.sin(a * 2 + k); return v3(Math.cos(a) * R, 6 + 11 * Math.sin(a * 3 + k * 2) + 5 * Math.cos(a), Math.sin(a) * R); }), via = new THREE.CatmullRomCurve3(pts, true), g = grupo(o.x, o.y, o.z, 0, 1.1), l = [];
      const lado = (t, d) => { const p = via.getPointAt(t), q = via.getTangentAt(t); return p.add(v3(-q.z, 0, q.x).normalize().multiplyScalar(d)); };
      for (const d of [-0.95, 0.95]) l.push(pintar(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => lado(i / 90, d)), true), 200, 0.2, 5, true), COL[k % 6]));
      for (let i = 0; i < 84; i++) { const p = via.getPointAt(i / 84), q = via.getTangentAt(i / 84); l.push(caja(2.4, 0.18, 0.4, 0, 0, 0, '#fff2dc').rotateY(Math.atan2(q.x, q.z)).translate(p.x, p.y - 0.15, p.z)); if (i % 4 === 0) l.push(tubo(0.22, 0.3, p.y + 22, p.x, (p.y - 22) / 2 - 0.3, p.z, '#fff2dc', 6)); }
      malla(juntar([...l, ...terron(34, '#8f5a48', '#7fb04c').map((x) => x.translate(0, -21, 0))]), lam(), g, true);
      const carros = [0, 1, 2, 3, 4].map((i) => malla(una('carro' + i % 3, () => juntar([caja(2, 1.1, 2.7, 0, 0.75, 0, COL[(i + 1) % 6]), caja(1.6, 0.9, 0.5, 0, 1.6, -1, '#2b2f45'), bola(0.42, -0.4, 1.9, 0, '#ffd0a8', 8), bola(0.42, 0.45, 1.9, 0, '#ffd0a8', 8)])), lam(), g, true)), q = v3(0, 0, 0); let s = r();
      mover((t, cam, dt, ve) => { const y = via.getPointAt(s).y; s = (s + dt * (0.045 + Math.max(0, 22 - y) * 0.0028)) % 1; if (ve) carros.forEach((c, i) => { const a = (s - i * 0.0165 + 1) % 1; via.getPointAt(a, c.position); via.getTangentAt(a, q); c.lookAt(q.add(c.position).applyMatrix4(g.matrixWorld)); }); }, g, true);
    });
    varias(4, 32, 58, 12, (o, k) => { // calesita
      const g = grupo(o.x, o.y - 6, o.z, 0, 1.3), gira = new THREE.Group(); g.add(gira); malla(una('base', () => juntar([...terron(10, '#8f5a48', '#7fb04c'), pintar(new THREE.CylinderGeometry(8.4, 8.8, 0.9, 32).translate(0, 0.5, 0), '#fff2dc'), tubo(1.5, 1.5, 9, 0, 5, 0, '#f4b82e')])), lam(), g, true);
      const techo = Array.from({ length: 16 }, (_, i) => pintar(new THREE.ConeGeometry(9.6, 4, 2, 1, true, i / 16 * TAU, TAU / 16).translate(0, 11, 0), i % 2 ? '#fff6e8' : COL[k % 6])), cab = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU, x = Math.cos(a) * 6.4, z = Math.sin(a) * 6.4, y = 3 + (i % 2) * 0.9; return [tubo(0.11, 0.11, 8, x, 5, z, '#f4b82e', 5), ...[pintar(new THREE.SphereGeometry(1, 10, 7).scale(0.5, 0.6, 1.15), '#ffffff'), pintar(new THREE.SphereGeometry(0.5, 8, 6).scale(0.7, 0.9, 1.2).translate(0, 0.8, 1.05), COL[i % 6]), pintar(new THREE.BoxGeometry(0.62, 0.3, 0.8).translate(0, 0.55, 0), COL[(i + 2) % 6])].map((q) => q.rotateY(-a).translate(x, y, z))]; }).flat();
      malla(juntar([...techo, pintar(new THREE.CylinderGeometry(9.6, 9.6, 0.9, 32, 1, true).translate(0, 8.7, 0), '#f4b82e'), bola(0.7, 0, 13.2, 0, '#f4b82e', 10), ...cab]), lam({ side: THREE.DoubleSide }), gira, true); const v = entre(0.4, 0.6); mover((t) => { gira.rotation.y = t * v; }, g);
    });
  }

  // ---------- Puerto: grúas, barcos y faros ----------
  function puerto() {
    varias(5, 40, 66, 17, (o, k) => {
      const g = grupo(o.x, o.y - 14, o.z, o.mira + Math.PI / 2 + entre(-0.3, 0.3)), c = ['#f0a52e', '#e2532f', '#2f86b8'][k % 3];
      malla(una('grua' + k % 3, () => juntar([...[-7, 7].flatMap((x) => [-5, 5].map((z) => caja(1.3, 40, 1.3, x, 20, z, c))), ...[6, 22, 39].flatMap((y) => [-5, 5].map((z) => caja(15, 1.1, 1.1, 0, y, z, c))), ...[6, 39].flatMap((y) => [-7, 7].map((x) => caja(1.1, 1.1, 11, x, y, 0, c))), ...[-2, 2].map((z) => caja(66, 1.7, 1, 14, 42, z, c)), ...Array.from({ length: 16 }, (_, i) => caja(0.5, 0.5, 4.2, -17 + i * 4.1, 42, 0, '#fff2dc')), caja(1.2, 16, 1.2, 2, 50, 0, c), ...[[2, 58, 44, 43], [2, 58, -18, 43]].map(([x0, y0, x1, y1]) => { const L = Math.hypot(x1 - x0, y1 - y0); return caja(L, 0.3, 0.3, 0, 0, 0, '#3a3f50').rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0); }), caja(6, 5, 5.4, -15, 44.5, 0, '#3a3f50'), caja(3.4, 3.4, 3.6, 8, 39, 0, '#fff2dc'), ...terron(15, '#5a5f6c', '#9aa0a6')])), lam(), g, true);
      const carro = new THREE.Group(); g.add(carro); malla(una('carga' + k % 3, () => juntar([caja(4, 1.4, 5.4, 0, 41, 0, '#3a3f50'), ...[-1.2, 1.2].map((x) => tubo(0.1, 0.1, 17, x, 32, 0, '#3a3f50', 4)), caja(5.2, 4.6, 11, 0, 21.4, 0, ['#c8462f', '#2f72a4', '#3f8c5c'][k % 3]), ...Array.from({ length: 9 }, (_, i) => caja(5.4, 4, 0.5, 0, 21.4, -4.6 + i * 1.15, ['#a43822', '#255c86', '#32714a'][k % 3]))])), lam(), carro, true); const f = r() * 6; mover((t) => { carro.position.x = 27 + Math.sin(t * 0.32 + f) * 14; }, g);
    });
    varias(4, 62, 120, 28, (o, k) => { // barcos que navegan sobre las nubes
      const g = grupo(o.x, o.y - 26, o.z, r() * TAU, 1.25), s = new THREE.Shape(); s.moveTo(-22, 0); s.lineTo(-20, -8); s.lineTo(18, -8); s.quadraticCurveTo(24, -4, 28, 1.6); s.lineTo(-22, 1.2); const casco = (p, z) => new THREE.ExtrudeGeometry(p, { depth: z, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 1.6, bevelSegments: 2 }).translate(0, 0, -z / 2), C = ['#c8462f', '#2f72a4', '#e2a432', '#3f8c5c', '#ddd8ca'];
      const l = [pintar(casco(s, 9), ['#2b3f66', '#8f2f2c', '#1f5a52', '#3a3f50'][k % 4]), caja(44, 0.6, 11, 1, 1.4, 0, '#c9a878'), caja(6, 9, 9, -17, 5.8, 0, '#f4f1ea'), caja(6.4, 1.6, 9.4, -17, 8.6, 0, '#2f3a50'), tubo(1.3, 1.5, 5, -18.5, 12.4, 0, '#e2532f'), tubo(1.34, 1.36, 1, -18.5, 13.4, 0, '#ffffff')]; for (let x = -10; x < 17; x += 6.6) for (const z of [-3.6, 0, 3.6]) for (let y = 0; y < 1 + Math.floor(r() * 3); y++) l.push(caja(6.2, 3, 3.3, x + 0.5, 3.3 + y * 3.1, z, elegir(C)));
      malla(juntar(l), lam(), g, true); const f = r() * 6, y = g.position.y; mover((t) => { g.position.y = y + Math.sin(t * 0.7 + f) * 1.6; g.rotation.z = Math.sin(t * 0.5 + f) * 0.045; g.rotation.x = Math.sin(t * 0.62 + f) * 0.04; }, g);
    });
    varias(3, 34, 60, 9, (o) => { // faros
      const g = grupo(o.x, o.y - 12, o.z, 0, 1.2); malla(una('faro', () => juntar([...[0, 1, 2, 3, 4, 5].map((i) => tubo(3.4 - i * 0.24 - 0.24, 3.4 - i * 0.24, 5, 0, 2.5 + i * 5, 0, i % 2 ? '#ffffff' : '#d8432f', 22)), tubo(3, 3, 0.7, 0, 30.3, 0, '#3a3f50', 22), pintar(new THREE.ConeGeometry(2.6, 2.6, 22).translate(0, 35.4, 0), '#d8432f'), ...terron(9, '#5a5f6c', '#8fae66')])), lam(), g, true); malla(una('foco', () => new THREE.CylinderGeometry(1.7, 1.7, 3.4, 18).translate(0, 32.4, 0)), luz('#ffe9a8', 2.6), g);
      const haz = malla(una('haz', () => juntar([0, Math.PI].map((a) => new THREE.CylinderGeometry(7, 0.8, 70, 18, 1, true).translate(0, 36, 0).rotateZ(-Math.PI / 2).rotateY(a).translate(0, 32.4, 0)))), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, // se pierde hacia la punta y hacia los bordes
        vertexShader: 'varying vec2 vUv; varying vec3 vN, vP; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying vec2 vUv; varying vec3 vN, vP; void main(){ float f = abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(1., .86, .55, 1.) * pow(1. - vUv.y, 1.6) * f * f * .3; }' }), g); haz.renderOrder = 6; const f = r() * 6; mover((t) => { haz.rotation.y = t * 0.6 + f; }, g);
    });
  }

  // ---------- Cuevas: hongos gigantes, estalactitas y el techo ----------
  function hongos() {
    const TAPAS = ['#ff5f92', '#38d8c8', '#ffae42', '#9a78ff', '#5fe08a'];
    const forma = (c) => { const p = [[0.01, 9.4], [5, 8.9], [9.6, 6.8], [13, 3.2], [14.2, 0.2], [13.4, -0.7]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), l = [pintar(new THREE.LatheGeometry(p, 36), c)]; for (let i = 0; i < 18; i++) { const a = i * 2.4, k = 0.22 + 0.72 * Math.sqrt(i / 18), R = 13.4 * Math.sin(k * 1.45), h = 9.5 * Math.cos(k * 1.42); l.push(pintar(new THREE.SphereGeometry(0.7 + (i % 3) * 0.42, 10, 7).scale(1, 0.55, 1).translate(Math.cos(a) * R, h + 0.1, Math.sin(a) * R), '#fff4da')); } return juntar(l); };
    const tapas = TAPAS.map(forma), laminas = juntar(Array.from({ length: 40 }, (_, i) => pintar(new THREE.BoxGeometry(11.6, 1.3, 0.22).translate(7.4, -0.5, 0).rotateY(i / 40 * TAU), '#ffffff')).concat(pintar(new THREE.CylinderGeometry(13.4, 3, 0.5, 36).translate(0, 0.1, 0), '#8a7a6a')));
    const hojas = TAPAS.map((c) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(1.15) })), tallos = [];
    varias(26, 28, 84, 12, (o, i) => {
      const s = entre(0.7, 1.7), alto = entre(34, 62), g = grupo(o.x, o.y + entre(-4, 26), o.z, r() * TAU), curva = new THREE.CatmullRomCurve3([v3(entre(-7, 7), -alto, entre(-7, 7)), v3(entre(-4, 4), -alto * 0.55, entre(-4, 4)), v3(0, -9, 0), v3(0, 1, 0)]), c = TAPAS[i % 5];
      g.updateMatrix(); tallos.push(juntar([pintar(new THREE.TubeGeometry(curva, 18, 2.5 * s, 12), '#9a92c0'), pintar(new THREE.TorusGeometry(3.3 * s, 0.9 * s, 8, 22).rotateX(Math.PI / 2).translate(0, -6 * s, 0), '#cfc6e6')]).applyMatrix4(g.matrix)); const k = new THREE.Group(); k.scale.setScalar(s); g.add(k); malla(tapas[i % 5], lam({ emissive: c, emissiveIntensity: 0.22 }), k, true); malla(laminas, hojas[i % 5], k); const f = r() * 6; mover((t) => { k.scale.y = s * (1 + Math.sin(t * 1.1 + f) * 0.03); }, g);
    }, true);
    if (tallos.length) malla(juntar(tallos), lam(), esc, true); // todos los tallos juntos, porque no se mueven
    const arriba = Math.max(...mundo.ruta.map((p) => p.y)) + 105, cono = deforma(new THREE.ConeGeometry(1, 1, 9, 7).rotateX(Math.PI).translate(0, -0.5, 0), 0.12, 2.4), N = 170, puntas = new THREE.InstancedMesh(cono, new THREE.MeshLambertMaterial({ flatShading: true }), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(); puntas.frustumCulled = false;
    for (let i = 0; i < N; i++) { const p = elegir(mundo.ruta), a = r() * TAU, d = entre(0, 190), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, l = tramo(x, z) < 26 ? entre(12, 34) : entre(30, 105), w = l * entre(0.11, 0.2) + 1.5; puntas.setMatrixAt(i, m.compose(v3(x, arriba + 3, z), q.setFromAxisAngle(v3(0, 1, 0), r() * 6), v3(w, l, w))); puntas.setColorAt(i, new THREE.Color(elegir(['#54488a', '#443f7c', '#6a4f8c', '#3f5a88']))); } esc.add(puntas);
    const techo = malla(new THREE.PlaneGeometry(2600, 2600).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uCam: u.uCam, uNiebla: u.uNiebla, uT: u.uT }, side: THREE.DoubleSide, vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `varying vec3 vP; uniform vec3 uCam, uNiebla; uniform float uT; ${RUIDO} void main(){ float n = fbm(vP.xz * .03), g = abs(fbm(vP.xz * .011 + 4.) - .5); vec3 c = mix(vec3(.05, .04, .13), vec3(.13, .1, .26), n) + vec3(.1, .75, .7) * smoothstep(.02, 0., g) * .5; vec2 q = vP.xz / 9., o = floor(q); float h = hash2(o); c += vec3(.4, 1., .9) * step(.8, h) * smoothstep(.12, .02, length(fract(q) - .5 - (vec2(h, fract(h * 9.)) - .5) * .5)) * (.6 + .4 * sin(uT * 1.5 + h * 40.)); gl_FragColor = vec4(mix(uNiebla, c, exp(-distance(vP, uCam) * .0042)), 1.); }` })); techo.position.y = arriba; techo.frustumCulled = false; mover((t, cam) => { techo.position.x = cam.x; techo.position.z = cam.z; });
  }

  HACER();
  for (const g of grupos) { const suyos = mueven.filter((m) => m.g === g); vis.sumarGrupo(g, { mover: suyos.length ? (t) => suyos.forEach((m) => m.f(t, g.position, 0, true)) : null, cada: 2.9, muestras: 48, margen: suyos.length ? 4 : 0.5 }); }
  return { mover(t, cam, dt) { for (const { f, g, siempre } of mueven) { const ve = !g || g.visible; if (ve || siempre) f(t, cam, dt, ve); } } };
}
