#!/usr/bin/env bash
# Instala three + fuentes + playwright y genera web/data.js con las palabras de la voz.
# Uso: bash armar.sh palabras.json voz.mp3
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules/three ] || npm install --no-audit --no-fund
cp node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2 web/
cp node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2 web/
if [ $# -ge 2 ]; then node datos.mjs "$1" "$2" web/data.js; else cp web/data_demo.js web/data.js; echo "(sin palabras: usando subtítulos de ejemplo)"; fi
echo "Listo. Probá: node render.mjs stills fotos 0.5,3,6"
