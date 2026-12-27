// La llegada: de dónde viene el virus, cómo cae, dónde y en quién. No conoce las reglas: devuelve { foco, via, huesped }.
// juego.js usa: const intro = Intro({ globo, virus }); intro.jugar({ nombre, diseno, semilla, alAcabar }); intro.cerrar().
const Intro = ({ globo }) => {
  const W = MUNDO, RAD = Math.PI / 180, CLAVE = 'planeta-huesped-alquimia-intro', CORAL = '#ff6b4a';
  const caja = document.querySelector('#intro'), quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const azar = a => a[Math.floor(Math.random() * a.length)], entre = (x, a, b) => Math.max(a, Math.min(b, x)), curva = x => x * x * (3 - 2 * x);
  const HISTORIA = [ // un segundo por cada tres o cuatro palabras
    { t: 'Llevas millones de años viajando', p: 'Dentro de una roca, entre estrellas. Sin hambre, sin prisa, sin nombre.', s: 4.5 },
    { t: nombre => `Eres <em>${nombre}</em>, un virus`, p: 'Solo no puedes crecer: necesitas un cuerpo que te despierte. Aquí nunca hubo ninguno.', s: 5 },
    { t: 'Hasta que aparece la Tierra', p: 'Casi ocho mil millones de cuerpos tibios. Se abrazan, comercian y viajan sin parar.', s: 5 },
    { t: 'Nadie sabe que existes', p: 'El día que te descubran, empezarán a buscar una vacuna. Tienes que crecer antes.', s: 5 },
  ];
  const DIBUJO = { // trazos de 40x40; lo coral eres tú
    meteorito: '<path d="M8 26l5-9 9-2 6 6-1 9-8 5-8-2zM24 12l9-9M29 17l8-8M16 23h.01M21 29h.01"/><circle class="yo" cx="18" cy="26" r="3"/>',
    polvo: '<path d="M6 8c8 0 10 5 16 5s8-4 12-4M6 16c7 0 9 5 15 5s8-4 13-4M12 28h.01M20 31h.01M29 27h.01M16 35h.01M26 35h.01"/><circle class="yo" cx="24" cy="29" r="3"/>',
    satelite: '<path d="M15 21l6-6 6 6-6 6zM13 17L6 10l5-5 7 7M25 29l7 7 5-5-7-7M17 27l-5 5M8 30a6 6 0 0 0 4 5"/><circle class="yo" cx="21" cy="21" r="3"/>',
    hielo: '<path d="M4 31l8-19 6 7 6-14 12 26zM12 12l2 8M24 5l1 10 5 5M4 36h7M16 36h9M30 36h5"/><circle class="yo" cx="21" cy="26" r="3"/>',
    viajera: '<circle cx="17" cy="9" r="5"/><path d="M8 36V24a9 9 0 0 1 18 0v12M27 22h9v14h-9zM29 22v-4h5v4"/><circle class="yo" cx="17" cy="24" r="3"/>',
    enfermero: '<circle cx="20" cy="11" r="6"/><path d="M14 8h12M9 36v-9a11 11 0 0 1 22 0v9M25 29h6M28 26v6"/><circle class="yo" cx="17" cy="26" r="3"/>',
    ave: '<path d="M3 15c8-4 13 0 16 7 2-10 9-16 18-15-3 3-3 6-5 10-3 8-9 12-17 12l-7 5 2-8c1-6-2-9-7-11z"/><circle class="yo" cx="21" cy="25" r="3"/>',
    tendera: '<path d="M4 16l3-10h26l3 10zM4 16a4 4 0 0 0 8 0 4 4 0 0 0 8 0 4 4 0 0 0 8 0 4 4 0 0 0 8 0M7 22v14h26V22M7 29h26"/><circle class="yo" cx="20" cy="25" r="3"/>',
  };
  const VIENTO = { meteorito: [2.4, 5], polvo: [4.6, 6], satelite: [3.4, 6], hielo: [3.4, 5] }; // segundos de caída y grados por segundo que te empuja
  const SANIDAD = ['', 'Pocos hospitales', 'Hospitales normales', 'Muchos hospitales'], SANIDAD2 = ['', 'más fácil de derribar', 'ni fácil ni difícil', 'más difícil de derribar'];
  const CLIMA = { frio: 'Clima frío', templado: 'Clima templado', calido: 'Clima cálido' };
  const TIERRA = W.regiones.flatMap((r, i) => { const p = []; for (let j = 0; j < r.puntos.length; j += 2) p.push([i, ...vec(r.puntos[j] / 10, r.puntos[j + 1] / 10)]); return p; });
  function vec(lon, lat) { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; }
  function regionCerca(lon, lat) { const [x, y, z] = vec(lon, lat); let mejor = 0, cerca = -2; for (const [i, a, b, c] of TIERRA) { const d = a * x + b * y + c * z; if (d > cerca) { cerca = d; mejor = i; } } return mejor; }

  let vivo = false, bucle = 0, paso = '', desde = 0, antes = 0, datos = null, casa = null, sale = {};
  let escena = 0, mira = { lon: 0, lat: 15, vx: 0, vy: 0 }, region = 0, fija = -1, suelta = false, dir = 1, teclas = new Set(), arrastre = null, polvo = [];
  const $ = s => caja.querySelector(s), ahora = () => performance.now() / 1000;
  const vista = () => { try { return !!localStorage.getItem(CLAVE); } catch { return false; } };

  // ---------- Pasos ----------
  function poner(nuevo, html) {
    paso = caja.dataset.paso = nuevo; desde = ahora(); arrastre = null; teclas.clear();
    $('.tablero').innerHTML = html; $('.tablero').scrollTop = 0;
    $('.escenario').classList.toggle('guia', nuevo === 'orbita' || nuevo === 'caida');
    $('.saltar').textContent = nuevo === 'historia' ? 'Saltar' : 'Elegir por mí'; $('.saltar').hidden = nuevo === 'caida' || nuevo === 'cierre';
    const v = casa && document.querySelector('#virus'); // el virus de quien juega sale en su escena y en el cierre
    if (v) { const aqui = (nuevo === 'historia' && escena === 1) || nuevo === 'cierre'; if (aqui) $('.escenario').append(v); else if (caja.contains(v)) casa.append(v); }
    if (nuevo !== 'historia') globo.girar(nuevo === 'via' || nuevo === 'cierre');
    $('h2').tabIndex = -1; $('h2').focus({ preventScroll: true });
    decir([...caja.querySelectorAll('.tablero > h2, .tablero > p')].map(x => x.textContent).join(' '));
  }
  const decir = t => { $('.aviso').textContent = t; };
  const pulsar = (s, f) => { $(s).onclick = f; };

  function historia(n) {
    escena = n; const h = HISTORIA[n];
    globo.girar(true);
    poner('historia', `<h2>${typeof h.t === 'function' ? h.t(datos.nombre) : h.t}</h2><p>${h.p}</p><button type="button" class="principal" id="introSigue">${n < HISTORIA.length - 1 ? 'Seguir' : 'Llegar a la Tierra'}</button>`);
    pulsar('#introSigue', avanzar);
  }
  function avanzar() { if (escena < HISTORIA.length - 1) historia(escena + 1); else finHistoria(); }
  function finHistoria() { try { localStorage.setItem(CLAVE, '1'); } catch { /* se verá otra vez */ } via(); }

  const tarjetas = tabla => `<div class="opciones">${Object.entries(tabla).map(([id, x]) => `<button type="button" class="opcion" data-id="${id}"><svg viewBox="0 0 40 40" aria-hidden="true">${DIBUJO[id] || '<circle class="yo" cx="20" cy="20" r="6"/>'}</svg><strong>${x.nombre}</strong><span>${x.texto}</span>
    ${x.favor ? `<span class="dato"><b>A favor </b>${x.favor}</span>` : ''}${x.contra ? `<span class="dato"><b>En contra </b>${x.contra}</span>` : ''}</button>`).join('')}</div>`;
  const alElegir = f => { for (const b of caja.querySelectorAll('.opcion')) b.onclick = () => f(b.dataset.id); };

  function via() {
    globo.seleccionar(-1);
    poner('via', `<h2>¿Cómo llegas?</h2><p>Cada camino te da algo y te quita algo.</p>${tarjetas(LLEGADA.via)}<div class="junto"><button type="button" id="introOtraVez">Ver la historia</button></div>`);
    alElegir(id => { sale.via = id; orbita(); });
    pulsar('#introOtraVez', () => historia(0));
  }
  function orbita() {
    suelta = quieto.matches; fija = -1; region = -1; globo.seleccionar(-1);
    poner('orbita', `<h2></h2><p class="ayudaCaida">Mueve el planeta con el dedo, el ratón o las flechas. Naces en la región más cercana a la mira.</p><ul class="datos"></ul>
      <div class="junto"><button type="button" class="principal" id="introCaer">Caer aquí</button><select id="introLista" aria-label="O elige una región de la lista, sin viento"><option value="">Elegir de una lista</option>${W.regiones.map((r, i) => [r.nombre, i]).sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([n, i]) => `<option value="${i}">${n}</option>`).join('')}</select><button type="button" id="introVolver">Volver</button></div>`);
    apuntar();
    pulsar('#introCaer', caer); pulsar('#introVolver', via);
    $('#introLista').onchange = ev => { if (ev.target.value === '') return; const i = +ev.target.value; suelta = true; [mira.lon, mira.lat] = W.regiones[i].foco; mira.vx = mira.vy = 0; fija = i; apuntar(); decir(resumen()); };
  }
  const resumen = () => { const r = W.regiones[region]; return `${r.nombre}. ${r.pob} millones de personas. ${CLIMA[r.clima]}. ${SANIDAD[r.sanidad]}.`; };
  function apuntar() { // qué región hay bajo la mira
    const r = fija >= 0 ? fija : regionCerca(mira.lon, mira.lat); if (r === region) return;
    region = r; const x = W.regiones[r]; globo.seleccionar(r);
    if (paso === 'caida') { $('h2').textContent = `Vas hacia ${x.nombre}`; return; }
    $('h2').textContent = x.nombre;
    $('.datos').innerHTML = `<li><b>${x.pob.toLocaleString('es')} millones </b>de personas a las que infectar</li><li><b>${CLIMA[x.clima]} </b>te adaptas a él; en otros contagias menos</li><li><b>${SANIDAD[x.sanidad]} </b>${SANIDAD2[x.sanidad]}</li>`;
  }
  function caer() {
    if (quieto.matches || fija >= 0) dir = 0; else dir = Math.random() < 0.5 ? -1 : 1;
    const texto = dir ? `El viento te lleva al ${dir > 0 ? 'este' : 'oeste'}. Corrige hacia el ${dir > 0 ? 'oeste' : 'este'} con ${dir > 0 ? '◀' : '▶'} o arrastrando.` : 'Bajas directo, sin viento.';
    mira.vx = mira.vy = 0; suelta = true; const r = region; region = -1;
    poner('caida', `<h2>Vas hacia ${W.regiones[r].nombre}</h2><p>${texto}</p>`);
    apuntar(); globo.acercar(1.7);
  }
  function aterrizar() {
    sale.foco = region; globo.acercar(0.1); globo.mirar(...centrada(W.regiones[region].foco)); huesped();
  }
  function huesped() {
    poner('huesped', `<h2>Has caído en ${W.regiones[sale.foco].nombre}. ¿Quién será el primero?</h2><p>Nadie sabrá nunca su nombre. Tú sí.</p>${tarjetas(LLEGADA.huesped)}<div class="junto"><button type="button" id="introVolver">Caer en otro sitio</button></div>`);
    alElegir(id => { sale.huesped = id; cierre(); });
    pulsar('#introVolver', orbita);
  }
  function cierre() {
    const v = LLEGADA.via[sale.via], h = LLEGADA.huesped[sale.huesped], minus = t => t[0].toLowerCase() + t.slice(1);
    globo.seleccionar(-1);
    poner('cierre', `<h2>Semana 1. La Humanidad aún no sabe que existes</h2><p><em>${datos.nombre}</em> despierta en ${W.regiones[sale.foco].nombre}. Llegaste por ${minus(v.nombre)} y tu primer cuerpo es ${minus(h.nombre)}.</p>
      <ul class="claves"><li><b>Crece </b>Infecta regiones y muta en el árbol para ser más fuerte.</li><li><b>Pasa desapercibido </b>Cuanto más te descubren, más rápido avanza la vacuna.</li><li><b>Llega antes </b>Haz colapsar regiones para sumar puntos. Si la vacuna llega al 100 %, pierdes.</li></ul>
      <div class="junto"><button type="button" class="principal" id="introEmpezar">Empezar la infección</button><button type="button" id="introVolver">Cambiar el primer huésped</button></div>`);
    pulsar('#introEmpezar', () => { const f = datos.alAcabar, x = { foco: sale.foco, via: sale.via, huesped: sale.huesped }; cerrar(); f(x); });
    pulsar('#introVolver', huesped);
  }
  function porMi() { // completa al azar solo lo que falta por decidir
    if (paso === 'historia') return finHistoria();
    if (paso === 'via') sale.via = azar(Object.keys(LLEGADA.via));
    if (paso !== 'huesped') sale.foco = Math.floor(Math.random() * W.regiones.length);
    sale.huesped = azar(Object.keys(LLEGADA.huesped));
    globo.mirar(...centrada(W.regiones[sale.foco].foco)); cierre();
  }

  // ---------- Mandos ----------
  const centrada = ([lon, lat]) => [lon, lat / 0.85]; // globo.mirar inclina un 15 % menos de lo pedido
  const FLECHA = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  const mandando = () => paso === 'orbita' || paso === 'caida';
  function alPulsar(ev) { if (!FLECHA[ev.key] || !mandando() || ev.target.tagName === 'SELECT') return; ev.preventDefault(); teclas.add(ev.key); suelta = true; fija = -1; }
  function alSoltar(ev) { if (teclas.delete(ev.key) && paso === 'orbita') { mira.vx = mira.vy = 0; apuntar(); decir(resumen()); } }
  const olvidar = () => teclas.clear();
  function alAgarrar(ev) { if (!mandando()) return; arrastre = [ev.clientX, ev.clientY]; suelta = true; fija = -1; $('.escenario').setPointerCapture(ev.pointerId); }
  function alMover(ev) {
    if (!arrastre) return;
    const radio = Math.min($('.escenario').clientWidth, $('.escenario').clientHeight) * 0.465 * RAD;
    mira.lon -= (ev.clientX - arrastre[0]) / radio; mira.lat = entre(mira.lat + (ev.clientY - arrastre[1]) / radio, -57, 57); arrastre = [ev.clientX, ev.clientY];
  }
  const alDejar = () => { arrastre = null; };

  function mover(dt, t) {
    let x = 0, y = 0; for (const k of teclas) { x += FLECHA[k][0]; y += FLECHA[k][1]; }
    const cede = 1 - Math.exp(-dt * 8); mira.vx += (x * 34 - mira.vx) * cede; mira.vy += (y * 26 - mira.vy) * cede;
    if (!suelta) mira.lon += dt * 9; // hasta que alguien toca, el planeta gira solo
    mira.lon += mira.vx * dt; mira.lat = entre(mira.lat + mira.vy * dt, -57, 57);
    if (paso === 'caida') { const [dura, fuerza] = VIENTO[sale.via] || [3, 6]; mira.lon += dir * fuerza * dt; if (t - desde > (dir ? dura : 1.6)) { apuntar(); return aterrizar(); } }
    globo.mirar(...centrada([mira.lon, mira.lat])); apuntar();
  }

  // ---------- Dibujo ----------
  const ESTRELLAS = Array.from({ length: 170 }, () => [Math.random(), Math.random(), 0.25 + Math.random() * 0.75]);
  const ondas = x => Math.sin(x * 2) * 0.09 + Math.sin(x * 3 + 1) * 0.07 + Math.sin(x * 7 + 2) * 0.035;
  const roca = (() => { // se pinta una vez: contorno irregular, luz de lado, cráteres y grano
    const c = document.createElement('canvas'), d = c.getContext('2d'), L = 640; c.width = c.height = L; d.translate(L / 2, L / 2);
    d.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 2 * Math.PI, r = 250 * (1 + ondas(a)); d.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.82); } d.clip();
    const luz = d.createRadialGradient(-110, -120, 20, 0, 0, 330); luz.addColorStop(0, '#c4c8ca'); luz.addColorStop(0.45, '#74787a'); luz.addColorStop(1, '#141516'); d.fillStyle = luz; d.fillRect(-320, -320, 640, 640);
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 238 * Math.sqrt((i + 0.5) / 46), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8, k = 7 + (i * 37 % 30); d.fillStyle = '#0000004d'; d.beginPath(); d.ellipse(x, y, k, k * 0.8, a, 0, 7); d.fill(); d.strokeStyle = '#ffffff3d'; d.lineWidth = 2.5; d.beginPath(); d.ellipse(x + 1, y + 1, k, k * 0.8, 0, 0.1, 1.9); d.stroke(); }
    for (let i = 0; i < 5200; i++) { d.fillStyle = i % 2 ? '#ffffff16' : '#00000030'; d.fillRect(Math.random() * L - L / 2, Math.random() * L - L / 2, 2.4, 2.4); }
    return c;
  });
  let piedra = null;
  const brillo = (d, x, y, r, fuerza) => { const g = d.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,107,74,${fuerza})`); g.addColorStop(1, 'rgba(255,107,74,0)'); d.fillStyle = g; d.fillRect(x - r, y - r, 2 * r, 2 * r); };
  function pintarRoca(d, x, y, lado, giro, t) {
    d.save(); d.translate(x, y); d.rotate(giro); d.drawImage(piedra, -lado / 2, -lado / 2, lado, lado); d.restore();
    brillo(d, x + lado * 0.08, y + lado * 0.05, lado * 0.17, 0.6 + 0.25 * Math.sin(t * 2.2)); // ahí dentro vas tú
    d.fillStyle = CORAL; d.beginPath(); d.arc(x + lado * 0.08, y + lado * 0.05, Math.max(2, lado * 0.012), 0, 7); d.fill();
  }
  function espacio(d, an, al, t, vel) {
    d.fillStyle = '#060707'; d.fillRect(0, 0, an, al);
    for (const [x, y, z] of ESTRELLAS) { d.globalAlpha = z * 0.8; d.fillStyle = '#dfe4e6'; const X = ((x + t * vel * z) % 1) * an; d.fillRect(X, y * al, z * 4, z * 1.8); } d.globalAlpha = 1;
  }
  const anillo = (d, x, y, r, a, color = '#ffffff', ancho = 2) => { if (a <= 0) return; d.globalAlpha = a; d.strokeStyle = color; d.lineWidth = ancho; d.beginPath(); d.arc(x, y, Math.max(0, r), 0, 7); d.stroke(); d.globalAlpha = 1; };
  const DE = i => globo.punto(...W.regiones[i].foco), seVe = p => entre((p.z - 0.05) * 5, 0, 1);

  const ESCENAS = [
    (d, t, an, al, cx, cy, lado) => { espacio(d, an, al, t, 0.03); pintarRoca(d, cx, cy + Math.sin(t * 0.8) * 6, lado * 0.95 * (1 + t * 0.03), -0.3 + t * 0.05, t); },
    (d, t, an, al, cx, cy, lado) => { // dentro de la roca, en su hueco
      d.fillStyle = '#060707'; d.fillRect(0, 0, an, al); const k = Math.max(an, al) * 2.3;
      d.globalAlpha = 0.6; d.drawImage(piedra, cx - k / 2, cy - k / 2, k, k); d.globalAlpha = 1;
      const g = d.createRadialGradient(cx, cy, lado * 0.42, cx, cy, lado * 0.72); g.addColorStop(0, '#060707'); g.addColorStop(1, '#06070700'); d.fillStyle = g; d.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 2 * Math.PI, r = lado * 0.66 * (1 + ondas(a) * 0.9); d.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } d.fill();
      brillo(d, cx, cy, lado * 0.62, 0.22 + 0.08 * Math.sin(t * 2.2));
    },
    (d, t, an, al, cx, cy, lado) => { // la gente se mueve: luces blancas entre ciudades
      W.enlaces.forEach(([a, b], i) => { const p = DE(a), q = DE(b), v = Math.min(seVe(p), seVe(q)); if (!v || Math.hypot(p.x - q.x, p.y - q.y) > lado * 0.6) return; d.globalAlpha = v * 0.3; d.strokeStyle = '#fff'; d.lineWidth = 1.2; d.beginPath(); d.moveTo(p.x, p.y); d.lineTo(q.x, q.y); d.stroke(); const u = quieto.matches ? 0.5 : (t * 0.45 + i * 0.37) % 1; d.globalAlpha = v; d.fillStyle = '#fff'; d.beginPath(); d.arc(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, 2.6, 0, 7); d.fill(); });
      d.globalAlpha = 1; const u = curva(entre(t / 5, 0, 1)); pintarRoca(d, an * (0.2 * u - 0.02), al * (0.06 + 0.12 * u), lado * (0.32 - 0.14 * u), t * 0.2, t);
    },
    (d, t, an, al, cx, cy, lado) => { // antenas y hospitales que buscan sin saber qué
      W.regiones.forEach((r, i) => { const p = DE(i), v = seVe(p); if (!v) return; d.globalAlpha = v; d.strokeStyle = '#fff'; d.lineWidth = 2; d.beginPath(); d.moveTo(p.x - 5, p.y); d.lineTo(p.x + 5, p.y); d.moveTo(p.x, p.y - 5); d.lineTo(p.x, p.y + 5); d.stroke(); if (r.sanidad > 1) { const u = (t * 0.4 + i * 0.29) % 1; anillo(d, p.x, p.y, 6 + u * lado * 0.13, v * (1 - u) * 0.8); } });
      d.globalAlpha = 1; pintarRoca(d, cx + lado * 0.42 * Math.cos(-0.8 + t * 0.05), cy + lado * 0.42 * Math.sin(-0.8 + t * 0.05), lado * 0.14, t * 0.3, t);
    },
  ];
  function pintarMira(d, t, cx, cy, lado) {
    const cae = paso === 'caida', u = cae ? entre((t - desde) / (dir ? (VIENTO[sale.via] || [3])[0] : 1.6), 0, 1) : 0, r = cae ? 70 - 52 * u : 30 + (quieto.matches ? 0 : Math.sin(t * 3) * 2);
    d.shadowColor = '#000'; d.shadowBlur = 6; anillo(d, cx, cy, r, 1, CORAL, 3);
    d.strokeStyle = CORAL; d.lineWidth = 3; for (const a of [0, 1, 2, 3]) { const c = Math.cos(a * Math.PI / 2), s = Math.sin(a * Math.PI / 2); d.beginPath(); d.moveTo(cx + c * (r - 6), cy + s * (r - 6)); d.lineTo(cx + c * (r + 8), cy + s * (r + 8)); d.stroke(); }
    d.shadowBlur = 0; if (!cae || quieto.matches) return;
    // lo que cae: baja desde arriba a la derecha hasta la mira, cada vía a su manera
    const L = lado * 0.46 * (1 - u), x = cx + L * 0.9, y = cy - L, v = sale.via, n = v === 'polvo' ? 5 : 2;
    for (let i = 0; i < n; i++) polvo.push({ x: x + (Math.random() - 0.5) * (v === 'polvo' ? 90 : 12), y: y + (Math.random() - 0.5) * (v === 'polvo' ? 60 : 12), t });
    polvo = polvo.filter(p => t - p.t < 0.9);
    for (const p of polvo) { const w = (t - p.t) / 0.9; d.globalAlpha = 1 - w; d.fillStyle = v === 'polvo' || w < 0.35 ? CORAL : '#c9ced1'; d.beginPath(); d.arc(p.x + w * 26, p.y - w * 34, v === 'polvo' ? 2.4 : 5 * (1 - w) + 1, 0, 7); d.fill(); } d.globalAlpha = 1;
    if (v === 'meteorito' || v === 'hielo') pintarRoca(d, x, y, v === 'hielo' ? 70 : 100, t * 1.5, t);
    if (v === 'satelite') { d.save(); d.translate(x, y); d.rotate(t * 2.4); d.fillStyle = '#c9ced1'; d.fillRect(-9, -9, 18, 18); d.fillStyle = '#7d8386'; d.fillRect(-36, -7, 24, 14); d.fillRect(12, -7, 24, 14); d.fillStyle = CORAL; d.beginPath(); d.arc(0, 0, 4.5, 0, 7); d.fill(); d.restore(); }
  }
  function cuadro() {
    if (!vivo) return;
    bucle = requestAnimationFrame(cuadro);
    const t = ahora(), dt = Math.min(0.05, t - antes); antes = t;
    if (paso === 'historia' && !quieto.matches && t - desde > HISTORIA[escena].s) avanzar();
    if (mandando()) mover(dt, t);
    const l = $('.cielo'), d = l.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), an = l.clientWidth, al = l.clientHeight;
    if (l.width !== Math.round(an * dpr) || l.height !== Math.round(al * dpr)) { l.width = Math.round(an * dpr); l.height = Math.round(al * dpr); }
    d.setTransform(dpr, 0, 0, dpr, 0, 0); d.clearRect(0, 0, an, al);
    const b = $('.escenario').getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, lado = Math.min(b.width, b.height), pasa = quieto.matches ? 2.5 : t - desde;
    if (paso === 'historia') {
      ESCENAS[escena](d, pasa, an, al, cx, cy, lado);
      if (!quieto.matches && pasa < 0.5) { d.globalAlpha = 1 - pasa / 0.5; d.fillStyle = '#060707'; d.fillRect(0, 0, an, al); }
    } else if (mandando()) pintarMira(d, t, cx, cy, lado);
    else if (paso === 'huesped') { const p = DE(sale.foco), v = seVe(p), u = quieto.matches ? 0.4 : (pasa * 0.6) % 1; brillo(d, p.x, p.y, 34, v * 0.8); anillo(d, p.x, p.y, 8 + u * 60, v * (1 - u), CORAL, 3); d.globalAlpha = v; d.fillStyle = CORAL; d.beginPath(); d.arc(p.x, p.y, 5, 0, 7); d.fill(); }
    else { d.fillStyle = '#060707b8'; d.fillRect(0, 0, an, al); if (paso === 'cierre') brillo(d, cx, cy, lado * 0.7, 0.2); }
    d.globalAlpha = 1;
  }

  // ---------- Abrir y cerrar ----------
  function jugar(x) {
    cerrar();
    vivo = true; datos = x; sale = {}; polvo = []; antes = ahora(); piedra = piedra || roca();
    mira = { lon: Math.random() * 360 - 180, lat: 15, vx: 0, vy: 0 };
    casa = document.querySelector('#virus') && document.querySelector('#virus').parentElement;
    caja.innerHTML = '<canvas class="cielo" aria-hidden="true"></canvas><div class="escenario"></div><div class="tablero"></div><button type="button" class="saltar"></button><p class="aviso oculto" role="status" aria-live="polite"></p>';
    caja.hidden = false; $('.saltar').onclick = porMi;
    const e = $('.escenario'); e.onpointerdown = alAgarrar; e.onpointermove = alMover; e.onpointerup = e.onpointercancel = alDejar;
    addEventListener('keydown', alPulsar); addEventListener('keyup', alSoltar); addEventListener('blur', olvidar);
    globo.mostrar(Motor.nueva({ cepas: 1, semilla: 1 })); globo.plano(false); globo.acercar(0.1); globo.ventana(e); // planeta sano y sin ampliar
    if (vista()) via(); else historia(0);
    cuadro();
  }
  function cerrar() {
    if (!vivo) return;
    vivo = false; cancelAnimationFrame(bucle); caja.hidden = true;
    removeEventListener('keydown', alPulsar); removeEventListener('keyup', alSoltar); removeEventListener('blur', olvidar);
    const v = document.querySelector('#virus'); if (v && caja.contains(v)) casa.append(v);
    globo.seleccionar(-1); globo.acercar(0.1); globo.girar(false);
    globo.ventana(document.querySelector(document.body.dataset.fase === 'partida' ? '#mundo' : '#muestra'));
    caja.innerHTML = ''; datos = null;
  }
  return { jugar, cerrar };
};
