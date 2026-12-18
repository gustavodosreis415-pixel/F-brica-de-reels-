---
name: editor-video
description: "Editor de video narrado. Úsala cuando el usuario mande un audio (voz, con o sin música) y un guion con mapa de escenas (qué se ve y qué dice la voz en cada momento) y pida el video terminado: Shorts, Reels, TikTok verticales o videos largos de YouTube. Hace las imágenes (mapas satelitales y fotos realistas), las sincroniza con el audio, agrega movimiento de cámara, subtítulos palabra por palabra y rótulos, y entrega el MP4. Funciona en el chat de Claude con ejecución de código."
---

# Editor de video

El usuario trae dos cosas:

1. **El audio** ya hecho (voz narrada, a veces con música incluida). No se toca: se usa tal cual.
2. **El guion del guionista**, con el mapa de escenas: tiempo aproximado, lo que dice la voz, lo que muestra la imagen y el texto en pantalla.

Vos hacés las imágenes, las ponés en el tiempo justo del audio y entregás el video terminado.

**Estilo**: antes de planear, leé `references/estilo-geografia.md`. En geografía el mapa animado es el protagonista (vuelo hacia el lugar, países que se pintan, rutas que se dibujan, comparación de tamaño real) y las fotos realistas acompañan. Todo con nivel de documental.

Todo el montaje lo hace `scripts/editor.py` (Python + Pillow + ffmpeg). Copialo a la carpeta de trabajo y usalo; no escribas otro programa de montaje desde cero.

## Paso 0. Preparar

- Carpeta de trabajo: una por video, por ejemplo `trabajo/<nombre>/`. Ahí van `voz.mp3` (el audio del usuario), `escenas.json`, `img/` y, si hay, `musica.mp3` y `fuente.ttf`.
- En el chat de Claude, los archivos que sube el usuario suelen estar en `/mnt/user-data/uploads/` y lo que se entrega va en `/mnt/user-data/outputs/`. Si esas carpetas no existen, buscá dónde quedaron los archivos.
- Corré `python3 editor.py info <carpeta>` para ver si están ffmpeg, la fuente y el audio.

## Paso 1. Leer el guion y medir el audio

- Leé el guion entero y el mapa de escenas.
- Medí el audio y buscá las pausas: `python3 editor.py pausas voz.mp3`. Las pausas son los mejores puntos de corte.
- Tiempos por palabra: probá `python3 editor.py transcribir voz.mp3 -o <carpeta>/palabras.json --idioma pt` (cambiá el idioma si hace falta). Si no se puede instalar o bajar el modelo, seguí sin él: el script reparte el texto de cada escena en su tiempo.
- Si la transcripción tiene palabras mal escritas (nombres, cifras), corregilas con el guion **sin tocar los tiempos**.

## Paso 2. Armar `escenas.json`

Formato completo en `references/formato.md`. Reglas:

- Una escena por imagen. Contiguas, sin huecos: la primera empieza en 0 y la última termina en la duración del audio.
- Cortá al inicio de una palabra, mejor en una pausa o donde empieza una idea nueva.
- Duración: en cortos, de 1,5 a 3 s (nunca más de 4 s con la misma imagen). En largos, de 3 a 8 s.
- Los tiempos del guionista son aproximados: mandan el audio y las pausas.
- `movimiento` con intención: `acercar` en tensión, `alejar` para revelar, `izquierda`/`derecha` para recorrer un mapa o un paisaje.
- `texto` (rótulo grande arriba) solo para cifras, años o el golpe clave, en pocas palabras.
- `dice`: el texto que dice la voz en esa escena (sirve para los subtítulos si no hay transcripción).
- `mapa`: en vez de una imagen, un mapa animado que se dibuja cuadro por cuadro. Es lo que más se usa en este nicho.
- `corte`: `j` o `l` en uno de cada tres o cuatro cortes, para que la imagen no cambie siempre justo con la palabra (ver cortes J y L en `references/estilo-geografia.md`).

## Paso 3. Hacer las imágenes

Seguí `references/imagenes.md`. El nivel es de documental: **mapas satelitales y fotos realistas**.

- **Mapas animados** directo en `escenas.json` con `"mapa"`: foto satelital, relieve, cámara inclinada, bloque elevado, banderas y cápsulas. No hace falta imagen.
- **Fotos realistas** para lo demás: `"foto": {"prompt": "..."}` en cada escena y `python3 editor.py fotos <carpeta>`. Si no hay generador, sale `prompts_fotos.md`: mandáselo al usuario y esperá las fotos.
- **Imágenes que mande el usuario**: usalas tal cual, tienen prioridad.
- Sin texto dentro de las fotos. Los rótulos y nombres los pone el editor.
- Época fiel: si la historia pasa en 1890, barcos, ropa, edificios y mapas de 1890.

## Paso 4. Mostrar antes de renderizar

`python3 editor.py hoja <carpeta>` arma hojas con todas las imágenes numeradas. **Mandáselas al usuario y esperá su OK** antes del render completo. Si pide cambios, rehacé solo esas imágenes y mandá la hoja de nuevo.

## Paso 5. Renderizar

```
python3 editor.py render <carpeta> --max-segundos 240
```

- Renderiza escena por escena y guarda lo hecho. Si dice `FALTAN N escenas`, volvé a correr el mismo comando hasta que diga `LISTO`.
- `--rapido` saca un borrador liviano. `--solo 3,7` rehace solo esas escenas.
- Música: si el audio del usuario ya trae música, no agregues otra. Si manda la música aparte, ponela en `"musica"` (baja sola cuando habla la voz).
- Efectos de sonido: cada efecto, como máximo 2 veces por video (el script ignora los que sobran).

## Paso 6. Revisar y entregar

- `python3 editor.py revisar <video.mp4>` saca hojas con un cuadro cada 0,5 s. Miralas todas: subtítulos que tapan algo importante, rótulos cortados, imágenes que no corresponden con lo que dice la voz, cortes en mitad de palabra.
- Corregí con `--solo` y volvé a revisar.
- Entregá el MP4 y avisá que el visor del chat puede mostrar la vista previa con menos calidad que el archivo.
- En videos largos, después de aprobar las imágenes, guardá también un zip con `escenas.json` e `img/` en la carpeta de salida: si la conversación se corta, el usuario lo vuelve a subir y se sigue desde ahí.

Consejos de edición (ritmo, gancho, subtítulos, cómo copiar el estilo de un video de referencia): `references/edicion.md`.

---
Basado en parte en las skills de marketing de Corey Haines (github.com/coreyhaines31/marketingskills, licencia MIT): video, image y social, adaptadas a videos narrados con imágenes.
