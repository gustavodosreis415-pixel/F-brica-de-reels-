#!/usr/bin/env bash
# Prepara la carpeta space/ para Hugging Face Spaces (Gradio + ZeroGPU):
# exporta la web estática de Next.js (sin las rutas /api, que allí sirve Python) y copia el catálogo.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
mv src/app/api "$tmp/api"
trap 'mv "$tmp/api" src/app/api; rm -rf "$tmp"' EXIT
rm -rf out space/static
SPACE_EXPORT=1 NEXT_PUBLIC_BACKEND=gradio NEXT_TELEMETRY_DISABLED=1 npx next build
cp -r out space/static
cp src/lib/tts/catalog.json space/catalog.json
echo "✓ space/ listo: $(du -sh space/static | cut -f1) de web estática"
