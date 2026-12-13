# Brasília e os candangos — animación 3D (three.js toon con contorno)

Mismo motor que `reels/terremotos-acre/3d` (copiado de ahí; `node_modules` es un enlace a `reels/brasil-francia/3d/node_modules`).

Para regenerar (desde esta carpeta):
1. `datos/`: copiar `reels/terremotos-acre/3d/datos/` (mapas estilo Alaska + `estados.json` de Natural Earth; aquí se resalta el Distrito Federal).
2. `python3 datos_voz.py` → `datos/data.js` (palabras de `../palabras.json`).
3. Pruebas: `node render.mjs fotos 1,6,15` y `python3 hoja.py salida/hoja.jpg 1 6 15`.
4. Video: `node render.mjs video 0 21.2 salida/parte_0.mp4` (y 21.2–42.6, 42.6–64 en paralelo), unir con `salida/lista.txt`.
5. Sonido: `python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav`, mezclar con loudnorm -14 LUFS.

Escenas: `src/tomas_mapa.js` (mapa de 1956 en pergamino: la capital pasa de Río al interior) y `src/escenas.js`
(cerrado al amanecer, la ciudad que sube en cámara rápida, la postal que se rompe, el plano piloto, la estaca,
la llegada de los candangos, la obra, los barracos, el accidente, palacio vs. barraco, la inauguración del 21/04/1960,
la ciudad sin terminar, vista aérea actual, y el viejo candango frente al Congreso).
Subtítulos: una palabra por vez, blancos con borde negro, abajo al centro (`src/main.js`).
