// Temáticas: cambian la forma del recorrido y de los edificios. Los colores y adornos están en barrio.js.
//  tramos: qué curvas salen (repetir un nombre lo hace más probable)
//  ancho, alto, fondo: medio tamaño de los edificios; calle: distancia al recorrido; sube: cuánto cambia la altura por tramo
export const TEMAS = {
  barrio: { nombre: 'Floating town|Barrio flotante', tramos: ['curva', 'horquilla', 'ese', 'callejon', 'picada'], lado: [5, 9], alto: [11, 27], calle: [19, 33], sube: [-4, 8], terrazas: 0.32 },
  nieve: { nombre: 'Snowy village|Pueblo nevado', tramos: ['curva', 'curva', 'picada', 'picada', 'horquilla', 'ese'], lado: [5, 8], alto: [9, 18], calle: [18, 32], sube: [0, 10], terrazas: 0.4 },
  desierto: { nombre: 'Red canyon|Cañón rojo', tramos: ['curva', 'callejon', 'callejon', 'horquilla', 'picada'], lado: [7, 12], alto: [18, 38], calle: [22, 34], sube: [-6, 7], terrazas: 0.25 },
  noche: { nombre: 'Neon city|Ciudad de noche', tramos: ['ese', 'callejon', 'horquilla', 'curva'], lado: [5, 8], alto: [26, 48], calle: [18, 31], sube: [-3, 9], terrazas: 0.2 },
  selva: { nombre: 'Jungle ruins|Ruinas de la selva', tramos: ['ese', 'horquilla', 'horquilla', 'curva', 'picada'], lado: [6, 10], alto: [8, 20], calle: [20, 34], sube: [-5, 8], terrazas: 0.5 },
  islas: { nombre: 'White islands|Islas blancas', tramos: ['curva', 'ese', 'curva', 'picada', 'callejon'], lado: [5, 9], alto: [8, 19], calle: [19, 33], sube: [-5, 9], terrazas: 0.45 },
  otono: { nombre: 'Autumn temples|Templos de otoño', tramos: ['ese', 'ese', 'curva', 'horquilla', 'callejon'], lado: [6, 9], alto: [10, 24], calle: [20, 33], sube: [-2, 9], terrazas: 0.4 },
  volcan: { nombre: 'Lava peaks|Picos de lava', tramos: ['callejon', 'horquilla', 'picada', 'picada', 'curva'], lado: [6, 11], alto: [16, 34], calle: [21, 34], sube: [-3, 11], terrazas: 0.28 },
  dulce: { nombre: 'Candy land|Mundo de dulces', tramos: ['curva', 'horquilla', 'ese', 'picada'], lado: [5, 9], alto: [10, 23], calle: [19, 33], sube: [-4, 9], terrazas: 0.42 },
};
export const PRIMEROS = Object.keys(TEMAS); // los que salían antes de sumar los otros cinco: el orden de esos días depende de esta lista

// Los que llegaron después, con sus trampas.
//  trampas: cuáles, con qué aspecto y cuántas como mucho (trampas.js). gravedad: la normal es 26. techo, fondo: entre qué alturas va el recorrido
Object.assign(TEMAS, {
  reloj: { nombre: 'Clockwork towers|Torres de reloj', tramos: ['escalera', 'curva', 'horquilla', 'picada'], lado: [6, 9], alto: [18, 34], calle: [21, 33], sube: [-3, 9], terrazas: 0.3, techo: 80, trampas: { tipos: ['aspas:agujas', 'martillo:disco', 'prensa:reloj'], cuantas: 6 } },
  mar: { nombre: 'Sunken city|Ciudad hundida', tramos: ['sima', 'curva', 'ese', 'horquilla'], lado: [6, 10], alto: [9, 22], calle: [21, 34], sube: [2, 11], terrazas: 0.5, fondo: -40, gravedad: 21, trampas: { tipos: ['rebote:medusa', 'corriente:coral', 'viento:burbujas', 'martillo:ancla'], cuantas: 7, globos: 6, globo: 'pez' } },
  feria: { nombre: 'Funfair|Parque de diversiones', tramos: ['montana', 'curva', 'montana', 'ese'], lado: [6, 10], alto: [7, 15], calle: [22, 34], sube: [-3, 6], terrazas: 0.45, trampas: { tipos: ['bolas:circo', 'turbo:luces', 'rebote:playa', 'martillo:barco'], cuantas: 7, aros: 3 } },
  puerto: { nombre: 'Cargo harbor|Puerto de carga', tramos: ['recta', 'curva', 'callejon', 'horquilla'], lado: [6, 12], alto: [8, 21], calle: [22, 34], sube: [-5, 7], terrazas: 0.4, trampas: { tipos: ['bloques:carga', 'martillo:demolicion', 'bloques:carga'], cuantas: 6, globos: 6, globo: 'cajon' } },
  hongos: { nombre: 'Glowing caves|Cuevas luminosas', tramos: ['ese', 'sima', 'escalera', 'horquilla'], lado: [6, 9], alto: [14, 30], calle: [21, 32], sube: [-3, 8], terrazas: 0.5, trampas: { tipos: ['mordida:planta', 'rebote:seta'], cuantas: 6, fragiles: 6, globo: 'espora' } },
});
export const NOMBRES = Object.keys(TEMAS);

// Las de los primeros nueve
export const PROPIAS = {
  barrio: { tipos: ['rebote:sombrilla'], cuantas: 4, aros: 4 },
  nieve: { tipos: ['bolas:nieve', 'corriente:hielo'], cuantas: 5 },
  desierto: { tipos: ['prensa:piedra'], cuantas: 4 },
  noche: { tipos: ['turbo:neon', 'aspas:neon'], cuantas: 5 },
  selva: { tipos: ['martillo:tronco', 'corriente:lianas'], cuantas: 5 },
  islas: { tipos: ['aspas:molino'], cuantas: 4, globos: 5 },
  otono: { tipos: ['martillo:campana'], cuantas: 4, fragiles: 6, globo: 'farol' },
  volcan: { tipos: ['bolas:lava', 'bolas:lava', 'viento:vapor'], cuantas: 5 },
  dulce: { tipos: ['rebote:caramelo', 'martillo:chupetin'], cuantas: 5 },
};
