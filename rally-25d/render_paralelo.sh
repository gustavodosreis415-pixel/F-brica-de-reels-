#!/usr/bin/env bash
# Render en 4 tramos paralelos (uno por núcleo; SwiftShader usa un hilo por proceso) y los une.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p salida
tramos=("0 5.5" "5.5 7.0" "7.0 8.6" "8.6 12.56")
i=0
for t in "${tramos[@]}"; do
  set -- $t
  node render.mjs --desde "$1" --hasta "$2" --salida "salida/tramo_$i.mp4" > "salida/tramo_$i.log" 2>&1 &
  i=$((i + 1))
done
wait
: > salida/tramos.txt
for j in $(seq 0 $((i - 1))); do echo "file 'tramo_$j.mp4'" >> salida/tramos.txt; done
ffmpeg -y -loglevel error -f concat -safe 0 -i salida/tramos.txt -c copy salida/video_mudo.mp4
echo "listo salida/video_mudo.mp4"
