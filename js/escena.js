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
  // Superficie calculada por píxel. Su forma sale del genoma: más contagio = más espículas, más letalidad = más agresivo, más sigilo = membrana lisa.
  const VIRUS_F = `#version 300 es
precision highp float;uniform vec2 uRes;uniform float uT,uC,uS,uL,uGrano;uniform vec3 uCol;out vec4 o;${RUIDO}
const vec3 pbc=vec3(.525731,0.,.850651),pca=vec3(0.,.356822,.934172);
mat2 giro(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float suave(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// Simetría de icosaedro, como un virus real: lleva cualquier punto a un solo gajo. Sin bucle a propósito: hay gráficas de Android que lo compilan mal y deforman el virus.
float mayor(vec3 a){return max(a.x,max(a.y,a.z));}
vec3 plegar(vec3 p){
  vec3 a=abs(p);
  float v=mayor(.525731*a+.850651*a.zxy),c=max(mayor(.934172*a+.356822*a.zxy),.577350*(a.x+a.y+a.z)),z=max(mayor(a),mayor(.5*a+.809017*a.yzx+.309017*a.zxy));
  return vec3((v-.850651*z)/.525731,(c-.934172*z)/.356822,z);} // vértice, cara y arista más cercanos
float espicula(vec3 p,vec3 d,float r,float largo,float bola){
  float h=dot(p,d),x=clamp(h,r-.05,r+largo),t=(x-r)/max(largo,.01);
  float tallo=length(p-d*x)-mix(.034,mix(.022,.006,uL),t);
  float punta=length((p-d*(r+largo))*vec3(1.,1.,1.))-bola*(1.-.55*uL);
  return suave(tallo,punta,.05);}
vec2 mapa(vec3 p){
  float r=.56+.012*sin(uT*1.3),q=ruido(p*5.+uT*.12);
  vec3 f=plegar(p);
  float cuerpo=length(p)-r-(q-.5)*mix(.05,.15,uL)*(1.-.6*uS)-.022*(1.-uS)*sin(24.*f.x)*sin(24.*f.y);
  float l=.17+.17*uC,b=.052+.022*uC,e=espicula(f,pca,r,l,b);
  if(uC>.12)e=min(e,espicula(f,pbc,r,l*smoothstep(.12,.4,uC)*.9,b*.9*smoothstep(.12,.3,uC)));
  if(uC>.5)e=min(e,espicula(f,vec3(0.,0.,1.),r,l*smoothstep(.5,.85,uC)*.7,b*.7));
  float d=suave(cuerpo,e,.07);return vec2(d,smoothstep(-.02,.06,cuerpo-e));}
void main(){
  vec2 p=(gl_FragCoord.xy*2.-uRes)/min(uRes.x,uRes.y);
  vec3 ro=vec3(0.,0.,3.1),rd=normalize(vec3(p*.98,-2.9));
  mat2 a=giro(uT*.23),b=giro(.35+sin(uT*.17)*.25);
  float t=1.9,cerca=9.,pixel=2.4/min(uRes.x,uRes.y);vec2 m;vec3 q,x;
  for(int i=0;i<72;i++){x=ro+rd*t;x.yz=b*x.yz;x.xz=a*x.xz;vec2 y=mapa(x);if(y.x<cerca){cerca=y.x;q=x;m=y;}if(y.x<.0016)break;t+=y.x*.78;if(t>4.4)break;}
  float h=exp(-max(cerca,0.)*mix(13.,5.5,uS))*(.16+.3*uS),alfa=h;vec3 col=mix(vec3(.8),uCol,.55)*h;
  if(cerca<pixel){ // los rayos que pasan rozando suavizan el contorno
    vec2 e=vec2(.0025,0.);
    vec3 n=normalize(vec3(mapa(q+e.xyy).x-mapa(q-e.xyy).x,mapa(q+e.yxy).x-mapa(q-e.yxy).x,mapa(q+e.yyx).x-mapa(q-e.yyx).x));
    vec3 v=-rd;v.yz=b*v.yz;v.xz=a*v.xz;vec3 lz=normalize(vec3(-.5,.75,.6));lz.yz=b*lz.yz;lz.xz=a*lz.xz;
    float borde=pow(1.-max(0.,dot(n,v)),1.7),luz=.5+.5*dot(n,lz),oc=clamp(mapa(q+n*.11).x/.11,0.,1.);
    float gris=(.16+.5*luz)*(.35+.65*oc)+borde*.62;gris*=.9+.2*ruido(q*38.);
    vec3 carne=mix(vec3(.5),uCol,.62)*.8,espiga=mix(vec3(1.),uCol,.94);
    float cubre=1.-smoothstep(.0016,pixel,cerca);
    col=mix(col,gris*mix(carne,espiga,m.y)*1.32,cubre);alfa=mix(alfa,1.,cubre);
  }
  col+=(azar(vec3(gl_FragCoord.xy,uGrano))-.5)*.07*alfa;
  o=vec4(col,alfa);}`;

  // Silueta correcta de 32x32 con genoma y momento fijos. Si esta gráfica dibuja otra cosa, se enseña la imagen quieta. Al cambiar VIRUS_F hay que rehacerla: la que sale queda en data-silueta del lienzo.
  const SILUETA = '0000000000000000000381000003c1000073c1000072c10000ffc0200eeff0700eeff37008ffff5000fffff089fffff0cffffff08fffff300cffff338dfffff7cfffff338dffff300cffff700cfffff00ffffff18fffffc08fffff100deff7700c8ff370008bf1000083c30000c1c30000c1c30000c100000000000000000000';
  function dibujaBien(gl, p, tri) {
    const n = 32, u = p.u, px = new Uint8Array(n * n * 4); let mal = 0, sale = '';
    gl.canvas.width = gl.canvas.height = n; gl.viewport(0, 0, n, n); gl.useProgram(p.p); gl.uniform2f(u.uRes, n, n); gl.uniform1f(u.uT, 2); gl.uniform1f(u.uGrano, 0);
    gl.uniform1f(u.uC, 0.6); gl.uniform1f(u.uS, 0.2); gl.uniform1f(u.uL, 0.1); gl.uniform3f(u.uCol, 1, 1, 1);
    gl.bindVertexArray(tri.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < n * n / 4; i++) { let q = 0; for (let j = 0; j < 4; j++) { const si = px[(i * 4 + j) * 4 + 3] > 180 ? 1 : 0; q |= si << j; mal += si !== (parseInt(SILUETA[i], 16) >> j & 1); } sale += q.toString(16); }
    gl.canvas.dataset.silueta = mal ? `${mal} ${sale}` : 'igual';
    return mal < 20 || gl.isContextLost(); // entre gráficas sanas cambian unos pocos del borde; perdida no es lo mismo que rota
  }

  function virus(lienzo) {
    const contexto = l => l.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    const fija = si => { lienzo.style.background = si ? `url("${FIJA}") center / contain no-repeat` : ''; }; // shortcut: siempre coral y con la misma forma; si importa, una imagen por cepa
    let gl = contexto(lienzo);
    const v = { c: 0.2, s: 0.2, l: 0.1, col: aRGB(COLORES[0]) }, m = { ...v };
    if (!gl) { fija(true); return { forma() {} }; }
    let p, tri;
    let roto = false;
    const crear = () => {
      p = programa(gl, ESFERA_V, VIRUS_F); tri = malla(gl, p, new Float32Array([-1, -1, 3, -1, -1, 3]), [['aP', 2]]);
      if (dibujaBien(gl, p, tri)) return;
      roto = true; const otro = lienzo.cloneNode(); lienzo.replaceWith(otro); lienzo = otro; fija(true);
    };
    function cambiar() {
      const otro = lienzo.cloneNode(), c = contexto(otro); // un lienzo perdido no enseña ni su fondo: se cambia aunque no haya gráfica
      lienzo.replaceWith(otro); lienzo = otro; fija(!c);
      if (c) { gl = c; crear(); if (!roto) escuchar(); } return !!c;
    }
    function escuchar() { revivir(lienzo, () => gl.isContextLost(), cambiar); lienzo.addEventListener('webglcontextrestored', crear); }
    crear(); if (roto) return { forma() {} };
    escuchar();
    let previo = 0, ultimo = 0, lento = 17, tope = 460;
    function cuadro(ms) {
      if (roto) return;
      requestAnimationFrame(cuadro);
      if (ms - ultimo < 1000) lento += (ms - ultimo - lento) * 0.08; ultimo = ms; // más de un segundo es una pestaña que vuelve, no un equipo lento
      if (lento > 45 && tope > 180) { tope *= 0.75; lento = 17; } // dibuja menos píxeles: forzar una gráfica floja acaba en que el navegador la corta
      if (document.hidden || !lienzo.clientWidth || ms - previo < 30 || gl.isContextLost()) return;
      previo = ms;
      const lado = Math.min(Math.round(tope), Math.round(lienzo.clientWidth * Math.min(devicePixelRatio || 1, 1.5))), alto = Math.round(lado * lienzo.clientHeight / lienzo.clientWidth);
      if (lienzo.width !== lado || lienzo.height !== alto) { lienzo.width = lado; lienzo.height = alto; }
      for (const x of ['c', 's', 'l']) v[x] += (m[x] - v[x]) * 0.09;
      v.col = v.col.map((x, i) => x + (m.col[i] - x) * 0.12);
      const u = p.u, t = quieto.matches ? 2 : ms / 1000;
      gl.viewport(0, 0, lado, alto); gl.useProgram(p.p); gl.uniform2f(u.uRes, lado, alto); gl.uniform1f(u.uT, t % 5400); gl.uniform1f(u.uGrano, Math.floor(t * 12) % 64);
      gl.uniform1f(u.uC, v.c); gl.uniform1f(u.uS, v.s); gl.uniform1f(u.uL, v.l); gl.uniform3fv(u.uCol, v.col);
      gl.bindVertexArray(tri.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(cuadro);
    const n = x => Math.min(1, Math.max(0, x));
    return { forma(genoma, color) { m.c = n((genoma.c + 1) / 11); m.s = n((genoma.s + 2) / 10); m.l = n(genoma.l / 10); m.col = color ? aRGB(color) : [0.75, 0.77, 0.8]; } };
  }

  return { globo, virus, COLORES };
})();
