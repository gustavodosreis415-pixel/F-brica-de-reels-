# Formato de `escenas.json`

```json
{
  "nombre": "bandera-fondo-del-mar",
  "formato": "vertical",
  "audio": "voz.mp3",
  "musica": "musica.mp3",
  "volumen_musica": 0.12,
  "color_resalte": "#FFD60A",
  "subtitulos": true,
  "efectos": [
    { "archivo": "sfx/golpe.wav", "tiempo": 0.0, "volumen": 0.5 }
  ],
  "escenas": [
    { "id": 1, "inicio": 0, "fin": 2.3, "imagen": "img/01.png",
      "movimiento": "acercar", "texto": "4.261 METROS",
      "dice": "Por que alguém plantaria uma bandeira no fundo do mar?" },
    { "id": 2, "inicio": 2.3, "fin": 4.4,
      "capas": [
        { "imagen": "img/02_fondo.png", "profundidad": 0.3 },
        { "imagen": "img/02_frente.png", "profundidad": 1.0 }
      ],
      "movimiento": "izquierda", "dice": "Em 2007, um submarino desceu" }
  ]
}
```

## Campos generales

| Campo | Qué es | Por defecto |
|-------|--------|-------------|
| `formato` | `vertical` (1080x1920) o `horizontal` (1920x1080) | `vertical` |
| `audio` | audio del usuario, relativo a la carpeta | `voz.mp3` |
| `musica` | música aparte (se repite si es corta y baja cuando habla la voz) | ninguna |
| `volumen_musica` | volumen de la música | 0.12 |
| `color_resalte` | color de la palabra que se está diciendo y de los rótulos | `#FFD60A` |
| `subtitulos` | `false` para no ponerlos | `true` |
| `subtitulos_mayusculas` | subtítulos en mayúsculas | `true` |
| `altura_subtitulos` | posición vertical (0 arriba, 1 abajo) | 0.70 vertical, 0.86 horizontal |
| `fps` | cuadros por segundo | 30 vertical, 24 horizontal |
| `crf` / `preset` | calidad del MP4 | 17/slow vertical, 18/medium horizontal |
| `golpe_corte` | pequeño zoom de golpe en cada corte | `true` |
| `max_segundos_escena` | aviso si una escena dura más | 4 vertical, 8 horizontal |
| `efectos` | efectos de sonido con su segundo; máximo 2 por archivo | ninguno |

## Campos de cada escena

| Campo | Qué es |
|-------|--------|
| `id` | número de escena (para `--solo`) |
| `inicio`, `fin` | segundos. Contiguas: el `inicio` de una es el `fin` de la anterior |
| `imagen` | una imagen, o en su lugar `capas` |
| `foto` | `{"prompt": "..."}`: foto realista que hace `editor.py fotos` (en inglés). Rellena `imagen` sola |
| `capas` | varias imágenes PNG con transparencia, de fondo a frente. `profundidad` de 0 a 1: el fondo se mueve menos que el frente (efecto 2.5D) |
| `movimiento` | `acercar`, `alejar`, `izquierda`, `derecha`, `subir`, `bajar`, `quieto` |
| `intensidad` | fuerza del movimiento, 1.0 normal, 0.5 suave, 1.5 fuerte |
| `texto` | rótulo grande arriba (cifras, años, golpe clave). `\|` parte en líneas: la última va en color, las otras en blanco (`"MÁS GRANDE QUE\|ARGENTINA"`) |
| `color_texto` | color del rótulo de esa escena |
| `golpe` | `false` para un corte sin zoom de golpe |
| `dice` | lo que dice la voz en esa escena |
| `mapa` | en lugar de imagen: mapa animado (ver abajo) |
| `corte` | `j` (la imagen cambia después de que empieza la voz) o `l` (la imagen se adelanta a la voz) |
| `desfase` | segundos del corte J o L (por defecto 0,3) |

## `palabras.json`

Lista de palabras con tiempo, la arma `transcribir` o `palabras`:

```json
[ { "w": "Por", "s": 0.12, "e": 0.30 }, { "w": "que", "s": 0.30, "e": 0.41 } ]
```

Si existe, los subtítulos salen de acá. Si no, salen del `dice` de cada escena, repartido en su tiempo.

## Escena con `mapa`

Los tiempos (`desde`, `hasta`, `mover`) son segundos contados desde el inicio de la escena.

```json
{ "id": 1, "inicio": 0, "fin": 3, "dice": "Uma cidade no meio da Europa.",
  "mapa": {
    "desde": [-160, -60, 160, 75],
    "hasta": [-6, 49.5, 12, 55],
    "mover": [0, 2.2],
    "escala": "auto",
    "resaltar": [ { "pais": "NLD", "desde": 2.0 }, { "pais": "BEL", "desde": 2.2, "color": "#457B9D" } ],
    "puntos": [ { "nombre": "Baarle", "lon": 4.93, "lat": 51.44, "desde": 2.4, "lado": "derecha" } ],
    "rutas": [ { "puntos": [[-43.2, -22.9], [-60.0, -3.1]], "desde": 0.3, "hasta": 2.0, "punteada": false } ],
    "superponer": [ { "pais": "Brazil", "a": [15, 48], "desde": 0.2, "duracion": 1.6 } ],
    "etiquetas": [ { "texto": "OCEANO ATLÂNTICO", "lon": -30, "lat": 10, "desde": 0.5 } ],
    "colores": { "mar": "#16324F", "tierra": "#E8DFC8", "resalte": "#E63946", "punto": "#FFD60A" }
  } }
```

| Campo | Qué es |
|-------|--------|
| `desde`, `hasta` | cajas `[lon_min, lat_min, lon_max, lat_max]`. La cámara viaja de una a otra. Con una sola, queda quieta |
| `mover` | `[inicio, fin]` del viaje de cámara; por defecto toda la escena |
| `escala` | `auto` (elige detalle según el zoom), `110m`, `50m` o `10m` |
| `resaltar` | países o zonas que se pintan (nombre en inglés o ISO3), con `desde`, `hasta`, `color`. Si dos entradas tocan la misma zona, manda la última |
| `puntos` | lugares con `nombre`, `lon`, `lat`, `desde`, `lado` (`derecha`, `izquierda`, `arriba`, `abajo`), `pulso`. Si el nombre se corta en el borde, cambiá el `lado` |
| `rutas` | líneas que se dibujan de `desde` a `hasta`; `punteada`, `color`, `ancho`, `flecha` |
| `superponer` | país arrastrado hasta `a: [lon, lat]` con su tamaño real |
| `etiquetas` | textos fijos sobre el mapa |
| `colores` | paleta del mapa |

### Look del mapa (satelital 3D, el estilo por defecto)

| Campo | Qué es |
|-------|--------|
| `satelite` | `true` por defecto: foto satelital en color natural. El color sale de NASA Blue Marble (dominio público) y el detalle fino de Sentinel-2 cloudless 2016 (EOX, CC BY 4.0); el color propio de Sentinel-2 2016 sale amarillo dorado, por eso no se usa. `false` = mapa pintado con colores políticos |
| `estilo` | `"3d"` (por defecto: cámara inclinada, bloques elevados) o `"plano"` (mapa plano viejo). También `estilo_mapa` en el nivel general |
| `inclinacion` | cuánto se inclina la cámara (0 a 0,6; por defecto 0,35) |
| `alto_resalte` | altura en píxeles del bloque resaltado (por defecto 22). Cada entrada de `resaltar` acepta `alto` y `subir` (`false` = sin animación de subida) |
| `banderas` | `[{"bandera": "eg", "lon": 30, "lat": 26, "desde": 0.3, "alto": 300}]`: bandera en mástil con bola dorada. Código ISO de 2 letras en minúscula |
| `relieve`, `fuerza_relieve` | sombreado del terreno con datos de elevación (AWS Terrain Tiles). `fuerza_relieve` por defecto 0,35 en satélite |
| `gamma_satelite`, `saturacion`, `contraste` | ajuste de color de la foto satelital (1,0 / 1,1 / 1,08). No los subas: el desierto se pone dorado |
| `grilla` | meridianos y paralelos (apagada en satélite, prendida en el mapa pintado) |
| `atmosfera` | brillo azul arriba, como el borde del globo (por defecto `true`) |
| `tam_etiqueta` | tamaño del texto de las cápsulas (por defecto 44) |
| colores de resalte | usá colores vivos y saturados (`#FFD60A`, `#FF3B3B`, `#1FD17A`, `#B44DFF`): el bloque lleva la textura del satélite pero con el color pleno. Nada de pasteles, se ven opacos sobre el satélite |
| `color_pais` | `{"EGY": "#E76F51"}`: color de un país en el mapa pintado y de su bloque cuando se resalta |

Si en Claude.ai la red no deja bajar las fotos satelitales o la elevación, el mapa sale igual (pintado o sin relieve) y el script avisa. Decíselo al usuario.

**Crédito obligatorio** (va en la descripción del video): "Imagery: NASA Blue Marble; Sentinel-2 cloudless – s2maps.eu by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016)".

Los datos se bajan solos de Natural Earth a `datos/` la primera vez (hace falta internet). Si no hay, pedile al usuario los archivos `ne_110m/50m/10m_admin_0_countries.geojson` y guardalos como `datos/ne_<escala>_paises.geojson`.

### Zonas que no son países

Territorios en disputa, regiones o provincias: guardá un GeoJSON en `datos/` con un nombre que empiece por `extra` (por ejemplo `datos/extra_disputadas.geojson`) y se dibuja encima de los países. Se nombran por su campo `NAME` en `resaltar` o `superponer`. Natural Earth tiene uno de zonas en disputa: `ne_10m_admin_0_disputed_areas.geojson`, en el mismo repositorio que los países.
