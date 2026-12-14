#!/usr/bin/env bash
# Renderiza el video en N partes a la vez, las une y le pone el audio.
# Uso: bash render_paralelo.sh [partes=4] [audio_mezclado] [salida.mp4]
set -euo pipefail
cd "$(dirname "$0")"
N=${1:-4}; AUDIO=${2:-}; OUT=${3:-video.mp4}
TOTAL=$(node -e "global.window={};require('fs');eval(require('fs').readFileSync('web/data.js','utf8'));console.log(window.NFRAMES)")
mkdir -p partes; : > partes/lista.txt
PASO=$(( (TOTAL + N - 1) / N ))
for i in $(seq 0 $((N-1))); do
  A=$((i*PASO)); B=$(( (i+1)*PASO )); [ $B -gt $TOTAL ] && B=$TOTAL
  node render.mjs range $A $B partes/p$i.mp4 > partes/log$i.txt 2>&1 &
  echo "file 'p$i.mp4'" >> partes/lista.txt
done
wait
ffmpeg -v error -y -f concat -safe 0 -i partes/lista.txt -c copy partes/mudo.mp4
if [ -n "$AUDIO" ]; then
  ffmpeg -v error -y -i partes/mudo.mp4 -i "$AUDIO" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
else
  mv partes/mudo.mp4 "$OUT"
fi
echo "-> $OUT"
