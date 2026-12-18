# Consejos de edición

## El primer segundo

- La imagen más fuerte va primero. Nada de logo, intro ni pantalla negra.
- En el primer cuadro ya tiene que estar el gancho: la imagen que nombra el guionista y, si ayuda, el rótulo con la cifra o la pregunta.

## Ritmo

- Cada cambio de escena es un pequeño golpe que retiene (el script hace un zoom corto en cada corte).
- Cortes en la voz, no al azar: al empezar una palabra, mejor en una pausa.
- Curva de energía en cortos: gancho rápido, desarrollo un poco más calmo, final rápido. En largos, alterná tramos rápidos (datos, mapas) con tramos más lentos (historia contada).
- Variá los planos: un mapa general, un detalle, un plano medio, un primer plano. Dos imágenes seguidas del mismo tipo cansan.
- No repitas el mismo movimiento de cámara en tres escenas seguidas.

## Subtítulos

- Siempre: la mayoría mira sin sonido.
- Pocas palabras por vez (3 en vertical), la palabra que se dice en color.
- Que no tapen lo importante de la imagen. Si tapan, cambiá `altura_subtitulos` o mové el objeto en la imagen.

## Rótulos

- Solo para lo que tiene que quedar: cifras, años, nombres de lugar, el golpe del gancho.
- Medio segundo como mínimo en pantalla.
- Los textos nunca van dibujados dentro de la ilustración: los pone el montador para que se lean bien.

## Sonido

- El audio del usuario no se toca: ni se corta ni se acelera.
- Nunca más de 2 segundos sin sonido. Si el audio tiene silencios largos, avisale al usuario.
- Cada efecto de sonido, como máximo 2 veces por video. Mejor pocos y en los momentos clave (el gancho, el giro).

## Final

- En cortos, la última imagen rima con la primera para que el video se vea en bucle.
- En largos, el cierre no se estira: última imagen fuerte y fin.

## Copiar el estilo de un video de referencia

Si el usuario manda un video que le gusta:

1. Sacá cuadros cada 0,5 s con `editor.py revisar referencia.mp4`.
2. Anotá cómo está hecho: tipo de plano, cada cuánto corta, dónde y cómo van los subtítulos, qué movimientos usa, cuándo entra la música.
3. Resumí 3 a 5 "movimientos firma" que se puedan repetir (por ejemplo: "corte con zoom en cada frase", "subtítulo de una palabra, amarillo, al centro").
4. Aplicalos con tus propias imágenes. Nunca uses las imágenes ni el material del video de referencia.

## Errores comunes

- Imagen que no corresponde con lo que dice la voz en ese segundo.
- Zoom que corta la cabeza de una persona o el punto marcado en el mapa: bajá `intensidad` o dejá margen en la imagen.
- Escenas de más de 4 s en un corto.
- Subtítulos sobre la cara de un personaje o sobre el lugar marcado.
- Datos o lugares mal ubicados en el mapa. Verificá las coordenadas.
