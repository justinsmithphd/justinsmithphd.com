// The business card: gentle reveal, flip front/back, pointer tilt. Also the Boise clock and the marquee.
(() => {
  const body = document.body;
  const card = document.getElementById('card');
  const stage = document.getElementById('stage');
  if (!card || !stage) return;
  const front = document.getElementById('front'), back = document.getElementById('back');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  // ---- local time in Boise, in the nav
  const clock = document.getElementById('clock');
  if (clock && window.Intl) {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Boise', hour: 'numeric', minute: '2-digit' });
    const tick = () => { clock.innerHTML = ''; clock.append('Boise, Idaho  '); const b = document.createElement('b'); b.textContent = fmt.format(new Date()).toLowerCase(); clock.append(b); };
    tick(); setInterval(tick, 15000);
  }

  // ---- marquee: duplicate the run once so the loop is seamless
  const track = document.getElementById('track');
  // three extra copies, so the loop never shows a gap even on very wide screens (CSS moves it by half)
  if (track && !reduce) { const set = [...track.children]; for (let k = 0; k < 3; k++) set.forEach(n => { const c = n.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.querySelectorAll('a').forEach(a => a.tabIndex = -1); track.appendChild(c); }); }

  // ---- reveal: the card settles in once the fonts are ready (no intro to wait through)
  let shown = false;
  function reveal() {
    if (shown) return; shown = true;
    requestAnimationFrame(() => body.classList.remove('intro'));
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
    if (!quiet && card.getBoundingClientRect().top < 60) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); else if (false) card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (!quiet) setTimeout(() => h && h.focus({ preventScroll: true }), reduce ? 0 : 450);
  }
  setFace(false, true);
  card.querySelectorAll('[data-flip]').forEach(b => b.addEventListener('click', () => setFace(!card.classList.contains('flipped'))));
  if (location.hash === '#contact') { setFace(true, true); }
  // only #contact moves the card; other links (#work, #speaking) must scroll to their section untouched
  addEventListener('hashchange', () => {
    const toBack = location.hash === '#contact';
    if (toBack) setFace(true);
    else if (card.classList.contains('flipped')) setFace(false, true);
  });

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
