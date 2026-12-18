# Cómo hacer las imágenes

Una imagen por escena, que muestre exactamente lo que dice la voz en ese momento. Seguí la descripción del guionista; si algo no se puede dibujar bien, proponé otra imagen que cuente lo mismo.

## Antes de empezar: ficha de estilo

Antes de la primera imagen, escribí una ficha corta y usala en todas:

- Paleta: 5 o 6 colores en hex (fondo, tierra, agua, acento, piel, sombras).
- Estilo: ilustración editorial vectorial con profundidad (2.5D): fondo, plano medio y frente, degradados suaves, sombras, luz con dirección.
- Personajes: cómo es cada uno (edad, ropa, colores) para repetirlo igual en cada escena.
- Época y lugar, con lo que investigaste: ropa, barcos, autos, edificios, mapas de ese año.

Si es el primer video del usuario con esta skill, mostrale una o dos imágenes de prueba con la ficha antes de hacer todas.

## Mapas (lo más importante en geografía)

```
python3 editor.py mapa --caja=-75,-35,-34,6 --resaltar Brazil --puntos "Brasília:-47.88,-15.79" --tam 1620x2880 -o img/03.png
```

- `--caja=lon_min,lat_min,lon_max,lat_max` (con `=` porque empieza con signo menos). El script la agranda para que tenga la proporción del video.
- `--resaltar`: países en inglés o código ISO de 3 letras (BRA, ARG), separados por coma.
- `--puntos`: lugares con nombre, longitud y latitud. Buscá las coordenadas, no las inventes.
- `--escala 10m` para lugares chicos (islas, enclaves); `50m` para países; `110m` para el mundo entero.
- La primera vez baja los datos de Natural Earth desde GitHub. Si no hay internet, pedile al usuario el archivo `ne_50m_admin_0_countries.geojson` y pasalo con `--datos`.
- Para "acercarse" a un lugar: dos o tres mapas seguidos con cajas cada vez más chicas, y `movimiento: acercar`.
- Para mostrar una ruta o una frontera, dibujá encima del PNG con Pillow (líneas, flechas, círculos).
- Colores con `--mar`, `--tierra`, `--color-resalte`, `--color-punto` para que sigan la paleta.

## Ilustraciones

Dos caminos:

1. **SVG**: escribí el SVG con `viewBox="0 0 1080 1920"` (o `0 0 1920 1080`) y pasalo a PNG con `python3 editor.py svg img/05.svg`. Es el mejor camino para escenas con formas limpias, degradados y sombras.
2. **Pillow**: para texturas, ruido, trazos o para dibujar encima de un mapa.

Para que no parezcan dibujos pobres:

- Siempre tres planos: fondo (cielo, mar, horizonte), medio (el lugar) y frente (un objeto o silueta cerca de cámara). Si los guardás como PNG separados con transparencia, usá `capas` y el movimiento se ve en 2.5D.
- Degradados en cielo y agua, sombras proyectadas, una luz con dirección clara.
- Detalle donde mira el espectador; fondo más simple.
- Personas: adultos con anatomía real (cabeza, cuello, hombros, brazos y piernas proporcionados, cinco dedos), ropa con pliegues y colores. Nada de personajes tipo poroto o gota. Si una persona no sale bien, mostrala de espaldas, en silueta o de lejos.
- Nada de logos, marcas ni caras de personas reales.

## Imágenes del usuario

Si el usuario manda fotos o referencias, tienen prioridad. Recortalas a la proporción del video sin cortar lo importante, y no les pongas texto encima salvo el rótulo del montador.

## Antes de pasar al render

- `python3 editor.py hoja <carpeta>` y miralas todas.
- ¿Cada imagen corresponde a lo que dice la voz en ese segundo?
- ¿Los personajes y la paleta son iguales en todas?
- ¿Hay algo fuera de época?
- ¿Algo importante queda donde van los subtítulos (abajo del centro) o el rótulo (arriba)? Movelo.
- Mandale las hojas al usuario y esperá su OK.
