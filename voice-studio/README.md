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
- Dos motores abiertos: **Kokoro-82M** (todas las versiones) y **Piper** (servidor Python del Space).
- Estilos de narración: **Natural, Documental, Misterio y Terror**. Un estilo solo carga valores
  iniciales; después cada control se ajusta por separado:
  - **Motor de voz** (lo cambia el modelo): velocidad, variación de entonación (Piper) y
    pronuncia de Kokoro pt-BR (clásica o "Brasil", con el espeak de Piper).
  - **Efectos de audio (posproducción)**: pausas, tono, sala, compresión y ecualización. Son
    efectos de ffmpeg sobre la voz ya generada, **no emociones del modelo**.
- **Mi voz (clon)**: subí una muestra de 10 a 30 s de tu voz y narrá con ella en pt-BR o español
  ([Chatterbox Multilingual](https://github.com/resemble-ai/chatterbox), MIT, solo en el servidor
  Python). Exige confirmar que la voz es tuya o que tenés permiso. La muestra queda **solo en el
  dispositivo** (IndexedDB) y en el disco temporal del servidor; nunca en el repositorio, que es
  público. Chatterbox marca el audio con una marca de agua inaudible (Perth) que identifica audio
  sintético.
- **Comparar (A/B)**: el mismo párrafo con varias voces y motores, con motor, idioma, acento y
  estilo a la vista, botón *Alternar A/B* y *Usar esta voz*.
- Guiones de hasta **25 000 caracteres (~25 min)**, procesados en segundo plano con progreso.
- Control de velocidad (0,6×–1,4×), muestra de cada voz, reproductor integrado y **descarga MP3**.
- **Historial** guardado en el propio dispositivo (IndexedDB): sobrevive a reinicios del servidor.
- Se instala como app: en Safari → Compartir → *Añadir a pantalla de inicio*.

## Cómo funciona

| Pieza | Qué es |
| --- | --- |
| Interfaz | Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 |
| Motor de voz | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) en ONNX con `@huggingface/transformers`, en la CPU |
| Motor 2 (Space) | [Piper](https://github.com/OHF-Voice/piper1-gpl) (`piper-tts`, GPL-3.0) con voces de `rhasspy/piper-voices` |
| Fonemas | `espeak-ng` (pt-BR; español `es-419`, seseo) → símbolos de Kokoro |
| Audio | `ffmpeg`: tono, EQ, compresión suave, sala por convolución, −16 LUFS y MP3 128 kbps |
| Trabajos | Cola en memoria (una narración a la vez); el MP3 queda 6 h en el servidor |

Flujo: guion → frases (pausas según puntuación y párrafos) → fonemas → voz → silencios del
estilo → efectos → MP3. Se escribe a ffmpeg por partes, así que 25 minutos no llenan la memoria.

Consejos de escritura: `…` hace una pausa de suspenso; una línea en blanco, una pausa larga.

### Motores y voces

| Motor | Licencia | Voces pt-BR | Voces es | Notas |
| --- | --- | --- | --- | --- |
| Kokoro-82M | Apache 2.0 | Dora, Alex, Santos | Lucía, Mateo, Ramón (latinoamericano) | Más expresivo; pt-BR entrenado con pocos datos, por eso la opción de pronuncia "Brasil" |
| Chatterbox (clon) | MIT | tu voz | tu voz | Clona a partir de una muestra; ~4–6× más lento que tiempo real en CPU, rápido con ZeroGPU. Para la velocidad usa `atempo` de ffmpeg (el vocoder de fase de librosa deformaba el timbre) |
| Piper | piper-tts GPL-3.0 · voces con su propia licencia (ver `MODEL_CARD` de cada una) | Faber, Cadu, Jeff | Daniela (Argentina), Elena y Andrés (España) | Entrenado por hablante nativo: acento brasileño auténtico, muy rápido en CPU |

El estilo Terror ya no usa eco múltiple (`aecho`), que repetía finales de palabra: ahora es una
sala corta por convolución, compresión suave y pausas dramáticas que no cortan las frases.

### Integridad de guiones largos

Cada fragmento lleva un índice; el motor debe devolver exactamente uno por fragmento y se
comprueba el orden. `npm test` y `space/tests` verifican con un motor de tonos (sin modelo) que el
MP3 contiene cada fragmento una sola vez, en orden, sin bloques extra por la sala, y que cancelar
y relanzar trabajos funciona. `npm run test:long` narra dos guiones reales de 8 párrafos y Whisper
confirma que cada párrafo aparece una vez y en orden (Whisper se corre en ventanas propias de
≤ 28 s cortadas en silencio, porque su troceado automático salta frases en audios con pausas largas).

## API

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/api/jobs` | `{ text, voiceId, style, speed, pauses?, pitch?, reverb?, compression?, eq?, variation?, ptPhonemes? }` → crea el trabajo (202) |
| `GET` | `/api/jobs/:id` | estado, progreso y posición en cola |
| `DELETE` | `/api/jobs/:id` | cancela |
| `GET` | `/api/jobs/:id/audio` | MP3 terminado |
| `GET` | `/api/preview?voice=&style=` | muestra corta de una voz |
| `POST` | `/api/voice` | `{ audio: base64, consent: true }` → `{ referenceId }` (servidor Python) |
| `GET` | `/api/voice/:id` | `{ exists }`: si el servidor todavía tiene la muestra |
| `POST` | `/api/compare` | mismo cuerpo que `/api/jobs` (≤ 600 caracteres) → MP3 directo, cabeceras `x-engine`, `x-duration` |
| `GET` | `/api/health` | estado y si hace falta clave |

Si defines la variable `ACCESS_KEY`, la API exige la cabecera `x-access-key` (la interfaz la pide
una vez y la guarda en el dispositivo). Recomendado en un servidor público.

## Desarrollo

Requisitos: Node 22, `espeak-ng` y `ffmpeg`.

```bash
npm install
npm run dev            # http://localhost:3000 (la primera generación descarga el modelo, ~330 MB)
npm test               # pruebas unitarias y de integridad (orden, sin repeticiones, cancelación)
npm run test:long      # guiones largos reales verificados con Whisper (WHISPER_MODEL=onnx-community/whisper-small)
npm run test:voice     # genera audio real y lo transcribe con Whisper (descarga ~200 MB)
npm run build && npm start
BASE_URL=http://localhost:3000 npm run test:e2e   # iPhone emulado con Playwright
BASE_URL=http://localhost:7860 CLONE_SAMPLE=muestra.mp3 node tests/e2e-clone.mjs  # Mi voz (Space)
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

**Cuenta nueva:** Hugging Face responde 402 al crear un Space ZeroGPU si la cuenta tiene menos de
30 días. No hay que pagar nada: basta esperar a que la cuenta cumpla 30 días y volver a lanzar el
workflow de despliegue. Mientras tanto, la app funciona igual en local o con Docker.

El clon se puede apagar con `CLONE=0` (no descarga su modelo de ~3 GB). `chatterbox-tts` se
instala sin dependencias al arrancar porque fija versiones viejas de torch y gradio.

Pruebas del servidor Python: `cd space && python -m unittest discover -s tests`.

Para probar el Space en local: `pip install -r space/requirements.txt gradio` y
`cd space && python app.py` (http://localhost:7860).

Rendimiento medido en CPU: ×4 tiempo real con 4 vCPU (3,5 min de audio en 52 s).
