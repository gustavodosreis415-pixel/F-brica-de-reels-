# Referencia de estilo: territorio que se levanta

Cuadros del reel "Los 7 estados más grandes" (1080×1920, renderizados con supersampling 2x), en el
momento en que cada región está levantada. Así tienen que verse los próximos videos de mapas.

- `limpias/`: solo el 3D, sin textos. `con-textos/`: tal cual el video (gancho, tarjeta, subtítulos, etiquetas).
- `hoja-limpias.jpg` y `hoja-con-textos.jpg`: las 15 en una sola imagen.
- `45-grados/`: **solo el territorio levantado**, centrado y visto con la cámara inclinada a 45°,
  sin textos. `recortes/` (1080×1350, casi todo es la losa dorada) y `vertical/` (1080×1920).
  `hoja-recortes.jpg` tiene las 8 juntas. Son las mejores para mostrar el efecto de elevación.

Qué tiene el estilo:
- Globo 3D con países y estados en colores pastel, bordes oscuros gruesos (países) y finos
  (estados), ríos y lagos celestes, grilla de meridianos y fondo azul noche.
- La región de la que habla la voz **sube** como una losa dorada (#F4B63F) con paredes y sombra,
  con un rebote al subir, y lleva su bandera flameando encima.
- Sombreado toon de 3 tonos y contorno negro en todo.
- Comparaciones: el otro país vuela sobre el globo, semitransparente y con su color, y se apoya
  encima para comparar tamaños reales.
- Tarjeta arriba a la izquierda (puesto, bandera, nombre y km² que cuentan), subtítulos grandes
  abajo con una palabra en amarillo y etiquetas de ciudades y países.

Se generan con `reels/estados-grandes/3d` (ver `GUIA.md`). El código y la técnica están en la skill
`skills/animacion-3d-toon`.
