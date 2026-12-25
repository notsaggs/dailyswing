// Tamaño de la ventana, guardado. Pedírselo al navegador en cada cuadro lo obliga a ordenar toda la página en ese momento.
// fija: mientras se hace un video, la imagen tiene el tamaño del video y no el de la ventana
export const pantalla = { ancho: innerWidth, alto: innerHeight, fija: false };
const medir = () => { if (!pantalla.fija) { pantalla.ancho = innerWidth; pantalla.alto = innerHeight; } };
export function fijar(ancho, alto) { pantalla.fija = !!ancho; if (ancho) { pantalla.ancho = ancho; pantalla.alto = alto; } else medir(); }
addEventListener('resize', medir);
