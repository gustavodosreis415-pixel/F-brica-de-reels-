# Fábrica de reels

El usuario entrega **audio de voz + guion**. Claude hace todo lo demás: transcribe, divide en
escenas, escribe los prompts, genera las fotos realistas, monta con HyperFrames y renderiza un
reel vertical 1080x1920 listo para Instagram/TikTok.

Habla con el usuario en español rioplatense/neutro, corto y claro.

## Canal actual: "Histórias reais tão incríveis que parecem inventadas"

Las skills del usuario mandan sobre todo este archivo (ver `reglas/README.md`):

- **Regla principal (manda sobre todo, léela primero):** `reglas/identidade_principal.md`.
  Estilo fijo: **Editorial Vector Cinematográfico 2.5D**; nunca personajes en forma de poroto.

- Guion: `.claude/skills/roteirista-historias-incriveis/SKILL.md` (pt-BR, historias reales
  verificadas, guion limpio para ElevenLabs + mapa de escenas).
- Video: `.claude/skills/illustrated-audio-video/SKILL.md` (ilustración vectorial 2D/2.5D con
  parallax, humanos adultos con chaquetas, 9:16 1080x1920 30 fps, sin subtítulos por defecto).
- Identidad: `shared/identidade_canal.json`.

Donde choquen con el flujo de abajo (fotos realistas, subtítulos palabra por palabra, escenas de
1,5–3 s), gana la skill.

## Al empezar una sesión

```bash
npm run setup        # npm install + modelo de transcripción Parakeet (una vez por máquina)
```

- En la nube de Claude Code, Node necesita `NODE_USE_ENV_PROXY=1` para salir por el proxy (los
  scripts de npm ya lo ponen).
- Imágenes: proveedor en `config.json`. **Por defecto `omniroute`**: el router OmniRoute
  (npm global, API compatible con OpenAI en `http://127.0.0.1:20128/v1`) hace de puerta única.
  `config.json` → `omniroute_cadena` es la lista de modelos (`<proveedor>/<modelo>`) en orden:
  `imagenes.mjs` prueba el primero y, si se queda sin cupo, no tiene cuenta o falla, salta solo
  al siguiente. `npm run omniroute` instala, arranca y conecta los proveedores de la cadena
  (`npm run setup` e `imagenes` lo llaman solos). Para sumar un proveedor: guardar su clave como
  Network secret del entorno para su host (o en `<PROVEEDOR>_API_KEY`), permitir el host en la
  red del entorno y agregarlo a la cadena (`omniroute providers available` lista los ids). Los
  combos propios de OmniRoute no sirven acá: solo aceptan los modelos de imagen que trae
  registrados (de Cloudflare, solo flux-1-schnell). Lucid Origin va por defecto porque OmniRoute
  manda JSON y Flux 2 pide multipart. Alternativas directas: `cloudflare` (Flux 2 Klein) y `gemini`.
  - **Cloudflare Workers AI** (gratis con cupo diario): `cloudflare_account_id` en `config.json`
    (no es secreto) y el token como **Network secret** del entorno para `api.cloudflare.com`
    (cabecera Authorization, Bearer), en la variable `CLOUDFLARE_API_TOKEN` o en el archivo
    `.cloudflare_token` de la raíz (ignorado por git).
  - **Gemini** (de pago; el plan gratuito no genera imágenes): variable `GEMINI_API_KEY`, archivo
    `.gemini_key` en la raíz, o Network secret para `generativelanguage.googleapis.com` con
    cabecera `x-goog-api-key`.
  - Nunca subas tokens ni claves a git (`.gemini_key`, `.cloudflare_token` y `.env` están en `.gitignore`).
  - Pollinations sin cuenta se probó y se descartó: baja resolución y marca de agua.
- Lee **`reglas/`** completo antes de planear un reel. Son las reglas del usuario y mandan sobre
  todo lo de este archivo.
- Mira **`referencias/`**: describe el estilo al que apuntamos.

## Flujo por reel

1. `npm run nuevo -- <slug>` → crea `reels/<slug>/entrada/`. El usuario pone ahí el audio
   (`voz.mp3` o cualquier audio) y `guion.txt`. Música opcional: `entrada/musica.mp3`.
2. `npm run transcribir -- <slug>` → `palabras.json` con tiempo por palabra. Compara con
   `guion.txt` y corrige en `palabras.json` las palabras mal transcritas (nombres, cifras),
   **sin tocar los tiempos**.
3. `npm run esqueleto -- <slug>` → propone cortes (1,5–3 s, en fin de frase o pausa) y escribe
   `escenas.json` con lo que dice la voz en cada escena (`dice`) y prompts vacíos.
   **Claude revisa los cortes** (une o parte escenas según las ideas del guion) y rellena
   `estilo`, `prompt`, `movimiento` y `texto` (ver formato y reglas abajo).
4. `npm run imagenes -- <slug>` → una foto por escena en `imagenes/`. Para rehacer algunas:
   `npm run imagenes -- <slug> --rehacer 3,7`.
5. `npm run hoja -- <slug>` → `hoja.jpg` con todas las imágenes numeradas. **Revísala** (y
   abre con Read las dudosas): manos con cinco dedos, ojos bien puestos, nada de
   texto/logos, coherencia del personaje entre escenas. Rehaz las que fallen.
6. `npm run reel -- <slug>` → monta el proyecto HyperFrames en `reels/<slug>/video/`, lo valida
   y renderiza `reels/<slug>/<slug>.mp4`. (Por separado: `npm run montar` y `npm run render`;
   `npm run render -- <slug> --fotos 0.2,3,8` saca capturas de esos segundos.)
7. Mira 3–4 fotogramas del MP4 (ffmpeg -ss) antes de entregarlo y envíale el MP4 al usuario.

## Formato de `escenas.json`

```json
{
  "estilo": "Dark cinematic color grade, deep reds and blacks, overcast light, Brazilian street realism.",
  "color_resalte": "#FFD60A",
  "escenas": [
    { "id": 1, "inicio": 0, "fin": 1.8, "movimiento": "acercar",
      "prompt": "Close-up of an exhausted elderly guardian angel with dirty grey wings ...",
      "texto": "¿SABÍAS?" }
  ]
}
```

- `dice`: lo escribe el esqueleto como ayuda; el montador lo ignora.
- `inicio`/`fin` en segundos, sacados de `palabras.json`. Escenas contiguas, sin huecos: la
  primera empieza en 0 y la última termina exactamente en la duración del audio (el montador lo
  valida).
- Corta en el **inicio de una palabra**, idealmente donde arranca una idea nueva.
- `movimiento`: `acercar`, `alejar`, `izquierda`, `derecha`, `subir`, `bajar` (opcional; si
  falta, alterna solo). La cámara se mueve con intención: acercar en momentos de tensión,
  alejar para revelar.
- `prompt` en inglés, concreto: sujeto, acción, lugar, luz, encuadre (close-up / wide / low
  angle). Repite la descripción física del protagonista en cada escena para que sea el mismo.
  `estilo` se añade a todos los prompts; el script ya añade fotorrealismo, manos, ojos, sin
  texto y sin personas reales.
- `texto` (opcional): rótulo grande arriba, solo para cifras o golpes clave (pocas palabras).
- `color_resalte` (opcional): color de la palabra que se está diciendo. `volumen_musica`
  (opcional, por defecto 0.12).

## Reglas base (las de `reglas/` mandan sobre estas)

- **Primer segundo**: la imagen más fuerte del reel va primero. Nada de introducciones.
- **Cada cambio de escena engancha**: corte con golpe de zoom (lo hace el montador). Escenas de
  1,5 a 3 s; nunca más de 4 s con la misma imagen.
- Una idea, una imagen: la foto ilustra exactamente lo que dice la voz en ese momento.
- Cifras: que se sientan (rótulo con `texto`, imagen que muestre la magnitud).
- Texto en pantalla: medio segundo como mínimo (el montador lo asegura).
- Nunca 2 s sin sonido: si el audio tiene silencios largos, avisa al usuario o pide música.
- El final enlaza con el principio (la última imagen rima con la primera) para que el reel
  se repita en bucle.
- **Nunca personas reales ni famosas**, ni logos o marcas reconocibles. Personajes anónimos.
- Personas: cinco dedos en cada mano, ojos dentro de la cara, proporciones correctas.

## Archivos

- `scripts/` — un script por paso (`lib.mjs` tiene utilidades comunes).
- `plantilla/` — configuración base del proyecto HyperFrames.
- `reglas/` — reglas/skill del usuario (léelas siempre).
- `referencias/` — notas y fotogramas de los reels de referencia.
- `.claude/skills/yt-*` — YouTube agent skill (github.com/Jakeschincariol/youtube-agent-skill, MIT):
  `/yt-script` (ganchos con 21 fórmulas + puntaje), `/yt-package` (título + miniatura), `/yt-shorts`,
  `/yt-retention` (CSV de retención de YouTube Studio), `/yt-edit` (silencios y muletillas), `/yt-seo`,
  `/yt-chapters`, `/yt-viral`, `/yt-plan`, `/yt-comment`, `/yt-audit`. Herramientas Python sin
  dependencias, p. ej. `python3 .claude/skills/yt-script/hookscore.py --hook "..."`. Ojo: puntúan
  con heurísticas en inglés; en pt-BR/español tómalo como orientación. Leen el perfil de voz
  `reglas/voice.md` (enlazado a `~/.claude/youtube/voice.md` por `npm run setup`); está sin llenar.
  Útil sobre todo para el gancho del primer segundo y el texto de publicación del reel.
- `.claude/skills/` — skills de video instaladas de GitHub (FFmpeg, Ghost Editor, Claude Shorts,
  HyperFrames, motion graphics, Three.js, TikTok). Se cargan solas en cada sesión. `yt-dlp` queda
  instalado por `npm run setup` para bajar videos de referencia.
- Plugins del proyecto (`.claude/settings.json`, se instalan solos al abrir la sesión):
  **lemo-opuscar** (99 estilos de película hechos en código) y **ponytail** (modo "programador
  vago": la solución más simple que funcione). Skill **agent-reach** en `.claude/skills/`.
- `skillspector scan <carpeta> --no-llm --recursive` — revisa una skill o plugin antes de instalarlo.
  Sin IA solo busca patrones: da muchas falsas alarmas (sobre todo en tests); revisa a mano las graves.
- `herramientas/OpenMontage/` — OpenMontage (lo instala `npm run setup`, no va a git): sistema de
  producción de video con pipelines, subtítulos, recorte de silencios y montaje. Tiene su propio
  `CLAUDE.md` y `AGENT_GUIDE.md`; úsalo desde esa carpeta. Imágenes, video y voz piden claves en su `.env`.
- `reels/<slug>/` — cada reel. Se suben a git `entrada/`, `palabras.json` y `escenas.json`;
  `imagenes/`, `video/` y el MP4 no (son pesados y se regeneran).
- La documentación de HyperFrames está en `node_modules/hyperframes/dist/skills/` (sobre todo
  `hyperframes/references/format.md`) y en `npx hyperframes docs <tema>`.
