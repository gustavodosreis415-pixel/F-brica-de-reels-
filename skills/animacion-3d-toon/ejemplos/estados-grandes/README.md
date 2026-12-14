# Estados más grandes — globo 3D toon con contorno

Globo 3D (Three.js, `MeshToonMaterial` + `OutlineEffect`) con países y estados reales de Natural Earth
(dominio público): bordes de países gruesos, de estados finos, ríos, lagos y ciudades. Cada estado del
ranking se levanta en dorado con su bandera; las comparaciones (Colombia, Venezuela, México) se mueven
sobre la esfera con una rotación, así el tamaño se conserva (sin la deformación de un mapa plano).

**Explicación completa del código y cómo replicarlo: [`GUIA.md`](GUIA.md).** Atajo: `bash armar.sh` y `bash render_paralelo.sh 4`.

Regenerar a mano:
1. Bajar de `raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/`:
   `ne_10m_admin_1_states_provinces`, `ne_50m_admin_0_countries`, `ne_10m_populated_places_simple`,
   `ne_50m_lakes`, `ne_50m_rivers_lake_centerlines` (`.geojson`).
2. `pip install shapely mapbox_earcut` y `python3 prep.py` → `geo.json` (envolver como `window.GEO=...` en `web/geo.js`).
3. Igual que `reels/itaipu-3d/3d`: three + fuentes Anton/Archivo Black + `data.js` con las palabras,
   luego `node render.mjs range 0 1846 video.mp4`.
