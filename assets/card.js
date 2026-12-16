// The business card: reveal on landing, type the thesis line, flip front/back, pointer tilt,
// and switch to a normal scrolling page when the card does not fit the screen.
(() => {
  const body = document.body;
  const card = document.getElementById('card');
  const stage = document.getElementById('stage');
  if (!card || !stage) return;
  const front = document.getElementById('front'), back = document.getElementById('back');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const skip = () => dispatchEvent(new Event('camo:skip'));

  // ---- fit: one fixed screen when the card fits, an ordinary scrolling page when it does not
  function fit() {
    body.classList.remove('scrolls');
    body.classList.toggle('scrolls', stage.scrollHeight > innerHeight + 1);
  }
  addEventListener('resize', fit);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
  fit();

  // ---- thesis typewriter (screen readers get the full sentence immediately)
  const thesis = document.getElementById('thesis');
  const full = thesis.textContent.trim();
  let typed = null;
  if (!reduce) {
    thesis.innerHTML = '';
    const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = full;
    typed = document.createElement('span'); typed.className = 'typed'; typed.setAttribute('aria-hidden', 'true');
    const ghost = document.createElement('span'); ghost.setAttribute('aria-hidden', 'true');
    ghost.style.visibility = 'hidden'; ghost.textContent = full;      // reserves the final height: no layout jump
    thesis.append(sr, typed);
    thesis.style.position = 'relative';
    typed.style.cssText = 'position:absolute;inset:0';
    thesis.append(ghost);
  }
  function type() {
    if (!typed) return;
    const cur = document.createElement('span'); cur.className = 'cursor';
    let i = 0;
    (function tick() {
      typed.textContent = full.slice(0, i);
      typed.append(cur);
      if (i++ >= full.length) { setTimeout(() => cur.remove(), 2400); return; }
      const ch = full[i - 1];
      setTimeout(tick, ch === ':' || ch === ',' ? 180 : 14 + Math.random() * 22);
    })();
  }

  // ---- landing
  let shown = false;
  function reveal() {
    if (shown) return; shown = true;
    body.classList.remove('intro');
    try { sessionStorage.setItem('js-landed', '1'); } catch (_) {}
    setTimeout(type, reduce ? 0 : 450);
    setTimeout(hint, 4200);
  }
  addEventListener('camo:landed', reveal);
  document.getElementById('skip').addEventListener('click', skip);
  addEventListener('pointerdown', ev => { if (body.classList.contains('intro') && !ev.target.closest('.skip')) skip(); });
  addEventListener('keydown', ev => { if (body.classList.contains('intro') && (ev.key === 'Enter' || ev.key === 'Escape' || ev.key === 'Tab')) skip(); });
  let seen = false; try { seen = sessionStorage.getItem('js-landed') === '1'; } catch (_) {}
  if (seen) skip();                                   // second visit this session: straight to the card
  setTimeout(reveal, reduce ? 4500 : 7000);           // safety net (no WebGL, background tab)
  if (!window.WebGLRenderingContext) reveal();

  // ---- one-time hint about the flight controls
  function hint() {
    const h = document.getElementById('hint');
    if (!h || body.classList.contains('scrolls')) return;
    if (matchMedia('(pointer: coarse)').matches) h.textContent = 'swipe down to leave orbit';
    h.classList.add('on');
    addEventListener('camo:scrolled', () => h.classList.remove('on'), { once: true });
    setTimeout(() => h.classList.remove('on'), 6000);
  }

  // ---- flip
  let busy = 0;
  function setFace(toBack, quiet) {
    card.classList.remove('tilting'); busy = Date.now() + 950;   // let the flip use its long easing
    card.classList.toggle('flipped', toBack);
    front.inert = toBack; back.inert = !toBack;
    front.setAttribute('aria-hidden', toBack); back.setAttribute('aria-hidden', !toBack);
    const h = (toBack ? back : front).querySelector('[tabindex="-1"]');
    if (!quiet && body.classList.contains('scrolls')) card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (!quiet) setTimeout(() => h && h.focus({ preventScroll: true }), reduce ? 0 : 450);
  }
  setFace(false, true);
  card.querySelectorAll('[data-flip]').forEach(b => b.addEventListener('click', () => setFace(!card.classList.contains('flipped'))));
  if (location.hash === '#contact') { setFace(true, true); }
  addEventListener('hashchange', () => setFace(location.hash === '#contact'));

  // ---- tilt + sheen that follows the pointer (desktop only)
  if (fine && !reduce) {
    card.addEventListener('pointermove', ev => {
      const r = card.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      if (Date.now() > busy) card.classList.add('tilting');
      card.style.setProperty('--ry', ((x - .5) * 6).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((.5 - y) * 5).toFixed(2) + 'deg');
      const flipped = card.classList.contains('flipped');
      card.style.setProperty('--mx', ((flipped ? 1 - x : x) * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('tilting');
      card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg');
    });
  }
})();
