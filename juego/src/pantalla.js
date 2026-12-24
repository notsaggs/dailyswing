// Tamaño de la ventana, guardado. Pedírselo al navegador en cada cuadro lo obliga a ordenar toda la página en ese momento.
export const pantalla = { ancho: innerWidth, alto: innerHeight };
addEventListener('resize', () => { pantalla.ancho = innerWidth; pantalla.alto = innerHeight; });
