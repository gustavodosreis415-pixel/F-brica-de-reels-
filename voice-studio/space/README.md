---
title: Voice AI Studio
emoji: 🎙️
colorFrom: purple
colorTo: pink
sdk: gradio
sdk_version: 6.33.0
python_version: "3.12"
app_file: app.py
pinned: false
license: apache-2.0
short_description: Narración neural en portugués de Brasil y español
models:
  - hexgrad/Kokoro-82M
---

# Voice AI Studio

Narración neural en 🇧🇷 portugués de Brasil y 🇪🇸 español con el modelo abierto
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0): 6 voces, estilos Natural,
Documental, Misterio y Terror, guiones de hasta ~25 minutos, descarga MP3 e historial en el
dispositivo.

Corre en **ZeroGPU**: la voz se genera en GPU cuando hay cupo y, si no, sigue en CPU.
La interfaz principal está en la raíz; `/gradio` es una interfaz de respaldo.

Código fuente: carpeta `voice-studio/` del repositorio de GitHub (este Space se genera con
`scripts/build-space.sh`; no editar aquí).
