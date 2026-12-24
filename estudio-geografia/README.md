# Geography AI Studio — Claude Code

Un único proyecto para tu canal de misterios geográficos. Contiene **14 subagentes especializados + un director principal (Claude de la sesión actual)**. Es una configuración de Claude Code, no un servicio de render ni una copia de un software existente.

## Cómo usarlo en Windows

1. Descarga y descomprime el ZIP completo en una carpeta, por ejemplo `C:\\Users\\TuUsuario\\Documents\\geography-ai-studio`.
2. Conserva la carpeta oculta `.claude` y el archivo `CLAUDE.md`. Abre esa carpeta como proyecto de Claude Code (por ejemplo, usa la terminal en la carpeta y ejecuta `claude` si lo tienes instalado).
3. Revisa la lista de subagentes con `/agents` si está disponible en tu versión. Los archivos de agentes viven en `.claude/agents/`; las habilidades dentro de `.claude/skills/`. No es necesario activar agent teams experimentales: el director usa subagentes de proyecto. Verifica que Claude haya cargado la configuración.
4. Adjunta tus archivos al proyecto, o señala sus rutas. Escribe: **Haz este video.** O ejecuta `/producir-video` con el tema/guion/audio.
5. Para controlar desde el iPhone, inicia Claude Code en esa computadora y usa Remote Control desde una versión/plan compatible. La PC debe seguir encendida cuando dependas de sus herramientas locales. Una conexión remota no aumenta la velocidad de render.

### Pruebas de entrada
- `Solo guion: ¿Por qué Estados Unidos devolvió territorio a México y movió un río?`
- `Solo ganchos: quiero un Short de Okinotorishima de unos 60 segundos.`
- `Analiza estos enlaces y extrae mecanismos, no copies las frases.`
- `Haz este video usando el guion aprobado y el audio que están en inputs.`
- `Edita este audio, hazlo vertical 9:16 y revisa antes de exportar.`

## El equipo
**Director principal:** coordina, delega, controla dependencias y recibe resultados.

**Equipo de guion (6):** investigación factual · análisis viral · laboratorio de ganchos · arquitectura y loops · guionista final · auditor de guion.

**Equipo de edición (8):** sincronización de audio · dirección visual · retención de edición · verificación visual · dirección de cámara · animación Blender · editor final · control de calidad.

El gancho recibe 40% aproximadamente del esfuerzo editorial del nuevo guion; el resto, 60%. No es 40% de duración. El método genera mínimo 12 candidatos originales en una producción completa, compara 3 finalistas, trabaja el cuerpo y los loops, verifica fuentes y aprueba un único texto final. No presupone viralidad.

## Habilidades incorporadas
- guionista-geografia-natural: tu skill anterior, conservada.
- viral-intelligence-ai: tu skill anterior de análisis viral, conservada.
- editor-geografico-pro: la skill anterior de edición, conservada.
- hook-lab: especialización de ganchos y selección.
- producir-video: orquestador integral que carga el protocolo del estudio.

## Herramientas
Blender, FFmpeg/ffprobe, fuentes cartográficas verificables, audio autorizado y otras herramientas deben estar instaladas/conectadas. El proyecto no las instala ni trae modelos 3D, metraje o música. Puedes ejecutar opcionalmente `python scripts/preflight.py` y `python scripts/new_job.py chamizal --title "El Chamizal"` para revisar capacidades y crear un espacio de trabajo separado.
Cuando no haya audio real, la sincronización queda estimada; cuando no haya render disponible, el sistema entrega un plan útil y explica qué falta. El proceso no inventa un MP4 ni un porcentaje de retención. 
Los agentes se ejecutan cuando Claude los invoca y consumen el uso de tu plan. Las instrucciones favorecen 2–3 especialistas concurrentes para controlar el costo, y evitan reescribir guiones aprobados. No habilitan permisos automáticos ni instalan dependencias.

Documentación oficial:
- https://code.claude.com/docs/en/sub-agents
- https://code.claude.com/docs/en/skills
- https://code.claude.com/docs/en/remote-control
