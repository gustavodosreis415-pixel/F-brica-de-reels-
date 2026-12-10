#!/bin/bash
# Junta output/partes/cena01..10.mp4 + audio/mix.wav em output/gol_1_0_vs_1_6.mp4
set -e
cd "$(dirname "$0")/.."
ls output/partes/cena*.mp4 | sort | sed "s|^output/partes/|file '|; s|$|'|" > output/partes/lista.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i output/partes/lista.txt -i audio/mix.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart output/gol_1_0_vs_1_6.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate -show_entries format=duration -of compact output/gol_1_0_vs_1_6.mp4
