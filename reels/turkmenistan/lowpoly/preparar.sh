#!/usr/bin/env bash
# Baja las texturas de la Tierra (NASA Blue Marble / relieve, vía three-globe) e instala three.
set -e; cd "$(dirname "$0")"
B=https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img
curl -sf -o assets/earth-blue-marble.jpg $B/earth-blue-marble.jpg
curl -sf -o assets/earth-topology.png $B/earth-topology.png
(cd ../../.. && npm install --no-save three @fontsource/montserrat)
# Fotos de prueba: node capture.mjs fotos 0,20,44 · Video: node capture.mjs video 0 31 p1 && node capture.mjs video 31 62 p2
