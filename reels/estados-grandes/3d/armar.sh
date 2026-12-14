#!/usr/bin/env bash
# Prepara todo lo que no está en git: librerías, fuentes, mapa (geo.js) y subtítulos (data.js).
# Uso: bash armar.sh [palabras.json] [audio]
set -euo pipefail
cd "$(dirname "$0")"
PAL=${1:-../palabras.json}
AUDIO=${2:-$(ls ../entrada/voz.* | head -1)}

# 1) three.js, fuentes y playwright (en ./node_modules, que index.html busca como ../node_modules)
[ -d node_modules/three ] || npm install --no-audit --no-fund
cp node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2 web/
cp node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2 web/

# 2) mapas de Natural Earth (dominio público)
mkdir -p geo
NE=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson
for f in ne_10m_admin_1_states_provinces ne_50m_admin_0_countries ne_10m_populated_places_simple ne_50m_lakes ne_50m_rivers_lake_centerlines; do
  [ -s geo/$f.geojson ] || curl -fsSL "$NE/$f.geojson" -o geo/$f.geojson
done

# 3) geo.js: triangula países/estados, anillos, ríos, lagos, ciudades y puntos de utilería
python3 -c "import shapely, mapbox_earcut" 2>/dev/null || pip install shapely mapbox_earcut numpy
python3 prep.py geo web/geo.js

# 4) data.js: palabras con tiempos + duración
node datos.mjs "$PAL" "$AUDIO" web/data.js
echo "Listo. Probá: node render.mjs stills fotos 0.5,8,30,58"
