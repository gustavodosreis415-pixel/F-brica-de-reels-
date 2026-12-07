# Voice AI Studio — imagen única (Next.js + Kokoro TTS en CPU).
# Pensada para Hugging Face Spaces (Docker, CPU gratis), pero corre en cualquier host con Docker.

ARG NODE_IMAGE=node:22-bookworm-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM ${NODE_IMAGE} AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
# Descarga el modelo y las voces dentro de la imagen (arranque rápido, sin red en ejecución).
ENV MODEL_CACHE_DIR=/app/.models
RUN npx tsx scripts/prefetch.mts
# Solo CPU Linux x64: fuera binarios de macOS/Windows/ARM y proveedores CUDA/TensorRT (~500 MB).
RUN O=.next/standalone/node_modules/onnxruntime-node/bin/napi-v6 && \
    rm -rf $O/darwin $O/win32 $O/linux/arm64 $O/linux/x64/libonnxruntime_providers_cuda.so $O/linux/x64/libonnxruntime_providers_tensorrt.so

FROM ${NODE_IMAGE} AS run
RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
    PORT=7860 HOSTNAME=0.0.0.0 \
    MODEL_CACHE_DIR=/app/.models JOBS_DIR=/tmp/voice-studio-jobs
COPY --from=build --chown=1000:1000 /app/.next/standalone ./
COPY --from=build --chown=1000:1000 /app/.models ./.models
USER 1000
EXPOSE 7860
CMD ["node", "server.js"]
