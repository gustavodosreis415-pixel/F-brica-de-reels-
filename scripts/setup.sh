#!/usr/bin/env bash
# Prepara la máquina: dependencias + modelo de transcripción local (Parakeet).
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "Falta Node.js (>=22)"; exit 1; }
command -v ffmpeg >/dev/null || { echo "Falta ffmpeg"; exit 1; }
npm install --no-audit --no-fund
command -v yt-dlp >/dev/null || pip install -q yt-dlp   # bajar videos de referencia
# SkillSpector (NVIDIA): escáner de seguridad para skills. Agent-Reach: leer YouTube, Reddit, X... (solo lectura)
command -v skillspector >/dev/null || uv tool install -q --python 3.13 git+https://github.com/NVIDIA/SkillSpector.git || echo "Aviso: SkillSpector no se instaló"
command -v agent-reach >/dev/null || uv tool install -q --python 3.13 git+https://github.com/Panniantong/Agent-Reach.git || echo "Aviso: Agent-Reach no se instaló"
# Skills yt-* (.claude/skills/) leen el perfil de voz en ~/.claude/youtube/voice.md: apuntarlo al del repo
mkdir -p ~/.claude/youtube && ln -sf "$PWD/reglas/voice.md" ~/.claude/youtube/voice.md
export NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1
npx hyperframes models list | grep -qE "^parakeet +[^ ]+ +[^ ]+ +installed" || npx hyperframes models install parakeet
bash scripts/omniroute.sh
npx hyperframes doctor | tail -3
# OpenMontage: sistema de producción de video (pipelines, subtítulos, montaje). Ignorado por git.
if [ ! -d herramientas/OpenMontage ]; then
  mkdir -p herramientas && git clone -q --depth 1 https://github.com/OpenMontageInc/OpenMontage.git herramientas/OpenMontage
  (cd herramientas/OpenMontage && make setup >/dev/null) || echo "Aviso: OpenMontage no se pudo instalar"
fi
echo "Listo. Imágenes por OmniRoute (config.json → proveedor)."
