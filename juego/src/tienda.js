// La tienda, dentro del vestuario: qué conjuntos tiene el jugador, la compra y el código para recuperarla.
// Quien decide es el servidor: esto solo muestra. Si no hay tienda abierta, el vestuario no enseña los efectos.
import { TIENDA, permitido, conjuntoDe } from './aspecto.js';
import { T as tr } from './idioma.js';

const leer = () => { try { const l = JSON.parse(localStorage.getItem('colgado:tiene')); return Array.isArray(l) ? l.filter((p) => Object.hasOwn(TIENDA, p)) : []; } catch { return []; } };
const guardado = () => { try { return localStorage.getItem('colgado:codigo') || ''; } catch { return ''; } };
const plata = (c) => '$' + (c % 100 ? (c / 100).toFixed(2) : c / 100);
const nodo = (tipo, clase, texto) => { const x = document.createElement(tipo); if (clase) x.className = clase; if (texto) x.textContent = texto; return x; };
const boton = (clase, texto, clave, f) => { const b = nodo('button', clase, texto); b.dataset.clave = clave; b.onclick = f; return b; };
const enGrupos = (c) => c.match(/.{1,4}/g).join('-');

export function crearTienda(pintar) {
  let vende = [], prueba = false, tiene = leer(), codigo = '', enLinea = false, pedir = () => {}, paso = null, aviso = '', muestra = false, espera = 0, escrito = '';
  const ir = (p) => { paso = p; aviso = ''; muestra = false; clearTimeout(espera); pintar(true); };
  // Si el servidor no contesta, se avisa en vez de dejar el botón trabado
  const mandar = (t, mas) => { clearTimeout(espera); aviso = ''; if (!enLinea) { aviso = tr('You\'re offline. The store needs a connection.|No hay conexión. La tienda la necesita.'); return pintar(); } espera = setTimeout(() => { aviso = tr('No answer from the store. Try again.|La tienda no contestó. Prueba otra vez.'); pintar(); }, 6000); pedir(t, mas); };
  const linea = () => { const p = nodo('p', 'aviso', aviso); p.setAttribute('role', 'alert'); return p; };
  // Va siempre junto al código
  const cuidado = () => nodo('p', 'prueba', tr('This code is your purchase, so don\'t share it. It works in one browser at a time: if someone else uses it, you lose the items here.|Este código es tu compra: no lo compartas. Sirve en un navegador a la vez: si lo usa otra persona, aquí lo pierdes.'));
  function verCodigo() {
    const cual = enGrupos(codigo), d = nodo('div', 'codigo'), c = nodo('output', '', cual), b = boton('chico', tr('Copy|Copiar'), 'copiar', async () => { try { await navigator.clipboard.writeText(cual); b.textContent = tr('Copied|Copiado'); } catch { getSelection().selectAllChildren(c); } });
    d.append(c, b); return d;
  }
  // Un renglón para escribir el código o el correo. El servidor distingue cuál es
  function pedirCodigo(tipo, ejemplo, nombre, texto) {
    const e = nodo('form', 'codigo'), i = nodo('input'), b = nodo('button', 'chico', texto); i.type = tipo; i.placeholder = ejemplo; i.maxLength = 254; i.autocomplete = tipo === 'email' ? 'email' : 'off'; i.spellcheck = false; i.value = escrito; i.dataset.clave = 'codigo'; i.setAttribute('aria-label', nombre); b.dataset.clave = 'recuperar';
    e.onsubmit = (ev) => { ev.preventDefault(); escrito = i.value; if (i.value.trim()) mandar('recuperar', { codigo: i.value }); }; e.append(i, b); return e;
  }
  return {
    conectar(f) { pedir = f; },
    hay: () => vende.length > 0 || tiene.length > 0, prueba: () => prueba, vende: (p) => vende.includes(p) || tiene.includes(p), permitido: (a) => permitido(a, tiene, prueba),
    cerrado: (k, i) => { const p = conjuntoDe(k, i); return !!p && !tiene.includes(p); },
    salir() { paso = null; aviso = ''; muestra = false; clearTimeout(espera); },
    recibir(o) {
      if (o.t === 'corte') { enLinea = false; return; }
      if (o.t === 'sala' || o.t === 'mio') { enLinea = true; vende = o.vende || []; prueba = !!o.prueba; codigo = o.codigo || ''; tiene = o.tiene || []; try { localStorage.setItem('colgado:tiene', JSON.stringify(tiene)); if (codigo) localStorage.setItem('colgado:codigo', codigo); } catch {} }
      if (o.t === 'sala') return pintar();
      clearTimeout(espera);
      if (o.t === 'pago') return ir({ en: 'pago', p: o.p, orden: o.orden, precio: o.precio, url: o.url });
      if (o.t === 'sincodigo') { aviso = o.espera ? tr('Too many tries. Wait an hour and try again.|Demasiados intentos. Espera una hora y prueba otra vez.') : o.correo ? tr('No new payment with that email yet. It can take a minute to arrive. Use the one on your PayPal or Ko-fi receipt.|Todavía no hay un pago nuevo con ese correo. Puede tardar un minuto. Usa el que figura en tu recibo de PayPal o Ko-fi.') : o.usado ? tr('That payment was already used. Enter your purchase code instead.|Ese pago ya se usó. Escribe tu código de compra.') : tr('That code doesn\'t match any purchase. Check it and try again.|Ese código no es de ninguna compra. Revísalo y prueba otra vez.'); return pintar(); }
      if (o.t === 'mio') { escrito = ''; ir(o.nuevo || o.recuperado ? { en: 'listo', p: o.nuevo } : null); }
    },
    // Lo que va debajo del título de cada conjunto
    oferta(p) {
      const t = TIENDA[p], d = nodo('div', 'oferta'); d.append(nodo('span', '', tr(t.trae)));
      d.append(tiene.includes(p) ? nodo('strong', '', tr('Yours|Tuyos')) : boton('chico', `${tr('Buy the set|Comprar todo')}: ${plata(t.precio)}`, 'comprar' + p, () => mandar('comprar', { p }))); return d;
    },
    // La compra y el agradecimiento ocupan el lugar de las opciones
    pantalla() {
      if (!paso) return null; const d = nodo('div', 'caja');
      if (paso.en === 'pago') {
        const t = TIENDA[paso.p], fila = nodo('div', 'fila');
        d.append(nodo('h3', '', tr(t.nombre)), nodo('p', '', tr(t.trae)), nodo('p', 'precio', `$${(paso.precio / 100).toFixed(2)} USD`), nodo('p', '', tr('One payment, yours for good. It only changes how you look.|Un solo pago y te queda para siempre. Solo cambia cómo te ves.')));
        if (paso.url) {
          const a = nodo('a', 'boton', tr('Pay on Ko-fi|Pagar en Ko-fi')); a.href = paso.url; a.target = '_blank'; a.rel = 'noopener'; a.dataset.clave = 'kofi'; 
          d.append(a, nodo('p', '', tr('Paid? Enter the email you paid with to get your items here.|¿Ya pagaste? Escribe el correo con el que pagaste y te llega aquí.')), pedirCodigo('email', 'name@example.com', tr('Email you paid with|Correo con el que pagaste'), tr('Get my items|Recibir')));
        }
        if (prueba) d.append(nodo('p', 'prueba', tr('The test button charges nothing.|El botón de prueba no cobra nada.'))); d.append(linea());
        if (prueba) fila.append(boton('boton segundo', tr('Pay (test)|Pagar (prueba)'), 'pagar', () => mandar('pagar', { orden: paso.orden }))); fila.append(boton('boton segundo', tr('Back|Volver'), 'volver', () => ir(null))); d.append(fila);
      } else {
        d.append(nodo('h3', '', paso.p ? `${tr(TIENDA[paso.p].nombre)}: ${tr('yours|ya es tuyo')}` : tr('Purchases restored|Compras recuperadas')));
        if (!paso.p) { const l = nodo('ul'); l.append(...tiene.map((p) => nodo('li', '', tr(TIENDA[p].nombre)))); d.append(l); }
        d.append(nodo('p', '', tr('Save this code. It brings your purchases back on another device, or if you clear this browser.|Guarda este código. Te devuelve lo comprado en otro equipo o si borras los datos del navegador.')), verCodigo(), cuidado(), boton('boton', tr('Try them on|Probármelos'), 'seguir', () => ir(null)));
      }
      return d;
    },
    // Si la compra se mudó a otro navegador, se puede traer de vuelta con un botón: este recuerda el código
    mudada() {
      if (codigo || !guardado() || !enLinea) return []; const d = nodo('div', 'oferta mudada'); d.append(nodo('span', '', tr('Your purchases are in use in another browser.|Tus compras se están usando en otro navegador.')), boton('chico', tr('Use them here|Usarlas aquí'), 'traer', () => mandar('recuperar', { codigo: guardado() }))); return [d];
    },
    // Al final de la solapa: el código propio, y dónde escribir uno
    pie() {
      const f = nodo('fieldset'); f.append(nodo('legend', '', tr('Your purchases|Tus compras')));
      if (codigo) f.append(...(muestra ? [verCodigo(), cuidado()] : [boton('chico', tr('Show my code|Ver mi código'), 'ver', () => { muestra = true; pintar(); })]));
      f.append(nodo('p', '', tr('Enter your purchase code. If you just paid, enter the email you paid with or the transaction ID.|Escribe tu código de compra. Si acabas de pagar, escribe el correo con el que pagaste o el número de transacción.')), pedirCodigo('text', 'XXXX-XXXX-XXXX', tr('Purchase code or email|Código de compra o correo'), tr('Restore|Recuperar')), linea()); return f;
    },
  };
}
