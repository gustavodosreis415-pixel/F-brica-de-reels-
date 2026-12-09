# Rally 2.5D para YouTube

Implementa `rally_25d_youtube_spec.ts`: 12,56 s, 3840x2160, 60 fps, Rec.709, −14 LUFS.

- `pista.mjs`: terreno, curva de horquilla, coreografía del auto (llega al vértice a ≈6,2 s) y
  cámara virtual (zoom, temblor y desvío de encuadre de los `timelineKeyframes`). La usan la
  imagen y el audio, así que van sincronizados.
- `escena.mjs` + `index.html`: escena Three.js en capas con profundidad real:
  fondo de bosque (pinos y otoñales), taludes con vallas y espectadores, asfalto con marcas de
  frenada, pianos rojo/blanco y pila de neumáticos, auto rojo #2 "Classic" (genérico, sin marcas
  reales) con alerón y llantas blancas, polvo, maleza en primer plano. Sol filtrado con sombras,
  niebla, desenfoque por distancia, viñeta 0,18 y grano 0,04.
- `audio.mjs`: sintetiza las capas de `audioConfig.events` (ambiente, motor con las curvas de
  tono, paso con Doppler, cambios y petardeos, neumáticos), paneadas según dónde está el auto.
- `render.mjs` / `render_paralelo.sh`: Chromium headless fotograma a fotograma → ffmpeg, en 4 tramos
  paralelos (≈55 min en 4 núcleos). Subfotogramas para el desenfoque de movimiento en el paso.

```bash
npm install
npm run fotos     # capturas de control en salida/
npm run todo      # audio + render 4K60 en 4 tramos paralelos + mezcla → salida/rally_25d_4k60.mp4
```

Si tienes el `video_1.mp4` original, para usar su sonido en vez del sintetizado:
`ffmpeg -i video_1.mp4 -vn -ar 48000 salida/audio.wav` y luego `./mezclar.sh`.
