// "Selected work": each .work section holds a ring of panels that turns on its own while it is on screen,
// and by hand (drag, swipe, buttons, arrow keys). The page is never pinned: scrolling goes straight past. Two rings of five: Advisory, then Speaking and media.
// Panels facing away fall out of focus (depth of field). Reduce Motion gets a plain grid.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flat = reduce || !CSS.supports('transform-style', 'preserve-3d');
  // ---- line-art motifs, drawn once per panel (deterministic, so every visit looks the same)
  const NS = 'http://www.w3.org/2000/svg';
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function motif(kind, seed) {
    const r = rng(seed * 997 + 13), W = 300, H = 120;
    for (let i = 0; i < 6; i++) r();                   // decorrelate neighbouring seeds
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('p-m');
    const add = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); svg.appendChild(e); return e; };
    if (kind.startsWith('wave')) {                       // audio waveform
      const n = 64, ph = r() * 6;
      for (let i = 0; i < n; i++) {
        const x = 6 + i * (W - 12) / (n - 1);
        const a = (Math.sin(i * .21 + ph) * .5 + .5) * (Math.sin(i * .05 + ph * 2) * .5 + .6) * (.35 + r() * .65);
        const h = 4 + a * (H - 20);
        add('line', { x1: x, x2: x, y1: H / 2 - h / 2, y2: H / 2 + h / 2 });
      }
    } else if (kind === 'net') {                         // small network graph
      const pts = Array.from({ length: 14 }, () => [12 + r() * (W - 24), 12 + r() * (H - 24)]);
      pts.forEach((p, i) => pts.forEach((q, j) => { if (j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 80) add('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'thin' }); }));
      pts.forEach(p => add('circle', { cx: p[0], cy: p[1], r: 2.6 }));
    } else if (kind === 'neuron') {                      // soma with branching dendrites
      const cx = W / 2, cy = H / 2;
      const branch = (x, y, ang, len, d) => {
        if (d > 4 || len < 5) return;
        const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        add('line', { x1: x, y1: y, x2, y2, class: d > 1 ? 'thin' : '' });
        branch(x2, y2, ang + (r() - .5) * .9 - .3, len * .68, d + 1);
        branch(x2, y2, ang + (r() - .5) * .9 + .3, len * .68, d + 1);
      };
      for (let k = 0; k < 7; k++) branch(cx, cy, k / 7 * 6.283 + r() * .4, 26 + r() * 14, 0);
      add('circle', { cx, cy, r: 7, class: 'fill' });
    } else if (kind === 'pulse') {                       // stress response trace
      let d = `M0 ${H / 2}`;
      for (let x = 0; x <= W; x += 3) {
        const spike = (x % 75) > 30 && (x % 75) < 42 ? Math.sin(((x % 75) - 30) / 12 * Math.PI) * -46 : 0;
        d += ` L${x} ${(H / 2 + spike + Math.sin(x * .09) * 3).toFixed(1)}`;
      }
      add('path', { d, fill: 'none' });
    } else if (kind === 'grid') {                        // roadmap: steps on a grid
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) add('rect', { x: 10 + i * 58, y: 12 + j * 34, width: 48, height: 24, rx: 3, class: r() > .55 ? 'fill' : 'thin' });
    } else {                                             // orbit: concentric rings
      for (let i = 1; i <= 5; i++) add('ellipse', { cx: W / 2, cy: H / 2, rx: i * 26, ry: i * 9, class: 'thin' });
      for (let i = 0; i < 6; i++) { const a = r() * 6.283, k = 1 + Math.floor(r() * 5); add('circle', { cx: W / 2 + Math.cos(a) * k * 26, cy: H / 2 + Math.sin(a) * k * 9, r: 3, class: 'fill' }); }
    }
    return svg;
  }

  let seed = 0;
  document.querySelectorAll('.work').forEach(sec => {
    const ring = sec.querySelector('.ring');
    if (!ring) return;
    const items = [...ring.children];
    const panels = items.map(li => li.firstElementChild);
    panels.forEach(p => { seed++; if (p.dataset.motif && p.dataset.motif !== 'none') p.prepend(motif(p.dataset.motif, seed)); });
    if (flat) { sec.classList.add('flat'); return; }
    sec.classList.add('turning');
    spin(sec, ring, items, panels);
  });

  function spin(sec, ring, items, panels) {
    const N = items.length, STEP = 360 / N;

    // ---- geometry. Few panels make a tight polygon, so keep a minimum radius that leaves air between them.
    let R = 0;
    function measure() {
      const w = panels[0].offsetWidth;
      R = Math.max((w / 2) / Math.tan(Math.PI / N) * 1.12, w * 1.02);
      items.forEach((li, i) => { li.style.transform = `rotateY(${i * STEP}deg) translateZ(${R.toFixed(0)}px)`; });
    }

    // ---- motion. The ring is not pinned: the page scrolls straight past it.
    // It turns on its own, one panel every few seconds, while it is on screen. Drag, swipe, the arrow buttons
    // and arrow keys turn it by hand, with no end in either direction; any of them, a hover or keyboard focus pauses the spin.
    const DWELL = 3500;                                   // ms each panel faces the visitor
    const RESUME = 6000;                                  // ms of quiet after a hand turn before the spin picks up again
    let rot = 0, goal = 0, raf = 0, active = -1;
    let seen = false, hover = false, focus = false, stopped = false, last = 0, timer = 0;
    const count = sec.querySelector('.ring-count');
    const playBtn = sec.querySelector('[data-ring="play"]');
    function target() { if (!raf) raf = requestAnimationFrame(tick); }
    function tick() {
      raf = 0;
      rot += (goal - rot) * .09;
      if (Math.abs(goal - rot) < .02) rot = goal; else raf = requestAnimationFrame(tick);
      ring.style.transform = `translateZ(${(-R).toFixed(0)}px) rotateX(-7deg) rotateY(${rot.toFixed(2)}deg)`;
      let best = 0, bestF = -2;
      items.forEach((li, i) => {
        const a = ((i * STEP + rot) % 360 + 540) % 360 - 180;           // -180..180, 0 = facing us
        const f = Math.cos(a * Math.PI / 180), vis = Math.max(0, f);
        // back panels stay solid enough to count all five; only a light blur and a little gray set them back
        li.style.opacity = (.62 + .38 * Math.pow(vis, 1.2)).toFixed(3);
        li.style.filter = f > .97 ? '' : `blur(${((1 - f) * .9).toFixed(2)}px) grayscale(${((1 - vis) * .6).toFixed(2)}) brightness(${(.94 + .06 * vis).toFixed(3)})`;
        if (f > bestF) { bestF = f; best = i; }
      });
      if (best !== active) {
        active = best;
        items.forEach((li, i) => { li.classList.toggle('front', i === best); panels[i].tabIndex = i === best ? 0 : -1; });
        if (count) count.textContent = `${String(best + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
      }
    }
    // turn by whole panels and land square to the viewer
    function turn(d) { goal = Math.round((goal - d * STEP) / STEP) * STEP; target(); }
    function step(d) { last = performance.now(); turn(d); }

    // ---- auto spin
    const running = () => seen && !hover && !focus && !stopped && !document.hidden;
    function loop() {
      clearTimeout(timer);
      if (!running()) return;
      const wait = Math.max(0, last + RESUME - performance.now());
      timer = setTimeout(() => { if (running()) { if (performance.now() - last >= RESUME - 50) turn(1); } loop(); }, wait || DWELL);
    }
    function setStopped(v) {
      stopped = v;
      if (playBtn) {
        playBtn.setAttribute('aria-label', v ? 'Play the rotation' : 'Pause the rotation');
        playBtn.classList.toggle('paused', v);
      }
      loop();
    }
    if (playBtn) playBtn.addEventListener('click', () => setStopped(!stopped));
    new IntersectionObserver(es => { seen = es[0].isIntersecting && es[0].intersectionRatio > .35; loop(); }, { threshold: [0, .35, .6] }).observe(ring.parentElement);
    document.addEventListener('visibilitychange', loop);
    const stage0 = ring.parentElement;
    stage0.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') { hover = true; loop(); } });
    stage0.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') { hover = false; last = performance.now() - RESUME + DWELL; loop(); } });
    sec.addEventListener('focusin', () => { focus = true; loop(); });
    sec.addEventListener('focusout', () => { focus = false; loop(); });

    sec.querySelector('[data-ring="prev"]').addEventListener('click', () => { step(-1); loop(); });
    sec.querySelector('[data-ring="next"]').addEventListener('click', () => { step(1); loop(); });
    ring.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowRight') { ev.preventDefault(); step(1); }
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); step(-1); }
    });

    // drag (mouse) and horizontal swipe (touch); vertical touch movement stays page scroll
    const stage = ring.parentElement;
    let dx0 = null, dy0 = 0, moved = false, horiz = null;
    stage.addEventListener('pointerdown', ev => { dx0 = ev.clientX; dy0 = ev.clientY; moved = false; horiz = ev.pointerType === 'mouse' ? true : null; });
    addEventListener('pointermove', ev => {
      if (dx0 == null) return;
      const dx = ev.clientX - dx0, dy = ev.clientY - dy0;
      if (horiz == null && Math.hypot(dx, dy) > 6) horiz = Math.abs(dx) > Math.abs(dy);
      if (!horiz) return;
      if (Math.abs(dx) > 3) moved = true;
      goal += dx * .28; last = performance.now(); dx0 = ev.clientX; dy0 = ev.clientY; target();
    });
    const release = () => { if (dx0 != null && moved) { step(0); loop(); } dx0 = null; };
    addEventListener('pointerup', release); addEventListener('pointercancel', release);
    stage.addEventListener('click', ev => { if (moved) { ev.preventDefault(); moved = false; } }, true);
    stage.addEventListener('dragstart', ev => ev.preventDefault());

    addEventListener('resize', () => { measure(); target(); });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { measure(); target(); });
    measure(); target();
  }
})();
