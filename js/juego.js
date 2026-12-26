// Pantalla y flujo de la partida. Las reglas viven en motor.js: aquí solo se enseñan y se recogen órdenes.
{
  const { W, K, CEPA, HUM, ACCION } = Motor;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const NOMBRE = ['Humanidad', 'Coral', 'Ámbar', 'Jade', 'Lila'], FORMA = ['✱', '●', '▲', '■', '✚'];
  const CLIMA = { frio: 'frío', templado: 'templado', calido: 'cálido' }, SANIDAD = ['', 'baja', 'media', 'alta'];
  const ICONO = { // trazos de 24x24
    cuar: '<path d="M4 12h16M12 4v16M6 6l12 12M18 6 6 18"/>', cierre: '<circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/>', hosp: '<path d="M12 5v14M5 12h14"/>', det: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  };
  const num = (x, d = 0) => Number(x).toLocaleString('es', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = x => x <= 0 ? '0 %' : x < 0.001 ? '<0,1 %' : num(x * 100, x < 0.1 ? 1 : 0) + ' %';
  const lugar = r => W.regiones[r].nombre;
  const moneda = (x, a) => (a ? 'copia' : 'fondo') + (x === 1 ? '' : 's');
  const chapa = a => `<i class="chapa c${+a}" aria-hidden="true">${FORMA[a]}</i> ${NOMBRE[a]}`;
  const icono = (k, t) => `<svg viewBox="0 0 24 24" role="img" aria-label="${t}">${ICONO[k]}</svg>`;

  let semilla = 0;                                // orden del mazo
  let e = null, previo = null;                    // lo que este equipo sabe de la partida: ahora y la semana pasada
  let asientos = [], ordenes = [], cola = [];     // asiento: 'local' | 'bot' | 'red'. El 0 es la Humanidad
  let yo = -1, orden = null, sel = -1, torpeza = 1;
  let resolviendo = false, relevado = true;
  let papel = 'solo', mio = -1, conexiones = {};  // 'solo' | 'anfitrion' | 'invitado'

  const globo = Escena.globo($('#globo'), $('#muestra'));
  const virus = Escena.virus($('#virus'));
  const locales = () => asientos.filter(t => t === 'local').length;

  // ---------- Portada ----------
  const opciones = { local: 'Persona aquí', bot: 'Bot', red: 'Persona en línea' };
  function filas(valores) {
    const n = +$('#cuantas').value, antes = valores || Object.fromEntries($$('#filas select').map(s => [s.id, s.value]));
    $('#filas').innerHTML = [1, 2, 3, 4].slice(0, n).concat(0).map(a => `<label class="fila"><span>${chapa(a)}</span><select id="asiento${a}">${Object.entries(opciones).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`).join('');
    for (const s of $$('#filas select')) s.value = antes[s.id] || 'bot';
  }
  const MODOS = { virus: [1, { asiento1: 'local' }], humanidad: [1, { asiento0: 'local' }], dos: [1, { asiento1: 'local', asiento0: 'local' }], linea: [1, { asiento1: 'local', asiento0: 'red' }] };
  function modo(m) {
    $('#cuantas').value = MODOS[m][0]; filas(MODOS[m][1]);
    for (const b of $$('[data-modo]')) b.setAttribute('aria-pressed', b.dataset.modo === m);
  }
  $('#cuantas').onchange = () => filas();
  $('#mesa').onchange = () => $$('[data-modo]').forEach(b => b.setAttribute('aria-pressed', false));
  $$('[data-modo]').forEach(b => { b.onclick = () => modo(b.dataset.modo); });
  $('#mesa').onsubmit = ev => {
    ev.preventDefault();
    const n = +$('#cuantas').value;
    asientos = [0, 1, 2, 3, 4].slice(0, n + 1).map(a => $('#asiento' + a).value);
    torpeza = +$('#nivel').value;
    if (asientos.includes('red')) abrirSala(); else { papel = 'solo'; empezar(); }
  };

  function portada() {
    Red.cerrar(); papel = 'solo'; e = previo = null; yo = -1; elegir(-1);
    document.body.dataset.fase = 'inicio'; $('#partida').hidden = true; $('#inicio').hidden = false;
    $('#muestra').append($('#virus')); globo.ventana($('#muestra')); globo.plano(false); globo.mostrar(Motor.nueva({ cepas: 1, semilla: 1 })); globo.girar(true);
    virus.forma({ c: 5, s: 1, l: 3 }, Escena.COLORES[Math.floor(Math.random() * 4)]);
    $('#vistaPlana').setAttribute('aria-pressed', false);
    relevado = true; $$('dialog[open]').forEach(d => d.close()); $('#mesa .principal').focus({ preventScroll: true });
  }
  function aPartida() {
    $$('dialog[open]').forEach(d => d.close());
    document.body.dataset.fase = 'partida'; $('#inicio').hidden = true; $('#partida').hidden = false;
    const dibujo = $('#virus'); // en una revancha ya está dentro de #cepa
    $('#cepa').innerHTML = '<div id="avatar"></div><div id="ficha"></div><div id="cronica"></div>';
    $('#avatar').append(dibujo); globo.ventana($('#mundo')); globo.girar(false); previo = null; elegir(-1); panel('cartas');
  }

  // ---------- Ritmo de la partida ----------
  function empezar(mismoMazo) {
    aPartida();
    if (mismoMazo !== true) semilla = Math.floor(Math.random() * 2 ** 31);
    e = Motor.nueva({ cepas: asientos.length - 1, semilla });
    difundir(); semana();
  }
  function difundir() { for (const id in conexiones) Red.enviar({ t: 'estado', asiento: conexiones[id], n: asientos.length - 1, estado: Motor.vista(e, conexiones[id]) }, id); }
  function semana() {
    ordenes = asientos.map(() => null);
    cola = asientos.map((t, a) => a).filter(a => asientos[a] === 'local' && !(a === 0 && e.semana === 0));
    siguiente();
  }
  function siguiente() {
    if (!cola.length) { yo = -1; return revisar(); }
    const a = cola.shift();
    if (locales() < 2) return turno(a);
    $('#relevoTexto').innerHTML = `<i class="sello c${a}" aria-hidden="true">${FORMA[a]}</i>Pasa el equipo a <strong>${a ? NOMBRE[a] : 'la Humanidad'}</strong>. Los demás, sin mirar.`;
    $('#relevoListo').textContent = 'Soy ' + (a ? NOMBRE[a] : 'la Humanidad');
    relevado = false;
    $('#relevoListo').onclick = () => { relevado = true; $('#relevo').close(); turno(a); };
    $('#relevo').showModal();
  }
  function turno(a) {
    yo = a; orden = e.semana === 0 ? { foco: null } : { carta: null, acciones: [] };
    const v = Motor.vista(e, a);
    if (previo) { globo.mostrar(Motor.vista(previo, a)); globo.mostrar(v, 1.8); viajes(v); } else globo.mostrar(v);
    if (locales() > 1) { elegir(-1); globo.mirar(10, 20); } // lo que miraba el jugador anterior delataría su jugada
    if (sel < 0 && a > 0 && e.semana > 0) elegir(e.cepas[a - 1].origen);
    contar(v); pintar();
    $('#tituloPartida').textContent = `${e.semana ? 'Semana ' + e.semana : 'Origen'}. Juega ${NOMBRE[a]}.`;
    $('#tituloPartida').focus({ preventScroll: true });
  }
  function confirmar() {
    if (yo < 0 || (e.semana === 0 && orden.foco === null)) return;
    if (papel === 'invitado') { Red.enviar({ t: 'orden', semana: e.semana, orden }); yo = -1; return pintar(); }
    ordenes[yo] = orden;
    siguiente();
  }
  function revisar() { // el anfitrión resuelve cuando tiene todas las órdenes
    if (resolviendo || !e || e.ganador || yo >= 0 || cola.length || $('#relevo').open) return;
    pintar();
    if (asientos.some((t, a) => t === 'red' && !ordenes[a] && !(a === 0 && e.semana === 0))) return;
    resolviendo = true;
    setTimeout(() => { // deja que se pinte el aviso antes de que piensen los bots
      resolviendo = false;
      if (!e || yo >= 0) return;
      asientos.forEach((t, a) => { if (t === 'bot') ordenes[a] = Bots.decidir(e, a, { torpeza }); });
      previo = e; e = Motor.resolver(e, ordenes);
      difundir();
      if (e.ganador) terminar(asientos.indexOf('local')); else semana();
    }, 40);
  }
  function viajes(v) {
    let n = 0;
    for (const x of v.registro) if (x.t === 'llega' && x.desde >= 0) globo.viaje(x.desde, x.r, x.k, 0.15 * n++);
  }
  function terminar(a) {
    const v = Motor.vista(e, Math.max(0, a));
    if (previo) { globo.mostrar(Motor.vista(previo, Math.max(0, a))); } globo.mostrar(e, 1.8); viajes(v);
    yo = -1; contar(v); pintar();
    const g = e.ganador, gana = g.includes(a), humanidad = g[0] === 0;
    const titulo = humanidad ? 'La Humanidad resiste' : g.length > 1 ? 'Empate: ' + g.map(x => NOMBRE[x]).join(' y ') : `${NOMBRE[g[0]]} domina el planeta`;
    const causa = humanidad ? `La vacuna llegó en la semana ${e.semana - 1}, antes de que ninguna cepa sumara ${K.metas[e.cepas.length]} puntos.` : `Alcanzó los ${K.metas[e.cepas.length]} puntos de colapso en la semana ${e.semana - 1}, con la vacuna al ${num(Math.floor(e.vacuna))} %.`;
    $('#finalTexto').innerHTML = `<h2>${titulo}</h2><p>${gana && locales() === 1 ? 'Has ganado. ' : ''}${causa}</p>
      <table><tr><th scope="col">Cepa</th><th scope="col">Puntos</th><th scope="col">Regiones</th><th scope="col">Infectados en total</th></tr>
      ${e.cepas.map((c, k) => `<tr><td>${chapa(k + 1)}</td><td>${num(c.pts)}</td><td>${c.visto.filter(Boolean).length}</td><td>${num(acumulados(k) / 1000, 1)} mil M</td></tr>`).join('')}</table>
      ${papel === 'invitado' ? '<p>Si el anfitrión pide la revancha, empieza sola.</p>' : ''}
      <div class="junto">${papel === 'invitado' ? '' : '<button type="button" class="principal" id="rotar">Revancha con otro bando</button><button type="button" id="otra">Mismo bando</button>'}<button type="button" id="verMapa">Ver el mapa</button><button type="button" id="aPortada">Volver al inicio</button></div>`;
    $('#verMapa').onclick = () => { $('#final').close(); $('#resultado').focus(); };
    if ($('#otra')) { $('#otra').onclick = empezar; $('#rotar').onclick = () => { rotar(); empezar(true); }; }
    $('#aPortada').onclick = portada;
    setTimeout(() => { if (e && e.ganador) $('#final').showModal(); }, 2600);
  }
  const acumulados = k => e.cepas[k].total;
  function rotar() { // cada jugador pasa al asiento siguiente con el mismo mazo: jugando una partida por asiento, nadie sale beneficiado
    const n = asientos.length;
    asientos = asientos.map((_, a) => asientos[(a + n - 1) % n]);
    for (const id in conexiones) conexiones[id] = (conexiones[id] + 1) % n;
  }

  // ---------- Crónica: qué pasó la semana pasada ----------
  function contar(v) {
    const n = a => chapa(a), texto = {
      colapsa: x => `<strong>${lugar(x.r)} colapsa</strong>: ${W.regiones[x.r].valor} puntos para ${n(x.k + 1)}.`,
      bloqueado: x => `Frontera cerrada: ${n(x.k + 1)} no entra en ${lugar(x.r)}.`,
      detecta: x => `Brote detectado en ${lugar(x.r)}.`,
      llega: x => `${n(x.k + 1)} llega a ${lugar(x.r)}.`,
      medida: x => `${ACCION[x.tipo].nombre} en ${lugar(x.r)}.`,
      carta: x => `${n(x.asiento)} usa ${Motor.cartasDe(x.asiento)[x.id].nombre}.`,
      cepa: x => `${n(x.k + 1)}: ${ACCION[x.tipo].nombre.toLowerCase()} en ${lugar(x.r)}.`,
    };
    const orden = Object.keys(texto), hechos = v.registro.slice().sort((a, b) => orden.indexOf(a.t) - orden.indexOf(b.t)).map(x => texto[x.t](x));
    if (previo && e.semana > 1) { const d = e.vacuna - previo.vacuna; hechos.push(`La vacuna ${d >= 0 ? 'avanza' : 'retrocede'} ${num(Math.abs(d), 1)} puntos.`); }
    $('#cronica').innerHTML = hechos.length ? `<h4>${e.semana > 1 ? 'Semana ' + (e.semana - 1) : 'Origen'}</h4><ul>${hechos.map(h => `<li>${h}</li>`).join('')}</ul>` : '';
    $('#voz').textContent = $('#cronica').textContent;
  }

  // ---------- Pintar ----------
  function pintar() {
    if (!e) return;
    pintarFranja(); pintarCartas(); pintarBando(); pintarRegion(); pintarMarcas();
  }
  const vistaMia = () => yo >= 0 ? Motor.vista(e, yo) : papel === 'invitado' ? e : Motor.vista(e, Math.max(0, asientos.indexOf('local')));
  const coste = () => (orden && orden.carta ? Motor.cartasDe(yo)[orden.carta].coste : 0) + (orden && orden.acciones ? orden.acciones.reduce((s, a) => s + ACCION[a.tipo].coste, 0) : 0);
  const saldo = () => Motor.quien(e, yo).saldo - coste();
  const barra = (v, max, clase = '') => `<div class="barra ${clase}"><i style="width:${Math.max(0, Math.min(100, 100 * v / max))}%"></i></div>`;

  function pintarFranja() {
    const meta = K.metas[e.cepas.length], juego = yo >= 0;
    let resumen = '';
    if (!juego) {
      const faltan = asientos.map((t, a) => t === 'red' && !ordenes[a] ? NOMBRE[a] : '').filter(Boolean);
      resumen = e.ganador ? 'Partida terminada.' : papel === 'invitado' ? 'Orden enviada. Esperando a los demás…' : faltan.length ? `Esperando a ${faltan.join(', ')}…` : 'Resolviendo la semana…';
    } else if (e.semana > 0) {
      const elegido = [orden.carta && Motor.cartasDe(yo)[orden.carta].nombre, ...orden.acciones.map(a => `${ACCION[a.tipo].nombre} en ${lugar(a.r)}`)].filter(Boolean);
      const libres = Motor.maxAcciones(e, yo) - orden.acciones.length;
      resumen = elegido.length ? elegido.join(' · ') : `Elige hasta 1 carta y ${libres === 1 ? '1 acción' : libres + ' acciones'} en el mapa.`;
    }
    $('#franja').innerHTML = `
      <div class="grande">${e.semana ? 'Semana ' + (e.semana - (e.ganador ? 1 : 0)) : 'Origen'}</div>
      <div class="dato ancho"><span>Vacuna <b>${num(Math.floor(e.vacuna))} %</b></span>${barra(e.vacuna, 100)}</div>
      ${e.cepas.map((c, k) => `<div class="dato ancho c${k + 1}"><span><span>${chapa(k + 1)}</span> <b>${num(c.pts)} de ${meta}</b></span>${barra(c.pts, meta)}</div>`).join('')}
      <div class="resumen">${resumen}</div>
      ${juego && e.semana > 0 ? `<div class="grande" >${saldo()} <small>${moneda(saldo(), yo)}</small></div>` : ''}
      ${juego && e.semana > 0 ? '<button type="button" class="principal" id="confirmar">Terminar semana</button>' : ''}
      ${e.ganador ? '<button type="button" class="principal" id="resultado">Resultado</button>' : ''}`;
    if ($('#confirmar')) $('#confirmar').onclick = confirmar;
    if ($('#resultado')) $('#resultado').onclick = () => $('#final').showModal();
  }

  const signo = x => (x > 0 ? '+' : '−') + Math.abs(x);
  const efectos = c => [c.c && `${signo(c.c)} contagio`, c.s && `${signo(c.s)} sigilo`, c.l && `${signo(c.l)} letalidad`].filter(Boolean).join(', ');
  function pintarCartas() {
    const caja = $('#cartas');
    if (e.semana === 0) { caja.innerHTML = `<p class="consigna">${yo > 0 ? 'Elige en el mapa la región donde nace tu cepa. Nacerás adaptado a su clima.' : 'Las cepas están eligiendo dónde nacer.'}</p>`; return; }
    if (yo < 0) { caja.innerHTML = ''; return; }
    const lado = yo ? 'cepa' : 'hum', mazo = Motor.cartasDe(yo), j = Motor.quien(e, yo);
    caja.innerHTML = e.oferta[lado].map(id => {
      const c = mazo[id], puesta = orden.carta === id, tope = (j.cartas[id] || 0) >= c.max, falta = c.coste - (saldo() + (orden.carta ? mazo[orden.carta].coste : 0));
      const ef = efectos(c), aviso = tope ? 'Ya la tienes al máximo' : falta > 0 ? `Te faltan ${falta}` : '';
      return `<button type="button" class="carta" data-carta="${id}" aria-pressed="${puesta}" ${!puesta && aviso ? 'disabled' : ''}>
        <span class="lado"><b>${c.coste}</b>${moneda(c.coste, yo)}</span>
        <span class="vidrio"><strong>${c.nombre}</strong>${ef ? `<em>${ef}</em>` : ''}${c.texto ? `<em>${c.texto}</em>` : ''}${aviso ? `<span class="aviso">${aviso}</span>` : ''}</span></button>`;
    }).join('');
    for (const b of $$('.carta')) b.onclick = () => { orden.carta = orden.carta === b.dataset.carta ? null : b.dataset.carta; refrescar(`[data-carta="${b.dataset.carta}"]`); };
  }

  function pintarBando() {
    const a = yo >= 0 ? yo : papel === 'invitado' ? mio : Math.max(0, asientos.indexOf('local')), v = vistaMia();
    const k = a > 0 ? a - 1 : Motor.lider(v), c = v.cepas[k];
    const conocida = a > 0 || v.reg.some(r => r.det && r.inf[k] > 0);
    virus.forma(conocida ? c : { c: 0, s: 0, l: 0 }, conocida ? Escena.COLORES[k] : null);
    const medidor = (t, x) => `<div class="medidor"><span>${t}</span>${barra(Math.max(0, x), 10)}<b>${num(x)}</b></div>`;
    const ficha = `${medidor('Contagio', c.c)}${medidor('Sigilo', c.s)}${medidor('Letalidad', c.l)}`;
    const rasgos = Object.keys(a ? c.cartas : e.hum.cartas).map(id => Motor.cartasDe(a)[id].nombre + ((a ? c : e.hum).cartas[id] > 1 ? ' ×' + (a ? c : e.hum).cartas[id] : ''));
    $('#ficha').className = conocida ? 'c' + (k + 1) : '';
    $('#ficha').innerHTML = a > 0 ? `<h3>${chapa(a)}</h3>${ficha}${rasgos.length ? `<p class="rasgos">${rasgos.join(', ')}</p>` : ''}`
      : `<h3>Humanidad</h3>${conocida ? `<p class="rasgos">Amenaza principal: ${chapa(k + 1)}</p>${ficha}` : '<p class="rasgos">Todavía no hay ninguna cepa identificada.</p>'}${rasgos.length ? `<p class="rasgos">Medidas: ${rasgos.join(', ')}</p>` : ''}`;
  }

  function pintarMarcas() {
    const vm = vistaMia();
    $$('.marca').forEach((b, r) => {
      const reg = vm.reg[r], w = W.regiones[r], total = Motor.suma(reg.inf), k = reg.inf.indexOf(Math.max(...reg.inf));
      const medidas = [reg.cuar > 0 && icono('cuar', 'en cuarentena'), reg.cierre > 0 && icono('cierre', 'fronteras cerradas'), reg.hosp > 0 && icono('hosp', 'hospital de campaña')].filter(Boolean).join('');
      b.className = `marca ${r === sel ? 'sel' : ''} ${reg.caida >= 0 ? 'caida c' + (reg.caida + 1) : total > 0 ? 'foco c' + (k + 1) : ''}`;
      b.innerHTML = `<b>${reg.caida >= 0 ? FORMA[reg.caida + 1] : w.valor}</b><u>${medidas}</u><span>${w.nombre}${total > 0 && reg.caida < 0 ? ' ' + pct(total) : ''}</span>`;
      b.setAttribute('aria-label', `${w.nombre}, vale ${w.valor}. ${reg.caida >= 0 ? 'Colapsada por ' + NOMBRE[reg.caida + 1] : `Infectados ${pct(total)}, estabilidad ${num(Math.ceil(reg.est))}`}${reg.cuar > 0 ? ', en cuarentena' : ''}${reg.cierre > 0 ? ', fronteras cerradas' : ''}`);
      b.setAttribute('aria-pressed', r === sel);
    });
  }

  function pintarRegion() {
    const caja = $('#region');
    if (sel < 0) { caja.innerHTML = '<h3>Elige una región</h3><p class="datos">Toca el mapa o un número. El número es lo que vale la región si colapsa.</p>'; return; }
    const v = vistaMia(), reg = v.reg[sel], w = W.regiones[sel];
    const cab = `<h3>${w.nombre}</h3><p class="datos">Vale ${w.valor}. ${num(w.pob)} millones de personas, clima ${CLIMA[w.clima]}, sanidad ${SANIDAD[w.sanidad]}.</p>`;
    if (e.semana === 0) {
      caja.innerHTML = cab + `${yo > 0 ? `<p class="bloque">Naces con el <b>${pct(w.brote)}</b> infectado. Las regiones aisladas empiezan con más.</p>` : ''}<p class="datos bloque">Conecta con ${Motor.vecinos[sel].map(x => lugar(x.r)).join(', ')}.</p>${yo > 0 ? '<div class="acciones"><button type="button" class="principal" id="nacer">Nacer aquí</button></div>' : ''}`;
      if ($('#nacer')) $('#nacer').onclick = () => { orden.foco = sel; confirmar(); };
      return;
    }
    const lineas = reg.inf.map((x, k) => x > 0 ? `<div class="linea c${k + 1}"><span>${chapa(k + 1)}</span><b>${pct(x)}, letalidad ${num(Motor.letalidadEfectiva(v, k, sel), 1)}</b></div>` : '').join('');
    const oculta = yo === 0 && !reg.det && reg.caida < 0;
    let html = cab + `<div class="bloque">${reg.caida >= 0 ? `<div class="linea c${reg.caida + 1}"><span>Colapsada por</span><b>${chapa(reg.caida + 1)}</b></div>` : `<div class="linea"><span>Estabilidad</span><b>${num(Math.ceil(reg.est))}</b></div>${barra(reg.est, 100)}`}</div>
      <div class="bloque">${lineas || `<p class="datos">${oculta ? 'Sin brotes detectados. Puede haber casos que no ves.' : 'Sin infectados.'}</p>`}
      ${reg.inm > 0 ? `<div class="linea"><span>Inmunes</span><b>${pct(reg.inm)}</b></div>` : ''}${reg.m > 0 ? `<div class="linea"><span>Muertos</span><b>${pct(reg.m)}</b></div>` : ''}</div>`;
    const activas = [reg.cuar > 0 && `cuarentena (${reg.cuar})`, reg.cierre > 0 && `fronteras cerradas (${reg.cierre})`, reg.hosp > 0 && `hospital (${reg.hosp})`].filter(Boolean);
    if (activas.length) html += `<p class="datos bloque">Activo, semanas que quedan: ${activas.join(', ')}.</p>`;
    if (yo >= 0) {
      const f = Motor.resolver(v, asientosVacios(yo, orden)).reg[sel], a = Motor.suma(reg.inf), b = Motor.suma(f.inf);
      if ((a > 0 || b > 0) && !e.ganador) html += `<p class="prevision">Si nadie más actúa, la próxima semana: infectados ${pct(a)} → <b>${pct(b)}</b>${reg.caida < 0 ? `, estabilidad ${num(Math.ceil(reg.est))} → <b>${num(Math.ceil(f.est))}</b>` : ''}.</p>`;
      html += `<div class="acciones">${Object.entries(ACCION).filter(([, x]) => (x.lado === 'hum') === (yo === 0)).map(([tipo, x]) => {
        const puesta = orden.acciones.some(q => q.tipo === tipo && q.r === sel), puede = Motor.puedeAccion(e, yo, tipo, sel);
        const lleno = !puesta && yo === 0 && orden.acciones.length >= Motor.maxAcciones(e, yo), libera = yo > 0 && orden.acciones[0] ? ACCION[orden.acciones[0].tipo].coste : 0;
        const caro = !puesta && x.coste > saldo() + libera;
        const aviso = !puede ? motivo(tipo, reg) : lleno ? 'Ya has usado todas tus acciones.' : caro ? `Te faltan ${x.coste - saldo() - libera}.` : '';
        return `<button type="button" class="accion" data-tipo="${tipo}" aria-pressed="${puesta}" ${!puesta && aviso ? 'disabled' : ''}><b>${x.nombre}</b><span>${x.coste} ${moneda(x.coste, yo)}</span><small>${!puesta && aviso || x.texto}</small></button>`;
      }).join('')}</div>`;
    }
    caja.innerHTML = html;
    for (const b of $$('.accion')) b.onclick = () => {
      const tipo = b.dataset.tipo, i = orden.acciones.findIndex(q => q.tipo === tipo && q.r === sel);
      if (i >= 0) orden.acciones.splice(i, 1); else { if (yo > 0) orden.acciones = []; orden.acciones.push({ tipo, r: sel }); }
      refrescar(`[data-tipo="${tipo}"]`);
    };
  }
  const motivo = (tipo, reg) => tipo === 'salto' ? (reg.inf[yo - 1] > 0 ? 'Ya estás aquí.' : 'Necesitas un 1 % de infectados en una región vecina.') : yo ? 'No estás en esta región.' : 'La región ya ha colapsado.';
  const asientosVacios = (a, o) => Array.from({ length: e.cepas.length + 1 }, (_, i) => i === a ? o : null);
  function refrescar(foco) { pintar(); const b = $(foco); if (b) b.focus({ preventScroll: true }); }

  // ---------- Mapa ----------
  function elegir(r, girar = true) {
    sel = r; globo.seleccionar(r);
    if (r >= 0 && girar) globo.mirar(...W.regiones[r].centro);
    if (e) { pintarRegion(); pintarMarcas(); }
  }
  function panel(p) { $('#partida').dataset.panel = p; for (const b of $$('#pestanas button')) b.setAttribute('aria-current', b.dataset.panel === p); }
  $$('#pestanas button').forEach(b => { b.onclick = () => panel(b.dataset.panel); });
  $('#marcas').innerHTML = W.regiones.map(() => '<button type="button" class="marca"></button>').join('');
  $$('.marca').forEach((b, r) => {
    b.onclick = ev => { elegir(r); panel('region'); if (!ev.detail && ev.isTrusted) $('#region').focus(); }; // con teclado, directo a las acciones
    b.onfocus = () => { if (b.matches(':focus-visible')) globo.mirar(...W.regiones[r].centro); };
  });
  const marcas = $$('.marca');
  globo.alTocar = r => { if (e && r >= 0) { elegir(r, false); panel('region'); } };
  globo.alDibujar = () => {
    if (!e) return;
    const caja = $('#mundo').getBoundingClientRect();
    marcas.forEach((b, r) => {
      const p = globo.proyectar(r), z = Math.max(0, Math.min(1, (p.z - 0.12) * 5));
      b.style.transform = `translate(${(p.x - caja.left).toFixed(1)}px,${(p.y - caja.top).toFixed(1)}px) translate(-50%,-11px)`;
      b.style.opacity = z; b.style.pointerEvents = z > 0.4 ? '' : 'none';
    });
  };
  $('#vistaPlana').onclick = ev => { const p = ev.target.getAttribute('aria-pressed') !== 'true'; ev.target.setAttribute('aria-pressed', p); globo.plano(p); };
  $('#mas').onclick = () => globo.acercar(1.35); $('#menos').onclick = () => globo.acercar(1 / 1.35);
  let seguro = 0; // salir pide un segundo toque para no perder la partida sin querer
  $('#salir').onclick = ev => { if (Date.now() - seguro < 3000) { seguro = 0; ev.target.textContent = 'Salir'; return portada(); } seguro = Date.now(); ev.target.textContent = '¿Seguro?'; setTimeout(() => { ev.target.textContent = 'Salir'; }, 3000); };

  // ---------- En línea ----------
  // El anfitrión lleva la partida y manda a cada invitado solo lo que su bando puede ver.
  const NO_DISPONIBLE = 'El juego en línea no está disponible aquí. Abre el juego desde su carpeta o desde su página web.';
  const faltan = () => asientos.map((t, a) => a).filter(a => asientos[a] === 'red' && !Object.values(conexiones).includes(a));
  function estadoSala(t) { $('#salaEstado').textContent = t || (faltan().length ? 'Falta por entrar: ' + faltan().map(a => NOMBRE[a]).join(', ') : 'Estáis todos.'); }
  async function abrirSala() {
    papel = 'anfitrion'; conexiones = {}; e = null;
    $('#salaCodigo').textContent = '·····'; $('#salaCopiar').disabled = true; estadoSala('Creando la sala…'); $('#sala').showModal();
    try {
      const codigo = await Red.crear({
        entra(id) {
          const libre = faltan()[0];
          if (libre === undefined || e) { Red.enviar({ t: 'lleno' }, id); setTimeout(() => Red.expulsar(id), 800); return; }
          conexiones[id] = libre; estadoSala();
          if (!faltan().length) empezar();
        },
        mensaje(id, m) {
          const a = conexiones[id];
          if (m.t === 'orden' && a !== undefined && e && m.semana === e.semana && !ordenes[a]) { ordenes[a] = m.orden || {}; revisar(); }
        },
        sale(id) {
          const a = conexiones[id]; if (a === undefined) return;
          delete conexiones[id];
          if (!e) return estadoSala();
          asientos[a] = 'bot'; avisar(`${NOMBRE[a]} se ha desconectado. Sigue un bot en su lugar.`); revisar();
        },
        error: estadoSala,
      });
      $('#salaCodigo').textContent = codigo; $('#salaCopiar').disabled = false; estadoSala();
      $('#salaCopiar').onclick = async ev => {
        const enlace = location.protocol.startsWith('http') ? ` ${location.href.split('#')[0]}#${codigo}` : '';
        try { await navigator.clipboard.writeText(`Juega conmigo a Planeta Huésped. Sala ${codigo}.${enlace}`); ev.target.textContent = 'Copiado'; } catch { ev.target.textContent = 'Copia el código a mano'; }
      };
    } catch (err) { if (!err.type) estadoSala(NO_DISPONIBLE); }
  }
  async function unirse(codigo) {
    papel = 'invitado'; mio = -1; e = null; conexiones = {};
    $('#salaCodigo').textContent = codigo; $('#salaCopiar').disabled = true; estadoSala('Conectando…'); $('#sala').showModal();
    try {
      await Red.unir(codigo, {
        abierta: () => estadoSala('Conectado. La partida empieza cuando estén todos.'),
        mensaje(m) {
          if (m.t === 'lleno') { estadoSala('La sala está completa.'); Red.cerrar(); return; }
          if (m.t === 'estado') try { recibir(m); } catch { cortar('El anfitrión envió datos que este juego no entiende.'); }
        },
        cierra: () => { if (papel === 'invitado' && !(e && e.ganador)) cortar('Se ha perdido la conexión con el anfitrión.'); },
        error: t => { if (e) avisar(t); else estadoSala(t); },
      });
    } catch { estadoSala(NO_DISPONIBLE); }
  }
  function recibir(m) {
    if (!(m.asiento >= 0 && m.asiento <= m.estado.cepas.length)) throw new Error('asiento');
    if (!e || m.estado.semana === 0) { aPartida(); e = null; }
    mio = m.asiento; asientos = m.estado.cepas.map(() => 'red').concat('red'); asientos[mio] = 'local';
    previo = e; e = m.estado;
    if (e.ganador) terminar(mio); else if (e.semana === 0 && mio === 0) { yo = -1; pintar(); } else turno(mio);
  }
  function cortar(t) {
    portada();
    $('#finalTexto').innerHTML = '<h2>Partida interrumpida</h2><p></p><div class="junto"><button type="button" class="principal">Volver al inicio</button></div>';
    $('#finalTexto p').textContent = t; $('#finalTexto button').onclick = () => $('#final').close(); $('#final').showModal();
  }
  function avisar(t) { const p = document.createElement('p'); p.className = 'rasgos'; p.textContent = t; $('#cronica').prepend(p); $('#voz').textContent = t; }
  $('#unir').onsubmit = ev => { ev.preventDefault(); const c = $('#codigo').value.trim().toUpperCase(); if (/^[A-Z0-9]{5}$/.test(c)) unirse(c); else $('#codigo').focus(); };
  $('#salaCancelar').onclick = portada; $('#sala').oncancel = portada;
  for (const d of ['#relevo', '#final']) { $(d).oncancel = ev => ev.preventDefault(); $(d).onkeydown = ev => { if (ev.key === 'Escape') ev.preventDefault(); }; } // con Escape quedaría la partida a medias

  $('#relevo').onclose = () => { if (!relevado) $('#relevo').showModal(); };

  // ---------- Ayuda ----------
  const ayuda = () => `<h2>Cómo se juega</h2>
    <p>Cada turno es una semana. Todos eligen a la vez y en secreto, y después se resuelve todo junto.</p>
    <h3>Quién gana</h3>
    <ul class="puntos">
      <li><strong>Una cepa</strong> gana si hace colapsar regiones por valor de ${K.metas[1]} puntos (${K.metas.slice(2).join(', ')} si juegan 2, 3 o 4 cepas). El número de cada región es lo que vale.</li>
      <li><strong>La Humanidad</strong> gana si la vacuna llega antes al 100 %. Si pasa todo la misma semana, gana la cepa. Si llegan varias cepas a la vez, la que tenga más puntos.</li>
    </ul>
    <h3>Tu semana</h3>
    <ol>
      <li>Compra hasta una de las tres cartas. Todas las cepas ven las mismas tres.</li>
      <li>Haz una acción en el mapa. La Humanidad tiene una por cada cepa en juego.</li>
      <li>Termina la semana. Lo que no gastas se guarda.</li>
    </ol>
    <h3>Lo que hay que saber</h3>
    <ul class="puntos">
      <li><strong>Las mutaciones viajan con los contagios nuevos.</strong> Quien ya está infectado conserva la letalidad con la que se contagió. Infectar a todos y volverse letal al final no funciona.</li>
      <li><strong>Sanar da inmunidad contra todas las cepas.</strong> El primero que infecta a alguien se queda con ese huésped.</li>
      <li><strong>La Humanidad no ve los brotes ocultos.</strong> Aparecen cuando hay síntomas de sobra o con un rastreo. Si la estabilidad baja sin motivo, hay uno. Cada región detectada acelera la vacuna.</li>
      <li><strong>No hay dados.</strong> La previsión de cada región es exacta salvo por lo que hagan los demás y los brotes que no ves.</li>
    </ul>
    <h3>Los puntos del mapa</h3>
    <p>Gris, sano. En color, infectado: cada cepa tiene su color y su forma. Blanco, inmune. Negro, muerto.</p>
    <p class="rasgos">Los patógenos son inventados. Mapa y población: Natural Earth.</p>
    <div class="junto"><button type="button" class="principal">Entendido</button></div>`;
  $$('[data-ayuda]').forEach(b => { b.onclick = () => { $('#ayudaTexto').innerHTML = ayuda(); $('#ayudaTexto button').onclick = () => $('#ayuda').close(); $('#ayuda').showModal(); }; });

  portada(); modo('virus');
  if (/^#[A-Z0-9]{5}$/i.test(location.hash)) { $('#codigo').value = location.hash.slice(1).toUpperCase(); $('#codigo').focus(); }
}
