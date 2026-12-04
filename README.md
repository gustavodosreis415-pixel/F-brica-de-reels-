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
npm run esqueleto -- mi-reel      # propone escenas; Claude escribe los prompts
npm run imagenes -- mi-reel
npm run hoja -- mi-reel           # revisar todas las imágenes de un vistazo
npm run reel -- mi-reel           # montar + render → reels/mi-reel/mi-reel.mp4
```

Requisitos: Node 22+, ffmpeg, Chrome/Chromium y una clave de la API de Gemini con facturación activada.
