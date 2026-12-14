# Cómo está hecho el video "Los 7 estados más grandes" (y cómo replicarlo)

Esto no es un proyecto de After Effects ni de un editor de video. Es una página web con Three.js
que dibuja **un cuadro por vez**. Le pedís "dibujame el cuadro 312" y la página calcula todo de
cero para el segundo 312/30 = 10,4: dónde está la cámara, qué estado está levantado, qué
subtítulo se ve. Un navegador sin ventana (Playwright + Chrome) va pidiendo los cuadros 0, 1,
2… y los manda a ffmpeg. Como cada cuadro depende solo de su número, se pueden renderizar varias
partes a la vez y pegarlas después.

Todo lo que usa es gratis: Three.js, mapas de Natural Earth (dominio público), fuentes de
Google (Anton y Archivo Black), Chrome, ffmpeg y Python con numpy y shapely.

---

## 1. Replicarlo en 3 comandos

Necesitás Node 18+, Python 3, ffmpeg y Chrome o Chromium. En esta carpeta:

```bash
bash armar.sh                    # instala three/fuentes/playwright, baja los mapas, arma web/geo.js y web/data.js
node render.mjs stills fotos 0.5,8,30,58     # 4 capturas para ver que todo anda
bash render_paralelo.sh 4 mezcla_final.wav video.mp4   # video completo en 4 partes a la vez
```

Para la máxima nitidez, anteponé `SS=2` (supersampling): cada cuadro se dibuja a 2160×3840 y se
reduce a 1080×1920, y el MP4 sale con CRF 16 y preset slow (~8 Mbps). Tarda unas 2–3 veces más:
`SS=2 bash render_paralelo.sh 4 mezcla_final.wav video.mp4`.

Si Chrome no está en `/usr/bin/google-chrome`, indicá dónde: `CHROME=/ruta/al/chrome node render.mjs ...`.
Si no ponés nada, Playwright usa su Chromium (`npx playwright install chromium` una vez).

El sonido se arma aparte (sección 9). Para probar sin audio: `bash render_paralelo.sh 4`.

Cada cuadro tarda casi 1 s en CPU (sin placa de video), o sea que ~1850 cuadros con 4 partes
llevan unos 8–10 min.

### Qué hay en la carpeta

| Archivo | Qué hace |
|---|---|
| `prep.py` | Lee los GeoJSON de Natural Earth y genera `web/geo.js` (países, estados, ríos, lagos, ciudades, puntos para árboles). |
| `datos.mjs` | Convierte `palabras.json` (cada palabra con su tiempo) en `web/data.js`. |
| `web/index.html` | La página: canvas 1080×1920, capa HTML de textos y todo el CSS (subtítulos, tarjetas, etiquetas). |
| `web/main.js` | **La animación entera** (665 líneas). Lo explico abajo parte por parte. |
| `web/flags.js` | Banderas dibujadas con código en un canvas (no usa imágenes de internet). |
| `web/outline.js` | El `OutlineEffect` de Three.js con un parche de 4 líneas para que también haga contorno a los `InstancedMesh` (los árboles). |
| `render.mjs` | Abre la página en Chrome sin ventana y saca capturas (`stills`) o un MP4 de un rango (`range a b salida.mp4`). |
| `render_paralelo.sh` | Parte el video en N rangos, los renderiza a la vez, los une y le pone el audio. |
| `cues.json` | El guion del sonido: tempo, tono, partes de la música y cada efecto con su segundo. |
| `sonido.py` | Genera música y efectos con matemática pura (sin bajar nada) y los mezcla bajo la voz. |
| `armar.sh` | Prepara todo lo que no va a git. |

---

## 2. Los datos del mapa (`prep.py`)

Baja 5 archivos de Natural Earth:

- `ne_50m_admin_0_countries`: todos los países.
- `ne_10m_admin_1_states_provinces`: estados/provincias. Solo se usan los de Brasil, EE.UU., Australia, Canadá y Rusia (los que aparecen en el ranking).
- `ne_50m_lakes`, `ne_50m_rivers_lake_centerlines`: lagos y ríos.
- `ne_10m_populated_places_simple`: ciudades (Manaus, Anchorage, Iqaluit, etc.).

Por cada región hace esto:

1. **Simplifica** el contorno (`simplify(0.03°)`) y tira las islitas muy chicas. Si no, el archivo pesa 100 MB.
2. **Triangula** el polígono con `earcut`. Así se rellena una forma con agujeros.
3. **Subdivide** cada triángulo hasta que ningún lado mida más de 2°. Esto importa: los vértices
   van a ir sobre una esfera, y un triángulo gigante plano se "hundiría" por debajo de la curva.
4. Guarda los anillos del contorno (para paredes y bordes) y un punto interior `c` (para poner banderas y centrar cámaras).

También genera copias especiales `CMP_COL`, `CMP_VEN`, `CMP_MEX` (las piezas que vuelan para
comparar tamaños) y puntos al azar **dentro** de cada estado (`props`) para plantar árboles y rocas.

Coordenadas: todo queda en `[lon, lat]` en grados. El 3D se calcula en el navegador.

---

## 3. El look "dibujito" (toon)

Son dos trucos juntos, al principio de `main.js`:

```js
// 3 escalones de luz en vez de un degradé suave
const gm = new THREE.DataTexture(new Uint8Array([120,120,120,255, 195,195,195,255, 255,255,255,255]), 3, 1);
gm.minFilter = gm.magFilter = THREE.NearestFilter;
new THREE.MeshToonMaterial({ color, gradientMap: gm });

// contorno negro en todo
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0036, defaultColor: [0.04,0.05,0.09] });
effect.autoClear = true;   // sin esto, en cada cuadro quedan restos del anterior
```

La función `M(color, opciones)` crea los materiales y los reutiliza (caché). Las opciones:
`basic` (sin luz, para bordes y ríos), `noOutline`, `thick` (contorno más grueso, para lo
dorado), `opacity`, `flat` (caras planas, para árboles low-poly) y `vc` (colores por vértice).

Luces: una `HemisphereLight` (cielo celeste, piso azul oscuro) y un sol `DirectionalLight` con
sombras. El sol **sigue a la cámara** (en `setFrame`) para que siempre ilumine desde arriba a la
izquierda, sin importar en qué lado del planeta estemos.

`camera.setViewOffset(W, H, 0, 120, W, H)` corre la imagen 120 px hacia arriba: el sujeto queda
más alto y los subtítulos, que van abajo, no lo tapan.

---

## 4. El globo

```js
const R = 10, H0 = 0.07;   // radio de la Tierra y altura de los continentes
function dir(lon, lat) {   // de lon/lat a un punto de la esfera de radio 1
  const l = lon * D2R, p = lat * D2R;
  return V3(Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l));
}
```

Todo sale de `dir`. Un punto en el suelo es `dir(lon, lat) * (R + H0)`.

Capas, de abajo hacia arriba:

- **Océano**: una esfera azul de radio R. La Antártida es un casquete blanco.
- **Grilla** (meridianos y paralelos cada 15°): cintas finas celestes.
- **Tierra**: todos los países y estados que no se animan, fusionados en **una sola malla** con
  colores por vértice. Es una sola llamada de dibujo en vez de 400, mucho más rápido.
- **Bordes**: cintas oscuras. Las de países miden 0,042 de ancho y las de estados 0,022.
- **Lagos y ríos**: cintas azules.
- **Piezas especiales** (`SPECIAL`): los 7 estados del ranking, más Amazonas y Dinamarca. Cada una es un
  objeto `Piece` aparte, para poder levantarla y pintarla de dorado.

### Por qué los continentes tienen "paredes"

`buildPieceArrays` arma cada región como una losa: la tapa (los triángulos de `prep.py` a altura
R+H0) y paredes verticales a lo largo del contorno (de R a R+H0). Para cada vértice guarda su
dirección `D` y si es de arriba o de abajo (`K` = 1 o 0). Gracias a eso, levantar un estado es
solo cambiar el radio de los vértices de arriba:

```js
setLift(l) {
  const r1 = R + H0 + l, r0 = this.slab ? r1 - this.slab : R - 0.02;
  for (let i = 0; i < K.length; i++) {
    const r = K[i] ? r1 : r0;
    p[i*3] = D[i*3]*r; p[i*3+1] = D[i*3+1]*r; p[i*3+2] = D[i*3+2]*r;
  }
}
```

Con `slab` la pieza es una losa de grosor fijo que flota. Sin `slab`, las paredes bajan hasta
el océano y el estado parece una meseta.

### Por qué los bordes son cintas y no líneas

En WebGL las líneas siempre miden 1 px, y en 1080×1920 casi no se ven. `ribbonGeo` convierte cada
línea en una tira de rectángulos apoyada sobre la esfera, con ancho real. Antes `densify` corta la
línea en pasos de 0,8° para que siga la curvatura.

### Las comparaciones (Colombia + Venezuela, México)

Si movés un país en un mapa plano, cambia de tamaño (por eso Groenlandia parece enorme en Mercator).
Acá no se mueve en el mapa: se **gira sobre la esfera**.

```js
function slerpTo(grp, from, to, k) {
  const q = new THREE.Quaternion().setFromUnitVectors(from, to);   // rotación del centro del país al destino
  grp.quaternion.identity().slerp(q, k);                            // k de 0 a 1 = animación
}
```

Una rotación de la esfera no deforma nada, así que México llega a Nunavut con su área real. Por
eso la comparación es honesta.

---

## 5. Lo que se pone encima del globo

- **Banderas** (`makeFlag`, `placeFlag`): mástil, bola dorada y una tela de 12×6 segmentos. La
  textura sale de `flags.js`. Para que flamee, en cada cuadro se mueve cada vértice con
  `sin(x*14 - t*7)`, y más fuerte cuanto más lejos del mástil. La bandera gira para mirar a la
  cámara en 3/4.
- **Ciudades**: un puntito con etiqueta HTML. La capital lleva estrella.
- **Utilería** (`propSet` / `showProps`): selva en Amazonas, pinos en Krasnoyarsk y Sajá, rocas
  rojas en Australia Occidental, coral en Queensland, hielo en Groenlandia, montañas en Alaska y
  pilares del Lena. Usa `InstancedMesh`, que dibuja 190 árboles en una sola llamada. Cada árbol
  tiene tamaño, giro y momento de aparición al azar pero fijo (semilla), así que "brotan" de a uno
  con un rebote (`eback`).
- **Arco** Groenlandia → Dinamarca: un tubo que sigue una curva levantada en el medio
  (`sin(t·π)·1,6`) y se dibuja de a poco.

## 6. Los gráficos de barras

`makeBars` arma un piso circular con grilla y una barra redondeada por ítem, con su bandera
arriba. Hay dos gráficos:

- `STATE_BARS`: los 7 estados más Amazonas, separado y gris, con una valla roja que marca el TOP 7.
- `COUNTRY_BARS`: los países más grandes, con Sajá metida en el 8.º lugar.

`updateBars(B, t, grow)` hace crecer las barras una tras otra (`grow*1.8 - i*0.1`). La altura
es el valor real × escala, así que las proporciones son verdaderas.

Estos gráficos viven en su propia "escena" (`set: 'sbars'` o `'cbars'`). Mientras se ven, el
globo se oculta.

---

## 7. La cámara y la lista de tomas

### `globeView`: la cámara de un globo terráqueo

```js
globeView(lon, lat, dist, tilt, heading)
```

Es como un dron: se para sobre `lon, lat`, se aleja `dist` unidades, se inclina `tilt` grados (0 = mirar
derecho hacia abajo, 40 = vista en perspectiva) y gira `heading` grados. Devuelve `{pos, look, up}`.

`gv(a, b)` interpola entre dos de esas vistas con aceleración y frenado (`ease`). `lonLerp` va por el
camino corto: de 170° a −170° son 20°, no 340°.

### `shot(t0, {...})`: el guion visual

El video son 24 tomas. Cada una dice desde qué segundo empieza (sacado de `palabras.json`, justo
cuando la voz arranca la idea) y qué hacer:

```js
// 11 #5 Nunavut
shot(23.84, {
  set: 'globe',                                          // qué escena: globe / sbars / cbars
  cam: gv([-98, 58, 18, 10, 0], [-92, 63, 15.5, 16, 0]), // cámara de A a B durante la toma
  up(p, t) {                                             // qué se anima (p = 0..1 dentro de la toma, t = segundos)
    gold('nun', liftAnim(t, 24.6));                      // Nunavut sube dorado con rebote en 24,6 s
    placeFlag(FLAGS.CAN, -95, 66.5, R + H0 + PIECES.nun.lift, t, 1.7);
  },
  labels: t => [ctry('CANADÁ', -112, 56, 24.0), cityLab('Iqaluit', 25.2, PIECES.nun.lift)],
  card: { ...CARDS.nun, t0: 24.6, kt: 26.5 }             // tarjeta arriba; el número cuenta desde 26,5 s
});
```

Las 24 tomas, en orden: gancho con Alaska · barras ("apenas el 7.º") · Amazonas lejos · Amazonas
cerca con selva · Colombia y Venezuela caben adentro · fuera del top 7 · #7 Alaska · Alaska con
montañas · #6 Queensland · Queensland con arrecife · #5 Nunavut · México cabe en Nunavut · #4
Groenlandia · hielo · pertenece a Dinamarca (arco) · #3 Krasnoyarsk · taiga y Yeniséi · #2
Australia Occidental · desierto · un tercio de Australia · #1 Sajá · taiga, Lena y pilares ·
sería el 8.º país (barras) · cierre con los siete y otra vez Alaska. El final vuelve a la imagen
del principio para que el reel quede en bucle.

`liftAnim(t, t0)` es el gesto de "levantarse": sube 0,32 con rebote en medio segundo y después
respira apenas (`sin(t*2.2)*0.012`) para que la imagen nunca quede quieta.

---

## 8. Textos (capa HTML)

Los textos no se dibujan en 3D. Son `div` encima del canvas, con CSS. Así salen nítidos, con
fuentes reales y contorno negro (`-webkit-text-stroke`).

- **Gancho** (`hook`, de 0 a 2,72 s): "¿ALASKA ES EL MÁS GRANDE?" entra con escala 0,6 → 1,06 → 1.
- **Subtítulos** (`captions`): agrupa las palabras de `data.js` en bloques de hasta 4 palabras o
  18 letras. Corta en punto, coma o pausa de más de 0,3 s. En cada bloque resalta en amarillo una palabra: primero
  las cifras, después las de la lista `KEY`. Cada bloque entra con un pequeño "pop" de escala.
  Cada bloque aparece 2 cuadros antes de la primera palabra, para que el texto no llegue tarde.
- **Tarjeta** (`card`): puesto (#7), bandera, nombre, país y los km² **contando** de 0 al número
  real en 1,2 s. Puede llevar filas de comparación (Nunavut 2.093.000 / México 1.964.000).
- **Etiquetas** (`labels`): se proyecta un punto 3D a la pantalla (`vector.project(camera)`) y se
  pone un `div` ahí. Si el punto está del lado de atrás del planeta, no se muestra.

---

## 9. `setFrame(f)`: un cuadro, de punta a punta

```
t = f / 30
1. busca qué toma corresponde a t y calcula p (0..1 dentro de la toma)
2. muestra solo la escena de esa toma (globo o barras)
3. hideDynamic(): baja todos los estados, oculta banderas, árboles y comparaciones
4. cámara = toma.cam(p)
   "punch": los primeros 6 cuadros de cada toma el fov se cierra un 8% y vuelve (golpe de zoom en cada corte)
5. toma.up(p, t): levanta, pinta, mueve lo que corresponda
6. sol y sombra se acomodan según la cámara
7. textos: gancho, subtítulos, tarjeta, etiquetas
8. effect.render(), y la imagen del canvas se copia a un <img>
```

El paso 3 es la clave: **cada cuadro arranca de cero**. Nada depende del cuadro anterior. Por eso
se puede renderizar del 900 al 1845 sin haber pasado por los anteriores.

El paso 8 existe porque al hacer captura de pantalla de un canvas WebGL a veces sale negro o el
cuadro anterior. Copiarlo a un `<img>` y esperar `img.decode()` lo evita.

### Render (`render.mjs`)

Chrome se abre con `--use-angle=swiftshader` (WebGL por CPU, anda en cualquier máquina o servidor
sin placa de video) y `--allow-file-access-from-files` (para leer los archivos locales). Para cada
cuadro: `setFrame(f)` → esperar 2 `requestAnimationFrame` → captura JPEG → se manda directo a
ffmpeg (`libx264`, crf 18, 30 fps). No se guardan miles de imágenes en disco.

---

## 10. Sonido

La voz no se toca nunca. Encima va música y efectos generados por `sonido.py` según `cues.json`:

```json
{ "bpm": 102, "key": "D", "music_db": -15, "sfx_db": -4,
  "sections": [ {"t": 0, "mode": "intro"}, {"t": 2.72, "mode": "drop"}, {"t": 3.5, "mode": "groove"}, ... ],
  "sfx": [ {"t": 0.0, "type": "impact"}, {"t": 2.72, "type": "scratch"}, ... ] }
```

Los momentos de `sections` y `sfx` coinciden con los cortes de las tomas. `drop` hace que la música
casi desaparezca, y se usa para remarcar una frase. Modos: intro, groove, tense, drop, outro. Efectos:
whoosh, pop, bigpop, impact, boom, thud, scratch, ding, riser, sparkle, stamp, error, etc.

```bash
python3 ../../../scripts/limitar_efectos.py cues.json cues_lim.json 61.5   # cada efecto 2 veces como máximo
python3 sonido.py --voice ../entrada/voz.m4a --cues cues_lim.json --out mezcla.wav
ffmpeg -i mezcla.wav -af "volume=6dB,alimiter=limit=0.89:level=false" mezcla_final.wav   # ~ -15 LUFS, volumen de Instagram
```

La música baja sola cuando hay voz (ducking).

---

## 11. Hacer otro video con esto

El motor sirve para cualquier ranking de regiones sobre el globo. Lo que se cambia:

1. **`prep.py`**: `ADM1` (de qué países querés estados), la lista `want` de ciudades y los `props`
   (en qué regiones plantar cosas). Los países que ya están completos no hace falta tocarlos.
2. **`main.js`**:
   - `SPECIAL`: qué regiones se pueden levantar. La clave es el id de `prep.py`, `"PAÍS:Nombre"`
     para estados o el código de 3 letras para países.
   - `CARDS`: los datos de cada tarjeta. **Los números van a mano y verificados.**
   - `STATE_BARS` / `COUNTRY_BARS`: valores de las barras.
   - `KEY`: palabras a resaltar en los subtítulos.
   - `hook()`: el texto del gancho y hasta qué segundo dura.
   - Las tomas: los segundos salen de `palabras.json` (el `start` de la palabra donde empieza cada idea).
3. **`flags.js`**: si aparece un país nuevo, agregá un `case` con su bandera (franjas y estrellas
   se hacen con las funciones `hstripes`, `vstripes` y `star`).
4. **`cues.json`**: mové los efectos a los segundos de los nuevos cortes.

Para afinar una toma sin renderizar todo: `node render.mjs stills fotos 24.0,25.5,26.3` y mirás
esas capturas.

## 12. Trampas que ya me comí

- Sin `effect.autoClear = true`, el contorno deja fantasmas del cuadro anterior.
- Las piezas que se levantan necesitan `frustumCulled = false`. Si no, Three.js puede decidir que
  el objeto está fuera de pantalla y no dibujarlo.
- Antes de proyectar etiquetas, `camera.updateMatrixWorld(true)`. Si no, las etiquetas quedan un
  cuadro atrasadas y "patinan".
- Python mezcla al azar el orden de los `set`, así que `geo.js` puede salir con las claves en
  otro orden. No importa, los datos son los mismos.
- Triángulos grandes sobre una esfera se hunden: por eso `prep.py` subdivide a 2° y `densify` a 0,8°.
