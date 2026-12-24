# Editor Geográfico PRO
Skill original para la dirección y edición de Reels / Shorts sobre misterios geográficos. Las instrucciones principales de Claude están en inglés y el trabajo se entrega en español latino.

## Claude (sitio web/app)
Si las habilidades personalizadas están disponibles en tu cuenta, activa la función de creación de archivos/ejecución de código en Configuración; abre Personalizar > Habilidades, pulsa + y elige cargar una habilidad. Sube el ZIP completo. Actívala. Los nombres de menú pueden variar por versión y cuenta.
Guía oficial: https://support.claude.com/en/articles/12512198-how-to-create-custom-skills

## Claude Code
Descomprime la carpeta completa editor-geografico-pro dentro de ~/.claude/skills/ (para todos tus proyectos) o .claude/skills/ en tu repositorio (solo ese proyecto). En Windows, el directorio personal suele corresponder a %USERPROFILE%\.claude\skills\. No coloques otra carpeta del mismo nombre entre el directorio de la habilidad y SKILL.md. Abre una sesión nueva si no aparece y prueba /editor-geografico-pro.
Guía oficial: https://code.claude.com/docs/en/skills

## Uso diario
Solo adjunta tu guion, audio o video y escribe: "Haz este video", "Edita este audio" o "Mejora este video".
Para pedir explícitamente la ejecución: "Usa Editor Geográfico PRO. Produce y exporta el video; si falta algo imprescindible, dímelo antes de inventarlo".
Para plan sin render: "Solo el plan de edición".
El skill conserva el guion aprobado y trabaja con el audio real si está disponible. Producción por defecto: vertical 9:16, 1080×1920, 30 fps, mapas 3D originales, subtítulos grandes.

## Importante
La habilidad enseña el método de trabajo a Claude, pero no instala ni conecta Blender, FFmpeg, modelos de voz/imagen/video, datos cartográficos ni servicios de render. Claude puede realizar la edición en la medida en que tenga esas herramientas, archivos, permisos y cómputo; en caso contrario prepara un plan accionable y explica qué falta. No contiene API keys, música, metraje ni assets de terceros. El ejemplo del Chamizal es un bosquejo, no un MP4. El validador opcional solo verifica estructura/continuidad del JSON.
