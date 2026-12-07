"""Pruebas de integridad de narraciones largas y de la cola de trabajos (sin modelos: motor falso).

Ejecutar desde space/:  python -m unittest discover -s tests -v
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
import threading
import time
import unittest
import unicodedata
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
os.environ.setdefault("PRELOAD", "0")

import tts  # noqa: E402

RATE = 24_000
TONE = 0.25  # segundos de tono por fragmento
# Frecuencias distinguibles tras el MP3 (pasos de 60 Hz entre 300 y ~3000 Hz).
FREQS = [300 + 60 * i for i in range(45)]


def words(s: str) -> list[str]:
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.findall(r"[a-z0-9]+", s)


def long_script(paragraphs: int, sentences: int = 6) -> str:
    """Guion largo sin repeticiones: cada frase lleva un marcador único."""
    lines = []
    for p in range(paragraphs):
        frases = [f"O capítulo {p} parte {s} revela um segredo diferente, marcado como item{p}x{s}."
                  for s in range(sentences)]
        if p % 3 == 0:
            frases[2] = frases[2][:-1] + "…"
        lines.append(" ".join(frases))
    return "\n\n".join(lines)


def tone_synth(calls: list[int], delay: float = 0.0):
    """Motor falso: cada fragmento es un tono cuya frecuencia codifica su índice."""

    def synth(batch, voice, opts):
        out = []
        for seg in batch:
            calls.append(seg.index)
            t = np.arange(int(RATE * TONE)) / RATE
            out.append((0.5 * np.sin(2 * np.pi * FREQS[seg.index % len(FREQS)] * t)).astype(np.float32))
        if delay:
            time.sleep(delay)
        return out

    return synth


def decode(mp3: bytes, rate: int = 44_100) -> np.ndarray:
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1",
                          "-ar", str(rate), "pipe:1"], input=mp3, capture_output=True, check=True).stdout
    return np.frombuffer(pcm, dtype=np.float32)


def tone_sequence(pcm: np.ndarray, rate: int = 44_100) -> list[int]:
    """Detecta los tramos con sonido y devuelve el índice de frecuencia de cada uno."""
    win = int(rate * 0.01)
    env = np.sqrt(np.convolve(pcm ** 2, np.ones(win) / win, mode="same"))
    loud = env > 0.05 * env.max()
    seq, i = [], 0
    while i < loud.size:
        if not loud[i]:
            i += 1
            continue
        j = i
        while j < loud.size and loud[j]:
            j += 1
        if j - i > rate * 0.1:
            block = pcm[i:j] * np.hanning(j - i)
            spec = np.abs(np.fft.rfft(block))
            f = np.fft.rfftfreq(j - i, 1 / rate)[spec.argmax()]
            seq.append(int(np.argmin([abs(f - x) for x in FREQS])))
        i = j
    return seq


class SegmentationTests(unittest.TestCase):
    def test_no_se_pierden_ni_repiten_palabras(self):
        text = long_script(60)  # ~25 000 caracteres
        self.assertGreater(len(text), 20_000)
        segs = tts.segment_text(text)
        self.assertEqual(words(" ".join(s.text for s in segs)), words(text))

    def test_orden_y_parrafos(self):
        text = long_script(12)
        segs = tts.segment_text(text)
        self.assertEqual([s.index for s in segs], list(range(len(segs))))
        paragraphs = [s.paragraph for s in segs]
        self.assertEqual(paragraphs, sorted(paragraphs))
        self.assertEqual(len(set(s.text for s in segs)), len(segs), "frase duplicada")
        markers = re.findall(r"item\d+x\d+", " ".join(s.text for s in segs))
        self.assertEqual(markers, re.findall(r"item\d+x\d+", text))

    def test_frases_largas_se_parten_sin_perder_texto(self):
        long = ", ".join(f"palabra{i} con algo más de texto" for i in range(60)) + "."
        segs = tts.segment_text(long)
        self.assertGreater(len(segs), 1)
        self.assertTrue(all(len(s.text) <= tts.LIMITS["maxSegmentChars"] for s in segs))
        self.assertEqual(words(" ".join(s.text for s in segs)), words(long))


class NarrationTests(unittest.TestCase):
    def narrate(self, text, style="neutral", **kw):
        calls: list[int] = []
        r = tts.narrate(text, "pm_alex", tts.Options.from_style(style), synth=tone_synth(calls),
                        rate=RATE, batch_size=7, **kw)
        return r, calls

    def test_cada_fragmento_una_vez_y_en_orden(self):
        text = long_script(30)
        r, calls = self.narrate(text)
        n = len(tts.segment_text(text))
        self.assertEqual(calls, list(range(n)))
        self.assertEqual(r.order, list(range(n)))
        self.assertEqual(r.segments, n)

    def test_el_mp3_contiene_todos_los_fragmentos_en_orden(self):
        text = long_script(5, sentences=8)  # 40 fragmentos, frecuencias únicas
        r, _ = self.narrate(text)
        n = len(tts.segment_text(text))
        self.assertEqual(tone_sequence(decode(r.mp3)), list(range(n)))

    def test_duracion_del_mp3_corresponde_al_guion(self):
        text = long_script(20)
        r, _ = self.narrate(text, style="terror")
        pcm = decode(r.mp3)
        self.assertAlmostEqual(pcm.size / 44_100, r.duration, delta=0.2)
        n = len(tts.segment_text(text))
        self.assertGreater(r.duration, n * TONE)

    def test_reverb_no_repite_fragmentos(self):
        """Con el estilo Terror la sala no debe crear tramos nuevos (ecos que repiten sílabas)."""
        text = long_script(2, sentences=8)
        r, _ = self.narrate(text, style="terror")
        seq = tone_sequence(decode(r.mp3))
        self.assertEqual(len(seq), len(tts.segment_text(text)))

    def test_cancelacion(self):
        calls: list[int] = []
        flag = {"stop": False}

        def progress(done, total, dev):
            flag["stop"] = True

        with self.assertRaises(tts.Cancelled):
            tts.narrate(long_script(10), "pm_alex", tts.Options(), synth=tone_synth(calls), rate=RATE,
                        batch_size=5, on_progress=progress, cancelled=lambda: flag["stop"])
        self.assertEqual(calls, list(range(5)))

    def test_motor_que_pierde_fragmentos_falla(self):
        def broken(batch, voice, opts):
            return [np.zeros(100, np.float32)] * (len(batch) - 1)

        with self.assertRaises(RuntimeError):
            tts.narrate("Uma frase. Outra frase.", "pm_alex", tts.Options(), synth=broken, rate=RATE)

    def test_controles_construyen_filtros_validos(self):
        for style in tts.STYLES:
            graph, ir = tts.effects(RATE, tts.Options.from_style(style))
            self.assertIn("loudnorm", graph)
            self.assertNotIn("aecho", graph, "nada de eco repetido")
        graph, ir = tts.effects(RATE, tts.Options(pitch=-2, reverb=0.2, compression=0.5))
        self.assertTrue(ir)
        self.assertIn("asetrate", graph)


class JobQueueTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import app  # noqa: PLC0415

        cls.app = app
        cls.calls: list[int] = []
        cls.orig = tts._default_synth
        tts._default_synth = lambda devices, use_gpu: tone_synth(cls.calls, delay=0.2)

    @classmethod
    def tearDownClass(cls):
        tts._default_synth = cls.orig

    def new_job(self, text="Uma frase. Outra frase.\n\nFim."):
        p = self.app.validate({"text": text, "voiceId": "pm_alex", "style": "misterio"})
        self.assertIsInstance(p, dict)
        return self.app.create_job(p)

    def test_trabajo_completo_y_relanzamiento_idempotente(self):
        job = self.new_job()
        self.calls.clear()
        self.assertEqual(self.app.run_job(job["id"]), "done")
        n = len(self.calls)
        self.assertEqual(self.app.run_job(job["id"]), "done")  # el relanzamiento no repite trabajo
        self.assertEqual(len(self.calls), n)
        self.assertTrue(Path(job["file"]).exists())

    def test_cancelar_en_cola(self):
        job = self.new_job()
        self.calls.clear()
        self.assertTrue(self.app.cancel_job(job["id"]))
        self.assertEqual(self.app.run_job(job["id"]), "cancelled")
        self.assertEqual(self.calls, [], "un trabajo cancelado no debe sintetizar nada")
        self.assertFalse(self.app.cancel_job(job["id"]))

    def test_cancelar_en_curso_y_la_cola_sigue(self):
        job = self.new_job(long_script(30))
        t = threading.Thread(target=self.app.run_job, args=(job["id"],))
        t.start()
        while job.get("segmentsDone", 0) == 0 and job["status"] != "done":
            time.sleep(0.01)
        self.assertTrue(self.app.cancel_job(job["id"]))
        t.join(10)
        self.assertEqual(job["status"], "cancelled")
        self.assertNotIn("file", job)
        nxt = self.new_job()
        self.assertEqual(self.app.run_job(nxt["id"]), "done")

    def test_error_no_bloquea_la_cola(self):
        job = self.new_job()
        orig = tts._default_synth

        def boom(devices, use_gpu):
            def s(batch, voice, opts):
                raise ValueError("motor caído")
            return s

        tts._default_synth = boom
        try:
            self.assertEqual(self.app.run_job(job["id"]), "error")
        finally:
            tts._default_synth = orig
        self.assertIn("motor caído", job["error"])
        self.assertEqual(self.app.run_job(self.new_job()["id"]), "done")

    def test_trabajo_descartado_se_marca_para_relanzar(self):
        job = self.new_job()
        job["createdAt"] -= 20_000
        self.assertTrue(self.app.public(job)["stale"])
        self.assertEqual(self.app.run_job(job["id"]), "done")
        self.assertFalse(self.app.public(job)["stale"])

    def test_validacion_de_controles(self):
        ok = self.app.validate({"text": "Oi", "voiceId": "piper-faber", "style": "terror", "pitch": -2,
                                "reverb": 0.1, "pauses": 1.2, "variation": 0.5})
        self.assertIsInstance(ok, dict)
        self.assertEqual(ok["options"]["pitch"], -2)
        self.assertIsInstance(self.app.validate({"text": "Oi", "voiceId": "pm_alex", "reverb": 3}), str)
        self.assertIsInstance(self.app.validate({"text": "Oi", "voiceId": "pm_alex", "pitch": "x"}), str)


class CloneVoiceTests(unittest.TestCase):
    """Clon de voz: muestra con consentimiento, validación y cola (sin el modelo real)."""

    @classmethod
    def setUpClass(cls):
        import app  # noqa: PLC0415
        from fastapi.testclient import TestClient  # noqa: PLC0415

        cls.app = app
        cls.client = TestClient(app.app)

    def sample(self, seconds: float) -> bytes:
        return subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i",
                               f"sine=f=180:d={seconds}", "-f", "mp3", "pipe:1"], capture_output=True, check=True).stdout

    def upload(self, data: bytes, consent=True):
        import base64  # noqa: PLC0415

        return self.client.post("/api/voice", json={"audio": base64.b64encode(data).decode(), "consent": consent})

    def test_exige_consentimiento(self):
        r = self.upload(self.sample(8), consent=False)
        self.assertEqual(r.status_code, 400)
        self.assertIn("permiso", r.json()["error"])

    def test_muestra_corta_rechazada(self):
        r = self.upload(self.sample(2))
        self.assertEqual(r.status_code, 400)
        self.assertIn("5 segundos", r.json()["error"])

    def test_subir_validar_y_narrar(self):
        r = self.upload(self.sample(8))
        self.assertEqual(r.status_code, 200)
        ref = r.json()["referenceId"]
        self.assertTrue(self.client.get(f"/api/voice/{ref}").json()["exists"])
        self.assertEqual(self.upload(self.sample(8)).json()["referenceId"], ref)  # misma muestra, mismo id
        # Sin muestra: error con código para que la web la vuelva a subir.
        r = self.client.post("/api/jobs", json={"text": "Oi.", "voiceId": "mi-voz"})
        self.assertEqual((r.status_code, r.json().get("code")), (400, "reference"))
        p = self.app.validate({"text": "Oi.", "voiceId": "mi-voz", "referenceId": ref})
        self.assertIsInstance(p, dict)
        opts = self.app.make_options(p)
        self.assertEqual(opts.reference, ref)
        # El clon procesa en lotes chicos y conserva orden e integridad.
        calls: list[int] = []
        batches: list[int] = []

        def synth(batch, voice, o):
            batches.append(len(batch))
            self.assertEqual(o.reference, ref)
            return tone_synth(calls)(batch, voice, o)

        text = long_script(3)
        res = tts.narrate(text, "mi-voz", opts, synth=synth, rate=RATE)
        self.assertEqual(res.order, list(range(res.segments)))
        self.assertLessEqual(max(batches), 4)
        self.assertEqual(res.engine, "clone")

    def test_velocidad_del_clon_con_atempo(self):
        pcm = np.sin(np.linspace(0, 2000, 24_000)).astype(np.float32)
        self.assertEqual(len(tts.time_stretch(pcm, 24_000, 1.0)), 24_000)
        slow = tts.time_stretch(pcm, 24_000, 0.9)
        self.assertAlmostEqual(len(slow) / 24_000, 1 / 0.9, delta=0.03)

    def test_id_de_muestra_invalido(self):
        self.assertIsNone(tts.reference_path("../../etc/passwd"))
        self.assertFalse(self.client.get("/api/voice/zzzz").json()["exists"])


if __name__ == "__main__":
    unittest.main()
