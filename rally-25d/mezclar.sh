#!/usr/bin/env bash
# Une video mudo + audio sintetizado, normaliza a −14 LUFS (YouTube) y deja salida/rally_25d_4k60.mp4
set -euo pipefail
cd "$(dirname "$0")/salida"
ffmpeg -y -loglevel error -i video_mudo.mp4 -i audio.wav \
  -af "loudnorm=I=-14:TP=-1:LRA=11" -c:v copy -c:a aac -b:a 320k -ar 48000 \
  -t 12.56 -movflags +faststart rally_25d_4k60.mp4
echo "listo: $(pwd)/rally_25d_4k60.mp4"
