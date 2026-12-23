// Las funciones propias tienen que coincidir con las del sistema salvo en los últimos decimales.
import assert from 'node:assert/strict';
import * as m from '../juego/src/mate.js';
let peor = 0; const ver = (a, b) => { peor = Math.max(peor, Math.abs(a - b)); assert(Math.abs(a - b) < 1e-14, `${a} ${b}`); };
for (let i = 0; i < 1e6; i++) {
  const a = (Math.random() - 0.5) * 200, x = (Math.random() - 0.5) * 10 ** (Math.random() * 6 - 3), y = (Math.random() - 0.5) * 10 ** (Math.random() * 6 - 3);
  ver(m.sin(a), Math.sin(a)); ver(m.cos(a), Math.cos(a)); ver(m.atan2(y, x), Math.atan2(y, x));
}
for (const [y, x] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]]) ver(m.atan2(y, x), Math.atan2(y, x));
console.log('mate.js bien, mayor diferencia', peor);
