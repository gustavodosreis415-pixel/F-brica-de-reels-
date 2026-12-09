#!/usr/bin/env bash
# Une video mudo + audio, lo lleva a −14 LUFS (YouTube) y deja salida/rally_25d_4k60.mp4 (x264 CRF 18).
set -euo pipefail
cd "$(dirname "$0")/salida"
I=$(ffmpeg -hide_banner -i audio.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
G=$(python3 -c "print(round(-14-($I),2))")
ffmpeg -y -loglevel error -i video_mudo.mp4 -i audio.wav \
  -af "volume=${G}dB,alimiter=limit=0.89:level=false" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 320k -ar 48000 -t 12.56 -movflags +faststart rally_25d_4k60.mp4
echo "listo: $(pwd)/rally_25d_4k60.mp4"
