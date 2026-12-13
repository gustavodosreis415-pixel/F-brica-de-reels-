# Bolivia tuvo mar — animación 3D (three.js toon con contorno)

Mismo motor que la animación "Persecución" (rama `claude/car-chase-animation-video-b8ul3a`): `MeshToonMaterial`
+ `OutlineEffect`, render en Chromium headless (swiftshader) cuadro por cuadro. Mapas: ráster Natural Earth
(color natural con relieve) sobre alturas reales (tiles Terrarium de AWS).

Para regenerar (desde esta carpeta):
1. `npm install`
2. Datos del mapa: ver encabezado de `prep_mapa.py` (descarga Natural Earth y tiles de altura) → `datos/`.
3. `python3 datos_voz.py` → `datos/data.js` (palabras + amplitud de la voz para la boca del personaje).
4. Pruebas: `node render.mjs fotos 3.8,9.5,33` y `python3 hoja.py salida/hoja.jpg 3.8 9.5 33`.
5. Video: `node render.mjs video 0 21 salida/parte_0.mp4` (y 21–42, 42–63 en paralelo), unir con concat.
6. Sonido: `python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav`, mezclar con loudnorm -14 LUFS.

Escenas: `src/apertura.js` (reel de playa en el celular + personaje), `src/tomas_mapa.js` (mapas),
`src/historia.js` (desierto, salitre, tren, Antofagasta 1879, costa, tratado, mina, Armada).
