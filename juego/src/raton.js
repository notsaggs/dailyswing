// Algunos navegadores, sobre todo con ratones de muchos Hz, entregan cada tanto un salto enorme que la mano no hizo.
// Un salto así es un evento aislado; un giro rápido de verdad sigue en el evento siguiente. Por eso lo muy grande
// espera un evento: si el movimiento continúa se aplica entero, y si no, se descarta.
export function crearFiltro(aplicar) {
  let ritmo = 0, duda = null, desde = 0; // ritmo: tamaño reciente de los movimientos
  return {
    reiniciar(t) { ritmo = 0; duda = null; desde = t + 60; }, // al capturar el cursor, lo primero que llega no sirve
    mover(dx, dy, t) {
      if (t < desde || !(Math.abs(dx) + Math.abs(dy) < 1e5)) return;
      const m = Math.hypot(dx, dy); if (!m) return;
      if (duda && t - duda.t > 60) duda = null;
      if (m > 90 && m > ritmo * 4 + 40) {
        const sigue = duda && dx * duda.dx + dy * duda.dy > 0.5 * m * duda.m && m < duda.m * 3;
        if (!sigue) { duda = { dx, dy, m, t }; return; }
      }
      if (duda) {
        // Continúa si va para el mismo lado y con una fuerza parecida
        if (m > duda.m * 0.3 && dx * duda.dx + dy * duda.dy > 0.5 * m * duda.m) aplicar(duda.dx, duda.dy);
        duda = null;
      }
      ritmo += (m - ritmo) * 0.35; aplicar(dx, dy);
    },
  };
}
