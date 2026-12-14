# Sonido

La voz se suma tal cual: nunca se recorta, se acelera ni se ecualiza. Encima van música y efectos
hechos con `scripts/sonido.py` (pura matemática con numpy; no descarga nada). Debajo de la voz la
música baja sola (ducking).

## cues.json

```json
{
  "bpm": 102, "key": "D", "music_db": -15, "sfx_db": -4,
  "sections": [
    {"t": 0, "mode": "intro"}, {"t": 2.72, "mode": "drop"}, {"t": 3.5, "mode": "groove"},
    {"t": 35.5, "mode": "tense"}, {"t": 57.9, "mode": "outro"}
  ],
  "sfx": [
    {"t": 0.0, "type": "impact"}, {"t": 0.15, "type": "pop", "db": -3},
    {"t": 2.72, "type": "scratch"}, {"t": 4.88, "type": "whoosh", "db": -10}
  ]
}
```

- Modos de música: `intro`, `groove` (base normal), `tense` (suspenso), `drop` (casi silencio
  con un zumbido grave, para remarcar una frase), `outro` (se apaga).
- Efectos: whoosh, swipe, pop, bigpop, impact, boom, thud, crack, glass, error, scratch, ding,
  notif, typing (con `dur`), tap, flip, riser, sparkle, stamp, tick.
- Poné los efectos en los cortes importantes y en los golpes visuales (algo que aparece, un número
  que termina de contar, una pieza que encaja), no en todos los cortes.

## Pasos

```bash
python3 scripts/limitar_efectos.py cues.json cues_lim.json 0     # cada efecto 2 veces como máximo (whoosh = swipe)
python3 scripts/sonido.py --voice voz.mp3 --cues cues_lim.json --out mezcla.wav
ffmpeg -i mezcla.wav -af "volume=6dB,alimiter=limit=0.89:level=false" mezcla_final.wav
```

El resultado ronda los −14 a −15 LUFS, el volumen habitual de Instagram y TikTok. Controlalo con
`ffmpeg -i video.mp4 -af ebur128 -f null -` (línea `I:` del resumen).

Nunca dejes 2 s sin sonido: si la voz tiene pausas largas, que la música las cubra.
