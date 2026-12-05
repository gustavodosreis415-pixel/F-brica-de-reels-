#!/usr/bin/env bash
# Deja OmniRoute (router de IA, API compatible con OpenAI en localhost:20128/v1) instalado,
# arrancado y con Cloudflare Workers AI conectado. Se puede correr las veces que haga falta.
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1
# Solo escucha en esta máquina (sin clave, no conviene exponerlo).
export OMNIROUTE_SERVER_HOST=127.0.0.1
VERSION=3.8.54
PUERTO=20128

if ! command -v omniroute >/dev/null || [ "$(omniroute --version 2>/dev/null | tail -1)" != "$VERSION" ]; then
  echo "Instalando OmniRoute $VERSION..."
  npm install -g --no-audit --no-fund "omniroute@$VERSION" >/dev/null
fi

if ! curl -s -o /dev/null "http://127.0.0.1:$PUERTO/"; then
  echo "Arrancando OmniRoute..."
  omniroute serve --daemon --no-open --no-tray --port "$PUERTO" >/dev/null 2>&1
  for _ in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$PUERTO/" && break; sleep 1; done
fi

# Conecta Cloudflare con el Account ID de config.json. El token lo pone el proxy (Network
# secret) o sale de CLOUDFLARE_API_TOKEN / .cloudflare_token; nunca se guarda en git.
if ! omniroute providers list 2>/dev/null | grep -q cloudflare-ai; then
  CUENTA=$(node -p "require('./config.json').cloudflare_account_id || ''")
  TOKEN=${CLOUDFLARE_API_TOKEN:-$( [ -f .cloudflare_token ] && cat .cloudflare_token || echo proxy-injected )}
  if [ -n "$CUENTA" ]; then
    printf '%s' "$TOKEN" | omniroute providers add cloudflare-ai --credential-stdin --yes \
      --provider-specific-data "{\"accountId\":\"$CUENTA\"}" >/dev/null 2>&1
    omniroute providers test cloudflare-ai >/dev/null 2>&1 || true
  fi
fi
echo "OmniRoute listo en http://127.0.0.1:$PUERTO/v1"
