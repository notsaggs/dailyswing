// Qué se puede elegir en el vestuario, y cómo se guarda. Un aspecto son solo índices: pesa poco para mandarlo por red.
export const PIELES = ['#ffe0c7', '#f7c9a0', '#e8ad7c', '#cf8f5c', '#a86c40', '#7c4a2c', '#54301f', '#8fd0ff', '#a6e08a', '#c9a6ff'];
export const PELOS = ['#2a1b18', '#5b3420', '#9a5a2b', '#d99a3a', '#f6d66b', '#d9482b', '#f2eee6', '#ff7fb0', '#3f8cff', '#39c08a'];
export const TELAS = ['#ef4030', '#ff8a1f', '#ffc928', '#36b35f', '#12a5a0', '#2f7df0', '#27398f', '#8a4fe0', '#ff6fa8', '#fff6e6', '#8b93a8', '#23212f'];

// El nombre: tintas claras y bordes oscuros, para que cualquier combinación se lea
export const TINTAS = ['#ffffff', '#ffd23f', '#ffab5e', '#ff9c94', '#ff9fd0', '#d5b3ff', '#9cc4ff', '#6fe3f2', '#7df0b0', '#c9f25c'];
export const BORDES = ['#10214a', '#0b0b12', '#5e0f1c', '#5a2508', '#0d4327', '#0a4550', '#123a94', '#46167e', '#6d0f52'];
export const LETRAS = ['Classic|Clásica', 'Block|Bloque', 'Comic|Historieta', 'Street|Cartel', 'Brush|Pincel', 'Pixel|Píxel'];
export const ANIMACIONES = ['Still|Quieto', 'Wave|Ola', 'Hop|Saltitos', 'Swing|Hamaca', 'Shine|Brillo', 'Rainbow|Arcoíris'];

export const PARTES = {
  prenda: ['Number tee|Con número', 'Striped tee|A rayas', 'Hoodie|Buzo', 'Jacket|Campera'],
  ojos: ['Dots|Puntos', 'Shiny|Brillantes', 'Round|Redondos', 'Sleepy|Con sueño', 'Angry|Enojados', 'Happy|Contentos', 'Wink|Guiño', 'Dizzy|Mareados'],
  boca: ['Straight|Seria', 'Smile|Sonrisa', 'Laugh|Risa', 'Sad|Triste', 'Cat|De gato', 'Teeth|Dientes', 'Surprised|Sorpresa', 'Tongue|Lengua'],
  corte: ['Bald|Pelado', 'Short|Corto', 'Spiky|Puntas', 'Bowl|Tazón', 'Long|Largo', 'Ponytail|Colita', 'Bun|Rodete', 'Curly|Rulos', 'Mohawk|Cresta'],
  cara: ['None|Nada', 'Glasses|Anteojos', 'Sunglasses|Lentes de sol', 'Mustache|Bigote', 'Freckles|Pecas', 'Blush|Rubor', 'Bandage|Curita'],
  cabeza: ['None|Nada', 'Cap|Gorra', 'Headband|Vincha', 'Ears|Orejas', 'Halo|Aureola', 'Crown|Corona', 'Helmet|Casco', 'Party hat|Gorro de fiesta', 'Headphones|Auriculares', 'Propeller cap|Gorra con hélice', 'Explorer hat|Sombrero de explorador', 'Laurel wreath|Corona de laurel', 'Wizard hat|Sombrero de mago'],
  espalda: ['None|Nada', 'Scarf|Bufanda', 'Cape|Capa', 'Wings|Alas', 'Backpack|Mochila', 'Turtle shell|Caparazón', 'Jetpack|Mochila cohete'],
  hilo: ['Classic|Clásico', 'Neon|Neón', 'Fire|Fuego', 'Lightning|Rayo', 'Rainbow|Arcoíris', 'Chain|Cadena', 'Candy|Caramelo', 'Vine|Enredadera', 'Gold chain|Cadena de oro', 'Ice|Hielo', 'Web|Telaraña', 'Hearts|Corazones'],
  estela: ['Classic|Clásica', 'Comet|Cometa', 'Fire|Fuego', 'Blue fire|Fuego azul', 'Shadow|Sombra', 'Rainbow|Arcoíris', 'Stars|Estrellas', 'Petals|Pétalos', 'Hearts|Corazones',
    'Pride|Orgullo', 'Trans', 'Bisexual', 'Pansexual', 'Lesbian|Lesbiana', 'Non-binary|No binaria', 'Asexual',
    'Argentina', 'Brazil|Brasil', 'Chile', 'Colombia', 'Mexico|México', 'Peru|Perú', 'Uruguay', 'Spain|España', 'United States|Estados Unidos', 'Canada|Canadá', 'United Kingdom|Reino Unido', 'France|Francia', 'Germany|Alemania', 'Italy|Italia', 'Portugal', 'Japan|Japón', 'Israel'],
  aura: ['None|Nada', 'Electric|Eléctrica', 'Hearts|Corazones', 'Stars|Estrellas', 'Snow|Nieve'],
};
// Lo que se gana con cada logro: [parte, opción]. Hasta conseguirlo se puede probar en el vestuario, pero no usar
export const PREMIOS = { limpio: ['cabeza', 8], bot: ['cabeza', 9], cuatro: ['cabeza', 7], temas: ['cabeza', 10], ganador: ['cabeza', 11], racha3: ['espalda', 5], racha7: ['espalda', 6], racha30: ['cabeza', 12] };
export const logroDe = (k, i) => Object.keys(PREMIOS).find((l) => PREMIOS[l][0] === k && PREMIOS[l][1] === i);
export const ORGULLO = 9, PAISES = 16; // desde qué estela empiezan las banderas
// Lo que se vende, por conjunto entero. precio en centavos de dólar; desde y hasta: qué opciones de esa parte trae
export const TIENDA = {
  hilos: { nombre: 'Ropes|Hilos', trae: '11 ropes|11 hilos', parte: 'hilo', desde: 1, hasta: PARTES.hilo.length, precio: 200 },
  orgullo: { nombre: 'Pride flags|Banderas del orgullo', trae: '7 flag trails|7 estelas de bandera', parte: 'estela', desde: ORGULLO, hasta: PAISES, precio: 200 },
  paises: { nombre: 'Country flags|Banderas de países', trae: '17 flag trails|17 estelas de bandera', parte: 'estela', desde: PAISES, hasta: PARTES.estela.length, precio: 200 },
};
// En qué conjunto viene una opción. null: es gratis; undefined: todavía no se vende
export const conjuntoDe = (k, i) => (!['hilo', 'estela', 'aura'].includes(k) || !i ? null : Object.keys(TIENDA).find((p) => { const t = TIENDA[p]; return t.parte === k && i >= t.desde && i < t.hasta; }));
// Saca lo que no compró. prueba: deja ver también lo que todavía no se vende
export function permitido(a, tiene, prueba) {
  const s = { ...a }; for (const k of ['hilo', 'estela', 'aura']) { const p = conjuntoDe(k, a[k]); if (p === undefined ? !prueba : p && !tiene.includes(p)) s[k] = 0; } return s;
}
const LARGO = { piel: PIELES.length, pelo: PELOS.length, remera: TELAS.length, short: TELAS.length, zapas: TELAS.length, tono: TELAS.length, numero: 100, nletra: LETRAS.length, ncolor: TINTAS.length, nborde: BORDES.length, nanima: ANIMACIONES.length, ...Object.fromEntries(Object.entries(PARTES).map(([k, v]) => [k, v.length])) };
const INICIAL = { piel: 1, ojos: 0, boca: 1, corte: 1, pelo: 1, prenda: 0, remera: 0, short: 6, zapas: 9, numero: 7, cara: 0, cabeza: 0, espalda: 1, tono: 2, nletra: 0, ncolor: 0, nborde: 0, nanima: 0, hilo: 0, estela: 0, aura: 0 };

export function sanear(a) {
  const s = { ...INICIAL };
  for (const k in LARGO) if (Number.isInteger(a?.[k]) && a[k] >= 0 && a[k] < LARGO[k]) s[k] = a[k];
  return s;
}
// Lo que se manda junto a un nombre en tablas y chat; nada si no lo cambió
export const estiloNombre = (a) => { const e = [a?.nletra ?? 0, a?.ncolor ?? 0, a?.nborde ?? 0, a?.nanima ?? 0]; return e.some((x) => x) ? e : undefined; };
export function cargar() { try { return sanear(JSON.parse(localStorage.getItem('colgado:aspecto'))); } catch { return sanear(); } }
export function guardar(a) { try { localStorage.setItem('colgado:aspecto', JSON.stringify(a)); } catch {} }
// puede(parte, opción): deja afuera lo que todavía no ganó
export function alAzar(puede = () => true) {
  const a = {}; for (const k in LARGO) do a[k] = Math.floor(Math.random() * LARGO[k]); while (!puede(k, a[k]));
  // Más natural: pocas pieles de fantasía, y no siempre con accesorios
  if (Math.random() < 0.8) a.piel = Math.floor(Math.random() * 7);
  for (const k of ['cara', 'cabeza', 'nletra', 'nanima']) if (Math.random() < 0.5) a[k] = 0;
  if (a.short === a.remera) a.short = (a.short + 5) % TELAS.length;
  return a;
}

// ---------- Cara dibujada ----------
const TINTA = '#17132b';
export function dibujarCara(c, a) {
  const W = c.canvas.width, H = c.canvas.height; c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
  const X = W / 2, Y = H * 0.52, D = 50, S = 9;
  const linea = (f, w = S, color = TINTA) => { c.beginPath(); f(); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
  const elipse = (x, y, rx, ry, color, borde) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = color; c.fill(); if (borde) { c.strokeStyle = TINTA; c.lineWidth = borde; c.stroke(); } };
  const lados = (f) => { f(X - D, -1); f(X + D, 1); };
  if (a.cara === 5) lados((x, s) => elipse(x + s * 20, Y + 34, 19, 12, 'rgba(255,84,92,.5)'));
  if (a.cara === 4) lados((x, s) => { for (const [dx, dy] of [[0, 28], [15, 34], [28, 27]]) elipse(x + s * dx, Y + dy, 4, 4, 'rgba(120,60,30,.75)'); });
  [
    () => lados((x) => elipse(x, Y, 11, 17, TINTA)),
    () => lados((x) => { elipse(x, Y, 24, 27, TINTA); elipse(x - 7, Y - 10, 9, 10, '#fff'); elipse(x + 9, Y + 12, 5, 5, '#fff'); }),
    () => lados((x) => { elipse(x, Y, 24, 24, '#fff', 7); elipse(x + 3, Y + 2, 11, 13, TINTA); }),
    () => lados((x) => { c.beginPath(); c.arc(x, Y - 4, 25, 0, Math.PI); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.save(); c.clip(); elipse(x, Y, 11, 13, TINTA); c.restore(); linea(() => { c.arc(x, Y - 4, 25, 0, Math.PI); c.closePath(); }, 7); }),
    () => lados((x, s) => { elipse(x, Y + 5, 11, 15, TINTA); linea(() => { c.moveTo(x - s * 24, Y - 12); c.lineTo(x + s * 20, Y - 32); }, 10); }),
    () => lados((x) => linea(() => c.arc(x, Y + 9, 20, Math.PI * 1.1, Math.PI * 1.9), 10)),
    () => { elipse(X - D, Y, 11, 17, TINTA); linea(() => c.arc(X + D, Y + 9, 20, Math.PI * 1.1, Math.PI * 1.9), 10); },
    () => lados((x) => linea(() => { c.moveTo(x - 15, Y - 15); c.lineTo(x + 15, Y + 15); c.moveTo(x + 15, Y - 15); c.lineTo(x - 15, Y + 15); }, 10)),
  ][a.ojos]();
  const M = Y + 54;
  const panza = (y, r, relleno) => { c.beginPath(); c.arc(X, y, r, 0, Math.PI); c.closePath(); c.fillStyle = relleno; c.fill(); };
  [
    () => linea(() => { c.moveTo(X - 17, M); c.lineTo(X + 17, M); }),
    () => linea(() => c.arc(X, M - 18, 26, Math.PI * 0.2, Math.PI * 0.8)),
    () => { panza(M - 8, 26, '#7c1f2b'); c.save(); c.beginPath(); c.arc(X, M - 8, 26, 0, Math.PI); c.clip(); elipse(X, M + 18, 18, 13, '#ff7c86'); c.restore(); linea(() => { c.arc(X, M - 8, 26, 0, Math.PI); c.closePath(); }, 8); },
    () => linea(() => c.arc(X, M + 20, 22, Math.PI * 1.2, Math.PI * 1.8)),
    () => { linea(() => c.arc(X - 11, M - 4, 11, 0, Math.PI * 0.95)); linea(() => c.arc(X + 11, M - 4, 11, Math.PI * 0.05, Math.PI)); },
    () => { c.beginPath(); c.roundRect(X - 27, M - 11, 54, 24, 11); c.fillStyle = '#fff'; c.fill(); linea(() => { c.moveTo(X - 25, M + 1); c.lineTo(X + 25, M + 1); c.moveTo(X - 9, M - 10); c.lineTo(X - 9, M + 12); c.moveTo(X + 9, M - 10); c.lineTo(X + 9, M + 12); }, 4); linea(() => c.roundRect(X - 27, M - 11, 54, 24, 11), 8); },
    () => elipse(X, M + 4, 11, 14, '#7c1f2b', 8),
    () => { c.beginPath(); c.roundRect(X + 1, M, 19, 23, [0, 0, 10, 10]); c.fillStyle = '#ff7c86'; c.fill(); linea(() => c.roundRect(X + 1, M, 19, 23, [0, 0, 10, 10]), 7); linea(() => { c.moveTo(X - 24, M); c.lineTo(X + 24, M); }); },
  ][a.boca]();
  if (a.cara === 3) { c.fillStyle = PELOS[a.pelo]; c.beginPath(); c.moveTo(X, M - 26); c.bezierCurveTo(X + 16, M - 36, X + 40, M - 24, X + 48, M - 8); c.bezierCurveTo(X + 28, M - 8, X + 12, M - 4, X, M - 13); c.bezierCurveTo(X - 12, M - 4, X - 28, M - 8, X - 48, M - 8); c.bezierCurveTo(X - 40, M - 24, X - 16, M - 36, X, M - 26); c.fill(); c.strokeStyle = TINTA; c.lineWidth = 6; c.stroke(); }
  if (a.cara === 1 || a.cara === 2) {
    const sol = a.cara === 2;
    lados((x) => { c.beginPath(); c.roundRect(x - 37, Y - 31, 74, 60, sol ? [10, 10, 28, 28] : 26); c.fillStyle = sol ? TINTA : 'rgba(255,255,255,.22)'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 9; c.stroke(); if (sol) linea(() => { c.moveTo(x - 20, Y - 4); c.lineTo(x - 6, Y - 19); }, 7, 'rgba(255,255,255,.8)'); });
    linea(() => { c.moveTo(X - 14, Y - 10); c.lineTo(X + 14, Y - 10); c.moveTo(X - D - 38, Y - 12); c.lineTo(0, Y - 18); c.moveTo(X + D + 38, Y - 12); c.lineTo(W, Y - 18); });
  }
  if (a.cara === 6) { c.save(); c.translate(X + D + 18, Y + 36); c.rotate(-0.5); c.beginPath(); c.roundRect(-25, -10, 50, 20, 9); c.fillStyle = '#ffd9a8'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 5; c.stroke(); c.fillStyle = '#e9a868'; c.fillRect(-8, -8, 16, 16); c.restore(); }
}

export function dibujarNumero(c, n, tela) {
  const { width: W, height: H } = c.canvas, r = parseInt(tela.slice(1, 3), 16), g = parseInt(tela.slice(3, 5), 16), b = parseInt(tela.slice(5), 16);
  c.clearRect(0, 0, W, H); c.fillStyle = r * 0.3 + g * 0.59 + b * 0.11 > 165 ? TINTA : '#fff6e6'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '150px Chango, sans-serif'; const t = String(n), k = Math.min(1, (W - 16) / c.measureText(t).width); c.save(); c.translate(W / 2, H * 0.54); c.scale(k, 1); c.fillText(t, 0, 0); c.restore();
}
