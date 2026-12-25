// Aspecto de los cinco mapas que llegaron después: luz, colores, fachadas y plantas. Mismo formato que estilos.js.
//  niebla: qué tan espesa. sinCumulos: sin nubes alrededor. cielo: 'liso' es sin sol ni estrellas
import * as THREE from 'three';
import { mergeGeometries } from 'three'; // viene en el mismo archivo: herramientas/preparar.mjs
import { LISA } from './estilos.js';

export const ESTILOS_NUEVOS = {
  // Ladrillo, cobre y relojes enormes
  reloj: {
    luces: [
      { alto: '#2f7f9c', medio: '#e9c68e', bajo: '#ffe4ac', sol: '#ffcf80', sombra: '#8c7c9e', nube: '#fff0d2', altura: 0.42 },
      { alto: '#3c3068', medio: '#cc7468', bajo: '#ffc27c', sol: '#ffab5e', sombra: '#7f649c', nube: '#ffd4b4', altura: 0.28 },
    ],
    familias: [['#8f4636', '#2f6a6c', '#b87a3e', '#6a4152', '#d2a463'], ['#7d4a3c', '#3b5f78', '#c08a48', '#5a6a4c', '#a8584a']],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y); vec2 l = abs(fract(vL.xz / 2.4) - .5);
      c = vS.y > .5 ? mix(vec3(.55, .42, .34), vec3(.7, .56, .44), hash2(floor(vL.xz / 1.2))) : mix(vec3(.2, .44, .42), vec3(.4, .66, .56), fbm(vL.xz * .6 + vS.x));
      c *= 1. - .28 * cerca * smoothstep(.44, .49, max(l.x, l.y)); c = b < .6 ? vec3(.78, .5, .2) : c * (.74 + .26 * smoothstep(.6, 2.4, b));`,
    pared: `${LISA} vec2 lad = vec2(s / 1.5 + .5 * mod(floor(v / .62), 2.), v / .62), jl = abs(fract(lad) - .5);
      c = vC1 * (.84 + .28 * fbm(vec2(s, v) * .4 + vS.x)); c *= .92 + .16 * hash2(floor(lad) + vS.x); c *= 1. - .24 * cerca * max(smoothstep(.45, .49, jl.x), smoothstep(.38, .47, jl.y));
      float n = max(1., floor(2. * w / 4.4)), an = 2. * w / n, xx = (s + w) / an, id = floor(xx), x = abs((xx - id - .5) * an), piso = floor((v - 12.) / 6.4), f = v - 12. - piso * 6.4;
      if (v > 12. && H - v > 1.4) { float y = f - 2.2, d = y < 0. ? length(vec2(x, y)) : x, q = az(id * 3.1 + piso * 7.7 + cara);
        if (d < 1.3 && f < 5.2) { c = vec3(.76, .5, .22) * (.8 + .3 * ruido(vec2(s * 5., v))); if (d < 1. && f < 4.95) { bool reja = min(x, abs(mod(f, 1.1) - .55)) < .06; c = reja ? vec3(.3, .2, .12) : vec3(.1, .09, .13); if (!reja) totalEmissiveRadiance += step(.35, q) * vec3(1.25, .7, .25) * (.45 + .45 * az(id + piso)); } } }
      if (v < .9 || abs(v - 11.4) < .38) { c = vec3(.8, .5, .21) * (.8 + .35 * ruido(vec2(s * 1.3, v * 3.))); float rem = length(vec2((fract(s / 1.6) - .5) * 1.6, v < .9 ? v - .45 : v - 11.4)); if (rem < .15) c *= 1.45; }
      float R = min(4.3, w * .64); vec2 p = vec2(s, 6. - v); float rr = length(p);
      if (rr < R + .5) { c = vec3(.86, .56, .22) * (.75 + .5 * smoothstep(R + .5, R, rr));
        if (rr < R) { c = vec3(1., .93, .78); totalEmissiveRadiance += vec3(.42, .32, .16); float a = atan(p.x, p.y), k = abs(fract(a / 6.28318 * 12. + .5) - .5) / 12. * 6.28318 * rr, h1 = az(cara) * 6.28318, h2 = h1 * 12.; bool negro = rr > R * .74 && rr < R * .92 && k < .17 || abs(rr - R * .96) < .06;
          vec2 m1 = vec2(sin(h1), cos(h1)), m2 = vec2(sin(h2), cos(h2)); if (length(p - m1 * clamp(dot(p, m1), 0., R * .5)) < .24 || length(p - m2 * clamp(dot(p, m2), 0., R * .76)) < .15 || rr < .42) negro = true;
          if (negro) { c = vec3(.13, .08, .1); totalEmissiveRadiance *= .1; } } }
      c *= 1. - .32 * smoothstep(H * .55, H, v);`,
    isla: ['#8a7a52', '#8c5a3c', '#6a463e', '#40303e'], hojas: ['#c98a3c', '#b8703a', '#d9a850'], matas: ['#6f7a4a', '#8a8a52', '#a8683c', '#56684a'],
    planta: 'chimenea', capas: ['#8f4636', '#6a4152', '#2f6a6c'], balcones: 0, toldos: 0, tanques: 0.35, arboles: 0.7, luz: '#ffb85a', grandes: true, ropa: false, soga: '#4a3038',
    aire: { grande: 'vec3(1., .74, .36)', chico: 'uSol * 1.2', cae: -0.4, viento: 1.2 },
  },
  // Columnas y arcos bajo el agua, con corales
  mar: {
    luces: [
      { alto: '#0a5a8c', medio: '#1c9db0', bajo: '#74d6c6', sol: '#d8fff2', sombra: '#2b8398', nube: '#efe3ae', altura: 0.92 },
      { alto: '#0b3a70', medio: '#2277a8', bajo: '#6fc6d6', sol: '#c6f2ff', sombra: '#2a6796', nube: '#d6dcb4', altura: 0.86 },
    ],
    familias: [['#e2d6b2', '#c9d0b0', '#eedcb8', '#b4c8b4'], ['#d8cdb6', '#bccbc0', '#e8d2b0', '#c6bfa4']],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y), m = fbm(vL.xz * .45 + vS.x); vec2 l = abs(fract(vL.xz / 2.6) - .5); c = vC1 * (.82 + .26 * hash2(floor(vL.xz / 2.6))) * (1. - .3 * cerca * smoothstep(.45, .49, max(l.x, l.y)));
      c = mix(c, mix(vec3(.95, .86, .6), vec3(.86, .74, .48), ruido(vL.xz * 1.4)), smoothstep(.4, .56, m + vS.y * .25)); float ca = abs(ruido(vL.xz * .6 + vS.x) - .5); c += vec3(.3, .5, .44) * smoothstep(.07, 0., ca) * .6; c *= .78 + .22 * smoothstep(0., 1.4, b);`,
    pared: `${LISA} c = mix(vC1, vC2, .5 * fbm(vec2(s * .4, v * .3) + vS.x)); bool friso = v < 3.4 || H - v < 2.;
      float n = max(1., floor(2. * w / 5.2)), an = 2. * w / n, xx = (s + w) / an, id = floor(xx), x = abs((xx - id - .5) * an), piso = floor((v - 3.4) / 10.5), f = v - 3.4 - piso * 10.5, q = az(id * 3.1 + piso * 7.7 + cara);
      if (friso) { c *= abs(v - 3.) < .28 || v < .5 ? 1.12 : .94; if (v > 1. && v < 2.5) { vec2 g = vec2((fract(s / 2.1) - .5) * 2.1, v - 1.75); float d = length(g); c *= d < .58 && d > .38 || d < .16 ? .62 : 1.; } }
      else { float col = an * .5 - x; if (col < .95) c *= f < .7 ? 1.1 : .66 + .5 * smoothstep(.02, .24, abs(fract(s / .46) - .5));
        else { float y = f - 3.1, d = y < 0. ? length(vec2(x, y)) : x, R = an * .5 - .95; if (d > R - .4) c *= 1.06; else { float hondo = smoothstep(1., 9., f); c = mix(vec3(.05, .24, .32), vec3(.03, .12, .2), hondo); totalEmissiveRadiance += (step(.72, q) * vec3(.5, 1., .75) * .5 + vec3(.02, .16, .17)) * (1. - .75 * hondo) * (.6 + .4 * ruido(vec2(s * 1.5, v))) * smoothstep(R - .3, 0., d); } } }
      float m = fbm(vec2(s * .42, v * .34) + vS.x * 1.7), gr = ruido(vec2(s, v) * 3.4); if (m > .6) c = mix(c, (az(floor(vS.x) + cara) > .5 ? vec3(1., .42, .46) : vec3(1., .62, .26)) * (.6 + .6 * gr), smoothstep(.6, .66, m));
      float alga = fbm(vec2(s * .6 + 9., v * .12) + vS.x); c = mix(c, vec3(.16, .5, .34) * (.7 + .5 * gr), smoothstep(.56, .7, alga + .12 * v / H));
      float ca = abs(ruido(vec2(s, v) * .5 + vS.x) - .5); c += vec3(.32, .52, .46) * smoothstep(.07, 0., ca) * (1. - .8 * smoothstep(0., H * .7, v)) * .7;
      c = mix(c, vec3(.08, .34, .42), .55 * smoothstep(H * .2, H, v));`,
    isla: ['#eedaa0', '#c29a74', '#5f8f90', '#2a6076'], hojas: ['#ff6a7c', '#ff9c48', '#e86fd2', '#ffd45e', '#9a86ff'], matas: ['#ff8a6a', '#3fae7a', '#e070c0', '#57c08a', '#ffc860'],
    planta: 'coral', capas: ['#e2d6b2', '#c9d0b0'], balcones: 0, toldos: 0, tanques: 0, arboles: 0.95, luz: null, ropa: false, soga: '#2f7f5f',
    aire: { grande: 'vec3(.75, 1.05, 1.1)', chico: 'vec3(.6, .95, .95)', cae: -2.4, viento: 0.3, todos: true }, niebla: 0.0046, sinCumulos: true, cielo: 'liso',
  },
  // Carpas a rayas y bombitas
  feria: {
    luces: [
      { alto: '#2a3288', medio: '#e2709c', bajo: '#ffc680', sol: '#ffb272', sombra: '#7c5fbc', nube: '#ffd2da', altura: 0.26 },
      { alto: '#1d7ccc', medio: '#8fd8f0', bajo: '#fff0c4', sol: '#ffe6a8', sombra: '#7aa6e6', nube: '#ffffff', altura: 0.55 },
    ],
    familias: [['#e33f3c', '#2f72d4', '#f4b82e', '#2fa88c', '#8c52c4'], ['#e8543a', '#2a93c0', '#f6c244', '#d94a86', '#4a5fd0']],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y), a = atan(vL.x, vL.z); if (vS.y > .5) { vec2 l = abs(fract(vec2(vL.x / 1.1, vL.z / 6.)) - .5); c = mix(vec3(.74, .5, .32), vec3(.86, .62, .4), hash2(floor(vec2(vL.x / 1.1, vL.z / 6.)))) * (1. - .3 * cerca * smoothstep(.43, .49, l.x)); }
      else c = fract(a / 6.28318 * 8.) < .5 ? vC1 : vec3(1., .96, .88); c = b < .5 ? vec3(1., .82, .4) : c * (.8 + .2 * smoothstep(.5, 2., b));`,
    pared: `${LISA} float k0 = az(cara), paso = 2. * w / max(2., floor(2. * w / 4.) * 2.), r = floor((s + w) / paso); bool raya = mod(r, 2.) < .5; c = raya ? vC1 : vec3(1., .96, .88); c *= .9 + .16 * fbm(vec2(s * .8, v * .3) + vS.x);
      float cuerpo = H - 5.6; vec2 bo;
      if (v < 4.6) { float ond = 3.1 + .8 * abs(sin(s * 3.14159 / 2.2)); if (v < ond) c = vC2 * (.94 + .1 * ruido(vec2(s, v))); if (abs(v - ond) < .17) c = vec3(1., .84, .42); if (v < .5) c = vec3(1., .84, .42); vec2 e = vec2((fract(s / 2.2) - .5) * 2.2, v - 1.9); float an = atan(e.x, -e.y), es = length(e) * (1. + .32 * cos(an * 5.)); if (es < .62) c = vec3(1., .93, .7); }
      else if (H - v < 5.6) { float f = 5.6 - (H - v); // puesto de premios abajo de todo
        if (f < .5) c = vec3(1., .84, .42); else if (f < 1.7 + .3 * abs(sin(s * 3.14159 / 1.1))) c = fract(s / 2.2) < .5 ? vC2 : vec3(1., .97, .9);
        else if (f < 4.5) { c = vec3(.24, .12, .26); totalEmissiveRadiance += vec3(.55, .28, .12) * smoothstep(4.5, 1.6, f); vec2 g = vec2(s / 1.3, (f - 1.7) / 1.4), o = floor(g), p = (fract(g) - .5) * vec2(1.3, 1.4); float h = az(o.x * 5.3 + o.y * 2.7 + cara); if (length(p) < .46) { c = h > .75 ? vec3(1., .8, .2) : h > .5 ? vec3(.95, .35, .5) : h > .25 ? vec3(.35, .75, .95) : vec3(.5, .85, .4); totalEmissiveRadiance += c * .3; } } else c = vC1 * .8; }
      else { float n = max(1., floor(2. * w / 6.)), an = 2. * w / n, xx = (s + w) / an, id = floor(xx), piso = floor((v - 4.6) / 6.6); vec2 p = vec2((xx - id - .5) * an, v - 4.6 - piso * 6.6 - 3.3); float q = az(id * 3.1 + piso * 7.7 + cara), d = length(p); // ventanas redondas con marco y bombitas
        if (H - v > 7.4 && q > .38) { if (d < 1.75) { c = vC2; float a = atan(p.y, p.x) / 6.28318 * 12., m = abs(fract(a) - .5) * d * .52; if (abs(d - 1.45) < .16 && m < .16) { c = vec3(1.); totalEmissiveRadiance += vec3(1.7, 1.15, .5); } } if (d < 1.12) { c = min(abs(p.x), abs(p.y)) < .07 ? vec3(1., .93, .8) : vec3(.12, .14, .3); if (c.x < .5) totalEmissiveRadiance += step(.6, q) * vec3(1.3, .8, .35) * .8; } } }
      bo = vec2((fract(s / 1.4) - .5) * 1.4, v < 6. ? v - 4.9 : H - v - 5.95); float d2 = length(bo); if (d2 < .27) { c = vec3(1.); totalEmissiveRadiance += vec3(1.9, 1.25, .5) * (.75 + .25 * az(floor(s / 1.4))); } else if (abs(bo.y) < .36) c = vC2 * .55;
      c *= 1. - .22 * smoothstep(H * .55, H, v);`,
    isla: ['#7fb04c', '#a8704a', '#7f5044', '#55394a'], hojas: ['#ff5a5a', '#4aa8ff', '#ffd03a', '#5fd08a', '#c77bff'], matas: ['#6fae4c', '#8cc058', '#ff8aa8', '#ffd060'],
    planta: 'racimo', tejados: ['#e33f3c', '#f4b82e', '#2f72d4', '#fff4e0', '#d94a86'], tejadoAlto: 1.55, balcones: 0, toldos: 0, tanques: 0, arboles: 0.85, luz: '#ffd27a', grandes: true, ropa: true, banderines: true, soga: '#5a3a5c',
    aire: { grande: 'vec3(1., .62, .3)', chico: 'vec3(.6, .85, 1.)', cae: 0.9, viento: 0.6, todos: true },
  },
  // Contenedores apilados
  puerto: {
    luces: [
      { alto: '#2f72ac', medio: '#a9d2e2', bajo: '#fbe8ca', sol: '#ffe2b4', sombra: '#7f9ecc', nube: '#f6fafc', altura: 0.48 },
      { alto: '#263c70', medio: '#dc8e6c', bajo: '#ffcb8c', sol: '#ffb272', sombra: '#707aac', nube: '#ffdec8', altura: 0.27 },
    ],
    familias: [['#c8462f', '#2f72a4', '#e2a432', '#3f8c5c', '#8d939c', '#ddd8ca'], ['#b83a4a', '#1f7f8c', '#ee8a34', '#4a5aa8', '#d8c8a0', '#6a9a4a']],
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y); if (vS.y > .5) { c = vec3(.62, .62, .62) * (.85 + .25 * fbm(vL.xz * .7 + vS.x)); if (b < 1.1) c = fract((vL.x + vL.z) / 2.2) < .5 ? vec3(.98, .74, .14) : vec3(.12, .12, .15); }
      else { float t = floor((vL.x + vTam.x) / 5.2), on = abs(fract(vL.z / .7) - .5); c = (az(t * 3.7) > .5 ? vC1 : vC2) * (.76 + .36 * smoothstep(.12, .4, on) * cerca + .18 * (1. - cerca)); c *= .82 + .3 * fbm(vL.xz * .5 + vS.x); if (b < .25) c *= .6; }`,
    pared: `${LISA} float fila = floor(v / 5.2), f = v - fila * 5.2, n = max(1., floor(2. * w / (lx ? 11. : 5.2))), an = 2. * w / n, xx = (s + w) / an, id = floor(xx), x = (xx - id - .5) * an, q = az(id * 3.1 + fila * 7.7 + cara * 1.7), borde = an * .5 - abs(x);
      vec3 k = q < .28 ? vC1 : q < .54 ? vC2 : q < .7 ? vec3(.8, .29, .18) : q < .86 ? vec3(.19, .44, .62) : vec3(.88, .64, .2);
      float on = abs(fract(s / .7) - .5); c = k * mix(.9, .7 + .44 * smoothstep(.12, .38, on), cerca * .85 + .15);
      if (lx) { if (q > .45 && abs(f - 2.3) < .62 && abs(x) < 2.9) { float l = az(floor((x + 2.9) / .72) + id * 9. + fila); if (l > .25 && fract((x + 2.9) / .72) < .74) c = mix(c, vec3(.98, .97, .92), .9); } }
      else { float ba = min(abs(abs(x) - .55), abs(abs(x) - 1.75)); if (abs(x) < .06) c = k * .4; if (ba < .09) c = vec3(.78, .8, .82); if (ba < .3 && abs(f - 3.) < .16) c = vec3(.9, .9, .88); }
      if (f < .34 || f > 4.86 || borde < .28) c = k * .74; if (f < .07 || f > 5.13 || borde < .06) c = vec3(.05, .05, .07);
      if ((f < .5 || f > 4.7) && borde < .5) c = vec3(.3, .3, .33);
      float ox = fbm(vec2(s * .7, v * .25) + vS.x); c = mix(c, vec3(.42, .22, .13), smoothstep(.62, .8, ox) * .7); c *= .9 + .14 * fbm(vec2(s, v) * .5); c *= 1. - .32 * smoothstep(H * .5, H, v);`,
    isla: ['#8f979c', '#6f757c', '#5a5f6c', '#3f4456'], hojas: ['#ffd23a', '#ff8a3a', '#e8edf0'], matas: ['#c8462f', '#2f72a4', '#e2a432', '#8d939c'],
    planta: 'poste', capas: ['#c8462f', '#2f72a4', '#e2a432', '#3f8c5c', '#ddd8ca'], balcones: 0, toldos: 0, tanques: 0.3, arboles: 0.45, luz: '#ffdc8a', ropa: false, soga: '#30343f',
    aire: { grande: 'vec3(.95, .97, 1.)', chico: 'uSol * 1.1', cae: 0.3, viento: 4.5 },
  },
  // Roca violeta con hongos que brillan
  hongos: {
    luces: [
      { alto: '#0b1036', medio: '#22306e', bajo: '#2f7a94', sol: '#b4f0ff', sombra: '#38428a', nube: '#5f8fd8', altura: 0.66 },
      { alto: '#160c36', medio: '#46287a', bajo: '#8f4aa4', sol: '#ffd2f2', sombra: '#4a3484', nube: '#a07ed8', altura: 0.6 },
    ],
    familias: [['#6a5894', '#525e98', '#7c5686', '#4a6a8a'], ['#5f4a86', '#74508c', '#4f5a94', '#86587e']], oscuro: true,
    techo: `vec2 e = vTam.xz - abs(vL.xz); float b = min(e.x, e.y), m = fbm(vL.xz * .5 + vS.x); c = mix(vec3(.13, .36, .36), vec3(.26, .6, .46), m) * (.8 + .4 * ruido(vL.xz * 3.)); vec2 g = vL.xz / 1.5, o = floor(g); float h = hash2(o + vS.x); vec2 p = fract(g) - .5 - (vec2(h, fract(h * 7.3)) - .5) * .6;
      float d = length(p); if (h > .62 && d < .17) { c = vec3(.5, 1., .9); totalEmissiveRadiance += (h > .85 ? vec3(1., .4, .8) : vec3(.2, .9, .8)) * .9; } c *= .72 + .28 * smoothstep(0., 1.6, b);`,
    pared: `${LISA} c = mix(vC1, vC2, fbm(vec2(s * .3, v * .11) + vS.x)); c *= .62 + .62 * fbm(vec2(s * 1.5 + vS.x, v * .16)); c *= 1. - .3 * smoothstep(.55, .7, fbm(vec2(s * .7, v * .5) + vS.x * 2.));
      float g = fbm(vec2(s * .2, v * .09) + vS.x * 1.7), veta = (1. - smoothstep(.003, .013, abs(g - .5))) * smoothstep(.42, .56, ruido(vec2(s, v) * .11 + vS.x * 3.)); c = mix(c, vec3(.3, .9, .85), veta * .7); totalEmissiveRadiance += veta * vec3(.08, .7, .66) * .9;
      vec2 cel = vec2(s / 4.4, v / 5.2), o = floor(cel); float q = az(o.x * 3.1 + o.y * 7.7 + cara), r2 = az(o.x * 7.9 + o.y * 1.3 + cara + 4.); vec2 p = (fract(cel) - .5) * vec2(4.4, 5.2) + vec2(r2 - .5, q - .5) * 1.4; float yy = -p.y;
      if (w - abs(s) > 1.2 && v > 2.4 && H - v > 2.) {
        if (q > .7) { float R = 1. + 1.1 * r2, cap = length(vec2(p.x, yy * 1.55)); vec3 k = r2 < .33 ? vec3(1., .36, .56) : r2 < .66 ? vec3(.3, .92, .86) : vec3(1., .7, .28);
          if (yy > 0. && cap < R) { c = k * (.75 + .35 * smoothstep(R, 0., cap)); totalEmissiveRadiance += k * .34; vec2 lu = vec2(fract(p.x * 1.3 + r2) - .5, fract(yy * 1.7) - .5); if (length(lu) < .2) c = vec3(1., .97, .9); }
          else if (yy <= 0. && yy > -.32 && abs(p.x) < R * .94) { c = vec3(1., .93, .8) * (.7 + .3 * step(.5, fract(p.x * 4.))); totalEmissiveRadiance += k * .75; } else if (yy <= -.32 && yy > -1.3 && abs(p.x) < .26 * R) c = vec3(.86, .82, .88); }
        else if (q < .13) { float d = length(p); if (d < 1.25) { c = vec3(.4, .27, .24); if (d < .98) { bool cruz = min(abs(p.x), abs(p.y)) < .07; c = cruz ? vec3(.36, .24, .22) : vec3(.2, .12, .1); if (!cruz) totalEmissiveRadiance += vec3(1.5, .86, .32) * .85; } } } }
      float mu = .9 + 2.6 * ruido(vec2(s * .8, cara + vS.x)) + .5 * ruido(vec2(s * 4., cara)); if (v < mu) c = mix(vec3(.14, .4, .38), vec3(.28, .64, .48), ruido(vec2(s, v) * 3.));
      c *= 1. - .3 * smoothstep(H * .55, H, v);`,
    isla: ['#2f7a6c', '#54457c', '#3d3464', '#252448'], hojas: ['#ff5f92', '#4fe6d4', '#ffb84c', '#a884ff', '#72f09a'], matas: ['#3f9a86', '#5a4f9c', '#4fd0c0', '#c060b0'],
    planta: 'seta', capas: ['#6a5894', '#525e98'], balcones: 0, toldos: 0, tanques: 0, arboles: 0.95, luz: '#7ffce0', ropa: false, soga: '#2f6a60',
    aire: { grande: 'vec3(.5, 1.5, 1.2)', chico: 'vec3(1.3, .9, .5)', cae: -0.5, viento: 0.4, todos: true }, niebla: 0.0044, sinCumulos: true, cielo: 'liso',
  },
};

// Plantas y adornos chicos de los techos. Mismas medidas que en estilos.js: el piso queda en y = -2,7
export function crearPlantaNueva(tipo, pintar) {
  const juntar = (l) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)));
  const cil = (a, b, h, x, y, z, c, n = 10) => pintar(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c), bola = (r, x, y, z, c = '#ffffff') => pintar(new THREE.SphereGeometry(r, 12, 9).translate(x, y, z), c);
  if (tipo === 'chimenea') return { rigida: true, pintada: true, copa: juntar([cil(0.5, 0.6, 4.4, 0, -0.5, 0, '#ffffff'), cil(0.72, 0.72, 0.35, 0, 1.75, 0, '#c9c0b8'), cil(0.66, 0.66, 0.28, 0, -1.2, 0, '#d8cfc4'), cil(0.26, 0.3, 3, 0.95, -1.2, 0.2, '#e8dccb'), cil(0.4, 0.4, 0.25, 0.95, 0.35, 0.2, '#b8aca0'), pintar(new THREE.TorusGeometry(0.62, 0.16, 6, 12).rotateX(Math.PI / 2).translate(0, 0.3, 0), '#a89c92')]) };
  if (tipo === 'coral') {
    const ramas = [], ARRIBA = new THREE.Vector3(0, 1, 0);
    const rama = (x, y, z, dx, dy, dz, l, r, n) => {
      const v = new THREE.Vector3(dx, dy, dz).normalize(), g = new THREE.CylinderGeometry(r * 0.72, r, l, 6).translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ARRIBA, v)); ramas.push(g.translate(x, y, z));
      const X = x + v.x * l, Y = y + v.y * l, Z = z + v.z * l; ramas.push(new THREE.SphereGeometry(r * 0.95, 7, 5).translate(X, Y, Z));
      if (n) for (let i = 0; i < 3; i++) { const a = i * 2.1 + n * 1.3 + x * 3; rama(X, Y, Z, v.x + Math.cos(a) * 0.75, v.y + 0.35, v.z + Math.sin(a) * 0.75, l * 0.72, r * 0.72, n - 1); }
    };
    rama(0, -2.7, 0, 0.05, 1, 0, 1.5, 0.34, 2); return { copa: juntar(ramas) };
  }
  if (tipo === 'racimo') { const l = [[0, 2.1, 0], [0.85, 1.3, 0.2], [-0.8, 1.45, 0.3], [0.1, 1.2, 0.85], [0.1, 1.35, -0.8]]; return { tronco: new THREE.CylinderGeometry(0.05, 0.05, 4, 5).translate(0, 0.9, 0), color: '#f0e0c8', pintada: true, copa: juntar(l.map(([x, y, z], i) => bola(0.62, x, y - 0.4, z, ['#ffffff', '#ffe2a8', '#ffb8c8', '#c8e8ff', '#e8c8ff'][i]))) }; }
  if (tipo === 'poste') return { rigida: true, pintada: true, brilla: true, copa: juntar([cil(0.12, 0.18, 5.4, 0, 0, 0, '#2a2e38', 6), pintar(new THREE.BoxGeometry(1.9, 0.14, 0.2).translate(0.7, 2.7, 0), '#2a2e38'), pintar(new THREE.BoxGeometry(0.9, 0.24, 0.5).translate(1.4, 2.55, 0), '#ffffff')]) };
  // Hongo con lunares, y otro más chico al lado
  const una = (s, x, z) => {
    const p = [[0.02, 1.15], [0.6, 1.05], [1.15, 0.7], [1.5, 0.15], [1.42, -0.05], [0.3, 0.12]].map(([a, b]) => new THREE.Vector2(a * s, b * s)).reverse(), y = -2.7 + 2.6 * s, l = [pintar(new THREE.LatheGeometry(p, 16).translate(x, y, z), '#ffffff'), cil(0.26 * s, 0.4 * s, 2.7 * s, x, y - 1.3 * s, z, '#8a86ac', 8)];
    for (const [a, b] of [[0, 0.05], [0.7, 0.62], [2.4, 0.7], [4, 0.6], [5.4, 0.72]]) { const R = 1.32 * s * Math.sin(b * 1.5), h = 1.12 * s * Math.cos(b * 1.35); l.push(bola(0.2 * s, x + Math.cos(a) * R, y + h, z + Math.sin(a) * R, '#fff6dc')); }
    return l;
  };
  return { pintada: true, brilla: true, copa: juntar([...una(1, 0, 0), ...una(0.55, 1.25, 0.6)]) };
}
