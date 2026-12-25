// El video de una carrera, en vertical. Se hace en el navegador, sin subir nada: main.js vuelve a correrla cuadro por cuadro,
// acá se le escriben encima el tiempo y el nombre, y el navegador lo comprime.
import { T, segundos } from './idioma.js';
import { empaquetar } from './mp4.js';

const FIN = 3.4; // la chapa del final
export const ANTES = 0.5; // quieto antes de largar
const estilo = getComputedStyle(document.documentElement), color = (n) => estilo.getPropertyValue('--' + n).trim(), AZUL = color('esmalte'), OSCURO = color('esmalte-oscuro'), AMARILLO = color('amarillo'), TINTA = color('tinta');
const AVISOS = { bien: '#8dffb6', mal: '#ffb199', justo: AMARILLO };

// ---------- Lo que va escrito encima ----------
// Lejos de los bordes: ahí TikTok y Shorts ponen sus botones y el texto de la publicación
function crearPlantilla(x, ancho, alto, datos) {
  const k = ancho / 1080, medio = ancho / 2;
  const letra = (peso, tam, fam = 'Sofia') => { x.font = `${peso} ${Math.round(tam * k)}px ${fam}, sans-serif`; };
  const largo = (t) => x.measureText(t).width;
  const conBorde = (t, px, py, relleno, b) => { x.lineJoin = 'round'; x.lineWidth = b * k; x.strokeStyle = TINTA; x.strokeText(t, px, py); x.fillStyle = relleno; x.fillText(t, px, py); };
  const caja = (px, py, w, h, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
  // Una chapa como las del menú: la parte blanca y la azul
  function chapa(py, tam, a, b, anchoB) {
    letra(850, tam); const h = tam * 1.62 * k, m = tam * 0.42 * k, wa = largo(a) + m * 2, wb = (anchoB ? largo(anchoB) : largo(b)) + m * 2, w = wa + wb, px = medio - w / 2, g = 5 * k, f = 3 * k;
    caja(px - g - f, py - g - f + 7 * k, w + 2 * (g + f), h + 2 * (g + f), 11 * k, OSCURO); caja(px - g - f, py - g - f, w + 2 * (g + f), h + 2 * (g + f), 11 * k, AZUL); caja(px - f, py - f, w + 2 * f, h + 2 * f, 7 * k, '#fff'); caja(px + wa, py, wb, h, [0, 5 * k, 5 * k, 0], AZUL);
    x.textAlign = 'left'; x.fillStyle = AZUL; const y = py + h / 2 + tam * 0.03 * k; x.fillText(a, px + m, y); x.fillStyle = '#fff'; x.fillText(b, px + wa + m, y); x.textAlign = 'center';
  }
  const sale = (t) => { const s = Math.min(1, t / 0.32) - 1; return 1 + 2.4 * s ** 3 + 1.4 * s ** 2; }; // aparece pasándose un poco
  return (o) => {
    x.textAlign = 'center'; x.textBaseline = 'middle'; const t = segundos(o.tiempo);
    chapa(150 * k, 50, datos.nombre, t, t.replace(/\d/g, '0'));
    const sep = Math.min(38, 760 / o.aros); for (let i = 0; i < o.aros; i++) { x.beginPath(); x.arc(medio + (i - (o.aros - 1) / 2) * sep * k, 278 * k, 10 * k, 0, 7); x.lineWidth = 12 * k; x.strokeStyle = TINTA; x.stroke(); x.lineWidth = 6 * k; x.strokeStyle = x.fillStyle = i < o.hechos ? AMARILLO : '#fff'; if (i < o.hechos) x.fill(); x.stroke(); }
    if (o.aviso && o.aviso.hace < 0.95 && !(o.fin > 0.35)) { const { txt, clase, hace } = o.aviso; x.save(); x.globalAlpha = Math.min(1, (0.95 - hace) / 0.3); x.translate(medio, 520 * k - hace * 40 * k); const s = Math.max(0, sale(hace * 1.6)); x.scale(s, s); letra(400, 78, 'Chango'); conBorde(txt, 0, 0, AVISOS[clase] ?? '#fff', 14); x.restore(); }
    if (!(o.fin > 0)) {
      letra(400, 92, 'Chango'); const v = String(Math.round(o.velocidad * 3.6)), w = largo(v); letra(800, 38); const u = largo('km/h'), px = medio - (w + 12 * k + u) / 2; x.textAlign = 'left'; letra(400, 92, 'Chango'); conBorde(v, px, 1468 * k, '#fff', 14); letra(800, 38); conBorde('km/h', px + w + 12 * k, 1488 * k, '#fff', 10);
      x.textAlign = 'center'; letra(800, 36); conBorde('dailyswing.lol', medio, 1552 * k, '#fff', 10); return;
    }
    if (o.fin < 0.35) return;
    const s = sale(o.fin - 0.35), w = 760 * k, h = (datos.puesto ? 564 : 498) * k; x.save(); x.translate(medio, 1160 * k); x.scale(s, s); x.translate(-medio, -h / 2);
    const px = medio - w / 2; caja(px, 12 * k, w, h, 12 * k, OSCURO); caja(px, 0, w, h, 12 * k, AZUL); x.lineWidth = 4 * k; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(px + 11 * k, 11 * k, w - 22 * k, h - 22 * k, 6 * k); x.stroke();
    x.fillStyle = '#fff'; letra(400, 84, 'Chango'); x.fillText('Dailyswing', medio, 96 * k); letra(650, 40); x.fillText(datos.mapa, medio, 172 * k);
    x.fillStyle = AMARILLO; letra(850, 168); x.fillText(`${t} s`, medio, 290 * k); let y = 412; if (datos.puesto) { x.fillStyle = '#fff'; letra(700, 46); x.fillText(datos.puesto, medio, 402 * k); y = 478; }
    letra(850, 46); const c = largo('dailyswing.lol') + 56 * k; caja(medio - c / 2, (y - 38) * k, c, 76 * k, 6 * k, '#fff'); x.fillStyle = AZUL; x.fillText('dailyswing.lol', medio, (y + 2) * k); x.restore();
  };
}

// ---------- Comprimir ----------
const turno = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); }); // cede el paso sin esperar los 4 ms de un temporizador
const copiar = (c) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); return d; };
const bytes = (d) => (!d ? null : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) : new Uint8Array(d.slice(0)));

async function formatos(liviano) {
  const l = []; if (!liviano) l.push([1080, 1920, 60, 12e6], [1080, 1920, 30, 8e6]); l.push([720, 1280, 30, 5e6]); const van = [];
  for (const [width, height, framerate, bitrate] of l) for (const codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) {
    const c = { codec, width, height, framerate, bitrate, latencyMode: 'quality', avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) { van.push(c); break; } } catch {}
  }
  // Por si la placa falla: el más liviano, comprimido por el procesador
  if (van.length) { const c = { ...van.at(-1), width: 720, height: 1280, framerate: 30, bitrate: 5e6, hardwareAcceleration: 'prefer-software' }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) van.push(c); } catch {} }
  return van;
}
async function comprimirAudio(onda, tasa) {
  if (!('AudioEncoder' in window)) return null;
  for (const [tipo, codec] of [['aac', 'mp4a.40.2'], ['opus', 'opus']]) try {
    const c = { codec, sampleRate: tasa, numberOfChannels: 1, bitrate: 128e3 }; if (!(await AudioEncoder.isConfigSupported(c)).supported) continue;
    const r = { tipo, canales: 1, tasa, bits: 128e3, desc: null, m: [] }; let mal = null;
    const enc = new AudioEncoder({ error: (err) => (mal = err), output(ch, meta) { if (meta?.decoderConfig?.description) r.desc = bytes(meta.decoderConfig.description); r.m.push({ datos: copiar(ch), dura: tipo === 'aac' ? 1024 : Math.round((ch.duration ?? 2e4) * tasa / 1e6), pts: 0, clave: true }); } });
    enc.configure(c); for (let i = 0; i < onda.length; i += 4800) { const data = onda.slice(i, i + 4800), a = new AudioData({ format: 'f32-planar', sampleRate: tasa, numberOfFrames: data.length, numberOfChannels: 1, timestamp: Math.round(i * 1e6 / tasa), data }); enc.encode(a); a.close(); }
    await enc.flush(); enc.close(); if (mal || !r.m.length || tipo === 'aac' && !r.desc) continue;
    let t = 0; for (const m of r.m) { m.pts = t; t += m.dura; } return r;
  } catch {}
  return null; // sale sin sonido
}

export class Cortado extends Error {}
// film: { empezar(ancho, alto) devuelve el lienzo, cuadro(ms) devuelve qué mostrar, sonido(segundos) la onda, terminar() }. sigue(): si no lo cancelaron
export async function hacerVideo({ film, lienzo, datos, dura, liviano, avance, sigue }) {
  const van = await formatos(liviano); if (!van.length) throw new Error('sin formato'); let ultimo;
  for (const c of van) try { return await filmar(c, { film, lienzo, datos, dura, avance, sigue }); } catch (err) { if (err instanceof Cortado) throw err; ultimo = err; } // algunas placas aceptan un formato y después fallan: se prueba uno más liviano
  throw ultimo;
}
async function filmar(c, { film, lienzo, datos, dura, avance, sigue }) {
  const { width: ancho, height: alto, framerate: fps } = c, total = Math.ceil((ANTES + dura + FIN) * fps), video = { ancho, alto, tasa: fps * 1000, m: [] }; let mal = null, enc;
  const seguir = () => { if (!sigue()) throw new Cortado(); if (mal) throw mal; };
  lienzo.width = ancho; lienzo.height = alto; const x = lienzo.getContext('2d', { alpha: false }), escribir = crearPlantilla(x, ancho, alto, datos);
  try {
    enc = new VideoEncoder({ error: (err) => (mal = err), output(ch, meta) {
      const d = meta?.decoderConfig; if (d?.description) { video.desc = bytes(d.description); video.color = d.colorSpace?.toJSON?.() ?? d.colorSpace; }
      video.m.push({ datos: copiar(ch), dura: 1000, pts: Math.round(ch.timestamp * fps / 1e6) * 1000, clave: ch.type === 'key' });
    } }); enc.configure(c);
    const fuente = film.empezar(ancho, alto);
    for (let i = 0; i < total; i++) {
      seguir(); const o = film.cuadro(i * 1000 / fps, 1000 / fps); x.drawImage(fuente, 0, 0, ancho, alto); escribir(o);
      const f = new VideoFrame(lienzo, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); avance((i + 1) / total);
      await turno(); const desde = performance.now(); while (enc.encodeQueueSize > 6) { seguir(); if (performance.now() - desde > 15e3) throw new Error('no avanza'); await new Promise((ok) => setTimeout(ok, 2)); }
    }
    await enc.flush(); seguir(); if (!video.desc || video.m.length !== total) throw new Error('incompleto');
    const onda = await film.sonido(total / fps); seguir(); const audio = onda && await comprimirAudio(onda, 48000); seguir();
    return { archivo: empaquetar(video, audio), ancho, alto, fps, conSonido: !!audio };
  } finally { try { if (enc.state !== 'closed') enc.close(); } catch {} film.terminar(); }
}
