// Reglas del juego. Funciones puras: (estado, órdenes) -> estado nuevo. Sin pantalla, sin red y sin dados:
// lo único aleatorio es el orden del mazo, sale de una semilla pública y es igual para todas las cepas.
const Motor = (() => {
  const W = typeof MUNDO !== 'undefined' ? MUNDO : require('./mundo.js');
  const N = W.regiones.length;

  const K = {
    contagio: 1.15, porPunto: 0.13, malClima: 0.6,      // fuerza de contagio semanal
    salida: 0.5,                                         // parte de infectados que sana o muere cada semana
    salto: 0.004, minimo: 0.0004,                        // tamaño del foco de un salto, y extinción
    viaje: { t: 2.4, a: 1.9, m: 1.4 }, minSalto: 0.01,   // presión de viaje por tipo de enlace
    dano: 13, sanidad: [0, 1, 0.85, 0.7], reposo: 3,     // estabilidad perdida por infectados x letalidad
    muerte: 0.02,
    visBase: 0.3, visL: 0.08, visS: 0.07, umbral: 0.02,  // detección
    vacBase: [0, 2.15, 1.35, 1.35, 1.4], vacReg: 0.25,   // vacuna por semana; la base baja si hay varias cepas
    ingresoCepa: 3, ingresoHum: 3, ayuda: 3,
    cuarentena: 0.5, brote: 1.6, letargo: 0.7,
    metas: [0, 21, 14, 11, 9],                          // puntos de colapso para ganar según número de cepas
  };

  // c contagio, s sigilo, l letalidad. `max` = veces que un mismo asiento puede comprarla.
  const CEPA = {
    tos: { nombre: 'Tos persistente', coste: 2, max: 3, c: 2, s: -1 },
    aerosol: { nombre: 'Aerosoles finos', coste: 4, max: 2, c: 3 },
    sanos: { nombre: 'Portadores sanos', coste: 3, max: 2, s: 3, l: -1 },
    incubacion: { nombre: 'Incubación larga', coste: 3, max: 2, s: 2, c: 1 },
    neumonia: { nombre: 'Neumonía', coste: 3, max: 2, l: 2, c: 1, s: -2 },
    citoquinas: { nombre: 'Tormenta inmunitaria', coste: 4, max: 2, l: 3 },
    toxina: { nombre: 'Toxina', coste: 4, max: 2, l: 4, s: -3 },
    capside: { nombre: 'Cápside adaptable', coste: 4, max: 1, rasgo: 'clima', texto: 'Ningún clima te frena.' },
    aves: { nombre: 'Aves migratorias', coste: 2, max: 1, c: 1, rasgo: 'aves', texto: 'Por tierra ignoras las fronteras cerradas.' },
    polizon: { nombre: 'Polizón', coste: 3, max: 1, s: -1, rasgo: 'polizon', texto: 'Viajas el doble por mar y aire.' },
    superficies: { nombre: 'Superficies', coste: 3, max: 1, rasgo: 'superficies', texto: '+4 de contagio donde la sanidad es baja.' },
    deriva: { nombre: 'Deriva antigénica', coste: 5, max: 2, texto: 'El 30 % de los inmunes vuelve a ser vulnerable y la vacuna retrocede 8.' },
    resistencia: { nombre: 'Resistencia a fármacos', coste: 3, max: 1, rasgo: 'resistencia', texto: 'Ignoras hospitales y antivirales.' },
    atenuacion: { nombre: 'Atenuación', coste: 1, max: 2, l: -2, s: 2, c: 1 },
  };
  const HUM = {
    mascarillas: { nombre: 'Mascarillas', coste: 3, max: 2, texto: 'El contagio baja un 8 % en todo el mundo.' },
    secuencia: { nombre: 'Secuenciación', coste: 5, max: 2, texto: 'La vacuna avanza 1 más cada semana.' },
    ensayo: { nombre: 'Ensayo clínico', coste: 4, max: 3, texto: 'La vacuna avanza 7 ahora.' },
    vigilancia: { nombre: 'Vigilancia', coste: 3, max: 1, rasgo: 'vigilancia', texto: 'Detectas brotes con la mitad de casos.' },
    personal: { nombre: 'Personal sanitario', coste: 3, max: 3, texto: 'Todas las regiones en pie recuperan 8 de estabilidad.' },
    antivirales: { nombre: 'Antivirales', coste: 4, max: 2, texto: 'Todas las cepas hacen 1 menos de letalidad.' },
    cooperacion: { nombre: 'Cooperación', coste: 3, max: 2, texto: 'Recibes 1 más cada semana.' },
    campana: { nombre: 'Campaña informativa', coste: 2, max: 1, rasgo: 'campana', texto: 'La cuarentena ya no resta estabilidad.' },
    ayuda: { nombre: 'Ayuda humanitaria', coste: 3, max: 3, texto: 'Las 3 regiones en pie más dañadas recuperan 25 de estabilidad.' },
    controles: { nombre: 'Controles sanitarios', coste: 3, max: 1, rasgo: 'controles', texto: 'Los virus viajan un 40 % menos.' },
    muestras: { nombre: 'Banco de muestras', coste: 2, max: 1, rasgo: 'muestras', texto: 'La vacuna avanza 3 ahora y la deriva antigénica la retrasa la mitad.' },
    anticuerpos: { nombre: 'Anticuerpos', coste: 4, max: 2, texto: 'La cepa con más puntos, o con más infectados si empatan, pierde el 25 % de sus infectados.' },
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

  const suma = a => { let t = 0; for (const x of a) t += x; return t; };
  const acotar = (x, a, b) => Math.min(b, Math.max(a, x));

  function azar(e) { // mulberry32 con el estado dentro de la partida
    let t = e.rng = (e.rng + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function nueva({ cepas, semilla }) {
    const ceros = () => Array(cepas).fill(0);
    const e = {
      semana: 0, rng: semilla | 0, vacuna: 0, ganador: null, registro: [],
      cepas: Array.from({ length: cepas }, () => ({ saldo: 4, c: 0, s: 0, l: 1, origen: -1, clima: '', pts: 0, total: 0, rasgos: {}, cartas: {}, visto: Array(N).fill(false) })),
      hum: { saldo: 3 + cepas, contagio: 1, invest: 0, antiviral: 0, renta: 0, rasgos: {}, cartas: {} },
      reg: W.regiones.map(() => ({ s: 1, m: 0, inm: 0, est: 100, caida: -1, det: false, sabido: [0, 0], cuar: 0, cierre: 0, hosp: 0, inf: ceros(), sev: ceros(), dano: ceros(), presion: ceros() })),
      mazos: { cepa: [], hum: [] }, oferta: { cepa: [], hum: [] },
    };
    repartir(e);
    return e;
  }

  const clonar = e => ({
    ...e, registro: [],
    cepas: e.cepas.map(c => ({ ...c, rasgos: { ...c.rasgos }, cartas: { ...c.cartas }, visto: c.visto.slice() })),
    hum: { ...e.hum, rasgos: { ...e.hum.rasgos }, cartas: { ...e.hum.cartas } },
    reg: e.reg.map(r => ({ ...r, inf: r.inf.slice(), sev: r.sev.slice(), dano: r.dano.slice(), presion: r.presion.slice() })),
    mazos: { cepa: e.mazos.cepa.slice(), hum: e.mazos.hum.slice() },
    oferta: { cepa: e.oferta.cepa.slice(), hum: e.oferta.hum.slice() },
  });

  // Mazo sin reposición: cada carta sale una vez antes de que se repita ninguna.
  function repartir(e) {
    for (const lado of ['cepa', 'hum']) {
      const mazo = e.mazos[lado], mano = [];
      const todas = Object.keys(lado === 'cepa' ? CEPA : HUM);
      while (mano.length < 3) {
        if (!mazo.length) {
          mazo.push(...todas.filter(c => !mano.includes(c)));
          for (let i = mazo.length - 1; i > 0; i--) { const j = Math.floor(azar(e) * (i + 1)); [mazo[i], mazo[j]] = [mazo[j], mazo[i]]; }
        }
        mano.push(mazo.pop());
      }
      e.oferta[lado] = mano;
    }
  }

  // Asiento 0 = Humanidad, 1..n = cepas.
  const quien = (e, asiento) => asiento === 0 ? e.hum : e.cepas[asiento - 1];
  const cartasDe = asiento => asiento === 0 ? HUM : CEPA;
  const maxAcciones = (e, asiento) => asiento === 0 ? e.cepas.length : 1;

  function puedeCarta(e, asiento, id) {
    const j = quien(e, asiento), c = cartasDe(asiento)[id];
    return !!c && e.oferta[asiento === 0 ? 'hum' : 'cepa'].includes(id) && (j.cartas[id] || 0) < c.max && j.saldo >= c.coste;
  }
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
      return { foco: Number.isInteger(o.foco) && o.foco >= 0 && o.foco < N ? o.foco : 0 };
    }
    const limpia = { carta: null, acciones: [] };
    let queda = quien(e, asiento).saldo;
    if (typeof o.carta === 'string' && Object.hasOwn(cartasDe(asiento), o.carta) && puedeCarta(e, asiento, o.carta)) {
      limpia.carta = o.carta;
      queda -= cartasDe(asiento)[o.carta].coste;
    }
    for (const a of Array.isArray(o.acciones) ? o.acciones.slice(0, maxAcciones(e, asiento)) : []) {
      if (!a || !puedeAccion(e, asiento, a.tipo, a.r) || ACCION[a.tipo].coste > queda) continue;
      if (limpia.acciones.some(b => b.tipo === a.tipo && b.r === a.r)) continue;
      queda -= ACCION[a.tipo].coste;
      limpia.acciones.push({ tipo: a.tipo, r: a.r });
    }
    return limpia;
  }

  // Fuerza de contagio de la cepa k en la región r. La pantalla enseña este mismo número.
  function fuerza(e, k, r, accion) {
    const c = e.cepas[k], reg = e.reg[r], w = W.regiones[r];
    let p = c.c + (c.rasgos.superficies && w.sanidad === 1 ? 4 : 0);
    let f = K.contagio * Math.max(0.2, 1 + K.porPunto * p) * e.hum.contagio;
    if (!c.rasgos.clima && c.clima !== w.clima) f *= K.malClima;
    if (reg.cuar > 0) f *= K.cuarentena;
    if (accion === 'brote') f *= K.brote;
    if (accion === 'letargo') f *= K.letargo;
    return f;
  }
  const letalidadEfectiva = (e, k, r) => {
    const resiste = e.cepas[k].rasgos.resistencia;
    return Math.max(0, e.reg[r].sev[k] - (resiste ? 0 : e.hum.antiviral)) * (e.reg[r].hosp > 0 && !resiste ? 0.5 : 1);
  };
  const visibilidad = c => acotar(K.visBase + K.visL * c.l - K.visS * c.s, 0.04, 1);

  function llegar(e, k, r, cuanto, desde) {
    const reg = e.reg[r], n = Math.min(cuanto, reg.s);
    if (n <= 0) return;
    const c = e.cepas[k];
    reg.sev[k] = (reg.inf[k] * reg.sev[k] + n * c.l) / (reg.inf[k] + n);
    reg.inf[k] += n; reg.s -= n; reg.presion[k] = 0; c.total += n * W.regiones[r].pob;
    e.registro.push({ t: 'llega', k, r, desde });
    if (!c.visto[r]) { c.visto[r] = true; if (e.semana > 0) c.saldo += 1; }
  }

  function jugarCarta(e, asiento, id) {
    const j = quien(e, asiento), c = cartasDe(asiento)[id];
    j.saldo -= c.coste; j.cartas[id] = (j.cartas[id] || 0) + 1;
    if (c.rasgo) j.rasgos[c.rasgo] = true;
    e.registro.push({ t: 'carta', asiento, id });
    if (asiento > 0) {
      for (const x of ['c', 's', 'l']) if (c[x]) j[x] = acotar(j[x] + c[x], x === 'l' ? 0 : -4, 10);
      if (id === 'deriva') {
        for (const r of e.reg) { const v = r.inm * 0.3; r.inm -= v; r.s += v; }
        e.vacuna = Math.max(0, e.vacuna - (e.hum.rasgos.muestras ? 4 : 8));
      }
      return;
    }
    const enPie = e.reg.filter(r => r.caida < 0);
    if (id === 'mascarillas') j.contagio *= 0.92;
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

  const lider = e => e.cepas.map((c, k) => k).sort((a, b) => e.cepas[b].pts - e.cepas[a].pts || e.cepas[b].total - e.cepas[a].total)[0];

  function resolver(previo, ordenes) {
    const e = clonar(previo), n = e.cepas.length;
    const ord = Array.from({ length: n + 1 }, (_, a) => validar(previo, a, ordenes[a]));

    if (e.semana === 0) { // cada cepa elige en secreto dónde nace
      for (let k = 0; k < n; k++) { const c = e.cepas[k]; c.origen = ord[k + 1].foco; c.clima = W.regiones[c.origen].clima; llegar(e, k, c.origen, W.regiones[c.origen].brote, -1); }
      e.semana = 1;
      return e;
    }

    // 1. Medidas humanas y 2. mutaciones, sobre el mismo punto de partida.
    ord.forEach((o, a) => { if (o.carta) jugarCarta(e, a, o.carta); });
    const rastreadas = new Set();
    for (const { tipo, r } of ord[0].acciones) {
      const reg = e.reg[r];
      e.hum.saldo -= ACCION[tipo].coste;
      if (tipo === 'rastreo') for (const x of [r, ...vecinos[r].map(v => v.r)]) rastreadas.add(x);
      if (tipo === 'cuarentena') { reg.cuar = 2; if (!e.hum.rasgos.campana) reg.est -= 5; }
      if (tipo === 'cierre') reg.cierre = 5;
      if (tipo === 'hospital') { reg.hosp = 3; reg.est = Math.min(100, reg.est + 15); }
      e.registro.push({ t: 'medida', tipo, r });
    }
    const accion = Array.from({ length: n }, () => ({}));
    for (let k = 0; k < n; k++) for (const { tipo, r } of ord[k + 1].acciones) {
      const c = e.cepas[k];
      c.saldo -= ACCION[tipo].coste;
      if (tipo !== 'salto') { accion[k][r] = tipo; e.registro.push({ t: 'cepa', k, tipo, r }); continue; }
      const via = vecinos[r].filter(v => previo.reg[v.r].inf[k] >= K.minSalto);
      const abierta = via.find(v => (e.reg[r].cierre <= 0 && e.reg[v.r].cierre <= 0) || (v.tipo === 't' && c.rasgos.aves));
      if (abierta || (!via.length && e.reg[r].cierre <= 0)) llegar(e, k, r, K.salto, abierta ? abierta.r : -1);
      else e.registro.push({ t: 'bloqueado', k, r });
    }

    // 3. Contagio, muertes e inmunidad: todas las cepas a la vez sobre la misma población.
    for (let r = 0; r < N; r++) {
      const reg = e.reg[r], f = [];
      let F = 0;
      for (let k = 0; k < n; k++) { f[k] = reg.inf[k] > 0 ? fuerza(e, k, r, accion[k][r]) * reg.inf[k] : 0; F += f[k]; }
      if (F <= 0) continue;
      const nuevos = reg.s * F / (1 + F); // solo + - x /: da lo mismo en todos los navegadores
      let perdida = 0;
      for (let k = 0; k < n; k++) {
        if (reg.inf[k] <= 0) continue;
        const L = letalidadEfectiva(e, k, r);
        const golpe = K.dano * K.sanidad[W.regiones[r].sanidad] * reg.inf[k] * L;
        const salen = reg.inf[k] * K.salida, mueren = salen * Math.min(0.9, K.muerte * L), entran = nuevos * f[k] / F;
        const quedan = reg.inf[k] - salen;
        reg.m += mueren; reg.inm += salen - mueren;
        reg.sev[k] = quedan + entran > 0 ? (quedan * reg.sev[k] + entran * e.cepas[k].l) / (quedan + entran) : 0;
        reg.inf[k] = quedan + entran; e.cepas[k].total += entran * W.regiones[r].pob;
        if (reg.inf[k] < K.minimo) { reg.inm += reg.inf[k]; reg.inf[k] = 0; }
        if (reg.caida < 0) { reg.dano[k] += golpe; perdida += golpe; }
      }
      reg.s -= nuevos;
      reg.est -= perdida;
    }

    // 4. Viajes: la presión se acumula y al llegar a 1 aparece un foco. Sin azar.
    const freno = e.hum.rasgos.controles ? 0.6 : 1, focos = [];
    for (const [a, b, tipo] of W.enlaces) for (const [x, y] of [[a, b], [b, a]]) for (let k = 0; k < n; k++) {
      const c = e.cepas[k];
      if (e.reg[x].inf[k] <= 0 || e.reg[y].inf[k] > 0) continue;
      if ((e.reg[x].cierre > 0 || e.reg[y].cierre > 0) && !(tipo === 't' && c.rasgos.aves)) continue;
      e.reg[y].presion[k] += e.reg[x].inf[k] * K.viaje[tipo] * freno * (tipo !== 't' && c.rasgos.polizon ? 2 : 1);
      if (e.reg[y].presion[k] >= 1) focos.push([k, y, x]);
    }
    for (const [k, y, x] of focos) if (e.reg[y].inf[k] <= 0) llegar(e, k, y, K.salto, x);

    // 5. Colapso y 6. detección.
    let detectadas = 0;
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
        }
      }
      const oculta = accion.some(a => a[r] === 'letargo');
      const visibles = suma(reg.inf.map((x, k) => x * visibilidad(e.cepas[k])));
      if (!reg.det && !oculta && total > 0 && (rastreadas.has(r) || visibles >= K.umbral * (e.hum.rasgos.vigilancia ? 0.5 : 1))) { reg.det = true; e.registro.push({ t: 'detecta', r }); }
      if (reg.det) reg.sabido = [reg.inm, reg.m]; // lo último que la Humanidad vio aquí
      if (reg.det && total <= 0) reg.det = false;
      if (reg.det && reg.caida < 0) detectadas++;
      if (reg.cuar > 0) reg.cuar--;
      if (reg.cierre > 0) reg.cierre--;
      if (reg.hosp > 0) reg.hosp--;
    });

    // 7. Vacuna, 8. ingresos y 9. victoria.
    e.vacuna = Math.min(100, e.vacuna + K.vacBase[n] + K.vacReg * detectadas + e.hum.invest);
    for (const c of e.cepas) c.saldo += K.ingresoCepa;
    e.hum.saldo += K.ingresoHum * n + e.hum.renta;
    const meta = K.metas[n], max = Math.max(...e.cepas.map(c => c.pts));
    if (max >= meta) {
      const empatadas = e.cepas.map((c, k) => k).filter(k => e.cepas[k].pts === max);
      const mejor = Math.max(...empatadas.map(k => e.cepas[k].total));
      e.ganador = empatadas.filter(k => e.cepas[k].total === mejor).map(k => k + 1);
    } else if (e.vacuna >= 100) e.ganador = [0];
    e.semana++;
    repartir(e);
    return e;
  }

  // Lo que cada asiento tiene derecho a ver. La Humanidad no ve los brotes sin detectar.
  function vista(e, asiento) {
    if (e.ganador) return e;
    const v = clonar(e), detectada = k => e.reg.some(r => r.det && r.inf[k] > 0);
    v.registro = e.registro; v.rng = 0; v.mazos = { cepa: [], hum: [] }; // nadie sabe qué cartas vendrán
    if (asiento) return v;
    v.registro = e.registro.filter(x => x.t === 'carta' ? x.asiento === 0 || detectada(x.asiento - 1) : !['llega', 'cepa'].includes(x.t) || e.reg[x.r].det).map(x => x.desde >= 0 && !e.reg[x.desde].det ? { ...x, desde: -1 } : x);
    v.cepas.forEach((c, k) => {
      Object.assign(c, { origen: -1, saldo: 0, visto: c.visto.map((x, r) => x && e.reg[r].det) });
      if (!detectada(k)) Object.assign(c, { c: 0, s: 0, l: 0, clima: '', total: 0, rasgos: {}, cartas: {} });
    });
    v.reg.forEach(r => {
      if (r.det || r.caida >= 0) return;
      [r.inm, r.m] = r.sabido; r.s = 1 - r.inm - r.m;
      for (const x of [r.inf, r.sev, r.dano, r.presion]) x.fill(0);
    });
    return v;
  }

  return { K, CEPA, HUM, ACCION, N, W, vecinos, nueva, resolver, validar, puedeCarta, puedeAccion, maxAcciones, fuerza, visibilidad, letalidadEfectiva, vista, lider, quien, cartasDe, clonar, suma, azar };
})();
if (typeof module !== 'undefined') module.exports = Motor;
