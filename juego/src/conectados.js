// Lista de jugadores conectados con sus tiempos: se ve al mantener Tab en carrera, y en la pestaña del ranking.
import { T, segundos } from './idioma.js';
import { ponerNombre } from './rotulo.js';

const $ = (id) => document.getElementById(id);

export function crearConectados(red, { mapas, afk, partida }) {
  let ultimo = null, abierto = false, reloj = 0;
  // Dónde está cada uno, para saber a quién se puede ver y mirar
  const donde = (j) => (j.c === 0 && !j.yo ? T('In menu|En el menú') : !j.aca ? (j.m ? `${T('Map|Mapa')} ${j.m}` : T('Other map|Otro mapa')) : j.yo ? '' : j.c === 2 || afk(j.n) ? 'AFK' : j.c === 3 ? T('Watching|Mirando') : '');
  function filas(lista) {
    lista.textContent = ''; if (!ultimo) return;
    for (const j of ultimo.lista) {
      const li = document.createElement('li'); if (j.yo) li.className = 'yo';
      const nombre = document.createElement('span'); ponerNombre(nombre, j.nombre, j.e); const d = donde(j); if (d) nombre.append(Object.assign(document.createElement('i'), { textContent: d }));
      li.append(nombre); for (const x of [j.tics ? segundos(j.tics / 120) : '', j.hechos ? `${j.hechos}/${mapas}  ${segundos(j.suma / 120)}` : '']) li.appendChild(document.createElement('span')).textContent = x;
      lista.append(li);
    }
    const nota = (x) => lista.append(Object.assign(document.createElement('li'), { className: 'mas', textContent: x }));
    if (ultimo.publicas) nota(T(`${ultimo.publicas} in the online match|${ultimo.publicas} en la partida en línea`));
    if (ultimo.salas) nota(T(`${ultimo.salas} more in private rooms|${ultimo.salas} más en salas privadas`));
    if (ultimo.total > ultimo.lista.length) nota(T(`and ${ultimo.total - ultimo.lista.length} more|y ${ultimo.total - ultimo.lista.length} más`));
  }
  function pintar() {
    if (!abierto) return; const p = partida.datos(); $('jugadores').classList.toggle('en-partida', !!p);
    $('jugadores-titulo').textContent = p ? T(`Round ${p.r + 1} of ${p.rondas}|Ronda ${p.r + 1} de ${p.rondas}`) : !red.lista() ? T('Offline|Sin conexión') : `${T('Players online|Jugadores conectados')}: ${ultimo ? ultimo.total + (ultimo.salas || 0) + (ultimo.publicas || 0) : ''}`;
    if (p) partida.filas($('jugadores-lista')); else filas($('jugadores-lista'));
  }
  const pedir = () => { if (!partida.datos()) red.pedir('quienes'); pintar(); };
  return {
    filas, pedir, abierto: () => abierto, hay: () => ultimo,
    abrir() { if (abierto) return; abierto = true; $('jugadores').hidden = false; pedir(); reloj = setInterval(pedir, 3000); },
    cerrar() { if (!abierto) return; abierto = false; $('jugadores').hidden = true; clearInterval(reloj); },
    recibir(o) { ultimo = o; pintar(); }, pintar,
  };
}
