// Los cinco niveles de «Aprender a jugar». Aquí no hay reglas: un nivel es una partida normal ya empezada, de la que se enseña solo una parte.
// `prepara` deja la partida a medias, `meta` cuenta lo que falta
// y `paso` mira cómo está la partida y dice qué toca: [texto, botón o región]. Al mirar el estado, sirve aunque alguien se salte el consejo.
const Niveles = (() => {
  const M = typeof Motor !== 'undefined' ? Motor : require('./motor.js'), W = M.W, region = n => W.regiones.findIndex(r => r.nombre === n), nombre = r => W.regiones[r].nombre;
  function pon(e, donde, inf, { gotas = 0, est = 100, letal = 1 } = {}) {
    const r = e.reg[region(donde)]; r.m = r.inm = 0; r.s = 1 - inf; r.inf[0] = inf; r.sev[0] = letal; r.est = est; r.jugo[0] = gotas; e.cepas[0].visto[region(donde)] = true;
  }
  const PASA = '#confirmar', ACCION = t => `#region [data-tipo=${t}]`, NODO = id => `[data-mut=${id}]`;
  const mias = e => e.reg.map((x, r) => r).filter(r => e.reg[r].inf[0] > 0 && e.reg[r].caida < 0);
  const mayor = (e, f) => mias(e).sort((a, b) => f(e.reg[b], b) - f(e.reg[a], a))[0];
  const saltable = e => W.regiones.map((_, r) => r).filter(r => M.puedeAccion(e, 1, 'salto', r)).sort((a, b) => W.regiones[b].valor - W.regiones[a].valor)[0];
  const en = (j, r, texto, luego) => j.sel === r ? luego : [`${texto} Toca <b>${nombre(r)}</b> en el mapa.`, r]; // primero la región, luego su botón
  const destilar = (j, texto) => { const r = mayor(j.e, x => Math.floor(x.jugo[0])); return r !== undefined && M.gotas(j.e, 0, r) > 0 ? en(j, r, texto, [`${texto} Pulsa <b>Destilar</b>.`, '#destilar']) : null; };

  const lista = [
    // Qué partes de la pantalla existen en cada nivel está en alquimia.css (data-nivel).
    { nombre: 'Contagia', aprende: 'El mapa y cómo te extiendes', origen: 'Brasil', semilla: 1,
      entrada: [['Eres un virus', 'Los puntos naranjas son personas infectadas. Ahora mismo estás en una sola región: Brasil.'], ['Tu primera misión', 'Infecta <b>3 regiones</b>. Aquí no hay reloj ni enemigos. Sigue siempre lo que parpadea en blanco.']],
      prepara(e) { pon(e, 'Brasil', 0.06); e.cepas[0].saldo = 40; },
      meta: e => [e.cepas[0].visto.filter(Boolean).length, 3, 'regiones infectadas'],
      paso(j) {
        const r = region('Brasil');
        if (j.e.semana === 1) return j.sel === r ? ['Estos son tus infectados. Cada semana contagian a más gente y algunos viajan a otras regiones. Pulsa <b>Terminar semana</b> y mira qué pasa.', PASA] : ['Aquí empiezas. Toca <b>Brasil</b> en el mapa.', r];
        if (j.orden.acciones.length) return ['Listo. Ocurrirá al pasar la semana. Pulsa <b>Terminar semana</b>.', PASA];
        const s = saltable(j.e); if (s === undefined) return ['Deja que crezca. Pulsa <b>Terminar semana</b>.', PASA];
        return en(j, s, 'No tienes que esperar a que alguien viaje.', [`<b>Salto</b> lleva el virus a ${nombre(s)} esta misma semana. Púlsalo.`, ACCION('salto')]);
      },
      salida: 'El virus viaja solo entre regiones conectadas. Si tienes prisa, usa «Salto».' },
    { nombre: 'Consigue esencia', aprende: 'De dónde sale lo que gastas', origen: 'Brasil', semilla: 2,
      entrada: [['Todo cuesta esencia', 'Las regiones infectadas llenan un <b>matraz</b> poco a poco: una gota por semana, hasta tres. Destilarlo te da esencia.'], ['Tu misión', 'Destila <b>2 matraces</b> y usa <b>2 acciones</b>. Cuanto más lleno está el matraz, más da.']],
      prepara(e) { pon(e, 'Brasil', 0.12, { gotas: 3 }); pon(e, 'Andes', 0.05, { gotas: 2 }); pon(e, 'África Occidental', 0.04, { gotas: 1 }); e.cepas[0].saldo = 0; },
      meta: (e, h) => [Math.min(2, h.destila) + Math.min(2, h.actua), 4, 'pasos hechos'],
      paso(j) {
        const { orden, hecho } = j, puesta = orden.matraz !== null;
        if (!puesta && hecho.destila < 2) { const x = destilar(j, hecho.destila ? 'Queda otro matraz con gotas.' : 'El matraz de Brasil está lleno.'); if (x) return x; }
        if (!orden.acciones.length && hecho.actua < 2 && j.saldo >= 1) return en(j, mayor(j.e, x => x.inf[0] * x.s), 'Ya tienes esencia: gástala.', ['<b>Supercontagio</b> acelera el contagio aquí durante una semana. Púlsalo.', ACCION('brote')]);
        return [puesta && !hecho.destila ? 'Tendrás la esencia la semana que viene. Pulsa <b>Terminar semana</b>.' : 'Pulsa <b>Terminar semana</b>.', PASA];
      },
      salida: 'Cada semana puedes destilar un matraz. Lleno da 7; con una gota, solo 2.' },
    { nombre: 'Muta', aprende: 'El Árbol y sus mejoras', origen: 'Brasil', semilla: 3,
      entrada: [['Mejora tu virus', 'En el <b>Árbol</b> compras mutaciones con esencia: una por semana. Cada una cambia tu virus y abre las de al lado.'], ['Tu misión', 'Compra <b>2 mutaciones</b>. Pasa el ratón por encima, o mantén el dedo, para ver qué hace cada una.']],
      prepara(e) { pon(e, 'Brasil', 0.15, { gotas: 2 }); pon(e, 'Andes', 0.08, { gotas: 1 }); pon(e, 'África Occidental', 0.06, { gotas: 1 }); e.cepas[0].saldo = 14; },
      meta: e => [Object.keys(e.cepas[0].cartas).length - 1, 2, 'mutaciones compradas'],
      paso(j) {
        if (j.orden.carta) return [`Compras <b>${M.CEPA[j.orden.carta].nombre}</b> al pasar la semana. Pulsa <b>Terminar semana</b>.`, PASA];
        const id = Object.keys(M.CEPA).filter(j.toca).sort((a, b) => M.CEPA[b].c - M.CEPA[a].c || 0)[0];
        if (id) return [Object.keys(j.e.cepas[0].cartas).length < 2 ? `Las encendidas se pueden comprar. <b>${M.CEPA[id].nombre}</b> te ayuda a extenderte: tócala.` : 'Se han abierto otras. Elige la que quieras; todas las encendidas valen.', NODO(id)];
        return (j.orden.matraz === null && destilar(j, 'Te falta esencia.')) || ['Ahorra una semana. Pulsa <b>Terminar semana</b>.', PASA];
      },
      salida: 'Contagio te extiende, sigilo te esconde y letalidad hace caer regiones. Cuantas más mutaciones tienes, más cuestan.' },
    { nombre: 'Haz caer una región', aprende: 'Cómo se ganan los puntos', origen: 'África Central', semilla: 4,
      entrada: [['Así se gana', 'Cada región tiene una barra blanca: su <b>estabilidad</b>. Tus infectados la gastan. Cuando llega a cero, la región cae.', null], ['Tu misión', 'Haz caer <b>una región</b>. Te dará tantos puntos como marca su número en el mapa.']],
      prepara(e) { e.cepas[0].l = 4; pon(e, 'África Central', 0.2, { est: 60, letal: 4, gotas: 2 }); pon(e, 'África Occidental', 0.05, { gotas: 1, letal: 4 }); pon(e, 'África Oriental', 0.04, { gotas: 1, letal: 4 }); e.cepas[0].saldo = 8; },
      meta: e => [e.reg.filter(r => r.caida >= 0).length, 1, 'región caída'],
      paso(j) {
        const r = mayor(j.e, x => -x.est);
        if (r === undefined) return ['Pulsa <b>Terminar semana</b>.', PASA];
        if (!j.orden.acciones.length && j.saldo >= 1) return en(j, r, 'Ve a la región más débil.', ['Mira su estabilidad. Más infectados la gastan antes: pulsa <b>Supercontagio</b>.', ACCION('brote')]);
        return ['Pulsa <b>Terminar semana</b> y mira cómo baja la barra blanca.', PASA];
      },
      salida: 'Más infectados y más letalidad gastan antes la estabilidad. Los puntos de las regiones caídas son los que te hacen ganar.' },
    { nombre: 'Gana a la vacuna', aprende: 'Una partida corta de verdad', origen: 'Asia del Sur', semilla: 5, rival: true,
      entrada: [['Ahora hay un rival', 'La <b>Humanidad</b> busca tu virus y prepara una vacuna. Si llega al 100 %, pierdes.', '#franja [data-info=vacuna]'], ['Tu misión', 'Consigue <b>10 puntos</b> antes que la vacuna. Las primeras semanas te aconsejo; después decides tú.', '#franja .objetivo']],
      prepara(e) { pon(e, 'Asia del Sur', 0.03, { gotas: 2 }); e.cepas[0].saldo = 10; },
      meta: e => [e.cepas[0].pts, 10, 'puntos'],
      paso(j) {
        const { orden, consejo: c } = j;
        if (j.e.semana > 5 || !c) return ['Ahora decides tú: destila, muta y actúa. Cuando acabes, <b>Terminar semana</b>.', null];
        if (orden.matraz === null) { const x = destilar(j, 'Empieza por la esencia.'); if (x) return x; }
        if (c.carta && !orden.carta && j.toca(c.carta)) return [`Una buena mutación ahora: <b>${M.CEPA[c.carta].nombre}</b>.`, NODO(c.carta)];
        const a = (c.acciones || [])[0];
        if (a && !orden.acciones.length && j.saldo >= M.ACCION[a.tipo].coste) return en(j, a.r, 'Toca actuar en el mapa.', [`Usa <b>${M.ACCION[a.tipo].nombre}</b> aquí.`, ACCION(a.tipo)]);
        return ['Lo tienes todo. Pulsa <b>Terminar semana</b>.', PASA];
      },
      salida: 'Ya sabes jugar. En una partida completa necesitas 21 puntos, y además puedes fusionar mutaciones: el juego te avisará cuando puedas.' },
  ];
  // La partida de un nivel, lista para la semana 1.
  function empezar(n) {
    const x = lista[n - 1], e = M.resolver(M.nueva({ cepas: 1, semilla: x.semilla }), [null, { foco: region(x.origen) }]);
    e.registro = []; e.vacuna = 0; x.prepara(e); return e;
  }
  // Tras cada semana. Sin rival no hay vacuna ni detección. Devuelve true, false o null si sigue.
  function revisar(n, e, hecho) {
    const x = lista[n - 1], [van, son] = x.meta(e, hecho);
    if (!x.rival) { e.vacuna = 0; e.ganador = null; for (const r of e.reg) r.det = false; e.registro = e.registro.filter(q => q.t !== 'detecta'); }
    return van >= son ? true : e.ganador ? false : null;
  }
  return { lista, empezar, revisar, region };
})();
if (typeof module !== 'undefined') module.exports = Niveles;
