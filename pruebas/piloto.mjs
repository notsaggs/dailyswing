// Jugadores simulados con demora y mala puntería, para medir cómo se siente un cambio de física.
//  torpe:   se engancha apenas puede y suelta tarde o temprano
//  técnico: se deja caer, baja en arco y suelta subiendo a unos 35 grados
//  guiado:  suelta 0,2 s después de que el aro se pone verde
//  recto:   se cuelga y suelta enseguida, casi sin arco
//  spam:    lo mismo y además aprieta dash todo el tiempo
// Uso: node pruebas/piloto.mjs [carpeta con sim.js y mapa.js] [mapas]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = path.resolve(process.argv[2] || 'juego/src'), N = Number(process.argv[3]) || 40;
const { DT, crearEstado, paso, predecir } = await import(pathToFileURL(path.join(dir, 'sim.js')));
const { generar, azar } = await import(pathToFileURL(path.join(dir, 'mapa.js')));
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
for (const estilo of ['torpe', 'tecnico', 'guiado', 'recto', 'spam']) {
  let pasados = 0, caidas = 0; const ts = [], ganancia = [], arco = [], vels = [], tope = [], altura = [], fallo = { arriba: 0, abajo: 0, costado: 0 };
  for (let i = 0; i < N; i++) {
    const m = generar('torpe' + i), e = crearEstado(m), r = azar('mano' + i), cola = [];
    const en = { yaw: 0, pitch: 0.1, adelante: 1, lado: 0, gancho: false, salto: false, dash: false };
    let error = 0, aro = 0, minima = 1e9, dyMin = 0, v0 = 0, alto = 0, bajo = 0, suelta = 0.4, vm = 0, verde = 1e9;
    while (!e.termino && e.tick < 100 / DT) {
      if (e.tick % 60 === 0) error = (r() - 0.5) * (estilo === 'tecnico' ? 0.16 : 0.35);
      const a = m.aros[e.aro], d = Math.hypot(a.x - e.x, a.y - e.y, a.z - e.z);
      if (e.aro !== aro) { altura.push(dyMin); aro = e.aro; minima = 1e9; }
      if (minima < 26 && d > minima + 14) { pasados++; altura.push(dyMin); fallo[Math.abs(dyMin) < minima * 0.7 ? 'costado' : dyMin > 0 ? 'arriba' : 'abajo']++; minima = 1e9; } else if (d < minima) { minima = d; dyMin = e.y - a.y; }
      cola.push(Math.atan2(-(a.x - e.x), -(a.z - e.z)) + error);
      const meta = cola.length > 30 ? cola.shift() : 0, dif = Math.atan2(Math.sin(meta - en.yaw), Math.cos(meta - en.yaw));
      en.yaw += Math.max(-4 * DT, Math.min(4 * DT, dif));
      const v = Math.hypot(e.vx, e.vy, e.vz), sube = Math.atan2(e.vy, Math.hypot(e.vx, e.vz)), tenia = !!e.gancho;
      if (estilo === 'guiado' && tenia && e.tick % 6 === 0 && verde > 1e8 && predecir(m, e, en).entra) verde = e.tick + 24;
      if (estilo === 'guiado' && tenia) en.gancho = e.tick < verde && !(sube > 0.7 || e.tGancho > 3);
      else if (tenia) en.gancho = estilo === 'recto' || estilo === 'spam' ? e.tGancho < 0.45 : !((e.tGancho > 0.5 && sube > suelta) || e.tGancho > 3);
      else en.gancho = !e.apretado && (e.piso || (estilo === 'tecnico' ? e.vy < -8 : e.vy < 1) || e.y < a.y - 14);
      en.dash = estilo === 'spam' ? e.tick % 12 < 6 : estilo === 'tecnico' && !en.dash && !tenia && !e.piso && e.vy < -6 && d < 40 && Math.abs(dif) < 0.15;
      if (tenia) { alto = Math.max(alto, e.y); bajo = Math.min(bajo, e.y); }
      paso(m, e, en);
      if (!tenia && e.gancho) { verde = 1e9; v0 = v; alto = bajo = e.y; suelta = estilo === 'tecnico' ? 0.55 + (r() - 0.5) * 0.25 : 0.05 + r() * 0.9; }
      if (tenia && !e.gancho && v0 > 10) { ganancia.push(Math.hypot(e.vx, e.vy, e.vz) - v0); arco.push(alto - bajo); }
      vels.length < 4e5 && e.tick % 12 === 0 && vels.push(v); vm = Math.max(vm, v);
    }
    caidas += e.caidas; tope.push(vm); if (e.termino) ts.push(e.tick * DT);
  }
  console.log(`${estilo.padEnd(8)} llega ${ts.length}/${N} en ${med(ts).toFixed(1)} s | aros pasados ${(pasados / N).toFixed(1)}, caídas ${(caidas / N).toFixed(1)} | velocidad media ${(med(vels) * 3.6).toFixed(0)}, tope ${(med(tope) * 3.6).toFixed(0)} km/h | cada balanceo: ${(med(ganancia) * 3.6).toFixed(0)} km/h, arco de ${med(arco).toFixed(1)} m | pasa muy abajo del aro (8 m o más): ${(altura.filter((h) => h < -8).length / altura.length * 100).toFixed(0)} % | falla por arriba ${fallo.arriba}, abajo ${fallo.abajo}, costado ${fallo.costado}`);
}
