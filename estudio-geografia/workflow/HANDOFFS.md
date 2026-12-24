# Shared job contract

Each job is isolated under estudio-geografia/jobs/<job-id>/. The main director provides every specialist an explicit job path, approved source inputs, its output path, tool limits and task. All paths below are relative to that job. Only the owner writes its artifact. Main director alone reconciles and writes authoritative files. Never let agents race on the same file.

| Agent | Read | Owns |
|---|---|---|
| investigador-geografico | brief, original data | research/facts.md |
| analista-viral | brief, reference URLs/files | research/viral-patterns.md |
| laboratorio-ganchos | verified facts, patterns | script/hooks.md |
| arquitecto-narrativo | facts, brief, hook direction if available | script/structure.md |
| guionista-final | facts, hooks, structure | script/draft.txt, script/writer-notes.md |
| auditor-guion | draft, facts, notes | script/audit.md |
| sincronizador-audio | final script, recording if supplied | audio/alignment.json, audio/captions.srt if valid |
| director-visual | script, timing | video/timeline-draft.json, video/art-direction.md |
| retencion-edicion | script, draft timeline, audio | video/retention-review.md |
| verificador-visual | timeline, sources/references | video/visual-evidence.md, video/assets.json |
| director-camara | timeline, art direction | video/camera-plan.md |
| animador-blender | approved timeline, camera/evidence/assets | blender/ project, renders/ shots, blender/render-log.md |
| editor-final | shots, actual audio, approved timeline | output/ MP4, output/edit-log.md |
| control-calidad | final MP4, timeline, evidence, approved voice | output/qa-report.md |

Director owns brief.md, status.json, script/final.txt, script/approval.json and video/timeline.json. Each stage uses a status: done, blocked, partial, skipped, not-started. A reviewed draft is not user-approved, unless the user explicitly approves it. Fix issues via targeted reassignment, not opaque changes.

All reports include:
1. Inputs actually read and sources accessed.
2. Specific result and actual artifact paths.
3. Facts/observations vs estimates/inference.
4. Issues, severity, and what upstream owner should resolve.
5. Next-stage readiness.

If an agent is unable to read a prior file, ask director for the path or content; never assume hidden shared conversation context. If a tool is unavailable, state limitation. Never fabricate URLs, view counts, captions, exact timecodes or source assets. Use Spanish reports for user's project, English generation prompts when needed.

## Evidence ledger
For each claim/asset include source URL or authorized file, specific evidence, date accessed if relevant, confidence, license/usage status, and flag whether the evidence supports exact details or only a schematic. Use credible primary institutions and corroboration where possible. Do not bypass access paywalls or download copyrighted video/music; use non-reproducing analysis of accessible reference where authorized.

## Hook lab output
Include diverse candidates, first-frame idea, first factual payoff and genuine open question. Score on 0–10:
- factual precision and honest promise 25%
- immediate clarity and visual impact 25%
- curiosity/open loop 25%
- conversational naturalness 15%
- fit with available visual evidence 10%.
Reject any factually unsupported or deceptive premise even if its score would otherwise be high. Treat scores as subjective editorial judgment. Compare top 3 by reading aloud, first 3s feasibility, promise/payoff, and audience fit. Explain why winner is stronger. Never claim predictions are real analytics.

## Timeline
Use .claude/skills/editor-geografico-pro/templates/timeline.json as starting schema. Run that skill's validator. All shots contiguous; timings from audio if supplied and aligned, otherwise estimated. Preserve active narration and check image needs against facts. Include source asset status, camera, movement, caption, transition, audio and factual check for every shot.
