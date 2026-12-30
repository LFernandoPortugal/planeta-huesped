// Aprender a jugar: los avisos que paran la partida, y qué se recuerda de cada persona en este navegador.
const Guia = (() => {
  const CLAVE = 'planeta-huesped-alquimia-guia', $ = s => document.querySelector(s);
  let mio = { fuera: [], callados: false, hechos: [], sabe: false };
  try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g) mio = { fuera: Array.isArray(g.fuera) ? g.fuera : [], callados: g.callados === true, hechos: Array.isArray(g.hechos) ? g.hechos : [], sabe: g.sabe === true }; } catch { /* sin permiso: se empieza de cero */ }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(mio)); } catch { /* sin permiso se juega igual */ } };

  // Cada página: [título, texto, qué señala en la pantalla].
  const AVISOS = {
    llegada: [
      ['Primero, cómo llegas', 'Eliges tres cosas: en qué llegas, dónde caes y a quién infectas primero. Cada opción tiene algo a favor y algo en contra.'],
      ['Dos palabras que verás', '<b>Esencia:</b> lo que gastas para mejorar tu virus.<br><b>Vacuna:</b> tu cuenta atrás. Si llega al 100 %, pierdes.<br>¿Dudas? Pulsa «Elegir por mí».'],
    ],
    flujo: [
      ['Tu objetivo', 'Llena esta barra. Cada región que hagas caer te da sus puntos: el número que ves sobre ella en el mapa.', '#franja .dato.c1'],
      ['Tu cuenta atrás', 'La Humanidad prepara una vacuna. Si llega al 100 % antes que tú, pierdes.', '#franja [data-info=vacuna]'],
      ['1. Consigue esencia', 'Las regiones infectadas llenan un matraz. Toca una y pulsa «Destilar»: una por semana.', '#region .matraz'],
      ['2. Mejora tu virus', 'Gasta la esencia en el Árbol. Una mutación por semana.', '#pestanas [data-panel=cartas]'],
      ['3. Actúa en el mapa', 'Extiéndete con «Salto» o acelera con «Supercontagio». También cuestan esencia.', '#region .acciones'],
      ['4. Pasa la semana', 'Lo que elijas ocurre al acabar la semana. Con el reloj en marcha acaba sola; puedes pararlo cuando quieras.', '#reloj, #confirmar'],
    ],
    arbol: [
      ['El Árbol', 'Cada círculo es una mutación y su número es lo que cuesta. Las encendidas se pueden comprar ya; cada una abre las de al lado.', '#arbol'],
      ['¿Cuál elijo?', 'Pasa el ratón por encima, o mantén el dedo, para ver qué hace. <b>Contagio</b> extiende, <b>letalidad</b> hace caer regiones y <b>sigilo</b> te esconde.', '#arbol'],
    ],
    fusion: [['Ya puedes fusionar', 'Tienes dos mutaciones. En el Árbol, toca las dos: el crisol te enseña qué poder despiertan juntas y qué te cuesta.', '#pestanas [data-panel=cartas]']],
    detectado: [['Te han descubierto', 'La Humanidad ya te ve en una región. Allí puede actuar contra ti y vaciar tu matraz, y la vacuna avanza más deprisa. Destila esos matraces antes que ella.', '#franja [data-info=vacuna]']],
    colapso: [['¡Ha caído una región!', 'Te suma sus puntos. Tus infectados siguen ahí y pueden seguir viajando. Busca la siguiente: cuanto mayor es su número, más vale.', '#franja .dato.c1']],
    flujoHum: [
      ['Tu objetivo', 'Termina la vacuna: ganas cuando llegue al 100 %.', '#franja [data-info=vacuna]'],
      ['Lo que debes evitar', 'El virus gana si llena esta barra haciendo caer regiones.', '#franja .dato.c1'],
      ['1. Encuentra el virus', 'Al principio no lo ves. Toca una región y usa «Rastreo»: mira allí y en sus vecinas.', '#region'],
      ['2. Elige una medida', 'En el Árbol, una por semana. Se pagan con muestras.', '#pestanas [data-panel=cartas]'],
      ['3. Consigue más muestras', 'Donde encuentres el virus, analiza su matraz: ganas muestras y se las quitas a él.', '#muestras'],
      ['4. Pasa la semana', 'Lo que elijas ocurre al acabar la semana. Con el reloj en marcha acaba sola; puedes pararlo cuando quieras.', '#reloj, #confirmar'],
    ],
    arbolHum: [['Tu árbol', '<b>Detectar</b> te ayuda a ver, <b>contener</b> frena el contagio y <b>curar</b> acelera la vacuna. Las encendidas se pueden pagar ya, y cada una abre las siguientes.', '#arbol']],
    brote: [['Has encontrado el virus', 'Ahora ves cuánta gente hay infectada. Toca esa región: puedes ponerla en cuarentena, enviar un hospital o analizar su matraz.', '#mundo']],
  };

  // ---------- La ventana de aviso ----------
  let vistos = new Set(), paginas = [], n = 0, cual = null, luego = null;
  const caja = $('#aviso'), foco = $('#senal');
  function colocar() {
    const el = paginas[n] && paginas[n][2] && $(paginas[n][2]), r = el && el.getBoundingClientRect(), se = !!r && r.width > 0 && r.height > 0, alto = innerHeight;
    foco.hidden = !se; caja.classList.toggle('senala', se); caja.style.top = caja.style.left = caja.style.marginLeft = '';
    if (!se) return;
    Object.assign(foco.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    const h = caja.offsetHeight, arriba = r.top - 14, abajo = alto - r.bottom - 14; // donde haya sitio; si no cabe, pegado al borde contrario
    if (abajo < h && arriba < h) { // ni encima ni debajo: al lado, si hay hueco
      const w = caja.offsetWidth, x = r.left - w - 18 >= 0 ? r.left - w - 18 : r.right + 18;
      if (x + w <= innerWidth) Object.assign(caja.style, { marginLeft: 0, left: x + 'px' });
    }
    if (abajo >= h || abajo > arriba) caja.style.top = Math.max(8, Math.min(alto - h - 8, r.bottom + 18)) + 'px'; else caja.style.top = Math.max(8, r.top - h - 18) + 'px';
  }
  function pagina() {
    const [t, x] = paginas[n], fin = n === paginas.length - 1;
    $('#avisoTitulo').textContent = t; $('#avisoTexto').innerHTML = x;
    $('#avisoCuenta').textContent = paginas.length > 1 ? `${n + 1} de ${paginas.length}` : '';
    $('#avisoSigue').textContent = fin ? 'Entendido' : 'Siguiente'; $('#avisoCierra').hidden = fin;
    colocar();
  }
  function abrir(lista, alCerrar) {
    paginas = lista; n = 0; luego = alCerrar || null; $('#avisoNunca').checked = false; $('#avisoNunca').parentElement.hidden = !cual;
    caja.showModal(); pagina(); $('#avisoSigue').focus();
  }
  $('#avisoSigue').onclick = () => { if (n === paginas.length - 1) return caja.close(); n++; pagina(); $('#avisoTexto').scrollTop = 0; };
  $('#avisoCierra').onclick = () => caja.close();
  caja.addEventListener('close', () => {
    foco.hidden = true; if (cual && $('#avisoNunca').checked && !mio.fuera.includes(cual)) { mio.fuera.push(cual); guardar(); }
    cual = null; const f = luego; luego = null; if (f) f();
  });
  addEventListener('resize', () => { if (caja.open) colocar(); });

  return {
    AVISOS, mio, guardar,
    nueva() { vistos = new Set(); },
    // Enseña un aviso una vez por partida, salvo que se pidiera no verlo más. Devuelve si se ha abierto.
    aviso(id, alCerrar) {
      if (mio.callados || mio.fuera.includes(id) || vistos.has(id) || document.querySelector('dialog[open]')) { if (alCerrar) alCerrar(); return false; }
      vistos.add(id); cual = id; abrir(AVISOS[id], alCerrar); return true;
    },
    explica(lista, alCerrar) { cual = null; abrir(lista, alCerrar); },
    cerrar() { luego = null; if (caja.open) caja.close(); },
  };
})();
