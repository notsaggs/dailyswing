// Partidas entre amigos: varias rondas (las que elige quien creó la sala) en mapas al azar. En cada ronda se repite hasta que
// se acaba el tiempo y vale el mejor intento, salvo que la sala elija un solo intento. Gana quien suma menos.
// La pública (?online) es igual, pero entra cualquiera, son cinco rondas, siempre hay una andando y quien llega a mitad no califica hasta la siguiente.
// Al llegar a la meta se vuelve a la tabla, y desde ahí se elige otro intento (si la sala los permite) o mirar a los que siguen corriendo.
// El servidor lleva la cuenta y manda la partida entera en cada cambio; acá se muestra y se sigue el paso.
import { T, segundos } from './idioma.js';
import { ponerNombre } from './rotulo.js';
import { TEMAS } from './temas.js';

const $ = (id) => document.getElementById(id);

// red: la conexión. juego: ponerMapa(clave), correr(salida), contar(n), fin(ultima), gano(), cortar(), mostrar(), cerrar(quedarse), corrio(), corriendo()
export function crearPartida(red, juego) {
  let p = null, gente = 0, sala = { elegidas: 10 }, puesto = '', cargando = false, corrida = '', enviado = null, volvio = false;
  const ahora = () => performance.now(), yo = () => p?.jugadores[p.yo], mio = () => yo()?.tics[p.r]; let contado = 0, final = 0, vista = '', quietas = 0;
  const espera = () => p.unico && (mio() !== undefined || enviado?.mapa === p.mapa); // un solo intento y ya llegó
  const quedan = () => Math.max(0, Math.ceil((p.fin - ahora()) / 1000)), enRonda = () => p?.fase === 'corre' && corrida === p.mapa && quedan() > 0, puedeOtro = () => enRonda() && !p.unico;
  const total = (j) => j.tics.reduce((a, b) => a + b, 0), faltan = () => Math.max(0, Math.ceil((p.hasta - ahora()) / 1000));
  // Entre quienes corrieron las mismas rondas; quien todavía corre se compara con lo que lleva hasta la ronda anterior
  const tabla = () => { const n = Math.min(...p.jugadores.map((j) => j.tics.length)), hasta = (j) => j.tics.slice(0, n).reduce((a, b) => a + b, 0); return [...p.jugadores].sort((a, b) => (a.nc ?? 0) - (b.nc ?? 0) || hasta(a) - hasta(b) || total(a) - total(b)); };

  function filas(lista) {
    lista.textContent = '';
    tabla().forEach((j, i) => {
      const li = document.createElement('li'), t = j.tics[p.r], esta = t !== undefined ? segundos(t / 120) : p.fase === 'carga' ? (!j.aca ? '' : j.listo ? T('Ready|Listo') : T('Loading|Cargando')) : p.fase === 'corre' && j.aca ? T('Racing|Corriendo') : '';
      if (j === yo()) li.className = 'yo'; if (!j.aca) li.classList.add('fuera'); if (!j.aca) li.title = T('Left the room|Salió de la sala');
      for (const x of [j.nc ? '' : i + 1, j.nombre, esta, j.nc ? T('Not ranked|No calificado') : segundos(total(j) / 120)]) li.appendChild(document.createElement('span')).textContent = x; if (j.e) ponerNombre(li.children[1], j.nombre, j.e); lista.append(li);
    });
    const mio = lista.querySelector('.yo'); if (mio) lista.scrollTop = mio.offsetTop + mio.offsetHeight - lista.offsetTop - lista.clientHeight;
  }
  function estado() {
    if (p.publica && (p.fase === 'fin' || p.fase === 'tabla' && p.nueva)) return T(`Next match in ${faltan()} s|Próxima partida en ${faltan()} s`);
    if (p.fase === 'fin') return T('Lowest total time wins.|Gana quien suma menos tiempo.');
    if (cargando || p.fase === 'carga') return `${T(TEMAS[p.mapa.split('-')[0]].nombre)}. ${cargando || !yo()?.listo ? T('Loading the map|Cargando el mapa') : T('Waiting for everyone to load|Esperando a que todos carguen')}`;
    if (puedeOtro()) { const m = Math.min(mio() ?? Infinity, enviado?.mapa === p.mapa ? enviado.tics : Infinity), s = quedan(); return m < Infinity ? T(`Your best is ${segundos(m / 120)}. ${s} s left to beat it.|Tu mejor tiempo es ${segundos(m / 120)}. Quedan ${s} s para mejorarlo.`) : T(`${s} s left|Quedan ${s} s`); }
    if (p.fase === 'corre') return `${T('Waiting for the others|Esperando a los demás')}: ${faltan()} s`;
    return p.r + 2 === p.rondas ? T(`Last round in ${faltan()} s|Última ronda en ${faltan()} s`) : T(`Next round in ${faltan()} s|Próxima ronda en ${faltan()} s`);
  }
  function pintar() {
    if (!p) return; const fin = p.fase === 'fin', gano = fin && tabla()[0], sola = p.publica && p.jugadores.filter((j) => !j.nc).length < 2;
    $('partida-titulo').textContent = fin ? (sola ? T('Match over|Fin de la partida') : gano === yo() ? T('You win|Ganaste') : T(`${gano.nombre} wins|Gana ${gano.nombre}`)) : T(`Round ${p.r + 1} of ${p.rondas}|Ronda ${p.r + 1} de ${p.rondas}`);
    $('partida-puestos').previousElementSibling.children[2].textContent = fin ? T('Last round|Última ronda') : T('Round|Ronda');
    filas($('partida-puestos')); $('revancha').hidden = $('a-la-sala').hidden = !fin || !!p.publica; $('dejar').hidden = fin && !p.publica; $('revancha').disabled = gente < 2; reloj();
  }
  function reloj() {
    if (!p) return; $('partida-estado').textContent = estado(); $('otro-intento').hidden = !enRonda(); $('reintentar').hidden = !!p.unico; $('mirar-partida').disabled = !juego.corriendo();
    const s = p.fase === 'corre' && corrida === p.mapa && !espera() ? Math.min(p.limite / 120, quedan()) : -1;
    const x = s < 0 ? '' : (p.publica && gente < 2 ? T(`Warm-up, ${s} s left\nThe match starts when someone joins|Calentamiento, quedan ${s} s\nLa partida empieza cuando entre alguien`) : T(`Round ${p.r + 1} of ${p.rondas}, ${s} s left|Ronda ${p.r + 1} de ${p.rondas}, quedan ${s} s`))
      + (p.publica && gente < 2 ? '' : p.publica && p.nueva ? `\n${T('A new match starts after this round|Después de esta ronda empieza una partida nueva')}` : yo()?.nc ? `\n${T('Not ranked. The next match counts for you|No calificado. La próxima partida ya te cuenta')}` : '') + (mio() ? `\n${T('Your best|Tu mejor tiempo')}: ${segundos(mio() / 120)}` : '');
    if ($('ronda').textContent !== x) { $('ronda').textContent = x; $('ronda').classList.toggle('poco', s >= 0 && s <= 10); }
    if (s >= 0 && s < 4 && s !== contado) { contado = s; if (s) juego.contar(s); else juego.fin(p.r + 1 === p.rondas && !(p.publica && gente < 2)); }
  }
  setInterval(reloj, 100);

  // El cuadro del menú, cuando se está en una sala
  function pintarSala() {
    const s = !!red.sala(); document.body.classList.toggle('con-sala', s); document.body.classList.toggle('publica', red.publica()); $('sala').hidden = $('salir-sala').hidden = !s; if (!s) return;
    $('empezar-partida').hidden = red.publica(); if (red.publica()) { $('fila-rondas').hidden = $('fila-unico').hidden = true; $('sala-gente').textContent = T('Joining the online match|Entrando a la partida en línea'); $('sala-reglas').textContent = T('Five rounds on random maps, up to 90 s each. Your best time in each round counts. Lowest total wins.|Cinco rondas en mapas al azar, de hasta 90 s. Cuenta tu mejor tiempo de cada ronda. Gana quien suma menos.'); return; }
    $('sala-gente').textContent = !red.lista() ? T('Connecting|Conectando') : gente < 2 ? T('Only you in the room. Send the link to your friends.|Estás solo en la sala. Envía el enlace a tus amigos.') : T(`${gente} players in the room|${gente} jugadores en la sala`);
    const n = sala.elegidas; $('empezar-partida').disabled = !red.lista() || gente < 2;
    $('empezar-partida').textContent = T(`Start ${n} ${n === 1 ? 'round' : 'rounds'}|Partida de ${n} ${n === 1 ? 'ronda' : 'rondas'}`);
    $('fila-rondas').hidden = $('fila-unico').hidden = !sala.manda; $('rondas').value = n; $('unico').checked = !!sala.unico;
    $('sala-reglas').textContent = (sala.unico ? T('Random maps with one try each, up to 90 s. Lowest total time wins.|Mapas al azar con un solo intento, de hasta 90 s. Gana quien suma menos tiempo.') : T('Random maps, up to 90 s each. Retry as much as you want: your best time counts. Lowest total wins.|Mapas al azar, hasta 90 s cada uno. Repite lo que quieras: cuenta tu mejor tiempo. Gana quien suma menos.')) + (sala.manda || !sala.jefe ? '' : ` ${T(`${sala.jefe} picks the rules.|${sala.jefe} elige las reglas.`)}`);
  }

  async function cargar(mapa) {
    cargando = true; juego.cortar(); pintar(); juego.mostrar();
    try { await juego.ponerMapa(mapa); puesto = mapa; } finally { cargando = false; }
    if (p) seguir();
  }
  // Hace lo que toca según la fase
  function seguir() {
    if (cargando) return; if ((p.fase === 'carga' || p.fase === 'corre') && puesto !== p.mapa) return cargar(p.mapa);
    if (p.fase === 'carga') { if (!yo().listo) red.pedir('listo', { mapa: p.mapa }); }
    else if (p.fase === 'corre') {
      if (volvio && enviado?.mapa === p.mapa) red.pedir('ronda', enviado); // por si se cortó la conexión justo al llegar
      if (corrida !== p.mapa && espera()) corrida = p.mapa; // recargó la página después de llegar
      else if (corrida !== p.mapa) { corrida = p.mapa; contado = 0; final = p.fin; juego.correr(p.salida); } else if (p.fin < final - 1500) { final = p.fin; juego.ultimo(Math.round((p.fin - ahora()) / 1000)); }
      volvio = false; if (!espera()) return pintar();
    } else {
      // Quien lleva tres rondas sin jugar en la pública deja el lugar
      if (corrida === p.mapa && vista !== p.mapa) { vista = p.mapa; quietas = enviado?.mapa === p.mapa || juego.corrio() ? 0 : quietas + 1; if (p.publica && quietas > 2) { try { sessionStorage.setItem('colgado:fuera', '1'); } catch {} return juego.cerrar(false); } }
      if (p.fase === 'fin' && tabla()[0] === yo() && !yo().nc && p.jugadores.filter((j) => !j.nc).length > 1 && yo().tics.some((t) => t < p.limite)) juego.gano();
      juego.cortar();
    }
    volvio = false; pintar();
  }

  for (let i = 1; i <= 20; i++) $('rondas').append(new Option(i, i));
  $('rondas').onchange = $('unico').onchange = () => red.pedir('rondas', { n: +$('rondas').value, unico: $('unico').checked });
  $('empezar-partida').onclick = $('revancha').onclick = () => red.pedir('partida');
  $('dejar').onclick = () => juego.cerrar(false); $('a-la-sala').onclick = () => juego.cerrar(true);
  return {
    activa: () => !!p, puedeOtro, quedan: () => (p?.fase === 'corre' ? quedan() : 0), unico: () => !!p?.unico, pintarSala, filas, datos: () => p,
    recibir(o) {
      gente = o.gente; sala = { elegidas: o.elegidas ?? 10, manda: o.manda, jefe: o.jefe, unico: o.unico }; const estaba = !!p;
      if (!o.fase || !o.publica && (o.yo < 0 || o.fase === 'fin' && !estaba)) { if (estaba) juego.cerrar(true); p = null; return pintarSala(); } // una partida que terminó antes de entrar no se muestra
      p = { ...o, hasta: ahora() + o.faltan, salida: ahora() + o.salida, fin: ahora() + o.queda }; pintarSala(); seguir();
    },
    reconecto() { volvio = true; },
    // Llegó a la meta. Solo se envía si mejora; devuelve el mejor tiempo anterior
    llegue(tics, datos) { const antes = Math.min(mio() ?? Infinity, enviado?.mapa === p.mapa ? enviado.tics : Infinity); if (tics < antes) { enviado = { mapa: p.mapa, tics, datos }; red.pedir('ronda', enviado); } return antes; },
    pintar,
  };
}
