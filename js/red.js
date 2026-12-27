// Juego en línea sin servidor propio: los navegadores se conectan entre sí (WebRTC).
// PeerJS solo presenta a los jugadores con el código de sala; las jugadas van directas al anfitrión.
// shortcut: sin servidor de relevo, 1 o 2 de cada 10 parejas de redes no logran conectar; si molesta, añadir Firebase (ver DISENO.md).
const Red = (() => {
  const AQUI = document.currentScript; // el prototipo de alquimia usa este mismo archivo con otras salas
  const PREFIJO = AQUI.dataset.salas || 'planeta-huesped-1-', LETRAS = 'ABCDEFGHJKMNPQRTUVWXYZ2346789'; // sin letras que se confundan
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
  const MAX = 200000, ESPERA = 20000; // caracteres por mensaje (una partida ocupa unos 15 000) y ms para conectar
  let peer = null, conexiones = {}, haciaAnfitrion = null;

  const FALLOS = {
    'peer-unavailable': 'No existe ninguna sala con ese código.',
    'browser-incompatible': 'Este navegador no permite conexiones directas.',
    network: 'No hay conexión con el servicio que une a los jugadores.',
    'server-error': 'El servicio que une a los jugadores no responde.',
  };
  const SIN_RUTA = 'No se pudo llegar al anfitrión. Pasa con algunas redes de empresa y datos móviles: probad los dos en la misma wifi.';
  const texto = err => FALLOS[err.type] || 'No se pudo conectar. Prueba con otra red o vuelve a crear la sala.';

  function cargar() { // PeerJS solo se descarga si alguien juega en línea
    if (window.Peer) return Promise.resolve();
    return new Promise((ok, mal) => {
      const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js', AQUI.src);
      s.onload = ok; s.onerror = () => mal({}); document.head.append(s);
    });
  }
  function escuchar(c, alMensaje, alCerrar) {
    let vivo = true;
    const fin = () => { if (vivo) { vivo = false; alCerrar(); } };
    c.on('data', m => {
      if (typeof m !== 'string' || m.length > MAX) return;
      let x; try { x = JSON.parse(m); } catch { return; }
      // Ningún mensaje del juego lleva estos signos: así nadie puede colar HTML en la pantalla de otro.
      if (x && typeof x === 'object' && !/[<>&\\]/.test(JSON.stringify(x))) alMensaje(x);
    });
    c.on('close', fin); c.on('error', fin);
    c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') fin(); });
  }

  async function crear({ entra, mensaje, sale, error }) {
    await cargar();
    const codigo = Array.from(crypto.getRandomValues(new Uint32Array(5)), x => LETRAS[x % LETRAS.length]).join('');
    const p = peer = new Peer(PREFIJO + codigo, { config: ICE });
    p.on('connection', c => c.on('open', () => {
      conexiones[c.peer] = c;
      escuchar(c, m => mensaje(c.peer, m), () => { delete conexiones[c.peer]; sale(c.peer); });
      entra(c.peer);
    }));
    p.on('disconnected', () => { setTimeout(() => { if (p.disconnected && !p.destroyed) p.reconnect(); }, 3000); }); // el presentador puede caerse sin cortar la partida
    return new Promise((ok, mal) => {
      p.on('open', () => ok(codigo));
      p.on('error', err => { error(texto(err)); mal(err); });
    });
  }
  async function unir(codigo, { abierta, mensaje, cierra, error }) {
    await cargar();
    const p = peer = new Peer({ config: ICE });
    let dentro = false;
    p.on('error', err => { if (!dentro) error(texto(err)); });
    p.on('open', () => {
      if (haciaAnfitrion) return; // reconexión con el presentador, no una entrada nueva
      const c = haciaAnfitrion = p.connect(PREFIJO + codigo, { reliable: true });
      setTimeout(() => { if (!dentro && peer === p) { error(SIN_RUTA); cerrar(); } }, ESPERA);
      c.on('open', () => { dentro = true; abierta(); });
      escuchar(c, mensaje, () => { if (dentro) cierra(); else if (peer === p) error(SIN_RUTA); });
    });
  }
  function enviar(m, id) { const c = id ? conexiones[id] : haciaAnfitrion; if (c && c.open) c.send(JSON.stringify(m)); }
  function cerrar() { const p = peer; peer = haciaAnfitrion = null; conexiones = {}; if (p) p.destroy(); }
  function expulsar(id) { const c = conexiones[id]; if (c) c.close(); }

  return { crear, unir, enviar, cerrar, expulsar };
})();
