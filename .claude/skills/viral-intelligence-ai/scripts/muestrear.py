"""Extrae fotogramas locales sin acceso de red. Requiere FFmpeg y ffprobe."""
import math
from pathlib import Path
import subprocess
import sys

def ejecutar(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True, timeout=45).stdout

video = Path(sys.argv[1]).resolve(strict=True)
salida = Path(sys.argv[2])
if not video.is_file() or video.suffix.lower() not in {".mp4", ".mov", ".webm", ".mkv"}:
    raise ValueError("Se requiere un video local MP4, MOV, WebM o MKV")
duracion = float(ejecutar("ffprobe", "-v", "error", "-protocol_whitelist", "file",
    "-show_entries", "format=duration", "-of", "csv=p=0", str(video)).strip())
if not math.isfinite(duracion) or duracion <= 0:
    raise ValueError("Duración inválida")
salida.mkdir(parents=True, exist_ok=False)
tiempos = [x/2 for x in range(10)] + list(range(5, 180, 2))
creados = 0
for t in tiempos:
    if t >= min(duracion, 180):
        break
    destino = salida / f"seg_{t:05.1f}.jpg"
    ejecutar("ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file",
        "-ss", str(t), "-i", str(video), "-map", "0:v:0", "-frames:v", "1",
        "-vf", "scale=600:600:force_original_aspect_ratio=decrease", str(destino))
    if destino.exists() and destino.stat().st_size:
        creados += 1
    else:
        print("Sin muestra en", t)
if not creados:
    raise ValueError("Sin fotogramas disponibles")
print("Duración en segundos", duracion, "Muestras aproximadas", creados)
