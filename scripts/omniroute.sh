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

# Conecta cada proveedor de config.json → omniroute_cadena (imagenes.mjs los prueba en orden
# y salta al siguiente cuando uno falla o se queda sin cupo).
# Las claves las pone el proxy (Network secret del entorno para el host del proveedor) o salen
# de la variable <PROVEEDOR>_API_KEY (ej. NVIDIA_API_KEY); nunca se guardan en git.
CADENA=$(node -p "(require('./config.json').omniroute_cadena || []).map(p => p.modelo || p).join(',')")
YA=$(omniroute providers list 2>/dev/null || true)
for PROV in $(node -p "[...new Set('$CADENA'.split(',').filter(Boolean).map(m => m.split('/')[0]))].join(' ')"); do
  grep -q " $PROV " <<<"$YA" && continue
  VAR="$(tr 'a-z-' 'A-Z_' <<<"$PROV")_API_KEY"
  CLAVE=${!VAR:-proxy-injected}
  EXTRA=()
  if [ "$PROV" = cloudflare-ai ]; then
    CLAVE=${CLOUDFLARE_API_TOKEN:-$( [ -f .cloudflare_token ] && cat .cloudflare_token || echo proxy-injected )}
    CUENTA=$(node -p "require('./config.json').cloudflare_account_id || ''")
    EXTRA=(--provider-specific-data "{\"accountId\":\"$CUENTA\"}")
  fi
  printf '%s' "$CLAVE" | omniroute providers add "$PROV" --credential-stdin --yes "${EXTRA[@]}" >/dev/null 2>&1 \
    && echo "  conectado: $PROV" || echo "  ✗ no se pudo conectar $PROV"
done
echo "OmniRoute listo en http://127.0.0.1:$PUERTO/v1 (imágenes: $CADENA)"
