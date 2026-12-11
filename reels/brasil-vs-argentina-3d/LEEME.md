# Brasil vs Argentina — 3D low poly

Recreación en 3D low poly del reel "Brasil vs Argentina" (mismo audio, 61,8 s).

- `entrada/voz.mp3` — audio del video original.
- `palabras.json` — transcripción con tiempos (faster-whisper medium).
- `modelos/` — todos los modelos 3D, hechos con **Sculta** (`*.sculta`). `gen-mapa.mjs` genera
  `mapa.sculta` desde Natural Earth 110m (paquete `world-atlas`). Exportar cada uno:
  `npx -y sculta-3d eval --scene --out glb/<nombre>.glb modelos/<nombre>.sculta`
- `escena/` — animación (three.js carga los .glb de Sculta y los anima; HUD en HTML).
  `node escena/render.mjs <dir_trabajo> [--fotos 1,5] [--desde N --hasta M]` renderiza cuadro a
  cuadro con Chromium (SwiftShader, sin GPU). `<dir_trabajo>` necesita `node_modules` con
  three, esbuild, playwright, @fontsource/montserrat y la carpeta `glb/`.
- MP4 final: `ffmpeg -framerate 30 -i cuadros/f%05d.jpg -i entrada/voz.mp3 ... brasil-vs-argentina-3d.mp4`.
