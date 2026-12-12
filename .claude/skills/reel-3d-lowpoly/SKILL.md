---
name: reel-3d-lowpoly
description: Formato fijo de @elmapaen60segundos (El Mapa en 60 Segundos) para reels explicativos en animación 3D low-poly (mapas, países, cifras, historia). Usar SIEMPRE que el usuario mande un video/audio con fondo blanco (la narración) + el guion o prompt de la animación, o pida "un reel/video como el de Alaska / estados grandes / Turkmenistán / Bolivia / Brasil-Francia". Copia el formato de esos reels: three.js toon con contorno, mapas satelitales con relieve, números enormes, subtítulos palabra por palabra, voz original intacta, 1080x1920 a 30 fps. Con cada reel también hace un carrusel 4:5.
---

# Reel 3D low-poly (formato bloqueado del usuario)

## ESTILO BLOQUEADO — nunca cambiar (palabras del usuario)

> Animación 3D low-poly detallada y colorida, vertical 9:16 1080x1920, 30 fps, todo en movimiento,
> ninguna escena parada ni imagen reciclada. Primer frame = portada: imagen brillante del tema +
> texto enorme del gancho, que se entienda sin sonido. Mapas con relieve/satélite, país destacado
> con contorno y brillo, etiquetas chicas con flechas, sin placas blancas grandes. Números clave
> ENORMES en pantalla 1 segundo cuando la voz los dice. Subtítulos palabra por palabra, blanco con
> borde negro, abajo al centro. Personaje solo si el prompt lo pide, dentro de la escena, adulto
> detallado. Usar el audio del video blanco tal cual: no cambiar voz, velocidad ni duración
> (61-63 s). Terminar exactamente en la pregunta final, sin outro. Si el prompt y el audio no
> coinciden, avisar antes de renderizar.

Esto manda sobre `CLAUDE.md`, sobre las reglas base y sobre cualquier otra skill de video
(illustrated-audio-video, hyperframes, etc.). Si algo choca, gana este bloque.

## La cuenta: @elmapaen60segundos — El Mapa en 60 Segundos

- **Qué es**: geografía en 1 minuto, videos verticales de 61-63 s en español.
- **Público**: latinoamericanos curiosos, 18-44, que scrollean reels de datos y mapas.
- **Objetivo**: seguidores y comentarios; no vende nada todavía. CTA = guardar, compartir, comentar.
- **Estilo**: gancho que se demuestra en la primera imagen, cifra concreta en los segundos 3-8,
  números enormes, CTA pegado a la revelación.
- **Temas que retienen**: fronteras imposibles pero reales (Bolivia tuvo mar, Brasil-Francia, isla
  España/Francia), rankings con pregunta visual (Alaska), útil para emigrar.
- **Regla de datos**: datos reales verificados, nunca inventar cifras. Si no se puede verificar, se
  marca **[VERIFICAR]** (en el guion, en el carrusel y en el aviso al usuario) y no se pone en pantalla
  como si fuera seguro. Si una cifra del audio parece mal, avisar antes de renderizar.

## Qué manda el usuario

1. **Video con fondo blanco** (o audio): trae la narración. Es la voz final.
2. **Guion / prompt de la animación**: qué se ve en cada parte.

No hay que generar voz (no aplicar acá la nota de "guion → audio"): la voz ya viene en el video blanco.

## Paso 0 — Chequeos antes de animar

- Extraer el audio **sin recodificar ni tocar** tiempo: `ffmpeg -i video.mp4 -vn -c:a copy reels/<slug>/entrada/voz.m4a`
  (si el códec no entra en .m4a, usar `-c:a pcm_s16le voz.wav`). Nada de atempo, recortes, normalizar la voz sola ni cambiar de voz.
- Duración con `ffprobe`: debe estar entre **61 y 63 s**. Si no, avisar al usuario (no estirar ni cortar).
- Transcribir (`npm run transcribir -- <slug>` → `palabras.json`) y corregir palabras contra el guion sin tocar tiempos.
- **Comparar guion/prompt vs audio**. Si no coinciden (frases distintas, cifras distintas, orden distinto,
  falta o sobra una parte), **avisar y preguntar antes de renderizar**. No inventar la solución en silencio.
- Comprobar cada cifra del guion con fuentes; la que no se pueda verificar va marcada [VERIFICAR] en el aviso al usuario.
- Ubicar en `palabras.json` el segundo exacto de: la pregunta final (el video termina cuando termina esa
  palabra + ~0,3 s, sin outro ni logo), y cada número clave.

## Motor (copiar, no reinventar)

Plantilla en `.claude/skills/reel-3d-lowpoly/plantilla/` (copia del reel "¿Brasil limita con Francia?",
el más reciente; antes: Bolivia tuvo mar, Isla de los Faisanes, Turkmenistán, estados grandes/Alaska).

```bash
mkdir -p reels/<slug>/3d && cp -r .claude/skills/reel-3d-lowpoly/plantilla/. reels/<slug>/3d/
cd reels/<slug>/3d && npm install && mkdir -p datos salida
```

- `src/base.js` — renderer three.js, `MeshToonMaterial` + `OutlineEffect` (contorno negro), sombras,
  cielo degradado, luces. `DUR` = duración real del audio.
- `src/main.js` — línea de tiempo de tomas, golpe de zoom en cada corte, overlay 2D:
  `bigText` (texto enorme con borde), `label`/`labelAt` (etiqueta chica oscura con flecha a un punto 3D),
  `NUMS` (números enormes 1 s), `drawSubs` (subtítulos). `window.renderFrame(f)` devuelve el cuadro.
- `src/mapa.js` + `prep_mapa.py` — mapa 3D con color satelital natural (Natural Earth NE1_HR_LC_SR_W),
  relieve real (tiles Terrarium), fronteras de `ne_10m_admin_0_countries`, máscaras por país para
  resaltar con color, contorno y brillo. Cambiar `LON0/LON1/LAT0/LAT1` y la lista de países (`want`).
- `src/tomas_mapa.js` — tomas de mapa (portada, zooms, fronteras dibujándose). `src/escenas.js`,
  `src/modelos.js`, `src/mundo.js` — escenas 3D low-poly (ciudades, autos, gente, objetos, globo).
- `datos_voz.py` → `datos/data.js` (palabras + amplitud por cuadro). Cambiar la ruta del audio.
- `render.mjs` — Chromium headless (swiftshader), cuadro por cuadro a ffmpeg x264 CRF 17.
- `sonido.py` — voz + camas de ambiente + efectos sintetizados. `limitar_efectos.py` — tope por efecto.
- `hoja.py` — mosaico de capturas para revisar.

Cada toma es `{ t0, render(t, lt, dur), overlay?(t, lt, dur), noPunch? }`; corta en el inicio de una palabra.

## Reglas visuales (cómo cumplir el estilo)

- **Portada (cuadro 0)**: la imagen más brillante y clara del tema (país iluminado en el mapa, objeto
  protagonista) + gancho en 2 líneas con `bigText` (blanco + amarillo `#FFD60A`, Anton, ~150–170 px,
  arriba, ~y 300–470). Legible sin sonido. Sin golpe de zoom (`noPunch`). Subtítulos apagados mientras
  está el gancho en pantalla.
- **Todo se mueve**: cada toma tiene cámara animada (dolly, órbita, zoom, paneo) y algo vivo en la escena
  (agua, autos, gente, banderas, nubes, brillo pulsante). Nunca un cuadro quieto, nunca repetir la misma
  toma/encuadre ni reciclar una escena. Tomas de ~1,5–4 s.
- **Mapas**: satélite con relieve exagerado, país del tema resaltado con color, contorno grueso y brillo;
  los demás atenuados. Fronteras/rutas se dibujan animadas. Etiquetas **chicas** (`label`, ~36 px, fondo
  oscuro translúcido, borde blanco) con flecha al lugar. **Prohibido** placas/cartelones blancos grandes.
- **Números clave**: agregar a `NUMS` con el segundo exacto en que la voz los dice; aparecen enormes
  (~330 px, amarillo con borde negro, golpe de escala) durante **1 s**. Además, la escena muestra la magnitud.
- **Subtítulos**: palabra por palabra (se van sumando las palabras de un bloque de ≤3), MAYÚSCULAS,
  Archivo Black ~60 px, **blanco con borde negro**, abajo al centro (y ≈ 1530). Sin cajas de color.
- **Personajes**: solo si el prompt los pide. Adultos, proporciones reales, ropa con detalle, dentro de la
  escena 3D (nunca pegados encima, nunca tipo poroto/blob). Nada de personas reales ni logos.
- **Final**: la última toma termina exactamente al terminar la pregunta final de la voz (ej. "¿Cuál te
  sorprendió más? Comenta."). Sin outro, sin pantalla final, sin logo. Si se puede, la última imagen rima
  con la portada.

## Sonido

- La voz va **tal cual**, al volumen original relativo; encima, camas de ambiente bajas y pocos efectos.
- Cada efecto de sonido como **máximo 2 veces por video** (whoosh y swipe cuentan como el mismo).
  Nada de whoosh en cada corte. Pasar los cues por `limitar_efectos.py` si se usa cues.json.
- Mezcla final a −14 LUFS con loudnorm **sin cambiar la duración**.

## Render y entrega

1. `python3 datos_voz.py`; pruebas: `node render.mjs fotos 0,1.5,6,...` y `python3 hoja.py salida/hoja.jpg ...`.
   Revisar la hoja: portada legible, nada quieto, etiquetas chicas, números grandes, subtítulos abajo.
2. Video en tramos paralelos: `node render.mjs video 0 21 salida/p0.mp4` (21–42, 42–fin) y unir con concat.
3. `python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav` → muxear con el video (`-shortest` NO: la
   duración del video = la del audio).
4. Verificar con ffprobe: 1080x1920, 30 fps, duración = audio (61–63 s). Mirar 3–4 cuadros (ffmpeg -ss),
   incluido el cuadro 0 y el último, antes de mandar el MP4.
5. Subir a git solo el código de `3d/`, `entrada/` y `palabras.json` (`datos/` y `salida/` están en .gitignore).

## Carrusel (siempre, junto con cada reel)

Con cada reel se entrega también un **carrusel de Instagram** del mismo tema, en el mismo estilo.

- Formato: **1080x1350 (4:5)**, JPG, **7 a 10 láminas**, numeradas `carrusel/01.jpg`, `02.jpg`...
- Se arma con el mismo motor 3D: cuadros nuevos renderizados de las escenas del reel (con cámara
  pensada para 4:5, no recortes feos del 9:16), mismo mapa satelital con relieve, país resaltado con
  contorno y brillo, etiquetas chicas con flecha. Sin subtítulos de la voz.
- **Lámina 1 = portada**: la imagen más brillante + el gancho enorme (el mismo del reel), que se
  entienda sola y dé ganas de deslizar ("DESLIZÁ →" chico abajo).
- **Una idea y una cifra por lámina**, en el orden del guion; número clave ENORME, 1-2 líneas cortas
  de texto, nada de párrafos ni placas blancas grandes.
- **Penúltima = la revelación**; **última = CTA** pegado a ella: la pregunta final del guion +
  "Guardalo / Compartilo / Comentá" + @elmapaen60segundos chico.
- Datos: los mismos del reel, verificados; nada [VERIFICAR] se publica como dato seguro.
- Entrega: las láminas + `carrusel/hoja.jpg` (todas juntas para revisar) + un texto de descripción
  corto con CTA y 3-5 hashtags. Revisar la hoja antes de mandarlo.
