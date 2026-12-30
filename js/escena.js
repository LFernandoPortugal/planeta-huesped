// Gráficos en WebGL2 sin librerías. Dirección de arte: micrografía electrónica en falso color.
// El mundo es gris; el color solo significa contagio, el blanco inmunidad y el negro muerte.
const Escena = (() => {
  const RAD = Math.PI / 180, W = MUNDO, NR = W.regiones.length;
  const COLORES = ['#ff6b4a', '#ffd23f', '#2fd6c3', '#b79bff']; // una por cepa; además cambia la forma del punto
  const aRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');

  const FIJA = new URL('virus.webp', document.currentScript.src).href; // el virus quieto, para cuando no hay WebGL

  // Si el navegador pierde la gráfica y no la devuelve, ese lienzo ya no sirve: se cambia por otro igual hasta que uno funcione.
  function revivir(lienzo, perdido, cambiar) {
    lienzo.addEventListener('webglcontextlost', ev => {
      ev.preventDefault();
      setTimeout(function otra() { if (perdido() && (document.hidden || !cambiar())) setTimeout(otra, 4000); }, 1500);
    });
  }

  const COMUN = `#version 300 es
precision highp float;
uniform vec2 uRes, uCen, uCam; uniform float uRad, uEsc, uPlano, uSub, uT;
const float PI=3.14159265359;
vec3 esfera(vec2 g){float d=g.x-uCam.x,c=cos(g.y),s=sin(g.y),c0=cos(uCam.y),s0=sin(uCam.y);
  return vec3(c*sin(d),c0*s-s0*c*cos(d),s0*s+c0*c*cos(d));}
vec2 plano(vec2 g,float medio){ // proyección Equal Earth: conserva áreas, así los puntos siguen repartidos por igual
  float l=mod(medio-uCam.x+PI,2.*PI)-PI+g.x-medio,t=asin(.8660254*sin(g.y)),a=t*t,b=a*a*a;
  return vec2(3.4641016*l*cos(t)/(3.*(.034164*b*a+.006251*b-.243318*a+1.340264)),t*(1.340264-.081106*a+b*(.000893+.003796*a)));}
vec4 lugar(vec2 g,float medio,float alto,out float z){
  vec3 e=esfera(g);z=mix(e.z,1.,uPlano);
  vec2 p=mix(e.xy*uRad*(1.+alto),plano(g,medio)*uEsc+vec2(0.,alto*uEsc*.9-uSub),uPlano);
  return vec4((uCen+p)/uRes*2.-1.,0.,1.);}
`;
  const RUIDO = `
float azar(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ruido(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(azar(i),azar(i+vec3(1,0,0)),f.x),mix(azar(i+vec3(0,1,0)),azar(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(azar(i+vec3(0,0,1)),azar(i+vec3(1,0,1)),f.x),mix(azar(i+vec3(0,1,1)),azar(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

  const ESFERA_V = `#version 300 es
in vec2 aP;void main(){gl_Position=vec4(aP,0.,1.);}`;
  const ESFERA_F = `#version 300 es
precision highp float;
uniform vec2 uRes,uCen,uCam;uniform float uRad,uPlano,uT,uGrano;out vec4 o;${RUIDO}
void main(){
  vec2 p=gl_FragCoord.xy-uCen;float d=length(p)/uRad;
  float g=mix(.17,.055,smoothstep(.1,1.15,length(p)/length(uRes)*1.7)); // fondo del portamuestras
  if(d<1.){
    vec3 n=vec3(p/uRad,sqrt(1.-d*d));
    float c0=cos(uCam.y),s0=sin(uCam.y);vec3 q=vec3(n.x,c0*n.y+s0*n.z,c0*n.z-s0*n.y);
    float cl=cos(uCam.x),sl=sin(uCam.x);q=vec3(cl*q.x+sl*q.z,q.y,cl*q.z-sl*q.x);
    float pliegue=ruido(q*7.)*.55+ruido(q*19.)*.3+ruido(q*46.)*.15;
    float luz=.62+.5*dot(n,normalize(vec3(-.55,.6,.45)));
    float borde=pow(1.-n.z,2.4);                                        // en el microscopio electrónico brillan los bordes
    float s=(.075+.11*pliegue)*luz+borde*(.42+.35*pliegue);
    g=mix(mix(s,g,smoothstep(.992,1.,d)),g,uPlano);
  }else g+=exp(-(d-1.)*11.)*.17*(1.-uPlano);
  g+=(azar(vec3(gl_FragCoord.xy,uGrano))-.5)*.04+(azar(vec3(floor(gl_FragCoord.y*.5),3.,uGrano))-.5)*.008;
  o=vec4(vec3(g)*vec3(.98,1.,1.015),1.);}`;

  const LINEA_V = COMUN + `in vec3 aL;out float vA;void main(){float z;gl_Position=lugar(aL.xy,aL.z,0.,z);vA=smoothstep(0.,.35,z);}`;
  const LINEA_F = `#version 300 es
precision highp float;in float vA;uniform vec4 uTinta;out vec4 o;void main(){o=vec4(uTinta.rgb,uTinta.a*vA);}`;

  const PUNTO_V = COMUN + `
in vec2 aG;in vec3 aD;                       // región, orden de contagio 0..1, sorteo 0..1
uniform vec4 uReg[${NR}],uMez[${NR}];uniform vec2 uMar[${NR}];uniform vec3 uCol[4];uniform float uHalo;
out vec4 vC;flat out int vK;
void main(){
  int r=int(aD.x);vec4 e=uReg[r];float z;gl_Position=lugar(aG,aG.x,0.,z);
  float paso=mix(uRad,uEsc,uPlano)*.0251,tam=paso*.64*mix(.62,1.,z);
  float muertos=e.x,inmunes=muertos+e.y,enfermos=inmunes+e.z,q=aD.y,sel=uMar[r].x,caida=uMar[r].y;
  vec3 c=vec3(.5+.32*sel);float a=1.;vK=0;
  if(q<muertos){c=vec3(.015);tam*=.95;}
  else if(q<inmunes){c=vec3(1.);tam*=.8;}
  else if(q<enfermos){
    int k=aD.z<uMez[r].x?0:aD.z<uMez[r].y?1:aD.z<uMez[r].z?2:3;vK=k;c=uCol[k];
    tam*=1.42+.16*sin(uT*2.6+aD.z*39.);
    if(uHalo>.5){tam=paso*5.2;a=.13;}
  }else if(uHalo>.5)a=0.;
  if(uHalo>.5&&q<inmunes)a=0.;
  if(q>=enfermos||q<inmunes)c*=1.-.72*caida;
  tam*=1.+.18*sel;
  vC=vec4(c,a*smoothstep(-.02,.22,z));gl_PointSize=vC.a<=0.?0.:max(tam,1.6);}`;
  const PUNTO_F = `#version 300 es
precision highp float;in vec4 vC;flat in int vK;uniform float uHalo;out vec4 o;
void main(){
  vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;
  if(uHalo>.5){float h=max(0.,1.-length(p));o=vec4(vC.rgb*h*h*vC.a,0.);return;}
  float d=vK==0?length(p):vK==1?max(abs(p.x)*.866+p.y*.5,-p.y)*1.55:vK==2?max(abs(p.x),abs(p.y))*1.12:min(max(abs(p.x)*2.6,abs(p.y)),max(abs(p.y)*2.6,abs(p.x)));
  float a=smoothstep(1.,.72,d);if(a<=0.)discard;
  float grano=.74+.3*dot(p,vec2(-.6,.6))+.3*smoothstep(.35,.95,length(p)); // cada punto es un gránulo con borde brillante
  o=vec4(vC.rgb*grano,a*vC.a);}`;

  const ARCO_V = COMUN + `
in vec4 aA;in vec4 aB;                       // lon, lat, altura, avance 0..1 | color, inicio (<0 = fijo)
out vec4 vC;
void main(){
  float z;gl_Position=lugar(aA.xy,aA.x,aA.z,z);
  float s=(uT-aB.w)/1.5,cabeza=aB.w<0.?.42:smoothstep(.34,0.,s*1.25-aA.w)*step(aA.w,s*1.25);
  vC=vec4(aB.xyz,cabeza*smoothstep(-.35,.1,z+aA.z));
  gl_PointSize=mix(uRad,uEsc,uPlano)*(aB.w<0.?.0085:.021)*(.5+.5*cabeza)+1.;}`;
  const ARCO_F = `#version 300 es
precision highp float;in vec4 vC;out vec4 o;void main(){float d=length(gl_PointCoord*2.-1.);o=vec4(vC.rgb,vC.a*smoothstep(1.,.5,d));}`;

  function programa(gl, v, f) {
    const p = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, a = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n); }
    return { p, u, a };
  }
  function malla(gl, prog, datos, campos, modo = gl.STATIC_DRAW) { // campos: [nombre, componentes]
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), paso = campos.reduce((s, c) => s + c[1], 0);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, datos, modo);
    let o = 0;
    for (const [n, c] of campos) { gl.enableVertexAttribArray(prog.a[n]); gl.vertexAttribPointer(prog.a[n], c, gl.FLOAT, false, paso * 4, o * 4); o += c; }
    return { vao, buf, n: datos.length / paso, paso };
  }

  // ---------- Globo ----------
  function globo(lienzo, ventana) {
    const contexto = l => l.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    let gl = contexto(lienzo);
    const cam = { lon: -0.4, lat: 0.32, zoom: 1, plano: 0 }, meta = { ...cam };
    const uReg = new Float32Array(NR * 4), uMez = new Float32Array(NR * 4), uMar = new Float32Array(NR * 2);
    let ini = null, fin = null, tAnim = -9, durAnim = 1, arcos = [], sel = -1, giro = false, alDibujar = () => {}, g = {};
    const ahora = () => performance.now() / 1000;

    const crear = () => {
      const pEsf = programa(gl, ESFERA_V, ESFERA_F), pLin = programa(gl, LINEA_V, LINEA_F), pPun = programa(gl, PUNTO_V, PUNTO_F), pArc = programa(gl, ARCO_V, ARCO_F);
      const seg = lineas => {
        const v = [];
        for (const l of lineas) for (let i = 2; i < l.length; i += 2) {
          const m = (l[i - 2] + l[i]) / 20 * RAD;
          v.push(l[i - 2] / 10 * RAD, l[i - 1] / 10 * RAD, m, l[i] / 10 * RAD, l[i + 1] / 10 * RAD, m);
        }
        return new Float32Array(v);
      };
      const pts = [];
      W.regiones.forEach((r, i) => { const n = r.puntos.length / 2; for (let j = 0; j < n; j++) pts.push(r.puntos[2 * j] / 10 * RAD, r.puntos[2 * j + 1] / 10 * RAD, i, (j + 0.5) / n, (j * 0.61803399 + i * 0.37) % 1); });
      return {
        pEsf, pLin, pPun, pArc,
        esf: malla(gl, pEsf, new Float32Array([-1, -1, 3, -1, -1, 3]), [['aP', 2]]),
        costa: malla(gl, pLin, seg(W.costa), [['aL', 3]]), frontera: malla(gl, pLin, seg(W.frontera), [['aL', 3]]),
        pts: malla(gl, pPun, new Float32Array(pts), [['aG', 2], ['aD', 3]]),
        arc: malla(gl, pArc, new Float32Array(8), [['aA', 4], ['aB', 4]], gl.DYNAMIC_DRAW),
      };
    };
    let G = gl && crear();
    const rehacer = () => { G = crear(); subirArcos(); };
    function cambiar() {
      const otro = lienzo.cloneNode(), c = contexto(otro); if (!c) return false;
      lienzo.replaceWith(otro); lienzo = otro; gl = c; rehacer(); escuchar(); return true;
    }

    function medir() {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = lienzo.clientWidth, h = lienzo.clientHeight, v = ventana.getBoundingClientRect(), b = lienzo.getBoundingClientRect();
      if (lienzo.width !== Math.round(w * dpr) || lienzo.height !== Math.round(h * dpr)) { lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr); }
      const cx = v.left - b.left + v.width / 2, cy = v.top - b.top + v.height / 2;
      const rad = Math.min(v.width, v.height) * 0.465 * cam.zoom, esc = Math.min(v.width / 5.05, v.height / 2.75) * cam.zoom;
      const f = Math.asin(0.8660254 * Math.sin(cam.lat)), sub = f * 1.34 * esc * Math.min(1, Math.max(0, cam.zoom - 1) * 1.6);
      g = { dpr, w, h, cx, cy, rad, esc, sub };
    }

    // Mismas cuentas que el sombreador, para colocar los botones de las regiones.
    function proyectar(lon, lat, alto = 0) {
      const d = lon - cam.lon, c = Math.cos(lat), s = Math.sin(lat), c0 = Math.cos(cam.lat), s0 = Math.sin(cam.lat);
      const z = s0 * s + c0 * c * Math.cos(d), ex = c * Math.sin(d) * g.rad, ey = (c0 * s - s0 * c * Math.cos(d)) * g.rad, sube = 1 + alto;
      const l = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, t = Math.asin(0.8660254 * s), a = t * t, b = a * a * a;
      const px = 3.4641016 * l * Math.cos(t) / (3 * (0.034164 * b * a + 0.006251 * b - 0.243318 * a + 1.340264)) * g.esc, py = t * (1.340264 - 0.081106 * a + b * (0.000893 + 0.003796 * a)) * g.esc - g.sub;
      const m = cam.plano;
      return { x: g.cx + ex * sube * (1 - m) + px * m, y: g.cy - ey * sube * (1 - m) - (py + alto * g.esc * 0.9) * m, z: z * (1 - m) + m };
    }
    function regionEn(x, y) { // la del punto de tierra más cercano, con margen para dedos
      let mejor = -1, dist = (matchMedia('(pointer: coarse)').matches ? 30 : 18) ** 2;
      W.regiones.forEach((r, i) => { for (let j = 0; j < r.puntos.length; j += 2) { const p = proyectar(r.puntos[j] / 10 * RAD, r.puntos[j + 1] / 10 * RAD); if (p.z < 0.05) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < dist) { dist = d; mejor = i; } } });
      return mejor;
    }

    const foto = e => e.reg.map((r, i) => {
      const n = W.regiones[i].puntos.length / 2, t = Motor.suma(r.inf), v = t > 0 ? Math.max(t, 1.6 / n) : 0; // un foco siempre enciende al menos un punto
      let a = 0; const mez = [0, 1, 2, 3].map(k => a += t > 0 ? (r.inf[k] || 0) / t : 0);
      return { reg: [Math.min(r.m, 1 - v), Math.min(r.inm, 1 - v - Math.min(r.m, 1 - v)), v, 0], mez, caida: r.caida >= 0 ? 1 : 0 };
    });
    function mostrar(e, segundos = 0) { ini = fin || foto(e); fin = foto(e); tAnim = ahora(); durAnim = quieto.matches ? 0.001 : Math.max(0.001, segundos); }
    function actualizarRegiones(t) {
      if (!fin) return;
      let m = Math.min(1, (t - tAnim) / durAnim); m = m * m * (3 - 2 * m);
      for (let i = 0; i < NR; i++) {
        for (let j = 0; j < 4; j++) { uReg[i * 4 + j] = ini[i].reg[j] + (fin[i].reg[j] - ini[i].reg[j]) * m; uMez[i * 4 + j] = (fin[i].reg[2] > 0 ? fin : ini)[i].mez[j]; }
        uMar[i * 2] += ((i === sel ? 1 : 0) - uMar[i * 2]) * 0.25; uMar[i * 2 + 1] = ini[i].caida + (fin[i].caida - ini[i].caida) * m;
      }
    }

    function arco(a, b, color, t0) { // círculo máximo elevado, como hilera de puntos
      const v = (p => [Math.cos(p[1] * RAD) * Math.cos(p[0] * RAD), Math.cos(p[1] * RAD) * Math.sin(p[0] * RAD), Math.sin(p[1] * RAD)]);
      const A = v(a), B = v(b), w = Math.acos(Math.min(1, Math.max(-1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))) || 1e-4, n = Math.round(24 + w * 60), d = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w), x = [0, 1, 2].map(j => A[j] * p + B[j] * q);
        d.push(Math.atan2(x[1], x[0]), Math.atan2(x[2], Math.hypot(x[0], x[1])), Math.sin(Math.PI * t) * Math.min(0.32, w * 0.2), t, ...color, t0);
      }
      return { t0, d };
    }
    function subirArcos() {
      if (!gl) return;
      gl.bindVertexArray(G.arc.vao); gl.bindBuffer(gl.ARRAY_BUFFER, G.arc.buf);
      const d = new Float32Array(arcos.flatMap(a => a.d)); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); G.arc.n = d.length / 8;
    }
    function viaje(a, b, k, retraso = 0) { if (quieto.matches) return; arcos.push(arco(W.regiones[a].foco, W.regiones[b].foco, aRGB(COLORES[k]), ahora() + retraso)); subirArcos(); }
    function seleccionar(r) {
      sel = r; arcos = arcos.filter(a => a.t0 >= 0);
      if (r >= 0) for (const v of Motor.vecinos[r]) arcos.push(arco(W.regiones[r].foco, W.regiones[v.r].foco, [0.92, 0.94, 0.96], -1));
      subirArcos();
    }

    const corta = d => ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    function mirar(lon, lat) { meta.lon = cam.lon + corta(lon * RAD - cam.lon); meta.lat = Math.max(-1, Math.min(1, lat * RAD * 0.85)); giro = false; }

    let ultimo = 0;
    function cuadro() {
      requestAnimationFrame(cuadro);
      const t = ahora(), dt = Math.min(0.1, t - ultimo); ultimo = t;
      if (document.hidden) return;
      if (giro && !quieto.matches) meta.lon += dt * 0.07;
      const v = quieto.matches ? 1 : 1 - Math.exp(-dt * 7);
      cam.lon += (meta.lon - cam.lon) * v; cam.lat += (meta.lat - cam.lat) * v; cam.zoom += (meta.zoom - cam.zoom) * v; cam.plano += (meta.plano - cam.plano) * (quieto.matches ? 1 : 1 - Math.exp(-dt * 4.5));
      if (Math.abs(meta.plano - cam.plano) < 0.002) cam.plano = meta.plano;
      medir(); actualizarRegiones(t);
      if (gl && !gl.isContextLost()) pintar(t);
      alDibujar();
    }
    function pintar(t) {
      gl.viewport(0, 0, lienzo.width, lienzo.height);
      const tiempo = quieto.matches ? 0 : t;
      const usar = p => {
        gl.useProgram(p.p); const u = p.u, d = g.dpr;
        gl.uniform2f(u.uRes, lienzo.width, lienzo.height); gl.uniform2f(u.uCen, g.cx * d, lienzo.height - g.cy * d); gl.uniform2f(u.uCam, cam.lon, cam.lat);
        gl.uniform1f(u.uRad, g.rad * d); gl.uniform1f(u.uEsc, g.esc * d); gl.uniform1f(u.uPlano, cam.plano); gl.uniform1f(u.uSub, g.sub * d); gl.uniform1f(u.uT, p === G.pArc ? t : tiempo);
        return u;
      };
      const dibujar = (m, modo) => { gl.bindVertexArray(m.vao); gl.drawArrays(modo, 0, m.n); };
      gl.disable(gl.BLEND);
      let u = usar(G.pEsf); gl.uniform1f(u.uGrano, quieto.matches ? 1 : Math.floor(t * 12) % 64); dibujar(G.esf, gl.TRIANGLES);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      u = usar(G.pLin); gl.uniform4f(u.uTinta, 0.78, 0.8, 0.82, 0.42); dibujar(G.costa, gl.LINES); gl.uniform4f(u.uTinta, 0.95, 0.96, 0.98, 0.34); dibujar(G.frontera, gl.LINES);
      u = usar(G.pPun); gl.uniform4fv(u.uReg, uReg); gl.uniform4fv(u.uMez, uMez); gl.uniform2fv(u.uMar, uMar); gl.uniform3fv(u.uCol, COLORES.flatMap(aRGB));
      gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(u.uHalo, 1); dibujar(G.pts, gl.POINTS);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uHalo, 0); dibujar(G.pts, gl.POINTS);
      const vivos = arcos.filter(a => a.t0 < 0 || t - a.t0 < 3); if (vivos.length !== arcos.length) { arcos = vivos; subirArcos(); }
      if (arcos.length) { usar(G.pArc); dibujar(G.arc, gl.POINTS); }
    }

    // Arrastrar gira, la rueda o el pellizco acercan, un toque selecciona.
    const dedos = new Map(); let movido = 0, pellizco = 0, alTocar = () => {};
    const soltar = ev => { if (!dedos.delete(ev.pointerId)) return; if (ev.type === 'pointerup' && movido < 8 && !dedos.size) { const b = lienzo.getBoundingClientRect(), r = regionEn(ev.clientX - b.left, ev.clientY - b.top); alTocar(r); } };
    const acercar = f => { meta.zoom = Math.max(1, Math.min(4, meta.zoom * f)); };
    function escuchar() {
      revivir(lienzo, () => gl.isContextLost(), cambiar); lienzo.addEventListener('webglcontextrestored', rehacer);
      lienzo.addEventListener('pointerdown', ev => { dedos.set(ev.pointerId, [ev.clientX, ev.clientY]); movido = 0; pellizco = 0; lienzo.setPointerCapture(ev.pointerId); giro = false; });
      lienzo.addEventListener('pointermove', ev => {
        const p = dedos.get(ev.pointerId); if (!p) return;
        const dx = ev.clientX - p[0], dy = ev.clientY - p[1]; dedos.set(ev.pointerId, [ev.clientX, ev.clientY]); movido += Math.abs(dx) + Math.abs(dy);
        if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pellizco) acercar(d / pellizco); pellizco = d; return; }
        const e = cam.plano > 0.5 ? g.esc : g.rad; meta.lon -= dx / e; meta.lat = Math.max(-1.3, Math.min(1.3, meta.lat + dy / e));
      });
      lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', soltar);
      lienzo.addEventListener('wheel', ev => { ev.preventDefault(); acercar(Math.exp(-ev.deltaY * 0.0012)); }, { passive: false });
    }
    escuchar();

    medir(); requestAnimationFrame(cuadro);
    return {
      hayGL: !!gl, punto: (lon, lat, alto) => proyectar(lon * RAD, lat * RAD, alto), proyectar: r => proyectar(W.regiones[r].centro[0] * RAD, W.regiones[r].centro[1] * RAD), mostrar, seleccionar, viaje, mirar, acercar, ventana: v => { ventana = v; },
      plano: v => { meta.plano = v ? 1 : 0; if (v) meta.zoom = Math.min(meta.zoom, 1.6); }, girar: v => { giro = v; }, km: px => px / g.rad * 6371,
      set alDibujar(f) { alDibujar = f; }, set alTocar(f) { alTocar = f; },
    };
  }

  // ---------- Virus ----------
  // Un modelo de triángulos: cualquier gráfica lo dibuja bien y cuesta poco. Su forma sale del genoma: más contagio = más espículas, más letalidad = más agresivo, más sigilo = membrana lisa.
  // El cuerpo guarda su relieve en aK (altura y pendiente); cada espícula, su perfil: aK = tamaño (1, 2, 3), recorrido de la base a la punta, ángulo y fase.
  const VIRUS_V = `#version 300 es
precision highp float;in vec3 aD;in vec4 aK;in float aE;uniform mat3 uRot;uniform vec3 uGiro;uniform vec2 uAsp;uniform float uT,uC,uS,uL;centroid out vec3 vN,vV,vO;centroid out vec2 vM;
vec2 perfil(float s,float largo,float bola){ // radio y altura
  float punta=mix(.022,.006,uL),a0=asin(min(.95,punta/bola));
  if(s<.5){float t=s*2.,h=mix(-.09,largo-bola*cos(a0),t);return vec2(mix(.034,punta,t)+.055*exp(-max(h+.015,0.)*34.),h);}
  float a=mix(a0,3.14159,s*2.-1.);return vec2(bola*sin(a),largo-bola*cos(a));}
void main(){
  float r=.56+.012*sin(uT*1.3),relieve=mix(.06,.16,uL)*(1.-.6*uS);vec3 x,n;
  if(aE<.5){x=aD*(r+(aK.x-.5)*relieve+.007*sin(aD.y*7.+uT*1.1)*sin(aD.x*6.-uT*.8));n=normalize(aD-relieve/r*aK.yzw);vM=vec2(0.,.5+.9*(aK.x-.5));}
  else{
    float k=aK.x<1.5?1.:aK.x<2.5?.9*smoothstep(.12,.4,uC):.7*smoothstep(.5,.85,uC);
    float largo=(.17+.17*uC)*k,bola=max(.004,(.052+.022*uC)*(1.-.55*uL)*k),s=aK.y;
    vec2 p=perfil(s,largo,bola),d=perfil(min(s+.01,1.),largo,bola)-perfil(max(s-.01,0.),largo,bola);
    vec3 u=normalize(abs(aD.y)<.9?cross(aD,vec3(0.,1.,0.)):cross(aD,vec3(1.,0.,0.))),w=cross(aD,u),lado=u*cos(aK.z)+w*sin(aK.z);
    float cabeza=smoothstep(.5,.7,s)*(1.-smoothstep(.85,1.,s)),dobla=max(p.y,0.);dobla*=dobla;
    x=aD*(r+p.y)+lado*p.x*(1.+.2*cabeza*cos(3.*aK.z));
    x+=dobla*(.55*(u*sin(uT*1.7+aK.w)+w*cos(uT*1.3+aK.w*2.))-1.6*cross(uGiro,aD)); // se mecen, y al girarlo se quedan atrás
    n=normalize(lado*d.y-aD*d.x+lado*1e-5);if(k<.02)x=aD*.4;
    vM=vec2(smoothstep(-.01,.07,p.y),smoothstep(-.03,.1,p.y));}
  vO=x;vN=uRot*n;x=uRot*x;vV=vec3(0.,0.,3.1)-x;float z=3.1-x.z;
  gl_Position=vec4(x.xy*2.96*uAsp,(z-3.1)*.6*z,z);}`;
  const VIRUS_F = `#version 300 es
precision highp float;centroid in vec3 vN,vV,vO;centroid in vec2 vM;uniform mat3 uRot;uniform vec3 uCol;uniform float uS,uGrano;out vec4 o;${RUIDO}
void main(){
  vec3 q=vO*30.;float a=ruido(q);vec3 g=vec3(ruido(q+vec3(.35,0.,0.)),ruido(q+vec3(0.,.35,0.)),ruido(q+vec3(0.,0.,.35)))-a;
  vec3 n=normalize(normalize(vN)-uRot*g*mix(.95*(1.-.7*uS),.3,vM.x)),v=normalize(vV),l=normalize(vec3(-.5,.75,.6));
  float borde=pow(1.-max(0.,dot(n,v)),2.),luz=.5+.5*dot(n,l),brillo=pow(max(0.,dot(n,normalize(l+v))),38.);
  float gris=(.13+.62*luz*luz)*mix(.5,1.,clamp(vM.y,0.,1.))+borde*.6;
  vec3 carne=mix(vec3(.5),uCol,.66)*.78,espiga=mix(vec3(1.),uCol,.94);
  vec3 c=gris*mix(carne,espiga,vM.x)*(.86+.28*a)*1.36+brillo*mix(.2,.34,vM.x);
  o=vec4(c+(azar(vec3(gl_FragCoord.xy,uGrano))-.5)*.06,1.);}`;
  const HALO_F = `#version 300 es
precision highp float;uniform vec2 uRes;uniform float uS;uniform vec3 uCol;out vec4 o;
void main(){float d=length((gl_FragCoord.xy*2.-uRes)/min(uRes.x,uRes.y)),h=exp(-max(d-.58,0.)*mix(5.5,3.5,uS))*(.2+.3*uS)*smoothstep(1.,.7,d);o=vec4(mix(vec3(.8),uCol,.6)*h,h);}`;

  let modelo = null; // se calcula una vez, aunque cambie el lienzo
  function modeloVirus() {
    if (modelo) return modelo;
    const datos = [], caras = [], F = (1 + Math.sqrt(5)) / 2, uno = v => { const d = Math.hypot(...v); return v.map(x => x / d); };
    const azar = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const ruido = (x, y, z) => { const i = [x, y, z].map(Math.floor), f = [x - i[0], y - i[1], z - i[2]].map(t => t * t * (3 - 2 * t)); let s = 0; for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2; s += azar(i[0] + a, i[1] + b, i[2] + c) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); } return s; };
    const alto = (x, y, z) => 0.7 * ruido(x * 3 + 9, y * 3 + 9, z * 3 + 9) + 0.3 * ruido(x * 7 + 5, y * 7 + 5, z * 7 + 5);
    // Cuerpo: un icosaedro cuyas caras se parten en cuatro, cuatro veces.
    const v = [[-1, F, 0], [1, F, 0], [-1, -F, 0], [1, -F, 0], [0, -1, F], [0, 1, F], [0, -1, -F], [0, 1, -F], [F, 0, -1], [F, 0, 1], [-F, 0, -1], [-F, 0, 1]].map(uno);
    let t = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const doce = v.slice(), veinte = t.map(([a, b, c]) => uno(v[a].map((x, i) => x + v[b][i] + v[c][i]))), treinta = []; // vértices, caras y aristas: donde nacen las espículas
    for (let nivel = 0; nivel < 4; nivel++) {
      const medios = new Map(), medio = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (!medios.has(k)) { medios.set(k, v.length); v.push(uno(v[a].map((x, i) => x + v[b][i]))); } return medios.get(k); };
      t = t.flatMap(([a, b, c]) => { const x = medio(a, b), y = medio(b, c), z = medio(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
      if (!nivel) treinta.push(...v.slice(12));
    }
    for (const d of v) {
      const [x, y, z] = d, e = 0.02, g = [alto(x + e, y, z) - alto(x - e, y, z), alto(x, y + e, z) - alto(x, y - e, z), alto(x, y, z + e) - alto(x, y, z - e)].map(s => s / (2 * e)), hacia = g[0] * x + g[1] * y + g[2] * z;
      datos.push(...d, alto(x, y, z), ...g.map((s, i) => s - hacia * d[i]), 0);
    }
    for (const c of t) caras.push(...c);
    const PASOS = 12, LADOS = 9;
    [veinte, doce, treinta].forEach((ejes, k) => ejes.forEach((d, j) => {
      const base = datos.length / 8;
      for (let i = 0; i <= PASOS; i++) for (let l = 0; l <= LADOS; l++) datos.push(...d, k + 1, i / PASOS, l / LADOS * 2 * Math.PI, j * 2.4 + k, 1);
      for (let i = 0; i < PASOS; i++) for (let l = 0; l < LADOS; l++) { const a = base + i * (LADOS + 1) + l, b = a + LADOS + 1; caras.push(a, b, a + 1, a + 1, b, b + 1); }
    }));
    return modelo = { datos: new Float32Array(datos), caras: new Uint16Array(caras) };
  }

  function virus(lienzo) {
    const contexto = l => l.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    const fija = si => { lienzo.style.background = si ? `url("${FIJA}") center / contain no-repeat` : ''; }; // shortcut: siempre coral y con la misma forma; si importa, una imagen por cepa
    let gl = contexto(lienzo);
    const v = { c: 0.2, s: 0.2, l: 0.1, col: aRGB(COLORES[0]) }, m = { ...v };
    if (!gl) { fija(true); return { forma() {} }; }
    let G;
    const crear = () => {
      const p = programa(gl, VIRUS_V, VIRUS_F), pHalo = programa(gl, ESFERA_V, HALO_F), { datos, caras } = modeloVirus(), cuerpo = malla(gl, p, datos, [['aD', 3], ['aK', 4], ['aE', 1]]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, caras, gl.STATIC_DRAW);
      G = { p, pHalo, cuerpo, n: caras.length, halo: malla(gl, pHalo, new Float32Array([-1, -1, 3, -1, -1, 3]), [['aP', 2]]) };
    };
    function cambiar() {
      const otro = lienzo.cloneNode(), c = contexto(otro); // un lienzo perdido no enseña ni su fondo: se cambia aunque no haya gráfica
      lienzo.replaceWith(otro); lienzo = otro; fija(!c);
      if (c) { gl = c; crear(); escuchar(); } return !!c;
    }

    // Giro: un cuaternión. Al arrastrar sigue al dedo, al soltar conserva el impulso y poco a poco vuelve a su giro tranquilo.
    let q = [0.2, 0, 0, 0.98], dedo = null, vel = [0, 0], previo = 0, ultimo = 0, lento = 17, tope = 720, cada = 30, movido = 0, desde = 0, prueba = null, ajusta = true;
    function girar(x, y) { // radianes alrededor de los ejes de la pantalla
      const a = Math.hypot(x, y); if (!a) return;
      const s = Math.sin(a / 2) / a, [bx, by, bz, bw] = q, ax = x * s, ay = y * s, aw = Math.cos(a / 2);
      q = [aw * bx + ax * bw + ay * bz, aw * by - ax * bz + ay * bw, aw * bz + ax * by - ay * bx, aw * bw - ax * bx - ay * by]; const d = Math.hypot(...q); q = q.map(c => c / d);
    }
    const matriz = () => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; };
    function escuchar() {
      revivir(lienzo, () => gl.isContextLost(), cambiar); lienzo.addEventListener('webglcontextrestored', crear);
      lienzo.addEventListener('pointerdown', ev => { if (dedo) return; dedo = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; vel = [0, 0]; lienzo.setPointerCapture(ev.pointerId); });
      lienzo.addEventListener('pointermove', ev => {
        if (!dedo || dedo.id !== ev.pointerId) return;
        const e = Math.min(lienzo.clientWidth, lienzo.clientHeight) * 0.36, x = (ev.clientY - dedo.y) / e, y = (ev.clientX - dedo.x) / e, dt = Math.max(0.008, (ev.timeStamp - (dedo.t || ev.timeStamp - 16)) / 1000);
        girar(x, y); vel = [0.6 * vel[0] + 0.4 * x / dt, 0.6 * vel[1] + 0.4 * y / dt].map(z => Math.max(-9, Math.min(9, z))); Object.assign(dedo, { x: ev.clientX, y: ev.clientY, t: ev.timeStamp }); movido = performance.now();
      });
      for (const n of ['pointerup', 'pointercancel']) lienzo.addEventListener(n, ev => { if (!dedo || dedo.id !== ev.pointerId) return; dedo = null; if (performance.now() - movido > 90 || quieto.matches) vel = [0, 0]; });
    }
    crear(); escuchar();
    function cuadro(ms) {
      requestAnimationFrame(cuadro);
      if (ms - ultimo < 1000) lento += (Math.min(ms - ultimo, 120) - lento) * 0.06; else desde = ms; ultimo = ms; // más de un segundo es una pestaña que vuelve, no un equipo lento
      if (ms - desde > 2500) { // el mapa manda: si el equipo va justo, el virus usa menos píxeles y se redibuja menos
        desde = ms;
        if (prueba && lento > prueba.lento * 0.92) { ({ tope, cada } = prueba); ajusta = false; } // no era culpa del virus (ahorro de batería, por ejemplo): se queda como estaba
        else if (ajusta && !prueba && lento > 26) { prueba = { tope, cada, lento }; tope = 200; cada = 90; } else { ajusta = ajusta && !prueba; prueba = null; }
      }
      const rapido = dedo || Math.hypot(...vel) > 0.4; // en reposo basta la mitad de los cuadros
      if (document.hidden || !lienzo.clientWidth || ms - previo < (rapido ? cada / 2 - 2 : cada) || gl.isContextLost()) return;
      const dt = Math.min(0.1, (ms - previo) / 1000); previo = ms;
      if (!dedo) { const f = Math.exp(-dt * 1.6); vel = vel.map(x => x * f); const calma = quieto.matches ? 0 : 0.23; girar(vel[0] * dt, (vel[1] + calma) * dt); } else if (ms - movido > 60) vel = [0, 0];
      const ancho = lienzo.clientWidth, alto = lienzo.clientHeight, esc = Math.min(devicePixelRatio || 1, 2, tope / Math.max(ancho, alto)), w = Math.round(ancho * esc), h = Math.round(alto * esc);
      if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
      const paso = 1 - Math.exp(-dt * 3); for (const x of ['c', 's', 'l']) v[x] += (m[x] - v[x]) * paso;
      v.col = v.col.map((x, i) => x + (m.col[i] - x) * paso);
      const t = quieto.matches ? 2 : ms / 1000 % 5400, R = matriz(), lado = Math.min(w, h), W3 = [vel[0], vel[1], 0], enObjeto = [0, 1, 2].map(i => (R[i * 3] * W3[0] + R[i * 3 + 1] * W3[1]) * 0.12);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.useProgram(G.pHalo.p); let u = G.pHalo.u; gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uS, v.s); gl.uniform3fv(u.uCol, v.col); gl.bindVertexArray(G.halo.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST); gl.useProgram(G.p.p); u = G.p.u; gl.uniformMatrix3fv(u.uRot, false, R); gl.uniform3fv(u.uGiro, enObjeto); gl.uniform2f(u.uAsp, lado / w, lado / h);
      gl.uniform1f(u.uT, t); gl.uniform1f(u.uC, v.c); gl.uniform1f(u.uS, v.s); gl.uniform1f(u.uL, v.l); gl.uniform3fv(u.uCol, v.col); gl.uniform1f(u.uGrano, Math.floor(t * 12) % 64);
      gl.bindVertexArray(G.cuerpo.vao); gl.drawElements(gl.TRIANGLES, G.n, gl.UNSIGNED_SHORT, 0);
    }
    requestAnimationFrame(cuadro);
    const n = x => Math.min(1, Math.max(0, x));
    return { forma(genoma, color) { m.c = n((genoma.c + 1) / 11); m.s = n((genoma.s + 2) / 10); m.l = n(genoma.l / 10); m.col = color ? aRGB(color) : [0.75, 0.77, 0.8]; } };
  }

  return { globo, virus, COLORES };
})();
