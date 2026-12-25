// Arma un archivo MP4 con el video H.264 y el audio que entrega el navegador ya comprimidos.
// El índice va adelante, así empieza a verse sin bajarlo entero.
const u8 = (...n) => Uint8Array.from(n), u16 = (n) => u8(n >> 8 & 255, n & 255), u32 = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
const letras = (t) => Uint8Array.from(t, (c) => c.charCodeAt(0)), nada = (n) => new Uint8Array(n);
const unir = (l) => { const r = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
const caja = (tipo, ...dentro) => { const d = unir(dentro); return unir([u32(d.length + 8), letras(tipo), d]); };
const llena = (tipo, version, marcas, ...dentro) => caja(tipo, u8(version, marcas >> 16 & 255, marcas >> 8 & 255, marcas & 255), ...dentro);
const lista = (v) => { const b = new Uint8Array(v.length * 4), d = new DataView(b.buffer); v.forEach((n, i) => d.setInt32(i * 4, n)); return b; }; // de a 32 bits
const repetidos = (v) => { const r = []; for (const n of v) if (r.length && r[r.length - 1] === n) r[r.length - 2]++; else r.push(1, n); return r; }; // [cuántos, valor, ...]
const MATRIZ = lista([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000]), ESCALA = 1000;

const COLOR = { p: { bt709: 1, bt470bg: 5, smpte170m: 6 }, t: { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, m: { bt709: 1, bt470bg: 5, smpte170m: 6 } };
function entradaVideo(v) {
  const c = v.color, nclx = c?.matrix ? caja('colr', letras('nclx'), u16(COLOR.p[c.primaries] ?? 2), u16(COLOR.t[c.transfer] ?? 2), u16(COLOR.m[c.matrix] ?? 2), u8(c.fullRange ? 128 : 0)) : nada(0);
  return caja('avc1', nada(6), u16(1), nada(16), u16(v.ancho), u16(v.alto), u32(0x480000), u32(0x480000), nada(4), u16(1), nada(32), u16(24), u16(0xffff), caja('avcC', v.desc), nclx);
}
function entradaAudio(a) {
  const base = [nada(6), u16(1), nada(8), u16(a.canales), u16(16), nada(4), u32(a.tasa * 65536)];
  if (a.tipo === 'opus') { // el encabezado de Opus viene con los números al revés
    const d = a.desc?.length >= 19 ? new DataView(a.desc.buffer, a.desc.byteOffset, a.desc.length) : null;
    return caja('Opus', ...base, caja('dOps', u8(0, a.canales), u16(d ? d.getUint16(10, true) : 312), u32(a.tasa), u16(0), u8(0)));
  }
  const parte = (id, ...x) => { const d = unir(x); return unir([u8(id, 128, 128, 128, d.length), d]); };
  return caja('mp4a', ...base, llena('esds', 0, 0, parte(3, u16(0), u8(0), parte(4, u8(0x40, 0x15, 0, 0, 0), u32(a.bits), u32(a.bits), parte(5, a.desc)), parte(6, u8(2)))));
}

function pista(p, id, inicios) {
  const { m, tasa, grupos } = p, largo = m.reduce((s, x) => s + x.dura, 0), dura = Math.round(largo / tasa * ESCALA), v = p.video;
  // Si algunos cuadros se guardan en otro orden, cada uno lleva cuánto después se muestra
  let t = 0, atraso = 0; const dts = m.map((x) => { const d = t; t += x.dura; atraso = Math.max(atraso, d - x.pts); return d; }), corre = m.map((x, i) => x.pts + atraso - dts[i]), mezclado = corre.some(Boolean);
  const claves = m.flatMap((x, i) => (x.clave ? [i + 1] : [])), porGrupo = []; grupos.forEach((n, i) => { if (i === 0 || n !== grupos[i - 1]) porGrupo.push(i + 1, n, 1); }); const pares = repetidos(m.map((x) => x.dura));
  return caja('trak',
    llena('tkhd', 0, 3, nada(8), u32(id), nada(4), u32(dura), nada(8), u16(0), u16(0), u16(v ? 0 : 0x100), nada(2), MATRIZ, u32(v ? v.ancho * 65536 : 0), u32(v ? v.alto * 65536 : 0)),
    atraso ? caja('edts', llena('elst', 0, 0, lista([1, dura, atraso]), u16(1), u16(0))) : nada(0),
    caja('mdia',
      llena('mdhd', 0, 0, nada(8), u32(tasa), u32(largo), u16(0x55c4), nada(2)), llena('hdlr', 0, 0, nada(4), letras(v ? 'vide' : 'soun'), nada(12), letras(v ? 'Video\0' : 'Audio\0')),
      caja('minf', v ? llena('vmhd', 0, 1, nada(8)) : llena('smhd', 0, 0, nada(4)), caja('dinf', llena('dref', 0, 0, u32(1), llena('url ', 0, 1))),
        caja('stbl', llena('stsd', 0, 0, u32(1), v ? entradaVideo(v) : entradaAudio(p.audio)),
          llena('stts', 0, 0, u32(pares.length / 2), lista(pares)),
          mezclado ? llena('ctts', 0, 0, u32(m.length), lista(corre.flatMap((n) => [1, n]))) : nada(0),
          v ? llena('stss', 0, 0, u32(claves.length), lista(claves)) : nada(0),
          llena('stsc', 0, 0, u32(porGrupo.length / 3), lista(porGrupo)), llena('stsz', 0, 0, u32(0), u32(m.length), lista(m.map((x) => x.datos.length))), llena('stco', 0, 0, u32(inicios.length), lista(inicios))))));
}

// video: { ancho, alto, tasa, desc, color, m }. audio: { tipo, canales, tasa, bits, desc, m } o nada.
// m: lo comprimido, en el orden en que salió: { datos, dura, pts, clave }, con los tiempos en unidades de 1/tasa
export function empaquetar(video, audio) {
  const pistas = [{ video, m: video.m, tasa: video.tasa }]; if (audio?.m.length) pistas.push({ audio, m: audio.m, tasa: audio.tasa });
  // Medio segundo de video, medio de audio, y así
  const cuerpo = [], orden = []; for (const p of pistas) { p.i = 0; p.t = 0; p.grupos = []; }
  for (let hasta = 0.5; pistas.some((p) => p.i < p.m.length); hasta += 0.5) for (const p of pistas) {
    let n = 0; while (p.i < p.m.length && p.t / p.tasa < hasta) { cuerpo.push(p.m[p.i].datos); p.t += p.m[p.i++].dura; n++; } if (n) { p.grupos.push(n); orden.push([p, n, p.i - n]); }
  }
  const indice = (base) => {
    const inicios = new Map(pistas.map((p) => [p, []])); let en = base; for (const [p, n, i] of orden) { inicios.get(p).push(en); for (let k = i; k < i + n; k++) en += p.m[k].datos.length; }
    const dura = Math.max(...pistas.map((p) => p.t / p.tasa));
    return caja('moov', llena('mvhd', 0, 0, nada(8), u32(ESCALA), u32(Math.round(dura * ESCALA)), u32(0x10000), u16(0x100), nada(10), MATRIZ, nada(24), u32(pistas.length + 1)), ...pistas.map((p, i) => pista(p, i + 1, inicios.get(p))));
  };
  const tipo = caja('ftyp', letras('isom'), u32(512), letras('isomiso2avc1mp41')), peso = cuerpo.reduce((s, x) => s + x.length, 0);
  return new Blob([tipo, indice(tipo.length + indice(0).length + 8), u32(peso + 8), letras('mdat'), ...cuerpo], { type: 'video/mp4' });
}
