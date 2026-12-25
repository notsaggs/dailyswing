// Sonidos sintetizados: no hay archivos de audio.
let ctx, salida, viento, tono, activo = true, cinta = null; // cinta: mientras se hace un video, los sonidos se anotan en vez de oírse
try { activo = localStorage.getItem('colgado:sonido') !== 'no'; } catch {}

export const estaActivo = () => activo;
export function alternar() {
  activo = !activo;
  try { localStorage.setItem('colgado:sonido', activo ? 'si' : 'no'); } catch {}
  if (salida) salida.gain.setTargetAtTime(activo ? 0.55 : 0, ctx.currentTime, 0.03);
  return activo;
}
export function despertar() {
  if (ctx) { ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ctx = new A(); ({ salida, viento, tono } = montar(ctx, activo ? 0.55 : 0));
}
function montar(ctx, volumen) {
  const salida = ctx.createGain(), tono = ctx.createBiquadFilter(), viento = ctx.createGain(); salida.gain.value = volumen; salida.connect(ctx.destination);
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true;
  tono.type = 'lowpass'; tono.Q.value = 0.3; tono.frequency.value = 220;
  viento.gain.value = 0;
  s.connect(tono).connect(viento).connect(salida); s.start(); return { salida, viento, tono };
}
// El viento acompaña solo cuando vas muy rápido, y suave. nivelViento lo ajusta el jugador (0 a 1)
let nivelViento = 0.5, tMuestra;
try { const g = localStorage.getItem('colgado:viento'); if (g !== null && g >= 0 && g <= 1) nivelViento = Number(g); } catch {}
export const volumenViento = () => nivelViento;
export function ponerViento(n) {
  nivelViento = n; soplar(54); clearTimeout(tMuestra); tMuestra = setTimeout(() => soplar(0), 700); // se oye un momento, para elegirlo
  try { localStorage.setItem('colgado:viento', n); } catch {}
}
const fuerza = (v) => Math.max(0, Math.min(1, (v - 41) / 15));
export function soplar(v) {
  if (cinta) return cinta.viento.push([cinta.hora(), v]); if (!ctx) return;
  clearTimeout(tMuestra); const k = fuerza(v); // lo normal son unos 44 m/s: ahí apenas asoma, y crece en los picos
  ventear(viento, tono, k, v, ctx.currentTime);
}
function ventear(viento, tono, k, v, t) { viento.gain.setTargetAtTime(k * k * 0.68 * nivelViento, t, v ? 0.25 : 0.08); tono.frequency.setTargetAtTime(300 + k * 700, t, 0.25); }
function nota(...n) { if (cinta) cinta.notas.push([cinta.hora(), n]); else if (ctx) emitir(ctx, salida, ctx.currentTime, ...n); }
function emitir(ctx, salida, ahora, f0, f1, dur, vol, tipo = 'triangle', demora = 0) {
  const t = ahora + demora, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(salida); o.start(t); o.stop(t + dur + 0.02);
}
const ESCALA = [392, 440, 523, 587, 659, 784, 880];
export const tocar = {
  engancha() { nota(900, 240, 0.09, 0.3, 'square'); nota(180, 260, 0.2, 0.3); },
  nada() { nota(190, 120, 0.09, 0.16); },
  suelta() { nota(300, 480, 0.12, 0.13, 'sine'); },
  justo() { nota(480, 1150, 0.2, 0.3, 'sine'); nota(720, 1700, 0.24, 0.13, 'sine', 0.03); },
  dash() { nota(260, 1300, 0.16, 0.3, 'sawtooth'); nota(900, 200, 0.28, 0.2, 'sine', 0.05); },
  salta() { nota(210, 400, 0.13, 0.2); },
  golpe() { nota(130, 45, 0.18, 0.5); },
  explota(k = 1) { nota(1400, 90, 0.22, 0.3 * k, 'sawtooth'); nota(150, 32, 0.6, 0.6 * k, 'square', 0.03); nota(70, 28, 0.8, 0.6 * k, 'sine', 0.05); }, // k: más bajo si fue lejos
  porrazo() { nota(170, 40, 0.26, 0.6); nota(620, 90, 0.12, 0.3, 'square'); },
  rebota() { nota(190, 620, 0.16, 0.4, 'sine'); nota(330, 940, 0.2, 0.2, 'triangle', 0.05); },
  revienta() { nota(1500, 160, 0.07, 0.45, 'square'); nota(260, 60, 0.18, 0.35); },
  turbo() { nota(180, 1600, 0.3, 0.32, 'sawtooth'); nota(660, 1320, 0.34, 0.2, 'sine', 0.06); nota(990, 1980, 0.3, 0.12, 'sine', 0.12); },
  corriente() { nota(240, 760, 0.45, 0.22, 'sawtooth'); nota(480, 1100, 0.5, 0.1, 'sine', 0.05); },
  caida() { nota(420, 70, 0.5, 0.28); },
  aro(i) { const f = ESCALA[i % 7]; nota(f, f, 0.4, 0.28); nota(f * 1.5, f * 1.5, 0.5, 0.16, 'sine', 0.06); },
  meta() { [523, 659, 784, 1047].forEach((f, i) => nota(f, f, 0.8, 0.24, 'triangle', i * 0.09)); },
};

// Para el video: anota lo que suena, con la hora que diga el que filma, y después lo pasa a una onda
export function grabar(hora) { cinta = { hora, notas: [], viento: [] }; return cinta; }
export function dejarDeGrabar() { cinta = null; }
export async function revelar(c, dura, tasa) {
  const A = window.OfflineAudioContext; if (!A) return null;
  const ctx = new A(1, Math.ceil(dura * tasa), tasa), { salida, viento, tono } = montar(ctx, 0.55);
  let k0 = -1; for (const [t, v] of c.viento) { const k = Math.round(fuerza(v) * 50) / 50; if (k === k0 && v) continue; k0 = k; ventear(viento, tono, k, v, t); }
  for (const [t, n] of c.notas) emitir(ctx, salida, t, ...n);
  const onda = (await ctx.startRendering()).getChannelData(0); let pico = 0; for (const x of onda) pico = Math.max(pico, Math.abs(x));
  const g = pico > 0 ? Math.min(2.5, 0.85 / pico) : 1; for (let i = 0; i < onda.length; i++) onda[i] *= g; return onda; // parejo, para que se oiga bien en el teléfono
}
