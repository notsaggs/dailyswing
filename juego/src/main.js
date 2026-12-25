import * as THREE from 'three';
import { DT, P, crearEstado, paso, tiempo, buscarEnganche, direccion, rayo, predecir } from './sim.js';
import { quema } from './laseres.js';
import { chocarTrampas, colocar, enHora } from './trampas.js';
import { mapaDelDia, mapaUnico, fechaHoy, numeroDia, foto, partes, fechaDe, clavesDe, ahora, ajustarReloj, DIA, MAPAS, temaDe } from './mapa.js';
import { TEMAS, NOMBRES } from './temas.js';
import { crearEscena } from './barrio.js';
import { crearPersonaje } from './personaje.js';
import { calentar, ambientar } from './adornos.js';
import { crearVestuario } from './vestuario.js';
import { estiloNombre } from './aspecto.js';
import { ponerNombre } from './rotulo.js';
import { crearRed } from './red.js';
import { crearFiltro } from './raton.js';
import { crearRivales } from './rivales.js';
import { crearGrabadora, fino, repetir } from './repeticion.js';
import { limpiarNombre } from './nombre.js';
import { T, idioma, segundos, traducirPagina, cambiarIdioma } from './idioma.js';
import { GESTOS, SECRETO, crearRueda } from './gestos.js';
import { crearLogros, crearPanel } from './logros.js';
import * as dias from './racha.js';
import { crearChat } from './chat.js';
import { crearPartida } from './partida.js';
import { crearConectados } from './conectados.js';
import { pantalla, fijar } from './pantalla.js';
import * as sonido from './sonido.js';

const $ = (id) => document.getElementById(id);
const poner = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; }; // escribir lo mismo igual obliga a rehacer la página
const seg = segundos; traducirPagina();
// El bot recorre el mapa en otro hilo mientras acá se arma la escena. Si el navegador no puede, o tarda demasiado, se hace en este
const enCamino = new Map(); let hilo = null, nPrueba = 0;
const sinHilo = () => { hilo?.terminate(); hilo = null; for (const { datos, ok, mal } of enCamino.values()) try { ok(mapaDelDia(...datos).bot); } catch (err) { mal(err); } enCamino.clear(); };
try { hilo = new Worker(new URL('./aparte.js', import.meta.url), { type: 'module' }); hilo.onmessage = ({ data }) => { enCamino.get(data.n)?.ok(data.bot); enCamino.delete(data.n); }; hilo.onerror = sinHilo; } catch {}
const probarAparte = (...datos) => new Promise((ok, mal) => { const n = nPrueba++; enCamino.set(n, { datos, ok, mal }); if (!hilo) return sinHilo(); hilo.postMessage({ n, datos }); setTimeout(() => enCamino.has(n) && sinHilo(), 12000); });
const tactil = matchMedia('(pointer: coarse)').matches;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
let conEfectos = !quieto;
try { const g = localStorage.getItem('colgado:efectos'); if (g) conEfectos = g === 'si'; } catch {}
if (/[?&]fps\b/.test(location.search)) { const u = new URL(location.href); u.searchParams.delete('fps'); history.replaceState(null, '', u); } // enlaces viejos
const consulta = new URLSearchParams(location.search); let pedido = (consulta.get('mapa') || consulta.get('dia') || '').replace(/^(\d{4}-\d\d-\d\d)-1$/, '$1');
const corto = /^[1-4]$/.test(pedido) ? Number(pedido) : 0; if (corto) pedido = ''; // ?mapa=2 es el segundo de hoy
// El servidor dice qué mapa toca y entrega su semilla, que no existe hasta que abre. Si se pide uno futuro, contesta el primero de hoy
const semillas = () => { try { return JSON.parse(localStorage.getItem('colgado:semillas')) || {}; } catch { return {}; } };
async function pedirMapa(k) {
  for (let i = 0; i < 2; i++) try {
    const r = await fetch('/api/mapa?k=' + k, { cache: 'no-store', signal: AbortSignal.timeout(6000) }); if (!r.ok) continue;
    const o = await r.json(); ajustarReloj(o.ahora); try { localStorage.setItem('colgado:semillas', JSON.stringify(Object.fromEntries([...Object.entries(semillas()).filter(([x]) => x !== o.mapa), [o.mapa, o.semilla]].slice(-8)))); } catch {}
    return o;
  } catch {}
  const mapa = k || fechaHoy(), semilla = semillas()[mapa]; return semilla === undefined ? null : { mapa, semilla }; // sin conexión, uno que ya se había cargado
}
const PREFIJO = 'colgado:v6:', marcaDe = (k) => { try { return JSON.parse(localStorage.getItem(PREFIJO + k)); } catch { return null; } };
// Al entrar se abre el primer mapa del día que falta completar; si ya están todos, el primero
const porJugar = () => clavesDe(fechaHoy()).find((k) => !marcaDe(k)) ?? fechaHoy();
const suelto = /^[\w-]{1,40}$/.test(pedido) && !partes(pedido), elegir = () => (corto ? clavesDe(fechaHoy())[corto - 1] : partes(pedido) ? pedido : consulta.has('sala') ? '' : porJugar()); // un enlace de sala sin mapa es del primero
let dado = suelto ? null : await pedirMapa(elegir());
if (dado && elegir() && !pedido && dado.mapa !== elegir()) dado = await pedirMapa(elegir()) ?? dado; // el reloj de la computadora estaba mal
const alEntrar = fechaHoy(), sinMapa = !suelto && !dado;
if (dado && pedido && dado.mapa !== pedido) { pedido = ''; const u = new URL(location.href); u.searchParams.delete('dia'); u.searchParams.delete('mapa'); history.replaceState(null, '', u); }
const fecha = suelto ? pedido : dado?.mapa ?? `${NOMBRES[Math.floor(Math.random() * NOMBRES.length)]}-${Math.random().toString(36).slice(2, 7)}`; // si no hay forma, uno de práctica
const CLAVE = PREFIJO + fecha, del = partes(fecha), diario = !!del, clima = temaDe(fecha), tema = T(TEMAS[clima].nombre);
// La dirección queda limpia con los mapas de hoy. En una sala lleva el número, para que todos vayan al mismo
const conMapa = (u) => { u.searchParams.delete('dia'); u.searchParams.delete('mapa'); if (!diario || del.dia !== alEntrar) u.searchParams.set('mapa', fecha); else if (del.n > 1 && u.searchParams.has('sala')) u.searchParams.set('mapa', del.n); u.search = u.search.replace(/online=(?=&|$)/, 'online'); return u; };
if (!sinMapa) { const u = conMapa(new URL(location.href)); if (u.href !== location.href) history.replaceState(null, '', u); }

// Pantalla de carga: cada paso espera a que se dibuje, porque el cálculo que sigue ocupa todo el navegador
const respiro = () => new Promise((ok) => { setTimeout(ok, 90); requestAnimationFrame(() => requestAnimationFrame(ok)); });
const avance = (k) => { $('barra').firstElementChild.style.transform = `scaleX(${k})`; return respiro(); };
await avance(0.45);
const pruebaBot = diario ? probarAparte(fecha, dado?.semilla) : null;
let mundo = diario ? mapaUnico(fecha, dado?.semilla) : mapaDelDia(fecha);
let vista; await avance(0.65);
try { vista = crearEscena(mundo, $('lienzo')); } catch (err) {
  $('error').textContent = T('This game needs 3D graphics (WebGL 2). Turn on hardware acceleration or try another browser.|El juego necesita gráficos 3D (WebGL 2). Activa la aceleración por hardware o prueba con otro navegador.');
  throw err;
}
const { cam, render } = vista; await avance(0.85); // al cambiar de mapa siguen siendo los mismos
const elenco = new THREE.Group(); calentar(elenco); ambientar(vista.esc); vista.esc.add(elenco); // los personajes pasan de un mapa a otro
await Promise.all(['150px Chango', '18px Sofia'].map((f) => document.fonts.load(f, '0123456789').catch(() => {}))); if (pruebaBot) mundo.bot = await pruebaBot; // la camiseta usa la primera; la segunda, para que el menú no aparezca con otra letra
const yo = crearPersonaje(elenco);
const fBot = crearPersonaje(elenco, { fantasma: '#4fa8ff' });
const fMio = crearPersonaje(elenco, { fantasma: '#ffffff' });
let miEstilo; const vestir = (a) => { yo.vestir(a); fMio.vestir(a); miEstilo = estiloNombre(a); }, vestuario = crearVestuario(render, $('vestuario'), vestir, (id) => logros.uno(id)); vestir(vestuario.aspecto());
const rivales = crearRivales(elenco, cam, $('nombres'), (p, t) => [0, 0.05, 0.1, 0.15, 0.2].some((a) => mundo.laseres && quema(mundo.laseres, p.x, p.y, p.z, t - a, 1.6) || mundo.trampas && chocarTrampas(mundo, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 }, t - a, 1.6) === 'aplasta'), (j) => { vista.barreras.explotar(j.p, j.v); vista.estallar(j.p, j.v, 90, '#ff7a3d', 20); const d = j.p.distanceTo(cam.position); if (d < 90) sonido.tocar.explota(0.5 * (1 - d / 90)); }); let rival = null, rivalViejo = false; // el fantasma a seguir: el mejor del mapa, o el bot

let marca = marcaDe(fecha); const sabeJugar = () => { try { return Object.keys(localStorage).some((k) => k.startsWith(PREFIJO)); } catch { return false; } };

let grabadora, estado = 'cargando', e = crearEstado(mundo), yaw = 0, pitch = 0.1, acum = 0, rastro = [], tDemo = 0, tFin = 0, ultimo = 0, reloj = 0;
const previo = new THREE.Vector3(), pos = new THREE.Vector3(), vel = new THREE.Vector3(), objetivo = new THREE.Vector3(), aux = new THREE.Vector3();
const foco = new THREE.Vector3();
const tecla = {}; let apretando = false, toque = false, volver = false, pideDash = false, pideSalto = false, usoDash = false, sens = 1, dedos = new Map();

document.body.classList.toggle('tactil', tactil);
const lugar = () => (estado === 'jugando' || estado === 'final' || estado === 'partida' || estado === 'video' ? 1 : estado === 'pausa' ? 2 : estado === 'mirar' ? 3 : 0); // lo que ven los demás en la lista
function cambiar(s) { estado = s; document.body.dataset.estado = s; red.estoy(lugar()); }

// Interfaz
$('numero').textContent = diario ? `${T('Day|Día')} ${numeroDia(fecha)}` : T('Random|Al azar');
$('fecha').textContent = diario ? new Date(del.dia + 'T00:00:00Z').toLocaleDateString(idioma, { day: 'numeric', month: 'short', timeZone: 'UTC' }) : tema;
for (const x of document.querySelectorAll('.num-mapa')) x.textContent = del?.n; $('tabla-mapa').textContent = `${T('Map|Mapa')} ${del?.n}`; $('tabla-mapa').hidden = $('tabla-dia').hidden = !diario; for (const x of document.querySelectorAll('.num-de-mapa')) x.textContent = diario ? `${T('Map|Mapa')} ${del.n}` : '';
if (sinMapa) $('suelto').firstElementChild.textContent = T('Today\'s maps could not load, so here is a practice one. Reload to try again. |No se pudieron cargar los mapas de hoy, así que este es de práctica. Recarga para volver a probar. ');
$('hoy').hidden = !diario; $('suelto').hidden = diario; for (const x of document.querySelectorAll('.tema')) x.textContent = tema;
if (mundo.nivel !== undefined) for (const x of document.querySelectorAll('.bajada .tema')) x.textContent += ', ' + T((mundo.moviles ? ['easy|fácil', 'medium with some traps|medio, con algunas trampas', 'hard and full of traps|difícil, lleno de trampas'] : ['easy|fácil', 'medium with a few lasers|medio, con pocos láseres', 'hard with lots of lasers|difícil, con muchos láseres'])[mundo.nivel]);
$('otro-mapa').textContent = diario ? T('Try a random map|Probar un mapa al azar') : T('Another random map|Otro mapa al azar'); 
const ponerAros = () => { $('aros').innerHTML = mundo.aros.map(() => '<i></i>').join(''); }; ponerAros();
function pintarMenu() {
  if (!pedido && !sinMapa && estado === 'menu' && fechaDe(ahora() - 2000) !== alEntrar && !chat.abierto() && document.activeElement !== $('nombre')) return location.reload(); // empezó otro día
  const m = Math.ceil((DIA - ahora() % DIA) / 6e4), hoy = del?.dia === fechaHoy(), falta = (m > 59 ? `${Math.floor(m / 60)} h ` : '') + `${m % 60} min`; $('volver-hoy').hidden = hoy;
  $('falta').textContent = !hoy ? '' : T(`. New maps in ${falta}|. Mapas nuevos en ${falta}`);
  pintarTurnos(hoy); const n = dias.vigente(racha, fechaHoy()), pide = n > 0 && racha.dia < fechaHoy(); $('racha').hidden = !n; $('racha').classList.toggle('pendiente', pide); $('racha').lastElementChild.textContent = enDias(n); $('racha').title = pide ? T('Finish a map today to keep it|Termina un mapa hoy para no perderla') : `${T('Longest|La más larga')}: ${enDias(racha?.mejor)}`;
  $('ir-logros').textContent = `${T('Achievements|Logros')} ${logros.cuantos()}/${logros.total}`;
  const avisa = pide && n > 1 && hoy, [m1, m2] = $('marca').children; $('marca').classList.toggle('con-racha', avisa); m2.textContent = avisa ? T(`Race today to keep your ${n}-day streak|Corre hoy para seguir tu racha de ${n} días`) : '';
  m1.textContent = marca ? `${T('Your best|Tu mejor tiempo')}: ${seg(marca.tiempo)} s` : `${T('Bot time|El bot lo hace en')} ${seg(mundo.bot.tiempo)} s`;
}
// ---------- Racha y logros ----------
const GRACIA = 6e5, json = (k) => { try { return JSON.parse(localStorage.getItem('colgado:' + k)); } catch { return null; } }, guardar = (k, v) => { try { localStorage.setItem('colgado:' + k, JSON.stringify(v)); } catch {} };
const enDias = (n) => `${n} ${n === 1 ? T('day|día') : T('days|días')}`;
const hechos = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIJO)).map((k) => k.slice(PREFIJO.length)); } catch { return []; } }; // los mapas que ya terminó
let racha = dias.leer(json('racha')) ?? dias.deDias(hechos().map((k) => partes(k)?.dia).filter(Boolean));
const temas = new Set([...json('temas') ?? [], ...hechos().map(temaDe)].filter((x) => NOMBRES.includes(x)));
const logros = crearLogros($('logro'), () => sonido.tocar.justo(), () => setTimeout(pintarMenu));
function repasar() { // los que salen de lo que ya tiene guardado
  for (const n of [3, 7, 30]) logros.llevar('racha' + n, racha?.n ?? 0);
  logros.llevar('temas', temas.size); if (del) logros.llevar('cuatro', clavesDe(del.dia).filter(marcaDe).length);
}
// Al llegar a la meta, en cualquier modo. Devuelve si hoy sumó un día a la racha
function anotarLlegada(suma) {
  logros.dar('llegada'); if (!e.caidas) logros.dar('limpio'); if (tiempo(e) < mundo.bot.tiempo) logros.dar('bot');
  const tema = temaDe(mundo.fecha), antes = racha; if (!temas.has(tema)) { temas.add(tema); guardar('temas', [...temas]); }
  if (suma && [fechaHoy(), fechaDe(ahora() - GRACIA)].includes(del?.dia)) racha = dias.sumar(racha, del.dia); if (racha !== antes) guardar('racha', racha);
  repasar(); return racha !== antes;
}
const panel = crearPanel($('logros'), logros, vestuario.premios);
$('ir-logros').onclick = () => { repasar(); cambiar('logros'); $('logros-total').textContent = `${logros.cuantos()} ${T('of|de')} ${logros.total}${racha ? `. ${T('Longest streak|Racha más larga')}: ${enDias(racha.mejor)}` : ''}`; panel.pintar(); $('cerrar-logros').focus(); };
$('cerrar-logros').onclick = () => { cambiar('menu'); red.saludar(); $('ir-logros').focus(); };
// Los cuatro mapas de hoy, con tu tiempo en los que hiciste
function irAMapa(k) { const u = new URL(location.href); u.searchParams.delete('dia'); if (k === porJugar() && !u.searchParams.has('sala')) u.searchParams.delete('mapa'); else u.searchParams.set('mapa', partes(k).dia === fechaHoy() ? partes(k).n : k); location.href = u; }
let turnosAntes = '';
function pintarTurnos(hoy) {
  $('turnos').hidden = !hoy; if (!hoy) return;
  const l = clavesDe(del.dia).map((k, i) => {
    const m = k === fecha ? marca : marcaDe(k);
    return { k, n: i + 1, aqui: k === fecha, hecho: !!m, dato: m ? seg(m.tiempo) : T('New|Nuevo'), nombre: `${T('Map|Mapa')} ${i + 1}: ${T(TEMAS[temaDe(k)].nombre)}${m ? `, ${seg(m.tiempo)} s` : ''}` };
  });
  const ya = JSON.stringify(l); if (ya === turnosAntes) return; turnosAntes = ya; $('turnos').textContent = '';
  for (const o of l) {
    const b = document.createElement('button'), n = document.createElement('b'), d = document.createElement('span'); n.textContent = o.n; d.textContent = o.dato; b.append(n, d);
    b.title = o.nombre; b.setAttribute('aria-label', o.nombre); b.classList.toggle('hecho', o.hecho); if (o.aqui) b.setAttribute('aria-current', 'true'); else b.onclick = () => irAMapa(o.k); $('turnos').append(b);
  }
  const falta = l.find((o) => !o.hecho && !o.aqui); $('otro-turno').hidden = !falta; // en la llegada, el siguiente que te falta
  if (falta) { $('otro-turno').textContent = T(`Go to map ${falta.n}|Ir al mapa ${falta.n}`); $('otro-turno').onclick = () => irAMapa(falta.k); }
}
let tAviso;

// ---------- En línea ----------
let tabla = null, enviando = false, verDia = false, verGente = !diario;
const chat = crearChat($('chat'), { enviar: (x, c) => { if (red.lista()) red.pedir('chat', { x, c }); return red.lista(); }, solo: () => !rivales.cuantos(), enSala: () => /[?&](sala|online)\b/.test(location.search), enCarrera: () => estado === 'jugando' });
// Al escribir se sueltan los controles, pero la carrera sigue
const escribir = () => { rueda.cerrar(); apretando = false; dedos.clear(); for (const k in tecla) tecla[k] = false; chat.abrir(); };
const red = crearRed(fecha, (o) => {
  if (['sala', 'corte', 'mio', 'pago', 'sincodigo'].includes(o.t)) vestuario.recibir(o);
  if (o.quitado) noticia(T('Your purchases are now in use in another browser|Tus compras pasaron a usarse en otro navegador'));
  if (o.t === 'sala') { rivales.vaciar(); o.gente.forEach(rivales.entra); $('nombre').value = o.nombre; $('mal-nombre').textContent = o.ocupado ? T(`Someone already uses ${o.ocupado}. You are ${o.nombre}|Alguien ya usa ${o.ocupado}. Quedaste como ${o.nombre}`) : ''; red.estoy(lugar()); chat.pintar(); partida.reconecto(); if (!partida.activa()) { red.pedir('ranking'); if (diario) red.pedir('rival'); } if (estado === 'pausa') red.pausa(e); if (verGente) red.pedir('quienes'); }
  else if (o.t === 'entra') { rivales.entra(o); if (estado === 'pausa') red.pausa(e); } else if (o.t === 'sale') rivales.sale(o.n); // el que llega también te ve en pausa
  else if (o.t === 'm') rivales.mover(o.n, o.e, o.q, o.a, o.k);
  else if (o.t === 'ojos') ponerOjos(o.c);
  else if (o.t === 'chat') chat.llego(o); else if (o.t === 'freno') chat.freno();
  else if (o.t === 'corte') { rivales.vaciar(); ponerOjos(0); if (enviando) $('puesto').textContent = T('Offline: your time will be sent when you reconnect|Sin conexión: tu tiempo se envía cuando vuelva'); }
  else if (o.t === 'ranking') tabla = o; else if (o.t === 'partida') { partida.recibir(o); conectados.pintar(); } else if (o.t === 'quienes') conectados.recibir(o);
  else if (o.t === 'ver') llegoRepeticion(o);
  else if (o.t === 'rival') { rival = o.rastro ? o : null; if (rival && estado !== 'mirar') fBot.vestir(o.aspecto); }
  else if ((o.t === 'puesto' || o.t === 'rechazo') && o.mapa !== fecha) red.pedir('ranking'); // una carrera de otro mapa que había quedado sin enviar
  else if (o.t === 'puesto') { enviando = false; miPuesto = o.total > 2 ? `${T('Rank|Puesto')} ${o.puesto} ${T('of|de')} ${o.total}` : ''; if (o.puesto <= 3 && o.total >= 5) logros.dar('podio'); $('puesto-dia').textContent = `${T('Overall today|Global de hoy')}: ${T('rank|puesto')} ${o.dia.puesto} ${T('of|de')} ${o.dia.total}, ${o.dia.hechos} ${T('of|de')} ${MAPAS} ${T('maps|mapas')}`; $('puesto').textContent = o.mejora ? `${T('Rank|Puesto')} ${o.puesto} ${T('of|de')} ${o.total}` : `${T('Still rank|Sigues en el puesto')} ${o.puesto} ${T('of|de')} ${o.total}`; paraCopiar(`${T('Rank|Puesto')} ${o.puesto} ${T('of|de')} ${o.total}\n`); red.pedir('ranking'); red.pedir('rival'); }
  else if (o.t === 'rechazo') { enviando = false; $('puesto').textContent = o.motivo === 'fecha' ? T('Only today\'s maps count for the leaderboard|Solo los mapas de hoy suman al ranking') : o.motivo === 'limite' ? T('Too many players from your connection on this map|Demasiados jugadores desde tu conexión en este mapa') : T('This race could not be verified|No se pudo validar esta carrera'); }
  else if (o.t === 'llego') { noticia(`${o.nombre} ${T('finished in|llegó en')} ${seg(o.tics / 120)} s`); if (estado !== 'jugando') { red.pedir('ranking'); if (diario) red.pedir('rival'); } else rivalViejo = diario; }
  if (['sala', 'entra', 'sale', 'corte', 'ranking', 'partida', 'quienes'].includes(o.t)) pintarRanking();
});
const conectados = crearConectados(red, { mapas: MAPAS, afk: (n) => !!rivales.uno(n)?.afk, partida: { datos: () => partida.datos(), filas: (l) => partida.filas(l) } });
vestuario.conectar(red.pedir);
const ponerOjos = (c) => { $('ojos').hidden = !c; $('ojos').lastElementChild.textContent = c; }; // cuántos te están mirando
let tNoticia; const noticia = (t) => { clearTimeout(tNoticia); $('noticia').textContent = t; tNoticia = setTimeout(() => ($('noticia').textContent = ''), 4000); };
function pintarRanking() {
  partida.pintarSala(); const lista = $('puestos'), hay = red.lista() && diario && tabla?.mapa === fecha; lista.textContent = '';
  const fila = (n, nombre, tics, yo, hechos, estilo) => { const li = document.createElement('li'); if (yo) li.className = 'yo'; for (const t of [n, nombre, ...(hechos ? [`${hechos}/${MAPAS}`] : []), seg(tics / 120)]) li.appendChild(document.createElement('span')).textContent = t; if (estilo) ponerNombre(li.children[1], nombre, estilo); lista.append(li); };
  const t = verDia ? tabla?.dia : tabla; lista.classList.toggle('dia', verDia && !verGente); lista.classList.toggle('gente', verGente); $('tabla-mapa').setAttribute('aria-pressed', !verDia && !verGente); $('tabla-dia').setAttribute('aria-pressed', verDia && !verGente); $('tabla-gente').setAttribute('aria-pressed', verGente);
  if (verGente) { if (red.lista()) conectados.filas(lista); } else if (hay && t) { t.top.forEach(([n, s, h, e], i) => fila(i + 1, n, s, i + 1 === t.puesto, h, e)); if (t.puesto > 10) fila(t.puesto, red.nombre(), t.tics, true, t.hechos, miEstilo); }
  verMiFila();
  $('sin-puestos').textContent = !red.lista() ? T('Offline. You can still play: your time will be sent when you reconnect.|Sin conexión. Puedes jugar igual: tu tiempo se envía cuando vuelva.') : !diario ? T('Random maps are for practice and have no leaderboard.|Los mapas al azar son para practicar y no tienen ranking.') : verGente ? T('Best time on this map, and overall today.|Mejor tiempo en este mapa, y global de hoy.') : hay && verDia && t?.top.length ? T('Most maps finished first, then lowest total time.|Primero quien completó más mapas; después, el menor tiempo total.') : hay && !t?.top.length ? T('Nobody has finished yet. The first time could be yours.|Todavía no llegó nadie. La primera marca puede ser tuya.') : '';
  const aqui = rivales.cuantos() + 1; $('en-publica').textContent = tabla?.publicas || ''; $('ir-publica').title = tabla?.publicas ? T(`${tabla.publicas} playing now|${tabla.publicas} jugando ahora`) : ''; $('ir-publica').hidden = !!red.sala();
  $('conectados').textContent = !red.lista() ? '' : red.sala() ? `${T('Friends room|Sala de amigos')}: ${aqui} ${aqui === 1 ? T('player|jugador') : T('players|jugadores')}` : tabla ? `${tabla.conectados} ${T('online|en línea')}` : '';
  $('invitar').hidden = !!red.sala(); $('copiar-sala').hidden = red.publica(); if (!tCopiado) $('copiar-sala').textContent = T('Copy room link|Copiar enlace');
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch {}
  const a = document.createElement('textarea'); a.value = texto; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; // sin https no hay portapapeles moderno
}
// Partida pública: se entra directo, sin recargar la página
$('ir-publica').onclick = () => { guardarNombre(); history.replaceState(null, '', '/?online'); red.entrarPublica(); chat.pintar(); pintarRanking(); };
let tCopiado = 0; $('invitar').onclick = $('copiar-sala').onclick = async () => {
  const u = new URL(location.href); if (red.publica()) u.search = '?online'; else u.searchParams.set('sala', red.sala() || red.abrirSala()); history.replaceState(null, '', conMapa(u)); // todos al mismo mapa
  const ok = await copiar(u.href); clearTimeout(tCopiado); $('copiar-sala').textContent = ok ? T('Link copied|Enlace copiado') : T('Copy the address bar|Copia la dirección'); tCopiado = setTimeout(() => { tCopiado = 0; pintarRanking(); }, 2200); pintarRanking();
};
for (const [id, d] of [['tabla-mapa', false], ['tabla-dia', true]]) $(id).onclick = () => { verDia = d; verGente = false; pintarRanking(); };
$('tabla-gente').onclick = () => { verGente = true; conectados.pedir(); pintarRanking(); }; setInterval(() => { if (verGente && estado === 'menu') conectados.pedir(); }, 1e4);
const sinSala = (u) => { u.searchParams.delete('sala'); u.searchParams.delete('online'); return u; }; $('salir-sala').onclick = () => { location.href = sinSala(new URL(location.href)); };
$('nombre').value = red.nombre();
function guardarNombre() { const bien = red.llamarse($('nombre').value); $('mal-nombre').textContent = bien || !limpiarNombre($('nombre').value) ? '' : T('That name is not allowed|Ese nombre no se puede usar'); $('nombre').value = red.nombre(); }
$('nombre').onchange = guardarNombre; $('nombre').onkeydown = (ev) => { if (ev.key === 'Enter') { guardarNombre(); $('nombre').blur(); $('jugar').focus(); } };
$('otro-mapa').onclick = () => { const l = NOMBRES.filter((n) => n !== clima), u = new URL(location.href); u.searchParams.delete('dia'); u.searchParams.set('mapa', `${l[Math.floor(Math.random() * l.length)]}-${Math.random().toString(36).slice(2, 7)}`); location.href = u; };
$('volver-hoy').onclick = () => { const u = new URL(location.href); u.searchParams.delete('dia'); u.searchParams.delete('mapa'); location.href = u; };
// Si la lista no entra entera, que se vea tu fila
function verMiFila() { const l = $('puestos'), yo = l.querySelector('.yo'); if (yo) l.scrollTop = yo.offsetTop + yo.offsetHeight - l.offsetTop - l.clientHeight; }
const verTabla = (s) => { document.body.classList.toggle('con-tabla', s); if (s) verMiFila(); (s ? $('cerrar-tabla') : $('ver-tabla')).focus(); };
$('ver-tabla').onclick = () => verTabla(true); $('cerrar-tabla').onclick = () => verTabla(false);
setInterval(() => { if (estado === 'menu' || estado === 'final') red.pedir('ranking'); }, 45e3);
pintarMenu(); setInterval(pintarMenu, 2e4);
try { if (sessionStorage.getItem('colgado:fuera')) { sessionStorage.removeItem('colgado:fuera'); $('noticia').textContent = T('You left the online match after three rounds without playing|Saliste de la partida en línea tras tres rondas sin jugar'); } } catch {}

function avisar(txt, clase = '') { if (film) { film.aviso = { txt, clase, desde: reloj }; return; } const a = $('aviso'); clearTimeout(tAviso); a.className = ''; void a.offsetWidth; a.textContent = txt; a.className = 'ver ' + clase; tAviso = setTimeout(() => (a.className = ''), 950); }
function ayudar() {
  let t = '';
  const novato = partida.activa() ? !sabeJugar() : !marca;
  if (!e.empezo) t = tactil ? T('Hold a finger on the right side to swing|Mantén el dedo a la derecha para engancharte') : T('Hold W to move and click to swing|Mantén W para avanzar y clic para colgarte');
  else if (novato && e.aro < 3 && e.tick > 60) {
    if (e.gancho && e.tGancho > 0.6 && e.vy > 0) t = tactil ? T('Lift your finger when the ring turns green|Levanta el dedo cuando el aro esté verde') : T('Let go when the ring turns green|Suelta el clic cuando el aro esté verde');
    else if (!e.gancho) t = T('Look at the ring and hook again|Mira al aro y vuelve a engancharte');
  } else if (novato && !usoDash && e.aro < 6) t = tactil ? T('Dash button: burst where you look|Botón Dash: impulso hacia donde miras') : T('Shift or right click: dash where you look|Shift o clic derecho: dash hacia donde miras');
  if ($('ayuda').textContent !== t) $('ayuda').textContent = t;
}

// ---------- Animaciones y logros ----------
let gesto = 0, tGesto = 0;
const puedeActuar = () => estado === 'final' || estado === 'jugando' && !e.gancho;
const con67 = () => { const a = vestuario.aspecto(); return a.prenda === 0 && a.numero === 67; }; // desbloquea el gesto secreto
const actuar = (n) => { if (!puedeActuar() || n === SECRETO && !con67()) return; rueda.cerrar(); gesto = gesto === n && n !== SECRETO ? 0 : n; tGesto = 0; };
const rueda = crearRueda($('rueda'), actuar, con67);
const alternarRueda = () => (rueda.abierta() ? rueda.cerrar() : rueda.abrir());
$('ir-gesto').onclick = alternarRueda;
// Se corta al terminar, o si el jugador vuelve a moverse
function seguirGesto(dt) {
  if (!gesto) return; tGesto += dt;
  if (tGesto > GESTOS[gesto - 1].dura || estado !== 'final' && (e.termino ? false : e.gancho || e.tDash > 0 || e.piso && Math.hypot(e.vx, e.vz) > 2)) gesto = 0;
}

function empezar() {
  gesto = 0; rueda.cerrar(); chat.cerrar();
  if (rivalViejo) { rivalViejo = false; red.pedir('rival'); } // alguien llegó durante la carrera anterior
  grabadora = crearGrabadora(); document.body.classList.remove('con-tabla');
  e = crearEstado(mundo); yaw = 0; pitch = 0.1; acum = 0;
  rastro = [foto(e)]; previo.set(e.x, e.y, e.z); pos.copy(previo); yo.reset(pos); yo.ver(true);
  salida = 0; apretando = toque = volver = pideDash = pideSalto = false; dedos.clear(); foco.copy(pos); inclina = 0; vAntes = 0; tiron = 0; vista.cortar();
  [...$('aros').children].forEach((x) => (x.className = '')); $('reloj').textContent = seg(0);
  cambiar('jugando'); capturar();
}
// ---------- Video de tu carrera ----------
// Se vuelve a correr la mejor del mapa con lo que se apretó en cada paso, cuadro por cuadro. video.js le escribe encima y lo guarda
let film = null, ultima = null, miPuesto = '', pedidoVideo = 0, enlaceVideo = '', videoHecho = null;
const MAX_VIDEO = 120, puedeVideo = ['VideoEncoder', 'VideoFrame', 'MessageChannel'].every((n) => n in window), VECTORES = () => [previo, pos, vel, foco];
function empezarFilm(carrera, ancho, alto) {
  render.setAnimationLoop(null); red.quieto(); rueda.cerrar();
  film = { ...carrera, i: 0, t: 0, aviso: null, antes: { e, yaw, pitch, reloj, tFin, inclina, campo, v: VECTORES().map((x) => x.clone()) } }; film.cinta = sonido.grabar(() => ultimo / 1000);
  fijar(ancho, alto); vista.ajustar(); e = crearEstado(mundo); gesto = 0; acum = 0; reloj = 10; ultimo = 0; yaw = film.mira[0]; pitch = film.mira[1]; campo = 68; inclina = vAntes = tiron = golpeFov = destello = 0; yawAntes = yaw; ultVuelo = null;
  previo.set(e.x, e.y, e.z); pos.copy(previo); foco.copy(pos); yo.reset(pos); yo.mirar(0); yo.ver(true); fBot.ver(false); fMio.ver(false); rivales.calcular(0, false); rivales.dibujar(0, reloj, 0); rivales.terminar(); vista.cortar(); document.body.classList.add('filmando'); return film;
}
// Un cuadro: los pasos que entran en él. Al llegar, el personaje saluda
function rodar(dt) {
  film.t += dt; if (film.t > film.espera) acum += dt;
  while (acum >= DT && !e.termino) {
    acum -= DT; previo.set(e.x, e.y, e.z); Object.assign(entrada, film.pasos[film.i++]); paso(mundo, e, entrada); if (e.eventos.length) sucesos();
    if (e.termino) { tFin = reloj; film.fin = film.t; sonido.soplar(0); }
  }
  if (e.termino && !gesto && film.t > film.fin + 0.7 && !film.saludo) { film.saludo = true; gesto = 1; tGesto = 0; }
  const n = Math.min(film.i, film.pasos.length - 1) * 2; yaw = film.mira[n]; pitch = film.mira[n + 1];
}
function terminarFilm() {
  if (!film) return; const { antes } = film; film = null; document.body.classList.remove('filmando'); sonido.dejarDeGrabar(); fijar(0); vista.ajustar();
  ({ e, yaw, pitch, reloj, tFin, inclina, campo } = antes); VECTORES().forEach((x, i) => x.copy(antes.v[i])); gesto = 0; acum = golpeFov = destello = 0; ultimo = performance.now(); yo.reset(pos); vista.cortar(); render.setAnimationLoop(cuadro);
}
// La mirada, promediada entre pasos vecinos: se grabó al ritmo de esta pantalla y el video tiene el suyo. Los giros de golpe quedan como fueron
function suavizar(pasos) {
  const r = new Float32Array(pasos.length * 2), salto = (a, b) => Math.abs(a.yaw - b.yaw) + Math.abs(a.pitch - b.pitch) > 0.3;
  pasos.forEach((p, i) => { let y = p.yaw, q = p.pitch, n = 1; for (const d of [-1, 1]) for (let k = 1; k <= 4; k++) { const o = pasos[i + d * k]; if (!o || salto(o, pasos[i + d * (k - 1)])) break; y += o.yaw; q += o.pitch; n++; } r[i * 2] = y / n; r[i * 2 + 1] = q / n; });
  return r;
}
async function abrirVideo() {
  const n = ++pedidoVideo, sigue = () => n === pedidoVideo && estado === 'video', dato = (t) => ($('video-dato').textContent = t); cambiar('video'); $('video').dataset.paso = 'haciendo'; $('video-barra').firstElementChild.style.transform = 'scaleX(0)'; $('video-compartir').hidden = $('video-bajar').hidden = true; $('video-salir').textContent = T('Cancel|Cancelar'); $('video-salir').focus();
  $('video').firstElementChild.textContent = T('Your best race|Tu mejor carrera'); const lienzoVideo = document.createElement('canvas'); $('video-cuadro').replaceChildren(lienzoVideo); let pasos = [], c = null, mio = null, cinta = null, usados = ''; dato(T('Getting it ready|Preparando'));
  try {
    const { hacerVideo, ANTES } = await import('./video.js'); if (!sigue()) return;
    for (const datos of [marca?.datos, ultima]) if (datos && !c) { usados = datos + miPuesto; pasos = []; c = repetir(mundo, datos, (en) => pasos.push({ ...en })); } if (!c) throw new Error('no se repite'); // una marca vieja puede no servir: queda la que acaba de correr
    const mapa = diario ? `${T('Map|Mapa')} ${del.n}, ${$('fecha').textContent}` : tema, liviano = tactil || vista.nivel() === 0; let antes = -1;
    const listo = videoHecho?.datos === usados ? videoHecho : await hacerVideo({
      lienzo: lienzoVideo, dura: c.tics * DT, liviano, sigue, datos: { nombre: red.nombre(), mapa, puesto: miPuesto },
      avance(k) { const p = Math.floor(k * 100); if (p === antes) return; antes = p; $('video-barra').firstElementChild.style.transform = `scaleX(${k})`; dato(T(`Making your video: ${p}%. Keep this tab open.|Haciendo tu video: ${p}%. Deja esta pestaña abierta.`)); },
      film: {
        empezar(ancho, alto) { mio = empezarFilm({ pasos, mira: suavizar(pasos), espera: ANTES }, ancho, alto); cinta = mio.cinta; return render.domElement; }, terminar() { if (mio && film === mio) terminarFilm(); }, sonido: (dura) => sonido.revelar(cinta, dura, 48000).catch(() => null),
        cuadro(ms, cada) { if (!ms) ultimo = -cada; cuadro(ms); return { tiempo: tiempo(e), velocidad: vel.length(), hechos: e.aro, aros: mundo.aros.length, fin: e.termino ? film.t - film.fin : 0, aviso: film.aviso && { ...film.aviso, hace: reloj - film.aviso.desde } }; },
      },
    });
    if (!sigue()) return; listo.datos = usados; videoHecho = listo; mostrarVideo(listo, `dailyswing-${fecha}.mp4`, dato);
  } catch (err) {
    if (!sigue()) return; console.warn(err); $('video').dataset.paso = 'mal'; $('video-cuadro').replaceChildren(); $('video-salir').textContent = T('Back|Volver');
    dato(T('This browser could not make the video. Try Chrome or Edge on a computer.|Este navegador no pudo hacer el video. Prueba con Chrome o Edge en una computadora.'));
  }
}
function mostrarVideo({ archivo, conSonido, fps, alto }, nombre, dato) {
  URL.revokeObjectURL(enlaceVideo); enlaceVideo = URL.createObjectURL(archivo); $('video').dataset.paso = 'listo'; const v = document.createElement('video'); Object.assign(v, { src: enlaceVideo, controls: true, loop: true, playsInline: true }); $('video-cuadro').replaceChildren(v); v.play().catch(() => {});
  dato(`${T('Vertical, ready for TikTok, Shorts or Reels|En vertical, listo para TikTok, Shorts o Reels')}. ${(archivo.size / 1e6).toFixed(0)} MB${conSonido ? '' : T('. This browser cannot add the sound|. Este navegador no puede ponerle el sonido')}.`);
  const f = new File([archivo], nombre, { type: 'video/mp4' }), puede = tactil && !!navigator.canShare?.({ files: [f] }), b = $('video-bajar'), s = $('video-compartir'); b.href = enlaceVideo; b.download = nombre; b.hidden = false; b.classList.toggle('segundo', puede); s.hidden = !puede; $('video-salir').textContent = T('Back|Volver');
  s.onclick = () => navigator.share({ files: [f] }).catch(() => {}); (puede ? s : b).focus();
}
function cerrarVideo() { pedidoVideo++; terminarFilm(); $('video-cuadro').replaceChildren(); cambiar('final'); $('ir-video').focus(); }
$('ir-video').onclick = abrirVideo; $('video-salir').onclick = cerrarVideo;
// ---------- Partidas entre amigos ----------
let salida = 0, cuenta = 0, cambiandoMapa = false, acabo = false; // salida: cuándo largan todos. acabo: se terminó el tiempo de la ronda
async function ponerMapa(k) {
  cambiandoMapa = true; red.cambiarMapa(k); await respiro(); const prueba = probarAparte(k, '', true), nuevo = mapaUnico(k, ''); await respiro();
  elenco.removeFromParent(); vista.soltar(); vista = crearEscena(nuevo, $('lienzo'), vista); vista.esc.add(elenco); ambientar(vista.esc); vista.graficos(pideGraficos);
  nuevo.bot = await prueba; mundo = nuevo; e = crearEstado(mundo); marca = rival = ultVuelo = null; ponerAros(); tDemo = 0; yaw = 0; pos.copy(mundo.inicio); foco.copy(pos); vista.cortar(); fBot.ver(false); fMio.ver(false);
  await respiro(); await vista.preparar(); cambiandoMapa = false; cuadro(performance.now()); await respiro();
}
const partida = crearPartida(red, {
  ponerMapa,
  correr(cuando) { acabo = false; empezar(); salida = cuando; cuenta = 0; },
  contar(n) { avisar(String(n), 'justo'); sonido.tocar.aro(0); },
  ultimo(s) { avisar(T(`Last ${s} seconds|Últimos ${s} segundos`), 'justo'); },
  fin(ultima) { acabo = true; avisar(ultima ? T('Match over|Fin de la partida') : T('Round over|Fin de la ronda'), 'bien'); sonido.tocar.justo(); sonido.soplar(0); },
  gano() { logros.dar('ganador'); },
  cortar() { // corta lo que se esté haciendo y pasa a la tabla de la partida
    if (estado === 'partida') return; if (estado === 'video') cerrarVideo(); if (estado === 'vestuario') cerrarVestuario(); if (estado === 'mirar') dejarDeMirar();
    gesto = 0; salida = 0; rueda.cerrar(); conectados.cerrar(); document.body.classList.remove('con-tabla'); apretando = false; for (const k in tecla) tecla[k] = false; sonido.soplar(0); red.quieto(); tDemo = 0; yaw = 0; vista.cortar(); this.mostrar(); document.exitPointerLock?.();
  },
  mostrar() { if (estado !== 'partida') cambiar('partida'); partida.pintar(); },
  corrio: () => e.empezo, corriendo: () => rivales.corriendo().length,
  cerrar(quedarse) { const u = new URL(location.href); if (!quedarse) sinSala(u); location.replace(u); }, // vuelve con el mapa del día
});
// Los segundos antes de largar. Se puede mirar alrededor, pero no moverse
function contarSalida(ms) {
  const n = Math.ceil((salida - ms) / 1000); acum = 0; if (n > 0) { if (n !== cuenta && n < 4) { avisar(String(n), 'justo'); sonido.tocar.aro(0); } cuenta = n; return true; }
  salida = 0; toque = pideSalto = pideDash = volver = false; avisar(T('Go|Ya'), 'bien'); sonido.tocar.justo(); return false;
}
function llegarEnPartida() {
  const de = e, t = tiempo(e), antes = partida.llegue(e.tick, grabadora.texto()) / 120; tFin = reloj; sonido.soplar(0);
  if (t < antes && !partida.unico()) marca = { tiempo: t, parciales: [...e.parciales], rastro }; // tu mejor intento te acompaña como fantasma
  avisar(antes === Infinity ? `${seg(t)} s` : t < antes ? `${T('New best|Mejoraste')}: ${seg(t)} s` : `+${seg(t - antes)} s`, t < antes ? 'bien' : 'mal');
  setTimeout(() => {
    if (estado === 'jugando' && e === de && !acabo) { document.exitPointerLock?.(); aLaTabla(); } // elige: otro intento o mirar
  }, 1200);
}
function aLaTabla() { tDemo = 0; yaw = 0; vista.cortar(); cambiar('partida'); partida.pintar(); if (!chat.abierto()) $(partida.unico() ? 'mirar-partida' : 'reintentar').focus(); }
$('reintentar').onclick = () => { if (partida.puedeOtro()) empezar(); }; $('mirar-partida').onclick = () => { if (rivales.corriendo().length) irAMirar(); };
// En una partida se puede repetir después de largar y hasta que se acaba el tiempo, salvo con un solo intento
function repetirIntento() { if (partida.activa() && (salida || acabo || partida.unico())) { if (estado === 'pausa') $('seguir').click(); } else empezar(); }

function irAlMenu() {
  gesto = 0; rueda.cerrar(); chat.cerrar();
  document.exitPointerLock?.(); sonido.soplar(0); e = crearEstado(mundo); golpeFov = 0; destello = 0;
  cambiar('menu'); tDemo = 0; yaw = 0; foco.copy(mundo.inicio); vista.cortar(); pintarMenu(); red.pedir('ranking'); $('jugar').focus();
}

// ---------- Mirar carreras ----------
// Primero quienes corren ahora, después los fantasmas de los tres primeros; si no hay nadie, el bot
let visto = null, tMiro = 0, volverA = 0; // volverA: a quién se miraba en vivo cuando terminó su carrera
// Quien corre ahora se ve normal; las repeticiones, como fantasma, para no confundirlas
const figura = () => (visto.puesto || visto.rastro && rivales.corriendo().length ? fBot : yo);
// El servidor le muestra al otro que lo miran. Espera un momento, por si se está pasando de uno a otro
const avisarMiro = (n) => { clearTimeout(tMiro); tMiro = setTimeout(() => red.pedir('miro', { n }), 350); };
const claveDe = (o) => (o.n ? 'v' + o.n : o.puesto ? 'p' + o.puesto : 'bot');
function carrerasParaVer() {
  const l = rivales.corriendo().map((j) => ({ n: j.n, nombre: j.nombre }));
  if (partida.activa()) return l; if (red.lista() && diario && tabla?.mapa === fecha) tabla.top.slice(0, 3).forEach(([nombre, tics], i) => l.push({ puesto: i + 1, nombre, tics }));
  return l.length ? l : [{ nombre: 'Bot', tics: Math.round(mundo.bot.tiempo / DT), rastro: mundo.bot.rastro }];
}
function verCarrera(o) {
  visto = { ...o, t: 0, hechos: 0, sin: 0, nuevo: true }; yo.ver(false); fBot.ver(false); avisarMiro(o.n || 0);
  visto.estilo = o.n ? rivales.uno(o.n)?.e : undefined; ponerNombre($('mira-nombre'), o.nombre, visto.estilo); $('mira-dato').textContent = '';
  if (o.puesto) red.pedir('ver', { puesto: o.puesto }); else if (o.rastro) yo.vestir(vestuario.aspecto());
}
function llegoRepeticion(o) {
  if (estado !== 'mirar' || visto.puesto !== o.puesto || visto.rastro) return;
  if (!o.rastro) return pasarCarrera(1);
  Object.assign(visto, { rastro: o.rastro, nombre: o.nombre, tics: o.tics, nuevo: true, sin: 0 }); visto.estilo = estiloNombre(o.aspecto); ponerNombre($('mira-nombre'), o.nombre, visto.estilo); fBot.vestir(o.aspecto);
}
function pasarCarrera(d, sola) {
  volverA = sola && visto.n ? visto.n : 0;
  const l = carrerasParaVer(), i = l.findIndex((o) => claveDe(o) === claveDe(visto));
  if (!l.length) return dejarDeMirar(); // en una partida solo se mira a quien corre: si no queda nadie, vuelve a la tabla
  if (i < 0 || l.length > 1) verCarrera(l[i < 0 ? 0 : (i + d + l.length) % l.length]); // si es la única, sigue sin volver a empezar
}
function irAMirar() { sonido.despertar(); document.body.classList.remove('con-tabla'); fBot.ver(false); fMio.ver(false); cambiar('mirar'); verCarrera(carrerasParaVer()[0]); $('mira-despues').focus(); }
function dejarDeMirar() { yo.vestir(vestuario.aspecto()); fBot.vestir(rival?.aspecto); volverA = 0; visto = null; avisarMiro(0); if (partida.activa()) return aLaTabla(); irAlMenu(); ($('ir-mirar').offsetParent ? $('ir-mirar') : $('mirar-tabla')).focus(); }
$('ir-mirar').onclick = $('mirar-tabla').onclick = irAMirar; $('mira-salir').onclick = dejarDeMirar; $('mira-antes').onclick = () => pasarCarrera(-1); $('mira-despues').onclick = () => pasarCarrera(1);
// El tiempo de carrera de quien se está mirando: los láseres siguen el suyo
const relojDe = (o) => (o?.rastro ? o.t : o?.n && rivales.uno(o.n)?.carrera) || 0;
function mirarCuadro(dt) {
  if (volverA && rivales.uno(volverA)?.hay) { const j = rivales.uno(volverA); volverA = 0; verCarrera({ n: j.n, nombre: j.nombre }); }
  const j = visto.n && rivales.uno(visto.n); let gancho = null, hay = false;
  if (visto.n && j?.hay) { pos.copy(j.p); vel.copy(j.v); gancho = j.g; hay = true; }
  else if (visto.rastro) {
    visto.t += dt; if (visto.t > visto.tics * DT + 1.2) { visto.t = 0; visto.nuevo = true; }
    const m = leerRastro(visto.rastro, visto.t); pos.copy(m.p); vel.copy(m.v); if (m.fin) vel.set(0, 0, 0); gancho = m.g; hay = true;
  }
  if (!hay) { // terminó, se fue o la repetición no llega: espera un poco y pasa a otra
    visto.sin += dt; vel.set(0, 0, 0); if (visto.n && !j || visto.sin > 3.5) { if (visto.puesto) verCarrera({ nombre: 'Bot', tics: Math.round(mundo.bot.tiempo / DT), rastro: mundo.bot.rastro }); else pasarCarrera(1, true); } return;
  }
  visto.sin = 0; const h = Math.hypot(vel.x, vel.z);
  // Qué aro le toca: avanza al pasar cerca, y si empezaste a mirar por la mitad busca el más próximo
  const lejos = (a) => Math.hypot(a.x - pos.x, a.y - pos.y, a.z - pos.z);
  if (visto.nuevo || Math.hypot(pos.x - mundo.inicio.x, pos.z - mundo.inicio.z) < 25) { const d = mundo.aros.map(lejos); visto.hechos = Math.hypot(pos.x - mundo.inicio.x, pos.z - mundo.inicio.z) < 60 ? 0 : d.indexOf(Math.min(...d)); }
  const a = mundo.aros[visto.hechos]; if (a && lejos(a) < a.r + 3) visto.hechos++;
  const s = mundo.aros[visto.hechos], meta = h > 3 || !s ? (h > 3 ? Math.atan2(-vel.x, -vel.z) : yaw) : Math.atan2(-(s.x - pos.x), -(s.z - pos.z));
  if (visto.nuevo) { visto.nuevo = false; yaw = meta; foco.copy(pos); inclina = 0; figura().reset(pos); vista.cortar(); }
  yaw += Math.atan2(Math.sin(meta - yaw), Math.cos(meta - yaw)) * Math.min(1, dt * 2.6);
  const f = figura(); yo.ver(!visto.n && f === yo); fBot.ver(!visto.n && f === fBot); if (!visto.n) f.poner(pos, vel, gancho, h < 1, dt, reloj, { cam: cam.position });
  camaraDetras(pos, yaw, -0.05, vel, gancho, dt); if (!visto.n) rivales.rotular('visto', visto.puesto ? `${visto.nombre} (${T('ghost|fantasma')})` : visto.nombre, pos, f === fBot ? 'fantasma' : '', visto.estilo);
  const que = visto.n ? (partida.activa() ? T(`${partida.quedan()} s left|Quedan ${partida.quedan()} s`) : T('Live|En vivo')) : visto.puesto ? `${T('Ghost|Fantasma')} ${visto.puesto}: ${seg(visto.tics * DT)} s` : `${seg(visto.tics * DT)} s`, dato = `${que}, ${Math.round(vel.length() * 3.6)} km/h`;
  if ($('mira-dato').textContent !== dato) $('mira-dato').textContent = dato;
}
// Vestuario: el personaje posa en la terraza de salida, y arrastrando se lo gira
let giroV = 0, metaV = 0, arrastre = null, era67 = false, t67 = 0;
function abrirVestuario() { cambiar('vestuario'); era67 = false; t67 = 0; sonido.despertar(); giroV = 2.4; metaV = 0.35; e = crearEstado(mundo); pos.set(e.x, e.y, e.z); yo.reset(pos); yo.ver(true); fBot.ver(false); fMio.ver(false); vista.cortar(); vestuario.abrir(); $('listo').focus(); }
function cerrarVestuario() { vestuario.cerrar(); cam.clearViewOffset(); cambiar('menu'); tDemo = 0; yaw = 0; foco.copy(pos); vista.cortar(); $('ir-vestuario').focus(); red.saludar(); if (con67()) logros.dar('fr'); }
$('lienzo').addEventListener('pointerdown', (ev) => { if (estado === 'vestuario') { arrastre = ev.clientX; $('lienzo').setPointerCapture(ev.pointerId); } });
$('lienzo').addEventListener('pointermove', (ev) => { if (arrastre !== null) { metaV += (ev.clientX - arrastre) * 0.012; arrastre = ev.clientX; } });
for (const n of ['pointerup', 'pointercancel']) $('lienzo').addEventListener(n, () => (arrastre = null));
const cuelga = new THREE.Vector3(), clavo = new THREE.Vector3(), brisa = new THREE.Vector3(-6.5, 0.9, 4.5);
let aire = 0, zoom = 0; const sobre = new THREE.Vector3(); // sube: aureola, corona o cresta
function posar(dt) {
  giroV += (metaV - giroV) * (1 - Math.exp(-dt * 9)); vel.set(0, 0, 0); const es = con67(); if (es !== era67) { era67 = es; t67 = es ? GESTOS[SECRETO - 1].dura : 0; } t67 -= dt; // al ponerse el 67 lo muestra
  yo.mirar(giroV);
  // Los efectos se ven colgado del hilo, meciéndose
  if (vestuario.enEfectos()) { const s = Math.sin(reloj * 1.7); cuelga.set(pos.x + s * 0.32, pos.y + 0.12 + s * s * 0.05 + 0.9 * zoom, pos.z); yo.poner(cuelga, vel, clavo.set(pos.x, pos.y + 11, pos.z), false, dt, reloj, { cam: cam.position, viento: brisa }); }
  else yo.poner(pos, vel, null, true, dt, reloj, { cam: cam.position, gesto: t67 > 0 ? SECRETO : 0 });
  const alto = pantalla.alto > pantalla.ancho, { cabeza, corte } = vestuario.aspecto(), sube = [4, 5].includes(cabeza) || corte === 8 && !cabeza ? 0.3 : 0; aire += ((alto && vestuario.enNombre() ? 1 + sube : 0) - aire) * (1 - Math.exp(-dt * 8)); zoom += ((vestuario.enEfectos() ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 8)); const d = (alto ? 6.6 + 2.2 * aire : 5.2) + (alto ? 4.6 : 2.9) * zoom; // en un teléfono se aleja para que entre el nombre
  cam.position.set(pos.x, pos.y + 0.75 + 0.9 * zoom, pos.z - d); cam.lookAt(pos.x, pos.y + 0.28 + 1.32 * zoom, pos.z); cam.fov = 34;
  cam.setViewOffset(pantalla.ancho, pantalla.alto, alto ? 0 : -pantalla.ancho * 0.19, alto ? pantalla.alto * (0.29 - 0.035 * aire) : 0, pantalla.ancho, pantalla.alto); cam.updateMatrixWorld();
  rivales.rotular('yo', red.nombre(), sobre.copy(pos).setY(pos.y + sube + 0.9 * zoom), '', miEstilo, alto ? 1.25 : 1.7);
}
function capturar() {
  sonido.despertar();
  if (tactil || document.pointerLockElement) return;
  // Movimiento directo del ratón, sin la aceleración del sistema; si el navegador no puede, el común
  const comun = () => { try { $('lienzo').requestPointerLock()?.catch?.(() => {}); } catch {} };
  try { $('lienzo').requestPointerLock({ unadjustedMovement: true })?.catch?.((err) => { if (err.name === 'NotSupportedError') comun(); }); } catch { comun(); }
}
function pausar() { if (estado === 'jugando' && !e.termino) { cambiar('pausa'); conectados.cerrar(); red.pausa(e); $('reiniciar').hidden = partida.unico(); $('sigue').hidden = !partida.activa(); rueda.cerrar(); chat.cerrar(); apretando = false; for (const k in tecla) tecla[k] = false; sonido.soplar(0); $('seguir').focus(); } }
// Lo que se copia para compartir, con un enlace que lleva a este mismo mapa
let resultado = '';
const paraCopiar = (puesto = '') => { $('copiar').dataset.texto = `${resultado}\n${puesto}${T('Can you beat it?|¿Lo superas?')} ${location.origin}/${diario && del.n === 1 && del.dia === fechaHoy() ? '' : '?mapa=' + (diario && del.dia === fechaHoy() ? del.n : fecha)}`; };
function terminar() {
  if (partida.activa()) { anotarLlegada(false); return llegarEnPartida(); }
  const t = tiempo(e), antes = marca, bot = mundo.bot, record = !antes || t < antes.tiempo;
  const datos = grabadora.entra() ? grabadora.texto() : null; ultima = datos;
  if (record) { marca = { tiempo: t, parciales: [...e.parciales], rastro, datos }; try { localStorage.setItem(CLAVE, JSON.stringify(marca)); } catch {} }
  $('racha-final').textContent = anotarLlegada(true) ? `${T('Streak|Racha')}: ${enDias(racha.n)}. ${T('Come back tomorrow to keep it going|Vuelve mañana para seguirla')}` : '';
  $('titulo-final').textContent = t < bot.tiempo ? T('You beat the bot|Le ganaste al bot') : record && antes ? T('New personal best|Tu nuevo récord') : T('Finished|Llegaste');
  $('tiempo-final').textContent = seg(t) + ' s';
  const dif = antes ? (record ? `${seg(antes.tiempo - t)} s ${T('faster than your previous best|mejor que tu marca anterior')}` : idioma === 'es' ? `A ${seg(t - antes.tiempo)} s de tu mejor marca` : `${seg(t - antes.tiempo)} s off your best`) : T('Your first time on this map|Tu primera marca en este mapa');
  const n = e.caidas, fallos = !n ? T('No fails|Sin fallos') : n === 1 ? T('1 fail|1 fallo') : T(`${n} fails|${n} fallos`); // caídas, explosiones y vueltas al aro
  $('detalle').textContent = `${fallos}. ${T('Bot|El bot hizo')} ${seg(bot.tiempo)} s\n${dif}`;
  $('puesto-dia').textContent = ''; enviando = diario && grabadora.entra(); $('puesto').textContent = !diario ? '' : !enviando ? T('Races over five minutes do not count for the leaderboard|Las carreras de más de cinco minutos no suman al ranking') : red.lista() ? T('Sending your time|Enviando tu tiempo') : T('Offline: your time will be sent when you reconnect|Sin conexión: tu tiempo se envía cuando vuelva');
  $('copiar').textContent = T('Copy result|Copiar resultado');
  resultado = `Dailyswing, ${diario ? `${T('map|mapa')} ${del.n}` : T('random map|mapa al azar')} (${tema}${mundo.nivel === undefined ? '' : ', ' + T(['easy|fácil', 'medium|medio', 'hard|difícil'][mundo.nivel])}): ${seg(t)} s, ${fallos.toLowerCase()}${diario && dias.vigente(racha, fechaHoy()) > 1 ? `\n${T('Streak|Racha')}: ${enDias(racha.n)}` : ''}`; paraCopiar();
  $('ir-video').hidden = !puedeVideo || !(marca.datos ?? ultima) || marca.tiempo > MAX_VIDEO; miPuesto = '';
  if (enviando) red.carrera(e.tick, datos);
  tFin = reloj; document.exitPointerLock?.(); sonido.soplar(0);
  setTimeout(() => { if (estado === 'jugando' && e.termino) { cambiar('final'); if (!chat.abierto()) $('otra').focus(); pintarMenu(); } }, 900);
}

document.addEventListener('pointerlockerror', () => { if (estado === 'jugando') avisar(T('Click to look around|Haz clic para mover la vista')); });
for (const [id, f] of [['b-dash', () => (pideDash = true)], ['b-salto', () => (pideSalto = true)], ['b-gesto', alternarRueda], ['b-chat', escribir]]) $(id).addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (estado === 'jugando') f(); });
try { sens = Number(localStorage.getItem('colgado:sens')) || 1; } catch {}
$('sens').value = sens;
$('efectos').checked = conEfectos;
let pideGraficos = 'auto'; try { pideGraficos = localStorage.getItem('colgado:graficos') || 'auto'; } catch {}
try { localStorage.removeItem('colgado:nivel'); } catch {} // antes, una bajada quedaba guardada para siempre
$('graficos').value = pideGraficos; vista.graficos(pideGraficos);
$('graficos').onchange = () => { const g = pideGraficos = $('graficos').value; try { localStorage.removeItem('colgado:auto'); } catch {} vista.graficos(g); vista.cortar(); try { localStorage.setItem('colgado:graficos', g); } catch {} };
$('efectos').onchange = () => { conEfectos = $('efectos').checked; try { localStorage.setItem('colgado:efectos', conEfectos ? 'si' : 'no'); } catch {} };
$('sens').oninput = () => { sens = Number($('sens').value); try { localStorage.setItem('colgado:sens', sens); } catch {} };
$('volver').onclick = () => { if (e.empezo) volver = true; }; $('pausar').onclick = pausar;
$('jugar').onclick = empezar; $('ir-vestuario').onclick = abrirVestuario; $('listo').onclick = cerrarVestuario; $('otra').onclick = empezar; $('reiniciar').onclick = repetirIntento; for (const b of document.querySelectorAll('.al-menu')) b.onclick = () => (partida.activa() ? $('dejar').onclick() : irAlMenu());
$('jugadores').onclick = () => conectados.cerrar(); $('ver-gente').onclick = () => (conectados.abierto() ? conectados.cerrar() : conectados.abrir());
$('seguir').onclick = () => { conectados.cerrar(); cambiar('jugando'); capturar(); };
$('copiar').onclick = async () => { $('copiar').textContent = await copiar($('copiar').dataset.texto) ? T('Result copied|Resultado copiado') : T('Could not copy|No se pudo copiar'); };
$('viento').value = sonido.volumenViento(); $('viento').oninput = () => sonido.ponerViento(Number($('viento').value));
$('idioma').textContent = idioma === 'es' ? 'English' : 'Español'; $('idioma').lang = idioma === 'es' ? 'en' : 'es'; $('idioma').onclick = () => { if (diario && del.dia === fechaHoy()) { const u = new URL(location.href); u.searchParams.set('mapa', del.n); history.replaceState(null, '', u); } cambiarIdioma(); }; // recarga en el mismo mapa
const pintarSonido = (s) => { $('sonido').textContent = T('Sound|Sonido') + ': ' + (s ? T('on|sí') : T('off|no')); $('sonido').setAttribute('aria-pressed', s); };
$('sonido').onclick = () => pintarSonido(sonido.alternar()); pintarSonido(sonido.estaActivo());

// Controles
const girar = (dx, dy, k) => { yaw -= dx * k; pitch = Math.max(-1.1, Math.min(1.25, pitch - dy * k)); };
addEventListener('keydown', (ev) => {
  if (estado === 'vestuario' && ev.code === 'Escape') cerrarVestuario();
  if (estado === 'video' && ev.code === 'Escape') cerrarVideo();
  if (estado === 'logros' && ev.code === 'Escape') $('cerrar-logros').onclick();
  if (estado === 'mirar') { if (ev.code === 'Escape') dejarDeMirar(); else if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') pasarCarrera(-1); else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') pasarCarrera(1); }
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(ev.code)?.[1];
  if (n && !ev.repeat && (estado === 'jugando' || estado === 'final')) { if (n < SECRETO) actuar(+n); else if (n === '6' || n === '7') actuar(SECRETO); }
  if (ev.code === 'KeyE' && !ev.repeat && (estado === 'jugando' || estado === 'final')) rueda.abrir();
  if (ev.code === 'Escape' && rueda.abierta()) rueda.cerrar();
  if (!ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (ev.code === 'KeyT' && ['menu', 'jugando', 'pausa', 'final', 'mirar', 'partida'].includes(estado) && !ev.target.matches?.('input, select') || ev.code === 'Enter' && estado === 'jugando')) { ev.preventDefault(); return escribir(); }
  if (ev.code === 'Tab' && (estado === 'jugando' || estado === 'mirar')) { ev.preventDefault(); return conectados.abrir(); }
  if ((estado === 'partida' || estado === 'mirar') && ev.code === 'KeyR' && !ev.repeat && partida.puedeOtro() && !ev.target.matches?.('input, select')) { if (estado === 'mirar') dejarDeMirar(); return empezar(); }
  if (estado !== 'jugando') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) ev.preventDefault();
  if (ev.repeat) return;
  tecla[ev.code] = true;
  if (ev.code === 'Space') pideSalto = true;
  if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') pideDash = true;
  if (ev.code === 'KeyR' && !e.termino) repetirIntento();
  if (ev.code === 'KeyQ' && e.empezo) volver = true;
  if (ev.code === 'KeyM') { pintarSonido(sonido.alternar()); }
  if (ev.code === 'Escape' && !document.pointerLockElement) pausar();
});
addEventListener('blur', () => conectados.cerrar());
addEventListener('keyup', (ev) => { tecla[ev.code] = false; if (ev.code === 'Tab' && estado !== 'pausa') conectados.cerrar(); if (ev.code === 'KeyE' && rueda.abierta()) rueda.soltar(); });
const lienzo = $('lienzo');
lienzo.addEventListener('mousedown', (ev) => { chat.cerrar(); if (rueda.abierta()) return rueda.soltar(); if (estado === 'jugando' && ev.button === 2 && !tactil) pideDash = true; if (estado === 'jugando' && ev.button === 0 && !tactil) { apretando = toque = true; if (!document.pointerLockElement) capturar(); } });
addEventListener('mouseup', (ev) => { if (ev.button === 0) apretando = false; });
const filtro = crearFiltro((dx, dy) => (rueda.abierta() ? rueda.mover(dx, dy) : girar(dx, dy, 0.0023 * sens)));
addEventListener('mousemove', (ev) => { if (estado === 'jugando' && !tactil) filtro.mover(ev.movementX, ev.movementY, ev.timeStamp); });
document.addEventListener('pointerlockchange', (ev) => { filtro.reiniciar(ev.timeStamp); if (!document.pointerLockElement) pausar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
addEventListener('contextmenu', (ev) => ev.preventDefault());
// Táctil: el dedo de la derecha engancha, cualquier dedo que se arrastra gira la vista
lienzo.addEventListener('touchstart', (ev) => { ev.preventDefault(); if (chat.abierto()) return chat.cerrar(); if (rueda.abierta()) return rueda.cerrar(); for (const t of ev.changedTouches) { const engancha = t.clientX > innerWidth * 0.42; dedos.set(t.identifier, { x: t.clientX, y: t.clientY, engancha }); if (engancha && estado === 'jugando') toque = true; } }, { passive: false });
lienzo.addEventListener('touchmove', (ev) => { ev.preventDefault(); if (estado !== 'jugando') return; for (const t of ev.changedTouches) { const d = dedos.get(t.identifier); if (d) { girar(t.clientX - d.x, t.clientY - d.y, 0.0052); d.x = t.clientX; d.y = t.clientY; } } }, { passive: false });
for (const n of ['touchend', 'touchcancel']) lienzo.addEventListener(n, (ev) => { for (const t of ev.changedTouches) dedos.delete(t.identifier); });

const entrada = { yaw: 0, pitch: 0, adelante: 0, lado: 0, gancho: false, salto: false, dash: false, volver: false };
function leer() {
  entrada.yaw = yaw; entrada.pitch = pitch;
  entrada.gancho = apretando || toque || [...dedos.values()].some((d) => d.engancha);
  entrada.volver = volver; volver = false;
  entrada.salto = pideSalto || !!tecla.Space; entrada.dash = pideDash; pideSalto = pideDash = false;
  const w = tecla.KeyW || tecla.ArrowUp, s = tecla.KeyS || tecla.ArrowDown;
  entrada.adelante = (w ? 1 : 0) - (s ? 1 : 0) || (tactil && e.empezo && !s ? 1 : 0); // en el celular no hay W: avanza solo
  entrada.lado = (tecla.KeyD || tecla.ArrowRight ? 1 : 0) - (tecla.KeyA || tecla.ArrowLeft ? 1 : 0);
}

function sucesos() {
  for (const ev of e.eventos) {
    if (ev === 'aro' || ev === 'meta') {
      destello = 1; golpeFov = Math.max(golpeFov, 0.4); aux.set(e.vx, e.vy, e.vz); vista.pulso(pos, aux); vista.estallar(pos, aux, 44, '#ffb53d', 16);
      const i = e.aro - 1; $('aros').children[i].className = 'hecho';
      if (ev === 'meta') { sonido.tocar.meta(); $('reloj').textContent = seg(tiempo(e)); continue; }
      sonido.tocar.aro(i); if (film) continue;
      if (!marca) { avisar(`${T('Ring|Aro')} ${i + 1} ${T('of|de')} ${mundo.aros.length}`, 'bien'); continue; }
      const d = e.parciales[i] - marca.parciales[i];
      avisar((d < 0 ? '−' : '+') + seg(Math.abs(d)), d < 0 ? 'bien' : 'mal');
    } else if (ev === 'explota') { sonido.tocar.explota(); golpeFov = 1; destello = 1; aux.copy(vel); vista.barreras.explotar(pos, aux); vista.estallar(pos, aux, 90, '#ff7a3d', 20); yo.ver(false); avisar(T('Boom!|¡Bum!'), 'mal');
    } else if (ev === 'caida') { yo.ver(true); if (!film && pos.y < e.y - 30) logros.caida(); sonido.tocar.caida(); previo.set(e.x, e.y, e.z); yo.reset(previo); foco.copy(previo); vista.cortar(); avisar(pos.y < previo.y - 30 ? T('You fell|Te caíste') : T('Back to the ring|Volviste al aro'), 'mal');
      const s = mundo.aros[e.aro]; yaw = Math.atan2(-(s.x - e.x), -(s.z - e.z)); pitch = 0.1;
    } else if (ev === 'dash') { usoDash = true; golpeFov = 1; sonido.tocar.dash(); aux.set(e.vx, e.vy, e.vz); vista.pulso(pos, aux); vista.estallar(pos, aux, 26, '#ffd27a', 9); }
    else if (ev === 'justo') { if (!film && e.racha >= 5) logros.dar('justos'); sonido.tocar.justo(); golpeFov = Math.max(golpeFov, 0.65); yo.voltear(); aux.set(e.vx, e.vy, e.vz); vista.estallar(pos, aux, 18, '#ffe9b0', 7); avisar(e.racha > 1 ? `${T('Perfect!|¡Justo!')} x${e.racha}` : T('Perfect!|¡Justo!'), 'justo'); }
    // De las trampas: golpes, rebotes e impulsos
    else if (ev === 'porrazo') { sonido.tocar.porrazo(); golpeFov = 1; aux.set(e.vx, e.vy, e.vz); vista.estallar(pos, aux, 40, '#ff8a5a', 13); avisar(T('Ouch!|¡Uf!'), 'mal'); }
    else if (ev === 'rebota') { sonido.tocar.rebota(); vista.mecanismos.tocar('rebote', pos); golpeFov = Math.max(golpeFov, 0.6); aux.set(e.vx, e.vy, e.vz); if (!mundo.trampas.some((l) => l.piel === 'sombrilla')) vista.pulso(pos, aux); vista.estallar(pos, aux, 26, '#ffe27a', 10); }
    else if (ev === 'revienta') { sonido.tocar.revienta(); aux.set(0, 0, 0); vista.estallar(objetivo, aux, 60, '#d9a0ff', 16); }
    else if (ev === 'turbo') { sonido.tocar.turbo(); vista.mecanismos.tocar('turbo', pos); golpeFov = 1; destello = 0.7; aux.set(e.vx, e.vy, e.vz); vista.pulso(pos, aux); vista.estallar(pos, aux, 60, '#5cf4ff', 14); avisar(T('Boost!|¡Turbo!'), 'justo'); }
    else if (ev === 'corriente') { sonido.tocar.corriente(); golpeFov = 1; aux.set(e.vx, e.vy, e.vz); vista.estallar(pos, aux, 30, '#8fd8ff', 9); }
    else sonido.tocar[ev]?.();
  }
}

// Lee una carrera grabada en el instante t
const A = new THREE.Vector3(), B = new THREE.Vector3(), V = new THREE.Vector3(), H = new THREE.Vector3();
function leerRastro(r, t) {
  const k = Math.min(t * 30, r.length - 1.001), i = Math.max(0, Math.floor(k)), a = r[i], b = r[i + 1] || a;
  A.set(a[0], a[1], a[2]); B.set(b[0], b[1], b[2]); V.copy(B).sub(A).multiplyScalar(30);
  if (V.length() > 80) V.set(0, 0, 0); else A.lerp(B, k - i);
  return { p: A, v: V, g: a[3] ? H.fromArray(a[3]) : null, fin: t * 30 >= r.length - 1 };
}
function fantasma(f, r, t, dt) {
  if (!r?.length) return f.ver(false);
  const m = leerRastro(r, t), d = m.p.distanceTo(cam.position);
  const ve = !m.fin && d > 5 && (t > 0.1 || f === fBot); f.ver(ve); if (ve && f === fBot) rivales.rotular('fantasma', rival ? rival.nombre : 'Bot', m.p, 'fantasma');
  f.poner(m.p, m.v, m.g, false, dt, reloj);
}

let campo = 68, golpeFov = 0, inclina = 0, vAntes = 0, tiron = 0, yawAntes = 0, destello = 0;
function camaraDetras(p, y, pi, vel, gancho, dt) {
  const d = direccion(y, pi), v = vel.length(), ex = conEfectos ? 1 : 0;
  // Sigue con un poco de retraso: el personaje se adelanta al acelerar y vuelve al centro
  if (foco.distanceTo(p) > 14) foco.copy(p); else foco.lerp(p, 1 - Math.exp(-14 * dt));
  p = foco;
  aux.set(-d.x * P.camAtras, P.camArriba - d.y * P.camAtras, -d.z * P.camAtras); const m = aux.length(); aux.divideScalar(m);
  const choque = rayo(mundo, p.x, p.y, p.z, aux, m), l = Math.max(1.5, Math.min(m - Math.max(0, v - 25) * 0.05 * ex, choque - 0.4));
  cam.position.copy(p).addScaledVector(aux, l);
  // Inclinación: por la cuerda, por el giro de la vista y por la deriva lateral
  const dx = Math.cos(y), dz = -Math.sin(y), giro = Math.atan2(Math.sin(y - yawAntes), Math.cos(y - yawAntes)) / Math.max(dt, 0.004); yawAntes = y;
  let meta = Math.max(-0.12, Math.min(0.12, giro * 0.05)) - (vel.x * dx + vel.z * dz) * 0.004;
  if (gancho) { const gx = gancho.x - pos.x, gy = gancho.y - pos.y, gz = gancho.z - pos.z; meta -= (gx * dx + gz * dz) / Math.hypot(gx, gy, gz) * 0.36; }
  inclina += (Math.max(-0.3, Math.min(0.3, meta)) * ex - inclina) * (1 - Math.exp(-dt * 5));
  const tiembla = ex * (Math.max(0, v - 36) / 18 * 0.0035 + golpeFov * 0.006);
  cam.lookAt(cam.position.x + d.x, cam.position.y + d.y, cam.position.z + d.z);
  cam.rotateX(Math.sin(reloj * 47) * tiembla); cam.rotateY(Math.sin(reloj * 39 + 1) * tiembla); cam.rotateZ(inclina);
  // FOV: base por velocidad, más un tirón cuando aceleras o frenas
  const ac = (v - vAntes) / Math.max(dt, 0.004); vAntes = v; tiron += (Math.max(-7, Math.min(11, ac * 0.38)) - tiron) * (1 - Math.exp(-dt * 7));
  const k = Math.max(0, Math.min(1, (v - 8) / 44)), quiere = 64 + ex * (34 * k * k * (1.6 - 0.6 * k) + tiron + golpeFov * 17);
  golpeFov = Math.max(0, golpeFov - dt * 2.6);
  campo += (quiere - campo) * (1 - Math.exp(-dt * (quiere > campo ? 11 : 4.5)));
  cam.fov = Math.min(118, campo + (pantalla.alto > pantalla.ancho ? 12 : 0)); cam.updateProjectionMatrix();
}

function flechaAlAro() {
  mundo.hora = tiempo(e); const f = $('flecha'), a = mundo.aros[e.aro] && enHora(mundo, mundo.aros[e.aro]); if (!a) { f.style.display = 'none'; return; }
  aux.set(a.x, a.y, a.z).applyMatrix4(cam.matrixWorldInverse); const detras = aux.z > 0;
  aux.applyMatrix4(cam.projectionMatrix); let x = aux.x, y = aux.y; if (detras) { x = -x; y = -y; }
  if (!detras && Math.abs(x) < 0.95 && Math.abs(y) < 0.95) { f.style.display = 'none'; return; }
  const k = 0.86 / Math.max(Math.abs(x), Math.abs(y), 0.001); x *= k; y *= k;
  f.style.display = 'block'; f.style.transform = `translate(${(x + 1) / 2 * pantalla.ancho}px,${(1 - y) / 2 * pantalla.alto}px) rotate(${Math.atan2(x * pantalla.ancho, y * pantalla.alto)}rad)`;
}

// Rendimiento en pantalla: apagado salvo que se active en la pausa
let nVuelo = 0, ultVuelo = null;
let verFps = false; try { verFps = localStorage.getItem('colgado:fps') === 'si'; } catch {}
const pintarChat = () => { const s = chat.activo(); $('ver-chat').textContent = 'Chat: ' + (s ? T('on|sí') : T('off|no')); $('ver-chat').setAttribute('aria-pressed', s); $('b-chat').hidden = !s; };
$('ver-chat').onclick = () => { chat.activar(!chat.activo()); pintarChat(); }; pintarChat();
$('ver-fps').checked = verFps; $('ver-fps').onchange = () => { verFps = $('ver-fps').checked; $('cuadros-seg').hidden = !verFps; $('cuadros-seg').textContent = ''; tFps = 0; try { localStorage.setItem('colgado:fps', verFps ? 'si' : 'no'); } catch {} };
let nFps = 0, tFps = 0, peor = 0, antesFps = 0; $('cuadros-seg').hidden = !verFps;
function contar(ms) { peor = Math.max(peor, ms - antesFps); antesFps = ms; nFps++; if (ms - tFps > 500) { if (tFps) $('cuadros-seg').textContent = `${Math.round(nFps * 1000 / (ms - tFps))} fps, ${T('worst frame|peor cuadro')} ${Math.round(peor)} ms, ${vista.info()}`; tFps = ms; nFps = peor = 0; } }

function cuadro(ms) {
  if (cambiandoMapa) return;
  const dt = Math.max(0, Math.min(0.1, (ms - ultimo) / 1000 || 0.016)); ultimo = ms; reloj += dt;
  if (film) rodar(dt);
  else if (estado === 'jugando' && !acabo && !(salida && contarSalida(ms))) {
    acum += dt; leer();
    while (acum >= DT && !e.termino) {
      acum -= DT; previo.set(e.x, e.y, e.z); entrada.yaw = fino(yaw); entrada.pitch = fino(pitch);
      const antes = e.tick; paso(mundo, e, entrada); if (e.tick !== antes) grabadora.anotar(entrada);
      entrada.volver = entrada.dash = false;
      if (toque) { toque = false; leer(); } // un toque cortito dura al menos un paso
      if (e.tick !== antes && (e.tick % 4 === 0 || e.termino)) rastro.push(foto(e));
      if (e.eventos.length) sucesos();
      if (e.termino) terminar();
    }
    if (!e.termino) poner($('reloj'), seg(tiempo(e)));
  }
  const enCarrera = estado === 'jugando' || estado === 'pausa' || !!film;
  rivales.calcular(dt, estado !== 'vestuario' && !film);
  vista.marca.visible = false;
  let verde = false;
  if ((estado === 'jugando' || film) && !e.termino && !e.piso) { if (nVuelo++ % vista.cadaVuelo() === 0 || !ultVuelo) ultVuelo = predecir(mundo, e, entrada); verde = ultVuelo.entra; } else ultVuelo = null;
  const enFinal = estado === 'final' || estado === 'video';
  if (enCarrera || enFinal) {
    pos.copy(previo).lerp(aux.set(e.x, e.y, e.z), e.termino ? 1 : Math.min(1, acum / DT)); vel.set(e.vx, e.vy, e.vz);
    const v = vel.length(); if (estado !== 'pausa') seguirGesto(dt);
    if (estado !== 'pausa') yo.poner(pos, vel, e.gancho && !gesto ? objetivo.copy(e.gancho) : null, e.piso, dt, reloj, { dash: e.tDash > 0 && !gesto, cam: cam.position, gesto });
    if (e.termino) {
      const a = Math.atan2(-vel.x, -vel.z) + 2.5 + (quieto ? 0 : (reloj - tFin) * 0.2); const d = film ? 7.2 : 6; golpeFov = Math.max(0, golpeFov - dt * 2.6);
      cam.position.set(pos.x + Math.sin(a) * d, pos.y + 1.6, pos.z + Math.cos(a) * d); cam.lookAt(aux.copy(pos).setY(pos.y - (film ? 1.6 : 0))); cam.fov = 62; // en el video, más arriba: abajo va la chapa
      cam.updateProjectionMatrix();
    } else camaraDetras(pos, yaw, pitch, vel, e.gancho, dt);
    cam.updateMatrixWorld(); if (film) { if (!e.termino) sonido.soplar(v); } else {
    $('nombres').classList.toggle('quietos', !vista.nivel()); rivales.dibujar(dt, reloj, [2, 4, 7][vista.nivel()]); if (estado === 'jugando' && !e.termino || estado === 'final' && gesto) red.posicion(ms, e, gesto); else if (estado !== 'pausa') red.quieto();
    fantasma(fBot, partida.activa() ? null : rival ? rival.rastro : mundo.bot.rastro, tiempo(e), dt); fantasma(fMio, marca?.rastro, e.termino ? 1e4 : tiempo(e), dt);
    if (estado === 'jugando' && !e.termino) sonido.soplar(v);
    if (estado === 'jugando' && !e.termino) {
      const g = e.gancho || buscarEnganche(mundo, e, yaw, pitch);
      if (g) {
        const m = vista.marca; m.visible = true; m.position.set(g.x, g.y, g.z); m.quaternion.copy(cam.quaternion);
        m.scale.setScalar(Math.max(1.5, cam.position.distanceTo(m.position) * 0.04) * (e.gancho ? 0.75 : 1)); m.material.color.set(e.gancho ? '#ffcb1f' : '#ffffff');
      }
      const lista = e.dash ? 'lista' : ''; if ($('carga').className !== lista) $('carga').className = lista;
      poner($('velocidad').firstElementChild, String(Math.round(v * 3.6))); ayudar();
    }
    flechaAlAro(); }
  } else if (estado === 'vestuario') posar(dt);
  else if (estado === 'mirar') mirarCuadro(dt);
  else {
    // En el menú corre el bot de fondo
    tDemo += dt; if (tDemo > mundo.bot.tiempo + 0.6) { tDemo = 0; vista.cortar(); }
    const m = leerRastro(mundo.bot.rastro, tDemo); yo.ver(true); fBot.ver(false); fMio.ver(false);
    pos.copy(m.p); vel.copy(m.v); yo.poner(pos, vel, m.g, false, dt, reloj, { cam: cam.position });
    const h = Math.hypot(vel.x, vel.z), meta = h > 3 ? Math.atan2(-vel.x, -vel.z) : yaw;
    if (tDemo < 0.1) yaw = 0; yaw += Math.atan2(Math.sin(meta - yaw), Math.cos(meta - yaw)) * Math.min(1, dt * 2);
    camaraDetras(pos, yaw + 0.25, -0.05, vel, m.g, dt);
  }
  if (!enCarrera && !enFinal) { rivales.dibujar(dt, reloj, [2, 4, 7][vista.nivel()]); red.quieto(); } rivales.terminar();
  const demo = estado === 'menu' || estado === 'partida' || estado === 'logros', hechos = demo ? mundo.bot.parciales.filter((p) => p < tDemo).length : estado === 'mirar' ? visto.hechos : e.aro;
  const tVer = demo ? tDemo : estado === 'mirar' ? relojDe(visto) : tiempo(e), quietud = estado === 'pausa' ? 0 : dt;
  if (mundo.moviles) { const t = enCarrera && !e.termino && e.empezo ? Math.max(0, tVer - DT + Math.min(DT, acum)) : tVer; colocar(mundo, t); vista.mecanismos.dibujar(t, quietud, reloj, enCarrera ? e : null); }
  vista.pintarAros(estado === 'vestuario' ? 99 : hechos, verde, reloj); vista.barreras?.dibujar(tVer, quietud, reloj);
  destello = Math.max(0, destello - dt * 3);
  const v = e.termino && !demo ? 0 : vel.length(), k = conEfectos && estado !== 'pausa' ? Math.max(0, Math.min(1, (v - 16) / 36)) : 0;
  vista.dibujar(dt, pos, reloj, { blur: conEfectos ? 1 : 0, radial: k * k * 0.05 + (conEfectos ? golpeFov * 0.06 : 0), lineas: k * k * 0.42 + (conEfectos ? golpeFov * 0.5 : 0), destello: conEfectos ? destello : 0, medir: estado !== 'pausa' && !film && document.hasFocus(), tranquilo: estado === 'menu' || estado === 'logros' || enFinal });
  if (verFps && !film) contar(ms);
}
// El primer cuadro prepara la placa de video: se hace detrás de la pantalla de carga
await vista.preparar(); estado = 'menu'; cuadro(performance.now()); await avance(1); if (estado === 'menu') cambiar('menu'); render.setAnimationLoop(cuadro);
$('cargando').classList.add('fuera'); setTimeout(() => $('cargando').remove(), 700);
setTimeout(() => {
  if (racha) guardar('racha', racha); repasar();
  // De las marcas de otros días queda el tiempo, sin el recorrido: con 20 KB cada una, en dos meses llenaban lo que el navegador deja guardar
  for (const k of hechos()) if (k !== fecha && partes(k)?.dia !== alEntrar) { const m = marcaDe(k); if (m?.rastro) guardar(PREFIJO.slice(8) + k, { tiempo: m.tiempo, parciales: m.parciales }); }
}, 1500);

// Solo en la computadora de desarrollo, para las pruebas
if (location.hostname === 'localhost') window.juego = { get vista() { return vista; }, get mundo() { return mundo; }, cam, yo, vestir, cuadro, render, red, rivales, rival: () => rival, terminado: () => estado, estado: () => e, mirada: () => yaw, visto: () => visto, entrada: (o) => { if ('yaw' in o) yaw = o.yaw; if ('pitch' in o) pitch = o.pitch; if ('gancho' in o) apretando = o.gancho; } };
