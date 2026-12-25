// Aspecto de cada temática: luz, colores, fachadas y adornos. La forma del recorrido está en temas.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three'; // viene en el mismo archivo: herramientas/preparar.mjs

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
export const LISA = `bool lx = abs(vCara.x) > .5; float s = lx ? vL.z : vL.x, w = lx ? vTam.z : vTam.x, v = vTam.y - vL.y, H = vTam.y * 2., cara = vCara.x * 3. + vCara.z * 7.;`;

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
  islas: {
    luces: [
      { alto: '#1668c8', medio: '#7fcdf0', bajo: '#eaf6ea', sol: '#fff0c8', sombra: '#86b4ea', nube: '#ffffff', altura: 0.66 },
      { alto: '#4a5cc0', medio: '#f0a0a8', bajo: '#ffd9a0', sol: '#ffc080', sombra: '#8f90dc', nube: '#ffe6da', altura: 0.32 },
    ],
    familias: [['#fbf8f0', '#f3ede0', '#fdfaf4', '#f6e6d6'], ['#fdfaf2', '#f1ece2', '#faf0dc', '#e9f0f6']], neon: ['#2f6fc4', '#2a5aa8', '#3f8fd8', '#2f6fc4', '#e0705a'],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y); vec2 l = vL.xz / 1.5; float pie = smoothstep(.1, .22, abs(ruido(l * 1.3 + vS.x) - .5));
      c = vS.y > .5 ? mix(vec3(.62, .66, .36), vec3(.78, .74, .46), fbm(vL.xz * .6)) : mix(vec3(.98, .97, .93), vec3(.8, .8, .78), pie * .5);
      c = b < .45 ? vec3(1., .99, .96) : c * (.76 + .24 * smoothstep(.45, 2.2, b));`,
    // Cal blanca, zócalo y postigos azules
    pared: casa('vec3(1., .99, .95)', '1.25 + .7 * (1. - sqrt(max(0., 1. - ax * ax / .7)))', 'c *= .95 + .08 * fbm(vec2(s, v) * 1.4 + vS.x);'),
    isla: ['#c9b27a', '#c79a6a', '#a87a5c', '#6f5a58'], hojas: ['#e0489a', '#f06cb0', '#d63f8a', '#7f9f5a', '#8fae66'], matas: ['#e0489a', '#8fae66', '#6f9a54', '#f06cb0'],
    planta: 'arbol', tejados: ['#2f6fc4', '#3f8fd8', '#e0705a'], cupulas: ['#2f6fc4', '#2a5aa8', '#3f8fd8'], balcones: 0.1, toldos: 0.18, tanques: 0.55, arboles: 0.5, luz: '#ffe0a0', ropa: true, banderines: true, soga: '#6a7fa8',
    aire: { grande: 'vec3(1., .5, .75)', chico: 'uSol * 1.2', cae: 0.7, viento: 2.5 },
  },
  otono: {
    luces: [
      { alto: '#4a7fb8', medio: '#f2cf9a', bajo: '#ffe6b8', sol: '#ffd08a', sombra: '#a08cb8', nube: '#fff0d8', altura: 0.42 },
      { alto: '#4b3f80', medio: '#e07a6a', bajo: '#ffc27a', sol: '#ffa45c', sombra: '#8a6a9c', nube: '#ffd4bc', altura: 0.27 },
    ],
    familias: [['#f3e6cc', '#efe0c4', '#f7eddc', '#e6d3b4'], ['#f0e2c8', '#e9d6b8', '#f6ead4', '#dcc8a8']], neon: ['#a8322a', '#b8402e', '#8f2f2c', '#c04a30'],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y), h = fbm(vL.xz * .8 + vS.x); vec2 l = abs(fract(vec2(vL.x / 3.2, vL.z / .8)) - .5);
      c = vS.y > .5 ? mix(vec3(.5, .52, .24), vec3(.68, .6, .3), fbm(vL.xz * .6)) : mix(vec3(.5, .33, .24), vec3(.62, .43, .3), hash2(floor(vec2(vL.x / 3.2, vL.z / .8)))) * (1. - .3 * cerca * smoothstep(.42, .48, max(l.x, l.y)));
      c = mix(c, mix(vec3(.86, .3, .12), vec3(.96, .62, .16), ruido(vL.xz * 3.)), smoothstep(.56, .66, h)); c = b < .5 ? vec3(.2, .22, .28) : c * (.72 + .28 * smoothstep(.5, 2.4, b));`,
    // Madera roja, paneles de papel con luz y un alero oscuro por piso
    pared: `${LISA} float piso = floor(v / 5.), f = v - piso * 5., n = max(1., floor(2. * w / 3.4)), an = 2. * w / n, x = (s + w) / an, id = floor(x); x = abs((x - id - .5) * an);
      float q = az(id * 3.1 + piso * 7.7 + cara), borde = an * .5 - x; c = (q > .55 ? vC1 : vC2 * 1.12) * (.88 + .2 * fbm(vec2(s, v) * .5 + vS.x)); if (q <= .55) c *= 1. - .22 * cerca * step(.86, fract(s * 1.6));
      if (f > 1.7 && f < 4.3 && x < an * .5 - .5 && q > .38) { vec2 r = abs(fract(vec2(x / .62, (f - 1.7) / .65)) - .5); float reja = max(step(.43, r.x), step(.43, r.y));
        c = mix(vec3(.98, .92, .78), vec3(.42, .24, .18), reja); totalEmissiveRadiance += (1. - reja) * step(.66, q) * vec3(1.15, .66, .28) * (.55 + .45 * smoothstep(4.3, 1.9, f)); }
      if (borde < .24 || abs(f - 4.55) < .2) c = vC2 * (.86 + .2 * ruido(vec2(s * 6., v * .7)));
      if (f < .95) { float teja = abs(fract(s / .55) - .5); c = vec3(.2, .23, .3) * (.8 + .7 * f) * (1. - .35 * cerca * smoothstep(.3, .5, teja)); } else if (f < 1.5) c *= .62 + .3 * smoothstep(.95, 1.5, f);
      if (H - v < 1.6) c = vec3(.5, .47, .46) * (.75 + .4 * az(floor(s / 1.3) + floor(v / .8) * 5.)); c *= 1. - .3 * smoothstep(H * .55, H, v);`,
    isla: ['#b0993f', '#8f5f44', '#6f4a42', '#4a3640'], hojas: ['#d9402a', '#ee7a26', '#f4a92e', '#c22f34', '#e85c28'], matas: ['#e07a2e', '#c9452e', '#8f9a44', '#f0b040'],
    planta: 'arbol', tejados: ['#38405a', '#444a5e'], pagoda: ['#a8322a', '#b8402e'], aleros: ['#34405c', '#3d4a68', '#2f4a56'], balcones: 0, toldos: 0, tanques: 0, arboles: 0.8, luz: '#ff6a3a', grandes: true, ropa: true, soga: '#4a2f38',
    aire: { grande: 'vec3(1., .42, .14)', chico: 'vec3(1., .74, .24)', cae: 1.3, viento: 2 },
  },
  volcan: {
    luces: [
      { alto: '#34204e', medio: '#a8404a', bajo: '#ff9a52', sol: '#ffa860', sombra: '#8a5a86', nube: '#a8626a', altura: 0.3 },
      { alto: '#1f2a50', medio: '#6a4a7c', bajo: '#f07a58', sol: '#ffb880', sombra: '#6a6296', nube: '#8f6a86', altura: 0.4 },
    ],
    familias: [['#5a4a58', '#4c4252', '#665260', '#54444c'], ['#4a4658', '#56506a', '#403c50', '#605066']], neon: ['#ff4a18', '#ff5a20', '#f03a1c'],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float g = fbm(vL.xz * .42 + vS.x), veta = 1. - smoothstep(.012, .04, abs(g - .5)); c = mix(vec3(.3, .25, .3), vec3(.44, .36, .4), fbm(vL.xz * 1.3)) * (.75 + .25 * smoothstep(0., 1.8, min(e.x, e.y)));
      c = mix(c, vec3(.9, .3, .08), veta); totalEmissiveRadiance += veta * vC2 * 1.5;`,
    // Columnas de basalto de distinta altura, con vetas de lava que brillan más abajo
    pared: `${LISA} float t = (s + 60.) / 1.5, id = floor(t), x = abs(fract(t) - .5) * 1.5, k = az(id * 3.7 + cara), corte = v + k * 3.4, fila = floor(corte / 3.4);
      c = mix(vC1, vC1 * 1.5, k * .7) * (.8 + .36 * fbm(vec2(s * .7, v * .35) + vS.x)); c *= 1. - .5 * smoothstep(.56, .74, x); c *= 1. - .3 * smoothstep(3.1, 3.4, corte - fila * 3.4); c *= .9 + .2 * az(id + fila * 5.1);
      if (v < k * 1.3) c *= 1.35;
      float hondo = smoothstep(H * .12, H, v), g = fbm(vec2(s * .26, v * .13) + vS.x * 1.3), veta = 1. - smoothstep(.008, .02 + .035 * hondo, abs(g - .5)); veta *= (.35 + .65 * hondo) * (.45 + .55 * cerca);
      c = mix(c, vec3(.95, .24, .07), veta); totalEmissiveRadiance += veta * mix(vC2, vec3(1., .5, .16), veta * .45) * 1.7; totalEmissiveRadiance += vec3(.5, .13, .03) * smoothstep(H * .72, H, v);`,
    isla: ['#4a3f4c', '#5a3438', '#a8402a', '#ff8a34'], hojas: ['#ff8a3a', '#ffb04a', '#ff6a4a', '#d0487a'], matas: ['#5a4a5c', '#6f5060', '#ff8a3a', '#4a4256'],
    planta: 'cristal', capas: ['#5a4a58', '#4c4252'], balcones: 0, toldos: 0, tanques: 0, arboles: 0.7, luz: null, ropa: false, soga: '#3a2a38',
    aire: { grande: 'vec3(1.7, .62, .16)', chico: 'vec3(1.5, .8, .3)', cae: -1.8, viento: 0.8, todos: true },
  },
  dulce: {
    luces: [
      { alto: '#5a8fe8', medio: '#ffc0dc', bajo: '#fff0d0', sol: '#fff0c0', sombra: '#b49af0', nube: '#fff4fa', altura: 0.55 },
      { alto: '#7a5ad0', medio: '#ffa0c8', bajo: '#ffe0b0', sol: '#ffd0a0', sombra: '#a07ae0', nube: '#ffdcf0', altura: 0.34 },
    ],
    familias: [['#ff9fc4', '#fff0d2', '#9fe0d0', '#ffd070', '#c6a6f0', '#ffb8a0'], ['#f58fb8', '#a8d8f8', '#fff2dc', '#ffc890', '#b8e8b0', '#d8b0f4']],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y); vec2 g = vL.xz / 1.15, o = floor(g); float h = hash2(o + vS.x), a = h * 6.28; vec2 p = (fract(g) - .5) * mat2(cos(a), -sin(a), sin(a), cos(a));
      c = mix(vec3(1., .93, .95), vC2 * .5 + .5, .45) * (.92 + .1 * fbm(vL.xz * .7)); vec3 chispa = h < .25 ? vec3(1., .36, .56) : h < .5 ? vec3(.3, .74, .92) : h < .75 ? vec3(1., .78, .2) : vec3(.5, .82, .4);
      if (abs(p.x) < .26 && abs(p.y) < .09) c = mix(c, chispa, cerca * .8 + .2); c *= .82 + .18 * smoothstep(0., 1.8, b);`,
    // Capas de bizcocho y crema, confites y un baño que chorrea del borde
    pared: `${LISA} float capa = mod(v, 5.2), onda = .16 * sin(s * 1.7 + vS.x); c = vC1 * (.93 + .12 * fbm(vec2(s, v) * 1.1 + vS.x)); if (fract(vS.x * 1.7) > .5) { float r = fract((s + v * .8) / 3.4); c = r < .5 ? c : vec3(1., .96, .94); }
      if (abs(capa - 4.4 - onda) < .42) c = vec3(1., .97, .92) * (.94 + .1 * smoothstep(-.4, .4, 4.4 + onda - capa));
      vec2 g = vec2(s / 2.6, (v - 1.8) / 5.2), o = floor(g), p = (fract(g) - .5) * vec2(2.6, 5.2); float q = az(o.x * 3.1 + o.y * 7.7 + cara), d = length(p); if (q > .45 && d < .74 && v > 3. && H - v > 1.4) { c = q > .8 ? vec3(1., .36, .5) : q > .62 ? vec3(.36, .74, .94) : vec3(1., .8, .26); c *= 1. - .3 * smoothstep(.5, .74, d); c += .3 * smoothstep(.2, .05, length(p + vec2(.24, .26))); }
      float chorro = 1.1 + 2.6 * pow(ruido(vec2(s * .95, cara + vS.x)), 1.6) + .22 * sin(s * 4.); if (v < chorro) c = mix(vC2, vec3(1.), .3) * (1.06 - .22 * smoothstep(chorro - .5, chorro, v)); else if (v < chorro + .35) c *= .8;
      c *= 1. - .22 * smoothstep(H * .55, H, v);`,
    isla: ['#ffd9ea', '#c98a5c', '#8f5a44', '#5f3c3c'], hojas: ['#ff6f9f', '#5fc8e8', '#ffc03f', '#8fd860', '#b88af0'], matas: ['#ff9fc4', '#fff0f6', '#9fe0d0', '#ffd070'],
    planta: 'paleta', tejados: ['#ff8fb4', '#9fd8f0', '#ffd070', '#c6a6f0'], tejadoAlto: 1.5, balcones: 0, toldos: 0, tanques: 0, arboles: 0.8, luz: '#ffd0e8', grandes: true, ropa: true, banderines: true, soga: '#a0587c',
    aire: { grande: 'vec3(1., .55, .75)', chico: 'vec3(.7, .95, 1.1)', cae: 0.8, viento: 0.4, todos: true },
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
  if (tipo === 'cristal') {
    const punta = (r, h, x, z, giro, inclina) => { const g = new THREE.CylinderGeometry(r * 0.12, r, h, 5).translate(0, h / 2, 0).rotateX(inclina).rotateY(giro).translate(x, -2.75, z).toNonIndexed(); g.computeVertexNormals(); return g; };
    return { copa: mergeGeometries([punta(0.5, 3.4, 0, 0, 0, 0.05), punta(0.36, 2.3, 0.2, 0.2, 1, 0.42), punta(0.32, 1.9, -0.2, 0.1, 3.4, 0.5), punta(0.28, 1.5, 0, -0.2, 5.2, 0.62)]) };
  }
  if (tipo === 'paleta') {
    // Disco con espiral: gajos blancos y del color de cada una
    const gajos = Array.from({ length: 12 }, (_, i) => pintar(new THREE.CylinderGeometry(1.45, 1.45, 0.42, 4, 1, false, i * Math.PI / 6, Math.PI / 6).rotateX(Math.PI / 2), i % 2 ? '#ffffff' : '#ffd8e4'));
    return { tronco: new THREE.CylinderGeometry(0.11, 0.11, 3, 8).translate(0, 0.4, 0), color: '#fff6ee', pintada: true, copa: mergeGeometries([...gajos, pintar(new THREE.TorusGeometry(1.45, 0.21, 8, 28), '#ffffff')]) };
  }
  return { tronco: new THREE.CylinderGeometry(0.13, 0.24, 2.2, 7), color: '#7a5242', copa: mergeGeometries([blob(1.35, 0, 0.2, 0), blob(1, 1, -0.2, 0.4), blob(0.95, -0.85, -0.1, 0.55), blob(0.9, 0.05, -0.15, -1), blob(0.85, 0.35, 1, 0.1)]) };
}
