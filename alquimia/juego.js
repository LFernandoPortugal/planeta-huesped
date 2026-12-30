// PROTOTIPO de alquimia: copia de ../js/juego.js para una cepa contra la Humanidad. Cada bando lo lleva una persona aquí, otra en línea o un bot.
// Pantalla y flujo de la partida. Las reglas viven en motor.js: aquí solo se enseñan y se recogen órdenes.
{
  const { W, K, CEPA, HUM, ACCION, VIRTUD, RASGO } = Motor, { PRINCIPIO, CUALIDAD, DIBUJO } = Creador;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const NOMBRE = ['Humanidad', 'Coral', 'Ámbar', 'Jade', 'Lila'], FORMA = ['✱', '●', '▲', '■', '✚'];
  const CLIMA = { frio: 'frío', templado: 'templado', calido: 'cálido' }, SANIDAD = ['', 'baja', 'media', 'alta'];
  const ICONO = { // trazos de 24x24
    cuar: '<path d="M4 12h16M12 4v16M6 6l12 12M18 6 6 18"/>', cierre: '<circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/>', hosp: '<path d="M12 5v14M5 12h14"/>', det: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  };
  const num = (x, d = 0) => Number(x).toLocaleString('es', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = x => x <= 0 ? '0 %' : x < 0.001 ? '<0,1 %' : num(x * 100, x < 0.1 ? 1 : 0) + ' %';
  const lugar = r => W.regiones[r].nombre;
  const moneda = () => `<svg class="gota ${yo ? '' : 'blanca'}" viewBox="0 0 24 24" role="img" aria-label="${yo ? 'de esencia' : 'muestras'}"><path d="M12 2c4 6 7 9.3 7 13a7 7 0 0 1-14 0c0-3.7 3-7 7-13z"/></svg>`;
  const chapa = a => `<i class="chapa c${+a}" aria-hidden="true">${FORMA[a]}</i> ${NOMBRE[a]}`;
  const icono = (k, t) => `<svg viewBox="0 0 24 24" role="img" aria-label="${t}">${ICONO[k]}</svg>`;

  let semilla = 0;                                // orden del mazo
  let e = null, previo = null;                    // lo que este equipo sabe de la partida: ahora y la semana pasada
  let asientos = [], ordenes = [], cola = [];     // asiento: 'local' | 'bot' | 'red'. El 0 es la Humanidad
  let yo = -1, orden = null, sel = -1, torpeza = 1;
  let resolviendo = false, mezcla = [];           // mutaciones puestas en el crisol
  let guardado = false;                           // si la semana actual se puede retomar al volver

  const globo = Escena.globo($('#globo'), $('#muestra'));
  const virus = Escena.virus($('#virus'));
  const trafico = Trafico($('#trafico'), globo, $('#mundo'));
  const frasco = (n, puesto) => `<svg class="frasco ${n >= 3 ? 'lleno' : ''} ${puesto ? 'puesto' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path class="jugo" d="${['', 'M6.2 17h11.6l1.7 3.2a1 1 0 0 1-.9 1.5H5.4a1 1 0 0 1-.9-1.5z', 'M8.1 13.5h7.8l3.6 6.7a1 1 0 0 1-.9 1.5H5.4a1 1 0 0 1-.9-1.5z', 'M10 9.5h4l5.5 10.7a1 1 0 0 1-.9 1.5H5.4a1 1 0 0 1-.9-1.5z'][Math.floor(n)]}"/><path class="vidrio" d="M8.5 2.5h7M10 2.5v6.8L4.3 20a1.2 1.2 0 0 0 1.1 1.8h13.2a1.2 1.2 0 0 0 1.1-1.8L14 9.3V2.5"/></svg>`;
  // Ritmo: 'vivo' (la semana corre sola) o 'turnos' (la cierra quien juega). Las reglas son las mismas.
  const SEGUNDOS = 30, VELOCIDADES = [1, 2, 4], DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  let modo = 'vivo', vel = 1, pausa = false, dia = 0; // dia: parte de la semana que ha pasado, de 0 a 1
  let plan = null, anunciada = null;              // en vivo la Humanidad decide al empezar la semana y a mitad anuncia una medida
  const enVivo = () => modo === 'vivo' && !!e && yo >= 0 && e.semana > 0 && !e.ganador;
  // En línea manda el reloj del anfitrión. La pausa es de los dos y se va a la velocidad de quien vaya más despacio.
  let papel = 'solo', rival = null, recibida = {}, listo = false, suya = { vel: 1, listo: false }, disenoRival = null; // 'solo' | 'anfitrion' | 'invitado'
  const ritmo = () => papel === 'solo' ? vel : Math.min(vel, suya.vel), local = () => asientos.indexOf('local');

  const pagoDe = r => K.pago[Motor.gotas(e, Math.max(0, yo - 1), r)];
  const locales = () => asientos.filter(t => t === 'local').length;

  const intro = Intro({ globo, virus });

  // ---------- Portada ----------
  $('#mesa').onsubmit = ev => { ev.preventDefault(); preparar('bot'); NOMBRE[1] = asientos[1] === 'local' ? creador.mio.nombre : 'Coral'; torpeza = +$('#nivel').value; empezar(); };
  function preparar(otro) { // reparte los bandos según la portada
    const b = $('[name=bando]:checked').value; asientos = b === '1' ? [otro, 'local'] : ['local', otro]; reto = $('#reto').value; modo = $('[name=modo]:checked').value; vel = 1;
  }
  let reto = 'colapso';
  let nivel = 0, hecho = null, consejo = null, tocaba = ''; // nivel de «Aprender a jugar» en marcha; 0, partida normal
  function ajustes() { // el infinito es para el virus en solitario: para la Humanidad, cada oleada sería ganar y seguir
    const hum = $('[name=bando]:checked').value === '0', op = $('#reto [value=infinito]'); $('#inicio').dataset.bando = hum ? '0' : '1';
    op.disabled = hum; if (hum && $('#reto').value === 'infinito') $('#reto').value = 'colapso';
    const r = $('#reto').value; $('#crearSala').disabled = r === 'infinito';
    let mejor; try { mejor = JSON.parse(localStorage.getItem(RECORD)); } catch { /* sin récord */ }
    $('#retoTexto').textContent = { colapso: `El virus gana al sumar ${K.metas[1]} puntos con las regiones que colapsan.`, total: `El virus gana si las ${Motor.N} regiones están infectadas o caídas a la vez.`,
      infinito: `Cada ${K.metas[1]} puntos, otra oleada con la vacuna más rápida.${mejor ? ` Tu récord: oleada ${Number(mejor.ola)}, semana ${Number(mejor.semana)}.` : ''}` }[r];
  }
  const RECORD = 'planeta-huesped-alquimia-record';
  for (const x of [...$$('[name=bando]'), $('#reto')]) x.onchange = ajustes;

  const naturaleza = d => `Nace con ${CEPA[Motor.natal(d)].nombre}`, rasgosDe = d => d.rasgos.map(x => RASGO[x].nombre).join(', ') || 'sin rasgos';
  const creador = Creador({ virus, efectos: x => efectos(x), naturaleza, rasgosDe }), limpiarNombre = creador.limpiarNombre;

  // ---------- Guardado ----------
  // shortcut: un solo hueco y solo partidas sin conexión; si se piden varias, una clave por partida. Subir VERSION si cambian las reglas o el estado.
  const CLAVE = 'planeta-huesped-alquimia', VERSION = 8;
  function guardar() {
    if (papel !== 'solo' || nivel) return; // un nivel no pisa la partida guardada
    try { localStorage.setItem(CLAVE, JSON.stringify({ v: VERSION, e, previo, semilla, asientos, torpeza, modo, vel, nombre: NOMBRE[1], diario })); guardado = true; } catch { guardado = false; } // sin permiso o sin espacio se juega igual
  }
  function borrar() { guardado = false; if (papel === 'solo') try { localStorage.removeItem(CLAVE); } catch { /* nada que borrar */ } }
  function leer() {
    try { const g = JSON.parse(localStorage.getItem(CLAVE)); return g && g.v === VERSION && g.e.reg.length === Motor.N && g.asientos.length === g.e.cepas.length + 1 ? g : null; } catch { return null; }
  }
  function continuar() {
    const g = leer(); if (!g) return portada();
    try {
      ({ semilla, asientos, torpeza, modo, vel } = g); reto = g.e.reto; NOMBRE[1] = limpiarNombre(g.nombre);
      aPartida(); ({ e, previo } = g); diario = Array.isArray(g.diario) ? g.diario : []; pausa = modo === 'vivo'; semana(); // al volver, el tiempo espera
    } catch { borrar(); portada(); }
  }
  $('#continuar').onclick = continuar;

  function portada() {
    Red.cerrar(); papel = 'solo'; rival = null; Sonido.ambiente(false); nivel = 0; delete document.body.dataset.nivel; Guia.cerrar(); $('#aviso').className = '';
    guardado = false; e = previo = null; yo = -1; callar(); intro.cerrar(); elegir(-1);
    document.body.dataset.fase = 'inicio'; $('#partida').hidden = true; $('#inicio').hidden = false;
    $('#muestra').append($('#virus')); globo.ventana($('#muestra')); globo.plano(false); globo.mostrar(Motor.nueva({ cepas: 1, semilla: 1 })); globo.girar(true);
    creador.pintar(); ajustes();
    $('#vistaPlana').setAttribute('aria-pressed', false);
    $$('dialog[open]').forEach(d => d.close());
    const g = leer(); $('#guardada').hidden = !g; $('#inicio').dataset.nuevo = g || Guia.mio.sabe || Guia.mio.hechos.length >= Niveles.lista.length ? 'no' : 'si';
    if (g) $('#guardadaTexto').textContent = `${g.e.semana ? 'Semana ' + g.e.semana : 'Sin empezar'}. Juegas con ${g.asientos.map((t, a) => t === 'local' ? a ? limpiarNombre(g.nombre) : 'la Humanidad' : '').filter(Boolean).join(' y ')}. Si empiezas otra en este equipo, esta se pierde.`;
    $(g ? '#continuar' : $('#inicio').dataset.nuevo === 'si' ? '#aprender' : '#mesa .principal').focus({ preventScroll: true });
    Version.mirar();
  }
  function aPartida() {
    $$('dialog[open]').forEach(d => d.close());
    document.body.dataset.fase = 'partida'; $('#inicio').hidden = true; $('#partida').hidden = false;
    const dibujo = $('#virus'); // en una revancha ya está dentro de #cepa
    $('#cepa').innerHTML = '<div id="avatar"></div><div id="ficha"></div><div id="cronica" tabindex="0" aria-label="Qué pasó"></div>';
    $('#avatar').append(dibujo); globo.ventana($('#mundo')); globo.girar(false); trafico.limpiar(); callar(); diario = []; pausa = false; previo = null; elegir(-1); panel('region');
  }

  // ---------- Aprender a jugar ----------
  const pendiente = () => Niveles.lista.findIndex((_, i) => !Guia.mio.hechos.includes(i + 1)) + 1 || 1;
  $('#aprender').onclick = () => empezarNivel(pendiente());
  $('#yaSe').onclick = () => { Guia.mio.sabe = true; Guia.guardar(); $('#inicio').dataset.nuevo = 'no'; $('#mesa .principal').focus({ preventScroll: true }); };
  $('#verNiveles').onclick = () => {
    $('#nivelesLista').innerHTML = Niveles.lista.map((x, i) => `<button type="button" data-nivel-n="${i + 1}"><b>${i + 1}. ${x.nombre}</b><span>${x.aprende}</span>${Guia.mio.hechos.includes(i + 1) ? '<i>Hecho</i>' : ''}</button>`).join('');
    for (const b of $$('[data-nivel-n]')) b.onclick = () => empezarNivel(+b.dataset.nivelN);
    $('#niveles').showModal(); $(`[data-nivel-n="${pendiente()}"]`).focus();
  };
  $('#nivelesCierra').onclick = () => $('#niveles').close();
  function empezarNivel(n) {
    nivel = n; const x = Niveles.lista[n - 1];
    papel = 'solo'; NOMBRE[1] = 'Coral'; asientos = [x.rival ? 'bot' : 'nadie', 'local']; torpeza = 2; reto = 'colapso'; modo = 'turnos'; hecho = { destila: 0, actua: 0 }; tocaba = '';
    document.body.dataset.nivel = n; aPartida(); semilla = x.semilla; e = Niveles.empezar(n); semana();
    globo.mirar(...W.regiones[Niveles.region(x.origen)].centro); Guia.explica(x.entrada);
  }
  function acabarNivel(bien) {
    const n = nivel, mia = e, x = Niveles.lista[n - 1], v = Motor.vista(e, 1), sigue = bien && n < Niveles.lista.length;
    if (bien && !Guia.mio.hechos.includes(n)) { Guia.mio.hechos.push(n); Guia.guardar(); }
    globo.mostrar(Motor.vista(previo, 1)); globo.mostrar(v, 1.8); viajes(v); yo = -1; contar(v); pintar();
    setTimeout(() => {
      if (e !== mia || nivel !== n) return; // ya se ha ido a otra cosa
      callar(); Sonido.tocar(bien ? 'gana' : 'pierde');
      $('#finalTexto').innerHTML = `<h2>${bien ? `Nivel ${n} superado` : 'La vacuna llegó antes'}</h2><p class="lema">${bien ? x.salida : 'No pasa nada: destila todas las semanas, compra mutaciones pronto y concentra las acciones donde ya tienes muchos infectados.'}</p>
        <div class="junto"><button type="button" class="principal" id="nivelSigue">${sigue ? `Nivel ${n + 1}: ${Niveles.lista[n].nombre}` : bien ? 'Jugar una partida completa' : 'Intentarlo otra vez'}</button>${bien ? '<button type="button" id="nivelRepite">Repetir</button>' : ''}<button type="button" id="aPortada">Volver al inicio</button></div>`;
      $('#nivelSigue').onclick = () => bien && !sigue ? portada() : empezarNivel(sigue ? n + 1 : n);
      if ($('#nivelRepite')) $('#nivelRepite').onclick = () => empezarNivel(n);
      $('#aPortada').onclick = portada; $('#final').showModal();
    }, 2600);
  }
  // Qué toca ahora, y dónde. Se vuelve a mirar tras cada cambio, así el consejo sigue a lo que haga la persona.
  function guiar() {
    $$('.aqui').forEach(b => b.classList.remove('aqui'));
    if (!nivel || yo < 0 || !$('#ahora')) return;
    let [texto, donde] = Niveles.lista[nivel - 1].paso({ e: vistaMia(), orden, sel, hecho, consejo, saldo: saldo(), toca: id => !!estado(id).toca && !e.cepas[0].cartas[id] });
    const leyendo = viendo() || mensajes.length > 0; if (leyendo) [texto, donde] = ['Lee lo que ha pasado. Cuando acabes, ciérralo.', '#mensajeCierra'];
    const enArbol = $('#partida').dataset.panel === 'cartas', pideArbol = typeof donde === 'string' && donde.startsWith('[data-mut');
    if (!leyendo && donde !== null && donde !== '#confirmar' && enArbol !== pideArbol) { texto = pideArbol ? 'Abre el <b>Árbol</b>: ahí mejoras tu virus.' : 'Vuelve al <b>Mapa</b>.'; donde = `#pestanas [data-panel=${pideArbol ? 'cartas' : 'region'}]`; }
    const el = typeof donde === 'number' ? marcas[donde] : donde && $(donde);
    if (el) el.classList.add('aqui');
    $('#ahora').innerHTML = texto;
    if (el && el.closest('#region, #cartas')) el.scrollIntoView({ block: 'nearest' }); // siempre: repintar el panel puede haberlo dejado fuera
    const clave = texto + donde; if (clave === tocaba) return; tocaba = clave; // solo al cambiar: ni marear el globo ni repetir en voz alta
    $('#voz').textContent = $('#ahora').textContent;
    if (typeof donde === 'number') globo.mirar(...W.regiones[donde].centro);
  }
  // Avisos de la partida normal. Paran el reloj porque son una ventana; en línea no salen, hay alguien esperando.
  function avisosDeSemana(v) {
    if (papel !== 'solo' || nivel || locales() !== 1 || !e.semana) return;
    const hay = q => v.registro.some(x => x.t === q);
    if (e.semana === 1) Guia.aviso(yo ? 'flujo' : 'flujoHum');
    else if (yo) { if (hay('colapsa')) Guia.aviso('colapso'); else if (hay('detecta')) Guia.aviso('detectado'); else if (Object.keys(e.cepas[0].cartas).length > 1) Guia.aviso('fusion'); }
    else if (hay('detecta')) Guia.aviso('brote');
  }

  // ---------- Ritmo de la partida ----------
  function empezar(mismoMazo) {
    const diseno = mismoMazo !== undefined && e ? e.cepas[0].diseno : asientos[1] === 'local' ? creador.mio.d : disenoRival || Motor.limpiar({}); // la revancha repite virus
    aPartida(); Guia.nueva();
    if (mismoMazo !== true) semilla = Math.floor(Math.random() * 2 ** 31);
    e = Motor.nueva({ cepas: asientos.length - 1, semilla, disenos: [diseno], reto });
    difundir(); semana();
  }
  function semana() {
    guardar(); plan = anunciada = null; dia = 0; recibida = {}; listo = suya.listo = false;
    ordenes = asientos.map(() => null);
    cola = asientos.map((t, a) => a).filter(a => asientos[a] === 'local' && !(a === 0 && e.semana === 0));
    siguiente();
  }
  function siguiente() { if (cola.length) return turno(cola.shift()); yo = -1; revisar(); }
  function turno(a) {
    yo = a; orden = e.semana === 0 ? { foco: null } : { carta: null, fusion: null, matraz: null, acciones: [] };
    mezcla = [];
    if (e.semana === 0 && a > 0 && locales() === 1) return llegada(a);
    const v = Motor.vista(e, a), foco = enVivo() && enfocado();
    if (previo) { globo.mostrar(Motor.vista(previo, a)); globo.mostrar(v, enVivo() ? Math.min(8, SEGUNDOS / ritmo() * 0.6) : 1.8); viajes(v); } else globo.mostrar(v);
    if (locales() > 1) { elegir(-1); globo.mirar(10, 20); } // lo que miraba el jugador anterior delataría su jugada
    if (nivel) consejo = asientos[0] === 'bot' && e.semana <= 5 ? Bots.decidir(e, a) : null;
    if (sel < 0 && a > 0 && e.semana > 0 && nivel !== 1) elegir(e.cepas[a - 1].origen);
    contar(v); pintar(); avisosDeSemana(v);
    if ($('#aviso').open) return;
    $('#tituloPartida').textContent = `${e.semana ? 'Semana ' + e.semana : 'Origen'}. Juega ${NOMBRE[a]}.`;
    if (!enVivo() || e.semana === 1) return $('#tituloPartida').focus({ preventScroll: true });
    if (foco && $(foco)) $(foco).focus({ preventScroll: true }); // en vivo, la semana nueva no te quita de donde estabas
  }
  // La llegada: la historia y sus decisiones hacen de semana 0.
  function llegada(a) {
    pintar();
    if (papel === 'solo' && Guia.aviso('llegada', () => llegar(a))) return;
    llegar(a);
  }
  function llegar(a) {
    intro.jugar({ nombre: NOMBRE[a], diseno: e.cepas[a - 1].diseno, semilla, alAcabar: o => {
      intro.cerrar(); globo.ventana($('#mundo')); globo.plano(false); globo.girar(false); orden = o; elegir(o.foco); confirmar();
    } });
  }
  function confirmar() {
    if (yo < 0 || (e.semana === 0 && orden.foco === null)) return;
    if (papel !== 'solo' && enVivo()) { // en línea y en vivo, se pasa de semana si los dos queréis
      listo = !listo; mandar(); conFoco(pintarFranja);
      if (papel === 'anfitrion' && listo && suya.listo) cerrarSemana();
      return;
    }
    if (papel === 'invitado') { listo = true; mandar(); yo = -1; return pintar(); }
    cerrarSemana();
  }
  function cerrarSemana() { ordenes[yo] = orden; siguiente(); }
  function revisar() { // el anfitrión resuelve cuando tiene todas las órdenes
    if (resolviendo || !e || e.ganador || yo >= 0 || cola.length) return;
    const r = asientos.indexOf('red'); // la llegada solo la decide la cepa; en vivo, el reloj no espera a nadie
    if (r >= 0 && (e.semana ? modo !== 'vivo' : r > 0) && !(recibida[r] && recibida[r].listo)) return pintar();
    if (modo !== 'vivo') pintar(); // en vivo no hay corte entre semanas
    resolviendo = true;
    setTimeout(() => { // deja que se pinte el aviso antes de que piensen los bots
      resolviendo = false;
      if (!e || yo >= 0) return;
      asientos.forEach((t, a) => { if (t === 'bot') ordenes[a] = plan || Bots.decidir(e, a, { torpeza }); if (t === 'red') ordenes[a] = (recibida[a] || {}).orden; });
      if (nivel) { const o = Motor.validar(e, 1, ordenes[1]); hecho.destila += o.matraz !== undefined; hecho.actua += o.acciones.length > 0; }
      previo = e; e = Motor.resolver(e, ordenes); difundir();
      if (nivel) { const r = Niveles.revisar(nivel, e, hecho); return r === null ? semana() : acabarNivel(r); }
      if (e.ganador) terminar(local()); else semana();
    }, 40);
  }
  function viajes(v) {
    callar();
    const luego = (f, s) => pendientes.push(setTimeout(f, s * 1000)), mira = x => { if (!enVivo() && $('#vistaPlana').getAttribute('aria-pressed') !== 'true') globo.mirar(...trafico.medio(x.desde, x.r)); }; // en vivo el mapa no se mueve solo
    for (const x of v.registro) if (x.t === 'llega' && x.desde >= 0 && x.d === undefined) { trafico.viaje(x.desde, x.r, x.k, 0); mira(x); } // saltos
    const todos = v.registro.filter(x => x.d !== undefined && x.desde >= 0), caben = e.ganador || (enVivo() && ritmo() > 1) ? 1 : 2; // el resto se ve en el mapa y queda en Mensajes
    const vistos = todos.slice().sort((a, b) => (b.t === 'llega') - (a.t === 'llega') || b.p - a.p).slice(0, caben); // primero lo que prende y lo que estuvo cerca
    const parte = x => trafico.viaje(x.desde, x.r, x.k, 0, x.t === 'llega');
    for (const x of todos) if (vistos.includes(x)) mensajes.push(() => { parte(x); mira(x); avisar(x); }); else luego(() => parte(x), Math.random() * 4);
    for (const x of v.registro) {
      if (x.t === 'destila') trafico.gota(x.r, '#esencia', x.k, x.n); if (x.t === 'analiza') trafico.gota(x.r, '#muestras', -1, x.n);
      if (x.t === 'detecta' || x.t === 'colapsa' || x.t === 'bloqueado') trafico.onda(x.r, x.t);
    }
    const hay = q => v.registro.some(x => x.t === q);
    Sonido.tocar('semana'); if (hay(local() ? 'destila' : 'analiza')) Sonido.tocar('gota', 0.9); if (hay('detecta')) Sonido.tocar('alerta', 0.5); if (hay('colapsa')) Sonido.tocar('colapso', 0.9);
    if (hay('ola')) { cartel(`Oleada ${e.ola}: la vacuna va más rápida`); Sonido.tocar('gana'); }
  }
  function terminar(a) {
    const v = Motor.vista(e, Math.max(0, a));
    if (previo) { globo.mostrar(Motor.vista(previo, Math.max(0, a))); } globo.mostrar(e, 1.8); viajes(v);
    borrar(); yo = -1; Sonido.ambiente(false); contar(v); pintar();
    const g = e.ganador, gana = g.includes(a), humanidad = g[0] === 0, fin = e.semana - 1, sinFin = e.reto === 'infinito', objetivo = e.reto === 'total' ? `tuviera las ${Motor.N} regiones a la vez` : `sumara ${K.metas[e.cepas.length]} puntos`;
    let mejor = false;
    if (sinFin) try { const r = JSON.parse(localStorage.getItem(RECORD)); mejor = !r || e.ola > r.ola || (e.ola === r.ola && fin > r.semana); if (mejor) localStorage.setItem(RECORD, JSON.stringify({ ola: e.ola, semana: fin })); } catch { /* sin récord */ }
    const titulo = sinFin ? `Aguantaste ${fin} semanas` : humanidad ? 'La Humanidad resiste' : g.length > 1 ? 'Empate: ' + g.map(x => NOMBRE[x]).join(' y ') : `${NOMBRE[g[0]]} domina el planeta`;
    const causa = sinFin ? `La vacuna te alcanzó en la oleada ${e.ola}.${mejor ? ' Es tu mejor marca.' : ''}` : humanidad ? `La vacuna llegó en la semana ${fin}, antes de que el virus ${objetivo}.` : e.reto === 'total' ? `Tuvo las ${Motor.N} regiones a la vez en la semana ${fin}, con la vacuna al ${num(Math.floor(e.vacuna))} %.` : `Alcanzó los ${K.metas[e.cepas.length]} puntos de colapso en la semana ${e.semana - 1}, con la vacuna al ${num(Math.floor(e.vacuna))} %.`;
    const L = e.cepas[0].llegada || {}, via = LLEGADA.via[L.via], huesped = LLEGADA.huesped[L.huesped];
    $('#finalTexto').innerHTML = `<h2>${titulo}</h2><p>${gana && locales() === 1 ? 'Has ganado. ' : ''}${causa}</p>
      <table><tr><th scope="col">Cepa</th><th scope="col">Puntos</th><th scope="col">Regiones</th><th scope="col">Infectados en total</th></tr>
      ${e.cepas.map((c, k) => `<tr><td>${chapa(k + 1)}</td><td>${num(c.pts)}</td><td>${c.visto.filter(Boolean).length}</td><td>${num(acumulados(k) / 1000, 1)} mil M</td></tr>`).join('')}</table>
      <p>${via && huesped ? `Llegada: ${via.nombre}. Primer huésped: ${huesped.nombre}. ` : ''}${naturaleza(e.cepas[0].diseno)}, ${rasgosDe(e.cepas[0].diseno)}. Mutaciones: ${Object.keys(e.cepas[0].cartas).map(id => CEPA[id].nombre).join(', ') || 'sin mutaciones'}. Virtudes: ${Object.keys(e.cepas[0].don).map(x => `${VIRTUD[x].nombre} ${e.cepas[0].don[x]}`).join(', ') || 'ninguna'}.</p>
      ${papel === 'invitado' ? '<p>Si la otra persona pide la revancha, empieza sola.</p>' : ''}
      <div class="junto">${papel === 'invitado' ? '' : '<button type="button" class="principal" id="otra">Otra partida, otras virtudes</button><button type="button" id="mismas">Repetir con las mismas</button>'}<button type="button" id="verMapa">Ver el mapa</button><button type="button" id="aPortada">Volver al inicio</button></div>`;
    $('#verMapa').onclick = () => { $('#final').close(); $('#resultado').focus(); };
    if (papel !== 'invitado') { $('#otra').onclick = () => empezar(false); $('#mismas').onclick = () => empezar(true); }
    $('#aPortada').onclick = portada;
    setTimeout(() => { if (e && e.ganador && !$('#final').open) { callar(); Sonido.tocar(gana ? 'gana' : 'pierde'); $('#final').showModal(); } }, 2900);
  }
  const acumulados = k => e.cepas[k].total;

  // ---------- Crónica: qué pasó la semana pasada ----------
  function contar(v) {
    const n = a => chapa(a), texto = {
      ola: x => `<strong>Empieza la oleada ${x.n}</strong>: el mundo se repone, tu virus vuelve desde sus reservas y la vacuna va más rápida.`,
      colapsa: x => `<strong>${lugar(x.r)} colapsa</strong>: ${W.regiones[x.r].valor} puntos para ${n(x.k + 1)}.`,
      destila: x => `${n(x.k + 1)} destila en ${lugar(x.r)}: +${x.n} de esencia.`,
      analiza: x => `La Humanidad analiza el matraz de ${lugar(x.r)}: +${x.n} muestra${x.n === 1 ? '' : 's'}.`,
      bloqueado: x => `Frontera cerrada: ${n(x.k + 1)} no entra en ${lugar(x.r)}.`,
      falla: x => `El viajero no contagia a nadie en ${lugar(x.r)}: ${CAUSA[x.por].toLowerCase()}${x.p ? ` (tenía un ${pct(x.p)} de probabilidad)` : ''}.`,
      detecta: x => `Brote detectado en ${lugar(x.r)}.`,
      llega: x => `${n(x.k + 1)} llega a ${lugar(x.r)}${x.d === undefined ? '' : ` (tenía un ${pct(x.p)})`}.`,
      medida: x => `${ACCION[x.tipo].nombre} en ${lugar(x.r)}.`,
      fusion: x => `${n(x.k + 1)}: ${x.piedra ? 'la Piedra' : TIPO[x.tipo].toLowerCase()} de ${CEPA[x.a].nombre} y ${CEPA[x.b].nombre}.`,
      exalta: x => `${n(x.k + 1)} exalta ${VIRTUD[x.v].nombre}.`,
      carta: x => `${n(x.asiento)} ${x.asiento ? 'muta:' : 'usa'} ${Motor.cartasDe(x.asiento)[x.id].nombre}.`,
      cepa: x => `${n(x.k + 1)}: ${ACCION[x.tipo].nombre.toLowerCase()} en ${lugar(x.r)}.`,
    };
    const orden = Object.keys(texto), hechos = v.registro.slice().sort((a, b) => orden.indexOf(a.t) - orden.indexOf(b.t)).map(x => texto[x.t](x));
    if (previo && e.semana > 1 && previo.ola === e.ola) { const d = e.vacuna - previo.vacuna; hechos.push(`La vacuna ${d >= 0 ? 'avanza' : 'retrocede'} ${num(Math.abs(d), 1)} puntos.`); }
    hoja(Math.max(0, e.semana - 1)).hechos = hechos;
    $('#cronica').innerHTML = hechos.length ? `<h4>${e.semana > 1 ? 'Semana ' + (e.semana - 1) : 'Origen'}</h4><ul>${hechos.map(h => `<li>${h}</li>`).join('')}</ul>` : '';
    $('#voz').textContent = v.registro.filter(x => x.t !== 'falla').map(x => texto[x.t](x).replace(/<[^>]+>/g, '')).join(' ');
  }

  // ---------- Pintar ----------
  function pintar() {
    if (!e) return;
    if (e.semana && !e.ganador) Sonido.ambiente(true, e.vacuna / 100);
    document.body.dataset.bando = local(); trafico.mapa(vistaMia()); pintarFranja(); pintarCartas(); pintarBando(); pintarRegion(); pintarMarcas(); guiar();
  }
  const vistaMia = () => yo >= 0 ? Motor.vista(e, yo) : Motor.vista(e, Math.max(0, asientos.indexOf('local')));
  const costeFusion = () => orden.fusion.exalta ? Motor.precioExaltar(e, 0) : Motor.FUSION.coste;
  const coste = () => (orden && orden.carta ? Motor.precio(e, yo, orden.carta) : 0) + (orden && orden.fusion ? costeFusion() : 0) + (orden && orden.acciones ? orden.acciones.reduce((s, a, i) => s + ACCION[a.tipo].coste + Motor.recargo(yo, i), 0) : 0);
  const gastoSin = r => { const todas = orden.acciones; orden.acciones = todas.filter(q => q.r !== r); const x = coste(); orden.acciones = todas; return x; };
  const saldo = () => Motor.quien(e, yo).saldo - coste();
  const barra = (v, max, clase = '') => `<div class="barra ${clase}"><i style="width:${Math.max(0, Math.min(100, 100 * v / max))}%"></i></div>`;

  function pintarFranja() {
    if (nivel) {
      const x = Niveles.lista[nivel - 1], [van, son, que] = x.meta(e, hecho);
      $('#franja').innerHTML = `<div class="guia"><p>Nivel ${nivel} de ${Niveles.lista.length}: ${x.nombre}</p><p id="ahora">${yo < 0 ? 'Mira lo que ocurre…' : ''}</p></div>
        <div class="dato ancho c1 objetivo"><span><span>Objetivo</span> <b>${Math.min(van, son)} de ${son} ${que}</b></span>${barra(van, son)}</div>
        ${nivel === 5 ? `<div class="dato ancho" data-info="vacuna" tabindex="0"><span>Vacuna <b>${num(Math.floor(e.vacuna))} %</b></span>${barra(e.vacuna, 100)}</div>` : ''}
        ${nivel > 1 && yo > 0 ? `<div class="recurso mio1" id="esencia" data-info="esencia" tabindex="0">${moneda()}<b>${saldo()}</b> <span>esencia${orden.matraz !== null ? `, +${pagoDe(orden.matraz)}` : ''}</span></div>` : ''}
        ${yo > 0 ? '<button type="button" class="principal" id="confirmar">Terminar semana</button>' : ''}`;
      if ($('#confirmar')) $('#confirmar').onclick = confirmar;
      return;
    }
    const meta = Motor.meta(e), juego = yo >= 0, van = k => Motor.avance(e.ganador ? e : vistaMia(), k), unidad = { total: local() || e.ganador ? ' regiones' : ' vistas', infinito: `, oleada ${e.ola}` }[e.reto] || '';
    let resumen = '';
    const paso = (hecho, texto, donde) => `<button type="button" class="paso ${hecho ? 'hecho' : ''}" data-ir="${donde}">${hecho ? '<span aria-hidden="true">✓</span> ' : ''}${hecho || texto}</button>`;
    if (!juego) {
      resumen = e.ganador ? 'Partida terminada.' : !e.semana && !local() ? 'Un virus desconocido está eligiendo cómo llegar…' : papel !== 'solo' ? 'Esperando a la otra persona…' : 'Resolviendo la semana…';
    } else if (e.semana > 0 && !yo) {
      resumen = paso(orden.carta && HUM[orden.carta].nombre, 'Medida', 'cartas') + paso(orden.matraz !== null && 'Analizar ' + lugar(orden.matraz), 'Analizar', 'matraz') + paso(orden.acciones.map(a => `${ACCION[a.tipo].nombre} en ${lugar(a.r)}`).join(', '), 'Actuar', 'region');
    } else if (e.semana > 0) {
      resumen = paso(orden.carta && CEPA[orden.carta].nombre, 'Mutar', 'cartas') + paso(orden.fusion && (orden.fusion.exalta ? 'Exaltar ' + VIRTUD[orden.fusion.exalta].nombre : TIPO[Motor.clase(orden.fusion.a, orden.fusion.b)]), 'Fusionar', 'cartas')
        + paso(orden.matraz !== null && 'Destilar en ' + lugar(orden.matraz), 'Destilar', 'matraz') + paso(orden.acciones.map(a => `${ACCION[a.tipo].nombre} en ${lugar(a.r)}`).join(', '), `Actuar, hasta ${K.acciones}`, 'region');
    }
    $('#franja').innerHTML = `
      <div class="grande">${e.semana ? 'Semana ' + (e.semana - (e.ganador ? 1 : 0)) : 'Origen'}${enVivo() ? ' <small id="dia"></small>' : ''}</div>
      <div class="dato ancho" data-info="vacuna" tabindex="0"><span>Vacuna <b>${num(Math.floor(e.vacuna))} %</b></span>${barra(e.vacuna, 100)}</div>
      ${e.cepas.map((c, k) => `<div class="dato ancho c${k + 1}"><span><span>${chapa(k + 1)}</span> <b>${num(van(k))} de ${meta}${unidad}</b></span>${barra(van(k), meta)}</div>`).join('')}
      <div class="resumen">${resumen}</div>
      ${e.semana > 0 && local() ? `<div class="recurso" id="muestras" data-info="muestras" tabindex="0"><b>${e.hum.saldo}</b> <span>muestra${e.hum.saldo === 1 ? '' : 's'}</span></div>` : ''}
      ${juego && e.semana > 0 ? `<div class="recurso mio${Math.min(1, yo)}" id="${yo ? 'esencia' : 'muestras'}" data-info="${yo ? 'esencia' : 'muestras'}" tabindex="0">${moneda()}<b>${saldo()}</b> <span>${yo ? 'esencia' : 'muestras'}${orden.matraz !== null ? `, +${pagoDe(orden.matraz)}` : ''}</span></div>` : ''}
      ${!juego || !e.semana ? '' : !enVivo() ? '<button type="button" class="principal" id="confirmar">Terminar semana</button>' : `<div id="reloj" role="group" aria-label="Tiempo">
        <button type="button" id="pausa" aria-pressed="${pausa}" aria-label="Pausa" title="Pausa (P)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${pausa ? 'M7 4v16l13-8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'}"/></svg></button>
        ${VELOCIDADES.map(x => `<button type="button" data-vel="${x}" aria-pressed="${!pausa && vel === x}" aria-label="Velocidad ${x}">×${x}</button>`).join('')}
        <button type="button" id="confirmar" ${papel === 'solo' ? '' : `aria-pressed="${listo}"`} aria-label="${papel === 'solo' ? 'Pasar a la semana siguiente' : 'Listo: pasar de semana si la otra persona también quiere'}" title="${papel === 'solo' ? 'Pasar semana' : 'Listo para pasar de semana'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l11 8-11 8zM16 4h3v16h-3z"/></svg></button></div>
        <i id="corre" aria-hidden="true"></i>`}
      ${e.ganador ? '<button type="button" class="principal" id="resultado">Resultado</button>' : ''}`;
    for (const b of $$('.paso')) b.onclick = () => {
      if (b.dataset.ir !== 'matraz') return panel(b.dataset.ir);
      const v = vistaMia(), mejor = v.reg.map((x, r) => r).filter(r => Motor.puedeMatraz(v, yo, r)).sort((a, b) => v.reg[b].jugo[Math.max(0, yo - 1)] - v.reg[a].jugo[Math.max(0, yo - 1)])[0]; // lleva al más lleno
      if (mejor !== undefined && orden.matraz === null) elegir(mejor); else if (orden.matraz !== null) elegir(orden.matraz); panel('region');
    };
    if ($('#confirmar')) $('#confirmar').onclick = confirmar;
    if ($('#pausa')) { $('#pausa').onclick = () => tiempo(vel, !pausa); for (const b of $$('[data-vel]')) b.onclick = () => tiempo(+b.dataset.vel, false); pintarReloj(); }
    if ($('#resultado')) $('#resultado').onclick = () => $('#final').showModal();
  }

  // ---------- Tiempo en vivo ----------
  const enfocado = () => { const b = document.activeElement; if (!b || b === document.body) return null; if (b.id) return '#' + b.id; const d = b.getAttributeNames().find(x => x.startsWith('data-')); return d && `[${d}="${b.getAttribute(d)}"]`; };
  const conFoco = f => { const foco = enfocado(); f(); if (foco && $(foco)) $(foco).focus({ preventScroll: true }); };
  function tiempo(v, p) { vel = v; pausa = p; conFoco(pintarFranja); mandar(true); }
  function pintarReloj() {
    $('#corre').style.transform = `scaleX(${dia})`; $('#dia').textContent = pausa || parado() ? 'en pausa' : DIAS[Math.min(6, Math.floor(dia * 7))] + (ritmo() < vel ? `, ×${ritmo()}` : '') + (suya.listo ? ', rival listo' : '');
  }
  function anunciar() { // la Humanidad hace pública una medida antes de que entre en vigor: queda media semana para reaccionar
    const a = asientos[0] === 'bot' ? plan.acciones[0] : asientos[0] === 'local' ? orden.acciones[0] : Motor.validar(e, 0, (recibida[0] || {}).orden).acciones[0];
    if (local()) return mostrarAnuncio(a || {});
    anunciada = {}; if (a && papel === 'anfitrion') { Red.enviar({ t: 'anuncio', tipo: a.tipo, r: a.r }, rival); cartel(`Se ha hecho público: ${ACCION[a.tipo].nombre} en ${lugar(a.r)}`); }
  }
  function cartel(t) {
    apuntar(e.semana, t); $('#voz').textContent = t;
    mensajes.push(() => { ensenar('texto', `<p class="ruta">${t}</p>`); Sonido.tocar('alerta'); });
  }
  function mostrarAnuncio(a) {
    anunciada = a;
    if (!anunciada.tipo) return;
    cartel(`La Humanidad prepara: ${ACCION[anunciada.tipo].nombre} en ${lugar(anunciada.r)}`);
    pintarMarcas(); if (sel === anunciada.r) conFoco(pintarRegion);
  }
  let ultimo = performance.now(), aviso = 0;
  setInterval(() => { // jugando en solitario se para con la pestaña oculta o una ventana abierta; en línea no, hay alguien esperando
    const t = performance.now(), solo = papel === 'solo', dt = Math.min(solo ? 0.25 : 2, (t - ultimo) / 1000); ultimo = t;
    if (!enVivo() || (solo && (document.hidden || $('dialog[open]')))) return;
    const bot = asientos.indexOf('bot'); if (bot >= 0 && !plan) plan = Bots.decidir(e, bot, { torpeza });
    if (papel === 'anfitrion' && t - aviso > 500) { aviso = t; mandar(true); }
    if (pausa || parado()) return;
    dia = Math.min(1, dia + dt * ritmo() / SEGUNDOS); pintarReloj();
    if (papel === 'invitado') return;
    if (!anunciada && dia > 0.45) anunciar();
    if (dia >= 1) cerrarSemana();
  }, 100);
  document.addEventListener('keydown', ev => {
    if (!enVivo() || ev.ctrlKey || ev.metaKey || ev.altKey || $('dialog[open]')) return;
    const libre = !ev.target.closest('button, select, input, [role=button]');
    if (ev.key.toLowerCase() === 'p' || (ev.key === ' ' && libre)) { ev.preventDefault(); tiempo(vel, !pausa); }
    if (/^[1-3]$/.test(ev.key)) tiempo(VELOCIDADES[ev.key - 1], false);
  });

  // ---------- Aviso de contagio: quién viaja, qué probabilidad tenía y qué salió ----------
  const MEDIO = { a: 'por aire', m: 'por mar', t: 'por tierra' };
  const CAUSA = { frontera: 'Frontera cerrada', sanidad: 'Sanidad alta', clima: 'Clima distinto', sigilo: 'Poco sigilo', cuarentena: 'Cuarentena', controles: 'Controles sanitarios', suerte: 'Hubo mala suerte' };
  let pendientes = [];
  function callar() { pendientes.forEach(clearTimeout); pendientes = []; mensajes = []; $('#contagio').hidden = true; } // sin quitar(): la guía se mira después de pintar

  // ---------- Mensajes grandes: salen de uno en uno, con cuenta atrás y botón de cierre ----------
  // En solitario el tiempo se para mientras hay uno. En línea no: hay alguien esperando.
  const LEER = 6;
  let mensajes = [], resta = 0, calma = false;
  const viendo = () => !$('#contagio').hidden, parado = () => papel === 'solo' && (viendo() || mensajes.length > 0);
  function ensenar(clase, html) {
    const caja = $('#contagio'); caja.hidden = true; void caja.offsetWidth; // para que la animación empiece de nuevo
    caja.className = clase; resta = LEER; calma = false;
    caja.innerHTML = `<div class="tira">${html}<div class="junto"><button type="button" id="leerCalma">Leer con calma</button><button type="button" class="principal" id="mensajeCierra"></button></div></div>`;
    $('#leerCalma').onclick = () => { calma = true; $('#leerCalma').hidden = true; $('#mensajeCierra').focus({ preventScroll: true }); cuenta(); };
    $('#mensajeCierra').onclick = quitar;
    caja.hidden = false; cuenta(); if (enVivo()) pintarReloj(); guiar();
  }
  function cuenta() { const b = $('#mensajeCierra'), t = mensajes.length ? 'Siguiente' : 'Cerrar', y = calma ? t : `${t} (${Math.ceil(resta)})`; if (b.textContent !== y) { b.textContent = y; b.setAttribute('aria-label', t); } }
  function quitar() {
    const caja = $('#contagio'), foco = caja.contains(document.activeElement); caja.hidden = true;
    if (foco) $('#tituloPartida').focus({ preventScroll: true });
    if (enVivo() && $('#corre')) pintarReloj();
    if (nivel && e && orden) guiar();
  }
  let tic = performance.now();
  setInterval(() => { // con una ventana encima o la pestaña oculta ni salen ni se gastan
    const t = performance.now(), dt = Math.min(0.25, (t - tic) / 1000); tic = t;
    if (document.hidden || $('dialog[open]')) return;
    if (!viendo()) { if (mensajes.length) mensajes.shift()(); return; }
    if (calma) return cuenta();
    resta -= dt; if (resta <= 0) quitar(); else cuenta();
  }, 100);
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && viendo() && !$('dialog[open]')) quitar(); });

  // Todo lo que ha pasado, semana a semana y por jugador: en un mismo equipo nadie lee lo del otro.
  let diario = [];
  const lector = () => yo >= 0 ? yo : Math.max(0, local());
  function hoja(s) { const a = lector(); let x = diario.find(q => q.a === a && q.s === s); if (!x) diario.push(x = { a, s, avisos: [], hechos: [] }); return x; }
  function apuntar(s, t) { const x = hoja(s); if (!x.avisos.includes(t)) x.avisos.push(t); }
  $('#verDiario').onclick = () => {
    const a = lector(), hojas = diario.filter(x => x.a === a && x.avisos.length + x.hechos.length).sort((x, y) => y.s - x.s);
    $('#diarioTexto').innerHTML = hojas.map(x => `<h3>${x.s ? 'Semana ' + x.s : 'Origen'}</h3><ul>${[...x.avisos, ...x.hechos].map(h => `<li>${h}</li>`).join('')}</ul>`).join('') || '<p>Todavía no ha pasado nada.</p>';
    $('#diario').showModal(); $('#diarioTexto').scrollTop = 0;
  };
  $('#diarioCierra').onclick = () => $('#diario').close();
  function avisar(x) {
    const caja = $('#contagio'), bien = x.t === 'llega', tipo = trafico.tipo(x.desde, x.r);
    caja.style.setProperty('--p', x.p); caja.style.setProperty('--d', x.d);
    ensenar(`${bien ? 'bien' : 'mal'} c${x.k + 1}`, `<p class="ruta"><span>${lugar(x.desde)}</span><svg viewBox="0 0 24 24"><path d="${trafico.TRAZO[tipo]}"/></svg><span>${lugar(x.r)}</span></p>
      <p class="que">Viajero infectado ${MEDIO[tipo]}. ${x.p ? `Probabilidad de contagiar: ${pct(x.p)}` : 'No puede entrar'}</p><div class="dado"><i></i><b></b></div>
      <p class="sale">${bien ? 'Contagio' : 'No contagia'}${bien ? '' : `<small>${CAUSA[x.por]}</small>`}</p>`);
    Sonido.tocar('viaja'); pendientes.push(setTimeout(() => Sonido.tocar(bien ? 'prende' : 'falla'), 1050));
  }

  const signo = x => (x > 0 ? '+' : '−') + Math.abs(x);
  const efectos = c => [c.c && `${signo(c.c)} contagio`, c.s && `${signo(c.s)} sigilo`, c.l && `${signo(c.l)} letalidad`].filter(Boolean).join(', ');
  // ---------- Laboratorio: la tabla de mutaciones y el crisol ----------
  const TIPO = { inestable: 'Fusión inestable', pura: 'Fusión pura', estable: 'Fusión estable' };
  const PORQUE = { inestable: 'Cualidades contrarias: dones y deudas al doble.', pura: 'Mismo principio: despierta solo una virtud, reforzada.', estable: 'Despiertan las dos virtudes, con sus deudas.' };
  const niveles = (don, deuda) => Object.keys({ ...don, ...deuda }).map(v => `<li><strong>${VIRTUD[v].nombre}</strong>${don[v] ? `<span class="don">Don: ${VIRTUD[v].don(don[v])}.</span>` : ''}${deuda[v] ? `<span>Deuda: ${VIRTUD[v].deuda(deuda[v])}.</span>` : '<span>Sin deuda.</span>'}</li>`).join('');
  // Dónde va cada mutación: tres ramas alrededor del centro. Lo caliente dentro, lo frío en la punta.
  const COLOCA = { caliente: [104, 0], humedo: [196, -32], seco: [196, 32], frio: [268, 0] }, GIRO = { azufre: -90, sal: 30, mercurio: 150 };
  const sitio = (id, estrecho) => punto(GIRO[CEPA[id].p], CEPA[id].q, estrecho);
  const punto = (giro, hueco, estrecho) => { const [d, g] = COLOCA[hueco], a = (giro + g) * Math.PI / 180; return [d * Math.cos(a) * (estrecho ? 0.66 : 1.22), d * Math.sin(a)]; };
  // Qué pasa con una mutación ahora mismo; de aquí salen el dibujo, el aviso y la descripción.
  function estado(id) {
    const c = e.cepas[0], x = CEPA[id], activo = yo > 0 && e.semana > 0;
    if (c.fus.some(f => f.a === id || f.b === id)) return { clase: 'mia usada', texto: 'Tuya y fusionada' };
    if (c.cartas[id]) return { clase: 'mia', texto: 'Tuya', toca: activo };
    if (activo && orden.carta === id) return { clase: 'puesta', texto: 'La compras al terminar la semana', toca: true };
    if (!Motor.cabe(e, 1, id)) return { clase: 'cerrada', texto: `Ya tienes ${Motor.FUSION.huecos} de ${PRINCIPIO[x.p][0].toLowerCase()}, el máximo` };
    if (!Motor.abierta(c, id)) return { clase: 'cerrada', texto: `Cerrada: antes necesitas ${Motor.ARBOL[id].map(y => CEPA[y].nombre).join(' o ')}` };
    const falta = activo ? Motor.precio(e, 1, id) - saldo() - (orden.carta ? Motor.precio(e, 1, orden.carta) : 0) : 0;
    return falta > 0 ? { clase: 'abierta cara', texto: `Abierta. Te faltan ${falta} de esencia` } : { clase: 'abierta', texto: activo ? 'Puedes comprarla' : 'Abierta', toca: activo };
  }
  function pintarCartas() {
    if (!local()) return pintarMedidas();
    const caja = $('#cartas'), alto = caja.scrollTop, v = vistaMia(), c = v.cepas[0], ids = Object.keys(CEPA);
    const estrecho = innerWidth < 620, an = estrecho ? 420 : 760, X = an / 2, Y = 306, en = id => { const [x, y] = sitio(id, estrecho); return [Math.round(X + x), Math.round(Y + y)]; };
    const linea = (a, b, clase) => { const [x, y] = en(a), [z, w] = en(b); return `<line class="${clase}" x1="${x}" y1="${y}" x2="${z}" y2="${w}"/>`; };
    const puente = (a, b, clase) => { const [x, y] = en(a), [z, w] = en(b), mx = (x + z) / 2 - X, my = (y + w) / 2 - Y; return `<path class="${clase}" d="M${x} ${y}Q${Math.round(X + mx * (estrecho ? 2.6 : 2.7))} ${Math.round(Y + my * (my > 0 ? 2.85 : 2.3))} ${z} ${w}"/>`; }; // las puntas frías se unen por fuera
    const nodo = id => {
      const x = CEPA[id], s = estado(id), [a, b] = en(id), virtud = v.cielo[id], coste = Motor.precio(e, 1, id);
      return `<g class="nodo ${x.p} ${s.clase} ${mezcla.includes(id) ? 'crisol' : ''}" role="button" tabindex="0" data-mut="${id}" data-info="mut:${id}" aria-pressed="${s.clase === 'puesta' || mezcla.includes(id)}" aria-disabled="${!s.toca}" aria-label="${x.nombre}. ${s.texto}.${c.cartas[id] ? '' : ` Cuesta ${coste}.`} ${virtud ? 'Virtud: ' + VIRTUD[virtud].nombre : 'Virtud oculta'}." transform="translate(${a} ${b})">
        <circle class="aura" r="34"/><circle class="cuerpo" r="27"/><path class="dibujo" transform="translate(-14.4 -14.4) scale(1.2)" d="${DIBUJO[id]}"/>
        ${c.cartas[id] ? '' : `<g transform="translate(21 -21)"><circle class="precio" r="11.5"/><text class="num" y="4.5">${coste}</text></g>`}
        <text class="nombre" y="44">${x.nombre}</text><text class="oculta ${virtud ? 'sabida' : ''}" y="59">${virtud ? VIRTUD[virtud].nombre : '?'}</text></g>`;
    };
    const rotulo = Object.entries({ azufre: [X + (estrecho ? 128 : 200), 34], sal: [X + (estrecho ? 150 : 285), estrecho ? 556 : 538], mercurio: [X - (estrecho ? 150 : 285), estrecho ? 556 : 538] }).map(([p, [x, y]]) => `<g class="rotulo ${p}"><text x="${x}" y="${y}">${PRINCIPIO[p][0]}</text><text class="que" x="${x}" y="${y + 17}">${PRINCIPIO[p][1]}, ${Object.keys(c.cartas).filter(id => CEPA[id].p === p).length} de ${Motor.FUSION.huecos}</text></g>`).join('');
    caja.innerHTML = `<div id="arbol"><svg viewBox="0 0 ${an} 584" role="group" aria-label="Árbol de mutaciones">
      ${ids.flatMap(a => Motor.ARBOL[a].filter(b => a < b).map(b => (CEPA[a].q === 'frio' && CEPA[b].q === 'frio' ? puente : linea)(a, b, `rama ${c.cartas[a] && c.cartas[b] ? 'viva' : c.cartas[a] || c.cartas[b] ? 'cerca' : ''}`))).join('')}
      ${c.fus.map(f => linea(f.a, f.b, 'fundida')).join('')}${mezcla.length === 2 ? linea(...mezcla, 'fundida prueba') : ''}${rotulo}${ids.map(nodo).join('')}</svg></div>
      <div id="crisol" aria-label="Crisol">${crisol(v, c)}</div>`;
    caja.scrollTop = alto;
    for (const b of $$('.nodo')) {
      const usar = () => {
        const id = b.dataset.mut;
        if (!estado(id).toca) return verInfo(b);
        if (c.cartas[id]) { orden.fusion = null; mezcla = mezcla.includes(id) ? mezcla.filter(x => x !== id) : [...mezcla.slice(-1), id]; }
        else orden.carta = orden.carta === id ? null : id;
        refrescar(`[data-mut="${id}"]`);
        if (mezcla.length === 2 && c.cartas[id] && estrecho) $('#crisol').scrollIntoView({ block: 'nearest' });
      };
      b.onclick = usar; b.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); usar(); } };
    }
    for (const b of $$('[data-fundir]')) b.onclick = () => { const [a, z] = mezcla, elige = b.dataset.fundir; orden.fusion = orden.fusion && orden.fusion.elige === elige ? null : { a, b: z, elige }; refrescar(`[data-fundir="${elige}"]`); };
    for (const b of $$('[data-exalta]')) b.onclick = () => { const x = b.dataset.exalta; mezcla = []; orden.fusion = orden.fusion && orden.fusion.exalta === x ? null : { exalta: x }; refrescar(`[data-exalta="${x}"]`); };
    const n = yo > 0 && e.semana > 0 ? ids.filter(id => !c.cartas[id] && estado(id).toca).length : 0;
    $('#pestanas [data-panel=cartas]').innerHTML = `Árbol${n && !orden.carta ? ` <i class="aviso1">${n}<span class="oculto"> mutaciones a tu alcance</span></i>` : ''}`;
  }

  // ---------- Medidas: el panel de la Humanidad ----------
  const RAMA = { detectar: ['Detectar', 'Ver antes y saber más'], contener: ['Contener', 'Frenar el contagio'], curar: ['Curar', 'Salvar y vacunar'] }, GIRO_HUM = { detectar: -90, curar: 30, contener: 150 };
  const DIBUJO_HUM = { // trazos de 24x24
    vigilancia: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', muestras: 'M9 3h6M10 3v13a2 2 0 0 0 4 0V3M10 11h4M5 21h14', cooperacion: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    secuencia: 'M8 3c0 6 8 6 8 9s-8 3-8 9M16 3c0 6-8 6-8 9s8 3 8 9M9 5h6M9 19h6', mascarillas: 'M5 9c4-2 10-2 14 0v5c-3 5-11 5-14 0zM5 10H3v3l2 1M19 10h2v3l-2 1M9 12h6', campana: 'M4 10v4l3 .5L16 19V5L7 9.5zM8 15l1 5h2.5M19 9.5a4 4 0 0 1 0 5',
    ayuda: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', controles: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6.5 12h11', personal: 'M12 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 21c0-5 3-8 7-8s7 3 7 8M12 15v4M10 17h4',
    antivirales: 'M7 17a4.2 4.2 0 0 1 0-6l4-4a4.2 4.2 0 0 1 6 6l-4 4a4.2 4.2 0 0 1-6 0zM9 9l6 6', anticuerpos: 'M12 21v-9M12 12 6 5M12 12l6-7M9 5 5.5 8.5M15 5l3.5 3.5', ensayo: 'M14 4l6 6M17 7l-9 9-3 1 1-3 9-9M10 10l3 3M5 17l-2 4',
  };
  const lugarHum = id => [GIRO_HUM[HUM[id].rama], ['caliente', 'humedo', 'seco', 'frio'][Object.keys(HUM).filter(x => HUM[x].rama === HUM[id].rama).indexOf(id)]];
  function estadoHum(id) {
    const x = HUM[id], n = e.hum.cartas[id] || 0, activo = !yo && e.semana > 0, mia = n ? 'mia' : 'abierta';
    if (activo && orden.carta === id) return { clase: 'puesta', texto: 'La pones en marcha al terminar la semana', toca: true };
    if (n >= x.max) return { clase: 'mia', texto: 'En marcha, al máximo' };
    if (!Motor.dispone(e.hum, id)) return { clase: 'cerrada', texto: `Cerrada: antes necesitas ${x.tras.map(y => HUM[y].nombre).join(' o ')}` };
    const falta = activo ? Motor.precio(e, 0, id) - saldo() - (orden.carta ? Motor.precio(e, 0, orden.carta) : 0) : 0;
    return falta > 0 ? { clase: mia + ' cara', texto: `Te faltan ${falta} muestras` } : { clase: mia + ' mas', texto: activo ? n ? 'Puedes repetirla' : 'Puedes ponerla en marcha' : 'Abierta', toca: activo };
  }
  function pintarMedidas() {
    const caja = $('#cartas'), alto = caja.scrollTop, v = vistaMia(), c = v.cepas[0], juega = !yo && e.semana > 0;
    const conocida = v.reg.some(r => r.det && r.inf[0] > 0), hechas = v.hum.cartas, ids = Object.keys(HUM);
    const estrecho = innerWidth < 620, an = estrecho ? 420 : 760, X = an / 2, Y = 306, en = id => { const [g, h] = lugarHum(id), [x, y] = punto(g, h, estrecho), aire = estrecho && (h === 'humedo' || h === 'seco') ? 1.22 : 1; return [Math.round(X + x * aire), Math.round(Y + y)]; };
    const linea = (de, a, clase) => `<line class="rama ${clase}" x1="${de[0]}" y1="${de[1]}" x2="${en(a)[0]}" y2="${en(a)[1]}"/>`;
    const nodo = id => {
      const x = HUM[id], s = estadoHum(id), [a, b] = en(id), n = hechas[id] || 0, coste = Motor.precio(e, 0, id), [uno, ...resto] = x.nombre.split(' ');
      return `<g class="nodo ${x.rama} ${s.clase}" role="button" tabindex="0" data-medida="${id}" data-info="med:${id}" aria-pressed="${s.clase === 'puesta'}" aria-disabled="${!s.toca}" aria-label="${x.nombre}. ${s.texto}. ${n < x.max ? `Cuesta ${coste}. ` : ''}Hecha ${n} de ${x.max}." transform="translate(${a} ${b})">
        <circle class="aura" r="34"/><circle class="cuerpo" r="27"/><path class="dibujo" transform="translate(-14.4 -14.4) scale(1.2)" d="${DIBUJO_HUM[id]}"/>
        ${n < x.max ? `<g transform="translate(21 -21)"><circle class="precio" r="11.5"/><text class="num" y="4.5">${coste}</text></g>` : ''}
        <text class="nombre" y="44">${uno}</text>${resto.length ? `<text class="nombre" y="59">${resto.join(' ')}</text>` : ''}${x.max > 1 ? `<text class="oculta ${n ? 'sabida' : ''}" y="${resto.length ? 74 : 59}">${n} de ${x.max}</text>` : ''}</g>`;
    };
    const rotulo = Object.entries({ detectar: [X + (estrecho ? 128 : 200), 34], curar: [X + (estrecho ? 150 : 285), estrecho ? 556 : 538], contener: [X - (estrecho ? 150 : 285), estrecho ? 556 : 538] }).map(([r, [x, y]]) => `<g class="rotulo ${r}"><text x="${x}" y="${y}">${RAMA[r][0]}</text><text class="que" x="${x}" y="${y + 17}">${RAMA[r][1]}</text></g>`).join('');
    caja.innerHTML = `<div id="arbol" class="hum"><svg viewBox="0 0 ${an} 584" role="group" aria-label="Árbol de la Humanidad">
      ${ids.flatMap(id => HUM[id].tras.length ? HUM[id].tras.map(a => linea(en(a), id, hechas[a] && hechas[id] ? 'viva' : hechas[a] ? 'cerca' : '')) : [linea([X, Y], id, hechas[id] ? 'viva' : 'cerca')]).join('')}
      <circle class="centro" cx="${X}" cy="${Y}" r="20"/><path class="centro" transform="translate(${X - 12} ${Y - 12})" d="${DIBUJO.sal}"/>${rotulo}${ids.map(nodo).join('')}</svg></div>
      <div id="crisol" aria-label="Informe del virus"><h3>Informe del virus</h3>${conocida ? `<p>${naturaleza(c.diseno)}, ${rasgosDe(c.diseno)}.</p>
        <ul class="virtudes">${Object.keys(c.cartas).map(id => `<li><strong>${CEPA[id].nombre}</strong><span>${[efectos(CEPA[id]), CEPA[id].texto].filter(Boolean).join('. ')}</span></li>`).join('')}</ul>
        ${Object.keys(c.don).length ? `<h3>Sus virtudes</h3><ul class="virtudes">${niveles(c.don, c.deuda)}</ul>` : '<p>Aún no ha fusionado mutaciones.</p>'}` : '<p>No has detectado ningún brote. Usa Rastreo en una región: mira también en sus vecinas.</p>'}</div>`;
    caja.scrollTop = alto;
    for (const b of $$('.nodo')) {
      const usar = () => { const id = b.dataset.medida; if (!estadoHum(id).toca) return verInfo(b); orden.carta = orden.carta === id ? null : id; refrescar(`[data-medida="${id}"]`); };
      b.onclick = usar; b.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); usar(); } };
    }
    const n = juega ? ids.filter(id => estadoHum(id).toca).length : 0;
    $('#pestanas [data-panel=cartas]').innerHTML = `Árbol${n && !orden.carta ? ` <i class="aviso1">${n}<span class="oculto"> medidas a tu alcance</span></i>` : ''}`;
  }

  // ---------- Descripciones: al pasar el ratón, con el teclado o manteniendo pulsado ----------
  function textoInfo(clave) {
    const [que, id] = clave.split(':');
    if (que === 'mut') {
      const x = CEPA[id], v = vistaMia(), c = v.cepas[0], virtud = v.cielo[id], abre = Motor.ARBOL[id].filter(y => !c.cartas[y]).map(y => CEPA[y].nombre), s = estado(id);
      return `<h3>${x.nombre}</h3><p class="tenue">${PRINCIPIO[x.p][0]}, ${CUALIDAD[x.q].toLowerCase()}</p><p>${[efectos(x), x.texto].filter(Boolean).join('. ').replace(/(^|\. )(\p{L})/gu, (m, a, b) => a + b.toUpperCase())}.</p>
        ${virtud ? `<ul class="virtudes">${niveles({ [virtud]: 1 }, { [virtud]: 1 })}</ul>` : '<p class="tenue">Virtud oculta. La descubres al comprarla.</p>'}
        ${c.cartas[id] ? '' : `<p>Cuesta <b>${Motor.precio(e, 1, id)}</b>${Motor.afin(c.diseno, id) ? ', con 1 de rebaja por tu naturaleza' : ''}. ${abre.length ? `Lleva a ${abre.join(', ')}.` : ''}</p>`}<p><strong>${s.texto}.</strong></p>`;
    }
    if (que === 'med') {
      const x = HUM[id], n = e.hum.cartas[id] || 0, abre = Object.keys(HUM).filter(y => HUM[y].tras.includes(id) && !Motor.dispone(e.hum, y)).map(y => HUM[y].nombre);
      return `<h3>${x.nombre}</h3><p class="tenue">${RAMA[x.rama][0]}${x.max > 1 ? `, hecha ${n} de ${x.max} veces` : ''}</p><p>${x.texto}</p>${n < x.max ? `<p>Cuesta <b>${Motor.precio(e, 0, id)}</b>. Cada medida encarece las siguientes en ${K.subeHum}.${abre.length ? ` Lleva a ${abre.join(' y ')}.` : ''}</p>` : ''}<p><strong>${estadoHum(id).texto}.</strong></p>`;
    }
    const v = vistaMia();
    return {
      ...(local() ? {} : { Contagio: '<h3>Contagio</h3><p>Lo rápido que se extiende el virus. Lo frenan las cuarentenas y las mascarillas.</p>', Sigilo: '<h3>Sigilo</h3><p>Cuanto más tiene, más tardas en detectarlo. Con Rastreo lo encuentras igual.</p>', Letalidad: '<h3>Letalidad</h3><p>Cuánta estabilidad pierde una región por sus infectados. La bajan los hospitales y los antivirales.</p>' }),
      ...(!local() ? {} : { Contagio: '<h3>Contagio</h3><p>Cuánta gente nueva infectas cada semana.</p>', Sigilo: '<h3>Sigilo</h3><p>Tarda más en detectarte la Humanidad. Mientras no te detecta en una región, tu matraz está a salvo.</p>', Letalidad: '<h3>Letalidad</h3><p>Cuánta estabilidad pierde una región por tus infectados. También te hace más visible.</p>' }),
      vacuna: `<h3>Vacuna</h3><p>Si llega al 100 %, ${local() ? 'pierdes' : 'ganas'}. Avanza sola cada semana, y más por cada región donde se detecta el virus: ahora ${v.reg.filter(r => r.det && r.caida < 0).length}.</p>`,
      esencia: `<h3>Esencia</h3><p>Con ella mutas, fusionas y actúas. Sale de los matraces: cada región con un 1 % de infectados suma una gota por semana, hasta 3.</p><p>Destilas un matraz por semana: 1 gota da ${K.pago[1]}, 2 dan ${K.pago[2]} y 3 dan ${K.pago[3]}. La gastas a partir de la semana siguiente.</p>`,
      muestras: !local() ? `<h3>Muestras</h3><p>Con ellas pagas medidas y acciones. Recibes ${K.ingresoHum} por semana y ${K.ayuda} cuando colapsa una región.</p><p>Analiza un matraz por semana donde hayas detectado al virus: 1 gota da ${K.pago[1]}, 2 dan ${K.pago[2]} y 3 dan ${K.pago[3]}. Se lo quitas a él. Si los dos vais al mismo, os lo repartís.</p>` : `<h3>Muestras de la Humanidad</h3><p>Con ellas paga sus medidas. Cada semana analiza un matraz tuyo en una región donde te haya detectado, y lo vacía. Si los dos vais al mismo, os lo repartís.</p><p>También recibe ${K.ingresoHum} fija por semana y ${K.ayuda} cuando colapsa una región.</p>`,
    }[que] || '';
  }
  function verInfo(el) {
    const caja = $('#info'); if (!e) return;
    caja.innerHTML = textoInfo(el.dataset.info); caja.hidden = false; el.setAttribute('aria-describedby', 'info');
    const a = el.getBoundingClientRect(), b = caja.getBoundingClientRect(), m = 10;
    let x = a.right + m, y = a.top + a.height / 2 - b.height / 2;
    if (x + b.width > innerWidth - m) x = a.left - b.width - m;
    if (x < m) { x = a.left + a.width / 2 - b.width / 2; y = a.top - b.height - m; if (y < m) y = a.bottom + m; }
    caja.style.left = Math.max(m, Math.min(innerWidth - b.width - m, x)) + 'px'; caja.style.top = Math.max(m, Math.min(innerHeight - b.height - m, y)) + 'px';
  }
  function cerrarInfo() { $('#info').hidden = true; }
  {
    const de = ev => ev.target.closest && ev.target.closest('[data-info]'); let espera = 0, mantenido = false;
    document.addEventListener('pointerover', ev => { if (ev.pointerType !== 'mouse') return; const x = de(ev); if (x) verInfo(x); else cerrarInfo(); });
    document.addEventListener('focusin', ev => { const x = de(ev); if (x && x.matches(':focus-visible')) verInfo(x); else if (!x) cerrarInfo(); });
    document.addEventListener('pointerdown', ev => { mantenido = false; clearTimeout(espera); if (ev.pointerType === 'mouse') return; cerrarInfo(); const x = de(ev); if (x) espera = setTimeout(() => { mantenido = true; verInfo(x); }, 380); });
    for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => clearTimeout(espera));
    document.addEventListener('click', ev => { if (mantenido) { mantenido = false; ev.preventDefault(); ev.stopPropagation(); } }, true); // mantener pulsado enseña, no compra
    document.addEventListener('contextmenu', ev => { if (de(ev)) ev.preventDefault(); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') cerrarInfo(); });
    let ancho = innerWidth < 620; addEventListener('resize', () => { cerrarInfo(); if (e && ancho !== innerWidth < 620) { ancho = !ancho; pintarCartas(); } });
  }
  function crisol(v, c) {
    const F = Motor.FUSION, vivas = Object.keys(c.don), partes = [];
    const gasto = orden && orden.fusion ? costeFusion() : 0, libre = yo > 0 ? saldo() + gasto : 0;
    if (mezcla.length === 2) {
      const [a, b] = mezcla, tipo = Motor.clase(a, b), espera = c.fus.length && !Motor.etapa(e);
      const aviso = c.fus.length >= Motor.maxFus(c) ? 'Ya has hecho todas tus fusiones.' : espera ? `La segunda fusión llega con el primer colapso o en la semana ${F.semana}.` : libre < F.coste ? `Te faltan ${F.coste - libre}.` : '';
      const boton = (elige, t) => `<button type="button" data-fundir="${elige}" aria-pressed="${!!orden.fusion && orden.fusion.elige === elige}" ${aviso ? 'disabled' : ''}>${t} <span>${F.coste} ${moneda()}</span></button>`;
      const opciones = tipo === 'pura' && v.cielo[a] !== v.cielo[b] ? [a, b] : [a];
      partes.push(`<h3>${TIPO[tipo]}</h3><p>${CEPA[a].nombre} y ${CEPA[b].nombre}. ${PORQUE[tipo]}${c.fus.length === F.max - 1 && Motor.maxFus(c) === F.max ? ' <strong>Es la Piedra: esta fusión no deja deuda.</strong>' : ''}</p>
        ${opciones.map(x => { const r = Motor.fundir(v, 0, { a, b, elige: x }); return `<ul class="virtudes">${niveles(r.don, r.deuda)}</ul>${boton(x, tipo === 'pura' ? 'Fusionar con ' + VIRTUD[v.cielo[x]].nombre : 'Fusionar')}`; }).join('')}${aviso ? `<p>${aviso}</p>` : ''}`);
    } else if (mezcla.length === 1) partes.push(`<h3>Crisol</h3><p>${CEPA[mezcla[0]].nombre} esconde <strong>${VIRTUD[v.cielo[mezcla[0]]].nombre}</strong>. Elige otra mutación tuya para fusionarlas.</p><ul class="virtudes">${niveles({ [v.cielo[mezcla[0]]]: 1 }, { [v.cielo[mezcla[0]]]: 1 })}</ul>`);
    if (!mezcla.length || vivas.length) partes.push(vivas.length ? `<h3>Virtudes despiertas</h3><p>Fusiones: ${c.fus.length} de ${Motor.maxFus(c)}. Exaltar sube un nivel el don y la deuda; ocupa la fusión de la semana.</p>${vivas.map(x => { const p = Motor.precioExaltar(e, 0), falta = p - libre; return `<ul class="virtudes">${niveles({ [x]: c.don[x] }, c.deuda[x] ? { [x]: c.deuda[x] } : {})}</ul>${yo > 0 ? `<button type="button" data-exalta="${x}" aria-pressed="${!!orden.fusion && orden.fusion.exalta === x}" ${falta > 0 ? 'disabled' : ''}>Exaltar ${VIRTUD[x].nombre} <span>${falta > 0 ? 'Te faltan ' + falta : p + ' ' + moneda()}</span></button>` : ''}`; }).join('')}`
      : `<h3>Crisol</h3><p>${Object.keys(c.cartas).length < 2 ? 'Compra dos mutaciones: podrás fusionarlas y despertar sus virtudes.' : 'Toca dos mutaciones tuyas para ver qué darían juntas.'} Comprar una revela su virtud. Caben ${F.huecos} de cada principio.</p>`);
    return partes.join('');
  }

  function pintarBando() {
    const a = yo >= 0 ? yo : Math.max(0, asientos.indexOf('local')), v = vistaMia();
    const k = a > 0 ? a - 1 : Motor.lider(v), c = v.cepas[k];
    const conocida = a > 0 || v.reg.some(r => r.det && r.inf[k] > 0);
    virus.forma(conocida ? c : { c: 0, s: 0, l: 0 }, conocida ? Escena.COLORES[k] : null);
    const medidor = (t, x) => `<div class="medidor" data-info="${t}" tabindex="0"><span>${t}</span>${barra(Math.max(0, x), 10)}<b>${num(x)}</b></div>`;
    const ficha = `${medidor('Contagio', c.c)}${medidor('Sigilo', c.s)}${medidor('Letalidad', c.l)}`;
    const rasgos = Object.keys(a ? c.cartas : e.hum.cartas).map(id => Motor.cartasDe(a)[id].nombre + ((a ? c : e.hum).cartas[id] > 1 ? ' ×' + (a ? c : e.hum).cartas[id] : ''));
    $('#ficha').className = conocida ? 'c' + (k + 1) : '';
    $('#ficha').innerHTML = a > 0 ? `<h3>${chapa(a)}</h3><p class="rasgos">${naturaleza(c.diseno)}, ${rasgosDe(c.diseno)}</p>${ficha}${rasgos.length ? `<p class="rasgos">${rasgos.join(', ')}</p>` : ''}`
      : `<h3>Humanidad</h3>${conocida ? `<p class="rasgos">Amenaza principal: ${chapa(k + 1)}</p>${ficha}` : '<p class="rasgos">Todavía no hay ninguna cepa identificada.</p>'}${rasgos.length ? `<p class="rasgos">Medidas: ${rasgos.join(', ')}</p>` : ''}`;
  }

  function pintarMarcas() {
    const vm = vistaMia(), a1 = Math.max(yo, asientos.indexOf('local'));
    $$('.marca').forEach((b, r) => {
      const reg = vm.reg[r], w = W.regiones[r], total = Motor.suma(reg.inf), k = reg.inf.indexOf(Math.max(...reg.inf));
      const medidas = [reg.cuar > 0 && icono('cuar', 'en cuarentena'), reg.cierre > 0 && icono('cierre', 'fronteras cerradas'), reg.hosp > 0 && icono('hosp', 'hospital de campaña')].filter(Boolean).join('');
      b.className = `marca ${r === sel ? 'sel' : ''} ${anunciada && anunciada.r === r ? 'avisada' : ''} ${reg.caida >= 0 ? 'caida c' + (reg.caida + 1) : total > 0 ? 'foco c' + (k + 1) : ''}`;
      b.innerHTML = `<b>${reg.caida >= 0 ? FORMA[reg.caida + 1] : w.valor}</b><u>${medidas}</u>${reg.jugo[Math.max(0, a1 - 1)] >= 1 ? frasco(reg.jugo[Math.max(0, a1 - 1)], orden && orden.matraz === r) : ''}<span>${w.nombre}${total > 0 && reg.caida < 0 ? ' ' + pct(total) : ''}</span>`;
      b.setAttribute('aria-label', `${w.nombre}, vale ${w.valor}. ${reg.caida >= 0 ? 'Colapsada por ' + NOMBRE[reg.caida + 1] : `Infectados ${pct(total)}, estabilidad ${num(Math.ceil(reg.est))}`}${reg.cuar > 0 ? ', en cuarentena' : ''}${reg.cierre > 0 ? ', fronteras cerradas' : ''}${reg.jugo[Math.max(0, a1 - 1)] >= 1 ? `, matraz con ${Math.floor(reg.jugo[Math.max(0, a1 - 1)])} de 3 gotas` : ''}`);
      b.setAttribute('aria-pressed', r === sel);
    });
  }

  function pintarRegion() {
    const caja = $('#region');
    if (e.semana === 0 && locales() === 1) { caja.innerHTML = ''; return; }
    if (sel < 0 && e.semana === 0) { caja.innerHTML = '<h3>Elige dónde naces</h3><p class="datos consigna">Toca una región del mapa. Nacerás adaptado a su clima.</p>'; return; }
    if (sel < 0) { caja.innerHTML = '<h3>Elige una región</h3><p class="datos">Toca el mapa o un número. El número es lo que vale la región si colapsa.</p>'; return; }
    const v = vistaMia(), reg = v.reg[sel], w = W.regiones[sel];
    const cab = `<h3>${w.nombre}</h3><p class="datos">Vale ${w.valor}. ${num(w.pob)} millones de personas, clima ${CLIMA[w.clima]}, sanidad ${SANIDAD[w.sanidad]}.</p>`;
    if (e.semana === 0) {
      caja.innerHTML = cab + `${yo > 0 ? `<p class="bloque">Naces con el <b>${pct(w.brote)}</b> infectado. Las regiones aisladas empiezan con más.${Motor.tiene(e.cepas[yo - 1], 'gemelo') ? ` Tu gemelo nacerá en <b>${lugar(Motor.gemela(sel))}</b>.` : ''}</p>` : ''}<p class="datos bloque">Conecta con ${Motor.vecinos[sel].map(x => lugar(x.r)).join(', ')}.</p>${yo > 0 ? '<div class="acciones"><button type="button" class="principal" id="nacer">Nacer aquí</button></div>' : ''}`;
      if ($('#nacer')) $('#nacer').onclick = () => { orden.foco = sel; confirmar(); };
      return;
    }
    const lineas = reg.inf.map((x, k) => x > 0 ? `<div class="linea c${k + 1}"><span>${chapa(k + 1)}</span><b>${pct(x)}<span class="letal">, letalidad ${num(Motor.letalidadEfectiva(v, k, sel), 1)}</span></b></div>` : '').join('');
    const oculta = yo === 0 && !reg.det && reg.caida < 0;
    let html = cab + `<div class="bloque firme">${reg.caida >= 0 ? `<div class="linea c${reg.caida + 1}"><span>Colapsada por</span><b>${chapa(reg.caida + 1)}</b></div>` : `<div class="linea"><span>Estabilidad</span><b>${num(Math.ceil(reg.est))}</b></div>${barra(reg.est, 100)}`}</div>
      <div class="bloque">${lineas || `<p class="datos">${oculta ? 'Sin brotes detectados. Puede haber casos que no ves.' : 'Sin infectados.'}</p>`}
      ${reg.inm > 0 ? `<div class="linea"><span>Inmunes</span><b>${pct(reg.inm)}</b></div>` : ''}${reg.m > 0 ? `<div class="linea"><span>Muertos</span><b>${pct(reg.m)}</b></div>` : ''}</div>`;
    const activas = [reg.cuar > 0 && `cuarentena (${reg.cuar})`, reg.cierre > 0 && `fronteras cerradas (${reg.cierre})`, reg.hosp > 0 && `hospital (${reg.hosp})`].filter(Boolean);
    if (activas.length) html += `<p class="datos bloque">Activo, semanas que quedan: ${activas.join(', ')}.</p>`;
    if (anunciada && anunciada.r === sel) html += `<p class="amenaza bloque">La Humanidad prepara aquí: <b>${ACCION[anunciada.tipo].nombre}</b>. Llega al acabar la semana.</p>`;
    if (yo > 0 && !(reg.inf[yo - 1] > 0)) html += riesgo(v);
    if (yo >= 0) {
      const f = Motor.resolver(v, asientosVacios(yo, orden)).reg[sel], a = Motor.suma(reg.inf), b = Motor.suma(f.inf);
      if ((a > 0 || b > 0) && !e.ganador) html += `<p class="prevision">Si nadie más actúa, la próxima semana: infectados ${pct(a)} → <b>${pct(b)}</b>${reg.caida < 0 ? `, estabilidad ${num(Math.ceil(reg.est))} → <b>${num(Math.ceil(f.est))}</b>` : ''}.</p>`;
      const otras = orden.acciones.filter(q => q.r !== sel), extra = Motor.recargo(yo, otras.length), lleno = otras.length >= Motor.maxAcciones(e, yo);
      const libre = saldo() + coste() - gastoSin(sel); // cambiar de acción en la misma región devuelve la anterior
      if (otras.length) html += `<p class="datos bloque">Ya actúas en ${otras.map(q => lugar(q.r)).join(' y ')}.${lleno ? '' : ` Aquí cada acción cuesta ${extra} más.`}</p>`;
      if (yo > 0 && reg.inf[yo - 1] + reg.jugo[yo - 1] > 0) {
        const g = Motor.gotas(e, yo - 1, sel), puesto = orden.matraz === sel;
        html += `<div class="matraz">${frasco(g, puesto)}<div><strong>Matraz: ${g} de 3 gotas</strong><span>${g ? `Destilar da ${K.pago[g]}${g < 3 ? `; lleno, ${K.pago[3]}` : ''}.` : 'La primera gota cae esta semana si hay un 1 % de infectados.'}${reg.det && g ? ' Aquí te han detectado: la Humanidad puede vaciarlo. Si coincidís, te llevas la mitad.' : ''}</span></div>
          <button type="button" id="destilar" aria-pressed="${puesto}" ${g ? '' : 'disabled'}>${puesto ? 'Destilas aquí' : orden.matraz !== null ? 'Destilar aquí en su lugar' : 'Destilar'}${g ? ` <span>+${K.pago[g]} ${moneda()}</span>` : ''}</button></div>`;
      }
      if (!yo && Motor.puedeMatraz(e, 0, sel)) {
        const g = Motor.gotas(e, 0, sel), puesto = orden.matraz === sel;
        html += `<div class="matraz">${frasco(g, puesto)}<div><strong>Matraz: ${g} de 3 gotas</strong><span>Analizarlo da ${K.pago[g]} muestras y se lo quita al virus. Si él lo destila esta semana, os lo repartís.</span></div>
          <button type="button" id="destilar" aria-pressed="${puesto}">${puesto ? 'Analizas aquí' : orden.matraz !== null ? 'Analizar aquí en su lugar' : 'Analizar'} <span>+${K.pago[g]} ${moneda()}</span></button></div>`;
      }
      html += `<div class="acciones">${Object.entries(ACCION).filter(([, x]) => (x.lado === 'hum') === (yo === 0)).map(([tipo, x]) => {
        const puesta = orden.acciones.some(q => q.tipo === tipo && q.r === sel), puede = Motor.puedeAccion(e, yo, tipo, sel);
        const cuesta = x.coste + extra;
        const aviso = !puede ? motivo(tipo, reg) : lleno ? 'Ya has usado todas tus acciones.' : cuesta > libre ? `Te faltan ${cuesta - libre}.` : '';
        return `<button type="button" class="accion" data-tipo="${tipo}" aria-pressed="${puesta}" ${!puesta && aviso ? 'disabled' : ''}><b>${x.nombre}</b><span>${cuesta} ${moneda()}</span><small>${!puesta && aviso || x.texto}</small></button>`;
      }).join('')}</div>`;
    }
    caja.innerHTML = html;
    if ($('#destilar')) $('#destilar').onclick = () => { orden.matraz = orden.matraz === sel ? null : sel; refrescar('#destilar'); };
    for (const b of $$('.accion')) b.onclick = () => {
      const tipo = b.dataset.tipo, quitar = b.getAttribute('aria-pressed') === 'true';
      orden.acciones = orden.acciones.filter(q => q.r !== sel); if (!quitar) orden.acciones.push({ tipo, r: sel });
      refrescar(`[data-tipo="${tipo}"]`);
    };
  }
  const FACTOR = { sanidad: 'sanidad', clima: 'clima distinto', sigilo: 'tu sigilo', cuarentena: 'cuarentena', controles: 'controles' };
  function riesgo(v) { // los mismos números que usa el motor
    const llega = Motor.viajeros(v, yo - 1, sel), { p, por } = Motor.prende(v, yo - 1, sel);
    if (!Motor.vecinos[sel].some(x => v.reg[x.r].inf[yo - 1] > 0)) return '';
    return llega <= 0 ? '<p class="prevision">Ningún viajero infectado puede entrar: la frontera está cerrada.</p>'
      : `<p class="prevision">Esta semana llega un viajero infectado con un <b>${pct(llega)}</b>. Si llega, tiene un <b>${pct(p)}</b> de contagiar la región${Object.keys(por).length ? ` (${Object.entries(por).map(([q, x]) => `${FACTOR[q]} ${signo(Math.round(x * 100))}`).join(', ')})` : ''}.</p>`;
  }
  const motivo = (tipo, reg) => tipo === 'salto' ? (reg.inf[yo - 1] > 0 ? 'Ya estás aquí.' : 'Necesitas un 1 % de infectados en una región vecina.') : yo ? 'No estás en esta región.' : 'La región ya ha colapsado.';
  const asientosVacios = (a, o) => Array.from({ length: e.cepas.length + 1 }, (_, i) => i === a ? o : null);
  function refrescar(foco) { Sonido.tocar('pone'); mandar(); pintar(); const b = $(foco); if (b) b.focus({ preventScroll: true }); }

  // ---------- Mapa ----------
  function elegir(r, girar = true) {
    sel = r; globo.seleccionar(r);
    if (r >= 0 && girar) globo.mirar(...W.regiones[r].centro);
    if (e) { pintarRegion(); pintarMarcas(); guiar(); }
  }
  function panel(p) { cerrarInfo(); const cambia = p !== $('#partida').dataset.panel; $('#partida').dataset.panel = p; if (cambia) $('#cartas').scrollTop = 0; // el árbol se abre por arriba
    for (const b of $$('#pestanas [data-panel]')) b.setAttribute('aria-current', b.dataset.panel === p);
    if (e && yo >= 0 && nivel) guiar(); else if (cambia && p === 'cartas' && e && e.semana && yo >= 0 && papel === 'solo') Guia.aviso(yo ? 'arbol' : 'arbolHum'); }
  $$('#pestanas [data-panel]').forEach(b => { b.onclick = () => panel(b.dataset.panel); });
  $('#marcas').innerHTML = W.regiones.map(() => '<button type="button" class="marca"></button>').join('');
  $$('.marca').forEach((b, r) => {
    b.onclick = ev => { elegir(r); panel('region'); if (!ev.detail && ev.isTrusted) $('#region').focus(); }; // con teclado, directo a las acciones
    b.onfocus = () => { if (b.matches(':focus-visible')) globo.mirar(...W.regiones[r].centro); };
  });
  const marcas = $$('.marca');
  globo.alTocar = r => { if (e && r >= 0) { elegir(r, false); panel('region'); } };
  globo.alDibujar = () => {
    if (!e) return;
    trafico.dibujar();
    const caja = $('#mundo').getBoundingClientRect();
    marcas.forEach((b, r) => {
      const p = globo.proyectar(r), z = Math.max(0, Math.min(1, (p.z - 0.12) * 5));
      b.style.transform = `translate(${(p.x - caja.left).toFixed(1)}px,${(p.y - caja.top).toFixed(1)}px) translate(-50%,-11px)`;
      b.style.opacity = z; b.style.pointerEvents = z > 0.4 ? '' : 'none';
    });
  };
  $('#vistaPlana').onclick = ev => { const p = ev.target.getAttribute('aria-pressed') !== 'true'; ev.target.setAttribute('aria-pressed', p); globo.plano(p); };
  $('#mas').onclick = () => globo.acercar(1.35); $('#menos').onclick = () => globo.acercar(1 / 1.35);
  let seguro = 0; // si la partida no está guardada, salir pide un segundo toque
  $('#salir').onclick = ev => { if (guardado || nivel || Date.now() - seguro < 3000) { seguro = 0; ev.target.textContent = 'Salir'; return portada(); } seguro = Date.now(); ev.target.textContent = '¿Seguro?'; setTimeout(() => { ev.target.textContent = 'Salir'; }, 3000); };

  for (const d of ['#final']) { $(d).oncancel = ev => ev.preventDefault(); $(d).onkeydown = ev => { if (ev.key === 'Escape') ev.preventDefault(); }; } // con Escape quedaría la partida a medias


  // ---------- En línea ----------
  // El anfitrión lleva la partida y manda a la otra persona solo lo que su bando puede ver. Las reglas las vuelve a comprobar el motor.
  const NO_DISPONIBLE = 'El juego en línea no está disponible aquí. Abre el juego desde su página web.';
  const estadoSala = t => { $('#salaEstado').textContent = t; };
  function difundir() { if (papel === 'anfitrion') Red.enviar({ t: 'estado', asiento: 1 - local(), modo, nombre: NOMBRE[1], estado: Motor.vista(e, 1 - local()) }, rival); }
  function mandar(soloReloj) { // cada cambio sale al momento: cuando acaba la semana, el anfitrión ya lo tiene
    if (papel === 'solo' || !e || !e.semana && papel === 'anfitrion') return;
    const m = { t: 'reloj', semana: e.semana, vel, pausa, listo };
    if (papel === 'anfitrion') return Red.enviar({ ...m, dia }, rival);
    Red.enviar(soloReloj === true ? m : { ...m, t: 'orden', orden });
  }
  function ajeno(m) { // lo que la otra persona hace con el tiempo
    if (!e || m.semana !== e.semana) return;
    const antes = JSON.stringify([pausa, suya]);
    suya = { vel: VELOCIDADES.includes(m.vel) ? m.vel : 1, listo: m.listo === true };
    if (papel === 'invitado') { if (m.dia >= 0 && m.dia <= 1) dia = m.dia; }
    if (m.t === 'reloj') pausa = m.pausa === true;
    if (enVivo() && antes !== JSON.stringify([pausa, suya])) conFoco(pintarFranja);
  }
  // Si alguien cierra de golpe, la conexión tarda en enterarse: un saludo cada 3 s y, sin noticias en 20, se da por ido.
  let oido = 0;
  setInterval(() => {
    if (papel === 'solo' || !e || (papel === 'anfitrion' && !rival)) return;
    Red.enviar({ t: 'sigo' }, rival);
    if (performance.now() - oido < 20000 || e.ganador) return;
    if (papel === 'anfitrion') seFue(); else cortar('Se ha perdido la conexión con la otra persona.');
  }, 3000);
  addEventListener('pagehide', () => { if (papel !== 'solo') Red.cerrar(); });
  function seFue() {
    rival = null; if (!e || e.ganador) return;
    asientos[1 - local()] = 'bot'; papel = 'solo'; pausa = false; listo = suya.listo = false; Red.cerrar();
    if (yo >= 0) pintar(); revisar(); setTimeout(() => { if (e) cartel('La otra persona se ha desconectado. Sigue un bot en su lugar.'); }, 300); // después de que se resuelva la semana, que limpia los mensajes
  }
  async function abrirSala() {
    preparar('red'); papel = 'anfitrion'; rival = null; e = null; disenoRival = null;
    $('#salaCodigo').textContent = '·····'; $('#salaCopiar').disabled = true; estadoSala('Creando la sala…'); $('#sala').showModal();
    try {
      const codigo = await Red.crear({
        entra(id) { if (rival) { Red.enviar({ t: 'lleno' }, id); setTimeout(() => Red.expulsar(id), 800); } },
        mensaje(id, m) {
          if (id === rival || !rival) oido = performance.now();
          if (m.t === 'hola' && !rival && !e) {
            if (m.v !== VERSION) { Red.enviar({ t: 'version' }, id); return estadoSala('Alguien ha entrado con otra versión del juego. Recargad los dos la página.'); }
            rival = id; suya = { vel: 1, listo: false };
            if (!local()) { disenoRival = Motor.limpiar(m.diseno); NOMBRE[1] = limpiarNombre(m.nombre); } else NOMBRE[1] = creador.mio.nombre;
            return empezar();
          }
          if (id !== rival || !e || m.semana !== e.semana) return;
          if (m.t === 'orden') recibida[1 - local()] = { orden: m.orden || {}, listo: m.listo === true };
          if (m.t === 'orden' || m.t === 'reloj') ajeno(m);
          if (enVivo()) { if (listo && suya.listo) cerrarSemana(); } else if (m.t === 'orden') revisar();
        },
        sale(id) { if (id === rival) seFue(); },
        error: estadoSala,
      });
      $('#salaCodigo').textContent = codigo; $('#salaCopiar').disabled = false; estadoSala('Esperando a que entre…');
      $('#salaCopiar').onclick = async ev => {
        const enlace = location.protocol.startsWith('http') ? ` ${location.href.split('#')[0]}#${codigo}` : '';
        try { await navigator.clipboard.writeText(`Juega conmigo a Alquimia viral. Sala ${codigo}.${enlace}`); ev.target.textContent = 'Copiado'; } catch { ev.target.textContent = 'Copia el código a mano'; }
      };
    } catch (err) { if (!err.type) estadoSala(NO_DISPONIBLE); }
  }
  async function unirse(codigo) {
    papel = 'invitado'; e = null; suya = { vel: 1, listo: false }; vel = 1;
    $('#salaCodigo').textContent = codigo; $('#salaCopiar').disabled = true; estadoSala('Conectando…'); $('#sala').showModal();
    try {
      await Red.unir(codigo, {
        abierta: () => { estadoSala('Conectado.'); Red.enviar({ t: 'hola', v: VERSION, nombre: creador.mio.nombre, diseno: creador.mio.d }); },
        mensaje(m) {
          oido = performance.now();
          if (m.t === 'lleno') { estadoSala('La sala está completa.'); Red.cerrar(); return; }
          if (m.t === 'version') { estadoSala('Tenéis versiones distintas del juego. Recargad los dos la página.'); Red.cerrar(); return; }
          if (m.t === 'reloj') ajeno(m);
          if (m.t === 'anuncio' && enVivo() && yo > 0 && Object.hasOwn(ACCION, String(m.tipo)) && W.regiones[m.r]) mostrarAnuncio({ tipo: m.tipo, r: m.r });
          if (m.t === 'estado') try { recibir(m); } catch { cortar('La otra persona envió datos que este juego no entiende.'); }
        },
        cierra: () => { if (papel === 'invitado' && !(e && e.ganador)) cortar('Se ha perdido la conexión con la otra persona.'); },
        error: t => { if (!e) estadoSala(t); },
      });
    } catch { estadoSala(NO_DISPONIBLE); }
  }
  function recibir(m) {
    if (![0, 1].includes(m.asiento) || m.estado.cepas.length !== 1 || m.estado.reg.length !== Motor.N) throw new Error('estado');
    asientos = m.asiento ? ['red', 'local'] : ['local', 'red']; modo = m.modo === 'turnos' ? 'turnos' : 'vivo'; NOMBRE[1] = limpiarNombre(m.nombre);
    if (!e || m.estado.semana === 0) { intro.cerrar(); aPartida(); e = null; }
    previo = e; e = m.estado; anunciada = null; dia = 0; listo = suya.listo = false;
    if (e.ganador) terminar(m.asiento); else if (!e.semana && !m.asiento) { yo = -1; pintar(); } else turno(m.asiento);
  }
  function cortar(t) {
    portada();
    $('#finalTexto').innerHTML = '<h2>Partida interrumpida</h2><p></p><div class="junto"><button type="button" class="principal">Volver al inicio</button></div>';
    $('#finalTexto p').textContent = t; $('#finalTexto button').onclick = () => $('#final').close(); $('#final').showModal();
  }
  $('#crearSala').onclick = abrirSala;
  $('#unir').onsubmit = ev => { ev.preventDefault(); const c = $('#codigo').value.trim().toUpperCase(); if (/^[A-Z0-9]{5}$/.test(c)) unirse(c); else $('#codigo').focus(); };
  $('#salaCancelar').onclick = portada; $('#sala').oncancel = portada;

  // ---------- Sonido ----------
  const pintarSonido = () => $$('.sonido').forEach(b => { b.textContent = Sonido.mudo ? 'Sonido: no' : 'Sonido: sí'; b.setAttribute('aria-pressed', !Sonido.mudo); });
  $$('.sonido').forEach(b => { b.onclick = () => { Sonido.silenciar(!Sonido.mudo); pintarSonido(); }; });
  document.addEventListener('click', ev => { const b = ev.target.closest('button, .nodo'); if (b && !b.matches('.accion, .nodo, #destilar')) Sonido.tocar('toque'); }, true);
  pintarSonido();

  // ---------- Ayuda ----------
  const ayuda = () => `<h2>Alquimia viral</h2>
    <p>Prototipo. Cada semana decides, y la Humanidad decide a la vez.</p>
    <p><strong>En vivo</strong>, el tiempo corre: una semana dura ${SEGUNDOS} segundos, o menos si aceleras. Lo que elijas se aplica al acabar. El tiempo también se para mientras lees un mensaje grande, salvo en línea; en «Mensajes» puedes volver a leerlos todos. A mitad de semana la Humanidad anuncia una medida y puedes cambiar de plan. Teclas: P, pausa; 1, 2 y 3, velocidad. <strong>Por turnos</strong>, la semana acaba cuando tú quieras.</p>
    <h3>Contra otra persona</h3>
    <p>Crea una sala y pasa el código. El reloj es de los dos: cualquiera puede pausar, la velocidad es la de quien vaya más despacio, y la semana acaba antes si los dos marcáis «listo». Si la otra persona se va, sigue un bot.</p>
    <h3>Si juegas con la Humanidad</h3>
    <p>Ganas si la vacuna llega al 100 %. Rastrea para encontrar brotes, analiza matraces donde lo hayas detectado, pon en marcha una medida por semana y haz una acción. Tu árbol tiene tres ramas: detectar, contener y curar. Cada medida abre las siguientes y encarece un poco todas, así que no dará tiempo a tenerlo entero. En vivo, a mitad de semana se hace pública tu acción; todavía puedes cambiarla.</p>
    <p><strong>Con el virus ganas</strong> si haces colapsar regiones por valor de ${K.metas[1]} puntos. <strong>Pierdes</strong> si la vacuna llega antes al 100 %.</p>
    <p>Eso es <strong>Colapso</strong>. Hay otras dos formas de jugar:</p>
    <ul class="puntos">
      <li><strong>Pandemia total:</strong> el virus gana si las ${Motor.N} regiones están infectadas o caídas a la vez. La vacuna avanza algo más deprisa.</li>
      <li><strong>Infinito:</strong> solo para el virus y en solitario. Al llegar a ${K.metas[1]} puntos el mundo se repone y vuelves con unos pocos infectados, pero conservas mutaciones, virtudes y esencia. La Humanidad conserva su árbol y la vacuna acelera en cada oleada. Cuenta hasta dónde aguantas.</li>
    </ul>
    <h3>Antes de empezar</h3>
    <p>Diseña tu virus. La mutación con la que naces abarata otras cinco. Las tres del centro del árbol dan ventaja, y a cambio la vacuna sale con ${K.calor} puntos. Las ventajas cuestan puntos y los defectos los dan; cada punto que sobre son ${K.porSobrante} de esencia más al empezar.</p>
    <h3>La esencia</h3>
    <p>Es lo que gastas. Cada región con al menos un 1 % de infectados llena un matraz: una gota por semana, hasta 3. Destilas uno por semana: 1 gota da ${K.pago[1]}, 2 dan ${K.pago[2]} y 3 dan ${K.pago[3]}.</p>
    <p>La Humanidad paga con <strong>muestras</strong>, y las saca de tus matraces: cada semana vacía uno en una región donde te haya detectado. Si vais al mismo, os lo repartís.</p>
    <h3>Tu semana</h3>
    <ol>
      <li><strong>Muta.</strong> En el árbol, cada mutación abre las vecinas. Caben ${Motor.FUSION.huecos} de cada rama. Cuantas más tienes, más cuestan.</li>
      <li><strong>Fusiona dos tuyas</strong> en el crisol, o exalta una virtud despierta. Cada mutación sirve para una sola fusión y caben ${Motor.FUSION.max}.</li>
      <li><strong>Destila un matraz.</strong> Toca una región con matraz en el mapa.</li>
      <li><strong>Haz hasta ${K.acciones} acciones</strong> en el mapa, una por región. La segunda cuesta ${K.recargo} más y la tercera, ${2 * K.recargo} más. Lo que no gastas se guarda.</li>
    </ol>
    <h3>En el mapa</h3>
    <p>Los vehículos grises son tráfico normal. Los <strong>de color llevan un infectado</strong>, y un aviso te enseña qué probabilidad tiene de contagiar la región y qué ocurre. Depende de la sanidad y el clima de la región, de tu sigilo y de las medidas de la Humanidad. Toca una región sin infectar para ver sus números. El Salto no depende de la suerte.</p>
    <h3>Qué da cada fusión</h3>
    <ul class="puntos">
      <li><strong>Contrarias</strong> (caliente y frío, húmedo y seco): dones y deudas al doble.</li>
      <li><strong>Mismo principio:</strong> solo una virtud, la que elijas, reforzada.</li>
      <li><strong>Las demás:</strong> las dos virtudes, con sus deudas.</li>
      <li>La segunda fusión llega con el primer colapso o en la semana ${Motor.FUSION.semana}. La tercera es la Piedra: no deja deuda.</li>
    </ul>
    <h3>Las doce virtudes</h3>
    <p>En cada partida entran ${Motor.FUSION.virtudes}, al azar. Cada una se esconde en dos mutaciones. Ves cuatro desde el principio; el resto, al comprar.</p>
    <ul class="virtudes">${niveles(Object.fromEntries(Object.keys(VIRTUD).map(v => [v, 1])), Object.fromEntries(Object.keys(VIRTUD).map(v => [v, 1])))}</ul>
    <h3>Lo que hay que saber</h3>
    <ul class="puntos">
      <li>Las mutaciones viajan con los contagios nuevos: quien ya está infectado conserva su letalidad.</li>
      <li>Sanar da inmunidad. Los infectados letales restan estabilidad a la región; a cero, colapsa.</li>
      <li>Cada región donde te detectan acelera la vacuna.</li>
    </ul>
    <div class="junto"><button type="button" class="principal">Entendido</button><button type="button" id="avisosSi" aria-pressed="${!Guia.mio.callados}">Avisos de ayuda: ${Guia.mio.callados ? 'no' : 'sí'}</button></div>`;
  $$('[data-ayuda]').forEach(b => { b.onclick = () => { $('#ayudaTexto').innerHTML = ayuda(); $('#ayudaTexto button').onclick = () => $('#ayuda').close(); $('#avisosSi').onclick = cambiarAvisos; $('#ayuda').showModal(); $('#ayuda').scrollTop = 0; }; });

  function cambiarAvisos(ev) { // volver a activarlos los trae todos de vuelta
    const m = Guia.mio; m.callados = !m.callados; if (!m.callados) m.fuera = []; Guia.guardar(); ev.target.textContent = `Avisos de ayuda: ${m.callados ? 'no' : 'sí'}`; ev.target.setAttribute('aria-pressed', !m.callados);
  }

  portada();
  if (/^#[A-Z0-9]{5}$/i.test(location.hash)) { $('#inicio').dataset.nuevo = 'no'; $('#codigo').value = location.hash.slice(1).toUpperCase(); $('#codigo').focus(); }
}
