// Nubes: un mar continuo y esponjoso debajo del barrio, y cúmulos de bordes suaves a su alrededor.
import * as THREE from 'three';

export const RUIDO = /* glsl */`
  float hash2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y * 3.71); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return ruido(p) * .5 + ruido(p * 2.1 + 7.) * .27 + ruido(p * 4.3 + 3.) * .15 + ruido(p * 8.7) * .08; }`;

// E.sinCumulos: hay mapas sin nubes alrededor
export function crearNubes(esc, mundo, u, r, E = {}) {
  const entre = (a, b) => a + (b - a) * r();
  // Siempre por debajo de las terrazas, que sirven para apoyarse: las lomas suben hasta unos 60 m
  const NIVEL = Math.min(...mundo.ruta.map((p) => p.y - 20), ...mundo.cajas.map((c) => c.y + c.hy)) - 68;

  // ---------- Mar ----------
  // Cúpulas redondas que se funden entre sí (como copos de algodón). Devuelve altura y pendiente.
  const ALTURA = `${RUIDO} uniform float uT;
    vec3 copo(vec2 p, float k){ vec2 i = floor(p), f = p - i; float s = 0.; vec2 g = vec2(0.);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(x, y); float a = hash2(i + c), b = hash2(i + c + 57.3);
        vec2 d = f - c - vec2(a, b) * .7 - .15; float t = mix(.75, 1.5, fract(a * 9.7 + b * 3.1)), w = exp(k * (1. - dot(d, d) * t)); s += w; g -= w * 2. * d * t; }
      return vec3(log(s) / k, g / s); }
    vec2 curva(vec2 p){ p += vec2(uT * 1.6, uT * .8); return p + (vec2(ruido(p * .013), ruido(p * .013 + 40.)) - .5) * 40.; }
    vec3 grande(vec2 q){ vec3 a = copo(q / 74., 7.), b = copo(q / 29. + 5.3, 6.); float m = ruido(q * .006) * 26.; return vec3(a.x * 27. + b.x * 9. + m, a.yz * 27. / 74. + b.yz * 9. / 29.); }`;
  const matMar = new THREE.ShaderMaterial({
    uniforms: { ...u, uNivel: { value: NIVEL } },
    vertexShader: `${ALTURA} uniform float uNivel; varying vec3 vP;
      void main(){ vec4 p = modelMatrix * vec4(position, 1.); p.y = uNivel + grande(curva(p.xz)).x; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${ALTURA} varying vec3 vP; uniform vec3 uNube, uSol, uSombra, uDir, uNiebla, uMedio, uCam;
      void main(){
        float d = distance(vP, uCam), cerca = 1. - smoothstep(120., 520., d); vec2 q = curva(vP.xz);
        vec3 h = grande(q);
        #ifdef SIMPLE
        vec3 m = vec3(1., 0., 0.), f = vec3(0.); cerca = 0.;
        #else
        vec3 m = vec3(1., 0., 0.), f = vec3(0.); if (cerca > 0.) { m = copo(q / 11. + 2.7, 5.); f = copo(q / 4.6 + 8.1, 4.); }
        #endif
        float alto = h.x + m.x * 3. * cerca + f.x * cerca;
        vec2 g = h.yz + (m.yz * 3. / 11. + f.yz * 1. / 4.6) * cerca;
        vec3 n = normalize(vec3(-g.x, .75, -g.y)), v = normalize(uCam - vP);
        float luz = smoothstep(-.25, .95, dot(n, uDir)), cima = smoothstep(16., 50., alto), hueco = smoothstep(.35, 1., m.x) * .5 + .5;
        vec3 sombra = mix(uSombra, uMedio, .35) * .74, claro = uNube * .84 + uSol * .1;
        vec3 c = mix(sombra, claro, luz * (.3 + .7 * cima) * mix(1., hueco, cerca));
        c += uSol * pow(max(dot(-v, uDir), 0.), 6.) * .35 * cima + uSol * pow(1. - max(dot(n, v), 0.), 3.) * .1 * cima; // bordes encendidos
        gl_FragColor = vec4(mix(c, uNiebla * .94, 1. - exp(-pow(d / 780., 1.8))), 1.); }`,
  });
  // En cuadros que comparten los vértices: los que quedan fuera de la cámara no se calculan. Se pinta después de las casas, que tapan buena parte
  const mar = new THREE.Group(), TROZOS = 6; esc.add(mar);
  function tender(n) {
    mar.children.forEach((m) => m.geometry.dispose()); mar.clear();
    const punto = new THREE.PlaneGeometry(2600, 2600, n, n).rotateX(-Math.PI / 2).attributes.position, corte = (i) => Math.round(i * n / TROZOS), lado = (i) => corte(i) / n * 2600 - 1300;
    for (let a = 0; a < TROZOS; a++) for (let b = 0; b < TROZOS; b++) {
      const ix = []; for (let y = corte(a); y < corte(a + 1); y++) for (let x = corte(b); x < corte(b + 1); x++) { const p = x + (n + 1) * y, q = p + n + 1; ix.push(p, q, p + 1, q, q + 1, p + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', punto); g.setIndex(ix); const x0 = lado(b), x1 = lado(b + 1), z0 = lado(a), z1 = lado(a + 1);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, NIVEL + 30, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0, 120) / 2);
      const m = new THREE.Mesh(g, matMar); m.renderOrder = 5 + Math.max(Math.abs(a - 2.5), Math.abs(b - 2.5)) / 10; mar.add(m);
    }
  }

  // ---------- Cúmulos ----------
  // Cada uno es un racimo de copos con volumen fingido, iluminados según la dirección del sol
  const copos = []; let grupo = 0;
  const cumulo = (x, y, z, s) => {
    grupo++; const n = Math.round(entre(9, 15)), ang = r() * 6.283;
    for (let i = 0; i < n; i++) {
      const k = (i / (n - 1) - 0.5) * 2, alto = (1 - k * k), l = k * s * 1.25 + entre(-0.12, 0.12) * s, f = entre(-0.35, 0.35) * s;
      const t = s * entre(0.55, 0.8) * (0.5 + 0.5 * alto), h = r() * alto * s * 0.62;
      copos.push({ x: x + Math.cos(ang) * l - Math.sin(ang) * f, y: y + h, z: z + Math.sin(ang) * l + Math.cos(ang) * f, t, s: r(), h: h / s, grupo });
    }
  };
  const lejos = (x, z, d) => mundo.ruta.every((q) => Math.hypot(q.x - x, q.z - z) > d);
  for (let i = 0; i < 60 && copos.length < 460; i++) {
    const p = mundo.ruta[Math.floor(r() * mundo.ruta.length)], a = r() * 6.283, d = entre(60, 330), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, s = entre(16, 40);
    if (lejos(x, z, 42 + s)) cumulo(x, p.y + entre(-48, 46), z, s);
  }
  const geo = new THREE.PlaneGeometry(1, 1), M = copos.length, aP = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(M * 2), 2);
  geo.setAttribute('aP', aP); geo.setAttribute('aS', aS);
  const racimo = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aP; attribute vec2 aS; uniform float uT; varying vec2 vUv; varying vec2 vS; varying float vD; varying vec3 vR;
      void main(){ vUv = uv * 2. - 1.; vS = aS; vec3 w = aP.xyz + vec3(sin(uT * .05 + aS.x * 6.) * 2., 0., 0.); vec4 c = viewMatrix * vec4(w, 1.); c.xy += position.xy * aP.w * 2.1; vD = -c.z; vR = c.xyz; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 vUv; varying vec2 vS; varying float vD; varying vec3 vR; uniform vec3 uNube, uSol, uSombra, uDir, uNiebla, uMedio; uniform float uT; ${RUIDO}
      void main(){
        vec2 q = vUv * 1.5 + vS.x * 37. + uT * .012; float n = fbm(q), r = length(vUv); if (1. - r + (n - .5) * .95 + .18 < .12) discard; float n2 = fbm(q * 2.3 + 11.); // ahí ya no queda nube, sea cual sea el detalle
        float d = 1. - r + (n - .5) * .95 + (n2 - .5) * .35, a = smoothstep(.12, .5, d); if (a < .01) discard;
        float e = .09; vec2 g = vec2(fbm(q + vec2(e, 0.)) - n, fbm(q + vec2(0., e)) - n) / e;
        vec3 nor = normalize(vec3(vUv * .95 - g * .55, sqrt(max(.05, 1. - r * r)))), sol = normalize((viewMatrix * vec4(uDir, 0.)).xyz);
        float luz = smoothstep(-.5, .9, dot(nor, sol)), contra = pow(max(dot(normalize(vR), sol), 0.), 4.);
        vec3 c = mix(mix(uSombra, uMedio, .4) * .92, uNube * .88 + uSol * .1, clamp(luz * .8 + vS.y * .3, 0., 1.));
        c += uSol * contra * (.12 + (1. - a) * .7);
        c = mix(c, uNiebla, 1. - exp(-pow(vD / 520., 2.)));
        gl_FragColor = vec4(c, a * .9 * smoothstep(6., 40., vD)); }`,
  }), M);
  racimo.frustumCulled = false; racimo.renderOrder = 1; esc.add(racimo);

  let turno = 0, lista = copos, celdas = 0;
  return {
    nivel(o) {
      if (o.mar !== celdas) { celdas = o.mar; tender(celdas); }
      matMar.defines = o.marSimple ? { SIMPLE: 1 } : {}; matMar.needsUpdate = true;
      lista = o.cumulos === 1 ? copos : copos.filter((k) => k.grupo % 2); racimo.visible = o.cumulos > 0 && !E.sinCumulos; racimo.count = lista.length; turno = 0;
    },
    mover(cam) {
      const celda = 2600 / celdas; mar.position.set(Math.round(cam.position.x / celda) * celda, 0, Math.round(cam.position.z / celda) * celda);
      if (turno++ % 12) return; // reordenar de lejos a cerca, cada tanto
      const c = cam.position; for (const k of lista) k.d = (k.x - c.x) ** 2 + (k.y - c.y) ** 2 + (k.z - c.z) ** 2;
      lista.sort((a, b) => b.d - a.d); lista.forEach((k, i) => { aP.setXYZW(i, k.x, k.y, k.z, k.t); aS.setXY(i, k.s, k.h); }); aP.needsUpdate = aS.needsUpdate = true;
    },
  };
}
