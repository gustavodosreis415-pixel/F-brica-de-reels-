# 1 · Alcance y rendimiento

Identifica plataforma, autor, fecha, duración, idioma, vistas y momento de captura si están disponibles. Registra por separado texto, imágenes, audio y métricas accesibles. Distingue «observado», «aportado por el usuario», «calculado» e «hipótesis». Un título o una miniatura solo permiten evaluar el empaque.

## Acceso progresivo

1. Con URL, intenta abrir la publicación con herramientas habilitadas. Comprueba que el contenido corresponde al enlace. Si existe un conector autorizado de transcripción, úsalo dentro de su alcance. No evadas restricciones ni pidas contraseñas. Si falla, pide el MP4 si se puede procesar, o subtítulos y capturas del inicio, giro y final.
2. Con archivo local, usa reproducción o comprensión audiovisual si existe. Alternativamente, con Python 3 y FFmpeg ejecuta desde la carpeta de la skill `python3 scripts/muestrear.py "video.mp4" "muestras"` en un directorio de salida nuevo. Examina las imágenes generadas con una herramienta visual. La extracción no implica que se hayan visto. El script cubre hasta 180 s, cada 0,5 s durante los primeros 5 s y cada 2 s después. Para un corte sospechoso usa reproducción o muestras más densas. Informa cobertura parcial y tiempos aproximados.
3. Con audio accesible, transcribe con las herramientas disponibles. Revisa nombres, cifras, palabras dudosas y cambios de voz. Si no se puede oír, trabaja con subtítulos y pide texto solo cuando sea imprescindible. Con SRT/VTT conserva intervalos originales. Con texto sin tiempo usa frases numeradas y estima tiempos solo bajo etiqueta explícita.
4. Verifica si un supuesto éxito tiene datos. Sin comparables llama al video «referencia». Considera audiencia previa, distribución pagada, tema y fecha como explicaciones alternativas. Para comparar usa el método de biblioteca.
