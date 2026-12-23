// El personaje: cabeza grande, manos sueltas, contorno grueso y sombra plana. Se arma con las piezas del vestuario. Mira hacia -z.
import * as THREE from 'three';
import { PIELES, PELOS, TELAS, dibujarCara, dibujarNumero, sanear } from './aspecto.js';

// Dos tonos nada más: luz y sombra
const tonos = new THREE.DataTexture(new Uint8Array([120, 120, 255, 255]), 4, 1, THREE.RedFormat); tonos.needsUpdate = true;
function toon(o) {
  const m = new THREE.MeshToonMaterial({ gradientMap: tonos, ...o });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * .66 + diffuseColor.rgb * .14;\n#include <opaque_fragment>'); };
  return m;
}
const contorno = new THREE.MeshBasicMaterial({ color: '#17132b', side: THREE.BackSide });
contorno.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 esc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); transformed += normalize(normal) * .042 / esc;'); };

// Cinta que sigue a un punto (bufanda o estela)
export function cinta(esc, { n, largo, ancho, color, estela }) {
  const p = Array.from({ length: n }, () => new THREE.Vector3()), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  const c = new Float32Array(n * 8), col = new THREE.Color(color), ix = [];
  for (let i = 0; i < n; i++) { const a = estela ? (1 - i / (n - 1)) ** 1.6 : 1; c.set([col.r, col.g, col.b, a, col.r, col.g, col.b, a], i * 8); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4)); geo.setIndex(ix);
  const mat = estela
    ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
    : new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; esc.add(m);
  const t = new THREE.Vector3(), l = new THREE.Vector3(), v = new THREE.Vector3();
  return {
    m, reset: (o) => p.forEach((q) => q.copy(o)),
    mover(o, camPos, dt, reloj, fase = 0) {
      if (estela) { for (let i = n - 1; i > 0; i--) p[i].lerp(p[i - 1], 1 - Math.exp(-dt * 60)); p[0].copy(o); }
      else {
        p[0].copy(o);
        for (let i = 1; i < n; i++) {
          const q = p[i]; q.y -= dt * 2.2; q.x += Math.sin(reloj * 10 + i * 0.8 + fase) * dt * 1.8; q.y += Math.cos(reloj * 8 + i * 0.7 + fase) * dt * 1.3; q.z += Math.cos(reloj * 9 + i + fase) * dt * 1.8;
          t.copy(q).sub(p[i - 1]); const d = t.length(); if (d > largo) q.copy(p[i - 1]).addScaledVector(t, largo / d);
        }
      }
      const a = geo.attributes.position;
      for (let i = 0; i < n; i++) {
        t.copy(p[Math.max(0, i - 1)]).sub(p[Math.min(n - 1, i + 1)]); v.copy(camPos).sub(p[i]); l.crossVectors(t, v); const d = l.length();
        if (d > 1e-5) l.multiplyScalar(ancho * (estela ? 1 : 1 - i / n * 0.35) / d); else l.set(0, ancho, 0);
        a.setXYZ(i * 2, p[i].x + l.x, p[i].y + l.y, p[i].z + l.z); a.setXYZ(i * 2 + 1, p[i].x - l.x, p[i].y - l.y, p[i].z - l.z);
      }
      a.needsUpdate = true; if (!estela) geo.computeVertexNormals();
    },
  };
}

const PERFIL = [[0.001, -0.32], [0.33, -0.32], [0.345, -0.27], [0.315, -0.05], [0.265, 0.16], [0.21, 0.28], [0.12, 0.345], [0.001, 0.36]];
const radioEn = (y) => { for (let i = 1; i < PERFIL.length - 1; i++) { const [a, ya] = PERFIL[i], [b, yb] = PERFIL[i + 1]; if (y >= ya && y <= yb) return a + (b - a) * (y - ya) / (yb - ya); } return 0.3; };
const lathe = (l, ...o) => new THREE.LatheGeometry(l.map(([x, y]) => new THREE.Vector2(x, y)), ...o);

export function crearPersonaje(esc, { fantasma, aspecto } = {}) {
  const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo); esc.add(g);
  const matF = fantasma && new THREE.MeshBasicMaterial({ color: fantasma, transparent: true, opacity: 0.36 });
  const cabeza = new THREE.Group(), manos = [new THREE.Group(), new THREE.Group()], alas = [new THREE.Group(), new THREE.Group()];
  cabeza.position.y = 0.33; cuerpo.add(cabeza, ...manos);
  const pierna = (x) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, -0.3, 0); b.position.y = -0.2; a.add(b); cuerpo.add(a); return { a, b }; };
  const pI = pierna(-0.155), pD = pierna(0.155);
  manos.forEach((m, i) => m.position.set(i ? 0.56 : -0.56, -0.1, 0));

  const soga = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), matF || new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3cf').multiplyScalar(1.1) }));
  esc.add(soga);
  const bufanda = fantasma ? [] : [cinta(esc, { n: 13, largo: 0.19, ancho: 0.11, color: '#ffffff' })];
  const capa = fantasma ? [] : [cinta(esc, { n: 9, largo: 0.17, ancho: 0.34, color: '#ffffff' })];
  const colas = [...bufanda, ...capa];
  const estelas = fantasma ? [] : [-1, 1].map(() => cinta(esc, { n: 9, ancho: 0.05, color: new THREE.Color('#fff0d0').multiplyScalar(0.8), estela: true }));

  // ---------- Armado ----------
  let sueltos = [], conColas = [], visible = true;
  function vestir(aspecto) {
    const a = sanear(aspecto); sueltos.forEach((o) => { o.removeFromParent(); o.geometry?.dispose(); if (o.material && o.material !== contorno && o.material !== matF) { o.material.map?.dispose(); o.material.dispose(); } }); sueltos = [];
    const tela = (i) => TELAS[i], piel = PIELES[a.piel], pelo = PELOS[a.pelo], tono = tela(a.tono);
    const pieza = (padre, geo, c, x = 0, y = 0, z = 0, k = [1, 1, 1], sinBorde) => {
      const m = new THREE.Mesh(geo, matF || toon({ color: c })); m.position.set(x, y, z); m.scale.set(...k); padre.add(m); sueltos.push(m);
      if (!fantasma) { m.castShadow = true; if (!sinBorde) m.add(new THREE.Mesh(geo, contorno)); }
      return m;
    };
    const bola = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
    const calco = (padre, geo, w, h, pinta, k = [1, 1, 1]) => {
      if (fantasma) return; const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'));
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.Mesh(geo, toon({ map: t, transparent: true, depthWrite: false })); m.scale.set(...k); padre.add(m); sueltos.push(m); return m;
    };

    // Cuerpo
    const F = [1, 1, 0.84];
    pieza(cuerpo, lathe(PERFIL, 22), tela(a.remera), 0, 0, 0, F);
    pieza(cuerpo, lathe([[0.001, -0.42], [0.2, -0.42], [0.31, -0.36], [0.32, -0.24], [0.001, -0.22]], 20), tela(a.short), 0, 0, 0, F);
    const ys = [-0.2, -0.1, 0, 0.1, 0.2];
    for (const atras of [0, 1]) calco(cuerpo, lathe(ys.map((y) => [radioEn(y) + 0.012, y]), 12, (atras ? 0 : Math.PI) - 0.72, 1.44), 192, 192, (c) => dibujarNumero(c, a.numero, tela(a.remera)), F);
    for (const p of [pI, pD]) {
      pieza(p.a, new THREE.CylinderGeometry(0.15, 0.175, 0.24, 14), tela(a.short), 0, -0.1, 0);
      pieza(p.b, new THREE.CylinderGeometry(0.105, 0.085, 0.24, 12), piel, 0, -0.1, 0);
      pieza(p.b, bola(0.13, 16, 10), tela(a.zapas), 0, -0.22, -0.045, [0.92, 0.72, 1.4]);
    }
    manos.forEach((m) => pieza(m, bola(0.155), piel));

    // Cabeza
    const C = 0.4; pieza(cabeza, bola(0.42, 26, 20), piel, 0, C, 0);
    for (const s of [-1, 1]) pieza(cabeza, bola(0.09, 10, 8), piel, s * 0.42, C - 0.03, 0.02, [0.7, 1, 1]);
    const cara = calco(cabeza, new THREE.SphereGeometry(0.427, 28, 20, Math.PI * 1.5 - 1, 2, 0.8, 1.6), 320, 256, (c) => dibujarCara(c, a)); if (cara) cara.position.y = C;

    // Pelo
    const tapado = a.cabeza === 1 || a.cabeza === 6, casquete = (t = 1.72, giro = 0.5, r = 0.452) => { pieza(cabeza, new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, t), pelo, 0, C, 0).rotation.x = giro; };
    // Coloca algo sobre la cabeza: vuelta alrededor y altura, en radianes
    const sobre = (geo, vuelta, alto, r, k, c = pelo) => { const d = new THREE.Vector3(Math.sin(vuelta) * Math.cos(alto), Math.sin(alto), -Math.cos(vuelta) * Math.cos(alto)); const m = pieza(cabeza, geo, c, d.x * r, C + d.y * r, d.z * r, k); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); return m; };
    const mechon = (h = 0.26, r = 0.13) => new THREE.ConeGeometry(r, h, 9);
    const flequillo = () => { for (const [v, al, s] of [[-0.62, 0.52, 0.9], [-0.18, 0.62, 1.05], [0.32, 0.6, 1]]) sobre(bola(0.17, 12, 10), v, al, 0.4, [1.15 * s, 0.5, 0.75 * s]); };
    [
      () => {},
      () => { casquete(); if (!tapado) flequillo(); },
      () => { casquete(); if (!tapado) for (const [v, al] of [[0, 0.75], [0.7, 0.62], [-0.7, 0.62], [1.5, 0.75], [-1.5, 0.75], [0, 1.5], [2.4, 0.6], [-2.4, 0.6], [3.14, 0.95], [3.14, 0.2]]) sobre(mechon(0.34), v, al, 0.52); },
      () => { casquete(1.5, 0.12, 0.468); pieza(cabeza, bola(0.4, 20, 14), pelo, 0, C - 0.1, 0.11, [1.13, 0.86, 0.94]); },
      () => { casquete(); if (!tapado) flequillo(); pieza(cabeza, bola(0.4, 20, 14), pelo, 0, C - 0.24, 0.2, [1.06, 1.22, 0.62]); },
      () => { casquete(); if (!tapado) flequillo(); pieza(cabeza, bola(0.1, 12, 10), tono, 0, C + 0.12, 0.46); pieza(cabeza, new THREE.CapsuleGeometry(0.12, 0.3, 5, 12), pelo, 0, C - 0.06, 0.6).rotation.x = -0.35; },
      () => { casquete(); if (!tapado) { flequillo(); pieza(cabeza, bola(0.2), pelo, 0, C + 0.55, 0.12); } else pieza(cabeza, bola(0.15), pelo, 0, C - 0.14, 0.48); },
      () => { casquete(1.7, 0.45, 0.46); for (let i = 0; i < 20; i++) { const al = tapado ? 0.1 - (i % 3) * 0.2 : 1.45 - i * 0.078, v = i * 2.4; if (Math.cos(v) > 0.35 && al < 0.55) continue; sobre(bola(0.15, 12, 9), v, al, 0.45); } },
      () => { if (tapado) return casquete(); for (let i = 0; i < 6; i++) { const al = 0.75 + i * 0.36; sobre(mechon(0.42 - Math.abs(i - 2) * 0.03, 0.14), al > 1.57 ? Math.PI : 0, al > 1.57 ? Math.PI - al : al, 0.5); } },
    ][a.corte]();

    // Sombreros
    [
      () => {},
      () => { pieza(cabeza, new THREE.SphereGeometry(0.485, 26, 12, 0, Math.PI * 2, 0, 1.5), tono, 0, C + 0.05, 0.01).rotation.x = 0.1; pieza(cabeza, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 22), tono, 0, C + 0.13, -0.47, [1, 1, 0.95]).rotation.x = 0.12; pieza(cabeza, bola(0.055, 10, 8), tono, 0, C + 0.54, 0.06); },
      () => { pieza(cabeza, new THREE.TorusGeometry(0.455, 0.05, 8, 30), tono, 0, C + 0.13, 0.02, [1, 1, 1.4]).rotation.x = Math.PI / 2 + 0.22; },
      () => { for (const s of [-1, 1]) { sobre(new THREE.ConeGeometry(0.17, 0.32, 14), s * 1.5, 0.92, 0.55, [1, 1, 0.65], tono); sobre(new THREE.ConeGeometry(0.09, 0.2, 10), s * 1.38, 0.9, 0.56, [1, 1, 0.65], '#ff9fbf').children[0]?.removeFromParent(); } },
      () => { pieza(cabeza, new THREE.TorusGeometry(0.27, 0.05, 10, 30), '#ffd23f', 0, C + 0.68, 0).rotation.x = Math.PI / 2 + 0.12; },
      () => { pieza(cabeza, new THREE.CylinderGeometry(0.3, 0.27, 0.16, 20), '#ffc928', 0, C + 0.47, 0.03); for (let i = 0; i < 6; i++) pieza(cabeza, new THREE.ConeGeometry(0.09, 0.2, 8), '#ffc928', Math.sin(i * 1.047) * 0.24, C + 0.62, 0.03 + Math.cos(i * 1.047) * 0.24); pieza(cabeza, bola(0.05, 10, 8), tono, 0, C + 0.47, -0.27); },
      () => { pieza(cabeza, new THREE.SphereGeometry(0.505, 26, 14, 0, Math.PI * 2, 0, 1.62), tono, 0, C + 0.02, 0.01).rotation.x = 0.28; pieza(cabeza, new THREE.TorusGeometry(0.5, 0.035, 8, 24, 2.3), '#fff6e6', 0, C + 0.03, 0.02).rotation.set(0, Math.PI / 2, 0.75); },
    ][a.cabeza]();

    // Espalda
    alas.forEach((w) => { w.removeFromParent(); }); conColas = [];
    if (a.espalda === 1) { pieza(cuerpo, new THREE.TorusGeometry(0.19, 0.085, 10, 22), tono, 0, 0.33, 0).rotation.x = Math.PI / 2; conColas = bufanda; }
    if (a.espalda === 2) { pieza(cuerpo, new THREE.TorusGeometry(0.2, 0.055, 8, 22), tono, 0, 0.3, 0).rotation.x = Math.PI / 2; conColas = capa; }
    if (a.espalda === 3) alas.forEach((w, i) => { const s = i ? 1 : -1; w.position.set(s * 0.1, 0.12, 0.27); cuerpo.add(w); for (const [x, y, k, r] of [[0.3, 0.17, 1, 0.75], [0.31, 0, 0.85, 0.25], [0.25, -0.14, 0.62, -0.2]]) pieza(w, new THREE.CapsuleGeometry(0.1 * k, 0.32 * k, 5, 12), '#ffffff', s * x, y, 0, [1, 1, 0.5]).rotation.z = -s * (Math.PI / 2 - r); });
    if (a.espalda === 4) { pieza(cuerpo, new THREE.CapsuleGeometry(0.2, 0.16, 6, 16), tono, 0, 0.02, 0.32, [1.15, 1, 0.75]); pieza(cuerpo, new THREE.CapsuleGeometry(0.1, 0.12, 5, 12), tono, 0, -0.1, 0.46, [1.3, 0.8, 0.6]).rotation.z = Math.PI / 2; }
    for (const c of colas) { c.m.material.color.set(tono); c.m.material.emissive.set(tono); c.m.visible = visible && conColas.includes(c); }
  }
  vestir(aspecto);

  // ---------- Movimiento: cada pieza es un resorte que llega a su pose con un poco de rebote ----------
  const resortes = new Map();
  const ir = (v, eje, meta, dt, k = 170, c = 17) => {
    let r = resortes.get(v); if (!r) resortes.set(v, r = { x: 0, y: 0, z: 0 });
    for (let resto = Math.min(dt, 0.05); resto > 0; resto -= 0.008) { const h = Math.min(resto, 0.008); r[eje] += ((meta - v[eje]) * k - r[eje] * c) * h; v[eje] += r[eje] * h; }
  };
  const arriba = new THREE.Vector3(0, 1, 0), fr = new THREE.Vector3(0, 0, -1), der = new THREE.Vector3(1, 0, 0), atr = new THREE.Vector3(), base = new THREE.Matrix4(), qo = new THREE.Quaternion(), tmp = new THREE.Vector3(), agarre = new THREE.Vector3(), eje = new THREE.Vector3(0, 1, 0), frAntes = new THREE.Vector3(0, 0, -1);
  let fase = 0, vuelta = 0, ladeo = 0;
  const pose = (dt, o) => {
    for (const i of [0, 1]) { const h = i ? o.D : o.I; ir(manos[i].position, 'x', h[0], dt, 210, 19); ir(manos[i].position, 'y', h[1], dt, 210, 19); ir(manos[i].position, 'z', h[2], dt, 210, 19); }
    ir(pI.a.rotation, 'x', o.pI[0], dt); ir(pI.b.rotation, 'x', o.pI[1], dt); ir(pD.a.rotation, 'x', o.pD[0], dt); ir(pD.b.rotation, 'x', o.pD[1], dt);
    ir(pI.a.rotation, 'z', -(o.abre || 0), dt); ir(pD.a.rotation, 'z', o.abre || 0, dt); ir(cabeza.rotation, 'x', o.cab || 0, dt, 90, 12); ir(cabeza.rotation, 'z', o.lad || 0, dt, 90, 12);
  };

  function poner(p, vel, gancho, piso, dt, t, { dash = false, cam = null } = {}) {
    g.position.copy(p);
    const h = Math.hypot(vel.x, vel.z), v = vel.length();
    if (h > 1.5) fr.lerp(tmp.set(vel.x / h, 0, vel.z / h), 1 - Math.exp(-dt * 11)).normalize();
    const dobla = Math.max(-3, Math.min(3, (frAntes.z * fr.x - frAntes.x * fr.z) / Math.max(dt, 0.004))); frAntes.copy(fr);
    ladeo += ((piso ? 0.05 : 0.16) * dobla - ladeo) * (1 - Math.exp(-dt * 7));
    const meta = tmp;
    if (dash) meta.copy(vel).normalize().addScaledVector(fr, 0.05);
    else if (piso) meta.set(fr.x * Math.min(0.3, h * 0.02), 1, fr.z * Math.min(0.3, h * 0.02));
    else if (gancho) meta.copy(gancho).sub(p).normalize();
    else { const k = Math.min(0.9, v * 0.016); meta.set(fr.x * k, 1, fr.z * k); }
    if (!gancho) { atr.set(-fr.z, 0, fr.x); meta.addScaledVector(atr, -ladeo); }
    arriba.lerp(meta.normalize(), 1 - Math.exp(-dt * (dash ? 26 : 10))).normalize();
    der.crossVectors(fr, arriba).normalize(); atr.crossVectors(der, arriba).normalize();
    base.makeBasis(der, arriba, atr); g.quaternion.slerp(qo.setFromRotationMatrix(base), 1 - Math.exp(-dt * 18));
    if (gancho || piso) vuelta = 0; else if (vuelta > 0) vuelta = Math.max(0, vuelta - dt / 0.62);
    const s = vuelta * vuelta * (3 - 2 * vuelta); cuerpo.rotation.x = s * Math.PI * 2; cuerpo.position.y = 0;

    if (dash) pose(dt, { I: [-0.34, 1.02, -0.1], D: [0.34, 1.02, -0.1], pI: [-0.15, -0.1], pD: [0.05, -0.2], cab: 0.5 });
    else if (vuelta > 0.12) pose(dt, { I: [-0.4, -0.28, -0.34], D: [0.4, -0.28, -0.34], pI: [1.9, -2], pD: [1.75, -2], cab: -0.45 });
    else if (piso && h > 1) {
      fase += dt * (4 + h * 1.05); const a = Math.sin(fase), b = Math.cos(fase), k = Math.min(1, h / 9); cuerpo.position.y = Math.abs(b) * 0.1 * k;
      pose(dt, { I: [-0.5, 0.02 + Math.abs(a) * 0.1 * k, a * 0.42 * k], D: [0.5, 0.02 + Math.abs(a) * 0.1 * k, -a * 0.42 * k], pI: [a * 1.1 * k, -(0.2 + Math.max(0, -b) * 1.4) * k], pD: [-a * 1.1 * k, -(0.2 + Math.max(0, b) * 1.4) * k], cab: -0.06 });
    } else if (piso) { const r = Math.sin(t * 2.4); cuerpo.scale.y = 1 + r * 0.008; pose(dt, { I: [-0.56, -0.1 + r * 0.025, -0.02], D: [0.56, -0.1 + r * 0.025, -0.02], pI: [0, 0], pD: [0, 0], abre: 0.07, cab: r * 0.025, lad: Math.sin(t * 1.1) * 0.03 }); }
    else if (gancho) {
      const e = Math.max(-1, Math.min(1, vel.y / 24)); // las piernas acompañan el arco
      pose(dt, { D: [0.4, 1.05, -0.12], I: [-0.68, 0.02 + e * 0.12, 0.16 - e * 0.25], pI: [0.55 + e * 0.75, -0.7 - Math.max(0, -e) * 0.7], pD: [-0.25 + e * 0.7, -0.4 - Math.max(0, -e) * 0.9], abre: 0.08, lad: 0.16 });
    } else {
      const k = Math.sin(t * 7) * 0.05, cae = Math.max(0, Math.min(1, -vel.y / 22));
      pose(dt, { I: [-0.74, 0.12 + k + cae * 0.45, 0.06], D: [0.74, 0.12 - k + cae * 0.45, 0.06], pI: [0.95 - cae * 0.4, -1.1], pD: [-0.45, -0.7 - cae * 0.5], abre: 0.1 + cae * 0.12, cab: cae * -0.25 });
    }
    alas.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * (piso ? 3 : 13)) * (piso ? 0.12 : 0.45)); });
    g.updateMatrixWorld(true);
    soga.visible = !!gancho && g.visible;
    if (gancho) {
      manos[1].getWorldPosition(agarre); tmp.copy(gancho).sub(agarre); const l = tmp.length();
      soga.position.copy(agarre).addScaledVector(tmp, 0.5); soga.quaternion.setFromUnitVectors(eje, tmp.normalize()); soga.scale.set(0.05, l, 0.05);
    }
    if (cam) {
      conColas.forEach((c) => c.mover(cuerpo.localToWorld(agarre.set(0, c === capa[0] ? 0.26 : 0.32, 0.25)), cam, dt, t));
      estelas.forEach((c, i) => { (i ? pD : pI).b.getWorldPosition(agarre); c.mover(agarre, cam, dt, t); c.m.material.opacity = Math.max(0, Math.min(0.5, (v - 26) / 30)); c.m.visible = g.visible && v > 26; });
    }
  }
  return {
    g, poner, vestir, voltear: () => { vuelta = 1; },
    mirar(yaw) { fr.set(-Math.sin(yaw), 0, -Math.cos(yaw)); frAntes.copy(fr); ladeo = 0; vuelta = 0; },
    ver(s) { g.visible = visible = s; if (!s) soga.visible = false; colas.forEach((c) => (c.m.visible = s && conColas.includes(c))); if (!s) estelas.forEach((c) => (c.m.visible = false)); },
    reset(p) { colas.forEach((c) => c.reset(p)); estelas.forEach((c) => c.reset(p)); vuelta = 0; },
  };
}
