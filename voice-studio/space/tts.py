"""Motor de narración de Voice AI Studio (servidor Python: Hugging Face Spaces / ZeroGPU).

Pipeline: guion -> frases -> motor TTS (Kokoro o Piper) -> pausas -> posproducción ffmpeg -> MP3.

- Kokoro-82M (Apache 2.0) con PyTorch: en la GPU de ZeroGPU si hay cupo, si no en CPU.
- Piper (modelos VITS entrenados por idioma/hablante, p. ej. voces brasileñas nativas) con
  onnxruntime en CPU: muy rápido.

Los controles se separan en dos grupos y se nombran por lo que realmente hacen:
- Motor TTS: velocidad (ambos motores) y variación de entonación (solo Piper: noise_scale).
- Posproducción (efectos de audio, no emociones del modelo): pausas, tono, reverberación,
  compresión y ecualización.
Voces, estilos (valores por defecto de esos controles) y límites salen de catalog.json.
"""

from __future__ import annotations

import json
import math
import os
import re
import subprocess
import tempfile
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

import numpy as np

HERE = Path(__file__).parent
CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
VOICES = {v["id"]: v for v in CATALOG["voices"]}
STYLES = {s["id"]: s for s in CATALOG["styles"]}
LIMITS = CATALOG["limits"]
CONTROLS = CATALOG["controls"]
KOKORO_RATE = 24_000
KOKORO_REPO = os.environ.get("KOKORO_REPO", "hexgrad/Kokoro-82M")
PIPER_REPO = os.environ.get("PIPER_REPO", "rhasspy/piper-voices")
ZERO_GPU = bool(os.environ.get("SPACES_ZERO_GPU"))
FFMPEG = os.environ.get("FFMPEG_BIN", "ffmpeg")
CACHE = Path(os.environ.get("TTS_CACHE_DIR", Path(tempfile.gettempdir()) / "voice-studio-cache"))
CACHE.mkdir(parents=True, exist_ok=True)
# "clone" (Chatterbox) se puede apagar con CLONE=0 si el servidor no tiene memoria para él.
ENGINES = [e for e in ("kokoro", "piper", "clone") if e in CATALOG["engines"]
           and (e != "clone" or os.environ.get("CLONE", "1") == "1")]
CLONE_RATE = 24_000
REFS = CACHE / "refs"
REFS.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------- opciones


@dataclass
class Options:
    speed: float = 1.0
    pauses: float = 1.0  # multiplicador de los silencios entre frases
    pitch: float = 0.0  # semitonos (efecto de posproducción)
    reverb: float = 0.0  # proporción de sala (0 = seca)
    compression: float = 0.2  # 0..1
    eq: str = "flat"
    variation: float | None = None  # Piper: 0..1 -> noise_scale; None = valor del modelo
    pt_phonemes: str = "classic"  # Kokoro pt-BR: "classic" (misaki) | "brasil" (espeak rhasspy)
    reference: str | None = None  # clon (Chatterbox): id de la muestra de voz subida

    @staticmethod
    def from_style(style_id: str, **overrides) -> "Options":
        s = STYLES[style_id]
        o = Options(speed=s["speed"], pauses=s["pauses"], pitch=s["pitch"], reverb=s["reverb"],
                    compression=s["compression"], eq=s["eq"])
        for k, v in overrides.items():
            if v is not None:
                setattr(o, k, v)
        return o


def _clamp(name: str, value: float) -> float:
    lo, hi = CONTROLS[name]
    return min(hi, max(lo, value))


# ---------------------------------------------------------------- texto (igual que text.ts)


@dataclass
class Segment:
    text: str
    pause_after: str  # sentence | paragraph | ellipsis | none
    index: int = 0
    paragraph: int = 0


def normalize_text(text: str) -> str:
    text = re.sub(r"\r\n?", "\n", text)
    text = re.sub(r"[‘’´`]", "'", text)
    text = re.sub(r"[«»„“”]", '"', text)
    text = re.sub(r"\.{3,}", "…", text)
    text = text.replace("–", "—")
    text = re.sub(r"[\t  ]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


_ABBREV = re.compile(r"\b(Sr|Sra|Dr|Dra|Prof|Sto|Sta|etc|vs|nº|n)\.$", re.I)


def _split_sentences(paragraph: str) -> list[str]:
    out, buf = [], ""
    for m in re.findall(r"[^.!?…]+(?:[.!?…]+[\"')\]]*|$)", paragraph):
        buf += m
        t = buf.strip()
        if _ABBREV.search(t):
            continue
        if t:
            out.append(t)
        buf = ""
    if buf.strip():
        out.append(buf.strip())
    return out


def _split_long(sentence: str, limit: int) -> list[str]:
    if len(sentence) <= limit:
        return [sentence]
    out, cur = [], ""
    for part in re.split(r"(?<=[,;:—])\s+", sentence):
        if len((cur + " " + part).strip()) > limit and cur:
            out.append(cur.strip())
            cur = part
        else:
            cur = (cur + " " + part).strip()
    if cur:
        out.append(cur.strip())
    final = []
    for p in out:
        if len(p) <= limit:
            final.append(p)
            continue
        c = ""
        for w in p.split(" "):
            if len(c + " " + w) > limit and c:
                final.append(c.strip())
                c = w
            else:
                c = (c + " " + w).strip()
        if c:
            final.append(c)
    return final


def segment_text(text: str) -> list[Segment]:
    limit = LIMITS["maxSegmentChars"]
    segments: list[Segment] = []
    paragraphs = [p.strip() for p in normalize_text(text).split("\n") if p.strip()]
    for pi, paragraph in enumerate(paragraphs):
        sentences = [s for sent in _split_sentences(paragraph) for s in _split_long(sent, limit)]
        for i, s in enumerate(sentences):
            if not re.search(r"\w", s):
                continue
            if i == len(sentences) - 1:
                pause = "paragraph"
            elif re.search(r"…[\"')\]]*$", s):
                pause = "ellipsis"
            elif re.search(r"[.!?][\"')\]]*$", s):
                pause = "sentence"
            else:
                pause = "none"
            segments.append(Segment(s, pause, len(segments), pi))
    if segments:
        segments[-1].pause_after = "none"
    return segments


# ---------------------------------------------------------------- fonemas

_g2p: dict[str, object] = {}
_g2p_lock = threading.Lock()
# Diptongos y africadas sin "tie" (espeak de rhasspy) -> símbolos de Kokoro.
_CLUSTERS = [("aɪ", "I"), ("aʊ", "W"), ("eɪ", "A"), ("oʊ", "O"), ("ɔɪ", "Y"), ("tʃ", "ʧ"), ("dʒ", "ʤ")]


def espeak_voice(language: str) -> str:
    # Español: seseo latinoamericano (es-419) en lugar del castellano con θ.
    return "es-419" if language == "es" else language


def phonemize(text: str, language: str, variant: str = "classic") -> str:
    if language == "pt-br" and variant == "brasil":
        from piper_tts.phonemize_espeak import EspeakPhonemizer

        with _g2p_lock:
            ph = _g2p.get("rhasspy")
            if ph is None:
                ph = _g2p["rhasspy"] = EspeakPhonemizer()
            sents = ph.phonemize("pt-br", text)  # type: ignore[attr-defined]
        s = " ".join("".join(x) for x in sents)
        for a, b in _CLUSTERS:
            s = s.replace(a, b)
        return s.strip()
    from misaki import espeak

    lang = espeak_voice(language)
    with _g2p_lock:
        g2p = _g2p.get(lang)
        if g2p is None:
            g2p = _g2p[lang] = espeak.EspeakG2P(language=lang)
        ps, _ = g2p(text)  # type: ignore[operator]
    return ps.strip()


# ---------------------------------------------------------------- Kokoro

_models: dict[str, object] = {}
_packs: dict[str, object] = {}
_model_lock = threading.Lock()


def _kokoro(device: str):
    import torch
    from kokoro import KModel

    with _model_lock:
        m = _models.get(device)
        if m is None:
            m = _models[device] = KModel(repo_id=KOKORO_REPO).to(device).eval()
        return m, torch


def _pack(voice_id: str):
    import torch
    from huggingface_hub import hf_hub_download

    pack = _packs.get(voice_id)
    if pack is None:
        path = hf_hub_download(repo_id=KOKORO_REPO, filename=f"voices/{voice_id}.pt")
        pack = _packs[voice_id] = torch.load(path, weights_only=True)
    return pack


def kokoro_batch(phonemes: list[str], voice_id: str, speed: float, device: str) -> list[np.ndarray]:
    model, torch = _kokoro(device)
    pack = _pack(voice_id)
    out = []
    with torch.no_grad():
        for ps in phonemes:
            if not ps:
                out.append(np.zeros(0, dtype=np.float32))
                continue
            ps = ps[:510]
            audio = model(ps, pack[len(ps) - 1].to(device), speed)
            out.append(audio.detach().float().cpu().numpy())
    return out


# GPU: app.py lo reemplaza por una versión con @spaces.GPU cuando hay ZeroGPU.
gpu_kokoro: Callable[[list[str], str, float], list[np.ndarray]] | None = None

# ---------------------------------------------------------------- Clon de voz (Chatterbox, MIT)
# Clona una voz a partir de una muestra de 5 a 30 s. El paquete chatterbox-tts fija versiones
# viejas de torch/gradio, así que se instala sin dependencias (ya están en requirements.txt).

CHATTERBOX_VERSION = "0.1.7"
_clone_models: dict[str, object] = {}
_clone_lock = threading.Lock()  # las condiciones de la voz viven en el modelo: una síntesis a la vez
_clone_conds: dict[str, tuple[str, float]] = {}
_REF_ID = re.compile(r"^[0-9a-f]{16}$")


def ensure_chatterbox() -> None:
    try:
        import chatterbox  # noqa: F401
    except ImportError:
        import sys

        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--no-deps",
                        f"chatterbox-tts=={CHATTERBOX_VERSION}"], check=True)


def _chatterbox(device: str):
    with _model_lock:
        m = _clone_models.get(device)
        if m is None:
            ensure_chatterbox()
            from chatterbox.mtl_tts import ChatterboxMultilingualTTS

            m = _clone_models[device] = ChatterboxMultilingualTTS.from_pretrained(device=device)
        return m


def save_reference(data: bytes) -> str:
    """Guarda una muestra de voz (cualquier formato de audio) como WAV 24 kHz mono, máx. 30 s."""
    import hashlib

    ref_id = hashlib.sha256(data).hexdigest()[:16]
    dst = REFS / f"{ref_id}.wav"
    if dst.exists():
        return ref_id
    src = REFS / f"{ref_id}.upload"
    src.write_bytes(data)
    try:
        proc = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-t", "30",
                               "-ac", "1", "-ar", str(CLONE_RATE), "-af", "highpass=f=60,loudnorm=I=-18",
                               str(dst)], capture_output=True)
        if proc.returncode != 0:
            raise ValueError("No se pudo leer el audio. Probá con MP3, M4A o WAV.")
        seconds = dst.stat().st_size / 2 / CLONE_RATE
        if seconds < 5:
            dst.unlink(missing_ok=True)
            raise ValueError("La muestra es muy corta: necesita al menos 5 segundos de voz.")
    finally:
        src.unlink(missing_ok=True)
    return ref_id


def reference_path(ref_id: str | None) -> Path | None:
    if not ref_id or not _REF_ID.match(ref_id):
        return None
    p = REFS / f"{ref_id}.wav"
    return p if p.exists() else None


def clone_exaggeration(variation: float | None) -> float:
    # "Variación" en la interfaz → exageración de Chatterbox (0.5 = neutra).
    return 0.5 if variation is None else round(0.25 + 0.6 * _clamp("variation", variation), 3)


def clone_batch(texts: list[str], language: str, ref_id: str, exaggeration: float, speed: float,
                device: str) -> list[np.ndarray]:
    path = reference_path(ref_id)
    if path is None:
        raise ValueError("La muestra de tu voz ya no está en el servidor. Volvé a subirla.")
    model = _chatterbox(device)
    lang = "pt" if language.startswith("pt") else "es"
    out = []
    with _clone_lock:
        if _clone_conds.get(device) != (ref_id, exaggeration):
            model.prepare_conditionals(str(path), exaggeration=exaggeration)
            _clone_conds[device] = (ref_id, exaggeration)
        for text in texts:
            wav = model.generate(text, language_id=lang, exaggeration=exaggeration, cfg_weight=0.5,
                                 temperature=0.8)
            pcm = wav.squeeze(0).detach().float().cpu().numpy()
            out.append(time_stretch(pcm.astype(np.float32), CLONE_RATE, speed))
    return out


def time_stretch(pcm: np.ndarray, rate: int, speed: float) -> np.ndarray:
    """Chatterbox no tiene velocidad: atempo de ffmpeg (WSOLA) conserva el timbre.
    (El vocoder de fase de librosa lo deformaba: similitud con la voz 0,95 → 0,83.)"""
    if abs(speed - 1) <= 0.01 or pcm.size == 0:
        return pcm
    proc = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-f", "f32le", "-ar", str(rate), "-ac", "1",
                           "-i", "pipe:0", "-af", f"atempo={speed:.4f}", "-f", "f32le", "pipe:1"],
                          input=pcm.tobytes(), capture_output=True, check=True)
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


gpu_clone: Callable[[list[str], str, str, float, float], list[np.ndarray]] | None = None

# ---------------------------------------------------------------- Piper

_piper: dict[str, object] = {}
_piper_lock = threading.Lock()


def _piper_voice(voice: dict):
    from huggingface_hub import hf_hub_download
    from piper_tts import PiperVoice

    with _piper_lock:
        v = _piper.get(voice["model"])
        if v is None:
            onnx = hf_hub_download(PIPER_REPO, voice["model"] + ".onnx")
            cfg = hf_hub_download(PIPER_REPO, voice["model"] + ".onnx.json")
            v = _piper[voice["model"]] = PiperVoice.load(onnx, cfg)
        return v


def piper_rate(voice: dict) -> int:
    return _piper_voice(voice).config.sample_rate  # type: ignore[attr-defined]


def piper_synth(text: str, voice: dict, opts: Options) -> np.ndarray:
    from piper_tts import SynthesisConfig

    v = _piper_voice(voice)
    cfg = SynthesisConfig(speaker_id=voice.get("speaker"), length_scale=1.0 / opts.speed)
    if opts.variation is not None:
        x = _clamp("variation", opts.variation)
        cfg.noise_scale = 0.3 + 0.6 * x  # variación de entonación del modelo
        cfg.noise_w_scale = 0.4 + 0.6 * x  # variación del ritmo de fonemas
    parts = []
    for chunk in v.synthesize(text, cfg):  # type: ignore[attr-defined]
        parts.append(chunk.audio_float_array * 0.9)
        parts.append(np.zeros(int(v.config.sample_rate * 0.08), dtype=np.float32))  # type: ignore[attr-defined]
    return np.concatenate(parts[:-1]) if parts else np.zeros(0, dtype=np.float32)


# ---------------------------------------------------------------- utilidades de audio


def trim_silence(pcm: np.ndarray, rate: int, threshold: float = 0.002) -> np.ndarray:
    """Quita silencios del borde sin cortar finales suaves (margen + fundido)."""
    idx = np.flatnonzero(np.abs(pcm) >= threshold)
    if idx.size == 0:
        return np.zeros(0, dtype=np.float32)
    head, tail = int(rate * 0.03), int(rate * 0.09)
    out = pcm[max(0, idx[0] - head): min(pcm.size, idx[-1] + tail)].astype(np.float32).copy()
    fade = min(out.size, int(rate * 0.02))
    if fade:
        out[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
        out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    return out


def impulse_response(rate: int) -> Path:
    """Respuesta al impulso sintética de sala (ruido rosa con caída exponencial y predelay)."""
    path = CACHE / f"ir_{rate}.wav"
    if not path.exists():
        tmp = path.with_suffix(".tmp.wav")
        subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi",
                        "-i", f"anoisesrc=d=1.4:c=pink:r={rate}:a=0.6:s=7",
                        "-af", "afade=t=out:st=0:d=1.4:curve=exp,highpass=f=300,lowpass=f=4200,"
                               "adelay=22,volume=0.6", "-ac", "1", str(tmp)], check=True)
        tmp.replace(path)
    return path


def effects(rate: int, opts: Options) -> tuple[str, bool]:
    """Cadena de posproducción. Devuelve (filter_complex, usa_respuesta_al_impulso)."""
    chain: list[str] = []
    pitch = _clamp("pitch", opts.pitch)
    if abs(pitch) >= 0.05:
        f = 2 ** (pitch / 12)
        chain += [f"asetrate={round(rate * f)}", f"aresample={rate}", f"atempo={1 / f:.5f}"]
    chain += CATALOG["eq"].get(opts.eq, CATALOG["eq"]["flat"])
    comp = _clamp("compression", opts.compression)
    if comp > 0:
        chain.append(f"acompressor=threshold={-12 - 10 * comp:.1f}dB:ratio={1 + 2.5 * comp:.2f}"
                     f":attack=20:release=250:knee=6:makeup={1 + 0.5 * comp:.2f}")
    rev = _clamp("reverb", opts.reverb)
    tail = f"{CATALOG['loudnorm']},aresample=44100"
    if rev <= 0:
        return f"[0:a]{','.join(chain)},{tail}[out]", False
    return (f"[0:a]{','.join(chain)},asplit=2[dry][wsrc];"
            f"[wsrc][1:a]afir=gtype=peak[wet];"
            f"[dry][wet]amix=inputs=2:weights='1 {rev:.3f}':normalize=0:duration=first,{tail}[out]"), True


# ---------------------------------------------------------------- narración completa


class Cancelled(Exception):
    pass


@dataclass
class NarrationResult:
    mp3: bytes
    duration: float
    segments: int
    engine: str
    device: str = "cpu"
    order: list[int] = field(default_factory=list)  # índices sintetizados, en orden (pruebas)


Synth = Callable[[list["Segment"], dict, Options], list[np.ndarray]]


def _default_synth(device_log: list[str], use_gpu: bool) -> Synth:
    def synth(batch: list[Segment], voice: dict, opts: Options) -> list[np.ndarray]:
        if voice["engine"] == "piper":
            device_log.append("cpu")
            return [piper_synth(s.text, voice, opts) for s in batch]
        if voice["engine"] == "clone":
            args = ([s.text for s in batch], voice["language"], opts.reference or "",
                    clone_exaggeration(opts.variation), opts.speed)
            if use_gpu and gpu_clone is not None:
                try:
                    out = gpu_clone(*args)
                    device_log.append("gpu")
                    return out
                except ValueError:
                    raise
                except Exception as exc:  # noqa: BLE001
                    print(f"[tts] GPU no disponible para el clon, sigo en CPU: {exc}", flush=True)
            device_log.append("cpu")
            return clone_batch(*args, "cpu")
        phonemes = [phonemize(s.text, voice["language"], opts.pt_phonemes) for s in batch]
        if use_gpu and gpu_kokoro is not None:
            try:
                out = gpu_kokoro(phonemes, voice["id"], opts.speed)
                device_log.append("gpu")
                return out
            except Exception as exc:  # cupo agotado, cola llena, visitante desconectado…
                print(f"[tts] GPU no disponible, sigo en CPU: {exc}", flush=True)
        device_log.append("cpu")
        return kokoro_batch(phonemes, voice["id"], opts.speed, "cpu")

    return synth



def engine_rate(voice: dict) -> int:
    if voice["engine"] == "clone":
        return CLONE_RATE
    return piper_rate(voice) if voice["engine"] == "piper" else KOKORO_RATE


def narrate(
    text: str,
    voice_id: str,
    opts: Options,
    on_progress: Callable[[int, int, str], None] | None = None,
    cancelled: Callable[[], bool] = lambda: False,
    batch_size: int = 24,
    use_gpu: bool = True,
    synth: Synth | None = None,
    rate: int | None = None,
) -> NarrationResult:
    voice = VOICES.get(voice_id)
    if not voice:
        raise ValueError("Voz desconocida.")
    segments = segment_text(text)
    if not segments:
        raise ValueError("El guion está vacío.")
    opts.speed = min(LIMITS["maxSpeed"], max(LIMITS["minSpeed"], opts.speed))
    if voice["engine"] == "clone":
        if synth is None and reference_path(opts.reference) is None:
            raise ValueError("Falta la muestra de tu voz (o el servidor se reinició). Volvé a subirla.")
        batch_size = min(batch_size, 4)  # el clon es más lento: progreso más frecuente
    pause_scale = _clamp("pauses", opts.pauses)
    base = CATALOG["pauses"]
    devices: list[str] = []
    synth = synth or _default_synth(devices, use_gpu)
    rate = rate or engine_rate(voice)

    graph, needs_ir = effects(rate, opts)
    cmd = [FFMPEG, "-hide_banner", "-loglevel", "error",
           "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "pipe:0"]
    if needs_ir:
        cmd += ["-i", str(impulse_response(rate))]
    cmd += ["-filter_complex", graph, "-map", "[out]", "-ac", "1",
            "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1"]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    chunks: list[bytes] = []
    errs: list[bytes] = []
    reader = threading.Thread(target=lambda: chunks.append(ff.stdout.read()), daemon=True)  # type: ignore[union-attr]
    err_reader = threading.Thread(target=lambda: errs.append(ff.stderr.read()), daemon=True)  # type: ignore[union-attr]
    reader.start()
    err_reader.start()
    samples = 0
    order: list[int] = []

    def write(pcm: np.ndarray) -> None:
        nonlocal samples
        ff.stdin.write(pcm.astype(np.float32).tobytes())  # type: ignore[union-attr]
        samples += pcm.size

    try:
        write(np.zeros(int(rate * 0.15), dtype=np.float32))
        done = 0
        for start in range(0, len(segments), batch_size):
            if cancelled():
                raise Cancelled()
            batch = segments[start:start + batch_size]
            audio = synth(batch, voice, opts)
            if len(audio) != len(batch):
                raise RuntimeError("El motor devolvió un número de fragmentos distinto al pedido.")
            for seg, pcm in zip(batch, audio):
                order.append(seg.index)
                write(trim_silence(np.asarray(pcm, dtype=np.float32), rate))
                last = seg.index == len(segments) - 1
                gap = 0.6 if last else base[seg.pause_after] * (pause_scale if seg.pause_after != "none" else 1)
                write(np.zeros(int(rate * gap), dtype=np.float32))
            done += len(batch)
            if on_progress:
                on_progress(done, len(segments), _device_label(devices))
    except BaseException:
        ff.kill()
        ff.wait()
        reader.join()
        err_reader.join()
        for pipe in (ff.stdin, ff.stdout, ff.stderr):
            pipe.close()  # type: ignore[union-attr]
        raise
    ff.stdin.close()  # type: ignore[union-attr]
    ff.wait()
    reader.join()
    err_reader.join()
    ff.stdout.close()  # type: ignore[union-attr]
    ff.stderr.close()  # type: ignore[union-attr]
    if ff.returncode != 0:
        raise RuntimeError(f"ffmpeg falló: {b''.join(errs).decode(errors='ignore')}")
    return NarrationResult(b"".join(chunks), samples / rate, len(segments), voice["engine"],
                           _device_label(devices), order)


def _device_label(devices: list[str]) -> str:
    s = set(devices)
    return "gpu+cpu" if s == {"gpu", "cpu"} else (devices[-1] if devices else "cpu")


def preload(engines: list[str] | None = None) -> None:
    """Descarga modelos y voces. En ZeroGPU Kokoro se crea en 'cuda' al importar (lo exige)."""
    engines = engines or ENGINES
    if "kokoro" in engines:
        _kokoro("cpu")
        if ZERO_GPU:
            _kokoro("cuda")
        for v in VOICES.values():
            if v["engine"] == "kokoro":
                _pack(v["id"])
    if "piper" in engines:
        for v in VOICES.values():
            if v["engine"] == "piper":
                _piper_voice(v)
    if "clone" in engines:
        _chatterbox("cpu")
        if ZERO_GPU:
            _chatterbox("cuda")


if __name__ == "__main__":  # python tts.py <voz> <estilo> "Texto…" salida.mp3
    import sys

    vid, sid, txt, dst = sys.argv[1:5]
    t0 = time.time()
    r = narrate(txt, vid, Options.from_style(sid), on_progress=lambda d, t, dev: print(f"{d}/{t} {dev}"))
    Path(dst).write_bytes(r.mp3)
    print(f"{r.engine}: {r.duration:.1f} s de audio en {time.time() - t0:.1f} s")
