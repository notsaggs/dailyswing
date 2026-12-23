// Aspecto de cada temática: luz, colores, fachadas y adornos. La forma del recorrido está en temas.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

// Pared con ventanas y revoque. remate: líneas que se agregan al final
const casa = (crema, dintel, remate = '') => `
  bool lx = abs(vCara.x) > .5; float s = lx ? vL.z : vL.x, w = lx ? vTam.z : vTam.x, v = vTam.y - vL.y, H = vTam.y * 2.;
  float piso = floor(v / 4.4), f = v - piso * 4.4, cara = vCara.x * 3. + vCara.z * 7.; vec3 crema = ${crema};
  bool bajo = H - v < 4.6; c = bajo ? vC2 : vC1;
  c *= .88 + .24 * fbm(vec2(s, v) * .35 + vS.x); c = mix(c, c * .8, cerca * .35 * smoothstep(.55, .8, fbm(vec2(s * 2.5, v * .7) + vS.x)));
  if (v < .8) c = crema; else if (v < 1.) c *= .62;
  if (abs(H - v - 4.6) < .16) c = crema;
  float esq = w - abs(s); if (esq < .42) c = mix(c, crema, .8);
  float n = floor(2. * w / 3.9), an = 2. * w / n, x = (s + w) / an, id = floor(x); x = (x - id - .5) * an;
  float q = az(id * 3.1 + piso * 7.7 + cara);
  if (q > .13 && f > .9 && f < 3.75 && H - v > .5) {
    float ax = abs(x), arco = ${dintel};
    if (ax < .9 && f > arco - .22 && f < 3.6) {
      bool marco = ax > .7 || f < arco || f > 3.42 || ax < .045 || abs(f - 2.35) < .045;
      if (marco) c = crema;
      else { float luzV = step(.62, az(id * 5.3 + piso * 2.1 + cara)), som = smoothstep(arco, arco + .8, f);
        c = mix(vec3(.07, .10, .2), vec3(.28, .38, .52), som * .6); totalEmissiveRadiance += luzV * vec3(1.5, .82, .32) * (.55 + .45 * som); }
    } else if (ax >= .9 && ax < 1.42 && f > 1.2 && f < 3.5 && q > .42) c = vC2 * (.62 + .2 * step(.45, fract(f * 3.6)));
    else if (f >= 3.6 && ax < 1.) c = crema * .9;
  }
  ${remate}
  c *= 1. - .3 * smoothstep(H * .55, H, v);`;
const LISA = `bool lx = abs(vCara.x) > .5; float s = lx ? vL.z : vL.x, w = lx ? vTam.z : vTam.x, v = vTam.y - vL.y, H = vTam.y * 2., cara = vCara.x * 3. + vCara.z * 7.;`;

export const ESTILOS = {
  barrio: {
    luces: [
      { alto: '#3558b8', medio: '#f29a86', bajo: '#ffd39a', sol: '#ffb469', sombra: '#8583d6', nube: '#ffe3cf', altura: 0.34 },
      { alto: '#1f86d6', medio: '#9ad9ee', bajo: '#fdeec6', sol: '#ffe0a3', sombra: '#7ea6e0', nube: '#fffaf0', altura: 0.62 },
      { alto: '#46389c', medio: '#c878c4', bajo: '#ffbf9e', sol: '#ffa673', sombra: '#8d76d0', nube: '#ffdcd8', altura: 0.3 },
      { alto: '#0f7c9c', medio: '#84d9c6', bajo: '#fff0bd', sol: '#ffe29a', sombra: '#68aeba', nube: '#fbffef', altura: 0.52 },
    ],
    familias: [
      ['#e2714f', '#f4d9ae', '#3f9d98', '#e8ab3f', '#f0b7a4', '#fbeeda'],
      ['#e58a93', '#f7e3c8', '#5b86c0', '#f2bd54', '#a58ccb', '#fdf3e4'],
      ['#3e8f8b', '#f6dfb8', '#d9604c', '#f0c267', '#86b8a4', '#fbf0dc'],
      ['#d95b4a', '#fbe4bd', '#33669e', '#ef9f45', '#efc6b4', '#fff4e2'],
    ],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y); vec2 bal = abs(fract(vL.xz / 1.3) - .5);
      c = vS.y > .5 ? mix(vec3(.33, .5, .2), vec3(.5, .62, .25), fbm(vL.xz * .6)) : mix(vec3(.72, .36, .24), vec3(.8, .47, .32), hash2(floor(vL.xz / 1.3))) * (1. - .22 * cerca * smoothstep(.44, .48, max(bal.x, bal.y)));
      c = b < .5 ? vec3(.95, .86, .72) : c * (.72 + .28 * smoothstep(.5, 2.6, b));`,
    pared: casa('vec3(.95, .86, .72)', '1.25 + .55 * (1. - sqrt(max(0., 1. - ax * ax / .56)))'),
    isla: ['#86b04a', '#a06a49', '#7d4f43', '#553a45'], hojas: ['#f29bb7', '#c08be0', '#7fb84f', '#5c9f55', '#f3b14e'], matas: ['#6fa64a', '#8bbb55', '#4f8f57', '#f29bb7'],
    planta: 'arbol', tejados: ['#c9593c', '#b84a3a', '#d8744a', '#4b6f93'], balcones: 0.15, toldos: 0.24, tanques: 0.45, arboles: 0.5, luz: '#ffc36b', ropa: true, soga: '#5b4560',
    aire: { grande: 'vec3(1., .62, .72)', chico: 'uSol * 1.3', cae: 0.9, viento: 0 },
  },
  nieve: {
    luces: [
      { alto: '#3f7fd0', medio: '#a9d3f2', bajo: '#f6e4dc', sol: '#ffe3bd', sombra: '#8fa8e0', nube: '#ffffff', altura: 0.42 },
      { alto: '#2c3f93', medio: '#b98fd0', bajo: '#ffc7b0', sol: '#ffb98c', sombra: '#8a88d8', nube: '#ffe9ea', altura: 0.28 },
    ],
    familias: [['#b5523f', '#7d4a34', '#d99a4a', '#3f6f86', '#e9d2b0'], ['#8f3f3a', '#c98a55', '#4f7a6a', '#6b4532', '#efe0c6']],
    techo: 'vec2 e = vTam.xz - abs(vL.xz); c = mix(vec3(.78, .87, 1.), vec3(1.), fbm(vL.xz * .35 + vS.x)) * (.86 + .14 * smoothstep(0., 2., min(e.x, e.y)));',
    // Tablas horizontales y nieve que cuelga del borde y se junta en las ventanas
    pared: casa('vec3(.96, .9, .82)', '1.25', `if (c == crema || v > 1.) c *= 1. - .16 * cerca * step(.88, fract(v * 1.9));
      float carambano = .8 + 1.5 * pow(ruido(vec2(s * 1.5, cara + vS.x)), 2.) + .5 * ruido(vec2(s * 5., cara)); if (v < carambano || (q > .13 && abs(x) < 1.05 && f > 3.6 && f < 3.95 + .15 * ruido(vec2(s * 3., piso)))) c = vec3(.93, .97, 1.);`),
    isla: ['#eef6ff', '#8f8ea6', '#66627e', '#474560'], hojas: ['#ffffff', '#e6f2ea', '#dcefff'], matas: ['#f3f9ff', '#e3eefb', '#ffffff'],
    planta: 'pino', tejados: ['#f4f9ff', '#e6f0fb', '#ffffff'], tejadoAlto: 1.35, balcones: 0.13, toldos: 0, tanques: 0, arboles: 0.6, luz: '#ffb84d', ropa: false, soga: '#4a4460',
    aire: { grande: 'vec3(1.)', chico: 'vec3(1.05)', cae: 3.2, viento: 1.5, todos: true },
  },
  desierto: {
    luces: [
      { alto: '#2a7fc4', medio: '#f2c48a', bajo: '#ffe0ad', sol: '#ffcf85', sombra: '#b07a8e', nube: '#ffe2bd', altura: 0.5 },
      { alto: '#5a3a8a', medio: '#f0805a', bajo: '#ffc070', sol: '#ff9a50', sombra: '#8f5a90', nube: '#ffc9a0', altura: 0.27 },
    ],
    familias: [['#c9532f', '#e08a4a', '#a83e2c', '#eab06a', '#d56a3c'], ['#b8452f', '#d9773f', '#8f3a35', '#f0bd80', '#cf8a55']],
    techo: 'vec2 e = vTam.xz - abs(vL.xz); c = mix(vec3(.86, .5, .27), vec3(.97, .72, .44), fbm(vL.xz * .4 + vS.x)); c *= .93 + .1 * sin(vL.x * 2.2 + fbm(vL.xz * .3) * 9.) * cerca; c *= .8 + .2 * smoothstep(0., 1.6, min(e.x, e.y));',
    // Capas de roca con grietas, y algunas cuevas con luz adentro
    pared: `${LISA} float capa = vL.y * .62 + fbm(vec2(s * .12, vL.y * .07) + vS.x) * 3.2, k = ruido(vec2(floor(capa * 1.4) * 3.7, vS.x));
      c = mix(vC1, vC2, smoothstep(.25, .75, k)) * (.86 + .3 * k); c = mix(c, vec3(.98, .8, .56), step(.86, k) * .7);
      c *= 1. - .28 * smoothstep(.78, 1., fract(capa * 1.4)); c *= 1. + .3 * fbm(vec2(s * 1.1, vL.y * .3) + vS.x);
      c *= 1. - .5 * smoothstep(.6, .74, fbm(vec2(s * .9 + vS.x, vL.y * .09)));
      float n = floor(2. * w / 5.2), an = 2. * w / n, x = (s + w) / an, id = floor(x), piso = floor(v / 6.), f = v - piso * 6.; x = abs((x - id - .5) * an);
      if (az(id * 3.1 + piso * 7.7 + cara) > .8 && H - v > 1.) { float y = f - 2.6, d = y < 0. ? length(vec2(x, y)) : x; if (d < 1.15 && f < 4.4) { c = d < .85 && f < 4.2 ? vec3(.16, .07, .08) : c * 1.25; if (d < .85 && f < 4.2) totalEmissiveRadiance += vec3(1.1, .48, .14) * smoothstep(1.8, 4.2, f) * step(.5, az(id + piso * 3.)); } }
      c *= 1. - .3 * smoothstep(H * .5, H, v);`,
    isla: ['#e9a765', '#b85a38', '#8c3f35', '#5c2f38'], hojas: ['#5f9a55', '#6fa85a', '#4f8a5a'], matas: ['#d9773f', '#c05a38', '#e8a566', '#7fa05a'],
    planta: 'cactus', capas: ['#d56a3c', '#b8452f', '#e08a4a'], balcones: 0, toldos: 0, tanques: 0, arboles: 0.7, luz: null, ropa: true, banderines: true, soga: '#6a3a35',
    aire: { grande: 'vec3(1., .8, .52)', chico: 'uSol * 1.2', cae: 0.25, viento: 6 },
  },
  noche: {
    luces: [
      { alto: '#0a0f38', medio: '#2f2c86', bajo: '#8a479f', sol: '#a9bcff', sombra: '#34358a', nube: '#9a90e0', altura: 0.42 },
      { alto: '#07182f', medio: '#134f70', bajo: '#2f8f96', sol: '#b0e2ff', sombra: '#17456c', nube: '#78b6c8', altura: 0.4 },
    ],
    familias: [['#262a5c', '#33306e', '#1f3a66', '#3b2a5e'], ['#1d3557', '#27496d', '#2b2f5f', '#1f4a5c']], neon: ['#ff4fa3', '#36e0ff', '#ffb52e', '#8f6bff', '#3dffa8'], oscuro: true,
    techo: 'vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y); c = vS.y > .5 ? mix(vec3(.12, .3, .3), vec3(.2, .4, .34), fbm(vL.xz * .6)) : vec3(.2, .21, .38) * (.8 + .4 * fbm(vL.xz * .7)); if (b < .4) { c = vC2 * .5; totalEmissiveRadiance += vC2 * 1.5; }',
    // Torres con cientos de ventanas y tiras de neón
    pared: `${LISA} c = vC1 * (.85 + .3 * fbm(vec2(s, v) * .3 + vS.x));
      float n = floor(2. * w / 2.3), an = 2. * w / n, x = (s + w) / an, id = floor(x), piso = floor(v / 3.1), f = v - piso * 3.1; x = abs((x - id - .5) * an);
      float q = az(id * 3.1 + piso * 7.7 + cara), lejosV = 1. - smoothstep(120., 260., dd), esq = w - abs(s);
      if (H - v > 1.2 && x < .74 && f > .75 && f < 2.6) { c = vec3(.05, .07, .17); float luzV = step(.6, q); vec3 k = q > .9 ? vC2 : mix(vec3(1., .72, .36), vec3(.6, .82, 1.), step(.78, q)); totalEmissiveRadiance += luzV * k * (.55 + .5 * az(id + piso)) * mix(.55, 1., lejosV) * (x < .05 ? .3 : 1.); }
      if (v < .35) { c = vC2 * .5; totalEmissiveRadiance += vC2 * 1.9; }
      if (fract(vS.x * 1.7) > .45 && esq < .22) { c = vC2 * .4; totalEmissiveRadiance += vC2 * 1.3; }
      if (fract(vS.x * 3.1) > .6 && abs(mod(v, 12.4) - 6.2) < .14) totalEmissiveRadiance += vC2 * 1.2;`,
    isla: ['#2f6a5e', '#4a3f6e', '#352d58', '#221f42'], hojas: ['#8f6bff', '#36a8c8', '#c85fae'], matas: ['#3f7f7a', '#5a4f9a', '#7a4a98'],
    planta: 'arbol', capas: ['#262a5c', '#33306e'], balcones: 0, toldos: 0, tanques: 0.25, arboles: 0.35, carteles: 0.06, luz: '#ff7a3c', grandes: true, ropa: false, soga: '#15153a',
    aire: { grande: 'vec3(1.5, .9, .35)', chico: 'vec3(.5, .75, 1.3)', cae: -0.7, viento: 0.5 },
  },
  selva: {
    luces: [
      { alto: '#2f8fae', medio: '#a5dcc0', bajo: '#f4f2c0', sol: '#ffe9a0', sombra: '#5f9a8c', nube: '#f3fbe6', altura: 0.55 },
      { alto: '#3a5fa8', medio: '#e9a98a', bajo: '#ffe3a0', sol: '#ffc470', sombra: '#6a8a8a', nube: '#fff0d0', altura: 0.3 },
    ],
    familias: [['#b9ab8a', '#a39a80', '#c9bb96', '#8f8f7c'], ['#c2a57e', '#a8937a', '#d3bd92', '#93887a']],
    techo: 'vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y), m = fbm(vL.xz * .5 + vS.x); vec2 l = abs(fract(vL.xz / 2.2) - .5); vec3 piedra = vC1 * (.8 + .3 * hash2(floor(vL.xz / 2.2))) * (1. - .3 * smoothstep(.44, .48, max(l.x, l.y))); c = mix(piedra, mix(vec3(.2, .42, .16), vec3(.45, .6, .22), m), smoothstep(.36, .52, m + vS.y * .3)); c *= .75 + .25 * smoothstep(0., 1.6, b);',
    // Bloques de piedra con relieves, musgo y enredaderas
    pared: `${LISA} float fila = floor(v / 1.7), t = (s + mod(fila, 2.) * 1.4 + 40.) / 2.8, id = floor(t); vec2 l = vec2(abs(fract(t) - .5) * 2.8, abs(fract(v / 1.7) - .5) * 1.7);
      c = mix(vC1, vC2, az(id * 3.1 + fila * 7.7 + cara) * .7) * (.82 + .32 * fbm(vec2(s, v) * .8 + vS.x)); c *= 1. - .42 * max(smoothstep(1.28, 1.36, l.x), smoothstep(.74, .81, l.y));
      float g = mod(fila, 5.); if (g == 1.) { vec2 p = vec2((fract(t) - .5) * 2.8, (fract(v / 1.7) - .5) * 1.7); float d = max(abs(p.x), abs(p.y) * 1.3), m = az(id + fila); if (m > .3 && ((d < .72 && d > .56) || (d < .36 && d > .2) || (m > .7 && abs(p.x) < .09 && d < .6))) c *= .58; }
      float mu = fbm(vec2(s * .35, v * .22) + vS.x); c = mix(c, vec3(.27, .45, .17) * (.8 + .5 * fbm(vec2(s, v) * 1.7)), smoothstep(.56, .72, mu + .18 * (1. - v / H)));
      float hebra = ruido(vec2(s * 1.7 + vS.x, cara)), cae = 1.2 + 11. * hebra * hebra + ruido(vec2(s * 6., cara)); if (hebra > .42 && v < cae) c = mix(vec3(.15, .36, .13), vec3(.42, .62, .2), ruido(vec2(s * 5., v * 3.)));
      c *= 1. - .35 * smoothstep(H * .5, H, v);`,
    isla: ['#5f9a3c', '#7a5a3c', '#5f4a3c', '#3f3a3c'], hojas: ['#4f9a3f', '#6fb04a', '#3f8a4a', '#8fb84a'], matas: ['#3f8a3f', '#5fa84a', '#2f7a4a', '#ff8a5a', '#c86fd0'],
    planta: 'palmera', capas: ['#b9ab8a', '#a39a80', '#8fa070'], balcones: 0, toldos: 0, tanques: 0, arboles: 0.85, luz: null, ropa: false, soga: '#4f8a3a',
    aire: { grande: 'vec3(.62, .85, .3)', chico: 'vec3(1.3, 1.25, .55)', cae: 0.5, viento: 0.8 },
  },
};

// Plantas: tronco apoyado en y = -0,9 y copa con su centro 2,7 por encima del piso
export function crearPlanta(tipo, pintar, deforma) {
  const blob = (s, x, y, z) => deforma(new THREE.SphereGeometry(s, 12, 9), 0.16).translate(x, y, z);
  if (tipo === 'pino') {
    const pisos = [[1.45, 1.9, -0.9], [1.12, 1.7, 0.2], [0.75, 1.5, 1.2]];
    return { tronco: new THREE.CylinderGeometry(0.16, 0.24, 2.2, 7), color: '#6a4538', pintada: true, copa: mergeGeometries(pisos.flatMap(([a, h, y]) => [pintar(new THREE.ConeGeometry(a, h, 9).translate(0, y, 0), '#3f7a62'), pintar(new THREE.ConeGeometry(a * 0.62, h * 0.62, 9).translate(0, y + h * 0.21, 0), '#f6fbff')])) };
  }
  if (tipo === 'cactus') {
    const tubo = (r, h, x, y, z = 0) => new THREE.CapsuleGeometry(r, h, 5, 9).translate(x, y, z), brazo = (r, h, x, y) => new THREE.CapsuleGeometry(r, h, 5, 9).rotateZ(Math.PI / 2).translate(x, y, 0);
    return { copa: mergeGeometries([tubo(0.44, 2.9, 0, -1.1), brazo(0.25, 0.75, 0.6, -1.2), tubo(0.27, 1, 1.08, -0.55), brazo(0.23, 0.6, -0.55, -0.6), tubo(0.25, 0.7, -0.95, -0.1)]) };
  }
  if (tipo === 'palmera') {
    const hojas = Array.from({ length: 9 }, (_, i) => {
      const g = new THREE.PlaneGeometry(0.85, 2.9, 2, 6).rotateX(-Math.PI / 2).translate(0, 0, 1.45), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const z = p.getZ(k), l = z / 2.9; p.setX(k, p.getX(k) * Math.sin(Math.PI * Math.min(1, l * 0.86 + 0.12))); p.setY(k, 0.75 * Math.sin(l * 2.2) - l * l * 1.5 - Math.abs(p.getX(k)) * 0.5); }
      g.computeVertexNormals(); return g.rotateY(i * Math.PI * 2 / 9 + (i % 2) * 0.2).translate(0, 0.9 + (i % 2) * 0.18, 0);
    });
    return { tronco: new THREE.CylinderGeometry(0.13, 0.26, 3.8, 7).translate(0, 0.8, 0), color: '#8a6a48', copa: mergeGeometries(hojas), dosLados: true };
  }
  return { tronco: new THREE.CylinderGeometry(0.13, 0.24, 2.2, 7), color: '#7a5242', copa: mergeGeometries([blob(1.35, 0, 0.2, 0), blob(1, 1, -0.2, 0.4), blob(0.95, -0.85, -0.1, 0.55), blob(0.9, 0.05, -0.15, -1), blob(0.85, 0.35, 1, 0.1)]) };
}
