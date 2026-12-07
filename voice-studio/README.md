---
title: Voice AI Studio
emoji: 🎙️
colorFrom: purple
colorTo: pink
sdk: docker
app_port: 7860
pinned: false
license: apache-2.0
short_description: Narración neural en portugués de Brasil y español
---

# Voice AI Studio

Aplicación web para convertir guiones en narración con voz neural, pensada para el iPhone.
Genera audio **real** en el servidor con un modelo abierto (sin APIs de pago).

- 🇧🇷 Portugués de Brasil y 🇪🇸 español, voces femeninas y masculinas.
- Estilos de narración: **Natural, Documental, Misterio y Terror** (ritmo, pausas y efectos de audio).
- Guiones de hasta **25 000 caracteres (~25 min)**, procesados en segundo plano con progreso.
- Control de velocidad (0,6×–1,4×), muestra de cada voz, reproductor integrado y **descarga MP3**.
- **Historial** guardado en el propio dispositivo (IndexedDB): sobrevive a reinicios del servidor.
- Se instala como app: en Safari → Compartir → *Añadir a pantalla de inicio*.

## Cómo funciona

| Pieza | Qué es |
| --- | --- |
| Interfaz | Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 |
| Motor de voz | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) en ONNX con `@huggingface/transformers`, en la CPU |
| Fonemas | `espeak-ng` (pt-BR y es) → símbolos de Kokoro |
| Audio | `ffmpeg`: efectos de cada estilo, normalización a −16 LUFS y MP3 128 kbps |
| Trabajos | Cola en memoria (una narración a la vez); el MP3 queda 6 h en el servidor |

Flujo: guion → frases (pausas según puntuación y párrafos) → fonemas → voz → silencios del
estilo → efectos → MP3. Se escribe a ffmpeg por partes, así que 25 minutos no llenan la memoria.

Consejos de escritura: `…` hace una pausa de suspenso; una línea en blanco, una pausa larga.

## API

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/api/jobs` | `{ text, voiceId, style, speed }` → crea el trabajo (202) |
| `GET` | `/api/jobs/:id` | estado, progreso y posición en cola |
| `DELETE` | `/api/jobs/:id` | cancela |
| `GET` | `/api/jobs/:id/audio` | MP3 terminado |
| `GET` | `/api/preview?voice=&style=` | muestra corta de una voz |
| `GET` | `/api/health` | estado y si hace falta clave |

Si defines la variable `ACCESS_KEY`, la API exige la cabecera `x-access-key` (la interfaz la pide
una vez y la guarda en el dispositivo). Recomendado en un servidor público.

## Desarrollo

Requisitos: Node 22, `espeak-ng` y `ffmpeg`.

```bash
npm install
npm run dev            # http://localhost:3000 (la primera generación descarga el modelo, ~330 MB)
npm test               # pruebas unitarias
npm run test:voice     # genera audio real y lo transcribe con Whisper (descarga ~200 MB)
npm run build && npm start
BASE_URL=http://localhost:3000 npm run test:e2e   # iPhone emulado con Playwright
npm run demo -- pm_alex terror salida.mp3 "Texto…"
```

Variables opcionales: `ACCESS_KEY`, `KOKORO_DTYPE` (`fp32` por defecto; `q8` resultó más lento en
CPU), `MODEL_CACHE_DIR`, `JOBS_DIR`, `JOB_TTL_HOURS`, `MAX_QUEUE`.

## Publicar gratis (Hugging Face Spaces con ZeroGPU)

Desde 2026, los Spaces **Docker** (y Gradio en CPU) requieren plan PRO en cuentas personales.
Lo gratis es un **Space Gradio con ZeroGPU** (hasta 2 por cuenta; la cuenta necesita email
verificado y más de 30 días). Por eso hay dos formas de servir la misma app:

| | Docker (`Dockerfile`, servidor Node) | Space ZeroGPU (`space/`, servidor Python) |
| --- | --- | --- |
| Motor | Kokoro-82M ONNX en CPU | Kokoro-82M PyTorch en GPU (o CPU si no hay cupo) |
| Interfaz | Next.js con API Node | La misma web exportada estática + API Python idéntica |
| Coste en HF | PRO (US$ 9/mes) | Gratis |

En ZeroGPU cada visitante tiene un cupo diario de GPU (2 min sin sesión, 5 min con cuenta
gratis). Kokoro en GPU tarda segundos por minuto de audio, así que alcanza para mucho; si se
agota, la narración sigue en CPU (más lenta) y nunca se pierde. Los audios del servidor se borran
al reiniciar el Space; el historial vive en el dispositivo.

```bash
bash scripts/build-space.sh                       # web estática + catálogo → space/
HF_TOKEN=... python space/deploy.py usuario/voice-ai-studio
```

O automáticamente con GitHub Actions (`voice-studio-deploy.yml`, al fusionar en `main`):
secreto `HF_TOKEN` y variable `HF_SPACE`. En el Space → Settings → *Variables and secrets*,
añade el secreto `ACCESS_KEY` para que solo vos puedas usarlo.

Para probar el Space en local: `pip install -r space/requirements.txt gradio` y
`cd space && python app.py` (http://localhost:7860).

Rendimiento medido en CPU: ×4 tiempo real con 4 vCPU (3,5 min de audio en 52 s).
