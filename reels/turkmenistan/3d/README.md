# Turkmenistán — globo 3D toon con contorno (estilo del reel de estados más grandes)

Mismo motor que `reels/estados-grandes/3d` (rama `claude/funny-sagan-ig02w2`): three.js con
`MeshToonMaterial` + `OutlineEffect`, Turkmenistán en dorado con bandera, cráter de Darvaza con
fuego, dunas del Karakum, edificios blancos de Asjabad, escudo de neutralidad, tanques/aviones,
satélite y tarjetas con contadores. Las tomas siguen los tiempos de `../palabras.json`.

Regenerar:
1. Natural Earth (`ne_50m_admin_0_countries`, `ne_10m_populated_places_simple`, `ne_50m_lakes`,
   `ne_50m_rivers_lake_centerlines`) en una carpeta; `pip install shapely mapbox_earcut`;
   `python3 prep.py <carpeta>` → `web/geo.js`.
2. `npm install --no-save three @fontsource/anton @fontsource/archivo-black` en la raíz y copiar
   `anton-latin-400-normal.woff2` y `archivo-black-latin-400-normal.woff2` a `web/`;
   `web/data.js` = `window.DUR=62;window.WORDS=[[texto,inicio,fin],...]` desde `../palabras.json`.
3. `node render.mjs range 0 620 partes/a.mp4` (y 620–1240, 1240–1860), concatenar.
4. Sonido: `sound_design.py` (skill illustrated-audio-video) con `cues.json` (cada efecto ≤ 2 veces).
