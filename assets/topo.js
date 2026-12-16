// Topographic contour background (WebGL). The terrain is the real Boise Foothills, from downtown
// up toward Bogus Basin: USGS 3DEP elevation via AWS Terrain Tiles, smoothed and stored in
// assets/boise-foothills.png as 16-bit height (R = high byte, G = low byte).
// Contours drawn in the shader; every fifth line is an index contour. The map drifts very slowly.
// The terrain rises gently under the pointer, and drifts a little as the visitor scrolls.
// Reduce Motion: one still frame. No WebGL: the CSS .bg ground shows instead.
(() => {
  const canvas = document.getElementById('topo');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, alpha: false, premultipliedAlpha: false });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) { canvas.remove(); return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
  const FS = `
  #extension GL_OES_standard_derivatives : enable
  precision highp float;
  uniform vec2 R; uniform float T, S, D; uniform vec3 PA, IN; uniform vec2 M; uniform float MS; uniform sampler2D H; uniform vec2 HS;

  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);
    return mix(mix(h1(i),h1(i+vec2(1,0)),u.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),u.x), u.y); }
  float fbm(vec2 p){ float a=.5, s=0.; mat2 r=mat2(.8,.6,-.6,.8);
    for(int i=0;i<4;i++){ s+=a*noise(p); p=r*p*2.02+11.3; a*=.5; } return s; }

  // 16-bit height with manual bilinear filtering (byte pairs must not be blended directly)
  float hgt(vec2 t){
    vec2 px = t*HS - .5, i = floor(px), f = px - i;
    vec2 a = (i + .5)/HS, b = (i + vec2(1.5,.5))/HS, c = (i + vec2(.5,1.5))/HS, d = (i + 1.5)/HS;
    vec4 A = texture2D(H,a), B = texture2D(H,b), C = texture2D(H,c), E = texture2D(H,d);
    const float K = 255./65536.;
    float ha = A.r*255./256. + A.g*K, hb = B.r*255./256. + B.g*K;
    float hc = C.r*255./256. + C.g*K, he = E.r*255./256. + E.g*K;
    return mix(mix(ha,hb,f.x), mix(hc,he,f.x), f.y);
  }

  void main(){
    vec2 uv = gl_FragCoord.xy / R;
    // cover-fit the map, zoomed in a little so it can wander without showing an edge
    float ar = (R.x/R.y) / (HS.x/HS.y);
    vec2 t = uv - .5;
    t *= ar > 1. ? vec2(1., 1./ar) : vec2(ar, 1.);
    t /= 1.3;
    t += vec2(.5) + vec2(.06*sin(T*.011), .05*cos(T*.008)) + vec2(0., -S);
    t.y = 1. - t.y;
    float h = hgt(clamp(t, 0., 1.));
    vec2 q = vec2(0.);
    uv = gl_FragCoord.xy / R.y;
    // a soft hill under the pointer
    vec2 m = M / R.y;
    float d = length(uv - m);
    h += MS * .07 * exp(-d*d/.035);

    float L = 22.;                                     // contour levels
    float v = h*L;
    float w = fwidth(v);
    float f = abs(fract(v - .5) - .5) / max(w, 1e-4);  // distance to nearest contour, in pixels
    float line = 1. - smoothstep(.35, 1.25, f);
    float major = 1. - step(.5, mod(floor(v + .5), 5.));   // every fifth line
    float a = line * mix(.16, .34, major);

    vec3 col = mix(PA, IN, a * D);                     // paper and ink follow the sun (assets/sky.js)
    col += (h1(gl_FragCoord.xy + fract(T)*91.) - .5) * .012;   // paper grain
    gl_FragColor = vec4(col, 1.);
  }`;

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); gl.useProgram(prog);
  } catch (e) { canvas.remove(); return; }
  const U = n => gl.getUniformLocation(prog, n);
  const uR = U('R'), uT = U('T'), uS = U('S'), uD = U('D'), uM = U('M'), uMS = U('MS'), uPA = U('PA'), uIN = U('IN');

  const uH = U('H'), uHS = U('HS');
  const tex = gl.createTexture(); let texOK = false, HSx = 1, HSy = 1;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const img = new Image();
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    HSx = img.width; HSy = img.height; texOK = true;
    if (reduce) draw(performance.now());
    canvas.classList.add('on');
  };
  img.src = canvas.dataset.src;
  gl.uniform1i(uH, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0);

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(innerWidth * dpr)), h = Math.max(1, Math.floor(innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); return true; }
    return false;
  }

  // pointer: the hill eases toward the cursor and fades when it leaves
  const aim = { x: .5, y: .5, s: 0 }, cur = { x: .5, y: .5, s: 0 };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { aim.x = e.clientX / innerWidth; aim.y = 1 - e.clientY / innerHeight; aim.s = 1; } });
  document.addEventListener('pointerleave', () => { aim.s = 0; });

  let sc = scrollY, scs = scrollY;
  addEventListener('scroll', () => { sc = scrollY; if (reduce && texOK) draw(performance.now()); }, { passive: true });

  const t0 = performance.now(); let last = t0, visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible && !reduce) requestAnimationFrame(frame); });

  function draw(now) {
    const t = (now - t0) / 1000, dt = Math.min((now - last) / 1000, .05); last = now;
    resize();
    const k = 1 - Math.exp(-dt * 2.2);
    cur.x += (aim.x - cur.x) * k; cur.y += (aim.y - cur.y) * k; cur.s += (aim.s - cur.s) * k * .6;
    scs += (sc - scs) * (reduce ? 1 : 1 - Math.exp(-dt * 4));
    const vh = innerHeight || 1;
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, reduce ? 30 : 30 + t);
    gl.uniform1f(uS, scs / vh * .05);                                   // terrain slides slowly as you scroll
    gl.uniform1f(uD, (1 - .45 * Math.min(1, scs / vh)) * (1 - .25 * (1 - ((window.boiseSky || {}).day ?? 1))));   // softer lines after dark                  // lines recede behind the ring
    gl.uniform2f(uM, cur.x * canvas.width, cur.y * canvas.height);
    gl.uniform1f(uMS, reduce ? 0 : cur.s);
    gl.uniform2f(uHS, HSx, HSy);
    const sky = window.boiseSky || { paper: [.914, .910, .894], ink: [.08, .08, .075] };
    gl.uniform3fv(uPA, sky.paper); gl.uniform3fv(uIN, sky.ink);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    place(reduce ? 30 : 30 + t, scs / vh * .05);
  }

  // ---- place names and scale bar follow the same transform as the shader
  const B = { n: 43.745, s: 43.585, w: -116.29, e: -116.05 };
  const MI_W = (B.e - B.w) * Math.cos(43.665 * Math.PI / 180) * 111.32 / 1.609344;   // map width in miles
  const box = document.getElementById('mapLabels'), bar = document.getElementById('scaleBar');
  const marks = box ? [...box.children].map(el => {
    const [lat, lon] = el.dataset.ll.split(',').map(Number);
    return { el, tx: (lon - B.w) / (B.e - B.w), ty: 1 - (B.n - lat) / (B.n - B.s) };
  }) : [];
  let placed = false;
  function place(T, S) {
    if (!texOK) return;
    const W = innerWidth, Hh = innerHeight;
    const ar = (W / Hh) / (HSx / HSy), kx = ar > 1 ? 1 : ar, ky = ar > 1 ? 1 / ar : 1;
    const dx = .06 * Math.sin(T * .011), dy = .05 * Math.cos(T * .008);
    for (const m of marks) {
      const ux = (m.tx - .5 - dx) * 1.3 / kx + .5, uy = (m.ty - .5 - dy + S) * 1.3 / ky + .5;
      m.el.style.transform = `translate(${(ux * W).toFixed(1)}px, ${((1 - uy) * Hh - 9).toFixed(1)}px)`;
    }
    if (bar) {
      bar.style.width = Math.round(W * 1.3 / kx / MI_W) + 'px';   // one mile
    }
    if (!placed && box) { placed = true; box.classList.add('on'); }
  }
  function frame(now) { if (!visible) return; if (texOK) draw(now); requestAnimationFrame(frame); }

  if (reduce) { addEventListener('resize', () => texOK && draw(performance.now())); setInterval(() => texOK && draw(performance.now()), 60000); }
  else requestAnimationFrame(frame);
})();
