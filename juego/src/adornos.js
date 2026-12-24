// Lo que se luce: hilos, estelas y auras. Solo estética. Cada dibujo se calcula en la placa de video, con el borde de tinta y los colores planos del personaje.
// Todos los jugadores comparten los materiales, así que muchos efectos juntos cuestan poco.
import * as THREE from 'three';
import { ORGULLO } from './aspecto.js';
import { dibujar, PROPORCION } from './banderas.js';

const C = (h, k = 1) => { const c = new THREE.Color(h).multiplyScalar(k); return `vec3(${[c.r, c.g, c.b].map((x) => x.toFixed(4)).join()})`; };

// ---------- Qué lleva cada opción del vestuario, en el mismo orden que PARTES ----------
// Figuras sueltas: [forma, paleta, tamaño]. Formas: 0 estrella, 1 pétalo, 2 corazón, 3 copo, 4 brasa, 5 destello, 6 rayito, 7 corazón de bandera, 8 papelito de bandera, 9 hoja
const HILOS = [null, { golpe: '#4fe9ff', cae: [5, 0, 0.16] }, { golpe: '#ff8a1f', cae: [4, 0, 0.1] }, { golpe: '#ffe14a', cae: [6, 0, 0.2] }, { golpe: '#c06bff', cae: [0, 0, 0.15] }, { golpe: '#dbe4f5' }, { golpe: '#ff4b5c' }, { golpe: '#7ad957', cae: [9, 0, 0.15] }, { golpe: '#ffcf3a', cae: [5, 1, 0.17] }, { golpe: '#a8e8ff', cae: [3, 0, 0.13] }, { golpe: '#ffffff' }, { golpe: '#ff6b9a', cae: [2, 0, 0.13] }];
// cinta: [dibujo, paleta, medio ancho en metros]
const ESTELAS = [null, { cinta: [1, 0, 0.36], deja: [5, 0, 0.17] }, { cinta: [2, 0, 0.4], deja: [4, 0, 0.1] }, { cinta: [2, 1, 0.4], deja: [4, 1, 0.1] }, { cinta: [2, 2, 0.42], deja: [4, 2, 0.12] }, { cinta: [3, 0, 0.36], deja: [5, 1, 0.12] }, { cinta: [1, 2, 0.2], deja: [0, 0, 0.3] }, { deja: [1, 0, 0.24] }, { cinta: [1, 1, 0.2], deja: [2, 0, 0.24] }];
// cartel: dibujo; rodea: [movimiento, forma, paleta, tamaño, cuántas]
const AURAS = [null, { cartel: 1, rodea: [5, 6, 0, 0.24, 10] }, { cartel: 2, rodea: [1, 2, 0, 0.19, 12] }, { cartel: 3, rodea: [2, 0, 0, 0.17, 12] }, { rodea: [3, 3, 0, 0.17, 26] }];
const deEstela = (e) => (e >= ORGULLO ? { bandera: e - ORGULLO, cinta: [4, 0, 0.54], deja: [e < ORGULLO + 7 ? 7 : 8, 0, 0.13] } : ESTELAS[e]);

// ---------- Código común ----------
const reloj = { value: 0 }, niebla = { fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } };
const COMUN = `
  uniform float T, tipo, pal; uniform vec3 fogColor, tono; uniform float fogDensity; uniform sampler2D tela; varying float vLejos;
  const vec3 TINTA = ${C('#17132b')};
  float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
  vec3 arco(float n){ n = mod(n, 6.); return n < 1. ? ${C('#ff4b4b')} : n < 2. ? ${C('#ff9a2f')} : n < 3. ? ${C('#ffd93b')} : n < 4. ? ${C('#4fd86b')} : n < 5. ? ${C('#3f9bff')} : ${C('#a566ff')}; }
  // Del centro (0) al borde (2) de una llama. Paletas: fuego, fuego azul y sombra
  vec3 fuego(float n){
    if (pal < .5) return n < .5 ? ${C('#fff2a0', 1.3)} : n < 1.5 ? ${C('#ffb01f', 1.15)} : ${C('#ff4f1a', 1.05)};
    if (pal < 1.5) return n < .5 ? ${C('#e6fbff', 1.3)} : n < 1.5 ? ${C('#45c8ff', 1.2)} : ${C('#1f58ff', 1.2)};
    return n < .5 ? ${C('#e58bff', 1.3)} : n < 1.5 ? ${C('#7a2fe0', 1.1)} : ${C('#2a1450')};
  }
  vec3 contornoFuego(){ return pal < .5 ? ${C('#7a0f1c')} : pal < 1.5 ? ${C('#0b1c66')} : ${C('#0c0618')}; }
  float corazon(vec2 q){ q.x = abs(q.x); q.y += .55; q /= 1.45; if (q.x + q.y > 1.) return (length(q - vec2(.25, .75)) - .3536) * 1.45; vec2 a = q - vec2(0., 1.), b = q - .5 * max(q.x + q.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(q.x - q.y) * 1.45; }
  float copo(vec2 p){ float a = atan(p.y, p.x), n = 6.2832 / 6.; a = mod(a + n * .5, n) - n * .5; vec2 q = length(p) * vec2(cos(a), abs(sin(a))); return min(max(q.y - .085, q.x - .85), max(abs(q.y - (q.x - .42) * .9) - .075, abs(q.x - .56) - .13)); }
  // Pinta una forma con borde. d: distancia al contorno (negativa adentro); aa: cuánto mide un píxel
  void pinta(inout vec4 o, float d, vec3 c, vec3 t, float borde, float aa){ float a = 1. - smoothstep(borde - aa, borde + aa, d), dentro = 1. - smoothstep(-aa, aa, d); o = vec4(mix(o.rgb, mix(t, c, dentro), a), max(o.a, a)); }
  void forma(inout vec4 o, float d, vec3 c, float borde, float aa){ pinta(o, d, c, TINTA, borde, aa); }
  void salir(vec4 o){ if (o.a < .01) discard; float f = 1. - exp(-fogDensity * fogDensity * vLejos * vLejos); gl_FragColor = vec4(mix(o.rgb, fogColor, f), o.a); }`;

const CLASES = {
  // ---------- Hilo: una cinta que siempre mira a la cámara. x: metros al costado; y: metros desde la mano ----------
  hilo: [`
    varying vec2 p; varying float vLargo, vLejos;
    void main(){
      vec3 A = (modelMatrix * vec4(0., -.5, 0., 1.)).xyz, B = (modelMatrix * vec4(0., .5, 0., 1.)).xyz, d = B - A; vLargo = length(d);
      vec3 q = mix(A, B, position.y), c = cameraPosition - q, l = normalize(cross(d, c) + vec3(1e-5, 0., 0.)); vLejos = length(c);
      p = vec2(position.x * .36, position.y * vLargo); gl_Position = projectionMatrix * viewMatrix * vec4(q + l * p.x, 1.);
    }`, `
    varying vec2 p; varying float vLargo;
    float nudo(float n){ return h1(n + floor(T * 12.) * 7.3) - .5; }
    float hoja(vec2 q, float lado){ q = vec2(q.x * lado, q.y); q -= vec2(.03, 0.); q = mat2(.78, .62, -.62, .78) * q; return length(vec2(max(abs(q.x - .075) - .035, 0.), q.y * 1.5)) - .045; }
    void main(){
      float x = p.x, y = p.y, ax = abs(x), aa = max(fwidth(x), .002), punta = smoothstep(0., .5, min(y, vLargo - y)); vec4 o = vec4(0.);
      if (tipo < 1.5) { // neón: dos tubos trenzados y un pulso que corre hacia el globo
        float f = y * 2.7 - T * 6., k = fract(y / 5. - T * 1.4), pulso = smoothstep(.72, 1., k) * smoothstep(1., .985, k), r = .036 + pulso * .03, g = .1 * punta; vec3 c1 = ${C('#19e3ff', 1.5)}, c2 = ${C('#ff3fd0', 1.5)};
        o = vec4(mix(c1, c2, .5 + .5 * x / .12 * sin(f)), pow(max(0., 1. - ax / .34), 2.2) * (.4 + pulso * .5));
        for (int i = 0; i < 2; i++) { float s = (i == 0) == (cos(f) > 0.) ? 1. : -1., d = abs(x - s * sin(f) * g); vec3 c = s > 0. ? c1 : c2; forma(o, d - r, d < r * .45 ? mix(c, vec3(2.), .8) : c, .016, aa); }
      } else if (tipo < 2.5) { // fuego: lenguas en gancho que trepan por los dos lados
        float s = step(0., x), f = (y - ax * 2.4) * 1.25 - T * 3.4 + s * .5, n = floor(f), lengua = pow(fract(f), 1.7) * (.08 + .17 * h1(n + s * 31.)) * punta, r = .058 + lengua + .012 * sin(y * 9. - T * 15.);
        pinta(o, ax - r, fuego(ax < .034 + lengua * .3 ? 0. : ax < .046 + lengua * .66 ? 1. : 2.), contornoFuego(), .016, aa);
      } else if (tipo < 3.5) { // rayo: un tronco quebrado con ramas que cambian doce veces por segundo
        float m = y / .62, n = floor(m), f = fract(m), g = .3 * punta, tr = mix(nudo(n), nudo(n + 1.), f) * g, d = abs(x - tr) * .84, lado = h1(n * 3.1 + floor(T * 12.)) < .5 ? -1. : 1.;
        o = vec4(${C('#6a5cff', 1.3)}, .5 * pow(max(0., 1. - ax / .36), 2.) * (.6 + .4 * h1(floor(T * 24.))));
        if (h1(n + floor(T * 12.) * 5.) > .42) { float rama = abs(x - nudo(n) * g - lado * f * .24) * .78; forma(o, max(rama - .026 * (1. - f), f - .85), ${C('#ffd21f', 1.3)}, .02, aa); }
        forma(o, d - .048, d < .02 ? ${C('#fffbe0', 1.5)} : ${C('#ffd21f', 1.25)}, .026, aa);
      } else if (tipo < 4.5) { // arcoíris: una cinta de seis colores que gira sobre sí misma
        float f = y * 2.1 - T * 2.6, c = cos(f), w = .125 * abs(c) + .022, k = clamp(x / w * sign(c), -1., 1.); forma(o, ax - w, arco(clamp(floor((k * .5 + .5) * 6.), 0., 5.)) * (abs(c) > .82 ? 1.18 : c > 0. ? 1. : .8), .024, aa);
      } else if (tipo < 5.5 || tipo > 7.5 && tipo < 8.5) { // cadena de acero o de oro: un eslabón de frente y otro de canto
        bool oro = tipo > 6.; float m = mod(y, .62) - .31, n = mod(y + .31, .62) - .31, canto = length(vec2(x, max(abs(n) - .15, 0.))) - .036; vec2 q = vec2(x, max(abs(m) - .1, 0.)); float destello = smoothstep(.06, 0., abs(fract((y + x) / 3.6 - T * .55) - .5) * 3.6 - .1);
        float cara = abs(length(q) - .09) - .034; vec3 claro = oro ? ${C('#ffe88a', 1.15)} : ${C('#eef3fc', 1.05)}, medio = oro ? ${C('#ffc21f', 1.1)} : ${C('#b9c4da')}, oscuro = oro ? ${C('#d98a10')} : ${C('#7f8cab')};
        forma(o, cara, x < -.06 || x > .02 && x < .07 ? claro : x < .09 ? medio : oscuro, .02, aa); forma(o, canto, x < -.012 ? claro : x < .014 ? medio : oscuro, .02, aa); o.rgb = mix(o.rgb, vec3(1.6), destello * step(.05, o.r));
      } else if (tipo < 6.5) { // caramelo: rojo y blanco con un hilo verde
        float f = fract((y + x * 1.7) * 1.7 - T * .35); forma(o, ax - .085, (f < .44 ? ${C('#ff2f45', 1.05)} : f > .67 && f < .77 ? ${C('#35c069')} : ${C('#fffaf0', 1.05)}) * (x > .035 ? .76 : 1.), .026, aa); if (abs(x + .042) < .011 && fract(y * .8) < .7) o.rgb = vec3(1.12);
      } else if (tipo < 7.5) { // enredadera
        float t = x - sin(y * 3.1) * .045; forma(o, abs(t) - .036, t < -.008 ? ${C('#4db35c')} : ${C('#2f8f46')}, .02, aa);
        float n = floor(y / .3), f = (fract(y / .3) - .35) * .3, lado = mod(n, 2.) < 1. ? 1. : -1.; f /= 1.6; forma(o, hoja(vec2(t / 1.6, f), lado) * 1.6, f * 1.6 > (t * lado - .1) * .8 ? ${C('#8be05a')} : ${C('#4db848')}, .018, aa);
        float fl = floor((y + .6) / 1.5), fy = mod(y + .6, 1.5) - .75, an = atan(fy, t) + T * .4, d = length(vec2(t, fy)); forma(o, d - (.12 + .04 * cos(an * 5.)), d < .042 ? ${C('#ffd23f')} : mod(fl, 3.) < 1. ? ${C('#ff8ac4')} : mod(fl, 3.) < 2. ? ${C('#fff6ee')} : ${C('#b79bff')}, .018, aa);
      } else if (tipo < 9.5) { // hielo: una vara con cristales que asoman
        float s = step(0., x), f = (y - ax * .9) * 2.3 + s * .43, n = floor(f), pico = 1. - abs(fract(f) * 2. - 1.), r = .05 + .17 * pico * pico * step(.12, h1(n + s * 17.)) * (.55 + .45 * h1(n * 3. + s)); float brillo = smoothstep(.05, 0., abs(fract(y / 4. - T * .4) - .5) * 4. - .12);
        forma(o, ax - r, ax > r - .02 ? ${C('#f4fdff', 1.15)} : x < -.012 ? ${C('#bff0ff', 1.1)} : x < .03 ? ${C('#7fd4ff', 1.05)} : ${C('#4aa8f0')}, .02, aa); o.rgb = mix(o.rgb, vec3(1.5), brillo * .8);
      } else if (tipo < 10.5) { // telaraña: tres hebras y arquitos entre ellas
        float w = .115 + .012 * sin(y * 5.), g = min(min(abs(ax - w), ax) - .011, abs(fract((y + (ax < w ? sin(ax / w * 3.1416) : 0.) * .07) * 3.4) - .5) / 3.4 - .009); g = max(g, ax - w - .012); forma(o, g, vec3(1.1), .013, aa);
        if (ax < w) o = vec4(mix(${C('#dfe6ff')}, o.rgb, o.a), max(o.a, .14));
      } else { // corazones ensartados: un latido corre hacia el globo
        forma(o, ax - .018, ${C('#ff9fc4')}, .014, aa); float n = floor(y / .4), late = pow(max(0., sin(n * .8 - T * 6.)), 4.), m = .115 + .035 * late; vec2 q = vec2(x, (fract(y / .4) - .5) * .4) / m; float d = corazon(q) * m;
        forma(o, d, q.x < -.12 && q.y > .1 ? ${C('#ffc0d4', 1.1)} : mod(n, 2.) < 1. ? ${C('#ff2f62', 1.1)} : ${C('#ff7fae', 1.05)}, .02, aa);
      }
      salir(o);
    }`],
  // ---------- Estela: una cinta por donde pasó el jugador. x: -1 a 1; y: 0 en la espalda, 1 en la punta. vProp: cuántas veces más larga que ancha ----------
  estela: [`
    attribute vec2 donde; varying vec2 p; varying float vLejos, vProp;
    void main(){ p = donde; vProp = modelMatrix[0].x; vec4 v = viewMatrix * vec4(position, 1.); vLejos = length(v.xyz); gl_Position = projectionMatrix * v; }`, `
    varying vec2 p; varying float vProp;
    void main(){
      float x = p.x, y = p.y, ax = abs(x), aa = max(fwidth(x), .004), cerca = smoothstep(3., 9., vLejos); vec4 o = vec4(0.);
      if (tipo < 1.5) { // cometa: el centro late y los bordes se deshilachan en hebras
        float r = .74 * pow(1. - y, .75), h = ruido(vec2(x * 5., y * 5. - T * 9.)), k = ax + (h - .5) * .45 * y; vec3 c1 = pal < .5 ? ${C('#7fe9ff', 1.1)} : pal < 1.5 ? ${C('#ffb3d4', 1.1)} : ${C('#ffe88a', 1.15)}, c2 = pal < .5 ? ${C('#2f7dff')} : pal < 1.5 ? ${C('#ff4f94')} : ${C('#ff9f1f')};
        forma(o, k - r, k < r * (.3 + .1 * sin(y * 22. - T * 26.)) ? vec3(1.5) : k < r * .66 ? c1 : c2, 0., aa); o.a *= 1. - y * y * y;
      } else if (tipo < 2.5) { // fuego: lenguas en gancho hacia atrás
        float s = step(0., x), f = (y - ax * .1) * 6. - T * 4.6 + s * .5, n = floor(f), lengua = pow(fract(f), 1.6) * (.25 + .5 * h1(n + s * 31.)), r = (.3 + lengua) * pow(1. - y, .55) * smoothstep(-.05, .08, y);
        pinta(o, ax - r, fuego(ax < r * .36 ? 0. : ax < r * .68 ? 1. : 2.), contornoFuego(), .05, aa); o.a *= 1. - smoothstep(.8, 1., y);
      } else if (tipo < 3.5) { float r = .8, k = x + sin(y * 9. - T * 7.) * .1 * y; forma(o, abs(k) - r, arco(floor((k + r) / (2. * r) * 6.)), .07, aa); o.a *= .95 * (1. - smoothstep(.55, 1., y)); }
      else { // bandera: tela que flamea, con pliegues, borde de tinta y la punta en dos picos
        float f = y * 9. - T * 9.5, r = mix(.4, .78, smoothstep(0., .1, y)), k = x + sin(f) * .15 * smoothstep(0., .5, y), pliegue = cos(f - x * .5), fin = .97 - .1 * (1. - abs(k) / r), d = max(abs(k) - r, (y - fin) * 14.);
        forma(o, d, texture2D(tela, vec2(y * vProp / ${PROPORCION.toFixed(1)} - .1, .5 + .5 * k / r)).rgb * (pliegue > .62 ? 1.22 : pliegue < -.55 ? .8 : 1.06), .07, aa); cerca = smoothstep(2., 5., vLejos);
      }
      o.a *= cerca; salir(o); // no tapa la vista si pasa junto a la cámara
    }`],
  // ---------- Aura: un cartel detrás del cuerpo, casi vacío en el medio para no tapar el camino. ----------
  aura: [`
    varying vec2 p; varying float vLejos;
    void main(){ vec3 c = (modelMatrix * vec4(0., .12, 0., 1.)).xyz; vec4 v = viewMatrix * vec4(c, 1.); vLejos = length(v.xyz); v.xyz *= 1. + .55 / max(vLejos, 1.); p = position.xy * 2.3; v.xy += p; gl_Position = projectionMatrix * v; }`, `
    varying vec2 p;
    void main(){
      float aa = max(fwidth(p.x), .004); vec4 o = vec4(0.);
      if (tipo < 1.5) { // eléctrica: púas que saltan del cuerpo y dos arcos que giran
        for (int i = 0; i < 2; i++) {
          float s = float(i) * 31., g = fract(atan(p.y, p.x) / 6.2832 + T * (i == 1 ? -.27 : .22) + float(i) * .5), largo = .3; if (g > largo) continue;
          float u = g / largo, n = g * 34., t = floor(T * 12.) * 3.7 + s, z = mix(h1(floor(n) + t), h1(floor(n) + 1. + t), fract(n)) - .5, grueso = .034 * pow(sin(u * 3.1416), .6), d = abs(length(p * vec2(1.05, .84)) - 1.02 - z * .26) * .72;
          o.rgb = mix(${C('#5a7dff', 1.4)}, o.rgb, step(.01, o.a)); o.a = max(o.a, .45 * sin(u * 3.1416) * pow(max(0., 1. - d / .24), 2.)); forma(o, d - grueso, d < grueso * .5 ? vec3(1.7) : ${C('#5fd6ff', 1.35)}, .022, aa);
        }
        for (int i = 0; i < 7; i++) {
          float k = float(i), t = floor(T * 8. + k * .37) + k * 17., a = (k + h1(t)) * .8976; vec2 e = vec2(cos(a), sin(a)), q = p * vec2(1.05, .84); float u = dot(q, e), v = q.x * e.y - q.y * e.x, fin = 1.08 + .5 * h1(t + 5.), s = clamp((u - .74) / (fin - .74), 0., 1.);
          float zig = (abs(fract(s * 1.6 + h1(t + 9.)) * 2. - 1.) - .5) * .2, d = max(abs(v - zig) * .8 - .062 * (1. - s) - .004, max(.74 - u, u - fin)); forma(o, d, v < zig ? ${C('#fff2a0', 1.35)} : ${C('#ffce1f', 1.2)}, .026, aa);
        }
      } else if (tipo < 2.5) { // corazones: un latido que se abre
        for (int i = 0; i < 2; i++) { float f = fract(T * .85 + float(i) * .5), m = .85 + .95 * (1. - pow(1. - f, 2.2)), d = abs(corazon((p - vec2(0., .1)) / m) * m + .05) - .075 * (1. - f); float a = 1. - smoothstep(-aa, aa, d); o = vec4(mix(o.rgb, f < .35 ? ${C('#ff8ab4', 1.2)} : ${C('#ff4f86', 1.1)}, a), max(o.a, a * (1. - f * f))); }
      } else { // estrellas: rayos que giran despacio
        float r = length(p), n = (atan(p.y, p.x) + T * .35) / 6.2832 * 14., f = abs(fract(n) - .5) * 2., largo = 1.45 + .35 * mod(floor(n), 2.) + .08 * sin(T * 5. + floor(n)); float rayo = step(.5, f) * smoothstep(largo, largo - .5, r) * smoothstep(.45, .8, r);
        o = vec4(mix(${C('#ffd23f', 1.2)}, ${C('#fff6cc', 1.3)}, smoothstep(1.3, .8, r)), rayo * .62);
      }
      salir(o);
    }`],
  // ---------- Figuras sueltas. tipo es cómo se mueven: 0 nacen en el camino, 1 suben, 2 orbitan, 3 caen, 5 saltan, 6 se sueltan del hilo ----------
  figuras: [`
    attribute vec4 azar, nace; uniform float T, tipo, fig, talla; varying vec2 p; varying float vLejos, vAzar, vAlfa, vEdad;
    float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
    void main(){
      vec3 o = modelMatrix[3].xyz, c; float edad = 0., m = 0., giro = 0., voltea = 1.; bool lejana = tipo < .5;
      if (tipo < .5) {
        bool leve = fig > 3.5 && fig < 5.5; edad = (T - nace.w) / (leve ? .5 + azar.y * .35 : .75 + azar.y * .4); c = nace.xyz + (azar.yzw - .5) * (leve ? .75 : 1.) * (.35 + edad * 1.2); c.y += edad * edad * (fig < .5 ? -.5 : fig > 3.5 && fig < 4.5 ? .7 : -.2);
        m = (.65 + azar.z * .6) * smoothstep(0., .12, edad) * (1. - smoothstep(.45, 1., edad)); if (edad > 1. || edad < 0.) m = 0.; giro = (azar.w - .5) * 9. * edad + azar.z * 6.;
      } else if (tipo < 1.5) { edad = fract(T * .42 + azar.y); float a = azar.x * 18.85 + sin(T * 1.3 + azar.z * 6.) * .4, r = 1. + azar.w * .25; c = o + vec3(cos(a) * r, -.75 + edad * 2.2, sin(a) * r); m = (.75 + azar.z * .5) * smoothstep(0., .15, edad) * (1. - smoothstep(.7, 1., edad)); giro = sin(T * 3. + azar.z * 9.) * .3; }
      else if (tipo < 2.5) { float a = azar.x * 6.2832 + T * 1.9; c = o + vec3(cos(a) * 1.12, .1 + sin(a + .6) * .38, sin(a) * 1.12); m = .75 + .45 * azar.y; giro = T * 1.5 + azar.y * 6.; }
      else if (tipo < 3.5) { edad = fract(T * .3 + azar.y); float a = azar.x * 18.85 + T * .5, r = .6 + azar.w * .6; c = o + vec3(cos(a) * r, 1.45 - edad * 2.4, sin(a) * r); m = (.7 + azar.z * .6) * smoothstep(0., .12, edad) * (1. - smoothstep(.8, 1., edad)); giro = T * (azar.z - .5) * 3.; }
      else if (tipo < 5.5) { float n = floor(T * 2.2 + azar.y), f = fract(T * 2.2 + azar.y), a = h(n + azar.x * 40.) * 6.2832, b = h(n * 1.7 + azar.x * 90.); c = o + vec3(cos(a) * 1.25, -.6 + b * 1.9, sin(a) * 1.25); m = smoothstep(0., .12, f) * (1. - smoothstep(.4, .62, f)); giro = (b - .5) * .9; }
      else { vec3 A = (modelMatrix * vec4(0., -.5, 0., 1.)).xyz, B = (modelMatrix * vec4(0., .5, 0., 1.)).xyz; float L = length(B - A), v = T * .85 + azar.y, n = floor(v); edad = fract(v); c = mix(A, B, min(1., 16. / L) * h(n * 1.3 + azar.x * 70.)) + (vec3(h(n + azar.x * 11.), h(n + azar.x * 23.), h(n + azar.x * 37.)) - .5) * (.3 + edad * 1.3); c.y += edad * (fig > 3.5 && fig < 5.5 ? .7 : -.9); m = (.6 + azar.z * .7) * smoothstep(0., .1, edad) * (1. - smoothstep(.55, 1., edad)); giro = azar.z * 6. + (azar.w - .5) * 6. * edad; }
      if (fig > .5 && fig < 1.5 || fig > 7.5 && fig < 8.5 || fig > 8.5) voltea = .3 + .7 * abs(cos(T * 5. + azar.z * 9.)); // pétalos, papelitos y hojas giran en el aire
      if (fig > 3.5 && fig < 5.5) { m *= .75 + .5 * abs(sin(T * 11. + azar.z * 20.)); giro = 0.; }
      if (fig > 1.5 && fig < 2.5 || fig > 6.5 && fig < 7.5) giro = sin(T * 3. + azar.z * 9.) * .35;
      vec4 v = viewMatrix * vec4(c, 1.); vLejos = length(v.xyz); vAlfa = lejana || tipo > 5.5 ? smoothstep(3., 6.5, vLejos) : smoothstep(1.2, 3.5, vLejos); vAzar = azar.y; vEdad = edad;
      if (tipo > .5 && tipo < 5.5) { vec3 w = v.xyz - (viewMatrix * vec4(o, 1.)).xyz; if (w.z > 0.) m *= smoothstep(.6, .95, length(w.xy * vec2(1.15, .72))); } // las que pasan por delante no tapan al personaje
      p = position.xy * 1.25; float s = sin(giro), k = cos(giro); v.xy += mat2(k, s, -s, k) * (p * vec2(voltea, 1.)) * m * talla; gl_Position = projectionMatrix * v;
    }`, `
    uniform float fig; varying vec2 p; varying float vAzar, vAlfa, vEdad;
    float rayito(vec2 q){ vec2 v[6]; v[0] = vec2(.22, .95); v[1] = vec2(-.55, -.12); v[2] = vec2(-.04, -.12); v[3] = vec2(-.22, -.95); v[4] = vec2(.55, .2); v[5] = vec2(.06, .2); float d = dot(q - v[0], q - v[0]), s = 1.; for (int i = 0, j = 5; i < 6; j = i, i++) { vec2 e = v[j] - v[i], w = q - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(b, b)); bvec3 c = bvec3(q.y >= v[i].y, q.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; } return s * sqrt(d); }
    float estrella(vec2 q){ float a = atan(q.x, q.y), n = 6.2832 / 5.; a = abs(mod(a + n * .5, n) - n * .5); q = length(q) * vec2(sin(a), cos(a)); vec2 A = vec2(0., .95), B = vec2(sin(n * .5), cos(n * .5)) * .47, e = B - A, w = q - A; return (e.x * w.y - e.y * w.x) / length(e); }
    void main(){
      float aa = max(fwidth(p.x), .01), d; vec4 o = vec4(0.);
      if (fig < .5) forma(o, estrella(p), vAzar < .34 ? ${C('#fff3b8', 1.25)} : vAzar < .75 ? ${C('#ffd23f', 1.15)} : ${C('#ff9fd0', 1.1)}, .14, aa);
      else if (fig < 1.5) { vec2 q = p; q.y += .1; d = max(length(q * vec2(1.35, 1.)) - .72, .16 - length(q - vec2(0., .78))); vec3 c = vAzar < .5 ? ${C('#ffb3d6', 1.05)} : ${C('#ff8cc2', 1.05)}; forma(o, d, abs(q.x) < .05 && q.y < .3 ? ${C('#e0609c')} : q.x < 0. ? c * 1.15 : c, .13, aa); }
      else if (fig < 2.5) forma(o, corazon(p), p.x < -.12 && p.y > .1 ? ${C('#ffb3c4', 1.1)} : ${C('#ff3a62', 1.1)}, .14, aa);
      else if (fig < 3.5) { d = copo(p); pinta(o, d, ${C('#eefaff', 1.2)}, ${C('#2f6fd0')}, .1, aa); }
      else if (fig < 4.5) { d = length(p * vec2(1., 1.25 - .5 * vEdad)) - .8; o = vec4(fuego(vEdad < .3 ? 0. : vEdad < .6 ? 1. : 2.), 1. - smoothstep(-aa, aa, d)); }
      else if (fig < 5.5) { vec2 q = abs(p); d = pow(pow(q.x, .55) + pow(q.y, .55), 1.82) - .95; o = vec4(mix(pal < .5 ? ${C('#8feaff', 1.3)} : ${C('#ffd84a', 1.3)}, vec3(1.8), step(d, -.5)), 1. - smoothstep(-aa * 2., aa * 2., d)); }
      else if (fig < 6.5) forma(o, rayito(p), p.x + p.y * .4 < .02 ? ${C('#fff3a8', 1.4)} : ${C('#ffd02a', 1.2)}, .15, aa);
      else if (fig < 7.5) forma(o, corazon(p), texture2D(tela, vec2(.01, vAzar)).rgb * 1.1, .16, aa);
      else if (fig < 8.5) { vec2 q = abs(p) - vec2(.5, .72); forma(o, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .08, texture2D(tela, vec2(.06 + .3 * fract(vAzar * 7.), .1 + .8 * vAzar)).rgb * 1.1, .14, aa); }
      else { d = length(vec2(p.x * 1.9, p.y)) - .85 + .25 * abs(p.y); forma(o, d, abs(p.x) < .05 ? ${C('#2f8f46')} : p.x < 0. ? ${C('#8be05a')} : ${C('#5cc24a')}, .14, aa); }
      o.a *= vAlfa; salir(o);
    }`],
  // ---------- Golpe: el chispazo de historieta donde se engancha el hilo ----------
  golpe: [`
    varying vec2 p; varying float vLejos, vEdad;
    void main(){ vEdad = modelMatrix[0].x; vec4 v = viewMatrix * vec4(modelMatrix[3].xyz, 1.); vLejos = length(v.xyz); p = position.xy * 1.15; v.xyz *= 1. - 1.6 / max(vLejos, 3.); v.xy += p * (1. + vLejos * .035); gl_Position = projectionMatrix * v; }`, `
    varying vec2 p; varying float vEdad;
    void main(){
      float aa = max(fwidth(p.x), .01), n = atan(p.y, p.x) / 6.2832 * 9. + 9., pico = abs(fract(n) - .5) * 2., crece = 1. - pow(1. - min(1., vEdad * 1.6), 3.), r = length(p), R = crece * mix(.5, .8 + .22 * h1(floor(n + .5) + 3.), pico), hueco = smoothstep(.3, 1., vEdad) * 1.05, d = max(r - R, hueco - r); vec4 o = vec4(0.);
      forma(o, d, r < R * .55 ? vec3(1.35) : tono * 1.15, .05, aa); salir(o);
    }`],
};

// ---------- Materiales y formas, compartidos por todos ----------
const guardados = new Map(), telas = new Map();
function pedir(clase, { tipo = 0, pal = 0, fig = 0, talla = 1, tono = '#ffffff', bandera = -1 } = {}) {
  const k = [clase, tipo, pal, fig, talla, tono, bandera].join(); let m = guardados.get(k); if (m) return m;
  const [vertexShader, fragmentShader] = CLASES[clase], v = (value) => ({ value });
  m = new THREE.ShaderMaterial({ uniforms: { T: reloj, ...niebla, tipo: v(tipo), pal: v(pal), fig: v(fig), talla: v(talla), tono: v(new THREE.Color(tono)), tela: v(bandera < 0 ? null : tejer(bandera)) }, vertexShader, fragmentShader: COMUN + fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  guardados.set(k, m); return m;
}
function tejer(i) {
  if (!telas.has(i)) { const c = document.createElement('canvas'); c.height = 128; c.width = 128 * PROPORCION; dibujar(i, c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; telas.set(i, t); }
  return telas.get(i);
}
const cinta = new THREE.PlaneGeometry(2, 1, 1, 12).translate(0, 0.5, 0), cuadro = new THREE.PlaneGeometry(2, 2);
const al = (n) => { const x = Math.sin(n * 127.1 + 4.7) * 43758.5453; return x - Math.floor(x); };
function figuras(n) {
  const g = new THREE.InstancedBufferGeometry(); g.index = cuadro.index; g.setAttribute('position', cuadro.attributes.position); g.instanceCount = n;
  const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([i / n, al(i), al(i + 50), al(i + 100)], i * 4); g.setAttribute('azar', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('nace', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4)); return g;
}
const quietas = new Map(), rodeo = (n) => { if (!quietas.has(n)) quietas.set(n, figuras(n)); return quietas.get(n); }; // las que no nacen en el camino son iguales para todos
const PUNTOS = 22, SUELTAS = 26, MINIMA = 9, LANZA = 0.09; // MINIMA: desde estos metros por segundo se ve la estela
const malla = (esc, geo, propia) => { const m = new THREE.Mesh(geo); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; m.matrixAutoUpdate = !propia; esc.add(m); return m; }; // después de las nubes, que no guardan profundidad

// Para que la placa prepare los programas al cargar, y no la primera vez que aparece cada efecto
export function calentar(esc) { for (const [k, g] of [['hilo', cinta], ['estela', cinta], ['aura', cuadro], ['figuras', cuadro], ['golpe', cuadro]]) malla(esc, g).material = pedir(k); }
// El color de la niebla cambia con cada mapa
export function ambientar(esc) { niebla.fogColor.value.copy(esc.fog.color); niebla.fogDensity.value = esc.fog.density; }

export function crearAdornos(esc) {
  let hilo = 0, estela = 0, aura = 0, H = null, E = null, A = null, orden = 0, falta = 0, arribaEs = 1, tramo = 0, engancho = -9, tendido = false;
  const m = {}, hay = (k, geo, propia) => (m[k] ||= malla(esc, geo(), propia)); // las mallas se crean recién cuando hacen falta
  const p = Array.from({ length: PUNTOS }, () => new THREE.Vector3()), t = new THREE.Vector3(), l = new THREE.Vector3(), v = new THREE.Vector3(), eje = new THREE.Vector3(0, 1, 0), golpe = new THREE.Vector3();
  const cintaPropia = () => {
    const g = new THREE.BufferGeometry(), d = new Float32Array(PUNTOS * 4), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUNTOS * 6), 3));
    for (let i = 0; i < PUNTOS; i++) { const k = i / (PUNTOS - 1); d.set([1, k, -1, k], i * 4); if (i < PUNTOS - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('donde', new THREE.BufferAttribute(d, 2)); g.setIndex(ix); return g;
  };
  const apagar = () => { for (const k in m) m[k].visible = false; tendido = false; };
  const mandar = (x, ...e) => { const d = x.matrix.elements; [d[0], d[1], d[2], d[12], d[13], d[14]] = e; x.matrixWorldNeedsUpdate = true; }; // la primera columna lleva datos para el dibujo
  function desplegar(cam, ancho) {
    const a = m.cinta.geometry.attributes.position; let largo = 0;
    // Las banderas van siempre con el mismo lado hacia arriba
    if (E.bandera >= 0) { t.copy(p[0]).sub(p[PUNTOS >> 1]); v.copy(cam).sub(p[0]); l.crossVectors(t, v); const y = l.y / (l.length() || 1); if (y * arribaEs < -0.25) arribaEs = -arribaEs; } else arribaEs = 1;
    for (let i = 0; i < PUNTOS; i++) {
      if (i) largo += p[i].distanceTo(p[i - 1]); t.copy(p[Math.max(0, i - 1)]).sub(p[Math.min(PUNTOS - 1, i + 1)]); v.copy(cam).sub(p[i]); l.crossVectors(t, v); const d = l.length(), k = Math.min(1, d / (t.length() * v.length() + 1e-6) * 5); /* vista de punta se afina, en vez de arrugarse */ if (d > 1e-5) l.multiplyScalar(ancho * k * arribaEs / d); else l.set(0, ancho, 0);
      a.setXYZ(i * 2, p[i].x + l.x, p[i].y + l.y, p[i].z + l.z); a.setXYZ(i * 2 + 1, p[i].x - l.x, p[i].y - l.y, p[i].z - l.z);
    }
    tramo = largo; a.needsUpdate = true; mandar(m.cinta, largo / (ancho * 1.56), 0, 0, 0, 0, 0);
  }
  return {
    get hilo() { return hilo; }, get estela() { return estela; },
    vestir(a) {
      ({ hilo, estela, aura } = a); H = HILOS[hilo]; E = estela ? deEstela(estela) : null; A = AURAS[aura]; apagar();
      const bandera = E?.bandera ?? -1, suelta = ([fig, pal, talla], tipo) => pedir('figuras', { tipo, fig, pal, talla, bandera: tipo ? -1 : bandera });
      if (H) { hay('hilo', () => cinta).material = pedir('hilo', { tipo: hilo }); hay('golpe', () => cuadro, true).material = pedir('golpe', { tono: H.golpe }); if (H.cae) hay('cae', () => rodeo(16)).material = suelta(H.cae, 6); }
      if (E?.cinta) hay('cinta', cintaPropia, true).material = pedir('estela', { tipo: E.cinta[0], pal: E.cinta[1], bandera });
      if (E) hay('deja', () => figuras(SUELTAS)).material = suelta(E.deja, 0);
      if (A?.cartel) hay('cartel', () => cuadro, true).material = pedir('aura', { tipo: A.cartel });
      if (A) { const [tipo, fig, pal, talla, n] = A.rodea; hay('rodea', () => rodeo(n)).geometry = rodeo(n); m.rodea.material = suelta([fig, pal, talla], tipo); }
    },
    // El hilo sale disparado de la mano y, al llegar, estalla un chispazo. Es solo el dibujo: el enganche ya ocurrió
    tender(desde, hasta, ahora) {
      if (!H) return; const va = !!hasta; m.hilo.visible = va; if (H.cae) m.cae.visible = va;
      if (va && !tendido) engancho = ahora; else if (!va && ahora - engancho < LANZA) engancho = -9; /* soltó antes de que llegara */ tendido = va; if (va) golpe.copy(hasta);
      const edad = (ahora - engancho - LANZA) / 0.3; m.golpe.visible = edad >= 0 && edad < 1; if (m.golpe.visible) mandar(m.golpe, edad, 0, 0, golpe.x, golpe.y, golpe.z);
      if (!va) return; t.copy(hasta).sub(desde); const d = t.length(), largo = d * Math.min(1, Math.max(0.05, (ahora - engancho) / LANZA)); t.divideScalar(d || 1);
      for (const x of H.cae ? [m.hilo, m.cae] : [m.hilo]) { x.position.copy(desde).addScaledVector(t, largo / 2); x.quaternion.setFromUnitVectors(eje, t); x.scale.set(1, largo, 1); }
    },
    // viento: en el vestuario el personaje casi no se mueve, así que la estela se la lleva el aire
    mover(centro, espalda, cam, dt, ahora, vel, visible, viento, dash) {
      reloj.value = ahora; if (!E && !A) return; const rapidez = vel.length(), anda = !!visible && (!!viento || rapidez > MINIMA);
      if (E) {
        const s = 1 - Math.exp(-dt * Math.max(60, rapidez * (E.bandera >= 0 ? 2.1 : 1.7))); // a más velocidad se acorta, para que no pase de unos 12 metros
        for (let i = PUNTOS - 1; i > 0; i--) { p[i].lerp(p[i - 1], s); if (viento) p[i].addScaledVector(viento, dt); } p[0].copy(espalda);
        if (E.cinta) { m.cinta.visible = anda; if (anda) desplegar(cam, E.cinta[2] * (dash ? 1.35 : 1) * (viento ? 1 : Math.min(1, (rapidez - MINIMA) / 10, 0.06 + Math.max(0, tramo - 2.5) / 4))); }
        const a = m.deja.geometry.attributes.nace; if (viento) for (let i = 0; i < SUELTAS; i++) a.setXYZ(i, a.getX(i) + viento.x * dt, a.getY(i) + viento.y * dt, a.getZ(i) + viento.z * dt);
        if (anda && (viento || !E.cinta || tramo > 3)) for (falta -= dt; falta <= 0; falta += E.bandera >= 0 ? 0.07 : 0.042) { const o = E.bandera >= 0 ? p[PUNTOS - 3] : espalda; a.setXYZW(orden, o.x, o.y, o.z, ahora); orden = (orden + 1) % SUELTAS; } else falta = 0;
        if (anda || viento) a.needsUpdate = true; m.deja.visible = !!visible;
      }
      if (A) { m.rodea.position.copy(centro); m.rodea.visible = !!visible; if (A.cartel) { mandar(m.cartel, 0, 0, 0, centro.x, centro.y, centro.z); m.cartel.visible = !!visible; } }
    },
    apagar, reset(o) { p.forEach((q) => q.copy(o)); if (m.deja) { m.deja.geometry.attributes.nace.array.fill(-99); m.deja.geometry.attributes.nace.needsUpdate = true; } },
  };
}
