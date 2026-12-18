# Cómo hacer las imágenes

Una imagen por escena, que muestre exactamente lo que dice la voz en ese momento. Seguí la descripción del guionista; si algo no se puede dibujar bien, proponé otra imagen que cuente lo mismo.

## El nivel de calidad

Todo el video tiene que verse como un documental: **mapas satelitales y fotos realistas**. Nada de dibujos planos ni ilustraciones vectoriales, salvo que el usuario las pida.

- **Mapas**: foto satelital real (Sentinel-2 sin nubes) con relieve, cámara inclinada y el lugar importante como bloque elevado con borde de color. Ver `formato.md` → "Escena con `mapa`".
- **Todo lo demás**: fotos realistas (paisajes, objetos, personas anónimas), con la misma luz y paleta en todo el video.

## Antes de empezar: ficha de estilo

Antes de la primera foto, escribí una ficha corta y usala en todos los prompts (campo `estilo_fotos` de `escenas.json`, en inglés):

- Luz y color: por ejemplo "warm golden hour light, dusty desert tones, deep blue sky".
- Personajes: edad, ropa y colores de cada uno, repetidos igual en cada prompt.
- Época y lugar, con lo que investigaste: ropa, autos, barcos, edificios y mapas de ese año.

## Fotos realistas

En cada escena que no es mapa, poné `"foto": {"prompt": "..."}`. El prompt va en inglés y es concreto: sujeto, acción, lugar, luz y encuadre (close-up, wide, aerial, low angle). Después:

```
python3 editor.py fotos <carpeta>
```

- Si hay generador (Cloudflare Workers AI con `--cuenta` o `CLOUDFLARE_ACCOUNT_ID`), las hace solo en `fotos/NN.jpg` y las conecta a cada escena. `--rehacer 3,7` vuelve a hacer esas.
- Si no hay (por ejemplo en Claude.ai), escribe `prompts_fotos.md` con un prompt por escena y el nombre del archivo. Mandáselo al usuario: él las genera con la herramienta gratis que use (Gemini, ChatGPT, Leonardo, Bing Image Creator…) en vertical 9:16 y te las sube con esos nombres. Guardalas en `fotos/`.
- El script ya agrega al prompt: fotorrealismo, sin texto ni logos, personas anónimas, cinco dedos.
- Personas: adultos anónimos, mejor de espaldas, de lejos o solo las manos. Nunca personas reales ni famosas.
- Si la escena habla de un objeto (una bandera, una regla, un mapa antiguo), primer plano del objeto con fondo desenfocado.
- Revisá cada foto: manos con cinco dedos, nada de texto inventado, época correcta. Rehacé las que fallen.

## Si no se puede hacer fotos

Último recurso, y avisando al usuario: ilustraciones en SVG (`editor.py svg`) con tres planos en `capas` para que tengan paralaje. Nunca personajes tipo poroto o gota.

## Imágenes del usuario

Si el usuario manda fotos o referencias, tienen prioridad. Recortalas a la proporción del video sin cortar lo importante, y no les pongas texto encima salvo el rótulo del montador.

## Antes de pasar al render

- `python3 editor.py hoja <carpeta>` y miralas todas.
- ¿Cada imagen corresponde a lo que dice la voz en ese segundo?
- ¿Los personajes y la paleta son iguales en todas?
- ¿Hay algo fuera de época?
- ¿Algo importante queda donde van los subtítulos (abajo del centro) o el rótulo (arriba)? Movelo.
- Mandale las hojas al usuario y esperá su OK.
