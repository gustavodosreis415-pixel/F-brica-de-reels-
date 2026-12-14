#!/usr/bin/env python3
"""Transcribe la voz con tiempo por palabra (gratis, local) -> palabras.json
Uso: python3 transcribir.py voz.mp3 palabras.json [idioma=es] [modelo=small]
Necesita: pip install faster-whisper  y ffmpeg  (la primera vez baja el modelo, ~500 MB para "small";
si la descarga falla, probá con la variable HF_HUB_DISABLE_XET=1)
Después compará con el guion y corregí el texto de las palabras mal escritas SIN tocar los tiempos.
"""
import sys, json, subprocess
import numpy as np
from faster_whisper import WhisperModel
audio, out = sys.argv[1], sys.argv[2]
lang = sys.argv[3] if len(sys.argv) > 3 else 'es'
model = WhisperModel(sys.argv[4] if len(sys.argv) > 4 else 'small', device='cpu', compute_type='int8')
# el audio lo decodifica ffmpeg (evita problemas de versiones de PyAV)
pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', audio, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True, check=True).stdout
wav = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
segs, _ = model.transcribe(wav, language=lang, word_timestamps=True, vad_filter=False)
words = []
for s in segs:
    for w in s.words:
        t = w.word.strip()
        if t: words.append({'id': f'w{len(words)}', 'text': t, 'start': round(w.start, 2), 'end': round(w.end, 2)})
json.dump(words, open(out, 'w'), ensure_ascii=False, indent=1)
print(len(words), 'palabras ->', out)
