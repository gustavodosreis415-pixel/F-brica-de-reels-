#!/usr/bin/env bash
# Prepara la máquina: dependencias + modelo de transcripción local (Parakeet).
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "Falta Node.js (>=22)"; exit 1; }
command -v ffmpeg >/dev/null || { echo "Falta ffmpeg"; exit 1; }
npm install --no-audit --no-fund
# Skills yt-* (.claude/skills/) leen el perfil de voz en ~/.claude/youtube/voice.md: apuntarlo al del repo
mkdir -p ~/.claude/youtube && ln -sf "$PWD/reglas/voice.md" ~/.claude/youtube/voice.md
export NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1
npx hyperframes models list | grep -q "^parakeet.*installed" || npx hyperframes models install parakeet
bash scripts/omniroute.sh
npx hyperframes doctor | tail -3
echo "Listo. Imágenes por OmniRoute (config.json → proveedor)."
