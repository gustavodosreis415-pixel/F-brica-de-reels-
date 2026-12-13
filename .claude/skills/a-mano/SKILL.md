---
name: a-mano
description: Escribe o reescribe historias, guiones, posts y emails para que no tengan la estructura típica de un texto de IA. Usa los rasgos que el estudio StoryScope (Universidad de Maryland y Google DeepMind, 2026) encontró al comparar 61.608 historias de personas y de IA. Úsala cuando el usuario escriba «/a-mano», pida «que no se note que es IA», «escríbelo como una persona» o pase un texto para que suene humano.
---

# /a-mano

Lo que delata un texto de IA no son solo las palabras. Es **cómo está montada la historia**: demasiado ordenada, en
línea recta, con la lección explicada al final. El estudio StoryScope lo distingue con un 93 % de acierto (macro-F1)
sin fijarse en el estilo, solo en la estructura. Esta skill trabaja sobre esa estructura.

No promete burlar detectores: los que miran el estilo palabra a palabra siguen siendo muy precisos. Lo que hace es que
el texto deje de contarse como lo contaría cualquier IA.

## 1 · Antes de escribir

1. Pregunta para quién es, qué tiene que sentir o hacer quien lo lea, y en qué formato va (post, guion, email, relato).
2. **Si el texto cuenta hechos reales** (un post, un email, tu historia): pide qué pasó, cuándo, con quién, qué cifras.
   No inventes ninguno. Lo que falte, márcalo `[POR CONFIRMAR]` y sigue: se puede entregar con huecos.
3. **Si es ficción**, inventar es el trabajo. Elige detalles concretos (un objeto, una frase que alguien dijo), pero
   sin llenar el texto de cifras exactas que no hacen falta.
4. Si no hay a quién preguntar, no te pares: decide tú, apúntalo en la entrega y sigue.

## 2 · El plan (decide esto antes de redactar)

Para cada punto, elige qué vas a hacer y escríbelo en una línea. Entre paréntesis, cuánto lo hace la IA frente a
las personas en el estudio.

Son **tendencias, no prohibiciones**: las personas también hacen todo esto, solo que menos. En un texto de menos de
400 palabras no caben las diez: elige las 6 o 7 que más encajen y di cuáles dejas fuera. La 1, la 3 y la 7 van siempre.

1. **La moraleja no se dice.** Ni el narrador explica el tema ni nadie lo resume en un diálogo
   (el narrador comenta el tema: IA 77 %, personas 52 %). El lector tiene que llegar solo.
2. **Dos líneas, no una.** Añade una segunda línea que contraste con la principal: otra persona, otro problema,
   algo que no encaja (sin subtramas: IA 79 %, personas 57 %).
3. **El protagonista no lo arregla todo.** La salida llega en parte de fuera, cuesta algo o queda a medias
   (lo resuelve el protagonista: IA 69 %, personas 46 %).
4. **Una decisión sin héroe.** La elección principal tiene un coste o una parte gris. Nada de buenos claros.
5. **Rompe el orden.** Empieza por el medio o por el final, o mete un salto atrás (con uno basta). Lo ideal: algo que
   se revela después y cambia cómo se lee lo anterior. Es lo que más distingue a las personas.
6. **Presenta a la gente haciendo algo**, no describiéndola por fuera (presentación por descripción: IA 52 %, personas 30 %).
7. **Emociones por lo que hace la gente**, no con el cuerpo en metáfora («se le encogió el pecho»: IA 81 %, personas 38 %)
   ni con etiquetas («sintió rabia»).
8. **Menos decorado sensorial.** Nada de olores de relleno (la IA mete olores en el 82 % de las historias, las personas
   en el 57 %) ni paisajes que reflejan cómo se siente el personaje. Si la escena lo pide (una panadería huele), un
   olor concreto y una sola vez.
9. **Que la tensión suba.** Cada paso con más en juego que el anterior, aunque el último sea un giro y no un golpe.
   Nada de un problema que se mantiene igual.
10. **El final no cierra con lazo.** Sin epílogo que lo explique, sin «y entonces entendió que…». Puede acabar en una
    imagen o en una frase dicha por alguien.

## 3 · Escribe

Escribe el texto siguiendo el plan. Frases de distinta longitud. Palabras que el usuario diría hablando.
Quita cualquier frase que podría estar en el texto de otra persona sobre otro tema.

Cuidado con convertir los remedios en una fórmula nueva: cifras exactas en cada frase, todos los párrafos acabando en
frase corta y seca, el mismo truco repetido. Eso también suena a máquina.

## 4 · Repaso obligatorio

Antes de entregar, repasa el texto punto por punto contra la lista del paso 2. Para cada uno: **cumple / no cumple**
y la frase exacta que lo demuestra. En las reglas que piden que algo no esté (moraleja, olores, final con lazo), di
qué has buscado y que no está. Lo que no cumpla, reescríbelo y vuelve a repasarlo.

Después léelo como si fuera de otra persona, de principio a fin y sin la lista delante: ¿se lee bien o parece un
resumen? Si parece un resumen, devuelve escenas aunque cueste una regla. Busca también:

- frases que explican lo que ya se ha visto;
- un final que resume;
- emociones nombradas («sintió», «se dio cuenta de que»);
- olores, luces y paisajes de relleno.

## 5 · Según la IA que lo escriba

Cada IA tiene su manía (StoryScope, huellas por modelo):

- **Claude**: la tensión no sube y los finales son tranquilos, con epílogo. → Sube la apuesta en cada escena y corta
  antes del epílogo.
- **ChatGPT**: usa el cotilleo y el rumor para mover la historia (64 % frente a 44-55 % del resto) y la cuenta como un
  recuerdo de hace años. → Que pase ahora, delante del lector, y que lo mueva una acción, no un rumor.
- **Gemini**: presenta a los personajes describiéndolos por fuera. → Preséntalos en acción o hablando.

## 6 · Si no es una historia

En un post, un guion o un email los mismos puntos se traducen así:

- moraleja → no cierres con la lección; deja la última frase en el hecho o en la pregunta;
- dos líneas → junto a lo que cuentas, algo que no encaja o que te salió mal;
- el protagonista no lo arregla todo → cuenta qué falló o qué no sabes todavía;
- rompe el orden → empieza por el resultado o por el momento raro, y explica después.

## Entrega

1. Lo que has entendido y lo que está `[POR CONFIRMAR]`.
2. El plan en diez líneas.
3. El texto.
4. El repaso: cumple / no cumple, punto por punto.

Cuando el usuario te corrija algo, guárdalo como regla para los siguientes textos. Nunca cambies un hecho para que
quede más bonito.
