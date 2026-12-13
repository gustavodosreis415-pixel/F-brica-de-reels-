# Terremotos en Acre — animación 3D (three.js toon con contorno)

Mismo motor que `reels/brasil-francia/3d` (copiado de ahí; `node_modules` es un enlace a esa carpeta) (MeshToonMaterial + OutlineEffect, Chromium headless cuadro por cuadro).

Para regenerar (desde esta carpeta):
1. `npm install`
2. `datos/`: `sa_color.jpg`, `sa_h8.png` y `geo.json` salen de `reels/bolivia-mar/3d/prep_mapa.py`
   (Natural Earth + alturas Terrarium), con `geo.json` ampliado a BRA, FRA (solo Guayana), SUR, GUY, VEN,
   COL, PER, BOL, ECU, PRY, ARG, URY, CHL. `mundo.jpg`: el ráster mundial de Natural Earth a 2048x1024 (globo).
3. `python3 datos_voz.py` → `datos/data.js`.
4. Pruebas: `node render.mjs fotos 1,6,15` y `python3 hoja.py salida/hoja.jpg 1 6 15`.
5. Video: `node render.mjs video 0 21.2 salida/parte_0.mp4` (y 21.2–42.4, 42.4–63.6 en paralelo), unir con concat.
6. Sonido: `python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav`, mezclar con loudnorm -14 LUFS.

Extra: `datos/estados.json` = estados de Brasil de Natural Earth `ne_50m_admin_1` (Acre resaltado, bordes de estados).

Escenas: `src/tomas_mapa.js` (Acre/epicentro, São Paulo–Río 360 km, fosa y placa de Nazca) y `src/escenas.js`
(calle de Tarauacá, vaso y grieta, cuarto con mesa firme, sismógrafo, ciudad que cae, corte de la Tierra con
hipocentro a 614 km, placas y Andes, ruptura profunda, globo con 12 zonas, calle y lugar abierto).
