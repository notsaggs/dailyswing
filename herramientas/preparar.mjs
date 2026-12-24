// Prepara lo que descarga el navegador: una copia de Three.js con solo lo que usa el juego, y la lista de archivos que conviene pedir de entrada.
// Hace falta correrlo al usar algo nuevo de Three.js o al agregar un módulo: npm run preparar
// Con --revisar no escribe nada: falla si quedó algo sin actualizar.
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const raiz = fileURLToPath(new URL('..', import.meta.url)), revisar = process.argv.includes('--revisar'), src = raiz + 'juego/src/', vendor = raiz + 'juego/vendor/';
const modulos = readdirSync(src).filter((f) => f.endsWith('.js')), texto = Object.fromEntries(modulos.map((f) => [f, readFileSync(src + f, 'utf8')]));
const usa = [...new Set(Object.values(texto).flatMap((t) => [...t.matchAll(/\bTHREE\.([A-Za-z]\w*)/g)].map((m) => m[1])))].sort();
const { outputFiles: [salida] } = await build({
  stdin: { contents: `export { ${usa.join(', ')} } from 'three';\nexport { mergeGeometries } from './BufferGeometryUtils.js';`, resolveDir: raiz + 'herramientas/three' },
  alias: { three: raiz + 'herramientas/three/three.module.js' }, bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'inline', write: false,
}), contents = Buffer.from(salida.text.replaceAll('\r\n', '\n')); // igual en Windows y en Linux
const nombre = `three-${createHash('sha256').update(contents).digest('hex').slice(0, 8)}.js`; // con la huella en el nombre, el navegador puede guardarlo para siempre

// Lo que hace falta para el primer cuadro: todo lo que main.js importa, de forma directa o no
const pedidos = new Set(), seguir = (f) => { if (pedidos.has(f)) return; pedidos.add(f); for (const m of texto[f].matchAll(/^import .*?'\.\/([\w-]+\.js)'/gm)) seguir(m[1]); }; seguir('main.js');
const pagina = raiz + 'juego/index.html', antes = readFileSync(pagina, 'utf8'), fin = antes.includes('\r\n') ? '\r\n' : '\n';
const bloque = [`<script type="importmap">{"imports":{"three":"./vendor/${nombre}"}}</script>`, ...[`vendor/${nombre}`, ...[...pedidos].map((f) => 'src/' + f)].map((f) => `<link rel="modulepreload" href="${f}">`)].join(fin) + fin;
const despues = antes.replace(/<script type="importmap">[^\n]*\n(?:<link rel="modulepreload"[^\n]*\n)*/, () => bloque);
const viejos = readdirSync(vendor).filter((f) => /^three-\w+\.js$/.test(f) && f !== nombre), falta = despues !== antes || viejos.length || !readdirSync(vendor).includes(nombre);
if (revisar) { if (falta) { console.error('Falta correr: npm run preparar'); process.exit(1); } console.log('Lo que descarga el navegador está al día'); }
else { writeFileSync(vendor + nombre, contents); viejos.forEach((f) => unlinkSync(vendor + f)); writeFileSync(pagina, despues); console.log(`${nombre}: ${usa.length} partes de Three.js, ${Math.round(contents.length / 1024)} KB. ${pedidos.size} módulos en la lista`); }
