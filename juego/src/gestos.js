// Animaciones que se eligen con los números o con la rueda. Son solo visuales: no cambian la carrera.
import { T } from './idioma.js';

export const GESTOS = [
  { nombre: 'Wave|Saludo', dura: 2.6 },
  { nombre: 'Jumping jacks|Saltos de tijera', dura: 6.9 },
  { nombre: 'Dance|Baile', dura: 7.7 },
  { nombre: 'Cheer|Festejo', dura: 2.9 },
  { nombre: '67', dura: 5, secreto: true }, // solo con la remera número 67
];

export const SECRETO = 5;

export function crearRueda(raiz, elegir, conSecreto) {
  let abierta = false, x = 0, y = 0, sel = -1;
  const botones = GESTOS.filter((g) => !g.secreto).map((g, i) => {
    const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'); n.textContent = i + 1; t.textContent = T(g.nombre); b.append(n, t);
    b.onclick = () => { cerrar(); elegir(i + 1); }; b.onpointerenter = () => marcar(i); raiz.append(b); return b;
  });
  const centro = document.createElement('button'); centro.className = 'secreto'; centro.textContent = GESTOS[SECRETO - 1].nombre; centro.onclick = () => { cerrar(); elegir(SECRETO); }; centro.onpointerenter = () => marcar(-1); raiz.append(centro);
  // -1 es el centro: ahí está el gesto secreto si está desbloqueado, y si no, nada
  const marcar = (i) => { sel = i; botones.forEach((b, k) => b.classList.toggle('sel', k === i)); centro.classList.toggle('sel', i < 0); };
  const cerrar = () => { abierta = false; raiz.hidden = true; marcar(-1); };
  // Con el ratón capturado no hay puntero: se elige según hacia dónde se movió
  const mover = (dx, dy) => { x += dx; y += dy; const d = Math.hypot(x, y); if (d > 90) { x *= 90 / d; y *= 90 / d; } if (d > 22) marcar(Math.abs(y) > Math.abs(x) ? (y < 0 ? 0 : 2) : x > 0 ? 1 : 3); else if (!centro.hidden) marcar(-1); };
  return {
    abierta: () => abierta, cerrar, mover,
    abrir() { abierta = true; x = y = 0; marcar(-1); centro.hidden = !conSecreto(); raiz.hidden = false; },
    soltar() { const i = sel, c = i < 0 && !centro.hidden; cerrar(); if (c) elegir(SECRETO); else if (i >= 0) elegir(i + 1); },
  };
}
