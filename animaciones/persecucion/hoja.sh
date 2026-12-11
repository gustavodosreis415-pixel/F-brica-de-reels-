#!/bin/bash
# hoja.sh salida.jpg t1 t2 ... -> mosaico de capturas (4 por fila, 360x640)
out=$1; shift; ts=$(IFS=,; echo "$*")
node render.mjs fotos $ts >/dev/null 2>&1
args=(); for t in "$@"; do args+=(-i salida/foto_$t.jpg); done
n=$#; cols=4; rows=$(( (n+cols-1)/cols ))
ffmpeg -y -loglevel error "${args[@]}" -filter_complex "$(for i in $(seq 0 $((n-1))); do printf "[$i]scale=360:640,drawtext=text='${@:$((i+1)):1}':x=8:y=8:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.6[v$i];"; done)$(for i in $(seq 0 $((n-1))); do printf "[v$i]"; done)xstack=inputs=$n:layout=$(for i in $(seq 0 $((n-1))); do c=$((i%cols)); r=$((i/cols)); printf "$((c*360))_$((r*640))|"; done | sed 's/|$//'):fill=black" -frames:v 1 $out
