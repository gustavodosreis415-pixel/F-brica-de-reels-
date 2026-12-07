"""Voice AI Studio en Hugging Face Spaces (Gradio + ZeroGPU).

- "/"            interfaz web de Voice AI Studio (export estático de Next.js, carpeta static/)
- "/api/..."     misma API REST que la versión Node: trabajos, estado, MP3, muestras, salud
- "/gradio"      interfaz Gradio de respaldo + endpoint "run_job" que ejecuta los trabajos

Los trabajos se ejecutan dentro de un evento de Gradio porque ZeroGPU solo entrega GPU en ese
contexto. La web crea el trabajo por REST, lo lanza con la API de Gradio y consulta el estado por
REST, así puede salir de Safari y volver: el servidor sigue trabajando.
"""

from __future__ import annotations

import hmac
import math
import os
import tempfile
import threading
import time
import uuid
from pathlib import Path

os.environ.setdefault("HF_HUB_DISABLE_PROGRESS_BARS", "1")

import spaces  # noqa: E402  (debe importarse antes que torch en ZeroGPU)
import gradio as gr  # noqa: E402
from fastapi import FastAPI, Request  # noqa: E402
from fastapi.responses import JSONResponse, Response  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

import tts  # noqa: E402

HERE = Path(__file__).parent
JOBS_DIR = Path(os.environ.get("JOBS_DIR", tempfile.gettempdir())) / "voice-studio-jobs"
JOBS_DIR.mkdir(parents=True, exist_ok=True)
TTL = float(os.environ.get("JOB_TTL_HOURS", 6)) * 3600
MAX_QUEUE = int(os.environ.get("MAX_QUEUE", 20))
ACCESS_KEY = os.environ.get("ACCESS_KEY", "")

if os.environ.get("PRELOAD", "1") == "1":
    tts.preload()


def _gpu_duration(phonemes: list[str], voice_id: str, speed: float) -> int:
    # Kokoro en GPU tarda décimas por frase; pedimos poco para tener prioridad en la cola.
    return min(120, 15 + sum(len(p) for p in phonemes) // 400)


@spaces.GPU(duration=_gpu_duration)
def gpu_kokoro(phonemes: list[str], voice_id: str, speed: float):
    return tts.kokoro_batch(phonemes, voice_id, speed, "cuda")


def _gpu_clone_duration(texts: list[str], language: str, ref_id: str, exaggeration: float, speed: float) -> int:
    # Chatterbox es autorregresivo: ~1 s de GPU por cada 2 s de audio (≈ 15 caracteres por segundo).
    return min(180, 30 + sum(len(t) for t in texts) // 25)


@spaces.GPU(duration=_gpu_clone_duration)
def gpu_clone(texts: list[str], language: str, ref_id: str, exaggeration: float, speed: float):
    return tts.clone_batch(texts, language, ref_id, exaggeration, speed, "cuda")


if tts.ZERO_GPU:
    tts.gpu_kokoro = gpu_kokoro
    tts.gpu_clone = gpu_clone

# ---------------------------------------------------------------- trabajos

jobs: dict[str, dict] = {}
lock = threading.Lock()


def public(job: dict) -> dict:
    queued = sorted((j for j in jobs.values() if j["status"] == "queued"), key=lambda j: j["createdAt"])
    running = any(j["status"] == "running" for j in jobs.values())
    pos = next((i + 1 for i, j in enumerate(queued) if j["id"] == job["id"]), 0)
    keys = ("id", "status", "progress", "segmentsDone", "segmentsTotal", "createdAt", "startedAt",
            "finishedAt", "durationSeconds", "error", "voiceId", "style", "speed", "device", "engine",
            "options")
    out = {k: job.get(k) for k in keys}
    out["queuePosition"] = pos
    # Si el visitante se fue antes de que el trabajo arrancara, Gradio puede descartarlo:
    # la web lo relanza cuando ve "stale".
    out["stale"] = job["status"] == "queued" and not running and time.time() * 1000 - job["createdAt"] > 15_000
    return out


def cleanup() -> None:
    now = time.time()
    for jid, job in list(jobs.items()):
        if job.get("finishedAt") and now - job["finishedAt"] / 1000 > TTL:
            Path(job.get("file") or "").unlink(missing_ok=True)
            jobs.pop(jid, None)


OPTION_KEYS = ("pauses", "pitch", "reverb", "compression", "variation")


def parse_options(body: dict) -> dict | str:
    """Controles opcionales. Lo que no venga se toma del estilo."""
    out: dict = {}
    for key in OPTION_KEYS:
        if body.get(key) is None:
            continue
        try:
            val = float(body[key])
        except (TypeError, ValueError):
            return f"Valor inválido para {key}."
        lo, hi = tts.CONTROLS[key]
        if not lo <= val <= hi or math.isnan(val):
            return f"{key} debe estar entre {lo} y {hi}."
        out[key] = round(val, 3)
    if body.get("eq") is not None:
        if body["eq"] not in tts.CATALOG["eq"]:
            return "Ecualización inválida."
        out["eq"] = body["eq"]
    if body.get("ptPhonemes") is not None:
        if body["ptPhonemes"] not in ("classic", "brasil"):
            return "Pronuncia inválida."
        out["pt_phonemes"] = body["ptPhonemes"]
    if body.get("referenceId") is not None:
        out["reference"] = str(body["referenceId"])
    return out


def validate(body: dict, max_chars: int | None = None) -> dict | str:
    text = str(body.get("text") or "").strip()
    max_chars = max_chars or tts.LIMITS["maxChars"]
    if not text:
        return "Escribí o pegá un guion."
    if len(text) > max_chars:
        return f"El texto supera {max_chars:,} caracteres.".replace(",", ".")
    voice = str(body.get("voiceId") or "")
    if voice not in tts.VOICES:
        return "Voz desconocida."
    style = str(body.get("style") or "neutral")
    if style not in tts.STYLES:
        return "Estilo desconocido."
    try:
        speed = float(body.get("speed", tts.STYLES[style]["speed"]))
    except (TypeError, ValueError):
        return "Velocidad inválida."
    if not tts.LIMITS["minSpeed"] <= speed <= tts.LIMITS["maxSpeed"]:
        return f"La velocidad debe estar entre {tts.LIMITS['minSpeed']} y {tts.LIMITS['maxSpeed']}."
    options = parse_options(body)
    if isinstance(options, str):
        return options
    if tts.VOICES[voice]["engine"] not in tts.ENGINES:
        return "Este servidor no tiene ese motor."
    if tts.VOICES[voice].get("needsReference") and tts.reference_path(options.get("reference")) is None:
        return "REFERENCIA: falta la muestra de tu voz (o el servidor se reinició). Volvé a subirla."
    return {"text": text, "voiceId": voice, "style": style, "speed": round(speed, 2), "options": options}


def bad_request(msg: str) -> JSONResponse:
    # code "reference": la web vuelve a subir la muestra de voz y reintenta sola.
    if msg.startswith("REFERENCIA: "):
        return JSONResponse({"error": msg.removeprefix("REFERENCIA: "), "code": "reference"}, status_code=400)
    return JSONResponse({"error": msg}, status_code=400)


def make_options(job: dict) -> tts.Options:
    return tts.Options.from_style(job["style"], speed=job["speed"], **job.get("options", {}))


def create_job(params: dict) -> dict:
    with lock:
        cleanup()
        pending = sum(j["status"] in ("queued", "running") for j in jobs.values())
        if pending >= MAX_QUEUE:
            raise RuntimeError("Hay demasiados trabajos en cola. Probá en unos minutos.")
        job = {**params, "id": str(uuid.uuid4()), "status": "queued", "progress": 0, "segmentsDone": 0,
               "segmentsTotal": 0, "createdAt": time.time() * 1000, "cancel": False}
        jobs[job["id"]] = job
        return job


def run_job(job_id: str) -> str:
    """Ejecuta un trabajo creado por REST. Idempotente: si ya corrió, no hace nada."""
    job = jobs.get(job_id)
    if job is None:
        raise gr.Error("Trabajo no encontrado.")
    with lock:
        if job["status"] != "queued":
            return job["status"]
        job["status"] = "running"
        job["startedAt"] = time.time() * 1000

    def progress(done: int, total: int, device: str) -> None:
        job.update(segmentsDone=done, segmentsTotal=total, progress=done / total, device=device)

    try:
        r = tts.narrate(job["text"], job["voiceId"], make_options(job),
                        on_progress=progress, cancelled=lambda: job["cancel"])
        path = JOBS_DIR / f"{job_id}.mp3"
        path.write_bytes(r.mp3)
        job.update(file=str(path), durationSeconds=r.duration, progress=1, status="done",
                   engine=r.engine, device=r.device)
    except tts.Cancelled:
        job["status"] = "cancelled"
    except Exception as exc:  # noqa: BLE001
        job.update(status="error", error=str(exc))
        print(f"[job {job_id}] {exc!r}", flush=True)
    finally:
        job["finishedAt"] = time.time() * 1000
    return job["status"]


# ---------------------------------------------------------------- interfaz Gradio de respaldo


def gradio_narrate(text: str, voice_label: str, style_label: str, speed: float, key: str):
    if ACCESS_KEY and not hmac.compare_digest(key or "", ACCESS_KEY):
        raise gr.Error("Clave de acceso incorrecta.")
    voice = next(v["id"] for v in tts.VOICES.values() if _voice_label(v) == voice_label)
    style = next(s["id"] for s in tts.STYLES.values() if s["label"] == style_label)
    params = validate({"text": text, "voiceId": voice, "style": style, "speed": speed})
    if isinstance(params, str):
        raise gr.Error(params.removeprefix("REFERENCIA: "))
    job = create_job(params)
    run_job(job["id"])
    if job["status"] != "done":
        raise gr.Error(job.get("error") or "Falló la generación.")
    return job["file"]


def _voice_label(v: dict) -> str:
    lang = "🇧🇷" if v["language"] == "pt-br" else "🇪🇸"
    engine = tts.CATALOG["engines"][v["engine"]]["label"]
    return f"{lang} {v['name']} · {engine} — {v['description']}"


with gr.Blocks(title="Voice AI Studio") as demo:
    gr.Markdown("## Voice AI Studio · interfaz de respaldo\nLa interfaz principal está en la raíz del Space.")
    with gr.Row():
        with gr.Column():
            g_text = gr.Textbox(label="Guion", lines=8, max_length=tts.LIMITS["maxChars"])
            g_voice = gr.Dropdown([_voice_label(v) for v in tts.VOICES.values()
                                   if v["engine"] in tts.ENGINES and not v.get("needsReference")], label="Voz",
                                  value=_voice_label(tts.VOICES["pm_alex"]))
            g_style = gr.Radio([s["label"] for s in tts.STYLES.values()], label="Estilo", value="Natural")
            g_speed = gr.Slider(tts.LIMITS["minSpeed"], tts.LIMITS["maxSpeed"], value=1, step=0.01, label="Velocidad")
            g_key = gr.Textbox(label="Clave de acceso", type="password", visible=bool(ACCESS_KEY))
            g_btn = gr.Button("Generar audio", variant="primary")
        g_out = gr.Audio(label="Resultado", type="filepath")
    g_btn.click(gradio_narrate, [g_text, g_voice, g_style, g_speed, g_key], g_out, api_name="narrate")
    gr.api(run_job, api_name="run_job")

demo.queue(default_concurrency_limit=1, max_size=MAX_QUEUE)

# ---------------------------------------------------------------- API REST + web

app = FastAPI(title="Voice AI Studio")


def denied(req: Request) -> JSONResponse | None:
    if not ACCESS_KEY:
        return None
    given = req.headers.get("x-access-key") or req.query_params.get("key") or ""
    if hmac.compare_digest(given, ACCESS_KEY):
        return None
    return JSONResponse({"error": "Clave de acceso incorrecta."}, status_code=401)


@app.get("/api/health")
def health(req: Request):
    return {"ok": True, "needsKey": bool(ACCESS_KEY), "authorized": denied(req) is None,
            "backend": "gradio", "gpu": tts.ZERO_GPU, "engines": tts.ENGINES,
            "features": ["compare", "controls", "piper"] + (["clone"] if "clone" in tts.ENGINES else [])}


@app.post("/api/jobs")
async def post_job(req: Request):
    if (d := denied(req)) is not None:
        return d
    try:
        body = await req.json()
    except Exception:  # noqa: BLE001
        body = {}
    params = validate(body if isinstance(body, dict) else {})
    if isinstance(params, str):
        return bad_request(params)
    try:
        job = create_job(params)
    except RuntimeError as exc:
        return JSONResponse({"error": str(exc)}, status_code=429)
    return JSONResponse(public(job), status_code=202)


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str, req: Request):
    if (d := denied(req)) is not None:
        return d
    job = jobs.get(job_id)
    if job is None:
        return JSONResponse({"error": "Trabajo no encontrado (puede haber expirado)."}, status_code=404)
    return JSONResponse(public(job), headers={"cache-control": "no-store"})


def cancel_job(job_id: str) -> bool:
    job = jobs.get(job_id)
    if not job or job["status"] not in ("queued", "running"):
        return False
    job["cancel"] = True
    if job["status"] == "queued":
        job.update(status="cancelled", finishedAt=time.time() * 1000)
    return True


@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: str, req: Request):
    if (d := denied(req)) is not None:
        return d
    return {"cancelled": cancel_job(job_id)}


@app.get("/api/jobs/{job_id}/audio")
def get_audio(job_id: str, req: Request):
    if (d := denied(req)) is not None:
        return d
    job = jobs.get(job_id)
    if not job or job["status"] != "done" or not job.get("file"):
        return JSONResponse({"error": "Audio no disponible."}, status_code=404)
    path = Path(job["file"])
    if not path.exists():
        return JSONResponse({"error": "El audio expiró en el servidor."}, status_code=410)
    data = path.read_bytes()
    return Response(data, media_type="audio/mpeg", headers={
        "content-disposition": f'attachment; filename="voice-ai-studio-{job_id[:8]}.mp3"',
        "cache-control": "private, max-age=3600",
    })


SAMPLES = {
    "pt-br": "Às vezes, a verdade é mais estranha do que qualquer ficção. E esta história… é real.",
    "es": "A veces, la verdad es más extraña que cualquier ficción. Y esta historia… es real.",
}
_preview_cache: dict[str, bytes] = {}
_preview_lock = threading.Lock()


@app.get("/api/preview")
def preview(req: Request, voice: str = "", style: str = "neutral"):
    if (d := denied(req)) is not None:
        return d
    v, s = tts.VOICES.get(voice), tts.STYLES.get(style)
    if not v or not s or v.get("needsReference") or v["engine"] not in tts.ENGINES:
        return JSONResponse({"error": "Voz o estilo inválido."}, status_code=400)
    key = f"{voice}:{style}"
    with _preview_lock:  # muestras cortas en CPU (fuera de un evento no hay GPU)
        if key not in _preview_cache:
            _preview_cache[key] = tts.narrate(SAMPLES[v["language"]], voice, tts.Options.from_style(style),
                                              use_gpu=False).mp3
    return Response(_preview_cache[key], media_type="audio/mpeg",
                    headers={"cache-control": "private, max-age=86400"})


MAX_REFERENCE_BYTES = 8 * 1024 * 1024


@app.post("/api/voice")
async def upload_voice(req: Request):
    """Muestra para clonar una voz. Solo con consentimiento: la voz debe ser tuya o tener permiso."""
    if (d := denied(req)) is not None:
        return d
    if "clone" not in tts.ENGINES:
        return JSONResponse({"error": "Este servidor no tiene el clon de voz."}, status_code=400)
    import base64
    import binascii

    try:
        body = await req.json()
    except Exception:  # noqa: BLE001
        body = {}
    if not isinstance(body, dict) or body.get("consent") is not True:
        return JSONResponse({"error": "Confirmá que la voz es tuya o que tenés permiso para clonarla."},
                            status_code=400)
    try:
        data = base64.b64decode(str(body.get("audio") or ""), validate=True)
    except (binascii.Error, ValueError):
        return JSONResponse({"error": "Audio inválido."}, status_code=400)
    if not data or len(data) > MAX_REFERENCE_BYTES:
        return JSONResponse({"error": "La muestra debe pesar menos de 8 MB (unos 30 s bastan)."},
                            status_code=400)
    import anyio

    try:
        ref_id = await anyio.to_thread.run_sync(tts.save_reference, data)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    return {"referenceId": ref_id}


@app.get("/api/voice/{ref_id}")
def voice_status(req: Request, ref_id: str):
    if (d := denied(req)) is not None:
        return d
    return {"exists": tts.reference_path(ref_id) is not None}


_compare_lock = threading.Lock()


@app.post("/api/compare")
async def compare(req: Request):
    """Mismo párrafo con una voz/motor: muestra corta y síncrona para la comparación A/B."""
    if (d := denied(req)) is not None:
        return d
    try:
        body = await req.json()
    except Exception:  # noqa: BLE001
        body = {}
    params = validate(body if isinstance(body, dict) else {}, tts.LIMITS["maxCompareChars"])
    if isinstance(params, str):
        return bad_request(params)

    def run() -> tts.NarrationResult:
        with _compare_lock:  # una muestra a la vez: no satura la CPU
            return tts.narrate(params["text"], params["voiceId"], make_options(params), use_gpu=False)

    import anyio

    try:
        r = await anyio.to_thread.run_sync(run)
    except Exception as exc:  # noqa: BLE001
        return JSONResponse({"error": str(exc)}, status_code=500)
    v = tts.VOICES[params["voiceId"]]
    return Response(r.mp3, media_type="audio/mpeg", headers={
        "cache-control": "no-store",
        "x-engine": r.engine, "x-voice": v["id"], "x-duration": f"{r.duration:.2f}",
    })


app = gr.mount_gradio_app(app, demo, path="/gradio")

static_dir = HERE / "static"
if static_dir.is_dir():
    app.mount("/", StaticFiles(directory=static_dir, html=True), name="web")
else:
    @app.get("/")
    def root():
        return Response('<a href="/gradio">Voice AI Studio</a>', media_type="text/html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 7860)))
