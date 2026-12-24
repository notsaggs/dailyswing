// Posproceso propio: brillo, rayos de sol, desenfoque de movimiento y color final.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export function crearEfectos(render, esc, cam) {
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); plano.frustumCulled = false;
  const escP = new THREE.Scene(), camP = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); escP.add(plano);
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const base = rt({ depthBuffer: true, samples: 4 });
  base.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const claro = rt(), rayos = rt(), niveles = [2, 3, 4].map((n) => ({ div: 2 ** n, a: rt(), b: rt() }));
  const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
  const val = (v) => ({ value: v });

  const mClaro = mat({ t: val(null) }, `varying vec2 vUv; uniform sampler2D t;
    void main(){ vec3 c = min(texture2D(t, vUv).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.15, 2.2, l), 1.); }`);
  const mBlur = mat({ t: val(null), d: val(new THREE.Vector2()) }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
    void main(){ vec3 c = texture2D(t, vUv).rgb * .227;
      c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316;
      c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`);
  const mRayos = mat({ t: val(null), z: val(null), sol: val(new THREE.Vector2()), fuerza: val(0), asp: val(1) }, `varying vec2 vUv; uniform sampler2D t, z; uniform vec2 sol; uniform float fuerza, asp;
    void main(){ vec2 paso = (sol - vUv) / 26. * .85, p = vUv; float s = 0., w = 1.;
      p += paso * fract(sin(dot(vUv, vec2(12.98, 78.23))) * 43758.5);
      for (int i = 0; i < 26; i++) { vec2 q = (p - sol) * vec2(asp, 1.); s += step(.99999, texture2D(z, p).r) * exp(-dot(q, q) * 9.) * w; w *= .95; p += paso; }
      gl_FragColor = vec4(vec3(s / 15. * fuerza), 1.); }`);
  let conRayos = true, hayRayos = true;
  const mFinal = mat({
    t: val(null), z: val(null), b0: val(null), b1: val(null), b2: val(null), rayos: val(null), solCol: val(new THREE.Color('#ffd9a0')),
    inv: val(new THREE.Matrix4()), prev: val(new THREE.Matrix4()), cerca: val(cam.near), lejos: val(cam.far),
    obt: val(0), rad: val(0), lineas: val(0), T: val(0), asp: val(1), destello: val(0),
  }, `varying vec2 vUv; uniform sampler2D t, z, b0, b1, b2, rayos; uniform mat4 inv, prev; uniform vec3 solCol;
    uniform float cerca, lejos, obt, rad, lineas, T, asp, destello;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float dist(float d){ float n = d * 2. - 1.; return 2. * cerca * lejos / (lejos + cerca - n * (lejos - cerca)); }
    vec3 tono(vec3 x){ x *= .74; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){
      float d = texture2D(z, vUv).r; vec2 c = vUv - .5; float r2 = dot(c, c);
      vec4 w = inv * vec4(vUv * 2. - 1., d * 2. - 1., 1.); w /= w.w;
      vec4 q = prev * w; vec2 vel = (vUv - (q.xy / q.w * .5 + .5)) * obt * step(0., q.w);
      float lejosDeMi = smoothstep(9., 24., dist(d));
      vel = vel * lejosDeMi + c * rad * smoothstep(.02, .34, r2) * lejosDeMi;
      float m = length(vel); vel *= min(1., .075 / max(m, 1e-5));
      vec3 col = texture2D(t, vUv).rgb; float peso = 1.;
      if (m > .0006) { float j = hash(vUv * 917. + T) - .5;
        for (int i = 0; i < MUESTRAS; i++) { vec2 p = vUv + vel * ((float(i) + .5 + j) / float(MUESTRAS) - .5);
          float k = smoothstep(8., 14., dist(texture2D(z, p).r)); col += min(texture2D(t, p).rgb, vec3(6.)) * k; peso += k; } }
      col /= peso;
      col += (texture2D(b0, vUv).rgb * .32 + texture2D(b1, vUv).rgb * .3 + texture2D(b2, vUv).rgb * .3);
      col += solCol * texture2D(rayos, vUv).r;
      float a = atan(c.y, c.x * asp) * 34., id = floor(a), f = abs(fract(a) - .5);
      float l = step(.72, hash(vec2(id, floor(T * 14.)))) * smoothstep(.5, .1, f) * smoothstep(.1, .42, r2 + hash(vec2(id, 3.)) * .08);
      col += l * lineas * .5;
      col = tono(col);
      float lum = dot(col, vec3(.3, .59, .11)); col = mix(vec3(lum), col, 1.16);
      col = mix(col, col * vec3(.90, .93, 1.10) + vec3(.012, .008, .03), 1. - smoothstep(0., .5, lum));
      col *= 1. - r2 * .62; col += destello * vec3(1., .93, .75) * .09;
      col = pow(max(col, 0.), vec3(1. / 2.2)) + (hash(vUv * 731. + T) - .5) * .014;
      gl_FragColor = vec4(col, 1.);
    }`);

  mFinal.defines = { MUESTRAS: 12 };
  const pasar = (m, dest) => { plano.material = m; render.setRenderTarget(dest); render.render(escP, camP); };
  const vp = new THREE.Matrix4(), previa = new THREE.Matrix4(), solP = new THREE.Vector3(), frente = new THREE.Vector3();
  let corte = true, ancho = 1, alto = 1;

  return {
    tam(w, h) {
      ancho = w; alto = h; base.setSize(w, h); claro.setSize(w >> 2, h >> 2); rayos.setSize(w >> 2, h >> 2);
      for (const n of niveles) { n.a.setSize(Math.max(1, w / n.div | 0), Math.max(1, h / n.div | 0)); n.b.setSize(n.a.width, n.a.height); }
      corte = true;
    },
    nivel(o) { base.samples = o.msaa; base.dispose(); mFinal.defines.MUESTRAS = o.blur; mFinal.needsUpdate = true; conRayos = o.rayos; hayRayos = true; render.setRenderTarget(rayos); render.clear(); render.setRenderTarget(null); corte = true; },
    // Pide todos los programas de la placa juntos, así los arma en paralelo. Si no, el primer cuadro los espera de a uno
    async preparar() {
      const listos = [], pedir = (e, c, dest) => { render.setRenderTarget(dest); listos.push(render.compileAsync(e, c)); };
      pedir(esc, cam, base); for (const [m, dest] of [[mClaro, claro], [mBlur, claro], [mRayos, rayos], [mFinal, null]]) { plano.material = m; pedir(escP, camP, dest); } render.setRenderTarget(null);
      await Promise.race([Promise.all(listos), new Promise((ok) => setTimeout(ok, 5000))]);
    },
    // Después de un salto de cámara no hay que desenfocar
    cortar() { corte = true; },
    soltar() { for (const x of [base, base.depthTexture, claro, rayos, ...niveles.flatMap((n) => [n.a, n.b]), plano.geometry, mClaro, mBlur, mRayos, mFinal]) x.dispose(); },
    dibujar(dt, o) {
      render.setRenderTarget(base); render.render(esc, cam);
      cam.updateMatrixWorld(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      if (corte) { previa.copy(vp); corte = false; }
      mClaro.uniforms.t.value = base.texture; pasar(mClaro, claro);
      let desde = claro;
      for (const n of niveles) {
        mBlur.uniforms.t.value = desde.texture; mBlur.uniforms.d.value.set(1.4 / n.a.width, 0); pasar(mBlur, n.b);
        mBlur.uniforms.t.value = n.b.texture; mBlur.uniforms.d.value.set(0, 1.4 / n.a.height); pasar(mBlur, n.a); desde = n.a;
      }
      cam.getWorldDirection(frente); const mira = frente.dot(o.dirSol);
      solP.copy(cam.position).addScaledVector(o.dirSol, 500).project(cam);
      const r = mRayos.uniforms; r.z.value = base.depthTexture; r.sol.value.set(solP.x / 2 + 0.5, solP.y / 2 + 0.5); r.asp.value = ancho / alto;
      r.fuerza.value = Math.max(0, Math.min(1, (mira - 0.25) * 2.2)) * 0.3; if (conRayos && (r.fuerza.value > 0 || hayRayos)) { pasar(mRayos, rayos); hayRayos = r.fuerza.value > 0; } // con el sol a la espalda no hace falta
      const f = mFinal.uniforms;
      f.t.value = base.texture; f.z.value = base.depthTexture; niveles.forEach((n, i) => (f['b' + i].value = n.a.texture)); f.rayos.value = rayos.texture;
      f.solCol.value.copy(o.colSol); f.inv.value.copy(vp).invert(); f.prev.value.copy(previa);
      // Mismo desenfoque a 60 que a 144 cuadros por segundo
      f.obt.value = o.blur * 0.8 * Math.min(2.5, 1 / 60 / Math.max(dt, 0.004)); f.rad.value = o.radial; f.lineas.value = o.lineas; f.T.value = (o.t * 7.13) % 97; f.asp.value = ancho / alto; f.destello.value = o.destello;
      pasar(mFinal, null); previa.copy(vp);
    },
  };
}
