# Isla de los Faisanes — 3D low-poly (three.js)

Regenerar (desde una carpeta de trabajo con `node_modules` de three + playwright):

1. `python3 dem.py <lon0> <lat0> <lon1> <lat1> <zoom> <nombre>` para eur (z5), pyr (z9) y loc (z14):
   relieve real de los tiles Terrarium (AWS open data).
2. Bajar `earth_day_4096.jpg` (ejemplos de three.js) en `dl/` y la frontera
   `ne_10m_admin_0_boundary_lines_land.geojson` (Natural Earth) en `../geo/`.
3. `python3 river.py`, `python3 prep.py`, `python3 oldmap.py` → `web/hgt.js` y las texturas `web/tex_*.jpg`.
4. `web/data.js` sale de `palabras.json` (WORDS, DUR=62, NFRAMES=1860).
5. Render: `node render.mjs range 0 620 a.mp4` (y los otros tramos), concatenar.
6. Sonido: `sound_design.py --cues cues.json` (cada efecto máx. 2 veces, `scripts/limitar_efectos.py`),
   +6 dB y limitador → unos −15 LUFS.
