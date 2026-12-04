#!/usr/bin/env bash
# Prepara la máquina: dependencias + modelo de transcripción local (Parakeet).
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "Falta Node.js (>=22)"; exit 1; }
command -v ffmpeg >/dev/null || { echo "Falta ffmpeg"; exit 1; }
npm install --no-audit --no-fund
command -v yt-dlp >/dev/null || pip install -q yt-dlp   # bajar videos de referencia
export NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1
npx hyperframes models list | grep -qE "^parakeet +[^ ]+ +[^ ]+ +installed" || npx hyperframes models install parakeet
npx hyperframes doctor | tail -3
echo "Listo. Clave de Gemini: variable GEMINI_API_KEY, archivo .gemini_key, o Network secret del entorno."
