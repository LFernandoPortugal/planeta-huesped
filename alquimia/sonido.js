// Todo el sonido se genera aquí con Web Audio: sin archivos, sin descargas y sin licencias.
// Los navegadores no dejan sonar nada hasta el primer toque o tecla: ahí se enciende.
const Sonido = (() => {
  const CLAVE = 'planeta-huesped-alquimia-silencio', ESCALA = [0, 3, 5, 7, 10, 12, 15]; // pentatónica menor
  let ctx = null, salida = null, eco = null, tension = 0, enPartida = false, mudo = false, ruido = null, latido = 0, nota = 0;
  try { mudo = localStorage.getItem(CLAVE) === 'si'; } catch { /* sin permiso, suena */ }
  const hz = n => 110 * 2 ** (n / 12);

  function encender() {
    if (ctx || mudo) return;
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); salida = ctx.createGain(); salida.gain.value = 0;
    const tope = ctx.createDynamicsCompressor(); salida.connect(tope).connect(ctx.destination);
    eco = ctx.createDelay(1); eco.delayTime.value = 0.42; const vuelve = ctx.createGain(); vuelve.gain.value = 0.38; eco.connect(vuelve).connect(eco); vuelve.connect(salida);
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Fondo: cuatro voces graves muy filtradas que respiran despacio.
    const filtro = ctx.createBiquadFilter(), fondo = ctx.createGain(), lfo = ctx.createOscillator(), vaiven = ctx.createGain();
    filtro.type = 'lowpass'; filtro.frequency.value = 420; fondo.gain.value = 0.05; lfo.frequency.value = 0.05; vaiven.gain.value = 180; lfo.connect(vaiven).connect(filtro.frequency); lfo.start();
    for (const [n, desafina] of [[-12, 0], [-12, 9], [-5, -6], [0, 5]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = desafina; o.connect(filtro); o.start(); }
    filtro.connect(fondo).connect(salida);
    latido = nota = ctx.currentTime + 0.3; ajustar(); setInterval(componer, 200);
  }
  function ajustar() {
    if (!ctx) return;
    const calla = mudo || document.hidden;
    if (!calla && ctx.state !== 'running') ctx.resume();
    salida.gain.setTargetAtTime(calla ? 0 : 0.8, ctx.currentTime, 0.12);
  }
  function tono(n, t, dura, fuerza, { tipo = 'sine', hasta = n, conEco = false } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(hz(n), t); o.frequency.exponentialRampToValueAtTime(hz(hasta), t + dura);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fuerza, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(salida); if (conEco) g.connect(eco); o.start(t); o.stop(t + dura + 0.05);
  }
  function soplo(t, dura, fuerza, desde, hasta) { // ruido filtrado: viento, golpe, burbuja
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(desde, t); f.frequency.exponentialRampToValueAtTime(hasta, t + dura);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fuerza, t + dura * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    s.connect(f).connect(g).connect(salida); s.start(t); s.stop(t + dura + 0.05);
  }
  // Música: notas sueltas al azar sobre el fondo y, en partida, un latido que se acelera con la vacuna.
  function componer() {
    if (mudo || ctx.state !== 'running') return;
    const t = ctx.currentTime, hasta = t + 0.5;
    if (nota < t) nota = t; if (latido < t) latido = t; // al volver de una pausa no se amontonan
    while (nota < hasta) { tono(ESCALA[Math.floor(Math.random() * ESCALA.length)] + (Math.random() < 0.3 ? 24 : 12), nota, 2.6, 0.035, { tipo: 'triangle', conEco: true }); nota += 1.2 + Math.random() * 3 * (1.2 - tension); }
    while (enPartida && latido < hasta) { tono(-14, latido, 0.22, 0.13, { hasta: -26 }); tono(-16, latido + 0.24, 0.2, 0.08, { hasta: -28 }); latido += 1.9 - 1.1 * tension; }
  }
  const EFECTO = {
    toque: t => tono(24, t, 0.05, 0.04, { tipo: 'triangle' }),
    pone: t => { tono(12, t, 0.12, 0.09, { tipo: 'triangle' }); tono(19, t + 0.06, 0.18, 0.08, { tipo: 'triangle' }); },
    viaja: t => soplo(t, 1, 0.1, 300, 1500),
    prende: t => { tono(0, t, 0.5, 0.2, { tipo: 'sawtooth', hasta: -10 }); tono(15, t, 0.7, 0.07, { hasta: 3, conEco: true }); soplo(t, 0.4, 0.13, 900, 150); },
    falla: t => { tono(7, t, 0.14, 0.09, { tipo: 'triangle' }); tono(2, t + 0.12, 0.3, 0.09, { tipo: 'triangle' }); },
    gota: t => [0, 0.09, 0.18].forEach((x, i) => tono(17 + i * 4, t + x, 0.13, 0.08, { hasta: 26 + i * 4 })),
    alerta: t => [0, 0.2].forEach(x => tono(22, t + x, 0.13, 0.07, { tipo: 'square' })),
    colapso: t => { soplo(t, 1.6, 0.4, 420, 50); tono(-9, t, 1.6, 0.3, { tipo: 'sawtooth', hasta: -30 }); },
    semana: t => tono(24, t, 0.4, 0.035, { conEco: true }),
    gana: t => [0, 7, 12, 15, 19].forEach((n, i) => tono(n, t + i * 0.16, 1.4, 0.12, { tipo: 'triangle', conEco: true })),
    pierde: t => [12, 8, 5, 0].forEach((n, i) => tono(n, t + i * 0.26, 1.3, 0.12, { tipo: 'triangle', conEco: true })),
  };
  function silenciar(x) {
    mudo = x; try { localStorage.setItem(CLAVE, x ? 'si' : 'no'); } catch { /* vale para esta visita */ }
    encender(); ajustar();
  }
  for (const t of ['pointerup', 'keydown']) document.addEventListener(t, () => { encender(); if (ctx && ctx.state === 'suspended') ajustar(); }, true);
  document.addEventListener('visibilitychange', ajustar);
  return {
    tocar(n, retraso = 0) { if (ctx && !mudo && !document.hidden && ctx.state === 'running') EFECTO[n](ctx.currentTime + 0.01 + retraso); },
    ambiente(partida, t = 0) { enPartida = partida; tension = Math.max(0, Math.min(1, t)); },
    silenciar, get mudo() { return mudo; }, get activo() { return !!ctx && ctx.state === 'running'; }, EFECTO: Object.keys(EFECTO),
  };
})();
