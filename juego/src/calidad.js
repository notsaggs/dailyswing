// Gráficos en automático: baja un nivel si el juego anda lento de forma sostenida, y vuelve a subir cuando se recupera.
// No sabe nada de la pantalla: recibe cuánto duró cada cuadro y contesta qué hacer.
const VENTANA = 90, LENTO = 0.024, MUY_LENTO = 0.05, FLUIDO = 20, SEMANA = 7 * 864e5; // cuadros; segundos; segundos seguidos sin tirones antes de probar más arriba

// memoria: { leer(), guardar(o) }, con { n, veces, t } o null. veces: en cuántas ocasiones no pudo con más
export function crearAutomatico(memoria, ahora = Date.now) {
  let techo = 2, nivel = 2, cuadros, lentos, suma, malas = 0, fluido = 0, origen = null, cayo = false, fijo = false;
  const limpiar = (espera = 0) => { cuadros = -espera; lentos = suma = 0; };
  const poner = (n) => { nivel = n; malas = fluido = 0; limpiar(VENTANA); return n; }; // los primeros cuadros de un nivel nuevo no cuentan
  const recordar = (mas) => { const m = memoria.leer(); memoria.guardar({ n: nivel, veces: (m?.veces || 0) + mas, t: ahora() }); };
  const puedeSubir = () => { const m = memoria.leer(); return nivel < techo && !(m?.veces >= 2 && ahora() - m.t < SEMANA); }; // si ya falló dos veces, no insiste por una semana
  return {
    // maximo: lo que le corresponde a la placa. Devuelve el nivel con el que empezar
    empezar(maximo) { techo = maximo; origen = null; cayo = fijo = false; const m = memoria.leer(); if (m?.libre && ahora() - m.t < SEMANA) fijo = true; return poner(Math.min(maximo, m?.n ?? maximo)); },
    // tranquilo: nadie está corriendo, así que un cambio no molesta. Devuelve null, un nivel, o 'resolucion' si ya no queda nivel para bajar
    medir(dt, tranquilo) {
      if (fijo || ++cuadros <= 0) return null; suma += dt; if (dt > LENTO) lentos++; if (cuadros < VENTANA) return null;
      const media = suma / cuadros, lento = lentos > VENTANA * 0.6, limpio = lentos <= VENTANA * 0.1, duro = suma; limpiar();
      if (!lento) {
        malas = 0; fluido = limpio ? fluido + duro : 0; if (fluido < FLUIDO) return null;
        if (nivel === techo) { if (memoria.leer()) memoria.guardar(null); fluido = 0; cayo = false; origen = null; return null; } // aguanta lo suyo: borrón y cuenta nueva
        if (!tranquilo || !puedeSubir()) return null; cayo = false; origen = null; return poner(nivel + 1);
      }
      fluido = 0; if (++malas < 2 && media < MUY_LENTO) return null; // un tirón pasajero no alcanza
      if (nivel > 0) { origen ??= { nivel, media }; poner(nivel - 1); recordar(cayo ? 0 : 1); cayo = true; return nivel; }
      // En el más bajo anda igual que al principio: no es la placa, es un límite de la pantalla o del ahorro de batería. Se queda con el mejor
      if (origen && media > origen.media * 0.9) { fijo = true; poner(origen.nivel); memoria.guardar({ n: nivel, libre: true, t: ahora() }); return nivel; }
      malas = 0; return 'resolucion';
    },
  };
}
