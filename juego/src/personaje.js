// El personaje: cabeza grande, manos sueltas, contorno grueso y sombra plana. Se arma con las piezas del vestuario. Mira hacia -z.
import * as THREE from 'three';
import { PIELES, PELOS, TELAS, dibujarCara, dibujarNumero, sanear } from './aspecto.js';
import { crearAdornos } from './adornos.js';

// Dos tonos nada más: luz y sombra
const tonos = new THREE.DataTexture(new Uint8Array([120, 120, 255, 255]), 4, 1, THREE.RedFormat); tonos.needsUpdate = true;
function toon(o) {
  const m = new THREE.MeshToonMaterial({ gradientMap: tonos, ...o });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * .66 + diffuseColor.rgb * .14;\n#include <opaque_fragment>'); };
  return m;
}
// El cuerpo entero es una sola malla: cada vértice sigue a una sola parte (skinIndex.x), así que alcanza con leer una matriz en vez de las cuatro de siempre
const articular = (m, extra) => { const antes = m.onBeforeCompile; m.onBeforeCompile = (s) => { antes.call(m, s); s.vertexShader = s.vertexShader.replace('#include <skinbase_vertex>', 'mat4 parte = getBoneMatrix(skinIndex.x);').replace('#include <skinnormal_vertex>', 'objectNormal = (parte * vec4(objectNormal, 0.)).xyz;').replace('#include <skinning_vertex>', 'transformed = (parte * vec4(transformed, 1.)).xyz;'); extra?.(s); }; return m; };
const contorno = articular(new THREE.MeshBasicMaterial({ color: '#17132b', side: THREE.BackSide }), (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 esc = vec3(length(parte[0].xyz), length(parte[1].xyz), length(parte[2].xyz)); transformed += normalize(normal) * .042 / esc;'); });

// Todas las piezas pintadas usan este material: el color va en los vértices
const pintura = articular(toon({ vertexColors: true })), sombraCuerpo = articular(new THREE.MeshDepthMaterial());
const ALCANCE = new THREE.Sphere(new THREE.Vector3(0, 0.25, 0), 2.4), quieta = THREE.Mesh.prototype.updateMatrixWorld;

// Las formas básicas se calculan una vez y se comparten: son lo que más demora al vestir a alguien
const formas = new Map();
const forma = (Tipo, ...a) => { let m = formas.get(Tipo); if (!m) formas.set(Tipo, m = new Map()); const k = a.join(); let g = m.get(k); if (!g) m.set(k, g = new Tipo(...a)); return g; };

// Estela de luz que sigue a un pie
function estela(esc, { n, ancho, color }) {
  const p = Array.from({ length: n }, () => new THREE.Vector3()), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  const c = new Float32Array(n * 8), col = new THREE.Color(color), ix = [];
  for (let i = 0; i < n; i++) { const a = (1 - i / (n - 1)) ** 1.6; c.set([col.r, col.g, col.b, a, col.r, col.g, col.b, a], i * 8); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4)); geo.setIndex(ix);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, fog: false })); m.frustumCulled = false; esc.add(m);
  const t = new THREE.Vector3(), l = new THREE.Vector3(), v = new THREE.Vector3();
  return {
    m, reset: (o) => p.forEach((q) => q.copy(o)),
    mover(o, camPos, dt) {
      for (let i = n - 1; i > 0; i--) p[i].lerp(p[i - 1], 1 - Math.exp(-dt * 60)); p[0].copy(o); if (!m.visible) return;
      const a = geo.attributes.position;
      for (let i = 0; i < n; i++) {
        t.copy(p[Math.max(0, i - 1)]).sub(p[Math.min(n - 1, i + 1)]); v.copy(camPos).sub(p[i]); l.crossVectors(t, v); const d = l.length(); if (d > 1e-5) l.multiplyScalar(ancho / d); else l.set(0, ancho, 0);
        a.setXYZ(i * 2, p[i].x + l.x, p[i].y + l.y, p[i].z + l.z); a.setXYZ(i * 2 + 1, p[i].x - l.x, p[i].y - l.y, p[i].z - l.z);
      }
      a.needsUpdate = true;
    },
  };
}

// Tela que cuelga de la espalda (bufanda o capa): una cadena de puntos con ancho propio, borde de tinta y la misma sombra plana del cuerpo
const TINTA = '#17132b', GRAFITO = '#2b2d3d', LONA = '#e3c28c';
function tela(esc, { n, largo, ancho, cols, curva, borde }) {
  const p = Array.from({ length: n }, () => new THREE.Vector3()), filas = n + 2, us = [-1, -1]; for (let i = 0; i <= cols; i++) us.push(-1 + i * 2 / cols); us.push(1, 1); // las puntas repetidas son el borde
  const C = us.length, geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(filas * C * 3), 3), col = new THREE.BufferAttribute(new Float32Array(filas * C * 3), 3), ix = [];
  for (let f = 0; f < filas - 1; f++) for (let c = 0; c < C - 1; c++) { const a = f * C + c; ix.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
  geo.setAttribute('position', pos); geo.setAttribute('color', col); geo.setIndex(ix);
  const m = new THREE.Mesh(geo, toon({ vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; m.castShadow = true; esc.add(m);
  const t = new THREE.Vector3(), l = new THREE.Vector3(), nor = new THREE.Vector3(), q = new THREE.Vector3(), der = new THREE.Vector3(), atras = new THREE.Vector3();
  // Hasta dónde llega la espalda, la cabeza y las piernas en cada altura: la tela no se mete adentro
  const espalda = (y) => (y > 1.2 || y < -0.85 ? 0 : y > 0.4 ? 0.47 : y > 0.2 ? 0.27 + (y - 0.2) : y > -0.3 ? 0.27 + (0.2 - y) * 0.16 : 0.35);
  return {
    m, reset: (o) => p.forEach((x) => x.copy(o)),
    pintar(c) { const a = new THREE.Color(c), b = new THREE.Color(TINTA); for (let f = 0; f < filas; f++) for (let k = 0; k < C; k++) (f >= n ? b : a).toArray(col.array, (f * C + k) * 3); for (let f = 0; f < filas; f++) for (const k of [1, C - 2]) b.toArray(col.array, (f * C + k) * 3); col.needsUpdate = true; },
    mover(o, cuerpo, dt, reloj, v) {
      const viento = 0.12 + Math.min(1, v / 14), e = cuerpo.matrixWorld.elements; der.set(e[0], e[1], e[2]).normalize(); atras.set(e[8], e[9], e[10]).normalize(); p[0].copy(o);
      for (let i = 1; i < n; i++) {
        const x = p[i]; x.y -= dt * 3; const s = Math.sin(reloj * 9 - i * 0.9) * dt * 1.5 * viento; x.addScaledVector(atras, s); x.addScaledVector(der, Math.cos(reloj * 7 - i * 0.7) * dt * 0.8 * viento);
        for (let k = 0; k < 2; k++) {
          t.copy(x).sub(p[i - 1]); const d = t.length(); if (d > largo) x.copy(p[i - 1]).addScaledVector(t, largo / d);
          q.copy(x); cuerpo.worldToLocal(q); const lim = espalda(q.y); if (q.z < lim && Math.abs(q.x) < 0.6) { q.z = lim; x.copy(cuerpo.localToWorld(q)); }
        }
      }
      if (!m.visible) return;
      for (let f = 0; f < filas; f++) {
        const i = Math.min(f, n - 1), a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], k = i / (n - 1);
        t.copy(b).sub(a); if (t.lengthSq() < 1e-8) t.set(0, -1, 0); t.normalize(); l.copy(der).addScaledVector(t, -der.dot(t)); if (l.lengthSq() < 1e-4) l.copy(atras); l.normalize(); nor.crossVectors(l, t).normalize(); // hacia el cuerpo o hacia afuera, según el sentido
        const haciaAtras = nor.dot(atras) < 0 ? -1 : 1, w = ancho(k);
        for (let c = 0; c < C; c++) {
          const u = us[c], fuera = c === 0 ? -borde : c === C - 1 ? borde : 0, onda = Math.sin(u * 2.6 + i * 0.8 - reloj * 8) * 0.045 * k * viento;
          q.copy(p[i]).addScaledVector(l, u * w + fuera).addScaledVector(nor, (onda - curva * u * u * w) * haciaAtras); if (f === filas - 1) q.addScaledVector(t, borde);
          pos.setXYZ(f * C + c, q.x, q.y, q.z);
        }
      }
      pos.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}

// El 6 y el 7 del gesto secreto: uno sobre cada mano, y copias que suben y se borran
let dosCifras = null;
function cifra(i) {
  dosCifras ||= ['6', '7'].map((n) => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '96px Chango, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.strokeStyle = TINTA; x.lineWidth = 20; x.strokeText(n, 64, 68); x.fillStyle = '#ffcb1f'; x.fillText(n, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dosCifras[i], transparent: true, depthWrite: false, fog: false })); s.renderOrder = 10; s.visible = false; return s;
}

const PERFIL = [[0.001, -0.32], [0.33, -0.32], [0.345, -0.27], [0.315, -0.05], [0.265, 0.16], [0.21, 0.28], [0.12, 0.345], [0.001, 0.36]];
const radioEn = (y) => { for (let i = 1; i < PERFIL.length - 1; i++) { const [a, ya] = PERFIL[i], [b, yb] = PERFIL[i + 1]; if (y >= ya && y <= yb) return a + (b - a) * (y - ya) / (yb - ya); } return 0.3; };
const lathe = (l, ...o) => new THREE.LatheGeometry(l.map(([x, y]) => new THREE.Vector2(x, y)), ...o);

const RITMO67 = 7.5;
export function crearPersonaje(esc, { fantasma, aspecto } = {}) {
  const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo); esc.add(g);
  const matF = fantasma && new THREE.MeshBasicMaterial({ color: fantasma, transparent: true, opacity: 0.36 });
  const cabeza = new THREE.Group(), manos = [new THREE.Group(), new THREE.Group()], alas = [new THREE.Group(), new THREE.Group()], helice = new THREE.Group();
  cabeza.position.y = 0.33; cuerpo.add(cabeza, ...manos);
  const pierna = (x) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, -0.3, 0); b.position.y = -0.2; a.add(b); cuerpo.add(a); return { a, b }; };
  const pI = pierna(-0.155), pD = pierna(0.155);
  manos.forEach((m, i) => m.position.set(i ? 0.56 : -0.56, -0.1, 0));

  const soga = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), matF || new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3cf').multiplyScalar(1.1) }));
  esc.add(soga); const adornos = fantasma ? null : crearAdornos(esc);
  const bufanda = fantasma ? [] : [tela(esc, { n: 9, largo: 0.105, ancho: (k) => 0.1 + k * 0.035, cols: 2, curva: 0.15, borde: 0.036 })];
  const capa = fantasma ? [] : [tela(esc, { n: 9, largo: 0.108, ancho: (k) => 0.2 + Math.sqrt(k) * 0.23, cols: 6, curva: 0.42, borde: 0.036 })];
  const colas = [...bufanda, ...capa];
  const estelas = fantasma ? [] : [-1, 1].map(() => estela(esc, { n: 9, ancho: 0.05, color: new THREE.Color('#fff0d0').multiplyScalar(0.8) }));

  // ---------- Armado ----------
  // Las partes que se mueven, y cómo está cada una respecto del cuerpo entero. Se calcula solo si se lo va a dibujar
  const partes = [cuerpo, cabeza, ...manos, pI.a, pD.a, pI.b, pD.b, ...alas, helice], deQuien = [0, 0, 0, 0, 0, 0, 4, 5, 0, 0, 1], rel = partes.map(() => new THREE.Matrix4()), huesos = fantasma ? null : new THREE.Skeleton(partes, rel);
  if (huesos) huesos.update = () => {
    const a = huesos.boneMatrices; partes.forEach((p, i) => { if (!i) rel[0].copy(cuerpo.matrix); else rel[i].multiplyMatrices(rel[deQuien[i]], p.matrix); rel[i].toArray(a, i * 16); });
    if (huesos.boneTexture) huesos.boneTexture.needsUpdate = true;
  };
  let sueltos = [], conColas = [], visible = true;
  function vestir(aspecto) {
    const a = sanear(aspecto); adornos?.vestir(a); sueltos.forEach((o) => { o.removeFromParent(); o.geometry?.dispose(); if (o.material && o.material !== contorno && o.material !== pintura && o.material !== matF) { o.material.map?.dispose(); o.material.dispose(); } }); sueltos = [];
    const color = (i) => TELAS[i], piel = PIELES[a.piel], pelo = PELOS[a.pelo], tono = color(a.tono), arriba = color(a.remera), claro = a.remera === 9 ? '#8b93a8' : '#fff6e6';
    const pieza = (padre, geo, c, x = 0, y = 0, z = 0, k = [1, 1, 1], sinBorde) => {
      const m = new THREE.Mesh(geo, matF || toon({ color: c })); m.position.set(x, y, z); m.scale.set(...k); padre.add(m); sueltos.push(m);
      if (!fantasma) { m.castShadow = true; if (!sinBorde) m.add(new THREE.Mesh(geo, contorno)); }
      return m;
    };
    const bola = (r, w = 18, h = 14) => forma(THREE.SphereGeometry, r, w, h);
    const calco = (padre, geo, w, h, pinta, k = [1, 1, 1]) => {
      if (fantasma) return; const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'));
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.Mesh(geo, toon({ map: t, transparent: true, depthWrite: false })); m.scale.set(...k); padre.add(m); sueltos.push(m); return m;
    };

    // Cuerpo
    const F = [1, 1, 0.84];
    pieza(cuerpo, lathe(PERFIL, 22), arriba, 0, 0, 0, F);
    pieza(cuerpo, lathe([[0.001, -0.42], [0.2, -0.42], [0.31, -0.36], [0.32, -0.24], [0.001, -0.22]], 20), color(a.short), 0, 0, 0, F);
    const ys = [-0.2, -0.1, 0, 0.1, 0.2];
    const vuelta = (alto, w, h, pinta, desde = 0, cuanto = Math.PI * 2) => calco(cuerpo, lathe(Array.from({ length: 7 }, (_, i) => { const y = -alto + i * alto / 3; return [radioEn(y) + 0.01, y]; }), 24, desde, cuanto), w, h, pinta, F);
    if (a.prenda === 1) vuelta(0.27, 8, 128, (c) => { c.fillStyle = claro; for (let i = 0; i < 4; i++) c.fillRect(0, 10 + i * 31, 8, 15); });
    if (a.prenda === 2) {
      pieza(cuerpo, forma(THREE.CapsuleGeometry, 0.075, 0.2, 5, 14), arriba, 0, -0.13, -0.262, [1, 1, 0.55]).rotation.z = Math.PI / 2;
      if (a.espalda !== 1) { pieza(cuerpo, forma(THREE.TorusGeometry, 0.17, 0.06, 8, 22), arriba, 0, 0.3, 0).rotation.x = Math.PI / 2; for (const s of [-1, 1]) pieza(cuerpo, forma(THREE.CapsuleGeometry, 0.014, 0.12, 3, 6), claro, s * 0.065, 0.16, -0.235, [1, 1, 1], true).rotation.x = 0.28; }
      if (a.espalda === 0 || a.espalda === 3) pieza(cuerpo, bola(0.21, 18, 12), arriba, 0, 0.25, 0.2, [1.12, 0.72, 0.72]).rotation.x = -0.35;
    }
    if (a.prenda === 3) {
      vuelta(0.3, 192, 192, (c) => { const p = (...l) => { c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); }; p([58, 0], [134, 0], [112, 192], [80, 192]); c.closePath(); c.fillStyle = claro; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 7; p([58, 0], [80, 192]); c.stroke(); p([134, 0], [112, 192]); c.stroke(); c.lineWidth = 6; c.lineCap = 'round'; p([22, 128], [50, 112]); c.stroke(); p([170, 128], [142, 112]); c.stroke(); }, Math.PI - 0.8, 1.6);
      pieza(cuerpo, forma(THREE.TorusGeometry, 0.325, 0.034, 8, 26), tono, 0, -0.27, 0, [1, 0.84, 1]).rotation.x = Math.PI / 2; if (a.espalda !== 1) pieza(cuerpo, forma(THREE.TorusGeometry, 0.17, 0.055, 8, 22), tono, 0, 0.3, 0).rotation.x = Math.PI / 2;
    }
    if (a.prenda === 0) for (const atras of [0, 1]) calco(cuerpo, lathe(ys.map((y) => [radioEn(y) + 0.012, y]), 12, (atras ? 0 : Math.PI) - 0.72, 1.44), 192, 192, (c) => dibujarNumero(c, a.numero, arriba), F);
    for (const p of [pI, pD]) {
      pieza(p.a, forma(THREE.CylinderGeometry, 0.15, 0.175, 0.24, 14), color(a.short), 0, -0.1, 0);
      pieza(p.b, forma(THREE.CylinderGeometry, 0.105, 0.085, 0.24, 12), piel, 0, -0.1, 0);
      pieza(p.b, bola(0.13, 16, 10), color(a.zapas), 0, -0.22, -0.045, [0.92, 0.72, 1.4]);
    }
    manos.forEach((m) => pieza(m, bola(0.155), piel));

    // Cabeza
    const C = 0.4; pieza(cabeza, bola(0.42, 26, 20), piel, 0, C, 0);
    for (const s of [-1, 1]) pieza(cabeza, bola(0.09, 10, 8), piel, s * 0.42, C - 0.03, 0.02, [0.7, 1, 1]);
    const cara = calco(cabeza, forma(THREE.SphereGeometry, 0.427, 28, 20, Math.PI * 1.5 - 1, 2, 0.8, 1.6), 320, 256, (c) => dibujarCara(c, a)); if (cara) cara.position.y = C;

    // Pelo
    const tapado = [1, 6, 9, 10, 12].includes(a.cabeza), casquete = (t = 1.72, giro = 0.5, r = 0.452) => { pieza(cabeza, forma(THREE.SphereGeometry, r, 26, 14, 0, Math.PI * 2, 0, t), pelo, 0, C, 0).rotation.x = giro; };
    // Coloca algo sobre la cabeza: vuelta alrededor y altura, en radianes
    const sobre = (geo, vuelta, alto, r, k, c = pelo) => { const d = new THREE.Vector3(Math.sin(vuelta) * Math.cos(alto), Math.sin(alto), -Math.cos(vuelta) * Math.cos(alto)); const m = pieza(cabeza, geo, c, d.x * r, C + d.y * r, d.z * r, k); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); return m; };
    const mechon = (h = 0.26, r = 0.13) => forma(THREE.ConeGeometry, r, h, 9);
    const flequillo = () => { for (const [v, al, s] of [[-0.62, 0.52, 0.9], [-0.18, 0.62, 1.05], [0.32, 0.6, 1]]) sobre(bola(0.17, 12, 10), v, al, 0.4, [1.15 * s, 0.5, 0.75 * s]); };
    [
      () => {},
      () => { casquete(); if (!tapado) flequillo(); },
      () => { casquete(); if (!tapado) for (const [v, al] of [[0, 0.75], [0.7, 0.62], [-0.7, 0.62], [1.5, 0.75], [-1.5, 0.75], [0, 1.5], [2.4, 0.6], [-2.4, 0.6], [3.14, 0.95], [3.14, 0.2]]) sobre(mechon(0.34), v, al, 0.52); },
      () => { casquete(1.5, 0.12, 0.468); pieza(cabeza, bola(0.4, 20, 14), pelo, 0, C - 0.1, 0.11, [1.13, 0.86, 0.94]); },
      () => { casquete(); if (!tapado) flequillo(); pieza(cabeza, bola(0.4, 20, 14), pelo, 0, C - 0.24, 0.2, [1.06, 1.22, 0.62]); },
      () => { casquete(); if (!tapado) flequillo(); pieza(cabeza, bola(0.1, 12, 10), tono, 0, C + 0.12, 0.46); pieza(cabeza, forma(THREE.CapsuleGeometry, 0.12, 0.3, 5, 12), pelo, 0, C - 0.06, 0.6).rotation.x = -0.35; },
      () => { casquete(); if (!tapado) { flequillo(); pieza(cabeza, bola(0.2), pelo, 0, C + 0.55, 0.12); } else pieza(cabeza, bola(0.15), pelo, 0, C - 0.14, 0.48); },
      () => { casquete(1.7, 0.45, 0.46); for (let i = 0; i < 20; i++) { const al = tapado ? 0.1 - (i % 3) * 0.2 : 1.45 - i * 0.078, v = i * 2.4; if (Math.cos(v) > 0.35 && al < 0.55) continue; sobre(bola(0.15, 12, 9), v, al, 0.45); } },
      () => { if (tapado) return casquete(); for (let i = 0; i < 6; i++) { const al = 0.75 + i * 0.36; sobre(mechon(0.42 - Math.abs(i - 2) * 0.03, 0.14), al > 1.57 ? Math.PI : 0, al > 1.57 ? Math.PI - al : al, 0.5); } },
    ][a.corte]();

    // Sombreros
    [
      () => {},
      () => { pieza(cabeza, forma(THREE.SphereGeometry, 0.485, 26, 12, 0, Math.PI * 2, 0, 1.5), tono, 0, C + 0.05, 0.01).rotation.x = 0.1; pieza(cabeza, forma(THREE.CylinderGeometry, 0.3, 0.3, 0.05, 22), tono, 0, C + 0.13, -0.47, [1, 1, 0.95]).rotation.x = 0.12; pieza(cabeza, bola(0.055, 10, 8), tono, 0, C + 0.54, 0.06); },
      () => { pieza(cabeza, forma(THREE.TorusGeometry, 0.455, 0.05, 8, 30), tono, 0, C + 0.13, 0.02, [1, 1, 1.4]).rotation.x = Math.PI / 2 + 0.22; },
      () => { for (const s of [-1, 1]) { sobre(forma(THREE.ConeGeometry, 0.17, 0.32, 14), s * 1.5, 0.92, 0.55, [1, 1, 0.65], tono); sobre(forma(THREE.ConeGeometry, 0.09, 0.2, 10), s * 1.38, 0.9, 0.56, [1, 1, 0.65], '#ff9fbf').children[0]?.removeFromParent(); } },
      () => { pieza(cabeza, forma(THREE.TorusGeometry, 0.27, 0.05, 10, 30), '#ffd23f', 0, C + 0.68, 0).rotation.x = Math.PI / 2 + 0.12; },
      () => { pieza(cabeza, forma(THREE.CylinderGeometry, 0.3, 0.27, 0.16, 20), '#ffc928', 0, C + 0.47, 0.03); for (let i = 0; i < 6; i++) pieza(cabeza, forma(THREE.ConeGeometry, 0.09, 0.2, 8), '#ffc928', Math.sin(i * 1.047) * 0.24, C + 0.62, 0.03 + Math.cos(i * 1.047) * 0.24); pieza(cabeza, bola(0.05, 10, 8), tono, 0, C + 0.47, -0.27); },
      () => { pieza(cabeza, forma(THREE.SphereGeometry, 0.505, 26, 14, 0, Math.PI * 2, 0, 1.62), tono, 0, C + 0.02, 0.01).rotation.x = 0.28; pieza(cabeza, forma(THREE.TorusGeometry, 0.5, 0.035, 8, 24, 2.3), '#fff6e6', 0, C + 0.03, 0.02).rotation.set(0, Math.PI / 2, 0.75); },
      // Los que se ganan con logros. en(): una pieza a tal altura sobre la cabeza, inclinada
      () => { const en = (geo, c, h, sinBorde) => { const m = pieza(cabeza, geo, c, 0.07 + Math.sin(0.14) * h, C + 0.38 + Math.cos(0.14) * h, 0.02, [1, 1, 1], sinBorde); m.rotation.z = -0.14; return m; }; en(lathe([[0.001, -0.02], [0.23, -0.02], [0.245, 0.01], [0.17, 0.19], [0.1, 0.36], [0.035, 0.52], [0.001, 0.56]], 24), tono, 0); for (const [h, r] of [[0.12, 0.202], [0.26, 0.146], [0.39, 0.092]]) en(forma(THREE.TorusGeometry, r, 0.024, 8, 24), '#fff6e6', h, true).rotation.set(Math.PI / 2, 0.14, 0); en(bola(0.085, 14, 10), '#ffd23f', 0.57); },
      () => { const w = a.corte === 7 ? 0.1 : 0; pieza(cabeza, forma(THREE.TorusGeometry, 0.5 + w, 0.045, 8, 26, Math.PI), GRAFITO, 0, C, 0.03); for (const s of [-1, 1]) { pieza(cabeza, bola(0.18), GRAFITO, s * (0.45 + w), C - 0.03, 0.03, [0.42, 1, 1]); pieza(cabeza, bola(0.14), tono, s * (0.52 + w), C - 0.03, 0.03, [0.42, 1, 1]); } }, // los rulos ocupan más
      () => { pieza(cabeza, forma(THREE.SphereGeometry, 0.485, 26, 12, 0, Math.PI * 2, 0, 1.62), tono, 0, C + 0.05, 0.01).rotation.x = 0.06; pieza(cabeza, forma(THREE.TorusGeometry, 0.478, 0.038, 8, 28), '#fff6e6', 0, C + 0.09, 0.01).rotation.x = Math.PI / 2 + 0.06; pieza(cabeza, forma(THREE.CapsuleGeometry, 0.034, 0.14, 4, 10), GRAFITO, 0, C + 0.6, 0.04); helice.position.set(0, C + 0.71, 0.04); cabeza.add(helice); for (const s of [-1, 1]) pieza(helice, forma(THREE.CapsuleGeometry, 0.085, 0.2, 5, 12), s < 0 ? '#ffd23f' : '#ef4030', s * 0.2, 0, 0, [1, 1, 0.26]).rotation.set(Math.PI / 2 + s * 0.35, 0, Math.PI / 2); pieza(helice, bola(0.055, 10, 8), '#fff6e6'); },
      () => { pieza(cabeza, bola(0.7, 28, 14), LONA, 0, C + 0.1, 0.01, [1, 0.13, 1.06]).rotation.x = 0.07; pieza(cabeza, forma(THREE.SphereGeometry, 0.475, 26, 14, 0, Math.PI * 2, 0, 1.75), LONA, 0, C + 0.12, 0.02, [1, 1.04, 1.04]); pieza(cabeza, forma(THREE.TorusGeometry, 0.476, 0.042, 8, 28), tono, 0, C + 0.21, 0.02, [1, 1.04, 1.35], true).rotation.x = Math.PI / 2 + 0.05; pieza(cabeza, bola(0.055, 10, 8), LONA, 0, C + 0.62, 0.02); },
      () => { // dos ramas de hojas en punta que salen de un moño, atrás, y se abren sobre la frente
        const hoja = lathe([[0.001, -0.11], [0.034, -0.075], [0.052, -0.015], [0.047, 0.04], [0.026, 0.1], [0.001, 0.145]], 10), w = { 2: 0.075, 7: 0.085 }[a.corte] || 0, eje = [0, 1, 2].map(() => new THREE.Vector3()), m4 = new THREE.Matrix4();
        const en = (geo, c, v, r, sube, k, sinBorde) => pieza(cabeza, geo, c, Math.sin(v) * (r + w), C + 0.21 + Math.cos(v) * 0.1 + sube, 0.02 - Math.cos(v) * (r + w), k, sinBorde);
        pieza(cabeza, forma(THREE.TorusGeometry, 0.468 + w, 0.02, 6, 34), '#2f7a43', 0, C + 0.21, 0.02).rotation.x = Math.PI / 2 + 0.21;
        for (const s of [-1, 1]) {
          for (let i = 0; i < 8; i++) for (const lado of i < 7 ? [-1, 1] : [0]) {
            const v = s * (2.86 - i * 0.345), alza = lado ? lado * 0.62 : 0.3, m = en(hoja, lado < 0 ? '#3f9a52' : lado ? '#74cc68' : '#8ddc74', v, 0.492, lado * 0.052, [1, 1, 0.42]), [X, Y, Z] = eje; m.scale.multiplyScalar(1.12 - i * 0.03);
            Z.set(Math.sin(v), 0, -Math.cos(v)); Y.set(-s * Math.cos(v) * Math.cos(alza), Math.sin(alza), -s * Math.sin(v) * Math.cos(alza)).addScaledVector(Z, 0.2).normalize(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); m.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
          }
          for (const v of [0.86, 1.6, 2.32]) en(bola(0.032, 10, 8), '#ffd23f', s * v, 0.545, 0, [1, 1, 1], true);
          const cinta = pieza(cabeza, forma(THREE.CapsuleGeometry, 0.042, 0.2, 4, 10), tono, s * 0.075, C - 0.03, 0.51 + w, [1, 1, 0.35]); cinta.rotation.set(0.16, 0, s * 0.3);
        }
        pieza(cabeza, bola(0.066, 12, 10), tono, 0, C + 0.11, 0.5 + w + (a.corte === 2 ? 0.05 : 0), [1.25, 0.85, 0.7]);
      },
      () => { const en = (geo, c, x, y, z, giro = 0, k, sinBorde) => { const m = pieza(cabeza, geo, c, x, C + y, z, k, sinBorde); m.rotation.z = giro; return m; }, alto = [[0.001, -0.14], [0.47, -0.14], [0.4, 0.08], [0.31, 0.26], [0.22, 0.42], [0.001, 0.46]]; en(bola(0.7, 28, 14), tono, 0, 0.19, 0.01, 0, [1, 0.09, 1.03]); en(lathe(alto, 24), tono, 0, 0.3, 0.03, -0.05); en(forma(THREE.CapsuleGeometry, 0.17, 0.12, 6, 16), tono, 0.09, 0.74, 0.04, -0.5); en(lathe([[0.001, -0.18], [0.155, -0.16], [0.125, -0.04], [0.08, 0.08], [0.036, 0.17], [0.001, 0.19]], 18), tono, 0.27, 0.87, 0.05, -1); en(forma(THREE.TorusGeometry, 0.44, 0.045, 8, 28), '#ffd23f', 0, 0.27, 0.03, 0, [1, 1, 1.15], true).rotation.x = Math.PI / 2; for (const [v, y, t] of [[0.35, 0.44, 0.06], [-0.45, 0.55, 0.046], [2.6, 0.46, 0.06], [-2.5, 0.58, 0.05], [1.7, 0.5, 0.05]]) { const r = 0.43 - (y - 0.3) * 0.5; en(bola(t, 10, 8), '#ffe27a', Math.sin(v) * r, y, 0.03 - Math.cos(v) * r, 0, [1, 1, 1], true); } },
    ][a.cabeza]();
    if (a.cabeza !== 9) helice.removeFromParent();

    // Espalda
    alas.forEach((w) => { w.removeFromParent(); }); conColas = [];
    if (a.espalda === 1) { pieza(cuerpo, forma(THREE.TorusGeometry, 0.19, 0.085, 10, 22), tono, 0, 0.33, 0).rotation.x = Math.PI / 2; conColas = bufanda; }
    if (a.espalda === 2) { pieza(cuerpo, forma(THREE.TorusGeometry, 0.2, 0.055, 8, 22), tono, 0, 0.3, 0).rotation.x = Math.PI / 2; conColas = capa; }
    if (a.espalda === 3) alas.forEach((w, i) => { const s = i ? 1 : -1; w.position.set(s * 0.1, 0.12, 0.27); cuerpo.add(w); for (const [x, y, k, r] of [[0.3, 0.17, 1, 0.75], [0.31, 0, 0.85, 0.25], [0.25, -0.14, 0.62, -0.2]]) pieza(w, forma(THREE.CapsuleGeometry, 0.1 * k, 0.32 * k, 5, 12), '#ffffff', s * x, y, 0, [1, 1, 0.5]).rotation.z = -s * (Math.PI / 2 - r); });
    if (a.espalda === 4) { pieza(cuerpo, forma(THREE.CapsuleGeometry, 0.2, 0.16, 6, 16), tono, 0, 0.02, 0.32, [1.15, 1, 0.75]); pieza(cuerpo, forma(THREE.CapsuleGeometry, 0.1, 0.12, 5, 12), tono, 0, -0.1, 0.46, [1.3, 0.8, 0.6]).rotation.z = Math.PI / 2; }
    if (a.espalda === 5) { const c = '#58a354'; pieza(cuerpo, forma(THREE.TorusGeometry, 0.315, 0.05, 8, 28), '#f0dca6', 0, 0, 0.215, [1, 1.12, 0.9]); pieza(cuerpo, bola(0.33, 22, 16), c, 0, 0, 0.21, [0.98, 1.1, 0.86]); for (const [x, y, z, r] of [[0, 0.02, 0.485, 0.1], ...[0, 1, 2, 3, 4, 5].map((i) => [Math.sin(i * 1.047) * 0.2, 0.02 + Math.cos(i * 1.047) * 0.225, 0.415, 0.078])]) pieza(cuerpo, bola(r, 10, 8), '#3b7f42', x, y, z, [1, 1, 0.42], true); }
    if (a.espalda === 6) { pieza(cuerpo, forma(THREE.CapsuleGeometry, 0.1, 0.12, 5, 12), GRAFITO, 0, 0.03, 0.27, [1.6, 1, 0.7]); for (const s of [-1, 1]) { pieza(cuerpo, forma(THREE.CylinderGeometry, 0.125, 0.125, 0.38, 16), '#d5dbe6', s * 0.15, 0.02, 0.38); pieza(cuerpo, forma(THREE.SphereGeometry, 0.125, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), tono, s * 0.15, 0.21, 0.38, [1, 1.35, 1]); pieza(cuerpo, forma(THREE.TorusGeometry, 0.125, 0.02, 6, 18), tono, s * 0.15, -0.06, 0.38, [1, 1, 1.4]).rotation.x = Math.PI / 2; pieza(cuerpo, bola(0.095, 14, 10), GRAFITO, s * 0.15, -0.19, 0.38, [1, 0.8, 1]); } }
    for (const c of colas) { c.pintar(tono); c.m.visible = visible && conColas.includes(c); }
    if (!fantasma) unir();
  }
  // Junta todas las piezas en una sola malla, y sus contornos en otra: se ve igual y la placa recibe muchos menos pedidos
  function unir() {
    const piezas = sueltos.filter((m) => m.parent && !m.material.map), v = new THREE.Vector3(), giro = new THREE.Matrix3(), m4 = new THREE.Matrix4();
    const juntar = (l, mat, borde) => {
      let nv = 0, ni = 0; for (const m of l) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = borde ? null : new Float32Array(nv * 3), parte = new Float32Array(nv), ix = new Uint16Array(ni); let b = 0, k = 0;
      for (const m of l) {
        const { position: P, normal: N } = m.geometry.attributes, I = m.geometry.index.array, n = P.count, c = m.material.color, quien = partes.indexOf(m.parent);
        if (borde) giro.setFromMatrix4(m4.makeRotationFromQuaternion(m.quaternion)); else giro.getNormalMatrix(m.matrix); // el contorno se corre según la forma sin estirar
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m.matrix).toArray(pos, (b + i) * 3); v.fromBufferAttribute(N, i); (borde ? v.applyMatrix3(giro) : v.applyNormalMatrix(giro)).toArray(nor, (b + i) * 3);
          if (col) c.toArray(col, (b + i) * 3); parte[b + i] = quien;
        }
        for (let i = 0; i < I.length; i++) ix[k++] = I[i] + b; b += n;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(parte, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const m = new THREE.SkinnedMesh(g, mat); m.skeleton = huesos; m.boundingSphere = ALCANCE; m.matrixAutoUpdate = false; m.updateMatrixWorld = quieta; m.geometry.boundingSphere = ALCANCE; cuerpo.parent.add(m); sueltos.push(m); return m;
    };
    for (const m of piezas) m.updateMatrix(); const lleno = juntar(piezas, pintura); lleno.castShadow = true; lleno.customDepthMaterial = sombraCuerpo; juntar(piezas.filter((m) => m.children.length), contorno, true);
    for (const m of piezas) { m.removeFromParent(); m.material.dispose(); }
    sueltos = sueltos.filter((m) => m.parent); for (const m of sueltos) { m.updateMatrix(); m.matrixAutoUpdate = false; }
  }
  vestir(aspecto);

  // ---------- Movimiento: cada pieza es un resorte que llega a su pose con un poco de rebote ----------
  const vels = new Float64Array(16);
  const ir = (n, x, meta, dt, k = 170, c = 17) => {
    let r = vels[n]; for (let resto = Math.min(dt, 0.05); resto > 0; resto -= 0.008) { const h = Math.min(resto, 0.008); r += ((meta - x) * k - r * c) * h; x += r * h; }
    vels[n] = r; return x;
  };
  const arriba = new THREE.Vector3(0, 1, 0), fr = new THREE.Vector3(0, 0, -1), der = new THREE.Vector3(1, 0, 0), atr = new THREE.Vector3(), base = new THREE.Matrix4(), qo = new THREE.Quaternion(), tmp = new THREE.Vector3(), agarre = new THREE.Vector3(), eje = new THREE.Vector3(0, 1, 0), frAntes = new THREE.Vector3(0, 0, -1);
  let fase = 0, vuelta = 0, ladeo = 0, gAntes = 0, tG = 0, meneo = 0, vira = 0;
  const pose = (dt, o) => {
    for (let i = 0; i < 2; i++) { const h = i ? o.D : o.I, p = manos[i].position, n = i * 3; p.set(ir(n, p.x, h[0], dt, 210, 19), ir(n + 1, p.y, h[1], dt, 210, 19), ir(n + 2, p.z, h[2], dt, 210, 19)); }
    const abre = o.abre || 0; let r = pI.a.rotation; r.set(ir(6, r.x, o.pI[0], dt), 0, ir(7, r.z, -abre, dt)); r = pD.a.rotation; r.set(ir(8, r.x, o.pD[0], dt), 0, ir(9, r.z, abre, dt));
    r = pI.b.rotation; r.x = ir(10, r.x, o.pI[1], dt); r = pD.b.rotation; r.x = ir(11, r.x, o.pD[1], dt); r = cabeza.rotation; r.set(ir(12, r.x, o.cab || 0, dt, 90, 12), 0, ir(13, r.z, o.lad || 0, dt, 90, 12));
  };

  // Animaciones elegidas por el jugador. Cada una da su pose, y cuánto salta, se menea y gira el cuerpo
  const baila = [null,
    (t, dt) => { const r = Math.sin(t * 11); pose(dt, { I: [-0.56, -0.1, 0], D: [0.6 + r * 0.2, 0.92 - Math.abs(r) * 0.05, -0.18], pI: [0, 0], pD: [0, 0], abre: 0.09, cab: 0.05, lad: -0.14 }); return [0, r * 0.03, 0]; },
    (t, dt) => { const f = t * 7.3, k = (1 - Math.cos(f)) / 2, x = 0.36 + Math.sin(Math.PI * k) * 0.42, y = -0.24 + k * 1.34; pose(dt, { I: [-x, y, -0.1], D: [x, y, -0.1], pI: [0.08, -0.15], pD: [0.08, -0.15], abre: 0.03 + k * 0.52, cab: 0.04 }); return [Math.abs(Math.sin(f)) * 0.17, 0, 0]; },
    (t, dt) => {
      const b = t * 6.5, s = Math.sin(b), rueda = t % 3.87 > 1.93, c2 = Math.cos(b * 1.5), s2 = Math.sin(b * 1.5);
      pose(dt, { I: rueda ? [-0.24, 0.16 + s2 * 0.2, -0.46 + c2 * 0.14] : [-0.56, 0.3 + s * 0.62, -0.22], D: rueda ? [0.24, 0.16 - s2 * 0.2, -0.46 - c2 * 0.14] : [0.56, 0.3 - s * 0.62, -0.22], pI: [Math.max(0, s) * 0.95, -Math.max(0, s) * 1.25], pD: [Math.max(0, -s) * 0.95, -Math.max(0, -s) * 1.25], abre: 0.14, cab: Math.abs(s) * 0.1, lad: s * 0.2 });
      return [Math.abs(s) * 0.07, s * 0.15, Math.sin(b / 2) * 0.55];
    },
    (t, dt) => { const s = Math.abs(Math.sin(t * 6.4)), r = Math.sin(t * 17) * 0.07; pose(dt, { I: [-0.4 + r, 1.06, -0.12], D: [0.4 + r, 1.06, -0.12], pI: [s * 0.5, -s * 1.1], pD: [s * 0.3, -s * 0.9], abre: 0.14, cab: 0.24 }); return [s * 0.3, 0, 0]; },
    // 67: las palmas hacia arriba suben y bajan, una por vez
    (t, dt) => { const s = Math.sin(t * RITMO67); pose(dt, { I: [-0.68, 0.06 + s * 0.27, -0.36], D: [0.68, 0.06 - s * 0.27, -0.36], pI: [0.06, -0.12], pD: [0.06, -0.12], abre: 0.12, cab: 0.03, lad: -s * 0.13 }); return [Math.abs(s) * 0.03, -s * 0.07, 0]; },
  ];
  // Las cifras se leen 6 y 7 desde donde mira la cámara, así que cambian de mano si se la ve de frente
  let cifras = null, cruzadas = false;
  function numerar(cam, empieza) {
    if (!cifras) { cifras = [0, 1].map((i) => [0, 1, 2].map(() => { const s = cifra(i); esc.add(s); return s; })); }
    tmp.copy(g.position).sub(cam); const lado = (tmp.z * der.x - tmp.x * der.z) / (Math.hypot(tmp.x, tmp.z) || 1); if (empieza || Math.abs(lado) > 0.35) cruzadas = lado > 0;
    const entra = Math.min(1, tG / 0.18);
    cifras.forEach((l, i) => {
      const m = cruzadas ? 1 - i : i; manos[m].getWorldPosition(agarre); agarre.y += 0.42; agarre.addScaledVector(der, m ? 0.16 : -0.16); const ciclo = tG * RITMO67 / (Math.PI * 2) - (m ? 0.75 : 0.25), n = Math.floor(ciclo); // la mano llega arriba en cada entero
      l.forEach((s, k) => {
        s.visible = g.visible; if (!k) { s.position.copy(agarre); s.scale.setScalar(0.62 * entra); return; }
        const f = (ciclo - n + k - 1) / 2; s.visible &&= n - k + 1 >= 0; s.position.copy(agarre); s.position.y = g.position.y + 0.85 + f * 1.2; s.material.opacity = (1 - f) * 0.85; s.scale.setScalar(0.42 - f * 0.14);
      });
    });
  }
  const sinCifras = () => cifras?.forEach((l) => l.forEach((s) => (s.visible = false)));

  function poner(p, vel, gancho, piso, dt, t, { dash = false, cam = null, gesto = 0, viento = null } = {}) {
    g.position.copy(p); if (gesto !== gAntes) { gAntes = gesto; tG = 0; if (gesto) vuelta = 0; } tG += dt; const actua = !dash && !gancho && baila[gesto];
    const h = Math.hypot(vel.x, vel.z), v = vel.length();
    if (h > 1.5) fr.lerp(tmp.set(vel.x / h, 0, vel.z / h), 1 - Math.exp(-dt * 11)).normalize();
    const dobla = Math.max(-3, Math.min(3, (frAntes.z * fr.x - frAntes.x * fr.z) / Math.max(dt, 0.004))); frAntes.copy(fr);
    ladeo += ((piso ? 0.05 : 0.16) * dobla - ladeo) * (1 - Math.exp(-dt * 7));
    const meta = tmp;
    if (actua) meta.set(0, 1, 0);
    else if (dash) meta.copy(vel).normalize().addScaledVector(fr, 0.05);
    else if (piso) meta.set(fr.x * Math.min(0.3, h * 0.02), 1, fr.z * Math.min(0.3, h * 0.02));
    else if (gancho) meta.copy(gancho).sub(p).normalize();
    else { const k = Math.min(0.9, v * 0.016); meta.set(fr.x * k, 1, fr.z * k); }
    if (!gancho && !actua) { atr.set(-fr.z, 0, fr.x); meta.addScaledVector(atr, -ladeo); }
    arriba.lerp(meta.normalize(), 1 - Math.exp(-dt * (dash ? 26 : 10))).normalize();
    der.crossVectors(fr, arriba).normalize(); atr.crossVectors(der, arriba).normalize();
    base.makeBasis(der, arriba, atr); g.quaternion.slerp(qo.setFromRotationMatrix(base), 1 - Math.exp(-dt * 18));
    if (gancho || piso) vuelta = 0; else if (vuelta > 0) vuelta = Math.max(0, vuelta - dt / 0.62);
    const s = vuelta * vuelta * (3 - 2 * vuelta); cuerpo.rotation.x = s * Math.PI * 2; cuerpo.position.y = 0;
    let metaM = 0, metaV = 0;

    if (actua) { const [y, m, v] = actua(tG, dt); cuerpo.position.y = y; metaM = m; metaV = v; }
    else if (dash) pose(dt, { I: [-0.34, 1.02, -0.1], D: [0.34, 1.02, -0.1], pI: [-0.15, -0.1], pD: [0.05, -0.2], cab: 0.5 });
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
    const suave = 1 - Math.exp(-dt * 12); meneo += (metaM - meneo) * suave; vira += (metaV - vira) * suave; cuerpo.rotation.z = meneo; cuerpo.rotation.y = vira;
    alas.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * (piso ? 3 : 13)) * (piso ? 0.12 : 0.45)); });
    if (helice.parent) helice.rotation.y = (helice.rotation.y + dt * (3 + Math.min(40, v) * 0.7)) % (Math.PI * 2);
    g.updateMatrixWorld(true);
    soga.visible = !!gancho && g.visible && !adornos?.hilo;
    if (gancho && adornos?.hilo) adornos.tender(manos[1].getWorldPosition(agarre), g.visible ? gancho : null, t);
    else if (gancho) {
      manos[1].getWorldPosition(agarre); tmp.copy(gancho).sub(agarre); const l = tmp.length();
      soga.position.copy(agarre).addScaledVector(tmp, 0.5); soga.quaternion.setFromUnitVectors(eje, tmp.normalize()); soga.scale.set(0.05, l, 0.05);
    }
    if (actua && gesto === 5 && cam) numerar(cam, tG <= dt); else if (cifras) sinCifras();
    if (!gancho) adornos?.tender(null, null, t);
    if (cam) {
      adornos?.mover(g.position, cuerpo.localToWorld(agarre.set(0, 0.02, 0.3)), cam, dt, t, vel, g.visible, viento, dash);
      conColas.forEach((c) => c.mover(cuerpo.localToWorld(c === capa[0] ? agarre.set(0, 0.29, 0.25) : agarre.set(-0.1, 0.31, 0.27)), cuerpo, dt, t, v));
      estelas.forEach((c, i) => { (i ? pD : pI).b.getWorldPosition(agarre); c.m.material.opacity = Math.max(0, Math.min(0.5, (v - 26) / 30)); c.m.visible = g.visible && v > 26 && !adornos?.estela; c.mover(agarre, cam, dt); });
    }
  }
  return {
    g, poner, vestir, voltear: () => { vuelta = 1; },
    mirar(yaw) { fr.set(-Math.sin(yaw), 0, -Math.cos(yaw)); frAntes.copy(fr); ladeo = 0; vuelta = 0; },
    ver(s) { g.visible = visible = s; if (!s) { soga.visible = false; sinCifras(); adornos?.apagar(); } colas.forEach((c) => (c.m.visible = s && conColas.includes(c))); if (!s) estelas.forEach((c) => (c.m.visible = false)); },
    reset(p) { colas.forEach((c) => c.reset(p)); estelas.forEach((c) => c.reset(p)); adornos?.reset(p); vuelta = 0; },
  };
}
