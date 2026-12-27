// Todo lo que se mueve sobre el mapa: camiones por tierra, barcos por mar, aviones por aire, y las gotas de los matraces.
// Es solo dibujo: lee lo que el jugador ya puede ver y no decide nada.
const Trafico = (lienzo, globo, ventana) => {
  const W = MUNDO, RAD = Math.PI / 180, dibujo = lienzo.getContext('2d'), quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const GRIS = '#c9ced1', COLOR = Escena.COLORES;
  // 24x24, mirando a la derecha. El avión se ve desde arriba y gira; barco y camión van de perfil.
  const TRAZO = { a: 'M22 12c0-1-1-1.6-2.4-1.6H15L9.5 3H7.4l2.4 7.4H5.6L3.8 8H2.2l1 4-1 4h1.6l1.8-2.4h4.2L7.4 21h2.1l5.5-7.4h4.6C21 13.6 22 13 22 12z', m: 'M1.5 14h21l-3 6H5zM5 8h4.5v5H5zM10.5 9.5H14V13h-3.5zM15 9.5h3.5V13H15zM6 4h2v3H6z', t: 'M1.5 6H14v10H1.5zM15 9h4l3.5 3.5V16H15zM4 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0zM16 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0z' };
  const ICONO = Object.fromEntries(Object.entries(TRAZO).map(([k, d]) => [k, new Path2D(d)]));
  // Escalas de los barcos, para que rodeen la tierra.
  const ESCALA = { '6-10': [[-6, 46], [-10.5, 41], [-8, 36], [5, 38], [20, 35]], '5-14': [[-50, -36], [15, -36]], '4-11': [[-38, -20]], '14-22': [[33, -30], [110, -38], [145, -40]], '21-22': [[116, -10.5], [128, -10.5], [142, -11], [155, -24]], '21-17': [[95, 6], [80, 4.5], [71, 17]], '15-13': [[57, 25], [61, 18], [52, 3]], '1-7': [[-64, 47.5], [-50, 46], [-20, 57], [0, 60], [9, 57.5]], '19-21': [[132, 30], [122, 21], [113, 9]] };
  const vec = ([o, a]) => [Math.cos(a * RAD) * Math.cos(o * RAD), Math.cos(a * RAD) * Math.sin(o * RAD), Math.sin(a * RAD)];
  const angulo = (A, B) => Math.acos(Math.min(1, Math.max(-1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))) || 1e-4;
  const rutas = W.enlaces.map(([a, b, tipo]) => {
    const hitos = [W.regiones[a].foco, ...(tipo === 'm' && ESCALA[a + '-' + b] || []), W.regiones[b].foco], p = [];
    for (let i = 1; i < hitos.length; i++) {
      const A = vec(hitos[i - 1]), B = vec(hitos[i]), w = angulo(A, B), n = Math.max(2, Math.ceil(w / 0.03));
      for (let j = i > 1 ? 1 : 0; j <= n; j++) { const s = Math.sin((1 - j / n) * w) / Math.sin(w), q = Math.sin(j / n * w) / Math.sin(w), x = [0, 1, 2].map(k => A[k] * s + B[k] * q); p.push([Math.atan2(x[1], x[0]) / RAD, Math.atan2(x[2], Math.hypot(x[0], x[1])) / RAD]); }
    }
    const largo = p.slice(1).reduce((s, x, i) => s + angulo(vec(p[i]), vec(x)), 0);
    return { a, b, tipo, p, largo, alto: tipo === 'a' ? Math.min(0.3, largo * 0.18) : 0 };
  });
  const donde = (ruta, t, vuelta) => { // punto de la ruta en pantalla
    const u = vuelta ? 1 - t : t, x = u * (ruta.p.length - 1), i = Math.min(ruta.p.length - 2, Math.floor(x)), f = x - i, [o, a] = ruta.p[i], [o2, a2] = ruta.p[i + 1];
    const d = ((o2 - o + 540) % 360) - 180;
    return globo.punto(o + d * f, a + (a2 - a) * f, ruta.alto * Math.sin(Math.PI * u));
  };
  const entre = (a, b) => { const r = rutas.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); return r && { ruta: r, vuelta: r.a !== a }; };

  let cerrada = [], fondo = [], eventos = [], siguiente = 0;
  const ahora = () => performance.now() / 1000;

  function icono(tipo, x, y, lado, rumbo, color) {
    dibujo.save(); dibujo.translate(x, y);
    if (tipo === 'a') dibujo.rotate(rumbo); else if (Math.cos(rumbo) < 0) dibujo.scale(-1, 1);
    dibujo.scale(lado / 24, lado / 24); dibujo.translate(-12, -12); dibujo.fillStyle = color; dibujo.fill(ICONO[tipo]); dibujo.restore();
  }
  const visible = p => Math.max(0, Math.min(1, (p.z - 0.05) * 6));
  function rumbo(ruta, t, vuelta) { const a = donde(ruta, Math.max(0, t - 0.02), vuelta), b = donde(ruta, Math.min(1, t + 0.02), vuelta); return Math.atan2(b.y - a.y, b.x - a.x); }

  function trafico(t) { // el tráfico corriente, siempre gris: el color queda para los viajes que llevan infectados
    if (t > siguiente && fondo.length < 22) {
      siguiente = t + 0.18;
      const ruta = rutas[Math.floor(Math.random() * rutas.length)], vuelta = Math.random() < 0.5;
      if (!cerrada[ruta.a] && !cerrada[ruta.b]) fondo.push({ ruta, vuelta, t0: t, dura: 2.5 + ruta.largo * { a: 4, m: 8, t: 9 }[ruta.tipo] });
    }
    fondo = fondo.filter(v => t - v.t0 < v.dura && !cerrada[v.ruta.a] && !cerrada[v.ruta.b]);
    for (const v of fondo) {
      const u = (t - v.t0) / v.dura, p = donde(v.ruta, u, v.vuelta);
      dibujo.globalAlpha = visible(p) * Math.min(1, u * 8, (1 - u) * 8) * 0.5;
      icono(v.ruta.tipo, p.x, p.y, 13, rumbo(v.ruta, u, v.vuelta), GRIS);
    }
  }
  function llegada(v, t) { // un viaje con infectados: rastro, vehículo grande y, al llegar, onda si prende o cruz si no
    if (t < v.t0) return true;
    const u = Math.min(1, (t - v.t0) / v.dura), color = COLOR[v.k], suave = u * u * (3 - 2 * u);
    dibujo.strokeStyle = color; dibujo.lineWidth = 2.5; dibujo.setLineDash([2, 6]); dibujo.lineCap = 'round';
    const apaga = Math.max(0, 1 - Math.max(0, t - v.t0 - v.dura) / 0.9);
    let antes = null;
    for (let i = 0; i <= 40; i++) {
      const p = donde(v.ruta, suave * i / 40, v.vuelta);
      if (antes && Math.hypot(p.x - antes.x, p.y - antes.y) < 160) { dibujo.globalAlpha = Math.min(visible(p), visible(antes)) * apaga; dibujo.beginPath(); dibujo.moveTo(antes.x, antes.y); dibujo.lineTo(p.x, p.y); dibujo.stroke(); }
      antes = p;
    }
    dibujo.setLineDash([]);
    if (u < 1) {
      const p = donde(v.ruta, suave, v.vuelta); dibujo.globalAlpha = visible(p);
      dibujo.beginPath(); dibujo.arc(p.x, p.y, 17, 0, 7); dibujo.fillStyle = '#0b0c0d'; dibujo.fill(); dibujo.lineWidth = 2; dibujo.stroke();
      icono(v.ruta.tipo, p.x, p.y, 21, rumbo(v.ruta, suave, v.vuelta), color);
    } else if (!v.llego) { v.llego = true; if (v.prende) onda(v.r, 'llega', v.k); else onda(v.r, 'bloqueado', -1, 0); }
    return t - v.t0 < v.dura + 0.9;
  }
  function anillo(v, t) {
    const u = (t - v.t0) / 1.1; if (u < 0) return true;
    const p = globo.proyectar(v.r), y = p.y; dibujo.globalAlpha = visible(p) * Math.max(0, 1 - u); dibujo.strokeStyle = v.color; dibujo.lineWidth = 3;
    for (const d of v.t === 'colapsa' ? [0, 14] : [0]) { dibujo.beginPath(); dibujo.arc(p.x, y, 12 + u * 38 + d, 0, 7); dibujo.stroke(); }
    if (v.t === 'bloqueado') { dibujo.beginPath(); dibujo.moveTo(p.x - 11, y - 11); dibujo.lineTo(p.x + 11, y + 11); dibujo.moveTo(p.x + 11, y - 11); dibujo.lineTo(p.x - 11, y + 11); dibujo.stroke(); }
    return u < 1;
  }
  function caida(v, t) { // la esencia va del matraz al contador
    const u = (t - v.t0) / 1.1; if (u < 0) return true;
    const p = globo.proyectar(v.r), caja = document.querySelector(v.a); if (!caja) return false;
    const c = caja.getBoundingClientRect(), dx = c.left + 14, dy = c.top + c.height / 2, desde = p.z > 0.05 ? p : { x: innerWidth / 2, y: innerHeight / 2 }, color = v.k < 0 ? '#ffffff' : COLOR[v.k];
    for (let i = 0; i < 5; i++) {
      const w = Math.max(0, Math.min(1, u * 1.35 - i * 0.07)), s = w * w * (3 - 2 * w); if (w <= 0 || w >= 1) continue;
      const x = desde.x + (dx - desde.x) * s, y = desde.y + (dy - desde.y) * s - Math.sin(Math.PI * s) * 70;
      dibujo.globalAlpha = 1; dibujo.fillStyle = color; dibujo.beginPath(); dibujo.arc(x, y, 6 - i * 0.8, 0, 7); dibujo.fill();
    }
    if (desde === p) { dibujo.globalAlpha = Math.max(0, 1 - u); dibujo.fillStyle = color; dibujo.strokeStyle = '#000'; dibujo.lineWidth = 4; dibujo.font = '700 19px Saira, sans-serif'; dibujo.textAlign = 'center'; dibujo.strokeText('+' + v.n, p.x, p.y - 18 - u * 26); dibujo.fillText('+' + v.n, p.x, p.y - 18 - u * 26); }
    if (u >= 0.95 && !v.llego) { v.llego = true; caja.classList.add('sube'); setTimeout(() => caja.classList.remove('sube'), 500); }
    return u < 1;
  }
  function dibujar() {
    const dpr = Math.min(devicePixelRatio || 1, 2), an = Math.round(innerWidth * dpr), al = Math.round(innerHeight * dpr), t = ahora();
    if (lienzo.width !== an || lienzo.height !== al) { lienzo.width = an; lienzo.height = al; }
    dibujo.setTransform(dpr, 0, 0, dpr, 0, 0); dibujo.clearRect(0, 0, innerWidth, innerHeight);
    if (quieto.matches) { eventos = []; return; }
    const c = ventana.getBoundingClientRect(), tapado = document.querySelector('#partida').dataset.panel === 'cartas';
    dibujo.save(); dibujo.beginPath(); dibujo.rect(c.left, c.top, tapado ? 0 : c.width, c.height); dibujo.clip();
    trafico(t); eventos = eventos.filter(v => v.pinta === caida || v.t0 > t || v.pinta(v, t)); dibujo.restore();
    if (!tapado) eventos = eventos.filter(v => v.pinta !== caida || v.pinta(v, t)); // las gotas salen del mapa hasta la banda de abajo
    dibujo.globalAlpha = 1;
  }
  function onda(r, t, k, retraso = t === 'llega' ? 0 : 0.9) { eventos.push({ pinta: anillo, r, t, t0: ahora() + retraso, color: k >= 0 ? COLOR[k] : '#ffffff' }); }
  return {
    dibujar, onda, limpiar() { fondo = []; eventos = []; },
    mapa(v) { cerrada = v.reg.map(r => r.cierre > 0); },
    viaje(a, b, k, retraso, prende = true) { const x = entre(a, b); if (x) eventos.push({ pinta: llegada, ...x, r: b, k, prende, t0: ahora() + 0.3 + retraso, dura: 1.5 + Math.min(1, x.ruta.largo) }); },
    gota(r, a, k, n) { eventos.push({ pinta: caida, r, a, k, n, t0: ahora() + (k < 0 ? 0.5 : 0.1) }); },
    TRAZO,
    tipo(a, b) { const x = entre(a, b); return x ? x.ruta.tipo : 'a'; },
    medio(a, b) { const x = entre(a, b); return x ? x.ruta.p[Math.floor(x.ruta.p.length / 2)] : W.regiones[b].centro; },
  };
};
