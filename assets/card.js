// The business card: gentle reveal, typed thesis line, flip front/back, pointer tilt.
(() => {
  const body = document.body;
  const card = document.getElementById('card');
  const stage = document.getElementById('stage');
  if (!card || !stage) return;
  const front = document.getElementById('front'), back = document.getElementById('back');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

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

  // ---- reveal: the card settles in once the fonts are ready (no intro to wait through)
  let shown = false;
  function reveal() {
    if (shown) return; shown = true;
    requestAnimationFrame(() => body.classList.remove('intro'));
    setTimeout(type, reduce ? 0 : 700);
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(reveal);
  setTimeout(reveal, 1200);                           // safety net if fonts stall

  // ---- flip
  let busy = 0;
  function setFace(toBack, quiet) {
    card.classList.remove('tilting'); busy = Date.now() + 950;   // let the flip use its long easing
    card.classList.toggle('flipped', toBack);
    front.inert = toBack; back.inert = !toBack;
    front.setAttribute('aria-hidden', toBack); back.setAttribute('aria-hidden', !toBack);
    const h = (toBack ? back : front).querySelector('[tabindex="-1"]');
    if (!quiet && card.getBoundingClientRect().top < 0) card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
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
