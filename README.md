# Fábrica de reels

Audio de voz + guion → fotos realistas generadas con IA (Gemini) → montaje con
[HyperFrames](https://hyperframes.heygen.com) → reel vertical 1080x1920 con subtítulos palabra por palabra.

## Cómo se usa

Abre una sesión de Claude Code con este repositorio, pásale el audio y el guion, y pídele el reel.
Claude sigue `CLAUDE.md`.

A mano:

```bash
npm run setup
npm run nuevo -- mi-reel          # pon audio y guion.txt en reels/mi-reel/entrada/
npm run transcribir -- mi-reel
# escribir reels/mi-reel/escenas.json (lo hace Claude)
npm run imagenes -- mi-reel
npm run montar -- mi-reel
npm run render -- mi-reel         # → reels/mi-reel/mi-reel.mp4
```

Requisitos: Node 22+, ffmpeg, Chrome/Chromium y una clave de la API de Gemini con facturación activada.
