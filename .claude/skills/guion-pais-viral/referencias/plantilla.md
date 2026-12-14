# Plantilla con marcas + banco de frases (español)

El guion se escribe en `guion-marcado.md` con **marcas solas en su línea**. El script
`npm run revisar-guion` las lee para comprobar la estructura y después las quita para la voz.

## Marcas

| Marca | Qué es |
|-------|--------|
| `[GANCHO]` | Arranque. Siempre el primer bloque. |
| `[ENIGMA 1]` … `[ENIGMA 3]` | Planteo de cada enigma (dentro del gancho, antes de `[MARCA]`). |
| `[PISTA 3]` | Re-siembra de un enigma a mitad de video («guardate esta pregunta»). |
| `[RESPUESTA 1]` … | Donde se responde cada enigma. |
| `[BUCLE rio]` / `[CIERRA rio]` | Pregunta larga abierta (la amenaza sin nombre) y dónde se cierra. El nombre es libre, sin espacios. |
| `[MARCA]` | Nombre del canal + lema. Va **después** del gancho. |
| `[UBICACION]` | Mapa, tamaño comparado, dato raro de geografía. |
| `[PARADA 1]` … `[PARADA N]` | Cada parada del viaje, numeradas sin saltos. |
| `[MITO]` | «¿Mito o verdad?». |
| `[OTRO LADO]` | Bloque duro: economía, contaminación, amenazas. |
| `[CONEXION]` | Lo que une al país con el público. |
| `[PREGUNTA]` | Pregunta directa al público para comentarios. |
| `[CTA]` | Pedido (suscribirse, like, comentar). Siempre seguido de un puente. |
| `[CALLBACK]` | Vuelta a una imagen o dato de antes. El último va en el cierre y rima con la primera frase. |
| `[CIERRE]` | Tramo final. |

Las fuentes van en un bloque aparte al final del archivo, después de una línea `---FUENTES---`
(el script no las cuenta como texto de voz).

## Esqueleto largo (YouTube 16:9, 15–30 min, 2.500–4.500 palabras)

```
[GANCHO]
Mirá bien esta <postal del país>. <Cifra enorme>.
Y ahora mirá lo que tiene al lado. <3 cosas concretas que la contradicen>.
<Frase-imagen que resume el choque>.
Bienvenido a <país>, <paradoja de gente/territorio con 2 cifras>.
Acá, <algo cotidiano> cuesta <precio en la moneda del público>. Pero <conflicto enorme por esa misma cosa>.
[BUCLE <nombre>]
Y <lo más importante del país> podría estar amenazado por <algo sin nombrar, lejos>.
Entonces, la pregunta de hoy es esta: ¿<país> vive solo de <estereotipo> o hay un país <opuesto> que casi nadie muestra?
Y en el camino, tres enigmas para vos.
[ENIGMA 1]
Primero: <comparación de tiempos/tamaños que parece obvia y no lo es>.
[ENIGMA 2]
Segundo: <pregunta con pista que toca al público: «una pista: hablaba español»>.
[ENIGMA 3]
Y tercero: la palabra <local> para <cosa cotidiana> también quiere decir otra cosa. ¿Cuál?
Te voy a llevar de <lugar 1> hasta <lugar raro>, pasando por <3 paradas con su minigancho>.
Y también te voy a mostrar lo que no sale en la postal: <2 problemas>.
[MARCA]
Bienvenido a <canal>, <lema>. Hoy, <país>.

[UBICACION]
...comparación de tamaño con algo del público... dato raro...

[CTA]
Si te gusta viajar sin salir de casa, suscribite... contame desde qué ciudad me ves.
Y quedate hasta el final, porque el primer mito empieza ahora.

[MITO]
¿Mito o verdad? <afirmación>. <Mito./Verdad./Depende.> <dato>. <comparación con el público>.

(pueblo, religión, una fiesta, 4 palabras locales con traducción)

[PARADA 1]
La primera parada es <lugar>. <minigancho de una línea>.
...
[OTRO LADO]
Pero ahora, el otro lado. ...
...
[PISTA 3]
¿Y sabés qué quiere decir <palabra> además de <cosa>? Guardate esa pregunta. Es nuestro tercer enigma.
...
[CONEXION]
Y ahora, nuestra conexión. ¿Qué une a <país del público> con <país>? ...
...
[CTA]
Si te está gustando el viaje, dejá tu like... Y preparate, porque ahora <adelanto de lo que viene y de un enigma>.
...
[RESPUESTA 2]
...
[PREGUNTA]
Y ahora quiero saber de vos, con sinceridad: ¿vivirías en <país>? <2 a favor>, pero <2 en contra>. Escribí sí o no, ¿y por qué?
...
[CIERRA <nombre>]
¿Te acordás de <amenaza sin nombre>? ...
...
[PARADA N]
Y la última parada es volver a donde empezó todo, pero visto desde arriba...

[CIERRE]
[RESPUESTA 1]
[RESPUESTA 3]
Y la gran pregunta: ¿<país> vive solo de <estereotipo>? No. <gente concreta haciendo cosas, 4-5>.
<una palabra local que resume>.
[CALLBACK]
¿Te acordás del comienzo? <frase-imagen del gancho>. <frase corta que la cierra>.
<despedida en el idioma local>.
[CTA]
Si llegaste hasta acá, sos de los míos. ... ¿Qué país querés ver? El más pedido puede ser el próximo.
<lema>.

---FUENTES---
- <dato> — <fuente, año>
```

## Esqueleto corto (reel 9:16, 60–90 s, 150–250 palabras)

Mismo motor, comprimido. Una sola parada o un solo dato fuerte del país.

```
[GANCHO]
Mirá <postal>. <cifra>. Ahora mirá lo que tiene al lado: <contraste>.
[ENIGMA 1]
<una pregunta que se responde al final>
[MITO]
¿Mito o verdad? ...
[OTRO LADO]
Pero ... (un dato duro traducido a la vida del público)
[CONEXION]
(una línea que lo une al público)
[RESPUESTA 1]
...
[CALLBACK]
<vuelta a la primera imagen; la última frase empalma con la primera para el bucle>
```

## Banco de frases en español (variar, no repetir siempre la misma)

- **Mirar:** «Mirá bien…», «Fijate quién más vive en…», «Ahora mirá lo que hay al lado.»
- **Encadenar:** «Y ojo, que…», «Y acá viene lo raro.», «Y hay un detalle.», «Y no es todo.»
- **Traducir el dato:** «O sea, …», «Para que te des una idea, …», «Es como si …»
- **Pausa:** «Pensalo.», «Sí, leíste bien.» (en video: «Sí, escuchaste bien.»), «Así como suena.»
- **Giro:** «Pero…», «Hasta que…», «¿Y sabés quién quedó primero? …»
- **Honestidad:** «Dice la leyenda que… pero nadie lo puede probar.», «Los historiadores no se ponen de acuerdo.»
- **Otro lado:** «Pero ahora, el otro lado.», «Y esto no sale en la postal.»
- **Puente tras CTA:** «…y preparate, porque ahora…», «…porque lo que viene es todavía más raro.»
- **Callback:** «¿Te acordás de…?», «¿Y te acordás de la pregunta del principio?»
- **Cierre comunidad:** «Si llegaste hasta acá, sos de los míos.»

Elegir **un registro** al empezar (voseo rioplatense «mirá/vos» o neutro «mira/tú») y mantenerlo en todo el guion.
