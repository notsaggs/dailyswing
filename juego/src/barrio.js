// Todo lo que rodea al jugador: luz, cielo, nubes, barrio flotante, globos y aros.
import * as THREE from 'three';
import { mergeGeometries } from 'three'; // viene en el mismo archivo: herramientas/preparar.mjs
import { azar } from './mapa.js';
import { P } from './sim.js';
import { crearEfectos } from './efectos.js';
import { crearNubes, RUIDO } from './nubes.js';
import { crearVisibles, PARTES_CASA } from './visible.js';
import { ESTILOS, crearPlanta } from './estilos.js';
import { ESTILOS_NUEVOS, crearPlantaNueva } from './estilos-nuevos.js';
import { crearMecanismos } from './mecanismos.js';
import { crearDecorado } from './decorado.js';
import { crearBarreras } from './barreras.js';
import { crearAutomatico } from './calidad.js';
import { pantalla } from './pantalla.js';
import { T } from './idioma.js';

// antes: la escena anterior, ya soltada, cuando se cambia de mapa sin recargar la página
export function crearEscena(mundo, lienzo, antes) {
  const r = azar(mundo.semilla + 'deco'), entre = (a, b) => a + (b - a) * r(), elegir = (l) => l[Math.floor(r() * l.length)];
  const E = ESTILOS[mundo.tema] || ESTILOS_NUEVOS[mundo.tema], L = elegir(E.luces), F = elegir(E.familias), HOJAS = E.hojas, noche = !!E.oscuro, col = (h) => new THREE.Color(h), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const giro = r() * 1.2 - 0.6, dirSol = v3(Math.sin(giro) * 0.8, L.altura, -Math.cos(giro) * 0.8).normalize(); // hacia adelante, para el contraluz

  const render = antes?.render ?? new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' }); render.debug.checkShaderErrors = false; // revisarlos frena el primer uso de cada uno
  render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap; render.info.autoReset = false;
  const esc = new THREE.Scene(), cam = antes?.cam ?? new THREE.PerspectiveCamera(70, 1, 0.3, 1700);
  const niebla = col(L.bajo).lerp(col(L.medio), 0.45); esc.fog = new THREE.FogExp2(niebla, E.niebla || 0.0026);
  esc.add(new THREE.HemisphereLight(col(L.sombra).lerp(col('#ffffff'), 0.45), col(L.bajo).multiplyScalar(0.75), noche ? 2.6 : 2.1));
  const sol = new THREE.DirectionalLight(L.sol, noche ? 2.6 : 4.3); esc.add(sol, sol.target);
  const relleno = new THREE.DirectionalLight(col(L.sombra).lerp(col('#ffffff'), 0.3), 0.75); relleno.position.set(-dirSol.x, 0.5, -dirSol.z); esc.add(relleno);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.35;
  Object.assign(sol.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 420 }); sol.shadow.camera.layers.enable(1);
  const u = { uT: { value: 0 }, uCam: { value: cam.position }, uAlto: { value: col(L.alto) }, uMedio: { value: col(L.medio) }, uBajo: { value: col(L.bajo) }, uSol: { value: col(L.sol) }, uDir: { value: dirSol }, uNube: { value: col(L.nube) }, uSombra: { value: col(L.sombra) }, uNiebla: { value: niebla } };
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), Y = v3(0, 1, 0);
  const matriz = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(v3(x, y, z), q0.setFromAxisAngle(Y, ry), v3(sx, sy, sz));

  // Cielo pintado, con nubes altas y sol
  const domo = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 24), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uAlto, uMedio, uBajo, uSol, uDir, uNube, uNiebla; uniform float uT; ${RUIDO}
      void main(){ vec3 d = normalize(vP); float h = d.y, s = max(dot(d, uDir), 0.);
        vec3 c = mix(uBajo, uMedio, smoothstep(-.02, .22, h)); c = mix(c, uAlto, smoothstep(.12, .7, h)); c = mix(uNiebla, c, smoothstep(-.03, .07, h));
        c += uSol * (pow(s, 6.) * .28 + pow(s, 60.) * .5) * ${noche ? '.45' : '1.'};
        ${noche && E.cielo !== 'liso' ? 'if (h > .03) { vec3 g = floor(d * 190.); float e = hash2(g.xy + g.z * 17.3); vec3 q = fract(d * 190.) - .5; c += vec3(.9, .95, 1.2) * step(.9965, e) * smoothstep(.45, .1, length(q)) * (.7 + .5 * sin(uT * 2. + e * 9000.)) * smoothstep(.03, .3, h) * 1.6; }' : ''}
        if (h > ${E.cielo === 'liso' ? '9.' : '.02'}) { // cirros finos, estirados por el viento
          vec2 p = d.xz / (h + .16); p = vec2(p.x * .8 + p.y * .6, (p.y * .8 - p.x * .6) * 2.6); p += (fbm(p * .7) - .5) * 1.6;
          float n = fbm(p * 1.1 + uT * .005), m = smoothstep(.5, .85, n) * smoothstep(.03, .25, h);
          c = mix(c, uNube * 1.08 + uSol * pow(s, 4.) * .6, m * .6); }
        ${E.cielo === 'liso' ? '//' : ''} c += uSol * smoothstep(${noche ? '.9965, .9969' : '.9982, .9988'}, s) * ${noche ? '(1.9 - .5 * fbm(d.xy * 40.))' : '9.'};
        gl_FragColor = vec4(c, 1.); }`,
  }));
  domo.frustumCulled = false; domo.renderOrder = 9; // al final de lo opaco: solo se pinta donde se ve
  esc.add(domo);
  const nubes = crearNubes(esc, mundo, u, r, E);

  const pintar = (geo, c) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, k = col(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const lam = (o = {}) => new THREE.MeshLambertMaterial(o);
  let vis = null; const muchas = (...o) => vis.sumar(...o);
  const deforma = (geo, k, f = 1.7) => { const p = geo.attributes.position, v = v3(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + k * (Math.sin(v.x * 3.1 * f + 1) * Math.sin(v.y * 2.7 * f + 2) * Math.sin(v.z * 3.3 * f + 3)); p.setXYZ(i, v.x * n, v.y * n, v.z * n); } geo.computeVertexNormals(); return geo; };

  // ---------- Casas ----------
  const casas = mundo.cajas.map((c) => ({ ...c }));
  for (let i = 0; i < 130; i++) {
    const p = elegir(mundo.ruta), a = r() * 6.283, d = entre(70, 260), c = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, y: p.y + entre(-40, 20), hx: entre(5, 11), hy: entre(8, 22), hz: entre(5, 11), tipo: 'fondo' };
    if (mundo.ruta.every((q) => Math.hypot(q.x - c.x, q.z - c.z) > 58) && casas.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 24)) casas.push(c);
  }
  const N = casas.length, tam = new Float32Array(N * 3), c1 = tam.slice(), c2 = tam.slice(), sem = new Float32Array(N * 2);
  casas.forEach((c, i) => { tam.set([c.hx, c.hy, c.hz], i * 3); sem.set([r() * 40, c.tipo === 'terraza' || c.tipo === 'salida' ? 1 : 0], i * 2); const a = elegir(F); let b; do b = elegir(E.neon || F); while (b === a); col(a).toArray(c1, i * 3); col(b).toArray(c2, i * 3); });
  vis = crearVisibles(esc, casas); const de = (i, parte) => i * PARTES_CASA + parte;
  const matCasa = lam();
  matCasa.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec3 aTam, aC1, aC2; attribute vec2 aSem; varying vec3 vL; flat varying vec3 vCara, vC1, vC2, vTam; flat varying vec2 vS;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position * aTam * 2.; vCara = normal; vTam = aTam; vC1 = aC1; vC2 = aC2; vS = aSem;');
    s.fragmentShader = `varying vec3 vL; flat varying vec3 vCara, vC1, vC2, vTam; flat varying vec2 vS; ${RUIDO}
      float az(float a){ return fract(sin(a * 12.9898 + vS.x) * 43758.5453); }\n` + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 c; float dd = length(vViewPosition), cerca = 1. - smoothstep(35., 110., dd);
      if (vCara.y > .5) { ${E.techo} } else if (vCara.y < -.5) c = vec3(.2, .13, .12); else { ${E.pared} }
      diffuseColor.rgb = c;`);
  };
  muchas(new THREE.BoxGeometry(1, 1, 1), matCasa, casas.map((c, i) => ({ g: de(i, 6), m: matriz(c.x, c.y, c.z, 0, c.hx * 2, c.hy * 2, c.hz * 2) })), { aire: 0, extra: { aTam: { datos: tam, k: 3 }, aC1: { datos: c1, k: 3 }, aC2: { datos: c2, k: 3 }, aSem: { datos: sem, k: 2 } } });

  // Isla de tierra y pasto debajo de cada casa
  const isla = new THREE.CylinderGeometry(1, 1, 1, 14, 6), pI = isla.attributes.position, cI = new Float32Array(pI.count * 3);
  for (let i = 0; i < pI.count; i++) {
    const t = 0.5 - pI.getY(i), a = Math.atan2(pI.getZ(i), pI.getX(i)), cuadro = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), rr = Math.hypot(pI.getX(i), pI.getZ(i));
    const k = rr * (t < 0.02 ? 1 : Math.max(0, 1 - t) ** 0.75 * (1 + 0.16 * Math.sin(a * 5 + t * 9)) + 0.03) * (1 + (cuadro - 1) * 0.75 * (1 - t));
    pI.setXYZ(i, Math.cos(a) * k, pI.getY(i), Math.sin(a) * k); col(E.isla[t < 0.02 ? 0 : t < 0.2 ? 1 : t < 0.55 ? 2 : 3]).toArray(cI, i * 3);
  }
  isla.setAttribute('color', new THREE.BufferAttribute(cI, 3)); isla.computeVertexNormals();
  muchas(isla, lam({ vertexColors: true, flatShading: true }), casas.map((c, i) => { const h = Math.min(c.hx, c.hz) * entre(1.5, 2.6); return { g: de(i, 5), m: matriz(c.x, c.y - c.hy + 0.5 - h / 2, c.z, 0, c.hx * 1.24, h, c.hz * 1.24) }; }));

  // ---------- Detalles sobre las casas ----------
  const caj = (w, h, d, x, y, z, c) => pintar(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const hojaG = (s, x, y, z, c, fino = 1) => pintar(deforma(new THREE.IcosahedronGeometry(s, fino), 0.2).translate(x, y, z), c);
  const barrotes = Array.from({ length: 8 }, (_, i) => caj(0.05, 0.85, 0.05, -1.12 + i * 0.32, 0.5, 1.08, '#3a2f45'));
  const balconDe = (fino) => mergeGeometries([caj(2.5, 0.16, 1.2, 0, 0, 0.58, '#f3dfc2'), caj(2.5, 0.07, 0.07, 0, 0.95, 1.08, '#3a2f45'), caj(0.06, 0.07, 1.1, -1.18, 0.95, 0.55, '#3a2f45'), caj(0.06, 0.07, 1.1, 1.18, 0.95, 0.55, '#3a2f45'), ...barrotes,
    caj(1.5, 0.26, 0.28, 0, 0.2, 1.28, '#c25f3c'), hojaG(0.28, -0.5, 0.45, 1.3, '#5f9a4a', fino), hojaG(0.32, 0, 0.48, 1.32, '#6fae52', fino), hojaG(0.27, 0.5, 0.44, 1.3, '#5f9a4a', fino), hojaG(0.12, -0.25, 0.68, 1.42, '#ff7d8f', fino), hojaG(0.12, 0.3, 0.66, 1.44, '#ffd0dc', fino)]);
  const toldo = mergeGeometries(Array.from({ length: 6 }, (_, i) => pintar(new THREE.BoxGeometry(0.42, 0.07, 1.3).rotateX(0.55).translate(-1.05 + i * 0.42, 0, 0.55), i % 2 ? '#ffffff' : '#8a8a8a')));
  const balcones = [], toldos = [], tanques = [], troncos = [], copas = [], matas = [], techos = [], capas = [], aleros = [], carteles = [], tropa = E.balcones || E.toldos || E.carteles, planta = ESTILOS[mundo.tema] ? crearPlanta(E.planta, pintar, deforma) : crearPlantaNueva(E.planta, pintar);
  const arbol = (g, x, y, z, s, c) => { const a = r() * 6.28; troncos.push({ g, m: matriz(x, y + 0.9 * s, z, a, s) }); copas.push({ g, c, m: matriz(x, y + 2.7 * s, z, a, s * entre(0.9, 1.15)) }); };
  for (const [ic, c] of casas.entries()) {
    const top = c.y + c.hy, verde = c.tipo === 'terraza' || c.tipo === 'salida';
    if (!verde && E.aleros) { const k = elegir(E.aleros); for (let y = top - 0.55; y > c.y - c.hy + 3; y -= 5) aleros.push({ g: de(ic, 6), c: k, m: matriz(c.x, y, c.z, 0, c.hx + 1.25, 1, c.hz + 1.25) }); }
    if (!verde && tropa) for (const [lx, sg] of [[false, 1], [false, -1], [true, 1], [true, -1]]) {
      const w = lx ? c.hz : c.hx, n = Math.floor(2 * w / 3.9), an = 2 * w / n, pisos = Math.floor((c.hy * 2 - 4.6) / 4.4);
      for (let p = 0; p < pisos; p++) for (let id = 0; id < n; id++) {
        const k = r(); if (k > (c.tipo === 'fondo' ? 0.1 : Math.max(E.toldos, E.balcones, E.carteles || 0))) continue;
        const s = (id + 0.5) * an - w, y = top - p * 4.4, ry = lx ? sg * Math.PI / 2 : sg > 0 ? 0 : Math.PI, f = sg * (lx ? c.hx : c.hz);
        const px = c.x + (lx ? f : s), pz = c.z + (lx ? s : f), g = de(ic, (lx ? 0 : 2) + (sg > 0 ? 1 : 0));
        if (E.carteles) carteles.push({ g, c: elegir(E.neon), m: matriz(px, y - 4, pz, ry, 1, entre(0.8, 1.5), 1) }); else if (k < E.balcones) balcones.push({ g, m: matriz(px, y - 3.72, pz, ry) }); else toldos.push({ g, c: elegir(E.neon || F), m: matriz(px, y - 0.95, pz, ry) });
      }
    }
    if (c.tipo === 'fondo' && E.capas) { let y = top; for (const k of [0.76, 0.5, 0.26]) { const h = Math.min(c.hx, c.hz) * entre(0.45, 0.8); capas.push({ g: de(ic, 4), c: elegir(E.capas), m: matriz(c.x, y + h / 2, c.z, 0, c.hx * 2 * k, h, c.hz * 2 * k) }); y += h; } }
    else if (c.tipo === 'fondo' && E.pagoda) { let y = top; for (const k of [1, 0.72, 0.46]) { // cuerpo y alero, cada vez más chicos
      const h = Math.min(c.hx, c.hz) * 0.5; if (k < 1) capas.push({ g: de(ic, 4), c: elegir(E.pagoda), m: matriz(c.x, y + h / 2, c.z, 0, c.hx * 1.5 * k, h, c.hz * 1.5 * k) });
      if (k < 1) y += h; techos.push({ g: de(ic, 4), c: elegir(E.tejados), m: matriz(c.x, y + h * 0.4, c.z, 0, c.hx * 2.7 * k, h * 0.8, c.hz * 2.7 * k) }); y += h * 0.3; } }
    else if (c.tipo === 'fondo' && E.cupulas && r() < 0.6) tanques.push({ g: de(ic, 4), c: elegir(E.cupulas), m: matriz(c.x, top, c.z, 0, Math.min(c.hx, c.hz) * 0.42) });
    else if (c.tipo === 'fondo' && r() < 0.65) { const k = E.tejadoAlto || 1; techos.push({ g: de(ic, 4), c: elegir(E.tejados), m: matriz(c.x, top + Math.min(c.hx, c.hz) * 0.38 * k, c.z, 0, c.hx * 2.2, Math.min(c.hx, c.hz) * 0.8 * k, c.hz * 2.2) }); }
    else if (!verde) {
      if (r() < E.tanques) tanques.push({ g: de(ic, 4), c: elegir(E.cupulas || ['#f1e6d2', '#5e93b8', '#cf6b48']), m: matriz(c.x + entre(-0.5, 0.5) * c.hx, top + (E.cupulas ? 0 : 1.2), c.z + entre(-0.5, 0.5) * c.hz) });
      if (r() < E.arboles) arbol(de(ic, 4), c.x + entre(-0.55, 0.55) * c.hx, top, c.z + entre(-0.55, 0.55) * c.hz, entre(0.8, 1.2), elegir(HOJAS));
    } else for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (c.tipo === 'salida' ? az > 0 : r() < 0.7) arbol(de(ic, 4), c.x + ax * (c.hx - 1.8), top, c.z + az * (c.hz - 1.8), entre(1.1, 1.6), elegir(HOJAS));
    for (let i = 0; i < (c.tipo === 'fondo' ? 2 : 6); i++) { const lx = r() < 0.5, s = r() < 0.5 ? -1 : 1; matas.push({ g: de(ic, 5), c: elegir(E.matas), m: matriz(c.x + (lx ? s * c.hx * 1.13 : entre(-1, 1) * c.hx), c.y - c.hy + 0.75, c.z + (lx ? entre(-1, 1) * c.hz : s * c.hz * 1.13), r() * 6, entre(0.6, 1.3)) }); }
  }
  muchas(balconDe(1), lam({ vertexColors: true }), balcones, { detalle: 2, lejana: balconDe(0) }); muchas(toldo, lam({ vertexColors: true }), toldos, { detalle: 1 });
  muchas(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4), lam({ flatShading: true }), techos);
  muchas(new THREE.CylinderGeometry(0.86 * Math.SQRT2, Math.SQRT2, 1, 4).rotateY(Math.PI / 4), lam({ flatShading: true }), aleros);
  // Tanques de agua, o cúpulas sobre una base blanca
  if (E.cupulas) muchas(mergeGeometries([pintar(new THREE.CylinderGeometry(1.9, 1.9, 1.3, 20).translate(0, 0.65, 0), '#ffffff'), pintar(new THREE.CylinderGeometry(2.02, 2.02, 0.2, 20).translate(0, 1.35, 0), '#ffffff')]), lam({ vertexColors: true }), tanques.map((t) => ({ ...t, c: '#fbf6ea' })));
  muchas(E.cupulas ? mergeGeometries([new THREE.SphereGeometry(1.85, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.4, 0), new THREE.SphereGeometry(0.2, 8, 6).translate(0, 3.35, 0)]) : mergeGeometries([new THREE.CylinderGeometry(1.1, 1.1, 1.9, 16), new THREE.ConeGeometry(1.25, 0.6, 16).translate(0, 1.2, 0)]), lam(), tanques, E.cupulas ? {} : { detalle: 1 });
  if (planta.tronco) muchas(planta.tronco, lam({ color: planta.color }), troncos);
  muchas(new THREE.BoxGeometry(1, 1, 1), lam(), capas);
  // Carteles de neón: marco oscuro y trazos de luz
  if (carteles.length) { const l = (w, h, y, z) => pintar(new THREE.BoxGeometry(0.34, h, w).translate(0, y, 1 + z), '#ffffff');
    muchas(mergeGeometries([pintar(new THREE.BoxGeometry(0.26, 5.4, 1.7).translate(0, 0, 1), '#14122e'), l(1, 0.22, 2.1, 0), l(0.22, 0.9, 1.55, -0.4), l(1, 0.22, 0.75, 0), l(0.22, 1, 0.1, 0.35), l(0.9, 0.22, -0.55, 0), l(0.22, 0.9, -1.15, -0.3), l(1, 0.22, -1.75, 0), l(0.3, 0.3, -2.25, 0.2)]), new THREE.MeshBasicMaterial({ vertexColors: true, color: col('#ffffff').multiplyScalar(2.1) }), carteles, { proyecta: false, detalle: 1 }); }
  const mece = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uT = u.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += sin(uT * 1.7 + instanceMatrix[3].x * .3 + position.y) * .03 * (position.y + 1.);'); }; return m; };
  const matCopa = lam({ vertexColors: !!planta.pintada, side: planta.dosLados ? THREE.DoubleSide : THREE.FrontSide });
  if (planta.brilla) matCopa.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .55;'); }; else if (!planta.rigida) mece(matCopa);
  muchas(planta.copa, matCopa, copas, { aire: 0.5 });
  muchas(deforma(new THREE.SphereGeometry(1, 8, 6), 0.2), lam(), matas, { proyecta: false, detalle: 2 });

  // Ropa tendida y guirnaldas de luces entre vecinos
  const ropa = [], sogas = [], focos = [], cerca = mundo.cajas.filter((c) => c.tipo === 'casa');
  const lejosRuta = (x, z, d) => mundo.ruta.every((q, k) => { const n = mundo.ruta[k + 1] || q; for (let t = 0; t <= 1; t += 0.1) if (Math.hypot(q.x + (n.x - q.x) * t - x, q.z + (n.z - q.z) * t - z) < d) return false; return true; });
  for (let i = 0; i < cerca.length; i++) for (let j = i + 1; j < cerca.length; j++) {
    const a = cerca[i], b = cerca[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d > 34 || !lejosRuta((a.x + b.x) / 2, (a.z + b.z) / 2, 13)) continue;
    const ta = Math.min(a.hx / Math.abs(dx), a.hz / Math.abs(dz)), tb = 1 - Math.min(b.hx / Math.abs(dx), b.hz / Math.abs(dz)), largo = (tb - ta) * d;
    const techo = Math.min(a.y + a.hy, b.y + b.hy), piso = Math.max(a.y - a.hy, b.y - b.hy);
    let k = 0;
    for (let y = techo - 1.5; y > piso + 4 && k < 4; y -= entre(3.5, 6), k++) {
      const luces = E.ropa ? k % 2 === 0 && !!E.luz : true, pt = (t) => v3(a.x + dx * t, y - Math.sin((t - ta) / (tb - ta) * Math.PI) * (luces ? 1.8 : 0.9), a.z + dz * t);
      let ant = pt(ta); for (let n = 1; n <= 10; n++) { const s = pt(ta + (tb - ta) * n / 10); sogas.push(ant, s); ant = s; }
      for (let m = 0.9; m < largo - 0.6; m += luces ? 1.25 : entre(1.4, 2.2)) {
        const p = pt(ta + m / d);
        if (luces) { if (E.luz) focos.push({ g: `s${i},${j},${k}`, m: matriz(p.x, p.y - (E.grandes ? 0.45 : 0.18), p.z, 0, E.grandes ? 0.38 : 0.17) }); }
        else if (E.ropa) ropa.push({ g: `s${i},${j},${k}`, c: elegir([...F, '#ffffff', '#ffffff']), m: matriz(p.x, p.y, p.z, Math.atan2(-dz, dx), E.banderines ? 0.8 : entre(0.9, 1.4), E.banderines ? 0.9 : entre(1.1, 2), 1) });
      }
    }
  }
  const matRopa = lam({ side: THREE.DoubleSide });
  matRopa.onBeforeCompile = (s) => { s.uniforms.uT = u.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(uT * 2.4 + instanceMatrix[3].x + position.y * 2.) * .35 * -position.y;'); };
  muchas(new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, -0.5, 0), matRopa, ropa, { proyecta: false, detalle: 1, aire: 0.9 });
  muchas(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: col(E.luz || '#ffc36b').multiplyScalar(E.grandes ? 2 : 3.2) }), focos, { proyecta: false, recibe: false, detalle: 1, lejana: new THREE.IcosahedronGeometry(1, 1) });
  esc.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(sogas), new THREE.LineBasicMaterial({ color: E.soga })));

  // Pétalos y polvo en el aire: dan referencia de velocidad cerca de la cámara
  const NP = 700, pp = new Float32Array(NP * 3); for (let i = 0; i < pp.length; i++) pp[i] = Math.random() * 70;
  const gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const petalos = new THREE.Points(gP, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT; uniform vec3 uCam; varying float vA, vK; void main(){ vec3 p = position + vec3(sin(uT * .5 + position.y), -uT * (${E.aire.cae.toFixed(2)}), cos(uT * .4 + position.x)) + vec3(uT * ${E.aire.viento.toFixed(2)}, 0., 0.); p = uCam + mod(p - uCam, 70.) - 35.; vK = fract(position.x * 7.3);
      vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z; vA = smoothstep(35., 18., length(v.xyz)) * smoothstep(1., 4., d); gl_PointSize = (vK > .7 ? 150. : 60.) / max(d, 1.); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying float vA, vK; uniform vec3 uSol; void main(){ vec2 p = gl_PointCoord - .5; p.x *= ${E.aire.todos ? '1.' : '1.5'}; float a = smoothstep(.5, .3, length(p)); gl_FragColor = vec4(vK > .7 ? ${E.aire.grande} : ${E.aire.chico}, a * vA * .85); }`,
  })); petalos.frustumCulled = false; petalos.renderOrder = 3; esc.add(petalos);

  // ---------- Globos ----------
  const perfil = [[0.55, 0], [1.1, 0.9], [2.2, 2.3], [3.5, 4.1], [4.15, 6], [3.9, 7.7], [2.9, 9.1], [1.5, 9.9], [0.01, 10.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const gajos = (k) => mergeGeometries(Array.from({ length: 6 }, (_, i) => new THREE.LatheGeometry(perfil, 4, (i * 2 + k) * Math.PI / 6, Math.PI / 6)));
  const colG = ['#e8503a', '#2f8f9a', '#f0a531', '#d9628b', '#4a6fc0'], pos = (g, y = 0) => matriz(g.x, g.y + y, g.z), tintes = mundo.globos.map(() => elegir(colG));
  const seda = () => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: noche ? '#ff9a4a' : L.sol, emissiveIntensity: noche ? 0.42 : 0.16 });
  // Los que se mueven o se rompen van aparte: los dibuja mecanismos.js
  const canasto = mergeGeometries([0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.035, 0.035, 1.6, 4).rotateZ(0.25).translate(0.6, 1.55, 0).rotateY(i * Math.PI / 2))), anilla = new THREE.TorusGeometry(0.85, 0.17, 10, 28), luzAnilla = () => new THREE.MeshBasicMaterial({ color: col('#ffbe4d').multiplyScalar(1.9) });
  const quietos = mundo.globos.map((g, i) => ({ g, i })).filter(({ g }) => !g.mueve && !g.fragil), cadaUno = (f) => quietos.map(({ g, i }) => ({ g: 'g' + i, ...f(g, i) }));
  muchas(gajos(0), seda(), cadaUno((g, i) => ({ c: tintes[i], m: pos(g, 2.3) }))); muchas(gajos(1), seda(), cadaUno((g) => ({ c: '#fff0d6', m: pos(g, 2.3) })));
  muchas(canasto, lam({ color: '#4a3550' }), cadaUno((g) => ({ m: pos(g) })));
  muchas(anilla, luzAnilla(), cadaUno((g) => ({ m: pos(g) })), { recibe: false });
  const telas = {}, globo = (c1, c2) => { const o = new THREE.Group(), pieza = (g, m, y = 0) => { const x = new THREE.Mesh(g, m); x.position.y = y; x.castShadow = true; o.add(x); }; telas.a ??= gajos(0); telas.b ??= gajos(1); telas.luz ??= luzAnilla(); telas.soga ??= lam({ color: '#4a3550' }); const k = [c1, c2].map((c) => (telas[c] ??= Object.assign(seda(), { color: col(c) }))); pieza(telas.a, k[0], 2.3); pieza(telas.b, k[1], 2.3); pieza(canasto, telas.soga); pieza(anilla, telas.luz); return o; };
  const mecanismos = mundo.moviles ? crearMecanismos(esc, mundo, { u, pintar, deforma, globo, isla: E.isla, vis }) : null, decorado = crearDecorado(esc, mundo, { u, pintar, deforma, dirSol, vis }); vis.agrupar();

  // ---------- Aros ----------
  const BANDA = P.banda; // el último es la meta: lleva por fuera una banda a cuadros, como una bandera de llegada
  const aros = mundo.aros.map((a, i, l) => {
    const meta = i === l.length - 1;
    const g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = a.yaw; esc.add(g);
    const borde = new THREE.Mesh(meta ? mergeGeometries([a.r, a.r + BANDA].map((r) => new THREE.TorusGeometry(r, 0.24, 10, 72))) : new THREE.TorusGeometry(a.r, 0.34, 12, 72), new THREE.MeshBasicMaterial({ transparent: true, fog: false }));
    const uA = { uT: u.uT, uC: { value: new THREE.Color() }, uA: { value: 1 } };
    const velo = new THREE.Mesh(new THREE.CircleGeometry(a.r, 48), new THREE.ShaderMaterial({ uniforms: uA, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vUv; uniform float uT, uA; uniform vec3 uC; void main(){ vec2 p = vUv * 2. - 1.; float r = length(p), a = atan(p.y, p.x); float o = .5 + .5 * sin(a * 6. - uT * 2.5 + r * 9.); gl_FragColor = vec4(uC, 1.) * (pow(r, 5.) * (.35 + .4 * o) + .02) * uA; }' }));
    borde.renderOrder = velo.renderOrder = 2; g.add(borde, velo);
    if (meta) {
      const cuadros = new THREE.Mesh(new THREE.RingGeometry(a.r, a.r + BANDA, 96, 1), new THREE.ShaderMaterial({ uniforms: uA, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vP; uniform float uT, uA; void main(){ float x = (atan(vP.y, vP.x) / 6.2831853 + .5 + uT * .012) * 44., y = (length(vP) - ${a.r.toFixed(1)}) / ${(BANDA / 2).toFixed(2)}; float k = mod(floor(x) + floor(y), 2.); gl_FragColor = vec4(mix(vec3(.008, .008, .02), vec3(1.25), k), mix(.6, 1., uA)); }` }));
      cuadros.renderOrder = 2; g.add(cuadros);
    }
    for (const m of g.children) m.matrixAutoUpdate = false; // no se mueven dentro del aro
    return { g, borde, velo, uA, brillo: meta ? 0.42 : 1 }; // con menos brillo se ven los cuadros
  });
  const AMBAR = col('#ffae2e').multiplyScalar(2.3), VERDE = col('#2cff86').multiplyScalar(2.2), TENUE = col('#ffffff').multiplyScalar(0.95);
  const pintarAros = (hechos, verde, t) => aros.forEach((a, i) => {
    a.g.visible = i >= hechos && i < hechos + 4; if (!a.g.visible) return; if (mundo.aros[i].mueve) a.g.position.copy(mundo.aros[i]);
    const yo = i === hechos, c = yo ? (verde ? VERDE : AMBAR) : TENUE; a.borde.material.color.copy(c).multiplyScalar(a.brillo); a.borde.material.opacity = yo ? 1 : 0.38; a.uA.uC.value.copy(c).multiplyScalar(0.55 * a.brillo); a.uA.uA.value = yo ? 1 : 0.2; a.g.scale.setScalar(yo ? 1 + Math.sin(t * 5) * 0.015 : 1);
  });

  // ---------- Señales y partículas ----------
  const marca = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 36), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, fog: false })); marca.renderOrder = 5; esc.add(marca);
  const MAXP = 260, chispas = [], gC = new THREE.BufferGeometry(), cp = new Float32Array(MAXP * 3), cc = new Float32Array(MAXP * 4);
  gC.setAttribute('position', new THREE.BufferAttribute(cp, 3)); gC.setAttribute('aC', new THREE.BufferAttribute(cc, 4));
  const mC = new THREE.Points(gC, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 aC; varying vec4 vC; void main(){ vC = aC; vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = 210. * aC.a / max(-v.z, 1.); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC.rgb * 2.2, smoothstep(.5, .1, d) * vC.a); }' })); mC.frustumCulled = false; mC.renderOrder = 4; esc.add(mC);
  const estallar = (p, vel, n, c, fuerza) => { const k = col(c); for (let i = 0; i < n; i++) { if (chispas.length >= MAXP) chispas.shift(); const d = v3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(fuerza * (0.4 + Math.random())); chispas.push({ p: p.clone(), v: d.addScaledVector(vel, 0.55), t: 1, k, m: 1 + Math.random() }); } };
  const onda = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: col('#ffe2a0').multiplyScalar(2), transparent: true, depthWrite: false, fog: false })); onda.visible = false; esc.add(onda); let tOnda = 1;
  const pulso = (p, dir) => { onda.position.copy(p); onda.quaternion.setFromUnitVectors(v3(0, 0, 1), dir.clone().normalize()); tOnda = 0; };

  const barreras = mundo.laseres || mundo.trampas?.some((l) => l.tipo === 'prensa' || l.tipo === 'mordida') ? crearBarreras(esc, mundo) : null;

  // ---------- Niveles de gráficos ----------
  const NIVELES = [
    { nombre: 'low|bajo', escala: 0.62, tope: 1, sombra: 0, msaa: 0, blur: 5, rayos: false, mar: 90, marSimple: true, cumulos: 0, lejos: 170, petalos: 200 },
    { nombre: 'medium|medio', escala: 0.85, tope: 1, sombra: 1024, msaa: 2, blur: 8, rayos: true, mar: 160, marSimple: false, cumulos: 0.5, lejos: 280, petalos: 400 },
    { nombre: 'high|alto', escala: 1, tope: 1.5, sombra: 2048, msaa: 4, blur: 12, rayos: true, mar: 260, marSimple: false, cumulos: 1, lejos: 440, petalos: NP },
  ];
  const efectos = crearEfectos(render, esc, cam); let calidad = 1, nivel = 2, auto = true;
  const ajustar = () => {
    const o = NIVELES[nivel]; render.setPixelRatio(pantalla.fija ? 1 : Math.min(devicePixelRatio, o.tope) * o.escala * calidad); render.setSize(pantalla.ancho, pantalla.alto, false); const t = render.getDrawingBufferSize(new THREE.Vector2()); efectos.tam(t.x, t.y);
    cam.aspect = pantalla.ancho / pantalla.alto; cam.updateProjectionMatrix();
  };
  function aplicar(n) {
    nivel = n; const o = NIVELES[n]; calidad = 1;
    sol.castShadow = o.sombra > 0; if (o.sombra && sol.shadow.mapSize.x !== o.sombra) { sol.shadow.mapSize.set(o.sombra, o.sombra); sol.shadow.map?.dispose(); sol.shadow.map = null; }
    gP.setDrawRange(0, o.petalos); vis.nivel(n, o.lejos); nubes.nivel(o); efectos.nivel(o); ajustar();
  }
  // En automático se arranca según la placa de video. Después baja o sube según cómo ande: calidad.js
  const automatico = crearAutomatico({
    leer() { try { return JSON.parse(localStorage.getItem('colgado:auto')); } catch { return null; } },
    guardar(o) { try { if (o) localStorage.setItem('colgado:auto', JSON.stringify(o)); else localStorage.removeItem('colgado:auto'); } catch {} },
  });
  function adivinar() {
    const gl = render.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), placa = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|basic render|gma|hd graphics|mali-[4t]|adreno \(tm\) [345]|powervr/i.test(placa) || (navigator.hardwareConcurrency || 4) <= 2) return 0;
    return /intel|iris|mali|adreno|radeon\(tm\) graphics|vega/i.test(placa) ? 1 : 2;
  }
  const graficos = (g) => { auto = g === 'auto'; aplicar(auto ? automatico.empezar(adivinar()) : Number(g)); };
  addEventListener('resize', ajustar); ajustar();

  const foco = v3(0, 0, 0);
  function dibujar(dt, centro, t, o) {
    u.uT.value = t; domo.position.copy(cam.position); nubes.mover(cam);
    // La sombra sigue al jugador a saltos fijos, para que no titile
    const paso = 170 / 2048 * 8; foco.set(Math.round(centro.x / paso) * paso, Math.round(centro.y / paso) * paso, Math.round(centro.z / paso) * paso);
    sol.target.position.copy(foco); sol.position.copy(foco).addScaledVector(dirSol, 210);
    for (let i = chispas.length - 1; i >= 0; i--) { const c = chispas[i]; c.t -= dt * 1.6 * c.m; c.p.addScaledVector(c.v, dt); c.v.multiplyScalar(Math.exp(-dt * 2)); if (c.t <= 0) chispas.splice(i, 1); }
    chispas.forEach((c, i) => { cp.set([c.p.x, c.p.y, c.p.z], i * 3); cc.set([c.k.r, c.k.g, c.k.b, c.t], i * 4); }); gC.setDrawRange(0, chispas.length); if (chispas.length) gC.attributes.position.needsUpdate = gC.attributes.aC.needsUpdate = true;
    if (tOnda < 1) { tOnda = Math.min(1, tOnda + dt * 2.2); onda.visible = tOnda < 1; onda.scale.setScalar(0.6 + tOnda * 6); onda.material.opacity = (1 - tOnda) ** 2; }
    cam.updateMatrixWorld(); vis.calcular(cam); vis.sombrear(sol); vis.apartar(sol); mecanismos?.acomodar(); decorado?.mover(t, cam.position, dt); vis.juntar(); mC.visible = chispas.length > 0;
    render.info.reset(); efectos.dibujar(dt, { dirSol, colSol: u.uSol.value, t, ...o });
    if (auto && o.medir) { const n = automatico.medir(dt, o.tranquilo); if (n === 'resolucion') { if (calidad > 0.7) { calidad *= 0.85; ajustar(); } } else if (n !== null) aplicar(n); }
  }
  const info = () => `${T('graphics|gráficos')} ${T(NIVELES[nivel].nombre)}, ${render.domElement.width}×${render.domElement.height}`;
  // Libera la memoria de la placa de video
  function soltar() {
    removeEventListener('resize', ajustar); efectos.soltar(); sol.shadow.map?.dispose();
    esc.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material, o.customDepthMaterial].flat()) m?.dispose(); if (o.isInstancedMesh) o.dispose(); o.skeleton?.dispose(); });
  }
  return { soltar, ajustar, esc, cam, render, barreras, mecanismos, decorado, pintarAros, marca, estallar, pulso, dibujar, cortar: efectos.cortar, preparar() { /* las mallas de sombra no usan su propio programa */ vis.sombras.removeFromParent(); const listo = efectos.preparar(); esc.add(vis.sombras); return listo; }, graficos, info, cadaVuelo: () => 3 - nivel, nivel: () => nivel, dibujados: vis.cuenta, vis };
}
