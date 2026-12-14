---
name: guion-pais-viral
description: Escribe en español guiones de viaje «un país por vez» con la estructura de retención del video de Egipto analizado (gancho de contraste, 3 enigmas, paradas numeradas, mito o verdad, el otro lado, conexión con el público, callback final). Sirve para video largo de YouTube o reel corto. Úsala cuando pidan un guion/video sobre un país, una ciudad o una región «en ese estilo», «como el de Egipto» o «un país por vez».
---

# Guion de país, formato viral (español)

Antes de nada lee **`referencias/analisis.md`** (qué hace que funcione) y **`referencias/plantilla.md`** (marcas,
esqueletos y banco de frases). Escribí siempre con la skill **`a-mano`** (`.claude/skills/a-mano/SKILL.md`).

## 0 · Datos de entrada

Pedí lo que falte en una sola pregunta; lo que no contesten, decidilo vos y anotalo en la entrega.

| Dato | Por defecto |
|------|-------------|
| País / ciudad / región | — (obligatorio) |
| Formato | `largo` (YouTube 16:9, 15–30 min) o `corto` (reel 9:16, 60–90 s). Por defecto `corto`, porque la fábrica hace reels. |
| Público | Latinoamérica hispana en general. Si dicen un país (Argentina, México…), las comparaciones, la moneda y la «conexión» son de ese país. |
| Registro | Voseo rioplatense («mirá», «vos»). Neutro («mira», «tú») si lo piden. Uno solo en todo el guion. |
| Canal y lema | `<canal>` / `<lema>` hasta que el usuario los dé. **Nunca** el nombre ni el lema del canal original. |

## 1 · Investigación (antes de escribir una línea)

Buscá en la web (WebSearch) y anotá **cada cifra con fuente y año**. Lo que no se pueda confirmar va como
`[POR CONFIRMAR]` o se descarta. Nada de copiar cifras del guion de Egipto sin verificarlas. Si el país tiene época
histórica en juego, verificá cómo era en esa época.

Lista de caza (el gancho y los bloques salen de acá):

1. **La postal + su contradicción**: la imagen más famosa del país y algo actual pegado a ella que la rompe.
2. **Paradoja de gente/territorio**: población y dónde vive (concentrada, dispersa, en una franja, en islas…).
3. **Algo cotidiano barato o caro** + un **conflicto grande** por esa misma cosa (protesta, ley, guerra, crisis).
4. **Una amenaza lejana o futura** que se pueda nombrar sin decir qué es (para el `[BUCLE]`).
5. **Tres enigmas**: uno de comparación de tiempos/tamaños que engaña; uno con **pista que toca al público**
   («una pista: hablaba español»); una **palabra local con doble sentido**.
6. **Seis o más mitos** sobre el país (creencias falsas, o verdades que parecen falsas). Mejor si alguno se compara
   con el país del público.
7. **El otro lado** (mínimo 3 en largo, 1 en corto): inflación/moneda, sueldo mínimo frente a alquiler, contaminación,
   seguridad, estafas al turista, medio ambiente, el problema del futuro. Buscá también **un giro digno** dentro de
   alguno (gente que resuelve algo).
8. **Conexión con el público**: comercio, productos, palabras compartidas, migrantes, deportistas, un personaje
   histórico del país del público que pasó por allá.
9. **Precios en moneda local + conversión** a la moneda del público (comida de calle, transporte, nafta, alquiler).
10. **4–6 palabras locales** útiles (saludo, «vamos», «no pasa nada», «si Dios quiere»…) y **una que resuma al
    pueblo** para el cierre.
11. **Paradas** (largo: 8–13; corto: 1): ordenadas para que **el paisaje cambie cada vez** (ciudad → campo →
    desierto/montaña → costa…) y la última vuelva al punto de partida visto de otra forma.

## 2 · Plan de bucles

Antes de redactar, escribí una tabla corta: qué se abre, dónde (en % del video) y dónde se cierra.

- Al terminar el gancho tiene que haber **cinco o seis preguntas abiertas** (largo) o **dos** (corto).
- Un enigma se cierra **a mitad o a 2/3**, en el lugar del viaje donde pasó. Otro se **re-siembra** a mitad
  (`[PISTA n]`, «guardate esa pregunta») y se cierra al final.
- El `[BUCLE]` se abre en el gancho y se cierra en el último cuarto con «¿Te acordás de…?».
- Entre dos bucles largos siempre hay uno corto (`[MITO]`).
- Alternar lindo / duro: nunca dos `[OTRO LADO]` seguidos ni cinco paradas lindas seguidas.

## 3 · Redacción

Escribí en `reels/<slug>/entrada/guion-marcado.md` (crear con `npm run nuevo -- <slug>` si no existe), con las marcas
de `plantilla.md`, solas en su línea, y las fuentes al final tras `---FUENTES---`.

Reglas de escritura (detalle y ejemplos en `analisis.md` §4):

- Primera palabra: una orden de mirar («Mirá bien…»). Nada de «hola», ni presentación, ni marca antes del gancho.
- Frases de habla, 6–15 palabras. Segunda persona todo el tiempo. Narrador en primera persona de viajero.
- Encadenar con «Y…» (más o menos un tercio de las frases), sin cortes secos de capítulo.
- **Ningún dato solo**: cada cifra lleva comparación con algo del público, un «o sea», un «pero» o una persona
  haciendo algo. Un dato concreto cada 2–3 frases.
- Cada parada abre con un minigancho de una línea.
- Fuentes nombradas al pasar («según el instituto de estadística…») y honestidad con las leyendas («dice la leyenda…
  pero nadie lo puede probar»).
- Cada `[CTA]` va seguido de un puente que adelanta lo que viene. CTAs del largo: temprano (suscribirse + «¿desde qué
  ciudad me ves?»), a 2/3 (like + adelanto de un enigma), final («si llegaste hasta acá…» + elegir el próximo país).
- `[PREGUNTA]` al público cada 4–6 min en largo: preguntas de sí/no con opinión, con pros y contras en la balanza.
- **Cierre**: respuestas de los enigmas → respuesta a la pregunta central con **gente concreta haciendo cosas** →
  la palabra local → `[CALLBACK]` a la primera imagen → despedida en el idioma local → CTA → lema.
- Siguiendo `a-mano`: la moraleja no se explica (el original lo hace dos veces y es lo más flojo). Que la lista de
  gente y la imagen del inicio hagan el trabajo. Nada de «en conclusión», «nos enseña», «sintió».
- No copiar frases del guion original: se copia la estructura y los mecanismos, no el texto.

Reel corto: usar el esqueleto corto de `plantilla.md`. La última frase tiene que empalmar con la primera para que el
reel se vea en bucle (regla base de `CLAUDE.md`).

## 4 · Revisión con código

```bash
npm run revisar-guion -- <slug>            # largo
npm run revisar-guion -- <slug> --corto    # reel
```

Comprueba: gancho primero y marca después, cifras y pregunta en el gancho, enigmas con respuesta (repartidas), bucles
abiertos lejos de su cierre, paradas numeradas sin saltos, densidad de mitos / otro lado / conexión, distancia
máxima sin hablarle al público, puente después de cada CTA, callback final, largo de frase, cifras cada 100 palabras,
muletillas de IA y `[POR CONFIRMAR]` pendientes. Sale con código 1 si hay `✗`.

Corregí hasta que no quede ningún `✗`. Los `!` se miran uno por uno: se arreglan o se dice en la entrega por qué no.
Después, el repaso de `a-mano` (cumple / no cumple con la frase que lo prueba).

## 5 · Salida para la voz y el video

```bash
npm run revisar-guion -- <slug> --limpio   # escribe entrada/guion.txt sin marcas ni fuentes
```

- Adaptar la escritura para la voz (nombres extranjeros, cifras largas) en `guion.txt`, no en el marcado.
- Reel: seguir el flujo normal de la fábrica (`CLAUDE.md`: voz → transcribir → esqueleto → imágenes → reel). Los
  bloques del guion ayudan a cortar escenas: cada `[MITO]` lleva rótulo «¿MITO O VERDAD?» y luego «MITO»/«VERDAD»;
  las cifras fuertes van en `texto`.
- Largo 16:9: la fábrica hoy renderiza vertical. Avisar al usuario y acordar el formato antes de montar.

## Entrega

1. País, formato, público, registro y lo que quedó `[POR CONFIRMAR]`.
2. Tabla de bucles (qué se abre y dónde se cierra).
3. El guion (archivo `guion-marcado.md`) y el resultado de `revisar-guion`.
4. Repaso `a-mano` en pocas líneas.
