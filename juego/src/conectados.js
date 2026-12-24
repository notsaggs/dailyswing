// Lista de jugadores conectados con sus tiempos: se ve al mantener Tab en carrera, y en la pestaña del ranking.
import { T, segundos } from './idioma.js';

const $ = (id) => document.getElementById(id);

export function crearConectados(red, { mapas, afk, partida }) {
  let ultimo = null, abierto = false, reloj = 0;
  function filas(lista) {
    lista.textContent = ''; if (!ultimo) return;
    for (const j of ultimo.lista) {
      const li = document.createElement('li'); if (j.yo) li.className = 'yo';
      const nombre = document.createElement('span'); nombre.textContent = j.nombre; if (afk(j.n)) nombre.append(Object.assign(document.createElement('i'), { textContent: 'AFK' }));
      li.append(nombre); for (const x of [j.tics ? segundos(j.tics / 120) : '', j.hechos ? `${j.hechos}/${mapas}  ${segundos(j.suma / 120)}` : '']) li.appendChild(document.createElement('span')).textContent = x;
      lista.append(li);
    }
    if (ultimo.total > ultimo.lista.length) lista.append(Object.assign(document.createElement('li'), { className: 'mas', textContent: T(`and ${ultimo.total - ultimo.lista.length} more|y ${ultimo.total - ultimo.lista.length} más`) }));
  }
  function pintar() {
    if (!abierto) return; const p = partida.datos(); $('jugadores').classList.toggle('en-partida', !!p);
    $('jugadores-titulo').textContent = p ? T(`Round ${p.r + 1} of ${p.rondas}|Ronda ${p.r + 1} de ${p.rondas}`) : !red.lista() ? T('Offline|Sin conexión') : `${T('Players online|Jugadores conectados')}: ${ultimo?.total ?? ''}`;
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
