// Temáticas: cambian la forma del recorrido y de los edificios. Los colores y adornos están en barrio.js.
//  tramos: qué curvas salen (repetir un nombre lo hace más probable)
//  ancho, alto, fondo: medio tamaño de los edificios; calle: distancia al recorrido; sube: cuánto cambia la altura por tramo
export const TEMAS = {
  barrio: { nombre: 'Floating town|Barrio flotante', tramos: ['curva', 'horquilla', 'ese', 'callejon', 'picada'], lado: [5, 9], alto: [11, 27], calle: [19, 33], sube: [-4, 8], terrazas: 0.32 },
  nieve: { nombre: 'Snowy village|Pueblo nevado', tramos: ['curva', 'curva', 'picada', 'picada', 'horquilla', 'ese'], lado: [5, 8], alto: [9, 18], calle: [18, 32], sube: [0, 10], terrazas: 0.4 },
  desierto: { nombre: 'Red canyon|Cañón rojo', tramos: ['curva', 'callejon', 'callejon', 'horquilla', 'picada'], lado: [7, 12], alto: [18, 38], calle: [22, 34], sube: [-6, 7], terrazas: 0.25 },
  noche: { nombre: 'Neon city|Ciudad de noche', tramos: ['ese', 'callejon', 'horquilla', 'curva'], lado: [5, 8], alto: [26, 48], calle: [18, 31], sube: [-3, 9], terrazas: 0.2 },
  selva: { nombre: 'Jungle ruins|Ruinas de la selva', tramos: ['ese', 'horquilla', 'horquilla', 'curva', 'picada'], lado: [6, 10], alto: [8, 20], calle: [20, 34], sube: [-5, 8], terrazas: 0.5 },
};
export const NOMBRES = Object.keys(TEMAS);
