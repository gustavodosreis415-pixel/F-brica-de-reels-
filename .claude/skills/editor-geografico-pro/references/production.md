# Production execution

## Tool and asset inventory
Inspect current working directory and user-authorized files; probe available executables and native integrations. For shell-enabled environments, typical probes are:
- ffmpeg -version; ffprobe -version
- blender --version (only if available)
- Check for usable speech alignment and licensed geography/asset source access.
Do not presume GPU/cloud services or model API keys. Never print secrets, transmit private files without authorization, or spend paid credits without consent/known budget.

## Edit existing media
Use ffprobe to inspect durations, frame rates, aspect ratio and streams. Copy/composite non-destructively. Keep audio as master clock; cut video according to exact spoken word timestamps. Align supplied audio with a compatible local transcription/alignment tool if available, correct transcription manually where possible, and retain source timing. For existing edits, identify each shot and issue before revising. Do not invent missing frames or sound from protected music. Only use existing authorized audio or explicitly authorized generated audio tools. Keep narration intelligible, avoid clipping, and avoid abrupt transitions caused by mismatched levels.

## Maps and animation
Use reliable map references/open-license geometry that the user is authorized to use (official national mapping data, Natural Earth for suitable coarse-scale geography, historical reference maps where relevant); credit dataset and version. Modern coarse data is unsuitable for parcel-accurate historical boundary change; use historically documented local geometry or clearly labeled schematic. Use Blender or another actual available renderer with separate layers: land, water/river, old/new borders, current highlights, dates, legends/captions, camera, lighting. Build physically relevant geometry when necessary. Plan limited rotations, smooth easing and purposeful object animation. Camera changes must preserve orientation. Make simple procedural animation only where it is visually strong and accurate. Prefer low-resolution previews and caching to wasted full renders. Use available image/video generation only with documented authorized tools and budget; preserve references and consistency.

## Assembly
Create a project-specific output directory. Do not overwrite source media. Maintain asset manifest and per-shot output. Conform visuals to 1080x1920 30fps unless brief requires otherwise. Scale/crop thoughtfully; never distort maps. Use safe title/subtitle placement. Assemble exact frames for timeline; include final caption timing in SRT, and burn-in only when requested/default short format. A silent visual preview is acceptable when explicitly chosen, but cannot be represented as fully narrated.

Example FFmpeg final encode when a valid assembled video with its already-synchronized audio exists:
```bash
ffmpeg -i assembled.mov -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart final.mp4
```
Use appropriate filters when actual normalization, composition or resizing is needed. Do not blindly stretch or truncate narration to force length. Check A/V duration and playback after export. If there is no audio, omit audio encoding rather than create an unnecessary silent track.

## Outputs
- Final MP4 when actually exported and checked.
- Timeline JSON with explicit time basis: actual_audio or estimated_script.
- SRT when captions and valid timing are available; provisional SRT must be labeled.
- Sources / credits and asset list; project or scripts produced, if useful.
- Optional silent preview or stills if useful/requested.
- Clear explanation if blocked by tools, missing audio, missing source footage, compute constraints or unavailable authorization.

## Fallback ladder
1. Actual edit/export using available tools and inputs.
2. If full animation is blocked but existing assets can be edited, create an honest preview or reduced-scope edit with approval where it changes the requested output.
3. If rendering is not feasible, deliver a usable exact/estimated timeline, asset requirements, prompts and steps. Name the specific blocker; do not falsely claim completion.
