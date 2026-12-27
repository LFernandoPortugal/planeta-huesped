// El creador: diseñar el virus antes de empezar, y el resumen que se ve en la portada. Las reglas (precios, límites) viven en motor.js.
// juego.js usa: Creador.PRINCIPIO, Creador.CUALIDAD, y del objeto devuelto mio ({nombre, d}), pintar(), abrir() y limpiarNombre().
const Creador = ({ virus, efectos }) => {
  const { CEPA, RASGO } = Motor, { PRINCIPIO, CUALIDAD, DIBUJO, HECHOS } = Creador;
  const $ = s => document.querySelector(s);
  const VIRUS = 'planeta-huesped-alquimia-virus';
  const limpiarNombre = t => String(t || '').replace(/[^\p{L}\p{N} -]/gu, '').trim().slice(0, 16) || 'Coral'; // solo letras: el nombre se pinta dentro de HTML
  let mio = (() => { let g; try { g = JSON.parse(localStorage.getItem(VIRUS)); } catch { /* se empieza con el básico */ } return { nombre: limpiarNombre(g && g.nombre), d: Motor.limpiar(g && g.d) }; })();
  let d = mio.d; // el diseño que se está tocando en el diálogo

  const FUERTE = { azufre: ['Hacer daño', 'Tumba regiones enteras', '¿Cómo ataca?'], mercurio: ['Moverse', 'Llega antes a todas partes', '¿Cómo se contagia?'], sal: ['Resistir', 'Aguanta lo que le echen', '¿Cómo resiste?'] };
  const MEDIDA = { c: ['Contagio', 'lo rápido que se extiende', -2, 5], s: ['Sigilo', 'lo que tardan en descubrirlo', -3, 3], l: ['Letalidad', 'el daño que hace', 0, 7] }; // con el mínimo y el máximo con los que se puede nacer
  const dibujo = id => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DIBUJO[id]}"/></svg>`;
  const frase = t => t[0].toUpperCase() + t.slice(1) + '.';
  const pinta = x => frase([efectos(CEPA[x]), CEPA[x].texto].filter(Boolean).join(', '));
  const nombres = x => x.rasgos.map(id => RASGO[id].nombre).join(', ');
  const medidas = x => Motor.nueva({ cepas: 1, semilla: 1, disenos: [x] }).cepas[0]; // los números de verdad con los que nace
  const forma = x => virus.forma({ c: 3 + 1.2 * x.c, s: 2 + 1.3 * x.s, l: 1.4 * x.l }, Escena.COLORES[0]); // exagerada: al nacer, las diferencias son pequeñas

  function pintarMio() {
    $('#miVirus').innerHTML = `Tu virus <strong>${mio.nombre}</strong> Nace con ${CEPA[Motor.natal(mio.d)].nombre}${mio.d.rasgos.length ? `. ${nombres(mio.d)}` : ''}.`;
    forma(medidas(mio.d));
  }
  const boton = (dato, valor, puesto, icono, titulo, texto, extra = '', clase = '', apagado = false) =>
    `<button type="button" class="tarjeta ${clase}" data-${dato}="${valor}" aria-pressed="${puesto}" ${apagado ? 'disabled' : ''}>${dibujo(icono)}<strong>${titulo}</strong>${extra}<span>${texto}</span></button>`;

  function ver(foco) {
    const natal = Motor.natal(d), quedan = Motor.puntos(d), legal = quedan >= 0;
    const es = h => h.p === d.p && h.q === d.q && h.rasgos.length === d.rasgos.length && h.rasgos.every(x => d.rasgos.includes(x));
    $('#hechos').innerHTML = HECHOS.map((h, i) => boton('hecho', i, es(h), Motor.natal(h), h.nombre, h.texto, '', h.p)).join('');
    $('#fuertes').innerHTML = Object.entries(FUERTE).map(([p, [t, x]]) => boton('p', p, d.p === p, p, t, x, '', p)).join('');
    $('#comoTitulo').textContent = FUERTE[d.p][2];
    $('#modos').innerHTML = Object.keys(CUALIDAD).map(q => { const id = Motor.natal({ p: d.p, q }); return boton('q', q, d.q === q, id, CEPA[id].nombre, pinta(id), '', d.p); }).join('');
    for (const [caja, bueno] of [['#ventajas', true], ['#defectos', false]]) $(caja).innerHTML = Object.keys(RASGO).filter(x => RASGO[x].precio > 0 === bueno).map(id => {
      const x = RASGO[id], puesto = d.rasgos.includes(id), cabe = puesto || Motor.cabeRasgo(d, id);
      const texto = cabe ? frase(x.texto) : d.rasgos.includes(x.contra) ? `No va con ${RASGO[x.contra].nombre}.` : `Ya llevas ${Motor.TOPE}.`;
      return boton('rasgo', id, puesto, id, x.nombre, texto, `<b>${bueno ? 'cuesta' : 'da'} ${Math.abs(x.precio)}</b>`, '', !cabe);
    }).join('');
    const peso = bueno => d.rasgos.reduce((s, x) => s + (RASGO[x].precio > 0 === bueno ? Math.abs(RASGO[x].precio) : 0), 0);
    $('#pesoDefectos').textContent = peso(false) ? `+${peso(false)}` : '0'; $('#pesoVentajas').textContent = peso(true) ? `−${peso(true)}` : '0';
    $('#viga').style.transform = `rotate(${Math.max(-9, Math.min(9, -quedan * 1.5))}deg)`; $('.balanza').classList.toggle('mal', !legal);

    const x = medidas({ ...d, rasgos: [] }); for (const id of d.rasgos) { x.c += RASGO[id].c || 0; x.l += RASGO[id].l || 0; } // el motor no hace nacer un diseño sin pagar, y aquí se enseña igual
    for (const [m, [, , min, max]] of Object.entries(MEDIDA)) {
      const parte = (x[m] - min) / (max - min);
      $(`#medidas [data-m=${m}] i`).style.width = `${Math.max(5, 100 * parte)}%`;
      $(`#medidas [data-m=${m}] b`).textContent = parte < 0.25 ? 'Bajo' : parte < 0.55 ? 'Medio' : parte < 0.85 ? 'Alto' : 'Extremo';
    }
    forma(x);
    $('#llevas').innerHTML = `Nace con <strong>${CEPA[natal].nombre}</strong>${d.rasgos.length ? `. ${nombres(d)}` : ''}.`;
    $('#experto').textContent = `En el árbol, tu virus nace en la rama de ${PRINCIPIO[d.p][0].toLowerCase()} y es ${CUALIDAD[d.q].toLowerCase()}. Por eso estas mutaciones te cuestan 1 menos: ${Object.keys(CEPA).filter(id => id !== natal && Motor.afin(d, id)).map(id => CEPA[id].nombre).join(', ')}. Cuanto más cara es la mutación con la que naces, menos esencia te queda al empezar: ${CEPA[natal].nombre} vale ${CEPA[natal].coste}.`;
    const s = Math.abs(quedan) === 1 ? '' : 's', n = Math.abs(quedan) === 1 ? '' : 'n';
    $('#saldoVirus').innerHTML = legal ? `<strong>Empiezas con ${Motor.esencia(d)} de esencia</strong> para comprar mutaciones.${d.q === 'caliente' ? ` ${CEPA[natal].nombre} llama la atención: la vacuna sale con un ${Motor.K.calor} %.` : ''}${quedan ? ` <span>Incluye ${quedan * Motor.K.porSobrante} por ${quedan === 1 ? 'el punto' : `los ${quedan} puntos`} sin gastar.</span>` : ''}` : `<strong>Te falta${n} ${-quedan} punto${s}.</strong> Añade un defecto o quita una ventaja.`;
    $('#listo').disabled = !legal;
    if (foco) $(`#creador ${foco}`).focus({ preventScroll: true });
  }
  function cambiar(nuevo, foco) {
    d = { ...d, ...nuevo }; ver(foco);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#plato').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
  }
  function crear() {
    d = { ...mio.d }; $('#nombreVirus').value = mio.nombre;
    $('#plato').append($('#virus')); ver();
    $('#creador').showModal(); $('#elige').scrollTop = 0; $('#creador .probeta').scrollTop = 0;
  }
  // Rasgos sueltos hasta dar con un diseño legal que casi no deje puntos sin usar.
  function alAzar() {
    const al = a => a[Math.floor(Math.random() * a.length)], ids = Object.keys(RASGO);
    for (;;) {
      const d = { p: al(Object.keys(PRINCIPIO)), q: al(Object.keys(CUALIDAD)), rasgos: [] }, n = 2 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) { const id = al(ids); if (Motor.cabeRasgo(d, id)) d.rasgos.push(id); }
      const p = Motor.puntos(d); if (p >= 0 && p <= 2 && d.rasgos.some(x => RASGO[x].precio > 0)) return d;
    }
  }

  $('#medidas').innerHTML = Object.entries(MEDIDA).map(([m, [t, que]]) => `<div data-m="${m}"><dt>${t} <small>${que}</small></dt><dd><div class="barra"><i></i></div><b></b></dd></div>`).join('');
  $('#elige').onclick = ev => {
    const b = ev.target.closest('.tarjeta'); if (!b) return;
    const { hecho, p, q, rasgo } = b.dataset;
    if (hecho) { const h = HECHOS[hecho]; cambiar({ p: h.p, q: h.q, rasgos: h.rasgos }, `[data-hecho="${hecho}"]`); }
    if (p) cambiar({ p }, `[data-p="${p}"]`);
    if (q) cambiar({ q }, `[data-q="${q}"]`);
    if (rasgo) cambiar({ rasgos: d.rasgos.includes(rasgo) ? d.rasgos.filter(x => x !== rasgo) : [...d.rasgos, rasgo] }, `[data-rasgo="${rasgo}"]`);
  };
  $('#vaciar').onclick = () => cambiar({ rasgos: [] });
  $('#azarVirus').onclick = () => cambiar(alAzar());
  $('#nombreVirus').onkeydown = ev => { if (ev.key === 'Enter' && !$('#listo').disabled) $('#listo').click(); };
  $('#cerrarCreador').onclick = () => $('#creador').close();
  $('#listo').onclick = () => {
    mio = { nombre: limpiarNombre($('#nombreVirus').value), d: Motor.limpiar(d) };
    try { localStorage.setItem(VIRUS, JSON.stringify(mio)); } catch { /* sin permiso o sin espacio vale para esta visita */ }
    $('#creador').close();
  };
  // También al salir con Escape. Si la partida ya se llevó el virus, se queda donde está.
  $('#creador').addEventListener('close', () => { if ($('#plato #virus')) { $('#muestra').prepend($('#virus')); pintarMio(); } });
  $('#disenar').onclick = crear;
  return { get mio() { return mio; }, pintar: pintarMio, abrir: crear, limpiarNombre };
};
Creador.PRINCIPIO = { azufre: ['Azufre', 'ataca'], mercurio: ['Mercurio', 'se mueve'], sal: ['Sal', 'aguanta'] };
Creador.CUALIDAD = { caliente: 'Caliente', frio: 'Frío', humedo: 'Húmedo', seco: 'Seco' };
// Virus para empezar en un toque. Medido con bots, 120 partidas cada uno: ganan entre el 57 % (Feroz) y el 88 % (Acorazado).
Creador.HECHOS = [
  { nombre: 'Acorazado', texto: 'Ni el clima ni los hospitales lo frenan. Ideal para aprender.', p: 'sal', q: 'caliente', rasgos: ['blindado', 'benigno'] },
  { nombre: 'Clásico', texto: 'Viaja por el aire. Sin trucos ni puntos débiles.', p: 'mercurio', q: 'caliente', rasgos: [] },
  { nombre: 'Viajero', texto: 'Cruza mares y fronteras, pero mutar le sale caro.', p: 'mercurio', q: 'humedo', rasgos: ['migratorio', 'costoso'] },
  { nombre: 'Relámpago', texto: 'Contagia muchísimo, aunque sus enfermos se curan antes.', p: 'azufre', q: 'seco', rasgos: ['contagioso', 'curable', 'conocido'] },
  { nombre: 'Fantasma', texto: 'Se extiende despacio y casi nadie lo ve llegar.', p: 'sal', q: 'seco', rasgos: ['discreto', 'lento'] },
  { nombre: 'Feroz', texto: 'El más letal. Todo el mundo sabrá que existes.', p: 'azufre', q: 'humedo', rasgos: ['agresivo', 'llamativo', 'conocido'] },
];
Creador.DIBUJO = { // trazos de 24x24. Las doce mutaciones son las mismas que en el árbol de juego.js
  fiebre: 'M10 13.5V5a2 2 0 0 1 4 0v8.5a4.5 4.5 0 1 1-4 0zM12 9v8', necrosis: 'M5 11a7 7 0 1 1 14 0c0 3-1.5 4-2.5 5v3h-9v-3C6.5 15 5 14 5 11zM9 11h.01M15 11h.01M12 16v3', hemorragia: 'M9 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9zM17.5 12c1.7 2.3 2.8 3.5 2.8 5.2a2.8 2.8 0 0 1-5.6 0c0-1.7 1.1-2.9 2.8-5.2z',
  tos: 'M4 9a5 5 0 1 1 5 5H7l1.5 3.5H6L4 13zM15 8h5M15.5 12l4 2M15.5 4.5l4-1.5', aerosol: 'M7 10h7v11H7zM9 10V6h3v4M15 5h.01M18 3.5h.01M18 7h.01M21 5h.01M21 9h.01', superficies: 'M7 12V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V13V9a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6h-1c-3 0-4-1.5-7-7a1.4 1.4 0 0 1 2-1.5z',
  agua: 'M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0', polvo: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M4 17h6M4 5h.01M7 20.5h.01', capside: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 8l4 2.2v4L12 16.5 8 14.2v-4z',
  criostasis: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5', envoltura: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z', espora: 'M12 21v-7M12 14c-4 0-6-2.5-6-5.5S8.5 3 12 3s6 2.5 6 5.5-2 5.5-6 5.5zM10 8h.01M14 7h.01M12.5 11h.01M7 21h10',
  azufre: 'M13 2 5 13h6l-1 9 9-12h-6z', mercurio: 'M4 18C6 8 12 5 20 5M20 5l-5-3M20 5l-3 5M4 18h.01M3 18a1 1 0 1 0 2 0 1 1 0 0 0-2 0z', sal: 'M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6z',
  contagioso: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.7 4.7a10.3 10.3 0 0 0 0 14.6M19.3 4.7a10.3 10.3 0 0 1 0 14.6',
  agresivo: 'M3 7c6 3 12 3 18 0M6 8.3l1.8 8 2.7-7M18 8.3l-1.8 8-2.7-7',
  todoterreno: 'M8 8a4 4 0 1 0 4 4M8 2v2M2 8h2M3.8 3.8l1.4 1.4M17 9v12M11.8 12l10.4 6M22.2 12l-10.4 6',
  migratorio: 'M2 9c4-3 7-2 10 3 3-5 6-6 10-3M7 17c2-1.5 3.5-1 5 1.5 1.5-2.5 3-3 5-1.5',
  gemelo: 'M8 7a5 5 0 1 0 0 10A5 5 0 0 0 8 7zM17 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM13 12h1',
  blindado: 'M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6zM12 8v8M8 12h8',
  discreto: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM4 20 20 4', llamativo: 'M4 10v4l3 .5L16 19V5L7 9.5zM8 15l1 5h2.5M19 9.5a4 4 0 0 1 0 5',
  esquivo: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v4.5h-4.5', lento: 'M6 3h12M6 21h12M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9',
  benigno: 'M5 20C5 10 10 4 20 4c0 10-6 14-13 13M5 20 14 10', delicado: 'M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11zM12 7.5 10 11l4 2-2 3.5',
  conocido: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21M10.5 7.5v3.5M10.5 13.5h.01', costoso: 'M9 3c3.5 4.5 6 7 6 10.5a6 6 0 0 1-12 0C3 10 5.5 7.5 9 3zM19 4v6M16 7h6',
  esteril: 'M8 5a4 4 0 1 0 0 8M16 5a4 4 0 1 1 0 8M4 20 20 4', curable: 'M7 21a5 5 0 0 1-3.5-8.5l9-9a5 5 0 0 1 7 7l-9 9A5 5 0 0 1 7 21zM8 8l7 7',
};
for (const h of Creador.HECHOS) console.assert(Motor.puntos(h) >= 0 && Motor.limpiar(h).rasgos.length === h.rasgos.length, `Diseño ilegal: ${h.nombre}`);
