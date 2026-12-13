---
name: substituidos
description: Skill de produção de animação para a série SUBSTITUÍDOS. Usar automaticamente quando o usuário mencionar Sustituidos, Substituidos, Substituídos, a série dos humanos substituídos, ou solicitar um novo episódio, cena, animação, renderização ou revisão de vídeo da série. Analisa o áudio fornecido, produz animação 3D cel-shaded com outlines, sincroniza os personagens e executa controle de qualidade antes da entrega.
---

# SUBSTITUÍDOS — produção de episódios animados

Gatilhos (ignorar maiúsculas/minúsculas e acentos): `Sustituidos`, `Substituidos`, `Substituídos`,
`SUBSTITUÍDOS`, `/substituidos`, "a série dos humanos substituídos".

Esta skill transforma um **ÁUDIO NARRADO** (roteiro e vozes vêm de outra ferramenta) em um
**EPISÓDIO ANIMADO 3D cel-shaded com outlines**, 16:9, pronto para o YouTube.
Você NÃO reescreve o roteiro nem troca as vozes. Falar com o usuário em espanhol rioplatense/neutro,
curto e claro (regra do projeto).

Arquivos de apoio (ler conforme a etapa):

- `referencia/especificacao_completa.md` — especificação integral do usuário (seções 1–24). Em dúvida, manda ela.
- `referencia/personagens.md` — fichas fixas: PROTAGONISTA, LUCAS_ORIGINAL, LUCAS_SUBSTITUTO, MARIANA, BIA.
- `referencia/estilo_visual.md` — toon shading, outlines, iluminação, o que é proibido.
- `referencia/fisica_e_continuidade.md` — leis físicas, continuidade, anti-loop, câmera.
- `referencia/storyboard_formato.md` — campos obrigatórios de cada plano + exemplo JSON.
- `referencia/controle_qualidade.md` — checklists de cena, sequência, vídeo final e relatório.
- `blender/toon.py` — material toon de 3 faixas + outline (casca invertida) + Freestyle para Blender.
- Biblioteca da série no repositório: `substituidos/` (personagens, cenários, continuidade, episódios).
  **Arquivo de continuidade permanente: `substituidos/continuidade/CONTINUIDADE.md`** — ler SEMPRE antes de produzir.

## Ao ser ativada

1. Ler `substituidos/continuidade/CONTINUIDADE.md` e as fichas de `substituidos/personagens/` e `substituidos/cenarios/`.
2. Identificar o episódio: o número dito pelo usuário, ou o próximo sem `videos/` final em `substituidos/episodios/`.
3. Localizar o áudio: o arquivo enviado agora; senão o arquivo mais recente em
   `substituidos/episodios/episodio_NN/audio/` que seja claramente desse episódio.
   **Nunca reutilizar áudio de episódio anterior.** Sem áudio identificável → dizer exatamente qual
   arquivo falta (ex.: `substituidos/episodios/episodio_02/audio/original.mp3`) e parar.
4. Se só disse o nome da série sem áudio novo: informar o estado do episódio atual e o que falta.
5. Com áudio: executar o fluxo abaixo sem pedir de novo preferências já definidas aqui. Só perguntar
   quando faltar material indispensável ou autorização (custos, serviços pagos, GPU externa).

## Formato fixo

1920×1080, 16:9, 24 fps constantes, H.264 (yuv420p), MP4, áudio AAC estéreo 48 kHz.
Duração = duração real do áudio. Nunca acelerar, cortar, reordenar, acrescentar falas nem gerar
nova narração sem autorização. Episódios costumam ter 12–17 min.

## Fluxo (12 etapas)

Pasta do episódio: `substituidos/episodios/episodio_NN/` com `audio/ transcricoes/ storyboards/
animatics/ cenas_blender/ renders_teste/ renders_finais/ videos/ relatorios_qualidade/`
(`npm run substituidos:episodio -- NN` cria tudo). Copiar o áudio original para `audio/original.<ext>` e nunca editá-lo.

1. **Análise** — `ffprobe` (duração exata, canais, taxa). Transcrever com tempos por palavra:
   Parakeet do projeto (`scripts/transcribir.mjs`, mesma lógica) ou Whisper/whisperX se disponível.
   `ffmpeg -af silencedetect=n=-35dB:d=0.4` para pausas. Identificar idioma, falantes (narrador em
   2ª pessoa, Lucas, Mariana, Bia…), falas, mensagens lidas (≠ fala de Lucas), eventos.
   Salvar `transcricoes/palavras.json`, `transcricoes/linha_do_tempo.md` e `transcricoes/mapa_personagens.md`.
   Timestamps só medidos; incerteza de falante registrada como `incerto`.
2. **Continuidade** — carregar personagens/cenários aprovados (`substituidos/personagens/*/`,
   `substituidos/cenarios/*/`). Se não existirem, criá-los a partir de `referencia/personagens.md`
   e registrar como "base, aguardando aprovação".
3. **Storyboard** — `storyboards/storyboard.json` no formato de `referencia/storyboard_formato.md`.
   Planos de ~5–12 s com durações variadas, contíguos, cobrindo 0 → duração total.
4. **Validação de referências** — render de turnaround (frente/lado/costas) + expressões de cada
   personagem novo/alterado; revisar com Read; mostrar ao usuário a folha antes de animar o episódio
   (preferência registrada do usuário: aprovar imagens antes do render completo).
5. **Animatic** — vídeo simples (renders de layout ou quadros-chave estáticos) sobre o áudio original,
   para conferir ordem e timing. `animatics/animatic.mp4`.
6. **Cena-teste** — um plano curto completo (personagem + cenário + câmera + movimento). Verificar estilo,
   rig, materiais, escala, física. **Não renderizar o episódio inteiro antes de validar o pipeline.**
7. **Animação** — um `.py`/`.blend` por sequência em `cenas_blender/`, reaproveitando modelos,
   materiais (`blender/toon.py`), luz e cenários.
8. **Inspeção das sequências** — `referencia/controle_qualidade.md` §Sequência (primeiro, meio, maior
   movimento, último quadro; contato de pés/mãos; sincronia; loops).
9. **Correção** — corrigir e re-renderizar só os planos com falha.
10. **Montagem** — concatenar planos sobre o áudio original (`-map` do áudio original, sem re-sincronizar velocidade).
11. **Exportação** — `videos/substituidos_epNN.mp4` (`-c:v libx264 -pix_fmt yuv420p -r 24 -c:a aac -ar 48000 -ac 2`).
12. **QC final** — sobre o ARQUIVO FINAL: ffprobe, `blackdetect`, `freezedetect`, comparação de
    duração com o áudio, revisão visual de quadros ao longo de todo o vídeo (no mínimo a cada ~0,5 s nas
    transições e a cada poucos segundos no resto), e relatório em `relatorios_qualidade/relatorio_epNN.md`.

Depois de cada episódio: atualizar `CONTINUIDADE.md` (acontecimentos, revelações, mistérios, A/B,
referências aprovadas, bugs corrigidos) e fazer commit no branch de trabalho. Arquivos pesados
(renders, vídeos, .blend grandes) não vão para o git; só scripts, JSON, MD e imagens de referência leves.

## Regras-chave (resumo; detalhes nos arquivos de apoio)

- Estilo único: **3D toon shading com outline** — 2–3 faixas de tom, contorno escuro fino (~1–3 px em 1080p),
  estável. Nada de infantil, Pixar automático, anime 2D, low poly cúbico, fotorrealismo, plástico genérico.
- Personagens aprovados têm prioridade; nunca regenerar rostos do zero. LUCAS_SUBSTITUTO = **mesmo modelo**
  do LUCAS_ORIGINAL; a diferença é só comportamento (controle, atraso, sorriso perfeito, pouco piscar —
  intencional no ep. 1, não é bug). Ele nunca flutua, atravessa, muda de tamanho nem se deforma.
- Sincronia com o áudio: mostrar o que a narração conta, no momento em que conta. Lip-sync só para o
  personagem que fala e está visível; nunca boca mexendo durante a narração externa. Mensagens lidas
  pelo narrador mostram o celular, não Lucas falando. Personagem ausente na história não aparece.
- Física: gravidade, pés no chão sem deslizar, mãos alcançam e seguram, limites articulares, nada
  flutuando ou atravessando, portas/gavetas corretas, escala constante, veículos coerentes.
- Continuidade espacial: posições de móveis, portas e janelas fixas por cenário (fichas em `substituidos/cenarios/`).
- Câmera plausível em 3D, sem atravessar paredes/pessoas, sem zoom constante, sem repetir o mesmo movimento em planos seguidos.
- Sem loops evidentes (andar no lugar, cabeça balançando, piscadas sincronizadas, objetos vibrando).
- Prioridades em conflito: áudio > história > personagens aprovados > continuidade > física > estilo >
  sincronia > qualidade técnica > tempo de render.

## Infraestrutura

- Blender: não presumir que existe localmente. Verificar `which blender` / `python -c "import bpy"`.
  Opções gratuitas já usadas pelo usuário: **Colab T4** via a célula "Trabajador" de `Untitled1.ipynb`
  (baixa `blender/trabajos/<nome>/escena.py` do GitHub; ver `blender/README.md` no branch
  `claude/hola-9aka5m`). Blender do apt no Colab é 4.0.2 (Eevee disponível; sem OpenImageDenoise).
  Preferir **Eevee** para cel-shading (rápido e equivalente). Não presumir conexão ativa com Colab:
  o usuário roda a célula manualmente.
- Somente ferramentas gratuitas (preferência do usuário). Não contratar serviços, gastar créditos
  pagos (ex.: ElevenLabs, OpusClip) nem mudar faturamento sem autorização explícita.
- ffmpeg está disponível no container. Manter intermediários para corrigir sem refazer tudo.
- Se a infraestrutura impedir o vídeo completo: entregar o que foi realmente produzido e dizer
  objetivamente o impedimento. Nunca chamar storyboard/animatic de vídeo final.

## Entrega

Vídeo final + relatório (modelo em `referencia/controle_qualidade.md` §Relatório): título, duração,
resolução, FPS, codec, nº de cenas, nº de personagens, preservação do áudio, sincronia, continuidade,
física/colisões, loops, inspeção final, problemas corrigidos, problemas pendentes, caminho do vídeo.
**Nunca declarar uma verificação aprovada sem ter executado.** Só "PRONTO PARA PUBLICAÇÃO" se todas as
verificações essenciais passaram.
