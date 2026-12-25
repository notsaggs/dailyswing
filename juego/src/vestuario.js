// Panel del vestuario: solapas, muestras de color y miniaturas hechas con el propio personaje.
import * as THREE from 'three';
import { PIELES, PELOS, TELAS, TINTAS, BORDES, LETRAS, ANIMACIONES, PARTES, PREMIOS, TIENDA, ORGULLO, PAISES, cargar, guardar, alAzar, logroDe } from './aspecto.js';
import { dibujar } from './banderas.js';
import { crearPersonaje } from './personaje.js';
import { T as tr } from './idioma.js';
import { crearTienda } from './tienda.js';
import { ponerNombre, ARCOIRIS } from './rotulo.js';
import { avance } from './logros.js';

const SOLAPAS = [
  ['Face|Cara', [['Skin|Piel', 'piel', PIELES], ['Eyes|Ojos', 'ojos'], ['Mouth|Boca', 'boca'], ['Detail|Detalle', 'cara']]],
  ['Hair|Pelo', [['Style|Corte', 'corte'], ['Color', 'pelo', PELOS]]],
  ['Outfit|Ropa', [['Top|Arriba', 'prenda'], ['Number|Número', 'numero'], ['Top color|Color de arriba', 'remera', TELAS], ['Shorts|Short', 'short', TELAS], ['Shoes|Zapatillas', 'zapas', TELAS]]],
  ['Extras', [['Head|En la cabeza', 'cabeza'], ['Back|En la espalda', 'espalda'], ['Color', 'tono', TELAS]]],
  ['Name|Nombre', [['Font|Letra', 'nletra'], ['Color', 'ncolor', TINTAS], ['Outline|Borde', 'nborde', BORDES], ['Animation|Animación', 'nanima']]],
  ['Effects|Efectos', [['Ropes|Hilos', 'hilo', null, 0, Infinity, 'hilos'], ['Pride flags|Banderas del orgullo', 'estela', null, ORGULLO, PAISES, 'orgullo'], ['Country flags|Banderas de países', 'estela', null, PAISES, Infinity, 'paises'], ['Auras, not on sale yet|Auras, todavía no se venden', 'aura', null, 0, Infinity, 'prueba'], ['Trails, not on sale yet|Estelas, todavía no se venden', 'estela', null, 0, ORGULLO, 'prueba']]],
];
const LUCE = ['hilo', 'estela', 'aura'], EFECTOS = SOLAPAS.length - 1;

// logro(id): cómo va ese logro. Algunas prendas se ganan así
export function crearVestuario(render, raiz, alCambiar, logro) {
  let a = cargar(), puesto = a, solapa = 0, abierto = false; // puesto: lo último que puede usar; a también incluye lo que se está probando
  const falta = (k, i) => { const id = logroDe(k, i), l = id && logro(id); return l && !l.hecho ? l : null; };
  const tienda = crearTienda((foco) => { if (!abierto) return; pintar(); if (foco) { cuerpo.scrollTop = tienda.pantalla() ? 0 : cuerpo.scrollTop; cuerpo.querySelector('.caja button')?.focus({ preventScroll: true }); } });

  // ---------- Miniaturas ----------
  const T = 112, esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30), rt = new THREE.WebGLRenderTarget(T, T, { samples: 4 });
  esc.add(new THREE.HemisphereLight('#ffffff', '#ffe2c0', 2.4)); const luz = new THREE.DirectionalLight('#ffffff', 3.2); luz.position.set(-3, 4, -6); esc.add(luz);
  const modelo = crearPersonaje(esc, { aspecto: a }), cero = new THREE.Vector3(), bytes = new Uint8Array(T * T * 4), curva = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 / 2.2));
  const techo = new THREE.Vector3(0.75, 7, 0), corre = new THREE.Vector3(17, 0, 0), va = new THREE.Vector3();
  function miniatura(lienzo, aspecto, k) {
    modelo.vestir({ ...aspecto, ...Object.fromEntries(LUCE.map((x) => [x, x === k ? aspecto[x] : 0])) }); modelo.ver(true); modelo.reset(cero);
    if (k === 'hilo') { cam.position.set(0, 1.55, -4.3); cam.lookAt(0.15, 1.45, 0); modelo.mirar(0); } else if (k === 'estela') { cam.position.set(0.6, 0.9, -8.6); cam.lookAt(-0.95, 0.12, 0); } else if (k === 'aura') { cam.position.set(0, 0.5, -6.9); cam.lookAt(0, 0.24, 0); modelo.mirar(0); } else modelo.mirar(0);
    for (let i = 0; i < 25; i++) { const e = k === 'estela'; modelo.poner(e ? va.set((i - 24) * 0.68, Math.sin((i - 24) * 0.22) * 0.5, 0) : cero, e ? corre : cero, k === 'hilo' ? techo : null, !e && k !== 'hilo', e ? 0.04 : 0.05, 3 + i * 0.04, { cam: cam.position }); }
    if (LUCE.includes(k)) ; else if (k === 'espalda') { cam.position.set(1.6, 1.1, 5.6); cam.lookAt(0, 0.12, 0); }
    else if (k === 'prenda') { cam.position.set(-1.3, 0.55, -3.4); cam.lookAt(0, 0.02, 0); }
    else if (k === 'corte' || k === 'cabeza') { const alto = k === 'cabeza' && [7, 12].includes(aspecto.cabeza) ? 1.28 : 1; cam.position.set(-1.5 * alto, 1.2 * alto, -3.5 * alto); cam.lookAt(0, 0.86 + (alto - 1) * 0.75, 0); }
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
  function refrescar(salvo) { cola = [...cuerpo.querySelectorAll('canvas[data-k]')].map((c) => [c, c.dataset.k, Number(c.dataset.i)]).filter(([, k]) => k !== salvo); if (!turno && cola.length) turno = requestAnimationFrame(hacer); }
  // Las letras y animaciones se eligen viéndolas, con el color y el borde puestos
  const MUESTRAS = { nletra: LETRAS, nanima: ANIMACIONES };
  function muestras() {
    for (const b of cuerpo.querySelectorAll('.letreros button[data-k]')) { const k = b.dataset.k, i = Number(b.dataset.i); ponerNombre(b, tr(MUESTRAS[k][i]), [k === 'nletra' ? i : a.nletra, a.ncolor, a.nborde, k === 'nanima' ? i : a.nanima === ARCOIRIS ? ARCOIRIS : 0], k === 'nanima'); }
    for (const p of cuerpo.querySelectorAll('.pista')) { const l = falta(p.dataset.pista, a[p.dataset.pista]); p.textContent = l ? `${tr('Trying it on. To unlock it|Es una prueba. Para desbloquearlo')}: ${l.que[0].toLowerCase()}${l.que.slice(1)}${l.hasta ? ` (${avance(l)})` : ''}.` : ''; }
    const c = cuerpo.querySelector('[data-k=ncolor]'); if (c) c.closest('fieldset').hidden = a.nanima === ARCOIRIS; // el arcoíris ya trae sus colores
  }
  // Lo que no compró o no ganó se puede probar en el vestuario, pero al salir vuelve lo que tenía
  function anotar() { const s = tienda.permitido(a), antes = tienda.permitido(puesto); for (const k of LUCE) if (s[k] !== a[k]) s[k] = antes[k]; for (const k of ['cabeza', 'espalda']) if (falta(k, a[k])) s[k] = antes[k]; puesto = s; guardar(s); }
  function cambiar(n, salvo) {
    a = n; anotar(); alCambiar(a); if (!abierto) return;
    cuerpo.querySelectorAll('[data-k]:not(canvas)').forEach((b) => b.setAttribute('aria-pressed', a[b.dataset.k] === Number(b.dataset.i))); const n1 = cuerpo.querySelector('.numero input'); if (n1) { n1.value = a.numero; n1.closest('fieldset').hidden = a.prenda !== 0; }
    muestras(); refrescar(salvo);
  }
  const poner = (k, v) => cambiar({ ...a, [k]: v }, k);
  function pintar() {
    const foco = document.activeElement?.dataset?.clave, alto = cuerpo.scrollTop;
    if (solapa === EFECTOS && !tienda.hay()) solapa = 0; const compra = solapa === EFECTOS && tienda.pantalla();
    pestanas.replaceChildren(...SOLAPAS.slice(0, tienda.hay() ? undefined : EFECTOS).map(([n], i) => { const b = document.createElement('button'); b.textContent = tr(n); b.dataset.clave = 's' + i; b.setAttribute('aria-pressed', i === solapa); b.onclick = () => { solapa = i; tienda.salir(); pintar(); cuerpo.scrollTop = 0; }; return b; }));
    cuerpo.replaceChildren(...(solapa === EFECTOS && !compra ? tienda.mudada() : []), ...(compra ? [compra] : SOLAPAS[solapa][1].filter((x) => (x[5] === 'prueba' ? tienda.prueba() : !TIENDA[x[5]] || tienda.vende(x[5]))).map(([titulo, k, colores, desde = 0, hasta = Infinity, conjunto]) => {
      const f = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div'); l.textContent = tr(titulo); f.append(l, ...(conjunto && conjunto !== 'prueba' ? [tienda.oferta(conjunto)] : []), d);
      if (k === 'numero') {
        d.className = 'numero'; f.hidden = a.prenda !== 0; // solo la remera con número lo lleva
        const n = document.createElement('input'); n.inputMode = 'numeric'; n.maxLength = 2; n.value = a.numero; n.setAttribute('aria-label', tr('Shirt number|Número de la camiseta')); n.dataset.clave = 'numero';
        n.onchange = () => { const v = parseInt(n.value, 10); poner('numero', Number.isNaN(v) ? a.numero : Math.max(0, Math.min(99, v))); }; n.onfocus = () => n.select();
        const paso = (t, s, nombre) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-label', nombre); b.dataset.clave = 'n' + s; b.onclick = () => poner('numero', (a.numero + s + 100) % 100); return b; };
        d.append(paso('−', -1, tr('Previous number|Número anterior')), n, paso('+', 1, tr('Next number|Número siguiente'))); return f;
      }
      const bandera = desde >= ORGULLO; d.className = bandera ? 'banderas' : colores ? (k[0] === 'n' ? 'colores finos' : 'colores') : MUESTRAS[k] ? 'letreros' : 'piezas';
      if (bandera) { // para quedarse sin ninguna
        const b = document.createElement('button'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 132; c.height = 88; x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.arc(66, 44, 24, 0, 7); x.moveTo(49, 27); x.lineTo(83, 61); x.stroke();
        b.append(c); b.dataset.clave = 'sin' + desde; b.dataset.k = k; b.dataset.i = 0; b.title = tr('No flag|Sin bandera'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', !a[k]); b.onclick = () => poner(k, 0); d.append(b);
      }
      (colores || MUESTRAS[k] || PARTES[k]).forEach((v, i) => {
        if (i < desde || i >= hasta) return; const b = document.createElement('button'); b.dataset.clave = k + i; b.dataset.k = k; b.dataset.i = i; b.setAttribute('aria-pressed', a[k] === i); b.onclick = () => poner(k, LUCE.includes(k) && a[k] === i ? 0 : i); // tocar un efecto puesto lo saca
        if (colores) { b.style.setProperty('--c', v); b.setAttribute('aria-label', `${tr(titulo)}, color ${i + 1}`); } else if (bandera) { const c = document.createElement('canvas'); c.width = 132; c.height = 88; dibujar(i - ORGULLO, c.getContext('2d'), 132, 88); b.append(c); b.title = tr(v); b.setAttribute('aria-label', tr(v)); }
        else if (!MUESTRAS[k]) { const c = document.createElement('canvas'); c.width = c.height = T; c.dataset.k = k; c.dataset.i = i; b.append(c); b.title = tr(v); b.setAttribute('aria-label', tr(v)); }
        if (falta(k, i)) { b.classList.add('cerrado'); b.setAttribute('aria-label', `${b.getAttribute('aria-label')}, ${tr('locked|sin desbloquear')}`); }
        if (tienda.cerrado(k, i)) { b.classList.add('cerrado'); b.setAttribute('aria-label', `${b.getAttribute('aria-label')}, ${tr('not bought yet|sin comprar')}`); } d.append(b);
      });
      if (k === 'cabeza' || k === 'espalda') { const p = document.createElement('p'); p.className = 'pista'; p.dataset.pista = k; p.setAttribute('role', 'status'); f.append(p); }
      return f;
    })), ...(solapa === EFECTOS && !compra ? [tienda.pie()] : []));
    muestras(); refrescar(); cuerpo.scrollTop = alto; if (foco) raiz.querySelector(`[data-clave="${foco}"]`)?.focus({ preventScroll: true });
  }
  raiz.querySelector('#azar').onclick = () => { cambiar({ ...alAzar((k, i) => !falta(k, i)), ...Object.fromEntries(LUCE.map((k) => [k, a[k]])) }); };
  return {
    abrir() { abierto = true; pintar(); }, cerrar() { abierto = false; tienda.salir(); if (a !== puesto) alCambiar(a = puesto); },
    // Lo que contesta el servidor sobre las compras puede cambiar lo que tiene permitido
    conectar: tienda.conectar, recibir(o) { tienda.recibir(o); if (o.t === 'sala' || o.t === 'mio') { anotar(); if (!abierto && LUCE.some((k) => a[k] !== puesto[k])) alCambiar(a = puesto); } },
    // Para la lista de logros: el personaje con cada premio, y ponérselo o sacárselo desde ahí
    premios: { foto(c, id) { const [k, i] = PREMIOS[id]; miniatura(c, { ...puesto, [k]: i }, k); }, puesto: (id) => puesto[PREMIOS[id][0]] === PREMIOS[id][1], ponerse(id) { const [k, i] = PREMIOS[id]; poner(k, puesto[k] === i ? 0 : i); } },
    aspecto: () => a, enNombre: () => solapa === EFECTOS - 1, enEfectos: () => solapa === EFECTOS,
  };
}
