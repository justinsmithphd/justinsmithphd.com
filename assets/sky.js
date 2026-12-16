// The page follows the sun over Boise: paper by day, a dark survey sheet after sunset,
// with a slow blend through dawn and dusk (civil twilight). Runs in <head> so there is no flash.
// For a quick look at either state, add ?sky=day or ?sky=night (or a number, 0 to 1) to the address.
(() => {
  const root = document.documentElement, LAT = 43.615, LON = -116.202, rad = Math.PI / 180;

  // solar altitude in degrees (low-precision almanac formula, good to a fraction of a degree)
  function altitude(date) {
    const d = date.getTime() / 864e5 - 10957.5;                 // days since J2000.0
    const g = (357.529 + .98560028 * d) * rad;
    const q = 280.459 + .98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad;
    const e = (23.439 - 3.6e-7 * d) * rad;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    const H = (gmst * 15 + LON) * rad - ra;
    return Math.asin(Math.sin(LAT * rad) * Math.sin(dec) + Math.cos(LAT * rad) * Math.cos(dec) * Math.cos(H)) / rad;
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const DAY = { paper: [233, 232, 228], ink: [20, 20, 19], muted: [95, 93, 88], panel: [250, 249, 246], sub: [59, 58, 55] };
  const NIGHT = { paper: [27, 29, 32], ink: [233, 231, 224], muted: [161, 158, 150], panel: [37, 39, 43], sub: [196, 192, 183] };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');

  const forced = new URLSearchParams(location.search).get('sky');
  function apply() {
    let day = smooth(-6, 3, altitude(new Date()));
    if (forced === 'day') day = 1; else if (forced === 'night') day = 0;
    else if (forced != null && !isNaN(parseFloat(forced))) day = Math.min(1, Math.max(0, parseFloat(forced)));
    const n = 1 - day, c = {};
    for (const k in DAY) c[k] = mix(DAY[k], NIGHT[k], n);
    const s = root.style;
    s.setProperty('--paper', hex(c.paper)); s.setProperty('--paper-rgb', c.paper.join(' '));
    s.setProperty('--ink', hex(c.ink)); s.setProperty('--ink-rgb', c.ink.join(' '));
    s.setProperty('--muted', hex(c.muted));
    s.setProperty('--panel', hex(c.panel)); s.setProperty('--panel-sub', hex(c.sub));
    s.setProperty('--night', n.toFixed(3));
    root.classList.toggle('night', n > .5); s.colorScheme = n > .5 ? 'dark' : 'light';
    window.boiseSky = { day, paper: c.paper.map(v => v / 255), ink: c.ink.map(v => v / 255) };
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = hex(c.paper);
  }
  apply();
  setInterval(apply, 60000);
})();
