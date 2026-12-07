"""Motor de narración de Voice AI Studio para Hugging Face Spaces (ZeroGPU).

Es el mismo pipeline que la versión Node (src/lib/tts): guion -> frases -> fonemas espeak-ng ->
Kokoro-82M -> pausas del estilo -> efectos ffmpeg -> MP3. Aquí Kokoro corre con PyTorch: en la
GPU de ZeroGPU cuando está disponible y, si no (cupo agotado, visitante desconectado o ejecución
local), en la CPU. Las voces, estilos y límites salen de catalog.json, compartido con la web.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import numpy as np

HERE = Path(__file__).parent
CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
VOICES = {v["id"]: v for v in CATALOG["voices"]}
STYLES = {s["id"]: s for s in CATALOG["styles"]}
LIMITS = CATALOG["limits"]
SAMPLE_RATE = 24_000
REPO_ID = os.environ.get("KOKORO_REPO", "hexgrad/Kokoro-82M")
ZERO_GPU = bool(os.environ.get("SPACES_ZERO_GPU"))
FFMPEG = os.environ.get("FFMPEG_BIN", "ffmpeg")

# ---------------------------------------------------------------- texto (igual que text.ts)


@dataclass
class Segment:
    text: str
    pause_after: str  # sentence | paragraph | ellipsis | none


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
    for paragraph in [p.strip() for p in normalize_text(text).split("\n") if p.strip()]:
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
            segments.append(Segment(s, pause))
    if segments:
        segments[-1].pause_after = "none"
    return segments


# ---------------------------------------------------------------- fonemas

_g2p: dict[str, object] = {}
_g2p_lock = threading.Lock()


def phonemize(text: str, language: str) -> str:
    from misaki import espeak  # import diferido: carga espeak-ng

    with _g2p_lock:
        g2p = _g2p.get(language)
        if g2p is None:
            g2p = _g2p[language] = espeak.EspeakG2P(language=language)
        ps, _ = g2p(text)  # type: ignore[operator]
    return ps.strip()


# ---------------------------------------------------------------- modelo

_models: dict[str, object] = {}
_voices: dict[str, object] = {}
_model_lock = threading.Lock()


def _model(device: str):
    import torch
    from kokoro import KModel

    with _model_lock:
        m = _models.get(device)
        if m is None:
            m = KModel(repo_id=REPO_ID).to(device).eval()
            _models[device] = m
        return m, torch


def _voice_pack(voice_id: str):
    import torch
    from huggingface_hub import hf_hub_download

    pack = _voices.get(voice_id)
    if pack is None:
        path = hf_hub_download(repo_id=REPO_ID, filename=f"voices/{voice_id}.pt")
        pack = _voices[voice_id] = torch.load(path, weights_only=True)
    return pack


def preload() -> None:
    """Descarga modelo y voces. En ZeroGPU el modelo se crea en 'cuda' al importar (lo exige)."""
    _model("cpu")
    if ZERO_GPU:
        _model("cuda")
    for vid in VOICES:
        _voice_pack(vid)


def synth_batch(phonemes: list[str], voice_id: str, speed: float, device: str) -> list[np.ndarray]:
    model, torch = _model(device)
    pack = _voice_pack(voice_id)
    out = []
    with torch.no_grad():
        for ps in phonemes:
            if not ps:
                out.append(np.zeros(0, dtype=np.float32))
                continue
            ps = ps[:510]
            ref = pack[len(ps) - 1].to(device)
            audio = model(ps, ref, speed)
            out.append(trim_silence(audio.detach().float().cpu().numpy()))
    return out


def trim_silence(pcm: np.ndarray, threshold: float = 0.004) -> np.ndarray:
    idx = np.flatnonzero(np.abs(pcm) >= threshold)
    if idx.size == 0:
        return np.zeros(0, dtype=np.float32)
    pad = int(SAMPLE_RATE * 0.03)
    return pcm[max(0, idx[0] - pad): min(pcm.size, idx[-1] + pad)].astype(np.float32)


# GPU: se reemplaza en app.py por una versión decorada con @spaces.GPU cuando hay ZeroGPU.
gpu_synth: Callable[[list[str], str, float], list[np.ndarray]] | None = None

# ---------------------------------------------------------------- narración completa


class Cancelled(Exception):
    pass


def filter_chain(style_id: str) -> str:
    return ",".join([*STYLES[style_id]["filters"], CATALOG["loudnorm"]])


def narrate(
    text: str,
    voice_id: str,
    style_id: str,
    speed: float,
    on_progress: Callable[[int, int, str], None] | None = None,
    cancelled: Callable[[], bool] = lambda: False,
    batch_size: int = 24,
    use_gpu: bool = True,
) -> tuple[bytes, float, int]:
    """Devuelve (mp3, duración en segundos, frases)."""
    voice = VOICES.get(voice_id)
    style = STYLES.get(style_id)
    if not voice or not style:
        raise ValueError("Voz o estilo desconocido.")
    segments = segment_text(text)
    if not segments:
        raise ValueError("El guion está vacío.")

    pauses = {
        "paragraph": style["pauseParagraph"],
        "ellipsis": style["pauseEllipsis"],
        "sentence": style["pauseSentence"],
        "none": 0.12,
    }
    ff = subprocess.Popen(
        [FFMPEG, "-hide_banner", "-loglevel", "error",
         "-f", "f32le", "-ar", str(SAMPLE_RATE), "-ac", "1", "-i", "pipe:0",
         "-af", filter_chain(style_id), "-ar", "44100", "-ac", "1",
         "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1"],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    chunks: list[bytes] = []
    reader = threading.Thread(target=lambda: chunks.append(ff.stdout.read()), daemon=True)  # type: ignore[union-attr]
    reader.start()
    samples = 0

    def write(pcm: np.ndarray) -> None:
        nonlocal samples
        ff.stdin.write(pcm.astype(np.float32).tobytes())  # type: ignore[union-attr]
        samples += pcm.size

    device_used = "cpu"
    try:
        write(np.zeros(int(SAMPLE_RATE * 0.15), dtype=np.float32))
        done = 0
        for start in range(0, len(segments), batch_size):
            if cancelled():
                raise Cancelled()
            batch = segments[start:start + batch_size]
            phonemes = [phonemize(s.text, voice["language"]) for s in batch]
            audio = None
            if use_gpu and gpu_synth is not None:
                try:
                    audio = gpu_synth(phonemes, voice_id, speed)
                    device_used = "gpu"
                except Exception as exc:  # cupo agotado, cola llena, visitante desconectado…
                    print(f"[tts] GPU no disponible, sigo en CPU: {exc}", flush=True)
            if audio is None:
                audio = synth_batch(phonemes, voice_id, speed, "cpu")
                device_used = "cpu" if device_used != "gpu" else "gpu+cpu"
            for i, (seg, pcm) in enumerate(zip(batch, audio)):
                write(pcm)
                last = start + i == len(segments) - 1
                write(np.zeros(int(SAMPLE_RATE * (0.6 if last else pauses[seg.pause_after])), dtype=np.float32))
            done += len(batch)
            if on_progress:
                on_progress(done, len(segments), device_used)
    except BaseException:
        ff.kill()
        ff.wait()
        raise
    ff.stdin.close()  # type: ignore[union-attr]
    ff.wait()
    reader.join()
    if ff.returncode != 0:
        raise RuntimeError(f"ffmpeg falló: {ff.stderr.read().decode(errors='ignore')}")  # type: ignore[union-attr]
    return b"".join(chunks), samples / SAMPLE_RATE, len(segments)


if __name__ == "__main__":  # prueba rápida: python tts.py pf_dora terror "Texto…" salida.mp3
    import sys

    vid, sid, txt, dst = sys.argv[1:5]
    t0 = time.time()
    mp3, dur, n = narrate(txt, vid, sid, STYLES[sid]["speed"], on_progress=lambda d, t, dev: print(f"{d}/{t} {dev}"))
    Path(dst).write_bytes(mp3)
    print(f"{dur:.1f} s de audio en {time.time() - t0:.1f} s")
