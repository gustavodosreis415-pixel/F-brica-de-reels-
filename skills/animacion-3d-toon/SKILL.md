---
name: animacion-3d-toon
description: Convierte una narración (audio de voz + guion) en un video vertical 1080x1920 animado en 3D estilo dibujito (Three.js con sombreado toon de 3 tonos y contorno negro), con subtítulos palabra por palabra, título gancho, tarjetas con números que cuentan, etiquetas, cámara cinematográfica y sonido. Úsala cuando pidan animar un reel, short o TikTok explicativo en 3D (mapas o globos que se levantan, rankings, comparaciones de tamaño, escenas con personajes, maquetas o relieve real). Incluye plantilla probada, scripts de render y tres videos completos de ejemplo (globo con estados, represa de Itaipú, isla con relieve real).
---

# Animación 3D toon para reels explicativos

Un video es una página web con Three.js. Dibuja **un cuadro por vez**: `setFrame(f)` calcula todo
a partir de `f` (cámara, objetos, textos), sin depender del cuadro anterior. Chrome sin ventana
(Playwright) pide los cuadros 0, 1, 2… y ffmpeg los une. Como cada cuadro es independiente, el video
se renderiza en varias partes a la vez.

Todo es gratis: Three.js, Playwright + Chromium, ffmpeg, Python con numpy, fuentes de Google y mapas de
Natural Earth. El usuario no quiere herramientas pagas: si algo pide una cuenta o clave de pago,
avisá antes de usarlo.

## Qué hay en esta skill

| Carpeta | Para qué |
|---|---|
| `plantilla/` | Proyecto base que funciona solo (isla con casa, 8,5 s). **Empezá siempre copiando esto.** |
| `plantilla/web/main.js` | Parte MOTOR (no se toca) y parte CONTENIDO (se reescribe en cada video). |
| `scripts/transcribir.py` | Voz → `palabras.json` con tiempo por palabra (faster-whisper, gratis). |
| `scripts/sonido.py` | Música y efectos generados con matemática, mezclados bajo la voz. |
| `scripts/limitar_efectos.py` | Deja cada efecto de sonido 2 veces como máximo. |
| `references/motor.md` | Cómo funciona el motor por dentro (leer antes de programar). |
| `references/tomas.md` | Cómo pasar de la narración a la lista de tomas, y lenguaje de cámara. |
| `references/sonido.md` | Formato de `cues.json` y mezcla. |
| `references/ejemplos.md` | Qué técnica está en cuál ejemplo, para copiarla. |
| `references/estilo-levantado-45.jpg` | **Así tiene que verse una región levantada**: losa dorada con paredes, sombra y bandera, vista a 45°. |
| `references/estilo-levantado.jpg` | Cómo se ven en el video: territorios levantados en dorado con bandera (sin textos). `estilo-levantado-textos.jpg`: lo mismo con textos. Miralas antes de diseñar. |
| `ejemplos/` | Código completo de 3 videos reales ya entregados. |

## Flujo de trabajo

1. **Entrada**: audio de la voz + guion. Si el usuario ya tiene `palabras.json` (de su Fábrica de reels),
   usalo. Si no:
   `python3 scripts/transcribir.py voz.mp3 palabras.json es small`.
   Compará con el guion y corregí el texto de las palabras mal transcritas (nombres, cifras), **sin
   tocar los tiempos**. Whisper escribe "un millón 559 mil": juntalo en una sola palabra
   "1.559.000" que empiece en el `start` de la primera y termine en el `end` de la última.
2. **Investigar** antes de modelar. Cada dato y número tiene que salir del guion o de una fuente
   verificable: no inventes datos ni cambies números. Buscá cómo eran las cosas en la época y el lugar
   que narra la voz (autos, ropa, edificios, monumentos). Si no hay información confiable, preguntá.
3. **Planear las tomas** (`references/tomas.md`): una toma por idea, que empieza en el segundo exacto
   en que la voz arranca esa idea. Escribí la tabla (segundo, qué dice la voz, qué se ve, cámara,
   texto en pantalla) y mostrásela al usuario si el video es nuevo.
4. **Construir**: copiá `plantilla/` a una carpeta nueva y corré
   `bash armar.sh palabras.json voz.mp3` (instala three, fuentes y playwright y genera `web/data.js`).
   Reescribí la sección CONTENIDO de `web/main.js`: escenario, `reset()`, `shot(...)`, el texto de
   `hook(...)` y las palabras clave de `PRIO`. Para técnicas ya resueltas (globo, personajes, agua,
   relieve real, banderas, gráficos de barras), copiá de `ejemplos/` (ver `references/ejemplos.md`).
5. **Revisar**: `node render.mjs stills fotos 0.25,0.75,1.25,...` (un cuadro cada 0,5 s de todo el
   video) y armá hojas de contacto:
   `ffmpeg -pattern_type glob -i 'fotos/*.jpg' -vf "scale=270:480,tile=10x3" hoja%d.jpg`.
   Mirá todas. Buscá objetos que se atraviesan o aparecen de la nada, la cámara dentro de un objeto,
   etiquetas que pisan los subtítulos o salen cortadas, números distintos del guion y personas con
   anatomía rara.
6. **Aprobación**: mandale las hojas al usuario y esperá su OK antes del render final. Si hay
   correcciones, mandá también las hojas corregidas.
7. **Sonido** (`references/sonido.md`): escribí `cues.json` con los cortes y golpes, pasalo por
   `limitar_efectos.py` y generá `mezcla_final.wav` con `sonido.py`.
8. **Render final**, siempre en máxima calidad:
   `SS=2 bash render_paralelo.sh 4 mezcla_final.wav video.mp4`.
   Dibuja a 2160×3840, reduce a 1080×1920 y codifica con CRF 16 y preset slow (~8 Mbps).
9. **Control final**: `ffprobe` (1080x1920, 30 fps, duración = audio) y
   `ffmpeg -i video.mp4 -vf freezedetect=n=0.001:d=1.5,blackdetect=d=0.3 -af ebur128 -f null -`
   (sin congelados ni negros, unos −14 a −15 LUFS). Mirá 4–6 cuadros sueltos del MP4 y entregá.
   Avisale que el visor del chat puede comprimir la vista previa.

## Dónde se ejecuta

- **Con herramienta de código (Claude.ai con ejecución de código, Claude Code)**: probá
  `node -v`, `ffmpeg -version` y `python3 -c "import numpy"`. Para Chrome, `render.mjs` usa
  `$CHROME`, después `/usr/bin/google-chrome` y si no el Chromium de Playwright
  (`npx playwright install chromium`). Si algo de eso no está o no hay red para npm, no lo des por
  imposible: hacé todo lo que se pueda (planear, escribir el código, revisar la lógica) y entregá el
  proyecto en un ZIP con los comandos para correr en la computadora del usuario.
- **En la computadora del usuario** (Windows, Mac o Linux): Node 18+, Python 3, ffmpeg y Chrome.
  Los `.sh` en Windows corren con Git Bash o WSL. Sin placa de video, cada cuadro tarda 1–3 s:
  un video de 60 s tarda unos 15–20 min con 4 partes a la vez.

## Reglas de estilo (del usuario, obligatorias)

- **Mapas**: cuando la voz nombra un país, estado o región, esa región **se levanta** como losa dorada
  con paredes, sombra, rebote al subir y su bandera flameando encima (`Piece.setLift` + `liftAnim` del
  ejemplo estados-grandes). Referencia visual: `references/estilo-levantado-45.jpg` (de cerca) y `references/estilo-levantado.jpg` (en el video).

- **Primer segundo**: la imagen más fuerte y un título gancho en forma de pregunta
  ("¿ALASKA ES EL MÁS GRANDE?"). Nada de introducciones.
- **Todo se mueve siempre**: la cámara nunca queda quieta y hay un golpe de zoom en cada corte
  (ya está en el motor). Explicá **viendo**: flechas, mapas que se levantan, piezas que vuelan para
  comparar, números que cuentan, trayectorias. No dependas de que lo diga la voz.
- **Una idea, una imagen**: lo que se ve es exactamente lo que dice la voz en ese momento. Cortes cada
  1,5–4 s.
- **Números**: grandes, en tarjeta o rótulo, y verificados. Formato con puntos: 1.559.000 km².
- **Final en bucle**: la última imagen rima con la primera.
- **Personajes**: adultos con anatomía real (cabeza, cuello, torso, brazos con codo, manos, piernas)
  y ropa construida, estilo ilustrado formal. **Nunca** personajes tipo poroto o blob. Ver
  `makeEngineer`/`pose` en Itaipú y `makePerson`/`pose` en Isla.
- **Nunca** personas reales ni famosas, ni logos o marcas. Las banderas de países sí.
- **Sonido**: ningún efecto se repite más de 2 veces en el video (whoosh y swipe cuentan como el
  mismo "shh"). La voz no se toca.
- **Subtítulos** abajo (zona y=1455), en mayúsculas, con contorno negro y una palabra en amarillo
  por bloque (cifras primero). Lo importante del 3D va arriba (`setViewOffset` ya lo sube 120 px).
- **Paleta**: fondo azul noche `#0b1830`, dorado `#F4B63F` para lo destacado, amarillo `#FFD23F`
  para resaltes, colores pastel en mapas. Fuentes Anton (títulos y subtítulos) y Archivo Black
  (tarjetas y etiquetas).

## Errores ya conocidos (no repetirlos)

- `effect.autoClear = true` en el OutlineEffect; si falta, quedan fantasmas del cuadro anterior.
- `outline.js` lleva un parche para `InstancedMesh`. Usá el de la plantilla, no el de three.
- Antes de proyectar etiquetas, llamá a `camera.updateMatrixWorld(true)` (ya está en `setFrame`).
- A las piezas que se deforman o levantan, ponerles `frustumCulled = false`.
- Copiar el canvas a `<img>` y esperar `img.decode()` antes de la captura; si no, salen cuadros negros.
- Al empezar cada cuadro, `reset()` tiene que apagar **todo** lo dinámico. Si no, algo de una toma
  aparece en otra.
- Objetos pegados a la cámara (calendarios, carteles) se escalan con la distancia o quedan
  tapados o gigantes.
- Etiquetas: comprobá que no queden detrás del planeta u objeto (ver `labels` del ejemplo globo) y que
  no pisen los subtítulos.
- No uses CDNs (unpkg, jsdelivr): pueden estar bloqueados. Three.js y las fuentes salen de npm.
