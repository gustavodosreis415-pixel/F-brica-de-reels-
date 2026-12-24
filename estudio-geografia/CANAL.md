# El canal: público, duración y búsqueda de temas

Reglas del usuario. Mandan sobre los valores por defecto del estudio y de las skills. Todos los agentes leen este archivo.

## Formato
- **Duración: de 35 a 48 segundos. 48 es el máximo absoluto.** (Anula los 60 s de las skills). Si un audio ya aprobado dura más, avisar al usuario; no cortarlo.
- Español latino neutro. Público: México, Argentina y el resto de Sudamérica. No Europa.
- Contenido: geografía y "geografía imposible": cosas que parecen irreales pero son reales y comprobables.
- Estilo propio. De los virales se toma el mecanismo, no las frases, imágenes ni música.

## Los agentes buscan afuera
La skill dice cómo trabajar; la información sale de internet. analista-viral, investigador-geografico, laboratorio-ganchos, retencion-edicion y verificador-visual deben buscar en la web en cada trabajo, no responder de memoria.

### Virales (analista-viral)
- Shorts de las **últimas 4 semanas**, con fecha y vistas comprobadas. Entre 4 y 8 semanas, solo como apoyo. Más viejo no cuenta como tendencia.
- Preferir videos en español con público latino. Uno en inglés sirve si el formato todavía no se gastó en español.
- Comparar las vistas con lo normal de ese canal: un canal chico que explota dice más que uno enorme.
- Anotar formato, primer cuadro, primera frase, duración, cierre y qué hace que la gente comente o comparta. Decir qué se vio de verdad y qué no.

- `python3 estudio-geografia/scripts/buscar_shorts.py --detalles 0 --salida <job>/research/shorts.json ["búsqueda" ...]` lista Shorts de este mes con vistas y antigüedad. Lo corre **una sola vez el director** al empezar y los agentes leen el resultado: si se hacen muchas consultas seguidas, YouTube bloquea por un rato. No esquivar el bloqueo.
- Antes de elegir un tema, buscar esas palabras exactas para ver cuánta competencia hay.

### Qué busca la gente
- `python3 estudio-geografia/scripts/buscar_temas.py` lee el autocompletado del buscador de YouTube en México, Argentina, Colombia, Perú y Chile.
- El autocompletado muestra búsquedas reales pero **no da cantidad de búsquedas**. No inventar volúmenes.

### Elegir tema
Un tema sirve si cumple las cuatro:
1. La gente lo busca con palabras concretas.
2. Es actual o vuelve siempre.
3. Parece irreal y se puede comprobar.
4. Le toca de cerca al público latino, o provoca discusión.

## Título = búsqueda
- Elegir la búsqueda **antes** de escribir el guion. El título contiene esas palabras casi tal cual, la voz las dice en los primeros segundos y el video responde esa pregunta de verdad.

## Gancho y cierre
- El gancho se entiende sin sonido.
- El cierre da un motivo real para comentar o compartir: una pregunta con dos respuestas posibles, una comparación entre países o un dato para mandarle a alguien. Nada de "comenta y sígueme".
- En disputas entre países, presentar los hechos y las dos posturas. Sin burlas a ningún país.

## Animación
- Se hace **por código**: Blender con Python (`bpy`) para 3D, y HyperFrames o Remotion para mapas 2D, textos y subtítulos. El agente escribe el código, renderiza y mira los cuadros.
- Si `blender` no está instalado, sirve el paquete de Python: `python3 -m venv <scratch>/bl && <scratch>/bl/bin/pip install bpy` (probado: Blender 5.3.1 en CPU con Python 3.13).
