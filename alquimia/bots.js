// PROTOTIPO de alquimia: copia de ../js/bots.js que además compra mutaciones y las fusiona.
// Jugadores automáticos. No tienen reglas por carta: prueban cada jugada en el propio motor,
// miran unas semanas adelante y se quedan con la que deja mejor posición. Solo ven lo que vería una persona.
const Bots = (() => {
  const M = typeof Motor !== 'undefined' ? Motor : require('./motor.js');
  const HORIZONTE = { hum: 4, cepa: 3 }; // semanas que mira cada bando; medido: con más, la cepa se frena de más

  const TOMADA = 0.6; // en Pandemia total, lo que vale una región tomada frente a un punto de colapso
  const PESOS = {
    cepa: { pts: 3, dano: 1.6, brote: 2.2, terreno: 0.55, vacuna: 0.16, saldo: 0.22, rival: 0.8 }, // sin premio por esconderse: medido, con él pierde más
    hum: { vacuna: 0.42, pts: 3.2, dano: 1.5, brote: 2.2, saldo: 0.2, rastreo: 0.3, terreno: 1, futuro: 0.3 },
  };

  // Mirando unas semanas adelante no se ve lo que abre cada rama: la Humanidad sigue un plan, distinto según la partida.
  const PLANES = [
    ['personal', 'antivirales', 'ensayo', 'ensayo', 'ensayo', 'ensayo', 'mascarillas', 'mascarillas', 'antivirales'],
    ['vigilancia', 'cooperacion', 'secuencia', 'secuencia', 'personal', 'anticuerpos', 'ensayo', 'ensayo', 'ensayo', 'ensayo'],
    ['mascarillas', 'ayuda', 'mascarillas', 'campana', 'personal', 'antivirales', 'ensayo', 'ensayo', 'ensayo'],
    ['vigilancia', 'muestras', 'secuencia', 'mascarillas', 'mascarillas', 'personal', 'antivirales', 'ensayo', 'ensayo', 'ensayo'],
  ];
  function toca(e) { // lo siguiente del plan, o null si ya está todo
    const plan = PLANES[M.suma([...e.pistas.join('')].map(x => x.charCodeAt(0))) % PLANES.length], van = {};
    return plan.find(id => (van[id] = (van[id] || 0) + 1) > (e.hum.cartas[id] || 0)) || null;
  }

  function valorar(e, asiento, P) {
    if (e.ganador) return e.ganador.includes(asiento) ? 1000 : -1000;
    const meta = M.meta(e), pts = k => M.avance(e, k) * (e.reto === 'total' ? TOMADA : 1) * (1 + M.avance(e, k) / meta);
    let v = 0;
    if (asiento === 0) {
      // La vacuna de hoy, más lo que las inversiones y regiones detectadas seguirán sumando después.
      const ritmo = M.K.vacBase[e.cepas.length] + e.hum.invest + M.K.vacReg * e.reg.filter(r => r.det && r.caida < 0).length;
      v = P.vacuna * (e.vacuna + P.futuro * ritmo * (100 - e.vacuna) / 6) + P.saldo * e.hum.saldo;
      e.cepas.forEach((c, k) => { v -= P.pts * pts(k); });
      e.reg.forEach((r, i) => {
        if (r.caida >= 0) return;
        const w = M.W.regiones[i].valor;
        v -= P.dano * w * (1 - r.est / 100);
        for (let k = 0; k < r.inf.length; k++) {
          v -= P.brote * w * r.inf[k] * (0.4 + r.sev[k] / 6);
          if (r.inf[k] > 0) v -= P.terreno * w * r.s * (0.5 + e.cepas[k].l / 10); // un foco nuevo amenaza a toda la región: por eso cierra fronteras
        }
      });
      return v;
    }
    const k = asiento - 1, c = e.cepas[k];
    v = P.pts * pts(k) + 100 * (e.ola - 1) + P.saldo * c.saldo - P.vacuna * e.vacuna;
    e.cepas.forEach((o, j) => { if (j !== k) v -= P.rival * o.pts; });
    e.reg.forEach((r, i) => {
      if (r.caida >= 0) return;
      const w = M.W.regiones[i].valor, L = c.l;
      const total = M.suma(r.dano) + 1e-9;
      v += P.dano * w * (1 - r.est / 100) * (r.dano[k] / total);
      v += P.brote * w * r.inf[k] * (0.4 + r.sev[k] / 6);
      if (r.inf[k] > 0) v += P.terreno * w * r.s * (0.5 + L / 10);
    });
    return v;
  }

  function proyectar(e, asiento, orden, P, semanas = HORIZONTE[asiento ? 'cepa' : 'hum']) {
    const nada = e.cepas.map(() => null).concat(null);
    let x = e;
    for (let i = 0; i < semanas && !x.ganador; i++) x = M.resolver(x, i ? nada : Object.assign(nada.slice(), { [asiento]: orden }));
    return valorar(x, asiento, P);
  }

  // `torpeza` añade error de cálculo: 0 = juega lo mejor que sabe.
  function decidir(real, asiento, { torpeza = 0, pesos } = {}) {
    const e = M.vista(real, asiento), P = pesos || PESOS[asiento ? 'cepa' : 'hum'];
    const dado = { rng: real.rng ^ Math.imul(asiento + 1, 0x9E3779B1) }, azar = () => M.azar(dado); // cada asiento, su propia suerte
    // La Humanidad no puede prever lo que no ve: valora rastrear donde un brote oculto es más probable.
    const focos = e.reg.some(r => r.det), sospechosa = r => !e.reg[r].det && e.reg[r].caida < 0 && (!focos || M.vecinos[r].some(v => e.reg[v.r].det));
    const pista = r => P.rastreo * [r, ...M.vecinos[r].map(v => v.r)].filter(sospechosa).length;
    const nota = orden => proyectar(e, asiento, orden, P) + (azar() - 0.5) * (torpeza * 6 + 0.02) + (orden.acciones || []).reduce((s, a) => s + (a.tipo === 'rastreo' ? pista(a.r) * (0.6 + 0.8 * azar()) : 0), 0);

    if (e.semana === 0) {
      if (!asiento) return { carta: null, acciones: [] };
      return { foco: Math.floor(azar() * M.N) }; // las regiones están igualadas: cualquiera vale
    }

    const orden = { carta: null, acciones: [] }, plan = asiento || azar() < torpeza * 0.4 ? null : toca(e);
    if (plan && M.puedeCarta(e, 0, plan)) orden.carta = plan;
    let mejor = nota(orden);
    const probar = o => { const n = nota(o); if (n > mejor) { mejor = n; orden.carta = o.carta; orden.acciones = o.acciones; orden.fusion = o.fusion; } };
    const amenazada = e.reg.map((x, r) => M.suma(x.inf) > 0 || M.vecinos[r].some(v => M.suma(e.reg[v.r].inf) > 0));
    const tipos = Object.keys(M.ACCION).filter(t => (M.ACCION[t].lado === 'hum') === (asiento === 0));
    const elegirAccion = () => {
      const base = orden.acciones;
      for (const tipo of tipos) for (let r = 0; r < M.N; r++) {
        if (!asiento && tipo !== 'rastreo' && !amenazada[r]) continue; // nada que defender ahí todavía
        if (M.puedeAccion(e, asiento, tipo, r)) probar({ carta: orden.carta, fusion: orden.fusion, acciones: [...base, { tipo, r }] });
      }
    };
    if (!plan) for (const id of e.oferta[asiento ? 'cepa' : 'hum']) if (M.puedeCarta(e, asiento, id)) probar({ carta: id, acciones: [] });
    if (asiento) { // probar fusiones, solas o junto a la mutación ya elegida
      const mias = Object.keys(e.cepas[asiento - 1].cartas), carta = orden.carta;
      mias.forEach((a, i) => { for (const b of mias.slice(i + 1)) if (M.puedeFusion(e, asiento - 1, { a, b })) for (const elige of M.clase(a, b) === 'pura' ? [a, b] : [a]) for (const c of new Set([carta, null])) probar({ carta: c, fusion: { a, b, elige }, acciones: [] }); });
      for (const exalta of Object.keys(e.cepas[asiento - 1].don)) if (M.puedeExaltar(e, asiento - 1, exalta)) for (const c of new Set([carta, null])) probar({ carta: c, fusion: { exalta }, acciones: [] });
    }
    for (let i = 0; i < M.maxAcciones(e, asiento); i++) elegirAccion();
    // Matraz: el más lleno; con cierta duda, para que nadie sepa cuál va a tocar.
    let tope = 1.9; // por debajo de esto sale mejor esperar otra gota
    e.reg.forEach((x, r) => {
      if (!M.puedeMatraz(e, asiento, r)) return;
      const pagos = x.jugo.map(j => M.K.pago[Math.floor(j)]), n = (asiento ? pagos[asiento - 1] + (x.det ? 0.5 : 0) : M.suma(pagos)) * (0.7 + 0.6 * azar());
      if (n > tope) { tope = n; orden.matraz = r; }
    });
    return M.validar(real, asiento, orden);
  }

  return { decidir, PESOS };
})();
if (typeof module !== 'undefined') module.exports = Bots;
