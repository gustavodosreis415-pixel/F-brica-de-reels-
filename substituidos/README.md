# SUBSTITUÍDOS — biblioteca da série

Produção com a skill `substituidos` (`.claude/skills/substituidos/SKILL.md`). Ativar com
"Sustituidos" + áudio do episódio, ou `/substituidos`.

- `continuidade/CONTINUIDADE.md` — memória permanente da temporada (ler antes de cada episódio).
- `personagens/<ID>/` — ficha, paleta, referências, modelo/rig (`.blend` pesados fora do git; ver ficha).
- `cenarios/<id>/` — ficha + `layout.json` com posições fixas de móveis, portas e janelas.
- `materiais/` — materiais toon compartilhados (o gerador está em `.claude/skills/substituidos/blender/toon.py`).
- `referencias/` — imagens de estilo aprovadas.
- `episodios/episodio_NN/` — um por capítulo; criar com `npm run substituidos:episodio -- NN`.

Vão para o git: MD, JSON, scripts `.py`, transcrições, storyboards, relatórios e imagens de referência
leves, além do áudio original de cada episódio. Não vão:
renders, vídeos e `.blend` pesados (ver `.gitignore`).
