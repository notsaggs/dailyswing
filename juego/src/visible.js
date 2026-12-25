// Dibuja solo lo que se ve. En cada cuadro se descarta lo que queda fuera de la cámara o tapado por completo por una casa.
// La prueba es exacta hacia el lado seguro: si una punta puede verse, se dibuja. Por eso nada aparece de golpe.
// Las sombras van aparte, en la capa 1, porque algo tapado igual puede dar sombra sobre algo visible.
import * as THREE from 'three';

// Un solo material para dar sombra: si cambiara entre mallas sueltas y repetidas, three.js volvería a elegir su programa en cada cuadro
const matSombra = new THREE.MeshDepthMaterial(), SOLTURA = 12; // metros que puede moverse la luz sin volver a elegir qué da sombra
const TAPAN = 24; // cuántas casas, las que más ocupan en pantalla, se usan para tapar
export const PARTES_CASA = 7; // cuatro paredes, techo, base y cuerpo

export function crearVisibles(esc, casas) {
  const grupos = new Map(), mallas = [], nuevos = [], uLim = { value: 1e4 }, uVe = { value: new THREE.Vector3() };
  const caja = new THREE.Box3(), suma = new THREE.Matrix4();
  // Nada de esto se mueve: no hace falta recalcular su posición en cada cuadro
  const vistos = new THREE.Group(), sombras = new THREE.Group(); esc.add(vistos, sombras); vistos.updateMatrixWorld = sombras.updateMatrixWorld = () => {};
  let lista = null, porCasa, sueltos, orden, estados, puestos, espera = 0, nivel = 2;

  const malla = (geo, mat, n, conColor, extra, recibe) => {
    if (extra) { geo = geo.clone(); for (const k in extra) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * extra[k].k), extra[k].k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); } }
    const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = recibe; m.count = 0; m.visible = false;
    if (conColor) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    m.datos = [m.instanceMatrix, m.instanceColor, ...Object.values(geo.attributes).filter((a) => a.isInstancedBufferAttribute)].filter(Boolean); mallas.push(m); vistos.add(m); return m;
  };
  // Lo chico y lejano se achica hasta desaparecer, en vez de cortarse
  const achicar = (mat) => {
    if (mat.userData.achica) return; mat.userData.achica = true; const antes = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
    mat.onBeforeCompile = (s, r) => { antes?.(s, r); s.uniforms.uLim = uLim; s.uniforms.uVe = uVe; s.vertexShader = 'uniform float uLim; uniform vec3 uVe;\n' + s.vertexShader.replace('#include <project_vertex>', 'transformed *= 1. - smoothstep(uLim * .72, uLim, distance(instanceMatrix[3].xyz, uVe));\n#include <project_vertex>'); };
    mat.customProgramCacheKey = () => (antes || '') + 'achica';
  };

  // detalle: 0 siempre, 1 hasta cierta distancia, 2 además solo en gráficos medios y altos. lejana: versión liviana para más de 80 m y para las sombras
  function sumar(geo, mat, cosas, { proyecta = true, recibe = true, detalle = 0, lejana = null, aire = 0.1, extra = null } = {}) {
    if (!cosas.length) return;
    if (detalle) achicar(mat); geo.computeBoundingBox();
    const col = new THREE.Color(), conColor = cosas.some((c) => c.c), l = { detalle, A: malla(geo, mat, cosas.length, conColor, extra, recibe), B: lejana && malla(lejana, mat, cosas.length, conColor, extra, recibe) };
    const porGrupo = new Map(); cosas.forEach((c, i) => { c.i = i; const k = c.g; if (!porGrupo.has(k)) porGrupo.set(k, []); porGrupo.get(k).push(c); });
    for (const [k, cs] of porGrupo) {
      let g = grupos.get(k); if (!g) grupos.set(k, g = { k, caja: new THREE.Box3(), partes: [] });
      const m = new Float32Array(cs.length * 16), c = conColor && new Float32Array(cs.length * 3), x = extra && Object.fromEntries(Object.entries(extra).map(([n, e]) => [n, new Float32Array(cs.length * e.k)]));
      cs.forEach((o, i) => { o.m.toArray(m, i * 16); if (c) col.set(o.c || '#ffffff').toArray(c, i * 3); if (x) for (const n in x) x[n].set(extra[n].datos.subarray(o.i * extra[n].k, (o.i + 1) * extra[n].k), i * extra[n].k); g.caja.union(caja.copy(geo.boundingBox).applyMatrix4(o.m).expandByScalar(aire)); });
      g.partes.push({ l, m, c, x, n: cs.length });
    }
    if (proyecta) {
      const g = lejana || geo, s = new THREE.InstancedMesh(g, mat, cosas.length), m = new Float32Array(cosas.length * 16), e = new Float32Array(cosas.length * 4), b = new THREE.Sphere(); if (!g.boundingSphere) g.computeBoundingSphere();
      cosas.forEach((c, i) => { c.m.toArray(m, i * 16); b.copy(g.boundingSphere).applyMatrix4(c.m); e.set([b.center.x, b.center.y, b.center.z, b.radius], i * 4); });
      s.customDepthMaterial = matSombra; s.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s.frustumCulled = false; s.castShadow = true; s.layers.set(1); s.count = 0; s.visible = false; sombras.add(s); proyectan.push({ s, m, e });
    }
  }
  // ---------- Lo que se mueve: trampas, globos y adornos grandes ----------
  // Cada uno es un grupo suelto. Se guarda la caja que ocupa en todo su recorrido, así que nunca se descarta algo que podría verse.
  // Si no se ve pero le da la luz de cerca, queda solo para dar sombra. mover: lo pone como está en el instante t; cada: segundos entre muestras.
  // vivos: piezas que además reaccionan a algo que no depende del reloj
  const aparte = [], otra = new THREE.Box3(), LISTO = THREE.Group.prototype.updateMatrixWorld;
  function sumarGrupo(g, { mover = null, cada = 1, muestras = 24, margen = 0.5, lejos = Infinity, vivos = [] } = {}) {
    const b = new THREE.Box3(), partes = []; g.traverse((o) => { o.updateMatrix(); partes.push({ o, m: mover && o.matrix.clone(), quieto: !vivos.includes(o) }); });
    for (let i = 0; i < (mover ? muestras : 1); i++) {
      mover?.(i * cada); g.updateMatrixWorld(true); b.union(otra.setFromObject(g)); if (mover) for (const p of partes) if (p.quieto && !p.m.equals(p.o.matrix)) p.quieto = false;
    }
    for (const p of partes) if (p.quieto) p.o.matrixAutoUpdate = false; // lo que nunca se mueve no se vuelve a calcular
    const mallas = partes.filter((p) => p.o.isMesh).map((p) => p.o); b.expandByScalar(margen);
    g.updateMatrixWorld = () => {}; // se calcula en juntar, una sola vez y solo si se ve
    const q = { g, caja: b, mallas, lejos, modo: 1, ve: false, luz: false, r: b.getSize(uVe.value.clone()).length() / 2, c: b.getCenter(uVe.value.clone()) }; aparte.push(q); return q;
  }
  const enLuz = ({ c, r }, luz) => { const s = luz.shadow.camera, p = luz.position; ejes(luz); const u = (c.x - p.x) * lx.x + (c.y - p.y) * lx.y + (c.z - p.z) * lx.z, v = (c.x - p.x) * ly.x + (c.y - p.y) * ly.y + (c.z - p.z) * ly.z, w = (p.x - c.x) * lz.x + (p.y - c.y) * lz.y + (p.z - c.z) * lz.z; return u > s.left - r && u < s.right + r && v > s.bottom - r && v < s.top + r && w > s.near - r && w < s.far + r; };
  // Va después de calcular. ve: se dibuja; luz: puede dar sombra. La capa cambia solo cuando hace falta
  function apartar(luz) {
    for (const q of aparte) {
      const { g } = q, cerca = !g.userData.oculto && (q.lejos === Infinity || Math.hypot(g.position.x - cx, g.position.y - cy, g.position.z - cz) < q.lejos);
      q.ve = cerca && enVista(q.caja) && !tapado(q, null); q.luz = cerca && sombras.visible && enLuz(q, luz); g.visible = q.ve || q.luz;
      const modo = q.ve ? 1 : 2; if (g.visible && modo !== q.modo) { q.modo = modo; for (const m of q.mallas) m.layers.set(modo - 1); }
    }
  }
  // Las piezas iguales de esos grupos se dibujan todas juntas, con una sola orden a la placa. La pieza original queda solo para saber dónde va
  const tandas = [], copias = new Map(), repe = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; return m; };
  function agrupar() {
    const iguales = new Map();
    for (const q of aparte) for (const o of q.mallas) {
      const m = o.material; if (!(m.isMeshLambertMaterial || m.isMeshBasicMaterial) || m.transparent || Object.hasOwn(m, 'onBeforeCompile') || o.renderOrder || !o.frustumCulled) continue;
      const k = [o.geometry.id, m.id, o.castShadow, o.receiveShadow].join(); if (!iguales.has(k)) iguales.set(k, []); iguales.get(k).push({ o, q });
    }
    for (const l of iguales.values()) {
      if (l.length < 2) continue; const { geometry, material, castShadow, receiveShadow } = l[0].o; if (!copias.has(material)) copias.set(material, material.clone()); const mat = copias.get(material);
      const a = repe(geometry, mat, l.length), s = castShadow ? repe(geometry, mat, l.length) : null; a.receiveShadow = receiveShadow; vistos.add(a); if (s) { s.customDepthMaterial = matSombra; s.castShadow = true; s.layers.set(1); sombras.add(s); }
      tandas.push({ l, a, s }); for (const { o, q } of l) { q.mallas.splice(q.mallas.indexOf(o), 1); o.layers.disableAll(); o.material = null; }
    }
  }
  const puesta = (o, g) => { for (; o !== g; o = o.parent) if (!o.visible) return false; return true; };
  const poner = (m, i, e) => { const a = m.instanceMatrix.array; let k = i * 16, cambio = false; for (let j = 0; j < 16; j++, k++) { const v = Math.fround(e[j]); if (a[k] !== v) { a[k] = v; cambio = true; } } return cambio; };
  const cerrarTanda = (m, n, cambio) => { m.count = n; m.visible = n > 0; if (cambio) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; } };
  // Va al final, con todo ya en su lugar
  function juntar() {
    for (const { g } of aparte) if (g.visible) LISTO.call(g, false);
    for (const { l, a, s } of tandas) {
      let n = 0, k = 0, cn = false, ck = false;
      for (const { o, q } of l) { if (!q.g.visible || !puesta(o, q.g)) continue; const e = o.matrixWorld.elements; if (q.ve) cn = poner(a, n++, e) || cn; if (s && q.luz) ck = poner(s, k++, e) || ck; }
      cerrarTanda(a, n, cn); if (s) cerrarTanda(s, k, ck);
    }
  }

  // Elige lo que cae dentro de la luz, con un margen, y no vuelve a hacerlo hasta que la luz se corre más que ese margen
  const proyectan = [], centro = new THREE.Vector3(), lx = new THREE.Vector3(), ly = new THREE.Vector3(), lz = new THREE.Vector3(); let elegidas = false;
  const ejes = (luz) => { lz.copy(luz.position).sub(luz.target.position).normalize(); lx.set(0, 1, 0).cross(lz).normalize(); ly.crossVectors(lz, lx); };
  function sombrear(luz) {
    if (!sombras.visible) { elegidas = false; return; } const foco = luz.target.position; if (elegidas && foco.distanceTo(centro) < SOLTURA) return; elegidas = true; centro.copy(foco);
    const c = luz.shadow.camera, p = luz.position; ejes(luz);
    const px = p.dot(lx), py = p.dot(ly), pz = p.dot(lz);
    for (const { s, m, e } of proyectan) {
      let n = 0; const a = s.instanceMatrix.array;
      for (let i = 0, k = 0; k < e.length; i++, k += 4) {
        const x = e[k], y = e[k + 1], z = e[k + 2], r = e[k + 3] + SOLTURA + 1, u = x * lx.x + y * lx.y + z * lx.z - px, v = x * ly.x + y * ly.y + z * ly.z - py, w = pz - (x * lz.x + y * lz.y + z * lz.z);
        if (u < c.left - r || u > c.right + r || v < c.bottom - r || v > c.top + r || w < c.near - r || w > c.far + r) continue;
        const d = n * 16, o = i * 16; for (let j = 0; j < 16; j++) a[d + j] = m[o + j]; n++;
      }
      s.count = n; s.visible = n > 0; if (n) { s.instanceMatrix.clearUpdateRanges(); s.instanceMatrix.addUpdateRange(0, n * 16); s.instanceMatrix.needsUpdate = true; }
    }
  }

  function cerrar() {
    const G = [...grupos.values()], de = (g) => (typeof g.k === 'number' ? Math.floor(g.k / PARTES_CASA) : -1); lista = G; G.forEach((g, i) => { g.i = i; });
    porCasa = casas.map((c, i) => { const gs = G.filter((g) => de(g) === i), b = new THREE.Box3(); gs.forEach((g) => b.union(g.caja)); return { c, gs, caja: b, d: 0, a: new Float32Array([c.x - c.hx + 0.04, c.y - c.hy + 0.04, c.z - c.hz + 0.04, c.x + c.hx - 0.04, c.y + c.hy - 0.04, c.z + c.hz - 0.04]) }; });
    sueltos = G.filter((g) => de(g) < 0); orden = [...porCasa]; estados = new Uint8Array(G.length); puestos = new Uint8Array(G.length).fill(255);
  }

  const planos = new Float32Array(24), tapas = [], frustum = new THREE.Frustum(); let cx = 0, cy = 0, cz = 0;
  const enVista = (b, margen = 0) => {
    for (let i = 0; i < 24; i += 4) { const a = planos[i], e = planos[i + 1], c = planos[i + 2]; if (a * (a > 0 ? b.max.x : b.min.x) + e * (e > 0 ? b.max.y : b.min.y) + c * (c > 0 ? b.max.z : b.min.z) + planos[i + 3] < -margen) return false; }
    return true;
  };
  // ¿El tramo de la cámara a este punto atraviesa la caja antes de llegar?
  const cruza = (a, x, y, z) => {
    let t0 = 0, t1 = 0.999, d = x - cx, p, q;
    if (d > 1e-6 || d < -1e-6) { p = (a[0] - cx) / d; q = (a[3] - cx) / d; if (p > q) { const s = p; p = q; q = s; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false; } else if (cx < a[0] || cx > a[3]) return false;
    d = y - cy; if (d > 1e-6 || d < -1e-6) { p = (a[1] - cy) / d; q = (a[4] - cy) / d; if (p > q) { const s = p; p = q; q = s; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false; } else if (cy < a[1] || cy > a[4]) return false;
    d = z - cz; if (d > 1e-6 || d < -1e-6) { p = (a[2] - cz) / d; q = (a[5] - cz) / d; if (p > q) { const s = p; p = q; q = s; } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false; } else if (cz < a[2] || cz > a[5]) return false;
    return true;
  };
  // Una caja convexa tapa a otra si tapa sus ocho puntas: es lo mismo que llamar a cruza con cada una, pero con solo dos cuentas por eje.
  // En cada eje, el tramo empieza a atravesar en p y termina en q; tiene que haber empezado en los tres antes de terminar en ninguno
  const PQ = new Float64Array(6);
  const eje = (n, desde, a0, a1, m, M) => { // guarda el peor comienzo y el peor final entre las dos puntas
    let P = 0, Q = 0.999;
    for (let k = 0; k < 2; k++) {
      const d = (k ? M : m) - desde; if (d <= 1e-6 && d >= -1e-6) { if (desde < a0 || desde > a1) return false; continue; }
      let p = (a0 - desde) / d, q = (a1 - desde) / d; if (p > q) { const s = p; p = q; q = s; } if (p > 0.999 || q < 0 || p > q) return false; if (p > P) P = p; if (q < Q) Q = q;
    }
    PQ[n] = P; PQ[n + 1] = Q; return true;
  };
  const tapa = (a, b) => { const m = b.min, M = b.max; return eje(0, cx, a[0], a[3], m.x, M.x) && eje(2, cy, a[1], a[4], m.y, M.y) && eje(4, cz, a[2], a[5], m.z, M.z) && PQ[0] <= PQ[3] && PQ[0] <= PQ[5] && PQ[2] <= PQ[1] && PQ[2] <= PQ[5] && PQ[4] <= PQ[1] && PQ[4] <= PQ[3]; };
  // q recuerda qué casa lo tapaba en el cuadro anterior: casi siempre sigue siendo la misma
  const tapado = (q, propia) => {
    const b = q.caja; if (propia && tapa(propia, b)) return true; if (q.tapa?.sirve && tapa(q.tapa.a, b)) return true;
    const x = (b.min.x + b.max.x) / 2, y = (b.min.y + b.max.y) / 2, z = (b.min.z + b.max.z) / 2; // sin tapar el centro no puede tapar el resto
    for (let i = 0; i < tapas.length; i++) { const t = tapas[i]; if (t.a !== propia && cruza(t.a, x, y, z) && tapa(t.a, b)) { q.tapa = t; return true; } } return false;
  };

  // 1 cerca, 2 lejos (versión liviana), 3 demasiado lejos para lo chico
  const estado = (g) => { const b = g.caja, x = Math.max(b.min.x - cx, 0, cx - b.max.x), y = Math.max(b.min.y - cy, 0, cy - b.max.y), z = Math.max(b.min.z - cz, 0, cz - b.max.z), d = x * x + y * y + z * z; return d > uLim.value ** 2 ? 3 : d > 6400 ? 2 : 1; };

  function calcular(cam, entero = false) { // entero: sin descartar nada, para comparar en las pruebas
    if (!lista) cerrar();
    cx = cam.position.x; cy = cam.position.y; cz = cam.position.z; uVe.value.copy(cam.position);
    frustum.setFromProjectionMatrix(suma.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); frustum.planes.forEach((p, i) => { planos[i * 4] = p.normal.x; planos[i * 4 + 1] = p.normal.y; planos[i * 4 + 2] = p.normal.z; planos[i * 4 + 3] = p.constant; });
    tapas.length = 0;
    for (const h of porCasa) {
      const c = h.c; h.d = Math.hypot(c.x - cx, c.y - cy, c.z - cz); h.ve = enVista(h.caja); h.peso = 0; h.sirve = false; if (!h.ve) continue;
      const a = h.a, cerca = Math.max(a[0] - cx, cx - a[3], a[1] - cy, cy - a[4], a[2] - cz, cz - a[5]); if (cerca < 0.7) continue; h.sirve = true; // pegada a la cámara no tapa: podría estar recortada
      h.peso = (c.hx + c.hz) * c.hy / (h.d * h.d); let i = tapas.length; while (i > 0 && tapas[i - 1].peso < h.peso) i--; if (i < TAPAN) { tapas.splice(i, 0, h); if (tapas.length > TAPAN) tapas.pop(); }
    }
    // Lo que aparece se agrega en el mismo cuadro. Lo que deja de verse se quita de a tandas: dibujarlo un instante más no molesta y ahorra copias
    let sobra = false, todo = puestos[0] === 255; nuevos.length = 0; const poner = (g, v) => { estados[g.i] = v; const a = puestos[g.i]; if (a !== v) { if (a === 0) nuevos.push(g); else sobra = true; } };
    if (entero) { for (const h of porCasa) h.ve = true; for (const g of lista) estados[g.i] = estado(g); espera = 0; return copiar(); }
    for (const h of porCasa) { const no = !h.ve || tapado(h, null); for (const g of h.gs) poner(g, no || !enVista(g.caja) || tapado(g, h.a) ? 0 : estado(g)); }
    for (const g of sueltos) poner(g, !enVista(g.caja) || tapado(g, null) ? 0 : estado(g));
    if (todo || sobra && ++espera > 15) { espera = 0; copiar(); } else if (nuevos.length) { for (const m of mallas) m.antes = m.count; for (const g of nuevos) { puestos[g.i] = estados[g.i]; agregar(g, estados[g.i]); } for (const m of mallas) if (m.count > m.antes) subir(m, m.antes); }
  }
  function copiar() {
    for (const m of mallas) m.count = 0;
    orden.sort((a, b) => a.d - b.d); // de cerca a lejos: lo tapado se descarta antes de pintarlo
    // Se suma lo que está por entrar en cuadro, así al girar la vista no hay que volver a copiar en cada paso
    const sumarUno = (g, borde) => { let v = estados[g.i]; if (!v && borde && !enVista(g.caja) && enVista(g.caja, 14)) v = estado(g); puestos[g.i] = v; if (v) agregar(g, v); };
    for (const h of orden) { const borde = h.ve || enVista(h.caja, 14); for (const g of h.gs) sumarUno(g, borde); } for (const g of sueltos) sumarUno(g, true);
    for (const m of mallas) subir(m, 0);
  }
  // Manda a la placa solo las copias nuevas
  function subir(m, desde) {
    m.visible = m.count > 0; if (!m.visible) return;
    for (const a of m.datos) { if (!desde) a.clearUpdateRanges(); a.addUpdateRange(desde * a.itemSize, (m.count - desde) * a.itemSize); a.needsUpdate = true; }
  }
  function agregar(g, v) {
    for (const p of g.partes) {
      const l = p.l; if (l.detalle && (v === 3 || l.detalle === 2 && nivel === 0)) continue;
      const m = v > 1 && l.B ? l.B : l.A, n = m.count; m.instanceMatrix.array.set(p.m, n * 16); if (p.c) m.instanceColor.array.set(p.c, n * 3);
      if (p.x) for (const k in p.x) { const a = m.geometry.attributes[k]; a.array.set(p.x[k], n * a.itemSize); }
      m.count = n + p.n;
    }
  }
  return { sombras, aparte, sumar, sumarGrupo, agrupar, apartar, juntar, calcular, sombrear, nivel(n, limite) { nivel = n; uLim.value = limite; sombras.visible = n > 0; elegidas = false; puestos?.fill(255); }, cuenta: () => [estados.filter((x) => x).length, estados.length] };
}
