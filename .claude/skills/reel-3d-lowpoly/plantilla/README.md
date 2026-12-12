> Plantilla copiada del reel "¿Brasil limita con Francia?". Al usarla: cambiar textos, NUMS, tomas, DUR y rutas de audio; prep_mapa.py está acá mismo.

# ¿Brasil limita con Francia? — animación 3D (three.js toon con contorno)

Mismo motor que `reels/bolivia-mar/3d` (MeshToonMaterial + OutlineEffect, Chromium headless cuadro por cuadro).

Para regenerar (desde esta carpeta):
1. `npm install`
2. `datos/`: `sa_color.jpg`, `sa_h8.png` y `geo.json` salen de `reels/bolivia-mar/3d/prep_mapa.py`
   (Natural Earth + alturas Terrarium), con `geo.json` ampliado a BRA, FRA (solo Guayana), SUR, GUY, VEN,
   COL, PER, BOL, ECU, PRY, ARG, URY, CHL. `mundo.jpg`: el ráster mundial de Natural Earth a 2048x1024 (globo).
3. `python3 datos_voz.py` → `datos/data.js`.
4. Pruebas: `node render.mjs fotos 1,6,15` y `python3 hoja.py salida/hoja.jpg 1 6 15`.
5. Video: `node render.mjs video 0 21 salida/parte_0.mp4` (y 21–42, 42–62.5 en paralelo), unir con concat.
6. Sonido: `python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav`, mezclar con loudnorm -14 LUFS.

Escenas: `src/tomas_mapa.js` (portada, frontera 730 km, disputa/arbitraje 1900, final) y `src/escenas.js`
(Cayena, euros, UE, votación, selva, Kourou 1968, globo, ruta, puente del Oyapoque, bandera).
