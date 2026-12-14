# Cómo usar la skill animacion-3d-toon en Claude

La skill está en `skills/animacion-3d-toon/` y empaquetada en `skills/animacion-3d-toon.zip`.

## Opción A: como Skill en claude.ai (recomendada)

1. En claude.ai: **Configuración → Capacidades** y activá **Ejecución de código y creación de archivos**.
2. En la misma página, en **Skills**, tocá **Subir skill** y elegí `animacion-3d-toon.zip`.
3. Listo. En cualquier chat o proyecto, pedí por ejemplo: "Animá este audio en 3D con la skill
   animacion-3d-toon" y adjuntá el audio y el guion (o el `palabras.json` de la Fábrica).

## Opción B: dentro de un Proyecto

1. Creá un proyecto (por ejemplo "Videos 3D") y subí la skill como en la opción A: las skills
   funcionan también dentro de los proyectos.
2. En **Instrucciones del proyecto** pegá:

   > Para cada video usá la skill animacion-3d-toon: seguí su flujo (transcribir, investigar, tabla
   > de tomas, plantilla, revisión cada 0,5 s, aprobación, sonido, render SS=2). Mostrame la tabla de
   > tomas y las hojas de capturas antes del render final. No inventes datos ni cambies números.
   > Nada de personajes tipo poroto, personas reales ni logos. Cada efecto de sonido 2 veces como
   > máximo.

3. Si preferís no usar skills, podés subir a **Conocimiento del proyecto** los archivos de texto
   `SKILL.md`, `references/*.md`, `plantilla/web/main.js`, `plantilla/web/index.html` y, como
   ejemplo, `ejemplos/estados-grandes/web/main.js`. Así Claude los usa de referencia, pero no puede
   ejecutar los scripts desde ahí.

## Qué esperar

- Si el entorno de código de Claude tiene red para npm y puede abrir Chromium, Claude renderiza el
  video ahí mismo. Si no, te entrega el proyecto en un ZIP y lo renderizás en tu compu con:
  ```bash
  bash armar.sh palabras.json voz.mp3
  node render.mjs stills fotos 0.5,3,6
  SS=2 bash render_paralelo.sh 4 mezcla_final.wav video.mp4
  ```
  Necesitás Node 18+, Python 3, ffmpeg y Chrome. En Windows, los `.sh` corren con Git Bash o WSL.
- Todo es gratis. Lo único que se descarga son three.js, las fuentes, el modelo de transcripción
  (una vez, ~500 MB) y los mapas de Natural Earth cuando hacen falta.
