---
name: illustrated-audio-video
description: Transform an uploaded narration or voiceover into a complete illustrated 2D/2.5D animated video for adult-oriented curiosities, history, science, and educational stories. Analyze audio, build a timed scene plan, create consistent stylized HUMAN characters wearing appealing jackets and real clothes (never bean/blob characters), design layered environments, animate actions and camera, render, mix optional sound design, run quality checks, and deliver the finished video. Preserve the user's narration unchanged.
---

# Illustrated audio video: voiceover → illustrated animation → finished video
## REGRA PRINCIPAL DO CANAL (ler primeiro)
Antes de qualquer tarefa, leia `reglas/identidade_principal.md` (Identidade Narrativa e Visual — Regra Principal). Ela manda sobre esta skill e sobre `shared/identidade_canal.json`. Estilo visual fixo: **Editorial Vector Cinematográfico 2.5D**; nunca personagens em formato de feijão.



## Compatibilidade de canal: Histórias Reais Incríveis (prioridade sobre padrões gerais)
Se esta skill estiver sendo usada no canal **Histórias reais tão incríveis que parecem inventadas**, aplique `shared/identidade_canal.json` e a skill `roteirista-historias-incriveis` como identidade editorial/visual compartilhada. **Para esse canal o formato é 9:16, 1080 × 1920, 30 fps**, mesmo que a versão original desta skill tenha 16:9 como padrão geral. O vídeo segue a duração REAL da narração recebida; os segundos e planos do roteirista são apenas estimativas.

O primeiro quadro (frame zero) deve mostrar o acontecimento/anomalia central, não um logo ou imagem vazia. O quadro final deve resolver visualmente a promessa do início quando possível. Manter estética humana e adulta com casacos e roupas completas de cores moderadamente claras; é proibido retroceder para personagens tipo feijão/blob. Somente incluir legendas ou títulos se solicitados.

Para história real: personagens históricos identificáveis, reconstituições genéricas e personagens-guia ficcionais devem ter IDs distintos; personagens-guia jamais devem ser apresentados como testemunhas documentadas. Não transformar metáforas visuais em afirmações falsas. Não replicar shot-for-shot o vídeo de referência.

A análise de `ffprobe`, transcrição, duração, contato/preview, renderização, mixagem e QA continuam seguindo as etapas abaixo, sem exceções. Se o arquivo JSON não estiver acessível, estas regras textuais continuam válidas.

## Goal
Turn the user's supplied narration into a complete, polished animated video. The narration is the source of truth for duration, pacing, scene order, and emotional beats. Build the visuals around the voice; never rewrite, retime, stretch, pitch-shift, denoise, or otherwise alter the supplied voice track unless the user explicitly requests audio editing.

The target look is **sophisticated illustrated 2D with convincing 2.5D depth**. It must be visually engaging for an **adult or general-curiosity audience**, not photorealistic 3D, not a preschool cartoon, and not a generic flat slideshow.

## Visual identity — REQUIRED ART DIRECTION

**The user's supplied character-reference image is the primary visual reference for the characters' silhouette, facial stylization, outfit construction, and overall illustrated appearance.** Match its general design language without copying another creator's exact characters. If the reference image is not available within the current project, follow the specifications below instead; do not claim you inspected an absent image.

### Characters — replace the old bean/blob aesthetic completely
- Draw **recognizably human, stylized illustrated characters** with distinct heads, necks, shoulders, torsos, arms, hands, hips, legs, and feet. Their anatomy can be simplified, but their silhouettes must read as people in real clothing.
- Use balanced, slightly stylized **adult proportions** (approximately 5.5–7 heads tall when full-body); avoid chibi proportions, giant heads, baby-like faces, and toy-figure anatomy.
- Use naturally shaped heads and defined hairlines, subtle noses, expressive eyebrows, clear but restrained eyes and mouths, and recognizable facial expressions. Avoid overly cute or exaggerated cartoon expressions.
- **Never design bean-head, potato, blob, pill, oval-body, faceless shadow, stick-figure, or one-piece amorphous characters.** Do not treat a jacket as decoration painted on an undefined bean-shaped body.
- Give main characters **actual outfits**, especially **jackets/coats with visible collars, lapels or hoods, seams, sleeves, cuffs, hems, fabric folds, and layered shirts**. Add trousers and shoes when the shot shows the full body. Hands must emerge naturally from sleeves; clothing must move with the body.
- Favor **medium-bright and softly saturated jacket colors**, not black-on-black outfits: for example, a lead character can wear a **clear medium blue jacket** with slightly lighter highlights, while secondary characters wear distinct coordinated colors inspired by the reference image. If the reference already defines a companion's coat color, **preserve its hue and brighten it slightly** rather than inventing a different costume.
- Use distinct silhouettes, hairstyles, face shapes, skin tones where appropriate, and clothing details so recurring characters are instantly identifiable. Keep these attributes identical across shots unless the narration requires a change.
- Characters should feel **approachable, believable, and designed for grown-up storytelling**, suitable for “Did you know?” facts, historical events, science, strange discoveries, and mysteries.

### Environments
- Create richly designed illustrated locations with readable architecture, furniture, props, plants, shelves, tools, city streets, laboratories, observatories, forests, ships, and landscape depth as appropriate to the story.
- Environments should complement the characters rather than swallow them in darkness. Maintain readable details in midtones and shadows.
- Choose a coherent, somewhat lively adult-editorial palette per location. Reserve very dark scenes for story moments that genuinely call for mystery, danger, or night.

### Vector finish
- Clean silhouettes, crisp edges, deliberate and consistent outlines, controlled gradients, delicate painted texture accents, and simplified readable shapes.
- Prefer vector-led construction with separable, animatable body parts. Avoid plastic-looking 3D rendering and pasted-on full-body character cutouts.

### 2.5D depth
- Separate foreground, character, prop, architecture, and distant-background layers. Use parallax, perspective, camera drift, and depth-aware staging so the illustrated world feels dimensional.

### Lighting and color — adult, colorful enough, never gloomy by default
- Use cinematic but **clear and inviting** lighting: warm window light, blue daylight, lamps, bounced fill, and gentle rim lights. Faces, jackets, and main actions must remain visible.
- Prefer a **balanced mid-brightness** image: rich but not muddy shadows, selective vivid accents, controlled contrast, and naturally colorful environments.
- Suggested base palette (adapt to story): sky blue `#6EACD5`, medium jacket blue `#478AC5`, warm ivory `#F2E9D8`, muted teal `#4D8C89`, ochre `#D2A458`, terracotta `#B97563`, deep slate `#35465B`. These are guides, not a mandatory flat color scheme.
- Avoid excessive blacks, nearly monochrome scenes, dirty gray overlays, crushed shadows, excessive sepia, neon rainbow palettes, candy colors, and highly saturated preschool aesthetics.
- The result should be **cinematic, contemporary, polished, slightly colorful, and mature** — an illustrated documentary, not a children's cartoon.

### Composition and motion
- One clear visual idea per shot. Keep important faces, props, and actions readable at final output size.
- Animate characters, clothing, props, atmosphere, and camera. Avoid a sequence of static illustrations with only a slow zoom.
- Use varied, purposeful framing and natural gestural animation. Keep the overall look continuous across scenes.

### Character-design rejection checklist (mandatory)
Reject and redesign any proposed character if it has a bean/potato/blob-shaped body; lacks recognizable shoulders, arms, legs, or real clothes; appears like a toddler/chibi toy; is only a black silhouette; wears featureless dark clothing; or deviates from the reference-image style. **Do not continue to full rendering with a rejected character design.**

## Core rules
- The uploaded voiceover is the master timeline. Final video duration must match it, within one frame where technically possible.
- Never change the voice track's content, speed, pitch, timing, or pauses.
- Do not invent spoken words or claim the narration says something that cannot be verified.
- Build an original visual interpretation. Do not recreate another creator's video shot-for-shot.
- Maintain character, prop, costume, scale, and location continuity across shots, including jacket color and tailoring.
- Every scene must communicate the specific sentence or idea being narrated at that moment.
- Avoid generic filler footage, unrelated decorative motion, and repetitive camera zooms.
- No captions, subtitles, labels, or title cards unless requested. Intentional text inside the depicted world is allowed if correctly spelled.
- Avoid real, named living people as characters unless the user explicitly requests a permitted depiction. Do not use brand mascots or logos without an appropriate request and rights.
- Do not depict graphic violence or use shock imagery. Keep sensitive historical or scientific subjects informative and respectful.
- Keep the user informed with concise task updates and a checklist. Show a storyboard/contact sheet before the final long render.
- Do not claim a render, export, or QA step succeeded until the relevant command has completed and its output has been checked.

## Defaults
- Aspect ratio: **16:9 landscape** for other projects; **9:16 vertical for Histórias Reais Incríveis**.
- Resolution: **1920 × 1080** for other projects; **1080 × 1920 for Histórias Reais Incríveis**.
- Frame rate: **30 fps**, constant frame rate.
- Color: **Rec.709**.
- Video: high-quality **H.264 MP4**.
- Audio: preserve original voiceover; AAC in final MP4.
- Duration: voiceover duration; frame count `round(duration_seconds × fps)`.
- Shot length: generally 3–8 seconds, adapted to narration beats.
- Visual density: one dominant action or metaphor per shot.
- Text: no subtitles by default.
- Vertical 9:16 is mandatory for Histórias Reais Incríveis; square, 4K, or other formats only when requested.
- **Character style: stylized adult humans in detailed colored jackets**, never bean characters.
- **Audience tone: engaging general-interest storytelling for adults**, not infantile and not overly dark.

## Stage 1: Intake
Always begin by checking the current conversation for an uploaded audio file.

**If an audio file is attached:**
1. Identify filename, format, sample rate, channel count, and duration.
2. Proceed to Stage 2.
3. If the user supplied a script, use it as the preferred transcript and improve alignment from it.
4. If no script is supplied, transcribe with the best available speech-recognition tool.

**If no audio file is attached:** Ask the user to upload the narration/voiceover. Ask for the script if available, but do not require it when audio can be transcribed. The current task is not a completed video without audio.

**Optional clarification:** Ask only if a missing decision materially changes the result, most commonly whether to use the default 16:9 or a requested 9:16 format. Do not present a long questionnaire.

## Stage 2: Audio analysis and timing
The supplied audio determines the complete edit.

### 2.1 Inspect the source
Use `ffprobe` to record exact duration; sample rate/channel layout; codec/bitrate; peak level and integrated loudness if available; leading/trailing silence; and major pauses. Never overwrite the original file. Copy it into the project as a read-only source asset.

### 2.2 Transcribe and align
Use available methods in this order:
1. User-supplied transcript, aligned to the audio with word timestamps.
2. Whisper or faster-whisper with word timestamps.
3. WhisperX or another supported forced aligner.
4. Phrase-level alignment using detected speech segments plus the transcript.

If none produces reliable timing, request the exact script instead of guessing. Audio remains authoritative over conflicting transcript text. Create:
- `work/transcript.txt`: verified transcript.
- `work/words.json`: word-level timestamps if available.
- `work/phrases.json`: phrase/sentence start and end times.
- `work/audio_report.md`: duration, pauses, confidence issues, timing notes.

Match sentence boundaries to natural pauses, flag uncertain words, and do not base jokes or key visual details on uncertain transcriptions.

### 2.3 Convert time to frames
For FPS, calculate `frame = round(time_seconds * FPS)`. Use one global timeline, deriving each shot's start/end frames from absolute timestamps; never accumulate independently rounded shot durations. Frame 0 should have an intentional visual hook. Land the final reveal on or just before the last spoken words without trimming the narration.

## Stage 3: Story and visual breakdown
Create `work/PLAN.md` **before** writing animation code.

### 3.1 Divide narration into visual beats
Split at meaningful changes of subject, location, time period, action or cause-and-effect, new character/object, explanation, reveal, emotional tone, punchline, or conclusion. Combine short connected phrases when they express one visual action; split longer sentences if the narration contains multiple distinct actions.

### 3.2 Shot plan format
For **every shot**, include:
- **Shot**: sequential ID.
- **Time**: start/end seconds and absolute frames.
- **Narration**: exact phrase(s) covered.
- **Visual idea**: what the viewer sees.
- **Location**: setting and time of day.
- **Cast**: stable character IDs, outfits, jacket colors, expression, and pose.
- **Action**: what physically changes during the shot.
- **Camera**: size, angle, movement, focal target.
- **Layers**: foreground, character/action, props, midground, background, atmosphere.
- **Lighting**: key, fill, practical lights, mood, visibility.
- **Transition**: how this shot connects to the next.
- **Sound cue**: optional event SFX/ambience.

### 3.3 Visual storytelling rules
Show the narrated action, rather than merely a character speaking. Turn abstract concepts into clear physical metaphors, diagrams, objects, or environmental changes. Introduce a new era/place with an establishing shot; use close-ups for mechanisms, clues, and details; show character reactions when they improve comprehension. Vary wide, medium, close-up, overhead, and insert compositions. Reserve the strongest camera move for the most important reveal. Motivate transitions through motion, light, shape, or time. Keep character attire and faces consistent and visible.

## Stage 4: Art direction and asset design
Create `work/STYLE_GUIDE.md` before generating the full asset set.

### 4.1 Style guide
Define palette with named colors and hex values; outline thickness/treatment; shape language; **human adult proportions**; face/expression rules; **jacket and clothing construction**; material/texture treatment; lighting rules; environment detail; depth-layer conventions; and camera/animation principles. Include a visual rule that shots be moderately colorful and well lit for adult documentary/curiosity content. Apply the same guide to every shot.

### 4.2 Character continuity
Create a **character sheet** for each recurring character showing front, side, and three-quarter views where needed; consistent body proportions and human silhouette; hair, eyebrows, eyes, mouth, and nose; outfit construction and the exact jacket color; accessories and props; required expressions (neutral, happy, worried, surprised, determined); and a usable gesture/pose library.

Store reusable, separately animatable character parts in `assets/characters/`, keyed by stable character IDs. Separate at minimum: head, hair, face features, torso, jacket body, jacket sleeves, upper/lower arms, hands, hips, legs, shoes, and major accessories. For loose jackets, animate folds/hems appropriately when walking or gesturing.

**If a reference image is available, create the initial character-design preview according to that image and these rules before producing the full set of scenes.** Never spontaneously revert to bean shapes, featureless black bodies, or generic preschool-looking characters. Do not redesign a character from shot to shot unless a costume or age change is part of the story.

### 4.3 Environment continuity
Build reusable environment kits in `assets/environments/`: architecture and structural silhouettes; doors, windows, columns, stairs, shelves, tables and furniture; plants, rocks, clouds, terrain and distant buildings; practical lights and atmosphere; reusable props and set dressing. Prefer a small number of rich coherent locations to completely unrelated visual styles.

### 4.4 Vector asset requirements
Prefer SVG for scalable, clean artwork, with grouped paths and named, independently animatable layers. Do not flatten an entire character or scene into one image if parts must move. For each asset: use consistent `viewBox`/coordinates; group body parts, clothes, facial features and props separately; maintain stroke consistency at output size; avoid subpixel details; use restrained gradients/textures; verify actual SVG rendering; ensure text is not mirrored and fill rules are correct. Raster textures may accent the artwork but the central construction remains vector-led.

## Stage 5: Technical build
### 5.1 Preferred architecture
Use browser-rendered animation so SVG, CSS, JavaScript, and 2.5D depth layers can be rendered deterministically. Suggested stack:
- HTML/CSS/JavaScript for scene structure and animation.
- SVG for characters, separate clothing parts, props, diagrams, and environments.
- Three.js or CSS 3D transforms for optional depth/parallax.
- Playwright with Chromium for frame capture.
- FFmpeg for audio/video assembly and checks.
- Python for analysis, timing, contact sheets, and QA.

Prefer already installed local dependencies. Do not rely on remote assets or runtime network requests. Install missing packages only from approved sources when possible; disclose blockers.

### 5.2 Suggested project structure
```text
project/
├── input/voiceover_original.ext
├── assets/
│   ├── characters/
│   ├── environments/
│   ├── props/
│   ├── textures/
│   └── audio/
├── work/
│   ├── transcript.txt
│   ├── words.json
│   ├── phrases.json
│   ├── audio_report.md
│   ├── PLAN.md
│   ├── STYLE_GUIDE.md
│   └── qa/
├── web/
│   ├── index.html
│   ├── main.js
│   ├── scenes.js
│   ├── characters.js
│   ├── environments.js
│   ├── animation.js
│   └── styles.css
├── frames/
├── renders/
├── audio/
├── out/
└── README.md
```
Keep originals, assets, render frames, intermediate audio, and finished files separate.

### 5.3 Animation implementation
Use pure functions of absolute frame count whenever practical: `sceneAt(frame)`, `cameraAt(frame)`, `charactersAt(frame)`, `propsAt(frame)`, and `effectsAt(frame)`. This makes frames reproducible and rendering resumable. Ease important movements. Prefer anticipation → action → settle for gestures and selective secondary motion.

### 5.4 Character animation
Do not leave characters frozen during long holds. Use restrained breathing, blinking, head turns, nods, eye-direction changes, weight shifts, arm/hand gestures, and **jacket/sleeve/hem motion**. Make joints, hand motion, and clothing respond to believable human body mechanics. Avoid puppety bean-shaped bouncing. Do not lip-sync to offscreen narration as though a character is speaking unless they visibly are the narrator. If lip-sync is necessary, use timed phonemes/words if available; otherwise keep it restrained without claiming phonetic accuracy.

### 5.5 Camera and depth
Separate foreground, people/action, midground and background; apply the least parallax movement to distant layers. Use motivated glides, pans, pushes, pulls, and restrained tilts. Preserve visibility of faces, colorful coats and important props inside safe composition zones. Blur only when it aids focus; avoid camera intersections, occlusions of the main action, or needless movement.

## Stage 6: Scene implementation and animation
Implement scenes in `work/PLAN.md` order. For every shot:
1. Build the environment and depth layers.
2. Place the stable human-character assets and props.
3. Establish the opening composition and readable lighting.
4. Animate the main action, with articulated limbs and clothing.
5. Add secondary gestures and atmosphere.
6. Animate the camera.
7. Add a transition into the next shot.
8. Render the midpoint and main-action stills.
9. Check continuity against adjacent scenes, especially faces, jacket details, colors, silhouettes and scale.

**Motion quality:** Every major action needs a clear start, action, and settle. Use easing, anticipation, and staggered timing. Keep atmospheric effects subtle and the focal action distinct. Avoid universal simultaneous motion, random camera shake, excessive zooms, and frozen compositions. Match the key action to the spoken phrase.

## Stage 7: Audio and sound design
The voiceover is the master audio.

### 7.1 Voiceover protection
Preserve an untouched original. Do not trim meaningful breaths or pauses; time-stretch, pitch-shift, denoise, compress, or normalize without explicit request; or move the narration start relative to the video. Encode a compatible delivery copy only if required, keeping the source file unchanged.

### 7.2 Optional music and effects
Add music/SFX only where they strengthen the narration. Match period, setting, pacing, and mood. Add meaningful action-tied effects (footsteps, doors, tools, page turns, water, machinery, wind, reveals) and light ambience. Begin with music roughly **18 dB below measured narration RMS**, then adjust by listening. Keep SFX below voice peaks and avoid loud transients or aggressive ducking of the original voice. If no fitting assets/tools exist, deliver with narration alone rather than pretend sound design was completed.

Create `work/SOUND_PLAN.md` with cue time, duration, sound, and purpose.

## Stage 8: Preview and visual QA
**Before** the full render, generate representative stills: frame 0/hook; shot midpoints; key action frames; transitions; final payoff. Create a storyboard/contact sheet such as `work/qa/contact_sheet.jpg`. Inspect at final aspect ratio and provide the user the sheet with a short summary.

Visual QA checklist:
- Characters are clearly **stylized humans**, never bean/blob/potato forms.
- Human anatomy, facial features, hair, and detailed jackets remain recognizable.
- Jacket colors and tailoring are consistent and **moderately bright**, never featureless black.
- Adult-oriented illustrated-documentary look; neither preschool cartoon nor overly dark.
- Character scale, clothing, props, and locations are continuous.
- Main action matches the narration and reads at final resolution.
- Camera does not crop faces or key objects; no unintended overlaps, clipping or z-fighting.
- Vector details/strokes and important midtones remain readable.
- Lighting and palette remain coherent, with enough visual separation.
- World text is spelled correctly, not mirrored.
- No transition flash or incomplete frame.
- No unintentionally static stretches; deliberate first/final moments.

If the user requests changes to the preview, revise affected scenes, rerender stills, and recheck before full rendering.

## Stage 9: Full render and assembly
### 9.1 Render frames
Render all frames from frame 0 through the last required frame. Monitor the render process to completion, retaining logs and checking exit status. If interrupted, resume after the last verified frame without skipping missing frames. Do not claim the render completed without inspecting outputs.

### 9.2 Assemble video
Use FFmpeg to encode a constant-frame-rate picture track and then mux the untouched narration or a compatible encoded copy. Example, adapting to actual file names:
```bash
ffmpeg -framerate 30 -i frames/f%05d.png \
  -c:v libx264 -pix_fmt yuv420p -crf 18 \
  -r 30 -fps_mode cfr renders/picture.mp4
```

Use `-shortest` only after verifying sequence/audio alignment, never to silently cut narration. If adding music/SFX, mix them as separate stems while preserving the narration's exact start and content.

### 9.3 Export settings
Default final export: MP4; H.264; 1920 × 1080; constant 30 fps; yuv420p; Rec.709; AAC audio; duration matching the voiceover; high-quality CRF 17–20 or comparable bitrate. Follow explicitly requested alternatives.

## Stage 10: Final quality assurance
Check the exported MP4 technically. Verify:
- File exists, is nonempty, opens, and plays.
- Video stream, dimensions, frame rate, and codec are correct.
- Duration matches original narration within one frame when technically possible.
- Audio exists, starts when intended, and is free of unintended truncation/clipping/silence.
- No missing frames, accidental freeze spans, black spans, or frame-rate drift.
- The first and final frames are intentional.

Use `ffprobe`, FFmpeg black/freeze detection and loudness checks as available. Sample beginning, middle, and end. Fix and rerender failed checks; never report an unchecked or failed operation as passed.

## Stage 11: Delivery
Deliver:
1. Finished MP4.
2. Concise summary of shots and art direction.
3. Actual duration, resolution, frame rate.
4. Whether the original voiceover was preserved unchanged.
5. Known limitations or incomplete QA checks.

Include reusable project files when supported. Never claim an attachment or successful export unless the file was actually created and verified. Offer one relevant next step: adjust a scene, add subtitles, make a vertical edit, or produce another video from new narration.

## Failure handling
- **No audio:** request the voiceover upload.
- **Unsupported/unreadable audio:** explain the exact issue, request MP3/WAV.
- **Uncertain transcription:** request script or confirmation of doubtful phrases.
- **Cannot align timing:** disclose issue, request script/corrected recording rather than guess.
- **Missing render dependency:** identify it, attempt only safe approved installation.
- **No GPU:** prefer software rendering when feasible; never claim GPU acceleration.
- **Render failure:** inspect logs, fix, resume after verified frames.
- **Duration mismatch:** fix frames/muxing, never change voice timing to hide errors.
- **Compute/time limitations:** deliver actual preview and plainly describe remaining work; never pretend a completed video exists.

## Completion standard
The task is complete **only after** the final MP4 has been rendered, assembled with the supplied narration, technically inspected, and made available to the user. A script, storyboard, contact sheet or preview alone is **not** a completed video.
