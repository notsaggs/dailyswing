// Panel del vestuario: solapas, muestras de color y miniaturas hechas con el propio personaje.
import * as THREE from 'three';
import { PIELES, PELOS, TELAS, TINTAS, BORDES, LETRAS, ANIMACIONES, PARTES, cargar, guardar, alAzar } from './aspecto.js';
import { crearPersonaje } from './personaje.js';
import { T as tr } from './idioma.js';
import { ponerNombre, ARCOIRIS } from './rotulo.js';

const SOLAPAS = [
  ['Face|Cara', [['Skin|Piel', 'piel', PIELES], ['Eyes|Ojos', 'ojos'], ['Mouth|Boca', 'boca'], ['Detail|Detalle', 'cara']]],
  ['Hair|Pelo', [['Style|Corte', 'corte'], ['Color', 'pelo', PELOS]]],
  ['Outfit|Ropa', [['Top|Arriba', 'prenda'], ['Number|Número', 'numero'], ['Top color|Color de arriba', 'remera', TELAS], ['Shorts|Short', 'short', TELAS], ['Shoes|Zapatillas', 'zapas', TELAS]]],
  ['Extras', [['Head|En la cabeza', 'cabeza'], ['Back|En la espalda', 'espalda'], ['Color', 'tono', TELAS]]],
  ['Name|Nombre', [['Font|Letra', 'nletra'], ['Color', 'ncolor', TINTAS], ['Outline|Borde', 'nborde', BORDES], ['Animation|Animación', 'nanima']]],
];

export function crearVestuario(render, raiz, alCambiar) {
  let a = cargar(), solapa = 0;

  // ---------- Miniaturas ----------
  const T = 112, esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30), rt = new THREE.WebGLRenderTarget(T, T, { samples: 4 });
  esc.add(new THREE.HemisphereLight('#ffffff', '#ffe2c0', 2.4)); const luz = new THREE.DirectionalLight('#ffffff', 3.2); luz.position.set(-3, 4, -6); esc.add(luz);
  const modelo = crearPersonaje(esc, { aspecto: a }), cero = new THREE.Vector3(), bytes = new Uint8Array(T * T * 4), curva = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 / 2.2));
  function miniatura(lienzo, aspecto, k) {
    modelo.vestir(aspecto); modelo.ver(true); modelo.reset(cero);
    for (let i = 0; i < 25; i++) modelo.poner(cero, cero, null, true, 0.05, 0, { cam: cam.position });
    if (k === 'espalda') { cam.position.set(1.6, 1.1, 5.6); cam.lookAt(0, 0.12, 0); }
    else if (k === 'prenda') { cam.position.set(-1.3, 0.55, -3.4); cam.lookAt(0, 0.02, 0); }
    else if (k === 'corte' || k === 'cabeza') { cam.position.set(-1.5, 1.2, -3.5); cam.lookAt(0, 0.86, 0); }
    else { cam.position.set(0, 0.76, -2.35); cam.lookAt(0, 0.69, 0); }
    const color = render.getClearColor(new THREE.Color()), alfa = render.getClearAlpha();
    render.setClearColor(0, 0); render.setRenderTarget(rt); render.clear(); render.render(esc, cam); render.readRenderTargetPixels(rt, 0, 0, T, T, bytes); render.setRenderTarget(null); render.setClearColor(color, alfa);
    const c = lienzo.getContext('2d'), im = c.createImageData(T, T);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const o = ((T - 1 - y) * T + x) * 4, d = (y * T + x) * 4; im.data[d] = curva[bytes[o]]; im.data[d + 1] = curva[bytes[o + 1]]; im.data[d + 2] = curva[bytes[o + 2]]; im.data[d + 3] = bytes[o + 3]; }
    c.putImageData(im, 0, 0);
  }

  // ---------- Panel ----------
  const pestanas = raiz.querySelector('#solapas'), cuerpo = raiz.querySelector('#opciones');
  let cola = [], turno = 0;
  // Las miniaturas se hacen de a pocas por cuadro, para que elegir sea instantáneo
  function hacer() { const hasta = performance.now() + 9; while (cola.length && performance.now() < hasta) { const [c, k, i] = cola.shift(); miniatura(c, { ...a, [k]: i, ...(k === 'corte' ? { cabeza: 0 } : {}) }, k); } turno = cola.length ? requestAnimationFrame(hacer) : 0; }
  function refrescar(salvo) { cola = [...cuerpo.querySelectorAll('canvas')].map((c) => [c, c.dataset.k, Number(c.dataset.i)]).filter(([, k]) => k !== salvo); if (!turno && cola.length) turno = requestAnimationFrame(hacer); }
  // Las letras y animaciones se eligen viéndolas, con el color y el borde puestos
  const MUESTRAS = { nletra: LETRAS, nanima: ANIMACIONES };
  function muestras() {
    for (const b of cuerpo.querySelectorAll('.letreros button')) { const k = b.dataset.k, i = Number(b.dataset.i); ponerNombre(b, tr(MUESTRAS[k][i]), [k === 'nletra' ? i : a.nletra, a.ncolor, a.nborde, k === 'nanima' ? i : a.nanima === ARCOIRIS ? ARCOIRIS : 0], k === 'nanima'); }
    const c = cuerpo.querySelector('[data-k=ncolor]'); if (c) c.closest('fieldset').hidden = a.nanima === ARCOIRIS; // el arcoíris ya trae sus colores
  }
  function cambiar(n, salvo) {
    a = n; guardar(a); alCambiar(a);
    cuerpo.querySelectorAll('[data-k]:not(canvas)').forEach((b) => b.setAttribute('aria-pressed', a[b.dataset.k] === Number(b.dataset.i))); const n1 = cuerpo.querySelector('.numero input'); if (n1) { n1.value = a.numero; n1.closest('fieldset').hidden = a.prenda !== 0; }
    muestras(); refrescar(salvo);
  }
  const poner = (k, v) => cambiar({ ...a, [k]: v }, k);
  function pintar() {
    const foco = document.activeElement?.dataset?.clave, alto = cuerpo.scrollTop;
    pestanas.replaceChildren(...SOLAPAS.map(([n], i) => { const b = document.createElement('button'); b.textContent = tr(n); b.dataset.clave = 's' + i; b.setAttribute('aria-pressed', i === solapa); b.onclick = () => { solapa = i; pintar(); cuerpo.scrollTop = 0; }; return b; }));
    cuerpo.replaceChildren(...SOLAPAS[solapa][1].map(([titulo, k, colores]) => {
      const f = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div'); l.textContent = tr(titulo); f.append(l, d);
      if (k === 'numero') {
        d.className = 'numero'; f.hidden = a.prenda !== 0; // solo la remera con número lo lleva
        const n = document.createElement('input'); n.inputMode = 'numeric'; n.maxLength = 2; n.value = a.numero; n.setAttribute('aria-label', tr('Shirt number|Número de la camiseta')); n.dataset.clave = 'numero';
        n.onchange = () => { const v = parseInt(n.value, 10); poner('numero', Number.isNaN(v) ? a.numero : Math.max(0, Math.min(99, v))); }; n.onfocus = () => n.select();
        const paso = (t, s, nombre) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-label', nombre); b.dataset.clave = 'n' + s; b.onclick = () => poner('numero', (a.numero + s + 100) % 100); return b; };
        d.append(paso('−', -1, tr('Previous number|Número anterior')), n, paso('+', 1, tr('Next number|Número siguiente'))); return f;
      }
      d.className = colores ? (k[0] === 'n' ? 'colores finos' : 'colores') : MUESTRAS[k] ? 'letreros' : 'piezas';
      (colores || MUESTRAS[k] || PARTES[k]).forEach((v, i) => {
        const b = document.createElement('button'); b.dataset.clave = k + i; b.dataset.k = k; b.dataset.i = i; b.setAttribute('aria-pressed', a[k] === i); b.onclick = () => poner(k, i);
        if (colores) { b.style.setProperty('--c', v); b.setAttribute('aria-label', `${tr(titulo)}, color ${i + 1}`); } else if (!MUESTRAS[k]) { const c = document.createElement('canvas'); c.width = c.height = T; c.dataset.k = k; c.dataset.i = i; b.append(c); b.title = tr(v); b.setAttribute('aria-label', tr(v)); }
        d.append(b);
      });
      return f;
    }));
    muestras(); refrescar(); cuerpo.scrollTop = alto; if (foco) raiz.querySelector(`[data-clave="${foco}"]`)?.focus({ preventScroll: true });
  }
  raiz.querySelector('#azar').onclick = () => { cambiar(alAzar()); };
  return { abrir: pintar, aspecto: () => a, enNombre: () => solapa === SOLAPAS.length - 1 };
}
