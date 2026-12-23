// Funciones matemáticas propias. Las de cada navegador difieren en los últimos decimales, y eso alcanza
// para que una misma carrera termine distinta. Con estas, el mapa y la carrera son idénticos en todos
// lados, y el servidor puede volver a simular lo que manda un jugador. (Polinomios de fdlibm.)
const HI = 1.57079632673412561417, LO = 6.07710050650619224932e-11, DOS_PI = 0.6366197723675814;
const kSen = (x) => { const z = x * x; return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); };
const kCos = (x) => { const z = x * x; return 1 - z * 0.5 + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 - z * 1.13596475577881948265e-11))))); };
export function sin(a) {
  const n = Math.round(a * DOS_PI), x = a - n * HI - n * LO;
  switch (n & 3) { case 0: return kSen(x); case 1: return kCos(x); case 2: return -kSen(x); default: return -kCos(x); }
}
export function cos(a) {
  const n = Math.round(a * DOS_PI), x = a - n * HI - n * LO;
  switch (n & 3) { case 0: return kCos(x); case 1: return -kSen(x); case 2: return -kCos(x); default: return kSen(x); }
}
const AT = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
function atan(v) { // v >= 0
  let b = 0, x = v;
  if (v > 2.4375) { b = Math.PI / 2; x = -1 / v; } else if (v > 1.1875) { b = 0.9827937232473290679; x = (v - 1.5) / (1 + 1.5 * v); }
  else if (v > 0.6875) { b = Math.PI / 4; x = (v - 1) / (v + 1); } else if (v > 0.4375) { b = 0.46364760900080611621; x = (2 * v - 1) / (2 + v); }
  const z = x * x; let s = 0; for (let i = 10; i >= 0; i--) s = AT[i] + z * s;
  return b + (x - x * z * s);
}
export function atan2(y, x) {
  if (x === 0 && y === 0) return 0;
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, a = ax === 0 ? Math.PI / 2 : atan(ay / ax), b = x < 0 ? Math.PI - a : a;
  return y < 0 ? -b : b;
}
export const hypot = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
