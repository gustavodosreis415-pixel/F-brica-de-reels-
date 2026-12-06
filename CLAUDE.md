# Fábrica de reels

El usuario entrega **audio de voz + guion**. Claude hace todo lo demás: transcribe, divide en
escenas, escribe los prompts, genera las fotos realistas, monta con HyperFrames y renderiza un
reel vertical 1080x1920 listo para Instagram/TikTok.

Habla con el usuario en español rioplatense/neutro, corto y claro.

## Al empezar una sesión

```bash
npm run setup        # npm install + modelo de transcripción Parakeet (una vez por máquina)
```

- En la nube de Claude Code, Node necesita `NODE_USE_ENV_PROXY=1` para salir por el proxy (los
  scripts de npm ya lo ponen).
- Imágenes: proveedor en `config.json`. **Por defecto `omniroute`**: el router OmniRoute
  (instalado con npm global, API compatible con OpenAI en `http://127.0.0.1:20128/v1`) recibe
  el pedido y lo manda al proveedor conectado (hoy Cloudflare). `npm run omniroute` lo instala,
  lo arranca y conecta Cloudflare; `npm run setup` y `npm run imagenes` lo llaman solos. El
  modelo va en `omniroute_modelo` (`<proveedor>/<modelo>`, por defecto
  `cloudflare-ai/@cf/leonardo/lucid-origin`: OmniRoute manda JSON y no sirve para Flux 2,
  que pide multipart). Para más proveedores: `omniroute providers add <id>` (ver
  `omniroute providers available`). Alternativas directas: `cloudflare` (permite Flux 2 Klein)
  y `gemini`.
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
   `estilo`, `personajes`, `idea`, `prompt`, `movimiento` y `texto` siguiendo **`guias/prompts.md`**
   (ver formato y reglas abajo).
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
  "personajes": { "anjo": "an exhausted elderly guardian angel with dirty grey wings, ..." },
  "escenas": [
    { "id": 1, "inicio": 0, "fin": 1.8, "movimiento": "acercar",
      "idea": "el ángel está agotado",
      "prompt": "Close-up of {anjo} sitting on a curb ...",
      "texto": "¿SABÍAS?" }
  ]
}
```

- `dice`: lo escribe el esqueleto como ayuda; el montador lo ignora.
- `idea`: qué tiene que entender quien mira en esa escena (se escribe antes del prompt).
- `personajes`: descripción fija de cada personaje; en los prompts se escribe `{id}` y el script la pega
  tal cual (también el cuaderno de Colab).
- `inicio`/`fin` en segundos, sacados de `palabras.json`. Escenas contiguas, sin huecos: la
  primera empieza en 0 y la última termina exactamente en la duración del audio (el montador lo
  valida).
- Corta en el **inicio de una palabra**, idealmente donde arranca una idea nueva.
- `movimiento`: `acercar`, `alejar`, `izquierda`, `derecha`, `subir`, `bajar` (opcional; si
  falta, alterna solo). La cámara se mueve con intención: acercar en momentos de tensión,
  alejar para revelar.
- `prompt` en inglés, concreto: sujeto, acción, lugar, luz, encuadre (close-up / wide / low
  angle), en el orden de `guias/prompts.md`. El protagonista va como `{id}` para que sea el mismo.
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
- `reels/<slug>/` — cada reel. Se suben a git `entrada/`, `palabras.json` y `escenas.json`;
  `imagenes/`, `video/` y el MP4 no (son pesados y se regeneran).
- La documentación de HyperFrames está en `node_modules/hyperframes/dist/skills/` (sobre todo
  `hyperframes/references/format.md`) y en `npx hyperframes docs <tema>`.

## Skills open-higgsfield (`.claude/skills/`)

Pack gratis (MIT) de 37 skills de [open-higgsfield-skills](https://github.com/mojomast/open-higgsfield-skills).
- Funcionan acá, sin GPU: `story-bible`, `shot-planning`, `shot-qc`, `continuity-check` (plan),
  `film-assembly`, `subtitles-captions` (parte ffmpeg). Úsalas para planear y revisar los reels.
- El resto (animar fotos, lip-sync, voz Chatterbox, música, upscale…) necesita un servidor ComfyUI
  con GPU. Opción gratis: Google Colab (skill `google-colab-runner`), que abre el usuario con su
  cuenta; la GPU gratis T4 (16 GB) solo da para el nivel "draft".
- La voz sigue siendo Kokoro pt-BR salvo que el usuario pida otra.

## Imágenes en Google Colab (cuando se acaba el cupo de Cloudflare)

`colab/imagenes.ipynb` genera las imágenes de un capítulo con FLUX.2 Klein 4B (Apache-2.0, sin token)
en la GPU gratis T4. Lee `reels/<slug>/escenas.json` desde GitHub (rama del parámetro `RAMA`), así que
**primero commitea y sube `escenas.json`**. El usuario lo abre en Colab (link abajo o Archivo → Subir
cuaderno), pone el capítulo, "Ejecutar todas", y manda el zip. Luego:
`npm run importar -- <slug> <zip>` y se sigue con `npm run hoja`.
Link: https://colab.research.google.com/github/gustavodosreis415-pixel/F-brica-de-reels-/blob/claude/optimistic-planck-zbpgvq/colab/imagenes.ipynb
