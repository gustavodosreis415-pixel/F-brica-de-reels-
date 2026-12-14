# Itaipú en 3D (toon con contorno)

Versión 3D estilizada del reel de Itaipú: Three.js con `MeshToonMaterial` (3 tonos) + `OutlineEffect`
(contorno negro), renderizado en Chromium headless (swiftshader) y capturado fotograma a fotograma.

Para regenerar (en una carpeta de trabajo fuera del repo):
1. `npm i three @fontsource/anton @fontsource/archivo-black` y enlazar `playwright` global en `node_modules/`.
2. Copiar `web/` y `render.mjs`; poner en `web/` las fuentes `anton-latin-400-normal.woff2` y
   `archivo-black-latin-400-normal.woff2`, y generar `web/data.js` (palabras + amplitud de la voz por fotograma).
3. `node render.mjs range 0 1871 video.mp4` (o `stills qa 1,5,9` para pruebas).
4. Sonido: `sound_design.py` de la skill illustrated-audio-video con `cues.json`.

`outline.js` es el `OutlineEffect` de three con un parche para `InstancedMesh`; ojo: hay que poner
`effect.autoClear = true` (si no, no limpia el buffer entre fotogramas).
