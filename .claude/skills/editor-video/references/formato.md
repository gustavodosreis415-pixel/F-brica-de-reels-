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
| `capas` | varias imágenes PNG con transparencia, de fondo a frente. `profundidad` de 0 a 1: el fondo se mueve menos que el frente (efecto 2.5D) |
| `movimiento` | `acercar`, `alejar`, `izquierda`, `derecha`, `subir`, `bajar`, `quieto` |
| `intensidad` | fuerza del movimiento, 1.0 normal, 0.5 suave, 1.5 fuerte |
| `texto` | rótulo grande arriba (cifras, años, golpe clave) |
| `color_texto` | color del rótulo de esa escena |
| `golpe` | `false` para un corte sin zoom de golpe |
| `dice` | lo que dice la voz en esa escena |

## `palabras.json`

Lista de palabras con tiempo, la arma `transcribir` o `palabras`:

```json
[ { "w": "Por", "s": 0.12, "e": 0.30 }, { "w": "que", "s": 0.30, "e": 0.41 } ]
```

Si existe, los subtítulos salen de acá. Si no, salen del `dice` de cada escena, repartido en su tiempo.
