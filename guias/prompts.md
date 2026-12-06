# Cómo escribir los prompts de la fábrica

Técnicas del curso de Anthropic [prompt-eng-interactive-tutorial](https://github.com/anthropics/prompt-eng-interactive-tutorial)
aplicadas a los dos tipos de prompt de la fábrica: los **guiones** (los escribe Claude) y los **prompts de
imagen** (los lee FLUX). Las reglas de `reglas/` mandan sobre esta guía.

## 1. Pensar antes de escribir (cap. 6: paso a paso)

Antes de escribir ningún prompt, rellena el campo `idea` de cada escena en `escenas.json`: en una frase en
español, **qué tiene que entender quien mira** en ese momento ("el pez tiene luz propia", "él casi se rinde").
Recién después se escribe el `prompt` que muestra esa idea. Si dos escenas seguidas tienen la misma idea, se unen;
si una escena tiene dos ideas, se parte.

## 2. Ser claro y directo (cap. 2)

Cada prompt de imagen sigue **siempre este orden**:

1. **Encuadre**: `Close-up`, `Medium shot`, `Wide shot`, `Low angle`, `Extreme wide underwater shot`…
2. **Sujeto**: el personaje con su descripción fija (`{faroleiro}`) o el objeto, con material, color y tamaño.
3. **Acción**: un verbo concreto en presente (`kneeling`, `unrolling`, `lunging`).
4. **Lugar**: dónde, con 2–3 detalles físicos (`wet black rocks`, `seaweed on the sand`).
5. **Luz y hora**: de dónde viene y de qué color (`warm golden lamp light`, `grey dawn`).
6. **Emoción visible**: lo que se **ve**, no lo que se siente (`tears on his wrinkled cheeks`, no `sad`).

`imagenes.mjs` avisa si un prompt no tiene encuadre o tiene menos de 15 palabras.

## 3. Separar datos e instrucciones (cap. 4)

- Los personajes van **una sola vez** en `personajes` de `escenas.json`, y en los prompts se escriben como
  `{id}`. El script pega la descripción exacta, así el personaje es igual en todas las escenas:

  ```json
  "personajes": { "faroleiro": "a weathered elderly lighthouse keeper in his seventies, short white beard, ..." },
  "escenas": [ { "prompt": "Medium shot of {faroleiro} kneeling at the edge of the sea at night, ..." } ]
  ```
- En una miniserie, las descripciones salen de la biblia (`series/<serie>/biblia.md`) copiadas tal cual.
- El `estilo` común va en `estilo`, no repetido en cada escena. El script ya añade fotorrealismo, manos, ojos,
  sin texto y sin personas reales.

## 4. Formato fijo (cap. 5)

El formato de `escenas.json` es el de `CLAUDE.md`. Los prompts se escriben en inglés y los rótulos (`texto`) en
el idioma de la voz, en mayúsculas y con pocas palabras.

## 5. Ejemplos de esta fábrica (cap. 7)

| Mal | Por qué | Bien |
|---|---|---|
| `Wide shot of a violent storm ... at the foot of a white lighthouse` | salió un grupo de gente mirando | `Empty deserted coast, no people at all. Wide shot of a violent storm ...` (decir en positivo lo que hay: costa vacía) |
| `... unrolling a yellowed old paper` | el personaje cambió de gorra | usar siempre `{faroleiro}`, con la gorra en la descripción fija |
| `... sitting on rocks holding a letter, crying` | no se veía el llanto | `eyes closed, crying, visible tears running down his wrinkled cheeks` |
| `Deep ocean darkness where no sunlight reaches` | sin encuadre: composición al azar | `Wide underwater shot: deep ocean darkness where no sunlight reaches` |

## 6. Evitar inventos (cap. 8)

- **Guiones de historias reales**: cada dato (nombre, fecha, cifra, lugar) tiene que salir del guion del
  usuario o de una fuente comprobada. Si no se puede comprobar, se le pregunta al usuario. Nunca se rellena con
  algo que suene bien.
- Se puede decir "no sé": es mejor avisar que un dato está en duda que entregarlo inventado.
- **Imágenes**: el modelo inventa lo que no se le pide. Por eso hay que nombrar todo lo que tiene que estar
  (quién, cuántos, dónde) y describir el lugar vacío si no tiene que haber gente.

## 7. Encadenar y corregir (apéndice: prompts encadenados)

guion → `idea` por escena → `prompt` → `hoja.jpg` → rehacer. Al rehacer una imagen, se cambia **solo lo que
falló** y se dice en positivo y de forma concreta (ver la tabla de ejemplos). Nunca se repite el mismo prompt
esperando otro resultado.
