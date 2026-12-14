# El motor por dentro

Todo esto ya está en `plantilla/web/main.js` (parte MOTOR). Este archivo explica por qué está así,
para poder extenderlo sin romperlo.

## La página

`web/index.html` tiene un `<canvas id="c">` de 1080×1920 **oculto**, un `<img id="shot">` donde
se copia cada cuadro y una capa `#ov` con divs HTML para los textos: `#labs` (etiquetas), `#card`
(tarjeta), `#hook` (gancho) y `#cap` (subtítulos). Three.js se carga de `../node_modules` con un
importmap; nada sale de un CDN. `web/data.js` define `window.WORDS = [[texto, inicio, fin], ...]`,
`window.DUR`, `window.NFRAMES` y `window.AMP` (volumen de la voz por cuadro, 0..1).

## Look toon

- `MeshToonMaterial` con un `gradientMap` de 3 escalones (120/195/255, filtro Nearest): la luz se
  ve en 3 bandas planas, como un dibujo.
- `OutlineEffect` (contorno negro azulado, grosor 0.0036) con `autoClear = true`. Por material:
  `M(c, {thick: 0.005})` lo engrosa (para lo destacado) y `M(c, {noOutline: true})` lo saca (para
  cintas, líneas y cosas finas).
- `M(color, opciones)` reutiliza materiales con una caché: no crees `new MeshToonMaterial` suelto.
  Opciones: `basic` (sin luz), `vc` (colores por vértice), `emissive`, `opacity`, `side`, `flat`
  (caras planas, para low-poly).
- Luz: `HemisphereLight` (cielo celeste, suelo azul oscuro) y un `DirectionalLight` con sombras.
  El sol **sigue a la cámara** desde arriba a la izquierda y la caja de sombra se ajusta a la
  distancia, así la sombra siempre se ve bien.
- `camera.setViewOffset(W, H, 0, 120, W, H)`: el centro de la imagen sube 120 px y el sujeto queda
  arriba de los subtítulos.

## Determinismo (lo más importante)

`setFrame(f)` hace siempre lo mismo:

```
t = f / 30
toma = la última con t0 <= t;  p = progreso 0..1 dentro de la toma
reset()                         ← apaga TODO lo dinámico (visible=false, escalas y posiciones base)
cámara = toma.cam(p)            ← + golpe de zoom (fov −8 %) los primeros 6 cuadros de cada toma
toma.up(p, t, f)                ← enciende y mueve lo de esta toma
sol según la cámara
gancho, subtítulos, tarjeta, etiquetas
effect.render → canvas.toDataURL → <img>.decode()
```

Prohibido: `Math.random()` dentro de `setFrame` (usá `rng(semilla)` al construir), acumular
estado (`x += 0.1` por cuadro) o depender del cuadro anterior. Todo se escribe como función de `t`:
`pos = lerp(a, b, ease(ramp(t, 3.2, 4.0)))`.

## Curvas de animación

- `ramp(t, a, b)`: 0 antes de a, 1 después de b. Es el reloj de cada gesto.
- `ease`: acelera y frena (movimientos de cámara). `eout`: frena al final (números que cuentan,
  cosas que llegan). `eback`: se pasa y vuelve (algo que salta o se levanta, aparece con "pop").
- Respiración: sumá `Math.sin(t * 2.2) * 0.012` a lo que está quieto para que nunca quede congelado.
- Pop de texto: escala 0,4 → 1,08 → 1 en 7 cuadros (ya está en `labels`, `captions` y `hook`).

## Cámara

- Plantilla: `orbit(objetivo, distancia, yaw, pitch)` y `ov(a, b)` interpola dos órbitas
  `[x, y, z, dist, yaw, pitch]` con ease.
- Globo: `globeView(lon, lat, dist, tilt, heading)` (ejemplo estados-grandes).
- Escenas grandes con zoom de continente a metros: `zoomCam` interpola la distancia en escala
  logarítmica (ejemplo isla-faisanes, `shots.js`). Si no, el zoom parece lento al principio y
  brusco al final.
- Punto a punto con fov: `cam(p0, p1, look0, look1, fov0, fov1)` (ejemplo itaipu).

## Textos

- `hook(t, html, hasta)`: título gigante con `<b>` en amarillo.
- `captions(t, ocultarAntes, PRIO)`: bloques de hasta 4 palabras o 18 letras, con corte en
  puntuación o pausa > 0,3 s. Cada bloque aparece 2 cuadros antes de la palabra. Se resalta la
  palabra con mayor `PRIO` (cifras = 3, palabras clave = 2).
- `card({rk, name, sub, flag, num, unit, t0, kt, rows})`: tarjeta arriba a la izquierda. `num`
  cuenta de 0 al valor en 1,2 s desde `kt`. `rows` sirve para comparaciones (cada fila aparece en
  su `t`).
- `labels([{text, pos, cls, t, t1}], t)`: proyecta un punto 3D a la pantalla. Clases de
  `index.html`: `city`, `cap` (con estrella), `country` (sin caja), `state`/`gold` (dorado),
  `blue`/`red`/`green`, `bar`.

## Objetos útiles

- `makeFlag(código)` + `waveFlag(f, t)`: bandera que flamea (tela 12×6 movida con un seno) y mira a
  la cámara en 3/4. Los códigos están en `flags.js` (BRA, USA, AUS, CAN, DNK, GRL, RUS, COL, VEN,
  MEX, CHN, IND, ARG; el ejemplo isla trae ESP, FRA y banderas históricas). Para un país nuevo,
  agregá un `case` con `hstripes`, `vstripes` y `star`.
- `instSet` + `showInst(I, escala, aparición)`: cientos de objetos iguales (árboles, rocas,
  personas lejanas) en una sola llamada de dibujo. Cada uno tiene su tamaño, giro y momento de
  aparición fijos por semilla.
- `RoundedBoxGeometry` para cajas con bordes suaves (barras, casas, autos): se ven más "juguete".

## Render

`render.mjs`: Chrome con `--use-angle=swiftshader` (WebGL por CPU, anda sin placa de video). Modos:
- `node render.mjs stills carpeta 0.5,3,7.25`: capturas JPG (para revisar).
- `node render.mjs range 0 300 parte.mp4`: cuadros [0, 300) directo a ffmpeg, sin archivos sueltos.
- `SS=2` delante: supersampling 2x, reducción lanczos, CRF 16 y preset slow.

`render_paralelo.sh N audio.wav salida.mp4`: N partes a la vez, concat y audio. Con 4 núcleos,
N=4. Para arreglar un tramo sin rehacer todo: renderizá solo ese rango y empalmalo con ffmpeg
(trim + concat, re-encode a crf 16).

Rendimiento: menos de unos 400 objetos sueltos por cuadro. Fusioná lo estático en una malla
(`BufferGeometryUtils.mergeGeometries` o colores por vértice, como la tierra del globo) y usá
`InstancedMesh` para lo repetido.
