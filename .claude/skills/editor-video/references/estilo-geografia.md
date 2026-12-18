# Estilo de animación para geografía y misterios geográficos

Cada nicho tiene su forma de animar. En geografía **el protagonista es el mapa**: el espectador quiere ver dónde queda, cuánto mide, por dónde pasa la línea. La foto realista acompaña, pero el mapa explica. Este es el estilo por defecto de la skill; si el usuario pide otro, manda el usuario.

## La regla general

Explicar mostrando, no narrando. Si la voz dice "está más cerca de África que de Portugal", la imagen tiene que *mostrar* las dos distancias, no solo el lugar.

Reparto aproximado de escenas:

| Tipo | Cortos | Largos |
|------|--------|--------|
| Mapa animado | 50 a 60 % | 40 a 50 % |
| Foto realista del lugar o de la escena | 30 a 40 % | 35 a 45 % |
| Rótulo, cifra o comparación gráfica | 10 % | 10 a 15 % |

Nunca tres mapas iguales seguidos: alterná zoom, ruta, comparación y foto.

## Las animaciones de mapa (todas las hace `"mapa"` en `escenas.json`)

1. **Vuelo hacia el lugar** (`desde` mundo o continente, `hasta` el lugar). Es la apertura típica del nicho: ubica al espectador en 2 o 3 segundos. Ideal para la escena 1 o 2 y cada vez que la historia cambia de lugar.
2. **País o región que se pinta** (`resaltar` con `desde`). Para nombrar un país, mostrar quién controla qué, o un antes y después de una frontera. Pintá en el momento en que la voz dice el nombre.
3. **Punto que aparece con pulso** (`puntos`). Para una ciudad, una isla, el lugar del misterio. Que aparezca cuando la voz lo nombra.
4. **Ruta que se dibuja** (`rutas`). Viajes, expediciones, ríos, fronteras que se trazan, rutas de barcos. La ruta tarda lo que tarda la frase. `punteada: true` para rutas inciertas o históricas.
5. **Comparación de tamaño real** (`superponer`). Arrastrar un país encima de otro lugar conservando su tamaño de verdad. Es de lo que más retiene en geografía: usala cuando el guion habla de tamaños ("Groenlandia no es tan grande como parece").
6. **Etiquetas** (`etiquetas`). Nombres de mares, países o regiones sobre el mapa, solo los necesarios.

## El look: satelital y realista

- **Mapas con foto satelital** (Sentinel-2 sin nubes, color natural), relieve suave, cámara inclinada como si fuera un globo, luz de atmósfera arriba. Es el estilo de los canales grandes del nicho.
- El lugar importante **sube como un bloque** con paredes, sombra y borde de color. Los demás países quedan con su color satelital y fronteras finas blancas.
- **Banderas en mástil** clavadas en el país (`banderas`) cuando la voz nombra al país.
- **Cápsulas oscuras** con punto blanco para ciudades y lugares (`puntos`).
- **Títulos grandes** en Anton: primera línea blanca, última amarilla (`"texto": "MÁS GRANDE QUE|ARGENTINA"`).
- **Fotos realistas** para todo lo que no es mapa (ver `imagenes.md`): paisajes, objetos de la época, personas anónimas de lejos o de espaldas.
- Nada de colores chillones en el mapa: el color va solo en lo que importa (el bloque resaltado, la ruta, el título).

## Cámara y ritmo

- Mapa: el movimiento lo hace el vuelo; no le sumes otro.
- Foto: `acercar` cuando sube la tensión, `alejar` para revelar algo grande, `izquierda`/`derecha` para recorrer un paisaje o una costa.
- Corto: 1,5 a 3 s por escena. Largo: 3 a 8 s, y en los tramos de mapa se puede ir más lento si algo se está dibujando.
- El momento del gancho y el giro llevan la animación más fuerte del video (el vuelo más largo, la comparación de tamaño).

## Cortes J y L (como en las películas)

Cuando la voz y la imagen no cambian exactamente al mismo tiempo:

- **Corte J** (`"corte": "j"`): la voz de la idea nueva empieza mientras todavía se ve la imagen anterior, y la imagen cambia un poco después (0,2 a 0,5 s). Da sensación de continuidad, como si la historia empujara. Usalo cuando la frase nueva sigue la misma idea o cuando la imagen nueva es una revelación que conviene retrasar.
- **Corte L** (`"corte": "l"`): la imagen nueva aparece antes de que la voz la nombre (la imagen se adelanta). Usalo para anticipar: el espectador ve el lugar y la voz lo confirma.
- `desfase` ajusta el tiempo (por defecto 0,3 s). Los subtítulos siguen siempre a la voz.
- No en todos los cortes: uno de cada tres o cuatro. El resto, corte directo en la palabra.
- Con sonido: un efecto ambiente (olas, viento) que empieza medio segundo antes del corte también es un corte J.

## Lo que no va en este nicho

- Mapas inventados o "aproximados". Las coordenadas se buscan.
- Fronteras actuales en una historia de otro siglo sin avisarlo: si el mapa de la época era distinto, decilo en un rótulo o dibujá la frontera de la época con `rutas`.
- Imágenes genéricas de "misterio" (niebla, signos de pregunta) que no muestran el lugar.
- Efectos de transición llamativos (giros, destellos). En geografía el corte limpio con un golpe de zoom alcanza.

## Del guion del guionista a `escenas.json`

El guionista marca en el mapa de escenas una columna "Plano" y otra "Corte". Así se traducen:

| Plano del guion | En `escenas.json` |
|-----------------|-------------------|
| `vuelo` | `mapa` con `desde` (mundo o continente) y `hasta` (el lugar) |
| `pintar` | `mapa` con `resaltar` |
| `punto` | `mapa` con `puntos` |
| `ruta` | `mapa` con `rutas` |
| `tamaño` | `mapa` con `superponer` |
| `foto` | `"foto": {"prompt": ...}` (o `imagen` si la manda el usuario) |
| `rótulo` | `texto` sobre la imagen o el mapa de esa escena |
| Corte `J` / `L` | `"corte": "j"` / `"corte": "l"` |

Un mismo `mapa` puede combinar varias cosas (vuelo + pintar + punto). Si el guion no trae columna "Plano" (guiones viejos u otro guionista), elegí vos el plano con este documento.
