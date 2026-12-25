// Corre en otro hilo: el bot recorre el mapa mientras la página arma la escena. Lo pide main.js
import { mapaDelDia } from './mapa.js';

onmessage = ({ data: { n, datos } }) => postMessage({ n, bot: mapaDelDia(...datos).bot });
