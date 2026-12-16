// Topographic contour background (WebGL, procedural, original).
// A slow height field drawn as fine contour lines; every fifth line is an index contour.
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
  uniform vec2 R; uniform float T, S, D; uniform vec2 M; uniform float MS;

  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);
    return mix(mix(h1(i),h1(i+vec2(1,0)),u.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),u.x), u.y); }
  float fbm(vec2 p){ float a=.5, s=0.; mat2 r=mat2(.8,.6,-.6,.8);
    for(int i=0;i<4;i++){ s+=a*noise(p); p=r*p*2.02+11.3; a*=.5; } return s; }

  void main(){
    vec2 uv = gl_FragCoord.xy / R.y;                  // screen-height units
    vec2 p = uv*1.35 + vec2(0., S);                    // S: scroll drift
    // terrain: slow domain-warped fbm, breathing over minutes
    vec2 q = vec2(fbm(p + T*.006), fbm(p + 4.7 - T*.005));
    float h = fbm(p + q*.9 + T*.004);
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
    float a = line * mix(.13, .30, major);

    vec3 bg = vec3(.055,.051,.043);
    vec3 ink = vec3(.925,.894,.839);
    // light pooled near the top centre, darker toward the edges
    vec2 c = gl_FragCoord.xy/R - vec2(.5,.62);
    float glow = exp(-dot(c*vec2(1.,1.4), c*vec2(1.,1.4))*3.2);
    vec3 col = bg + vec3(.035,.032,.027)*glow;
    col = mix(col, ink, a * (.55 + .45*glow) * D);
    col += (h1(gl_FragCoord.xy + fract(T)*91.) - .5) * .018;   // grain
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
  const uR = U('R'), uT = U('T'), uS = U('S'), uD = U('D'), uM = U('M'), uMS = U('MS');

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
  addEventListener('scroll', () => { sc = scrollY; if (reduce) draw(performance.now()); }, { passive: true });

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
    gl.uniform1f(uS, scs / vh * .18);                                   // terrain slides slowly as you scroll
    gl.uniform1f(uD, 1 - .45 * Math.min(1, scs / vh));                  // lines recede behind the ring
    gl.uniform2f(uM, cur.x * canvas.width, cur.y * canvas.height);
    gl.uniform1f(uMS, reduce ? 0 : cur.s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) { if (!visible) return; draw(now); requestAnimationFrame(frame); }

  if (reduce) { addEventListener('resize', () => draw(performance.now())); draw(performance.now()); }
  else requestAnimationFrame(frame);
  requestAnimationFrame(() => canvas.classList.add('on'));
})();
