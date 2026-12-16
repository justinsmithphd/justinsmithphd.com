# justinsmithphd.com

Static Jekyll site, served by GitHub Pages. A digital business card over the WebGL "neural camo" background.

- `index.html` - the card: front (name, thesis, two doors: advisory and speaking), back (contact, save contact, QR), proof line.
- `assets/card.js` - landing reveal, thesis typewriter, flip, pointer tilt, skip intro, and the fit check that turns the page into a normal scrolling page when the card is taller than the screen (phones).
- `assets/camo.js` - WebGL background and flight. APPROACH (intro length), H_FAR, H_LAND near the bottom. Listens for `camo:skip`.
- `assets/justin-smith.vcf` - the "Save contact" file.
- `assets/og.jpg` - link preview image (1200x630). `assets/qr.svg` - QR code to the site.
- `_config.yml` - site title and description.

Fonts are self-hosted (Inconsolata, Instrument Serif; both OFL). The CSP allows nothing from other hosts.
