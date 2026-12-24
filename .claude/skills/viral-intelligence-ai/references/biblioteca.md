# Biblioteca portátil

Lee la última biblioteca aportada o disponible en el proyecto. Si falta, usa assets/biblioteca.json como plantilla vacía. Mantén los archivos del paquete intactos. Genera una copia actualizada descargable llamada biblioteca-viral.json con todos los registros previos. Si el entorno solo acepta texto, devuelve JSON válido para copiar. Avisa que en otra conversación habrá que proporcionar la última copia si no está disponible. No prometas aprendizaje automático.

## Campos

- referencias: objetos con id, url o alias, plataforma, autor, fecha, duracion_s, cobertura, vistas, ventana, patron, evidencia, riesgo y prueba. Usa null para desconocidos y segundos o frases en evidencia. Guarda resúmenes, evita transcripciones completas y enlaces privados con tokens.
- reglas: objetos con id, fecha, instruccion, alcance y estado. Una corrección explícita sustituye solo la regla incompatible del mismo alcance. Conserva la anterior como inactiva. No conviertas un gusto puntual en regla permanente sin indicación.
- pruebas: objetos con id, referencia, variable, variantes, metrica, ventana, resultado y limites. Separa propuesta de resultado medido.

Deduplica por ID de publicación o alias estable. Ante un reenvío actualiza datos sin inflar recuentos. Conserva capturas de métricas en fechas distintas como historial. Verifica JSON, IDs únicos y que las entradas anteriores sigan presentes. No mezcles ejemplos con datos del canal.

## Comparación

Para cada patrón cuenta presencia entre casos evaluables y muestra n/N, un contraejemplo y condiciones de uso. Con un caso informa hipótesis individual. Si solo se eligieron éxitos, explica el sesgo y pide o busca ejemplos típicos del mismo creador. Compara con la mediana de otras publicaciones del mismo autor, plataforma, formato y ventana de exposición. Excluye duplicados y campañas conocidas. No mezcles vistas de 24 horas con acumuladas de meses.

Para calcular, prepara un JSON con la referencia y los controles comparables siguiendo assets/comparacion.json. Ejecuta `python3 scripts/comparar.py datos.json`. Cada id debe ser único. El cálculo presupone comparabilidad ya revisada. Con menos de cinco controles o mediana cero omite el múltiplo por convención editorial. Si no puedes ejecutar, calcula manualmente. Un múltiplo alto señala un caso para estudiar. No demuestra qué causó el rendimiento. Mantén el resultado cuantitativo separado de la puntuación de guion.
