// Partidas entre amigos: varias rondas (las que elige quien creó la sala) en mapas al azar, un intento por ronda. Gana quien suma menos tiempo.
// El servidor lleva la cuenta y manda la partida entera en cada cambio; acá se muestra y se sigue el paso.
import { T, segundos } from './idioma.js';
import { TEMAS } from './temas.js';

const $ = (id) => document.getElementById(id);

// red: la conexión. juego: ponerMapa(clave), correr(salida), cortar(), mostrar(), cerrar(quedarse)
export function crearPartida(red, juego) {
  let p = null, gente = 0, sala = { elegidas: 10 }, puesto = '', cargando = false, corrida = '', enviado = null, volvio = false;
  const ahora = () => performance.now(), yo = () => p?.jugadores[p.yo], hecho = () => yo()?.tics.length > p.r;
  const total = (j) => j.tics.reduce((a, b) => a + b, 0), faltan = () => Math.max(0, Math.ceil((p.hasta - ahora()) / 1000));
  // Entre quienes corrieron las mismas rondas; quien todavía corre se compara con lo que lleva hasta la ronda anterior
  const tabla = () => { const n = Math.min(...p.jugadores.map((j) => j.tics.length)), hasta = (j) => j.tics.slice(0, n).reduce((a, b) => a + b, 0); return [...p.jugadores].sort((a, b) => hasta(a) - hasta(b) || total(a) - total(b)); };

  function filas(lista) {
    lista.textContent = '';
    tabla().forEach((j, i) => {
      const li = document.createElement('li'), t = j.tics[p.r], esta = t !== undefined ? segundos(t / 120) : p.fase === 'carga' ? (!j.aca ? '' : j.listo ? T('Ready|Listo') : T('Loading|Cargando')) : p.fase === 'corre' && j.aca ? T('Racing|Corriendo') : '';
      if (j === yo()) li.className = 'yo'; if (!j.aca) li.classList.add('fuera'); if (!j.aca) li.title = T('Left the room|Salió de la sala');
      for (const x of [i + 1, j.nombre, esta, segundos(total(j) / 120)]) li.appendChild(document.createElement('span')).textContent = x; lista.append(li);
    });
    const mio = lista.querySelector('.yo'); if (mio) lista.scrollTop = mio.offsetTop + mio.offsetHeight - lista.offsetTop - lista.clientHeight;
  }
  function estado() {
    if (p.fase === 'fin') return T('Lowest total time wins.|Gana quien suma menos tiempo.');
    if (cargando || p.fase === 'carga') return `${T(TEMAS[p.mapa.split('-')[0]].nombre)}. ${cargando || !yo().listo ? T('Loading the map|Cargando el mapa') : T('Waiting for everyone to load|Esperando a que todos carguen')}`;
    if (p.fase === 'corre') return `${T('Waiting for the others|Esperando a los demás')}: ${faltan()} s`;
    return p.r + 2 === p.rondas ? T(`Last round in ${faltan()} s|Última ronda en ${faltan()} s`) : T(`Next round in ${faltan()} s|Próxima ronda en ${faltan()} s`);
  }
  function pintar() {
    if (!p) return; const fin = p.fase === 'fin', gano = fin && tabla()[0];
    $('partida-titulo').textContent = fin ? (gano === yo() ? T('You win|Ganaste') : T(`${gano.nombre} wins|Gana ${gano.nombre}`)) : T(`Round ${p.r + 1} of ${p.rondas}|Ronda ${p.r + 1} de ${p.rondas}`);
    $('partida-puestos').previousElementSibling.children[2].textContent = fin ? T('Last round|Última ronda') : T('Round|Ronda');
    filas($('partida-puestos')); $('revancha').hidden = $('a-la-sala').hidden = !fin; $('dejar').hidden = fin; $('revancha').disabled = gente < 2; reloj();
  }
  function reloj() {
    if (!p) return; $('partida-estado').textContent = estado();
    const s = p.fase === 'corre' && !hecho() ? Math.min(p.limite / 120, Math.ceil((p.salida + p.limite / 0.12 - ahora()) / 1000)) : -1;
    $('ronda').textContent = s < 0 ? '' : T(`Round ${p.r + 1} of ${p.rondas}, ${s} s left|Ronda ${p.r + 1} de ${p.rondas}, quedan ${s} s`); $('ronda').classList.toggle('poco', s >= 0 && s <= 10);
  }
  setInterval(reloj, 250);

  // El cuadro del menú, cuando se está en una sala
  function pintarSala() {
    const s = !!red.sala(); document.body.classList.toggle('con-sala', s); $('sala').hidden = $('salir-sala').hidden = !s; if (!s) return;
    $('sala-gente').textContent = !red.lista() ? T('Connecting|Conectando') : gente < 2 ? T('Only you in the room. Send the link to your friends.|Estás solo en la sala. Envía el enlace a tus amigos.') : T(`${gente} players in the room|${gente} jugadores en la sala`);
    const n = sala.elegidas; $('empezar-partida').disabled = !red.lista() || gente < 2;
    $('empezar-partida').textContent = T(`Start ${n} ${n === 1 ? 'round' : 'rounds'}|Partida de ${n} ${n === 1 ? 'ronda' : 'rondas'}`);
    $('fila-rondas').hidden = !sala.manda; $('rondas').value = n;
    $('sala-reglas').textContent = T(`Random maps, up to 90 s each. Lowest total time wins.|Mapas al azar, hasta 90 s cada uno. Gana quien suma menos tiempo.`) + (sala.manda || !sala.jefe ? '' : ` ${T(`${sala.jefe} picks the number of rounds.|${sala.jefe} elige cuántas rondas.`)}`);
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
    else if (p.fase === 'corre' && !hecho()) {
      if (enviado?.mapa === p.mapa) { if (volvio) red.pedir('ronda', enviado); } // se cortó la conexión justo al llegar
      else { if (corrida !== p.mapa) { corrida = p.mapa; juego.correr(p.salida); } volvio = false; return reloj(); }
    } else if (p.fase !== 'corre') juego.cortar();
    volvio = false; pintar();
  }

  for (let i = 1; i <= 20; i++) $('rondas').append(new Option(i, i));
  $('rondas').onchange = () => red.pedir('rondas', { n: +$('rondas').value });
  $('empezar-partida').onclick = $('revancha').onclick = () => red.pedir('partida');
  $('dejar').onclick = () => juego.cerrar(false); $('a-la-sala').onclick = () => juego.cerrar(true);
  return {
    activa: () => !!p, pintarSala, filas, datos: () => p,
    recibir(o) {
      gente = o.gente; sala = { elegidas: o.elegidas ?? 10, manda: o.manda, jefe: o.jefe }; const estaba = !!p;
      if (!o.fase || o.yo < 0 || o.fase === 'fin' && !estaba) { if (estaba) juego.cerrar(true); p = null; return pintarSala(); } // una partida que terminó antes de entrar no se muestra
      p = { ...o, hasta: ahora() + o.faltan, salida: ahora() + o.salida }; pintarSala(); seguir();
    },
    reconecto() { volvio = true; },
    // Llegó a la meta
    llegue(datos) { enviado = { mapa: p.mapa, datos }; red.pedir('ronda', enviado); reloj(); },
    pintar,
  };
}
