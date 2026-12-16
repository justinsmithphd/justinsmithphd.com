# justinsmithphd.com

Static Jekyll site, served by GitHub Pages. A digital business card with a scroll-driven ring of selected work.

- `index.html` - the card: front (name, thesis, two doors: advisory and speaking), back (contact, save contact, QR), proof line.
- `assets/topo.js` - WebGL topographic contour background (slow drift, soft hill under the cursor, slides on scroll). Reduce Motion gets a still frame.
- `assets/card.js` - gentle reveal, thesis typewriter, flip, pointer tilt.
- `assets/ring.js` - "Selected work": scroll-driven 3D ring of panels (edit panels in index.html), line-art motifs, background fade/blur on scroll. Reduce Motion gets a grid.
- `assets/justin-smith.vcf` - the "Save contact" file.
- `assets/og.jpg` - link preview image (1200x630). `assets/qr.svg` - QR code to the site.
- `_config.yml` - site title and description.

Fonts are self-hosted (Inconsolata, Instrument Serif; both OFL). The CSP allows nothing from other hosts.
