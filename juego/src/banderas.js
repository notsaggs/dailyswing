// Las banderas de las estelas, dibujadas en un lienzo. La misma sirve para la tela larga del juego y para el botón del vestuario.
// Cada una recibe el ancho y el alto. En la tela larga, el escudo o la bandera entera se repiten; el cantón va solo junto a la espalda.
const T = Math.PI * 2;
const filas = (colores, partes) => (c, W, H) => { const total = partes ? partes.reduce((a, b) => a + b) : colores.length; let y = 0; colores.forEach((k, i) => { const h = H * (partes ? partes[i] : 1) / total; c.fillStyle = k; c.fillRect(0, y - 0.3, W, h + 0.6); y += h; }); };
const mosaico = (prop, f) => (c, W, H) => { const w = W < H * 2 ? W : W / Math.round(W / H / prop); for (let x = 0; x < W; x += w) { c.save(); c.translate(x, 0); c.beginPath(); c.rect(0, 0, w + 0.5, H); c.clip(); f(c, w, H); c.restore(); } };
const columnas = (a, b, d, encima) => mosaico(2.66, (c, w, H) => { [a, b, d].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * w / 3 - 0.3, 0, w / 3 + 0.6, H); }); encima?.(c, w / 2, H / 2, H); });
const centros = (W, H) => (W < H * 2 ? [W / 2] : [0.95, 3.2, 5.45, 7.4].map((k) => k * H).filter((x) => x < W));
const varias = (...f) => (c, W, H) => f.forEach((g) => g(c, W, H));
const emblema = (f) => (c, W, H) => centros(W, H).forEach((x) => f(c, x, H / 2, H));
const disco = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, T); c.fill(); };
const estrella = (c, x, y, r, color, n = 5, k = 0.4) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
const sol = (c, x, y, r) => { estrella(c, x, y, r * 1.75, '#f0a30a', 16, 0.55); disco(c, x, y, r, '#f6b40e'); c.strokeStyle = '#9a5a10'; c.lineWidth = r * 0.12; c.beginPath(); c.arc(x, y, r * 0.95, 0, T); c.stroke(); disco(c, x - r * 0.35, y - r * 0.2, r * 0.12, '#7a440c'); disco(c, x + r * 0.35, y - r * 0.2, r * 0.12, '#7a440c'); c.beginPath(); c.arc(x, y + r * 0.05, r * 0.45, 0.4, Math.PI - 0.4); c.stroke(); };
const HOJA = [[0, -1], [0.17, -0.66], [0.39, -0.77], [0.3, -0.28], [0.52, -0.5], [0.58, -0.36], [0.86, -0.41], [0.76, -0.12], [0.9, -0.03], [0.42, 0.36], [0.47, 0.53], [0.05, 0.46], [0.05, 0.95]];

const rosa = '#f7a8b8', celeste = '#55cdfc', BLANCO = '#ffffff';
const DIBUJOS = [
  // Orgullo
  filas(['#f0202c', '#ff8a14', '#ffe01e', '#12a03c', '#1e5cf0', '#8a28a8']),
  filas([celeste, rosa, BLANCO, rosa, celeste]),
  filas(['#e0107a', '#a050a8', '#1846c8'], [2, 1, 2]),
  filas(['#ff2f92', '#ffd900', '#21b1ff']),
  filas(['#d93a08', '#ff9a56', BLANCO, '#d668a8', '#a8106a']),
  filas(['#fff433', BLANCO, '#9b59d0', '#2b2831']),
  filas(['#1c1a22', '#a6a6ae', BLANCO, '#8a1a94']),
  // Países
  varias(filas(['#74acdf', BLANCO, '#74acdf']), emblema((c, x, y, H) => sol(c, x, y, H * 0.085))), // Argentina
  mosaico(1.75, (c, w, H) => { c.fillStyle = '#009b3a'; c.fillRect(0, 0, w, H); const x = w / 2, y = H / 2, a = w / 2 - H * 0.1; c.fillStyle = '#fedf00'; c.beginPath(); c.moveTo(x - a, y); c.lineTo(x, H * 0.1); c.lineTo(x + a, y); c.lineTo(x, H * 0.9); c.fill(); disco(c, x, y, H * 0.24, '#002776'); c.save(); c.beginPath(); c.arc(x, y, H * 0.24, 0, T); c.clip(); c.strokeStyle = BLANCO; c.lineWidth = H * 0.05; c.beginPath(); c.arc(x - H * 0.06, y + H * 0.5, H * 0.5, 0, T); c.stroke(); for (const [i, j] of [[-0.1, 0.1], [0.02, 0.14], [0.12, 0.12], [-0.02, 0.06], [0.1, -0.06]]) disco(c, x + i * H, y + j * H, H * 0.014, BLANCO); c.restore(); }), // Brasil
  varias(filas([BLANCO, '#d52b1e']), (c, W, H) => { c.fillStyle = '#0039a6'; c.fillRect(0, 0, H / 2, H / 2); estrella(c, H / 4, H * 0.26, H * 0.15, BLANCO); }), // Chile
  filas(['#fcd116', '#003893', '#ce1126'], [2, 1, 1]), // Colombia
  columnas('#006847', BLANCO, '#ce1126', (c, x, y, H) => { c.strokeStyle = '#3f8f3a'; c.lineWidth = H * 0.035; c.beginPath(); c.arc(x, y + H * 0.02, H * 0.13, 0.1, Math.PI - 0.1); c.stroke(); c.fillStyle = '#8a5524'; c.beginPath(); c.ellipse(x, y, H * 0.05, H * 0.1, 0.35, 0, T); c.fill(); c.beginPath(); c.moveTo(x + H * 0.03, y + H * 0.02); c.quadraticCurveTo(x - H * 0.15, y - H * 0.02, x - H * 0.12, y - H * 0.13); c.quadraticCurveTo(x - H * 0.02, y - H * 0.14, x + H * 0.05, y - H * 0.06); c.fill(); disco(c, x + H * 0.05, y - H * 0.1, H * 0.035, '#a8682e'); disco(c, x, y + H * 0.15, H * 0.028, '#d8a53a'); }), // México
  columnas('#d91023', BLANCO, '#d91023'), // Perú
  varias(filas(Array.from({ length: 9 }, (_, i) => (i % 2 ? '#0038a8' : BLANCO))), (c, W, H) => { c.fillStyle = BLANCO; c.fillRect(0, 0, H * 0.556, H * 0.556); sol(c, H * 0.275, H * 0.275, H * 0.12); }), // Uruguay
  varias(filas(['#aa151b', '#f1bf00', '#aa151b'], [1, 2, 1]), emblema((c, x, y, H) => { const u = H * 0.1; x -= H * 0.12; c.fillStyle = '#c9c4ba'; c.fillRect(x - u * 1.35, y - u, u * 0.3, u * 2.1); c.fillRect(x + u * 1.05, y - u, u * 0.3, u * 2.1); c.fillStyle = '#aa151b'; c.beginPath(); c.moveTo(x - u * 0.85, y - u * 0.75); c.lineTo(x + u * 0.85, y - u * 0.75); c.lineTo(x + u * 0.85, y + u * 0.4); c.quadraticCurveTo(x, y + u * 1.7, x - u * 0.85, y + u * 0.4); c.fill(); c.fillStyle = '#e9e4d8'; c.fillRect(x, y - u * 0.75, u * 0.85, u * 0.85); c.fillStyle = '#d99a1c'; c.fillRect(x - u * 0.85, y + u * 0.1, u * 0.85, u * 0.5); c.fillStyle = '#c8881a'; c.fillRect(x - u * 0.8, y - u * 1.35, u * 1.6, u * 0.45); })), // España
  varias(filas(Array.from({ length: 13 }, (_, i) => (i % 2 ? BLANCO : '#c8102e'))), (c, W, H) => { const w = H * 0.76, h = H * 7 / 13; c.fillStyle = '#2f3170'; c.fillRect(0, 0, w, h); for (let f = 0; f < 5; f++) for (let k = 0; k < 6 - f % 2; k++) estrella(c, w * (k + 0.5 + (f % 2) * 0.5) / 6, h * (f + 0.6) / 5.2, H * 0.038, BLANCO); }), // Estados Unidos
  mosaico(2.66, (c, w, H) => { const u = w / 4; c.fillStyle = BLANCO; c.fillRect(0, 0, w, H); c.fillStyle = '#d80621'; c.fillRect(0, 0, u, H); c.fillRect(w - u, 0, u + 1, H); c.beginPath(); const p = [...HOJA, ...HOJA.slice(1).reverse().map(([x, y]) => [-x, y])]; for (const [x, y] of p) c.lineTo(w / 2 + x * H * 0.4, H / 2 + y * H * 0.4); c.fill(); }), // Canadá
  mosaico(2, (c, w, H) => { c.fillStyle = '#012169'; c.fillRect(0, 0, w, H); const eq = (a, g) => { c.strokeStyle = a; c.lineWidth = H * g; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, H); c.moveTo(w, 0); c.lineTo(0, H); c.stroke(); }, cruz = (a, g) => { c.fillStyle = a; c.fillRect(w / 2 - H * g / 2, 0, H * g, H); c.fillRect(0, H / 2 - H * g / 2, w, H * g); }; eq(BLANCO, 0.2); eq('#c8102e', 0.075); cruz(BLANCO, 0.34); cruz('#c8102e', 0.2); }), // Reino Unido
  columnas('#0a2f9c', BLANCO, '#ed2939'), // Francia
  filas(['#15131a', '#dd0000', '#ffce00']), // Alemania
  columnas('#009246', BLANCO, '#ce2b37'), // Italia
  (c, W, H) => { const x = Math.min(W * 0.4, H * 0.8), y = H / 2, r = H * 0.2; c.fillStyle = '#e42518'; c.fillRect(0, 0, W, H); c.fillStyle = '#046a38'; c.fillRect(0, 0, x, H); disco(c, x, y, r, '#ffe000'); disco(c, x, y, r * 0.72, '#e42518'); c.fillStyle = BLANCO; c.beginPath(); c.moveTo(x - r * 0.55, y - r * 0.6); c.lineTo(x + r * 0.55, y - r * 0.6); c.lineTo(x + r * 0.55, y + r * 0.15); c.quadraticCurveTo(x, y + r * 0.95, x - r * 0.55, y + r * 0.15); c.fill(); for (const [i, j] of [[0, -0.32], [-0.28, -0.05], [0, -0.05], [0.28, -0.05], [0, 0.25]]) disco(c, x + i * r, y + j * r, r * 0.1, '#0a2f9c'); }, // Portugal
  varias(filas([BLANCO]), emblema((c, x, y, H) => disco(c, x, y, H * 0.3, '#bc002d'))), // Japón
  varias(filas([BLANCO, '#0038b8', BLANCO, '#0038b8', BLANCO], [15, 25, 80, 25, 15]), emblema((c, x, y, H) => { c.strokeStyle = '#0038b8'; c.lineWidth = H * 0.042; c.lineJoin = 'miter'; for (const s of [-1, 1]) { c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * T / 3 + s * Math.PI / 2; c.lineTo(x + Math.cos(a) * H * 0.18, y + Math.sin(a) * H * 0.18); } c.closePath(); c.stroke(); } })), // Israel
];
export const PROPORCION = 8; // la tela dibujada mide ocho altos de largo
export const dibujar = (i, c, W, H) => DIBUJOS[i](c, W, H);
