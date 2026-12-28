// PROTOTIPO de alquimia (ver ../ALQUIMIA.md): copia de ../js/motor.js con mutaciones, virtudes y fusiones.
// Reglas del juego. Funciones puras: (estado, órdenes) -> estado nuevo. Sin pantalla y sin red.
// El azar (virtudes y contagios entre regiones) sale de una semilla guardada en la partida: mismas órdenes, mismo resultado.
const Motor = (() => {
  const W = typeof MUNDO !== 'undefined' ? MUNDO : require('../js/mundo.js');
  const LL = typeof LLEGADA !== 'undefined' ? LLEGADA : require('./llegada.js'); // cómo llegó: vía y primer huésped
  const N = W.regiones.length;

  const K = {
    contagio: 1.15, porPunto: 0.13, malClima: 0.6, delicado: 0.35,      // fuerza de contagio semanal
    salida: 0.5,                                         // parte de infectados que sana o muere cada semana
    salto: 0.004, minimo: 0.0004,                        // tamaño del foco de un salto, y extinción
    viaje: { t: 2.4, a: 1.9, m: 1.4 }, minSalto: 0.01,   // viajeros infectados por tipo de enlace
    intento: 1.2, prende: 0.5, prendeSan: [0, 0.15, 0, -0.15], prendeClima: -0.05, prendeS: 0.03, prendeCuar: -0.2, prendeControl: 0.6, // que salga un viajero, y que su contagio prenda
    dano: 26, sanidad: [0, 1, 0.85, 0.7], reposo: 3,     // estabilidad perdida por infectados x letalidad
    muerte: 0.02,
    visBase: 0.3, visL: 0.08, visS: 0.07, umbral: 0.02, curable: 0.05, esquivo: 0.08, gemelo: 0.3, llamativo: 0.1,  // detección
    vacBase: [0, 2.75, 1.35, 1.35, 1.4], vacReg: 0.25, calor: 8,   // vacuna por semana; la base baja si hay varias cepas. calor: ventaja de la vacuna si naces caliente, que está en el centro del árbol
    subeHum: 1, mascara: 0.88, inicio: 12, porSobrante: 2, acciones: 3, recargo: 2, ingresoHum: 1, ayuda: 3,
    matraz: 0.01, pago: [0, 2, 4, 7],                    // infectados que hacen falta para que caiga una gota por semana, y lo que da destilar con 1, 2 o 3
    cuarentena: 0.5, brote: 1.6, letargo: 0.7,
    vacTotal: 3.5, ola0: 0.8, ola: 0.3, reserva: 3, resto: 0.01,   // Pandemia total: su vacuna base. Infinito: ritmo de la vacuna en la primera oleada, cuánto acelera en cada una, y en cuántas regiones y con cuántos infectados vuelves
    metas: [0, 21, 14, 11, 9],                          // puntos de colapso para ganar según número de cepas
  };

  // c contagio, s sigilo, l letalidad. `max` = veces que un mismo asiento puede comprarla.
  // Tabla fija: principio x cualidad. Cada mutación se compra una vez.
  const CEPA = {
    fiebre: { nombre: 'Fiebre alta', p: 'azufre', q: 'caliente', coste: 3, max: 1, l: 2, c: 1, s: -2 },
    necrosis: { nombre: 'Necrosis lenta', p: 'azufre', q: 'frio', coste: 3, max: 1, l: 3 },
    hemorragia: { nombre: 'Hemorragia', p: 'azufre', q: 'humedo', coste: 5, max: 1, l: 4, s: -3 },
    tos: { nombre: 'Tos seca', p: 'azufre', q: 'seco', coste: 2, max: 1, c: 3, l: 1, s: -1 },
    aerosol: { nombre: 'Aerosol', p: 'mercurio', q: 'caliente', coste: 4, max: 1, c: 3 },
    superficies: { nombre: 'Superficies frías', p: 'mercurio', q: 'frio', coste: 3, max: 1, c: 1, rasgo: 'superficies', texto: '+4 de contagio donde la sanidad es baja' },
    agua: { nombre: 'Agua contaminada', p: 'mercurio', q: 'humedo', coste: 3, max: 1, c: 2, rasgo: 'polizon', texto: 'viajas el doble por mar y aire' },
    polvo: { nombre: 'Polvo', p: 'mercurio', q: 'seco', coste: 2, max: 1, c: 1, rasgo: 'aves', texto: 'por tierra ignoras fronteras cerradas' },
    capside: { nombre: 'Cápside térmica', p: 'sal', q: 'caliente', coste: 4, max: 1, rasgo: 'clima', texto: 'ningún clima te frena' },
    criostasis: { nombre: 'Criostasis', p: 'sal', q: 'frio', coste: 2, max: 1, c: 1, s: 2 },
    envoltura: { nombre: 'Envoltura grasa', p: 'sal', q: 'humedo', coste: 3, max: 1, rasgo: 'resistencia', texto: 'ignoras hospitales y antivirales' },
    espora: { nombre: 'Espora', p: 'sal', q: 'seco', coste: 2, max: 1, c: 2, s: 3 },
  };
  // En cada partida entran 6 de las 12 virtudes; cada una se esconde en dos mutaciones. Los números son por nivel.
  const V = { uroboros: 0.05, sangria: 0.04, oro: 0.25, plomo: 0.15, cria: 2, ruido: 0.1, fermento: 0.05, prisa: 0.12, transmuta: 90, terco: 0.08, resto: 0.5,
    marea: 0.04, solo: 0.12, masa: 0.2, lastre: 0.15, eclipse: 0.4, resaca: 0.15, retraso: 0.06, parasito: 0.05, eco: 0.25, cerco: 0.1, azogue: 0.5, foco: 0.15 };
  const pc = x => Math.round(100 * x);
  const VIRTUD = {
    uroboros: { nombre: 'Uróboros', don: n => `cada semana, el ${5 * n} % de los inmunes vuelve a ser vulnerable`, deuda: n => `cada semana se cura el ${4 * n} % de tus infectados` },
    oro: { nombre: 'Oro', don: n => `las regiones de valor 3 o más pierden un ${25 * n} % más de estabilidad`, deuda: n => `las demás pierden un ${15 * n} % menos` },
    homunculo: { nombre: 'Homúnculo', don: n => `tus focos nuevos nacen ${1 + 2 * n} veces más grandes`, deuda: () => 'te detectan antes' },
    fermento: { nombre: 'Fermento', don: n => `contagias un ${pc(V.fermento * n)} % más por cada semana sin actuar en una región, hasta 3`, deuda: n => `donde actúas, contagias un ${12 * n} % menos esa semana` },
    transmutacion: { nombre: 'Transmutación', don: n => `ganas 1 de esencia por cada ${Math.round(V.transmuta / n)} de estabilidad que destruyes`, deuda: n => `destruyes un ${8 * n} % menos` },
    sacrificio: { nombre: 'Sacrificio', don: n => `cuando haces colapsar una región, saltas a ${n === 1 ? 'una vecina' : n + ' vecinas'}`, deuda: n => `pierdes el ${Math.round(100 * (1 - 0.5 ** n))} % de los infectados de esa región` },
    marea: { nombre: 'Marea', don: n => `contagias un ${pc(V.marea * n)} % más por cada región vecina que también infectes, hasta 3`, deuda: n => `donde no infectas ninguna vecina, contagias un ${pc(V.solo * n)} % menos` },
    plomo: { nombre: 'Plomo', don: n => `donde infectas a más del ${pc(V.masa)} %, la región pierde un ${pc(V.lastre * n)} % más de estabilidad`, deuda: n => `donde infectas a menos, pierde un ${pc(Math.min(0.7, V.lastre * n))} % menos` },
    eclipse: { nombre: 'Eclipse', don: n => `una semana de cada cuatro (4, 8, 12…) contagias un ${pc(V.eclipse * n)} % más y no te detectan en regiones nuevas`, deuda: n => `la semana siguiente contagias un ${pc(Math.min(0.6, V.resaca * n))} % menos` },
    parasito: { nombre: 'Parásito', don: n => `la vacuna avanza un ${pc(Math.min(0.5, V.retraso * n))} % menos cada semana`, deuda: n => `contagias un ${pc(Math.min(0.6, V.parasito * n))} % menos` },
    simpatia: { nombre: 'Simpatía', don: n => `tu Supercontagio también llega a las vecinas que infectes: allí contagias un ${pc(V.eco * n)} % más`, deuda: n => `junto a una región en cuarentena, contagias un ${pc(Math.min(0.6, V.cerco * n))} % menos` },
    azogue: { nombre: 'Azogue', don: n => `tus saltos cruzan fronteras cerradas, y tus viajes también, ${V.azogue * n < 1 ? `al ${pc(V.azogue * n)} % de su ritmo` : 'sin perder ritmo'}`, deuda: n => `tus focos nuevos nacen un ${pc(Math.min(0.7, V.foco * n))} % más pequeños` },
  };
  // El creador. Precio en puntos: positivo cuesta, negativo da. Medido: un punto vale unos 3,5 puntos de victorias, lo mismo que 2 de esencia al empezar.
  const RASGO = {
    contagioso: { nombre: 'Contagioso', precio: 4, c: 2, texto: 'empiezas con +2 de contagio', contra: 'lento' },
    agresivo: { nombre: 'Agresivo', precio: 6, l: 2, texto: 'empiezas con +2 de letalidad', contra: 'benigno' },
    todoterreno: { nombre: 'Todoterreno', precio: 6, rasgo: 'clima', texto: 'ningún clima te frena', contra: 'delicado' },
    migratorio: { nombre: 'Migratorio', precio: 1, rasgo: 'aves', texto: 'por tierra ignoras fronteras cerradas' },
    gemelo: { nombre: 'Gemelo', precio: 5, texto: 'naces también, con menos infectados, en una región lejana' },
    blindado: { nombre: 'Blindado', precio: 3, rasgo: 'resistencia', texto: 'ignoras hospitales y antivirales' },
    discreto: { nombre: 'Discreto', precio: 4, texto: 'cada región donde te detectan acelera la vacuna un 40 % menos', contra: 'llamativo' },
    esquivo: { nombre: 'Esquivo', precio: 1, texto: 'cada semana, el 8 % de los inmunes vuelve a ser vulnerable' },
    lento: { nombre: 'Lento', precio: -5, c: -2, texto: 'empiezas con −2 de contagio', contra: 'contagioso' },
    benigno: { nombre: 'Benigno', precio: -4, l: -1, texto: 'empiezas con −1 de letalidad', contra: 'agresivo' },
    delicado: { nombre: 'Delicado', precio: -5, texto: 'los climas ajenos te frenan más', contra: 'todoterreno' },
    conocido: { nombre: 'Conocido', precio: -2, texto: 'la vacuna empieza en el 5 %' },
    costoso: { nombre: 'Costoso', precio: -3, texto: 'cada mutación cuesta 1 más' },
    esteril: { nombre: 'Estéril', precio: -2, texto: 'solo puedes hacer dos fusiones' },
    curable: { nombre: 'Curable', precio: -3, texto: 'cada semana se cura el 5 % de tus infectados' },
    llamativo: { nombre: 'Llamativo', precio: -5, texto: 'cada región donde te detectan acelera la vacuna un 40 % más', contra: 'discreto' },
  };
  const DISENO = { p: 'mercurio', q: 'caliente', rasgos: [] }, TOPE = 3; // hasta 3 ventajas y 3 defectos
  const puntos = d => -d.rasgos.reduce((s, x) => s + RASGO[x].precio, 0);
  const cabeRasgo = (d, id) => !d.rasgos.includes(id) && !d.rasgos.includes(RASGO[id].contra) && d.rasgos.filter(x => RASGO[x].precio > 0 === RASGO[id].precio > 0).length < TOPE;
  // Un diseño puede venir de lo guardado en el navegador: si algo no es legal, se juega con el virus básico.
  function limpiar(d) {
    const x = { ...DISENO, rasgos: [] };
    if (!d || !Array.isArray(d.rasgos) || !Object.values(CEPA).some(m => m.p === d.p && m.q === d.q)) return x;
    Object.assign(x, { p: d.p, q: d.q });
    for (const id of d.rasgos) { if (typeof id !== 'string' || !Object.hasOwn(RASGO, id) || !cabeRasgo(x, id)) return { ...DISENO, rasgos: [] }; x.rasgos.push(id); }
    return puntos(x) < 0 ? { ...DISENO, rasgos: [] } : x;
  }
  const tiene = (c, id) => c.diseno.rasgos.includes(id);
  const afin = (d, id) => CEPA[id].p === d.p || CEPA[id].q === d.q; // tu naturaleza abarata 6 de las 12 mutaciones
  const OPUESTA = { caliente: 'frio', frio: 'caliente', humedo: 'seco', seco: 'humedo' };
  const FUSION = { coste: 2, max: 3, semana: 8, pistas: 4, virtudes: 6, huecos: 2, sube: 0.5, exaltar: 4 };
  // huecos por principio: sin tope, todos acaban con las 12 mutaciones y el mismo virus. sube: cada mutación encarece las siguientes, para que comprar dure toda la partida.
  // El árbol. En cada rama, lo caliente lleva a lo húmedo o a lo seco, y de ahí al frío; los contrarios nunca se tocan. Las tres ramas se unen por lo caliente, por los lados y por lo frío: así ninguna ruta se queda sin salida.
  const RAMAS = ['azufre', 'sal', 'mercurio'];
  const ARBOL = Object.fromEntries(Object.keys(CEPA).map(a => [a, Object.keys(CEPA).filter(b => {
    const x = CEPA[a], y = CEPA[b], sigue = (u, v) => u.q === 'seco' && v.q === 'humedo' && RAMAS[(RAMAS.indexOf(u.p) + 1) % 3] === v.p;
    return a !== b && (x.p === y.p ? x.q !== y.q && OPUESTA[x.q] !== y.q : (x.q === y.q && (x.q === 'caliente' || x.q === 'frio')) || sigue(x, y) || sigue(y, x));
  })]));
  const natal = d => Object.keys(CEPA).find(id => CEPA[id].p === d.p && CEPA[id].q === d.q); // la mutación con la que naces
  const dispone = (hum, id) => !HUM[id].tras.length || HUM[id].tras.some(x => hum.cartas[x]); // lo mismo, para la Humanidad
  const abierta = (c, id) => ARBOL[id].some(x => c.cartas[x]);
  const esencia = d => K.inicio - CEPA[natal(d)].coste + K.porSobrante * puntos(d); // nacer con una mutación cara deja menos para empezar
  const clase = (a, b) => OPUESTA[CEPA[a].q] === CEPA[b].q ? 'inestable' : CEPA[a].p === CEPA[b].p ? 'pura' : 'estable';
  // Qué dan dos mutaciones juntas. La tercera fusión es la Piedra: no deja deuda.
  function fundir(e, k, { a, b, elige }) {
    const tipo = clase(a, b), va = e.cielo[a], vb = e.cielo[b], piedra = e.cepas[k].fus.length === FUSION.max - 1;
    const x = tipo === 'inestable' ? 2 : 1, don = {}, deuda = {};
    for (const v of tipo === 'pura' ? [elige === b ? vb : va] : [va, vb]) { don[v] = (don[v] || 0) + (tipo === 'pura' ? 2 : x); if (!piedra) deuda[v] = (deuda[v] || 0) + x; }
    return { tipo, piedra, don, deuda };
  }
  // Exaltar: subir un nivel una virtud despierta, con su deuda. Cada vez cuesta 2 más. Ocupa la fusión de la semana.
  const precioExaltar = (e, k) => FUSION.exaltar + 2 * e.cepas[k].exaltadas;
  const puedeExaltar = (e, k, v) => typeof v === 'string' && Object.hasOwn(e.cepas[k].don, v) && e.cepas[k].saldo >= precioExaltar(e, k);
  const etapa = e => e.semana >= FUSION.semana || e.reg.some(r => r.caida >= 0);
  const maxFus = c => FUSION.max - tiene(c, 'esteril');
  function puedeFusion(e, k, f) {
    const c = e.cepas[k];
    return !!f && f.a !== f.b && [f.a, f.b].every(x => typeof x === 'string' && Object.hasOwn(CEPA, x) && c.cartas[x] && !c.fus.some(g => g.a === x || g.b === x))
      && c.fus.length < maxFus(c) && (!c.fus.length || etapa(e)) && c.saldo >= FUSION.coste;
  }
  // El árbol de la Humanidad: `tras` son las medidas que abren esta; basta una, y sin ninguna está abierta desde el principio.
  const HUM = {
    vigilancia: { nombre: 'Vigilancia', rama: 'detectar', tras: [], coste: 3, max: 1, rasgo: 'vigilancia', texto: 'Detectas brotes con la mitad de casos.' },
    muestras: { nombre: 'Banco de muestras', rama: 'detectar', tras: ['vigilancia'], coste: 2, max: 1, rasgo: 'muestras', texto: 'La vacuna avanza 3 ahora.' },
    cooperacion: { nombre: 'Cooperación', rama: 'detectar', tras: ['vigilancia'], coste: 3, max: 2, texto: 'Recibes 1 más cada semana.' },
    secuencia: { nombre: 'Secuenciación', rama: 'detectar', tras: ['muestras', 'cooperacion'], coste: 6, max: 2, texto: 'La vacuna avanza 1 más cada semana.' },
    mascarillas: { nombre: 'Mascarillas', rama: 'contener', tras: [], coste: 3, max: 2, texto: 'El contagio baja un 12 % en todo el mundo.' },
    campana: { nombre: 'Campaña informativa', rama: 'contener', tras: ['mascarillas'], coste: 3, max: 1, rasgo: 'campana', texto: 'La cuarentena dura una semana más y ya no resta estabilidad.' },
    ayuda: { nombre: 'Ayuda humanitaria', rama: 'contener', tras: ['mascarillas'], coste: 2, max: 3, texto: 'Las 3 regiones en pie más dañadas recuperan 25 de estabilidad.' },
    controles: { nombre: 'Controles sanitarios', rama: 'contener', tras: ['campana', 'ayuda'], coste: 2, max: 1, rasgo: 'controles', texto: 'Los virus viajan un 40 % menos.' },
    personal: { nombre: 'Personal sanitario', rama: 'curar', tras: [], coste: 2, max: 3, texto: 'Todas las regiones en pie recuperan 8 de estabilidad.' },
    antivirales: { nombre: 'Antivirales', rama: 'curar', tras: ['personal'], coste: 3, max: 2, texto: 'Todas las cepas hacen 1 menos de letalidad.' },
    anticuerpos: { nombre: 'Anticuerpos', rama: 'curar', tras: ['personal'], coste: 4, max: 2, texto: 'La cepa con más puntos, o con más infectados si empatan, pierde el 25 % de sus infectados.' },
    ensayo: { nombre: 'Ensayo clínico', rama: 'curar', tras: ['antivirales', 'anticuerpos'], coste: 3, max: 4, texto: 'La vacuna avanza 7 ahora.' },
  };
  const ACCION = {
    brote: { lado: 'cepa', nombre: 'Supercontagio', coste: 1, texto: 'Contagio x1,6 esta semana en una región donde estés.' },
    salto: { lado: 'cepa', nombre: 'Salto', coste: 2, texto: 'Abre un foco en una región vecina. Falla si la frontera está cerrada.' },
    letargo: { lado: 'cepa', nombre: 'Letargo', coste: 1, texto: 'Esa región no puede ser detectada esta semana. Contagio x0,7.' },
    rastreo: { lado: 'hum', nombre: 'Rastreo', coste: 1, texto: 'Saca a la luz los brotes ocultos de esta región y de sus vecinas.' },
    cuarentena: { lado: 'hum', nombre: 'Cuarentena', coste: 2, texto: 'Contagio a la mitad durante 2 semanas. Resta 5 de estabilidad.' },
    cierre: { lado: 'hum', nombre: 'Cerrar fronteras', coste: 1, texto: 'Nada entra ni sale durante 5 semanas.' },
    hospital: { lado: 'hum', nombre: 'Hospital de campaña', coste: 2, texto: 'Letalidad a la mitad 3 semanas y +15 de estabilidad.' },
  };

  const vecinos = W.regiones.map(() => []);
  for (const [a, b, tipo] of W.enlaces) { vecinos[a].push({ r: b, tipo }); vecinos[b].push({ r: a, tipo }); }

  // Dónde nace el gemelo: la región más alejada en saltos; si empatan, la de tu mismo clima y luego la primera.
  function gemela(r) {
    const d = Array(N).fill(-1), cola = [r]; d[r] = 0;
    for (const x of cola) for (const v of vecinos[x]) if (d[v.r] < 0) { d[v.r] = d[x] + 1; cola.push(v.r); }
    const nota = i => 2 * d[i] + (W.regiones[i].clima === W.regiones[r].clima);
    return d.reduce((m, _, i) => nota(i) > nota(m) ? i : m, 0);
  }

  const suma = a => { let t = 0; for (const x of a) t += x; return t; };
  const acotar = (x, a, b) => Math.min(b, Math.max(a, x));

  function azar(e) { // mulberry32 con el estado dentro de la partida
    let t = e.rng = (e.rng + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Cómo se gana: 'colapso' (puntos), 'total' (todas las regiones a la vez) o 'infinito' (cada vez que llegas a los puntos empieza otra oleada).
  const RETOS = ['colapso', 'total', 'infinito'];
  const meta = e => e.reto === 'total' ? N : K.metas[e.cepas.length];
  const avance = (e, k) => e.reto === 'total' ? e.reg.filter(r => r.caida >= 0 || r.inf[k] > 0).length : e.cepas[k].pts;

  function nueva({ cepas, semilla, disenos = [], reto = 'colapso' }) {
    const ceros = () => Array(cepas).fill(0);
    const e = {
      reto: RETOS.includes(reto) ? reto : 'colapso', ola: 1, semana: 0, rng: semilla | 0, vacuna: 0, ganador: null, registro: [],
      cepas: Array.from({ length: cepas }, (_, k) => ({ saldo: 0, c: 0, s: 0, l: 1, origen: -1, clima: '', pts: 0, total: 0, rasgos: {}, cartas: {}, visto: Array(N).fill(false), fus: [], don: {}, deuda: {}, polvo: 0, exaltadas: 0, diseno: limpiar(disenos[k]) })),
      hum: { saldo: 3 + cepas, contagio: 1, invest: 0, antiviral: 0, renta: 0, rasgos: {}, cartas: {} },
      reg: W.regiones.map(() => ({ s: 1, m: 0, inm: 0, est: 100, caida: -1, det: false, sabido: [0, 0], cuar: 0, cierre: 0, hosp: 0, oculto: 0, inf: ceros(), sev: ceros(), dano: ceros(), presion: ceros(), ferm: ceros(), jugo: ceros() })),
      oferta: { cepa: Object.keys(CEPA), hum: Object.keys(HUM) },
    };
    for (const c of e.cepas) {
      const n = natal(c.diseno); c.saldo = esencia(c.diseno); c.cartas[n] = 1; mutar(c, CEPA[n]);
      for (const id of c.diseno.rasgos) { const x = RASGO[id]; c.c += x.c || 0; c.l += x.l || 0; if (x.rasgo) c.rasgos[x.rasgo] = true; }
      if (tiene(c, 'conocido')) e.vacuna += 5;
      if (c.diseno.q === 'caliente') e.vacuna += K.calor;
    }
    // El cielo de la partida: qué virtud esconde cada mutación, y cuatro pistas para todos.
    const baraja = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar(e) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const ids = Object.keys(CEPA), seis = baraja(Object.keys(VIRTUD)).slice(0, FUSION.virtudes), virtudes = baraja([...seis, ...seis]);
    e.cielo = Object.fromEntries(ids.map((id, i) => [id, virtudes[i]]));
    e.pistas = baraja(ids.slice()).slice(0, FUSION.pistas);
    return e;
  }

  const clonar = e => ({
    ...e, registro: [],
    cepas: e.cepas.map(c => ({ ...c, rasgos: { ...c.rasgos }, cartas: { ...c.cartas }, visto: c.visto.slice(), fus: c.fus.slice(), don: { ...c.don }, deuda: { ...c.deuda } })),
    hum: { ...e.hum, rasgos: { ...e.hum.rasgos }, cartas: { ...e.hum.cartas } },
    reg: e.reg.map(r => ({ ...r, inf: r.inf.slice(), sev: r.sev.slice(), dano: r.dano.slice(), presion: r.presion.slice(), ferm: r.ferm.slice(), jugo: r.jugo.slice() })),
  });

  // Asiento 0 = Humanidad, 1..n = cepas.
  const quien = (e, asiento) => asiento === 0 ? e.hum : e.cepas[asiento - 1];
  const cartasDe = asiento => asiento === 0 ? HUM : CEPA;
  const precio = (e, asiento, id) => {
    if (!asiento) return HUM[id].coste + Math.floor(K.subeHum * suma(Object.values(e.hum.cartas))); // cada medida encarece las siguientes
    const c = e.cepas[asiento - 1];
    return Math.max(1, CEPA[id].coste + Math.floor(FUSION.sube * Object.keys(c.cartas).length) + tiene(c, 'costoso') - afin(c.diseno, id));
  };
  const cabe = (e, asiento, id) => !asiento || Object.keys(e.cepas[asiento - 1].cartas).filter(x => CEPA[x].p === CEPA[id].p).length < FUSION.huecos;
  const maxAcciones = (e, asiento) => asiento === 0 ? e.cepas.length : K.acciones;
  const recargo = (asiento, i) => asiento ? K.recargo * i : 0; // la segunda y la tercera acción de la cepa cuestan más: es el gasto del final de la partida

  function puedeCarta(e, asiento, id) {
    const j = quien(e, asiento), c = cartasDe(asiento)[id];
    return !!c && e.oferta[asiento === 0 ? 'hum' : 'cepa'].includes(id) && (j.cartas[id] || 0) < c.max && j.saldo >= precio(e, asiento, id) && cabe(e, asiento, id) && (asiento ? abierta(e.cepas[asiento - 1], id) : dispone(e.hum, id));
  }
  // El matraz. Cada semana cae una gota donde haya infectados de sobra, hasta 3. La cepa destila uno por semana; la Humanidad analiza uno donde ya la detectó.
  const gotas = (e, k, r) => Math.floor(e.reg[r].jugo[k]);
  const puedeMatraz = (e, asiento, r) => Number.isInteger(r) && !!e.reg[r] && (asiento ? gotas(e, asiento - 1, r) > 0 : e.reg[r].det && e.reg[r].jugo.some(x => x >= 1));
  function puedeAccion(e, asiento, tipo, r) {
    const a = typeof tipo === 'string' && Object.hasOwn(ACCION, tipo) && ACCION[tipo], reg = e.reg[r];
    if (!a || !reg || !Number.isInteger(r) || (a.lado === 'hum') !== (asiento === 0)) return false;
    if (asiento === 0) return reg.caida < 0;
    const k = asiento - 1;
    if (tipo !== 'salto') return reg.inf[k] > 0;
    if (reg.inf[k] > 0) return false;
    return !e.reg.some(x => x.inf[k] > 0) || vecinos[r].some(v => e.reg[v.r].inf[k] >= K.minSalto);
  }

  // Limpia una orden que puede venir de la red: solo pasa lo legal y pagable.
  function validar(e, asiento, orden) {
    const o = orden && typeof orden === 'object' ? orden : {};
    if (e.semana === 0) {
      const vale = (t, id) => typeof id === 'string' && Object.hasOwn(t, id) ? id : null;
      return { foco: Number.isInteger(o.foco) && o.foco >= 0 && o.foco < N ? o.foco : 0, via: vale(LL.via, o.via), huesped: vale(LL.huesped, o.huesped) };
    }
    const limpia = { carta: null, acciones: [] };
    if (puedeMatraz(e, asiento, o.matraz)) limpia.matraz = o.matraz;
    let queda = quien(e, asiento).saldo;
    if (asiento > 0 && puedeFusion(e, asiento - 1, o.fusion)) { const { a, b, elige } = o.fusion; limpia.fusion = { a, b, elige: elige === b ? b : a }; queda -= FUSION.coste; }
    else if (asiento > 0 && o.fusion && puedeExaltar(e, asiento - 1, o.fusion.exalta)) { limpia.fusion = { exalta: o.fusion.exalta }; queda -= precioExaltar(e, asiento - 1); }
    if (typeof o.carta === 'string' && Object.hasOwn(cartasDe(asiento), o.carta) && puedeCarta(e, asiento, o.carta) && precio(e, asiento, o.carta) <= queda) {
      limpia.carta = o.carta;
      queda -= precio(e, asiento, o.carta);
    }
    for (const a of Array.isArray(o.acciones) ? o.acciones.slice(0, maxAcciones(e, asiento)) : []) {
      if (!a || !puedeAccion(e, asiento, a.tipo, a.r) || ACCION[a.tipo].coste + recargo(asiento, limpia.acciones.length) > queda) continue;
      if (limpia.acciones.some(b => b.r === a.r && (asiento || b.tipo === a.tipo))) continue; // la cepa, una por región
      queda -= ACCION[a.tipo].coste + recargo(asiento, limpia.acciones.length);
      limpia.acciones.push({ tipo: a.tipo, r: a.r });
    }
    return limpia;
  }

  // Fuerza de contagio de la cepa k en la región r. La pantalla enseña este mismo número.
  function fuerza(e, k, r, accion, eco) { // eco: hay un Supercontagio tuyo en una vecina
    const c = e.cepas[k], reg = e.reg[r], w = W.regiones[r];
    let p = c.c + (c.rasgos.superficies && w.sanidad === 1 ? 4 : 0);
    let f = K.contagio * Math.max(0.2, 1 + K.porPunto * p) * e.hum.contagio;
    if (!c.rasgos.clima && c.clima !== w.clima) f *= tiene(c, 'delicado') ? K.delicado : K.malClima;
    if (reg.cuar > 0) f *= K.cuarentena;
    if (accion === 'brote') f *= K.brote;
    if (accion === 'letargo') f *= K.letargo;
    f *= 1 + V.fermento * (c.don.fermento || 0) * Math.min(3, reg.ferm[k]);
    if (accion) f *= Math.max(0.4, 1 - V.prisa * (c.deuda.fermento || 0));
    const { don, deuda } = c;
    if (don.marea || deuda.marea) { const v = vecinos[r].filter(v => e.reg[v.r].inf[k] > 0).length; f *= v ? 1 + V.marea * (don.marea || 0) * Math.min(3, v) : Math.max(0.4, 1 - V.solo * (deuda.marea || 0)); }
    if (e.semana % 4 === 0) f *= 1 + V.eclipse * (don.eclipse || 0);
    if (e.semana % 4 === 1) f *= Math.max(0.4, 1 - V.resaca * (deuda.eclipse || 0));
    f *= Math.max(0.4, 1 - V.parasito * (deuda.parasito || 0));
    if (eco) f *= 1 + V.eco * (don.simpatia || 0);
    if (deuda.simpatia && vecinos[r].some(v => e.reg[v.r].cuar > 0)) f *= Math.max(0.4, 1 - V.cerco * deuda.simpatia);
    return f;
  }
  const letalidadEfectiva = (e, k, r) => {
    const resiste = e.cepas[k].rasgos.resistencia;
    return Math.max(0, e.reg[r].sev[k] - (resiste ? 0 : e.hum.antiviral)) * (e.reg[r].hosp > 0 && !resiste ? 0.5 : 1);
  };
  const visibilidad = c => acotar(K.visBase + K.visL * c.l - K.visS * c.s + V.ruido * (c.deuda.homunculo || 0), 0.04, 1);

  function llegar(e, k, r, cuanto, desde, dado) { // dado: { p, d }, la probabilidad que tenía y lo que salió
    const reg = e.reg[r], c = e.cepas[k], n = Math.min(cuanto * (1 + V.cria * (c.don.homunculo || 0)) * Math.max(0.3, 1 - V.foco * (c.deuda.azogue || 0)), reg.s);
    if (n <= 0) return;
    reg.sev[k] = (reg.inf[k] * reg.sev[k] + n * c.l) / (reg.inf[k] + n);
    reg.inf[k] += n; reg.s -= n; reg.presion[k] = 0; c.total += n * W.regiones[r].pob;
    e.registro.push({ t: 'llega', k, r, desde, ...dado });
    if (!c.visto[r]) { c.visto[r] = true; reg.jugo[k] = Math.min(3, reg.jugo[k] + 1); } // un foco nuevo trae su primera gota
  }

  // Contagios entre regiones. Lo que enseña la pantalla sale de aquí: con qué probabilidad prende uno que llega, y por qué.
  function prende(e, k, y) {
    const c = e.cepas[k], w = W.regiones[y], reg = e.reg[y], por = {};
    if (K.prendeSan[w.sanidad]) por.sanidad = K.prendeSan[w.sanidad];
    if (!c.rasgos.clima && c.clima !== w.clima) por.clima = K.prendeClima;
    if (c.s) por.sigilo = K.prendeS * c.s;
    if (reg.cuar > 0) por.cuarentena = K.prendeCuar;
    let p = acotar(K.prende + suma(Object.values(por)), 0.05, 0.95);
    if (e.hum.rasgos.controles) { por.controles = p * (K.prendeControl - 1); p *= K.prendeControl; }
    return { p, por };
  }
  // De dónde puede venir un viajero infectado esta semana. `abre` es la parte que pasa la frontera.
  function rutas(e, k, y) {
    const c = e.cepas[k];
    return vecinos[y].filter(v => e.reg[v.r].inf[k] > 0).map(v => ({
      desde: v.r, x: e.reg[v.r].inf[k] * K.viaje[v.tipo] * (v.tipo !== 't' && c.rasgos.polizon ? 2 : 1),
      abre: (e.reg[v.r].cierre > 0 || e.reg[y].cierre > 0) && !(v.tipo === 't' && c.rasgos.aves) ? Math.min(1, V.azogue * (c.don.azogue || 0)) : 1,
    }));
  }
  const sale = x => 1 - Math.exp(-K.intento * x);
  const viajeros = (e, k, y) => sale(suma(rutas(e, k, y).map(q => q.x * q.abre)));

  function mutar(c, x) {
    if (x.rasgo) c.rasgos[x.rasgo] = true;
    for (const y of ['c', 's', 'l']) if (x[y]) c[y] = acotar(c[y] + x[y], y === 'l' ? 0 : -4, 10);
  }
  function jugarCarta(e, asiento, id) {
    const j = quien(e, asiento), c = cartasDe(asiento)[id];
    j.saldo -= precio(e, asiento, id); j.cartas[id] = (j.cartas[id] || 0) + 1;
    e.registro.push({ t: 'carta', asiento, id });
    if (asiento > 0) return mutar(j, c);
    if (c.rasgo) j.rasgos[c.rasgo] = true;
    const enPie = e.reg.filter(r => r.caida < 0);
    if (id === 'mascarillas') j.contagio *= K.mascara;
    if (id === 'secuencia') j.invest += 1;
    if (id === 'ensayo') e.vacuna += 7;
    if (id === 'muestras') e.vacuna += 3;
    if (id === 'personal') for (const r of enPie) r.est = Math.min(100, r.est + 8);
    if (id === 'antivirales') j.antiviral += 1;
    if (id === 'cooperacion') j.renta += 1;
    if (id === 'ayuda') for (const r of enPie.sort((a, b) => a.est - b.est).slice(0, 3)) r.est = Math.min(100, r.est + 25);
    if (id === 'anticuerpos') {
      const k = lider(e);
      for (const r of e.reg) { const v = r.inf[k] * 0.25; r.inf[k] -= v; r.inm += v; }
    }
  }

  function entrar(e, k, { via, huesped }) { // la llegada: brote inicial con lo que dan la vía y el huésped
    const c = e.cepas[k], r = c.origen, reg = e.reg[r], partes = [via && LL.via[via], huesped && LL.huesped[huesped]].filter(Boolean);
    const da = q => suma(partes.map(x => x[q] || 0));
    c.llegada = { via, huesped };
    for (const x of partes) mutar(c, { c: x.c, s: x.s, l: x.l });
    c.saldo = Math.max(0, c.saldo + da('esencia')); e.vacuna = acotar(e.vacuna + da('vacuna'), 0, 100); reg.oculto = Math.max(reg.oculto, da('oculto'));
    llegar(e, k, r, W.regiones[r].brote * partes.reduce((t, x) => t * (x.brote || 1), 1), -1);
    reg.jugo[k] = Math.min(3, reg.jugo[k] + da('gotas'));
    if (partes.some(x => x.salta)) { const v = vecinos[r].slice().sort((a, b) => prende(e, k, b.r).p - prende(e, k, a.r).p)[0]; if (v) llegar(e, k, v.r, K.salto, r); }
  }

  // Infinito: pasan los años, el mundo se repone y tu virus vuelve desde sus reservas. Los dos bandos conservan lo aprendido.
  function nuevaOla(e, k) {
    const quedan = e.reg.map((r, i) => i).sort((a, b) => e.reg[b].inf[k] - e.reg[a].inf[k]).slice(0, K.reserva).filter(i => e.reg[i].inf[k] > 0);
    if (!quedan.length) quedan.push(e.cepas[k].origen);
    e.reg.forEach((r, i) => {
      const x = quedan.includes(i) ? K.resto : 0;
      Object.assign(r, { s: 1 - x, m: 0, inm: 0, est: 100, caida: -1, det: false, sabido: [0, 0], cuar: 0, cierre: 0, hosp: 0, oculto: 0 });
      for (const a of [r.inf, r.sev, r.dano, r.presion, r.ferm, r.jugo]) a.fill(0);
      r.inf[k] = x; r.sev[k] = x ? e.cepas[k].l : 0;
    });
    Object.assign(e.cepas[k], { pts: 0, visto: e.reg.map((_, i) => quedan.includes(i)) });
    e.ola++; e.vacuna = 0; e.registro.push({ t: 'ola', n: e.ola });
  }

  const lider = e => e.cepas.map((c, k) => k).sort((a, b) => e.cepas[b].pts - e.cepas[a].pts || e.cepas[b].total - e.cepas[a].total)[0];

  function resolver(previo, ordenes) {
    const e = clonar(previo), n = e.cepas.length;
    const ord = Array.from({ length: n + 1 }, (_, a) => validar(previo, a, ordenes[a]));

    if (e.semana === 0) { // cada cepa elige en secreto dónde nace
      for (let k = 0; k < n; k++) { const c = e.cepas[k]; c.origen = ord[k + 1].foco; c.clima = W.regiones[c.origen].clima; entrar(e, k, ord[k + 1]); if (tiene(c, 'gemelo')) { const r = gemela(c.origen); llegar(e, k, r, K.gemelo * W.regiones[r].brote, -1); } }
      e.semana = 1;
      return e;
    }

    // 1. Medidas humanas y 2. mutaciones, sobre el mismo punto de partida.
    ord.forEach((o, a) => {
      if (o.fusion && o.fusion.exalta) {
        const c = e.cepas[a - 1], v = o.fusion.exalta;
        c.saldo -= precioExaltar(e, a - 1); c.exaltadas++; c.don[v]++; c.deuda[v] = (c.deuda[v] || 0) + 1;
        e.registro.push({ t: 'exalta', k: a - 1, v });
      } else if (o.fusion) {
        const c = e.cepas[a - 1], { tipo, piedra, don, deuda } = fundir(e, a - 1, o.fusion);
        c.saldo -= FUSION.coste; c.fus.push(o.fusion);
        for (const v in don) c.don[v] = (c.don[v] || 0) + don[v];
        for (const v in deuda) c.deuda[v] = (c.deuda[v] || 0) + deuda[v];
        e.registro.push({ t: 'fusion', k: a - 1, a: o.fusion.a, b: o.fusion.b, tipo, piedra });
      }
      if (o.carta) jugarCarta(e, a, o.carta);
    });
    // Matraces: se paga lo que había a la vista al empezar la semana. Si los dos bandos van al mismo, se lo reparten.
    const toma = ord[0].matraz;
    for (let k = 0; k < n; k++) {
      const r = ord[k + 1].matraz;
      if (r !== undefined) { const p = K.pago[gotas(previo, k, r)], x = r === toma ? Math.ceil(p / 2) : p; e.cepas[k].saldo += x; e.reg[r].jugo[k] = 0; e.registro.push({ t: 'destila', k, r, n: x }); }
      if (toma !== undefined) { const p = K.pago[gotas(previo, k, toma)], x = r === toma ? Math.floor(p / 2) : p; e.hum.saldo += x; e.reg[toma].jugo[k] = 0; if (p) e.registro.push({ t: 'analiza', k, r: toma, n: x }); }
    }
    const rastreadas = new Set();
    for (const { tipo, r } of ord[0].acciones) {
      const reg = e.reg[r];
      e.hum.saldo -= ACCION[tipo].coste;
      if (tipo === 'rastreo') for (const x of [r, ...vecinos[r].map(v => v.r)]) rastreadas.add(x);
      if (tipo === 'cuarentena') { reg.cuar = e.hum.rasgos.campana ? 3 : 2; if (!e.hum.rasgos.campana) reg.est -= 5; }
      if (tipo === 'cierre') reg.cierre = 5;
      if (tipo === 'hospital') { reg.hosp = 3; reg.est = Math.min(100, reg.est + 15); }
      e.registro.push({ t: 'medida', tipo, r });
    }
    const accion = Array.from({ length: n }, () => ({}));
    for (let k = 0; k < n; k++) for (const [i, { tipo, r }] of ord[k + 1].acciones.entries()) {
      const c = e.cepas[k];
      c.saldo -= ACCION[tipo].coste + recargo(k + 1, i);
      if (tipo !== 'salto') { accion[k][r] = tipo; e.registro.push({ t: 'cepa', k, tipo, r }); continue; }
      const via = vecinos[r].filter(v => previo.reg[v.r].inf[k] >= K.minSalto);
      const abierta = via.find(v => (e.reg[r].cierre <= 0 && e.reg[v.r].cierre <= 0) || (v.tipo === 't' && c.rasgos.aves) || c.don.azogue);
      if (abierta || (!via.length && e.reg[r].cierre <= 0)) llegar(e, k, r, K.salto, abierta ? abierta.r : -1);
      else e.registro.push({ t: 'bloqueado', k, r });
    }

    for (let k = 0; k < n; k++) { // Uróboros
      const { don, deuda } = e.cepas[k], vuelve = V.uroboros * (don.uroboros || 0) + (tiene(e.cepas[k], 'esquivo') ? K.esquivo : 0), cura = Math.min(0.5, V.sangria * (deuda.uroboros || 0) + (tiene(e.cepas[k], 'curable') ? K.curable : 0));
      if (vuelve || cura) for (const reg of e.reg) { const x = reg.inm * vuelve, y = reg.inf[k] * cura; reg.inm += y - x; reg.s += x; reg.inf[k] -= y; }
    }

    // 3. Contagio, muertes e inmunidad: todas las cepas a la vez sobre la misma población.
    // La fuerza se calcula antes que nada: Marea y Simpatía miran a las vecinas, y no debe importar el orden de las regiones.
    const fuerzas = e.reg.map((reg, r) => e.cepas.map((_, k) => reg.inf[k] > 0 ? fuerza(e, k, r, accion[k][r], vecinos[r].some(v => accion[k][v.r] === 'brote')) * reg.inf[k] : 0));
    for (let r = 0; r < N; r++) {
      const reg = e.reg[r], f = fuerzas[r];
      let F = 0;
      for (let k = 0; k < n; k++) F += f[k];
      if (F <= 0) continue;
      const nuevos = reg.s * F / (1 + F); // solo + - x /: da lo mismo en todos los navegadores
      let perdida = 0;
      for (let k = 0; k < n; k++) {
        if (reg.inf[k] <= 0) continue;
        const L = letalidadEfectiva(e, k, r);
        const { don, deuda } = e.cepas[k], rica = W.regiones[r].valor >= 3;
        const golpe = K.dano * K.sanidad[W.regiones[r].sanidad] * reg.inf[k] * L * (rica ? 1 + V.oro * (don.oro || 0) : Math.max(0.3, 1 - V.plomo * (deuda.oro || 0))) * Math.max(0.5, 1 - V.terco * (deuda.transmutacion || 0)) * (reg.inf[k] > V.masa ? 1 + V.lastre * (don.plomo || 0) : Math.max(0.3, 1 - V.lastre * (deuda.plomo || 0)));
        const salen = reg.inf[k] * K.salida, mueren = salen * Math.min(0.9, K.muerte * L), entran = nuevos * f[k] / F;
        const quedan = reg.inf[k] - salen;
        reg.m += mueren; reg.inm += salen - mueren;
        reg.sev[k] = quedan + entran > 0 ? (quedan * reg.sev[k] + entran * e.cepas[k].l) / (quedan + entran) : 0;
        reg.inf[k] = quedan + entran; e.cepas[k].total += entran * W.regiones[r].pob;
        if (reg.inf[k] < K.minimo) { reg.inm += reg.inf[k]; reg.inf[k] = 0; }
        if (reg.caida < 0) { reg.dano[k] += golpe; perdida += golpe; e.cepas[k].polvo += golpe * (don.transmutacion || 0); }
      }
      reg.s -= nuevos;
      reg.est -= perdida;
    }

    // 4. Viajes: a cada región sin infectar puede llegar un viajero por semana, y su contagio prende o no.
    const focos = [];
    for (let k = 0; k < n; k++) for (let y = 0; y < N; y++) {
      if (e.reg[y].inf[k] > 0) continue;
      const via = rutas(e, k, y); if (!via.length) continue;
      const { p, por } = prende(e, k, y), elige = parte => { const pesos = via.map(parte); let d = azar(e) * suma(pesos); return via[Math.max(0, pesos.findIndex(x => (d -= x) < 0))].desde; };
      const libre = suma(via.map(q => q.x * q.abre)), frenado = suma(via.map(q => q.x * (1 - q.abre)));
      if (e.prever) { // al mirar adelante no se tiran dados: se acumula lo que cabe esperar, y nadie adivina su suerte
        const reg = e.reg[y]; reg.presion[k] += sale(libre) * p;
        if (reg.presion[k] >= 1) focos.push([k, y, via.reduce((m, q) => q.x * q.abre > m.x * m.abre ? q : m).desde]);
      } else if (azar(e) < sale(libre)) {
        const desde = elige(q => q.x * q.abre), d = azar(e);
        if (d < p) focos.push([k, y, desde, { p, d }]); else e.registro.push({ t: 'falla', k, r: y, desde, p, d, por: Object.keys(por).reduce((m, x) => por[x] < (por[m] || 0) ? x : m, 'suerte') });
      } else if (azar(e) < sale(frenado)) e.registro.push({ t: 'falla', k, r: y, desde: elige(q => q.x * (1 - q.abre)), p: 0, d: 1, por: 'frontera' });
    }
    for (const [k, y, x, dado] of focos) if (e.reg[y].inf[k] <= 0) llegar(e, k, y, K.salto, x, dado);

    // 5. Colapso y 6. detección.
    let detectadas = 0, extra = 0;
    e.reg.forEach((reg, r) => {
      const total = suma(reg.inf);
      if (reg.caida < 0) {
        if (total < 0.02) reg.est += K.reposo;
        reg.est = Math.min(100, reg.est);
        if (reg.est <= 0) {
          reg.est = 0; reg.cuar = reg.cierre = reg.hosp = 0;
          reg.caida = reg.dano.indexOf(Math.max(...reg.dano));
          e.cepas[reg.caida].pts += W.regiones[r].valor;
          e.hum.saldo += K.ayuda;
          e.registro.push({ t: 'colapsa', r, k: reg.caida });
          const { don, deuda } = e.cepas[reg.caida], k = reg.caida;
          if (don.sacrificio) for (const v of vecinos[r].filter(v => e.reg[v.r].inf[k] <= 0 && e.reg[v.r].caida < 0 && e.reg[v.r].cierre <= 0).sort((a, b) => W.regiones[b.r].valor - W.regiones[a.r].valor).slice(0, don.sacrificio)) llegar(e, k, v.r, K.salto, r);
          if (deuda.sacrificio) { const x = reg.inf[k] * (1 - V.resto ** deuda.sacrificio); reg.inf[k] -= x; reg.inm += x; }
        }
      }
      const oculta = reg.oculto > 0 || accion.some(a => a[r] === 'letargo');
      const visibles = suma(reg.inf.map((x, k) => e.semana % 4 === 0 && e.cepas[k].don.eclipse ? 0 : x * visibilidad(e.cepas[k])));
      if (!reg.det && !oculta && total > 0 && (rastreadas.has(r) || visibles >= K.umbral * (e.hum.rasgos.vigilancia ? 0.5 : 1))) { reg.det = true; e.registro.push({ t: 'detecta', r }); }
      if (reg.det) reg.sabido = [reg.inm, reg.m]; // lo último que la Humanidad vio aquí
      if (reg.det && total <= 0) reg.det = false;
      if (reg.det && reg.caida < 0) { detectadas++; for (const [id, x] of [['llamativo', K.llamativo], ['discreto', -K.llamativo]]) if (e.cepas.some((c, k) => reg.inf[k] > 0 && tiene(c, id))) extra += x; }
      if (reg.cuar > 0) reg.cuar--;
      if (reg.cierre > 0) reg.cierre--;
      if (reg.hosp > 0) reg.hosp--;
      if (reg.oculto > 0) reg.oculto--;
      for (let k = 0; k < n; k++) reg.ferm[k] = reg.inf[k] > 0 && !accion[k][r] ? reg.ferm[k] + 1 : 0;
      for (let k = 0; k < n; k++) if (reg.inf[k] >= K.matraz) reg.jugo[k] = Math.min(3, reg.jugo[k] + 1);
    });

    // 7. Vacuna, 8. ingresos y 9. victoria.
    const lenta = Math.max(0.5, 1 - V.retraso * Math.max(...e.cepas.map(c => c.don.parasito || 0)));
    e.vacuna = Math.min(100, e.vacuna + ((e.reto === 'total' ? K.vacTotal : K.vacBase[n]) + K.vacReg * detectadas + extra + e.hum.invest) * lenta * (e.reto === 'infinito' ? K.ola0 + K.ola * (e.ola - 1) : 1));
    for (const c of e.cepas) { const x = Math.floor(c.polvo / V.transmuta); c.polvo -= x * V.transmuta; c.saldo += x; }
    e.hum.saldo += K.ingresoHum * n + e.hum.renta;
    const logros = e.cepas.map((c, k) => avance(e, k)), max = Math.max(...logros);
    if (max >= meta(e) && e.reto === 'infinito') nuevaOla(e, logros.indexOf(max));
    else if (max >= meta(e)) {
      const empatadas = e.cepas.map((c, k) => k).filter(k => logros[k] === max);
      const mejor = Math.max(...empatadas.map(k => e.cepas[k].total));
      e.ganador = empatadas.filter(k => e.cepas[k].total === mejor).map(k => k + 1);
    } else if (e.vacuna >= 100) e.ganador = [0];
    e.semana++;
    return e;
  }

  // Lo que cada asiento tiene derecho a ver. La Humanidad no ve los brotes sin detectar.
  function vista(e, asiento) {
    if (e.ganador) return e;
    const v = clonar(e), detectada = k => e.reg.some(r => r.det && r.inf[k] > 0);
    v.registro = e.registro; v.rng = 0; v.prever = true;
    const sabe = asiento ? e.cepas[asiento - 1].cartas : {};
    v.cielo = Object.fromEntries(Object.entries(e.cielo).map(([id, x]) => [id, sabe[id] || e.pistas.includes(id) ? x : null]));
    if (asiento) return v;
    v.registro = e.registro.filter(x => x.t === 'fusion' || x.t === 'exalta' ? detectada(x.k) : x.t === 'carta' ? x.asiento === 0 || detectada(x.asiento - 1) : !['llega', 'cepa', 'destila', 'falla'].includes(x.t) || e.reg[x.t === 'falla' ? x.desde : x.r].det).map(x => x.desde >= 0 && !e.reg[x.desde].det ? { ...x, desde: -1 } : x);
    v.cepas.forEach((c, k) => {
      Object.assign(c, { origen: -1, saldo: 0, visto: c.visto.map((x, r) => x && e.reg[r].det) });
      if (!detectada(k)) Object.assign(c, { c: 0, s: 0, l: 0, clima: '', total: 0, rasgos: {}, cartas: {}, fus: [], don: {}, deuda: {}, polvo: 0, exaltadas: 0, diseno: DISENO, llegada: null });
    });
    v.reg.forEach(r => {
      if (r.det || r.caida >= 0) return;
      r.oculto = 0; [r.inm, r.m] = r.sabido; r.s = 1 - r.inm - r.m;
      for (const x of [r.inf, r.sev, r.dano, r.presion, r.jugo]) x.fill(0);
    });
    return v;
  }

  return { RETOS, meta, avance, prende, viajeros, ARBOL, natal, abierta, dispone, esencia, gotas, puedeMatraz, recargo, RASGO, TOPE, puntos, cabeRasgo, limpiar, tiene, afin, gemela, maxFus, precioExaltar, puedeExaltar, precio, cabe, V, VIRTUD, FUSION, clase, fundir, etapa, puedeFusion, K, CEPA, HUM, ACCION, N, W, vecinos, nueva, resolver, validar, puedeCarta, puedeAccion, maxAcciones, fuerza, visibilidad, letalidadEfectiva, vista, lider, quien, cartasDe, clonar, suma, azar };
})();
if (typeof module !== 'undefined') module.exports = Motor;
