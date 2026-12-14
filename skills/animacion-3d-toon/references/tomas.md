# De la narración a las tomas

## 1. Cortes

Abrí `palabras.json` junto al guion. Cada idea nueva de la voz es un corte: el `start` de la
primera palabra de la idea es el `t0` de la toma. Las tomas duran 1,5–4 s; si una idea dura más,
partila en dos (lejos → cerca, o cambio de ángulo). La primera toma empieza en 0 y el gancho dura
hasta el primer corte (unos 2–3 s).

Escribí primero la tabla y después el código:

| # | t0 | Voz | Se ve | Cámara | Texto |
|---|---|---|---|---|---|
| 1 | 0 | ¿Alaska es el estado más grande del mundo? | Alaska se levanta dorada con bandera | globo, de 9,5 a 8,2, tilt 22→28 | gancho |
| 2 | 2,72 | No, es apenas el séptimo. | Barras 3D, Alaska dorada 7.ª | sube y se corre a la derecha | tarjeta "#7" |

## 2. Lenguaje de cámara

- **Gancho**: la imagen más fuerte, cerca y en movimiento. Plano bajo o inclinado.
- **Presentar un lugar**: plano general alto y después acercarse (o al revés, para revelar).
- **Dato o número**: acercarse al objeto mientras la tarjeta cuenta.
- **Comparación**: plano que muestre las dos cosas a la vez. La pieza que se compara se mueve y se
  superpone (en un globo, girando sobre la esfera para no deformar el tamaño).
- **Tensión**: acercarse despacio, fov más cerrado. **Alivio o cierre**: alejarse.
- **Final**: volver a la imagen o el ángulo del principio, para el bucle.
- Alterná lejos y cerca. No repitas el mismo movimiento dos tomas seguidas.
- El objeto principal queda en el tercio superior o medio: abajo van los subtítulos (y > 1400 px).

## 3. Animar lo que dice la voz

Sincronizá cada gesto con la palabra: si la voz dice "México" en 27,6 s, la pieza de México empieza
a moverse en `ramp(t, 27.6, 28.9)`. Los rótulos y las tarjetas aparecen en el `start` de la palabra
(o 2 cuadros antes). Números: la tarjeta entra con el nombre y el número cuenta cuando la voz dice
la cifra (`kt`).

Gestos que funcionan:
- levantarse en dorado con rebote (`eback`) y una bandera encima;
- brotar de a uno (árboles, casas, personas) con `showInst`;
- piezas que vuelan y se superponen para comparar tamaños;
- barras que crecen una tras otra, con el ítem destacado en dorado;
- un arco o flecha que se dibuja de A a B (tubo sobre una curva);
- un mapa viejo que se "borra" y deja ver el actual (shader, ejemplo isla);
- calendarios que pasan hojas y relojes que giran (ejemplo isla);
- un personaje que señala, se preocupa o festeja, con boca movida por `window.AMP` (ejemplo itaipu).

## 4. Personajes

Usá `makeEngineer` + `pose` (itaipu) o `makePerson` + `pose` (isla) como base: cuerpo articulado
con cápsulas, brazos con codo, manos, cabeza con ojos, cejas y boca, ropa en capas (camisa,
pantalón, casco, chaleco). Cambiá colores y ropa según la época y el lugar. Nada de porotos ni
blobs. Nunca personas reales.

## 5. Antes del render

Capturas cada 0,5 s, hojas de contacto, revisión propia y aprobación del usuario (ver SKILL.md).
