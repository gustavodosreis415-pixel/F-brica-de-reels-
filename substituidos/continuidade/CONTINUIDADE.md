# SUBSTITUÍDOS — continuidade da temporada

Ler antes de produzir qualquer episódio. Atualizar ao final de cada um. Referências aprovadas não se
substituem sem autorização do usuário.

## Estado
- Criado em 2026-12-13 (instalação da skill).
- 2026-12-13: episódio 1 em produção (`episodios/episodio_01/`). Feito: análise do áudio, transcrição,
  storyboard (114 planos), modelos-base 3D dos 4 personagens, escritório 3D, cena-teste S01.
  Folha de referências enviada ao usuário: AGUARDANDO APROVAÇÃO.
- Modelos 3D: gerados por `.claude/skills/substituidos/blender/humano.py` (ESPECS) a partir da malha
  base CC0 do MakeHuman (dados do repositório mpfb2, commit 0bf1118c). Mesmo código + mesma ESPEC = mesmo
  personagem em todos os episódios (determinístico). Não editar ESPECS sem autorização depois de aprovado.

## Personagens
| ID | Status | Ficha | Modelo/rig | Referências aprovadas |
|---|---|---|---|---|
| PROTAGONISTA | base 3D gerada (aguardando aprovação) | personagens/PROTAGONISTA/ficha.md | humano.py ESPECS["PROTAGONISTA"] + rig default (163 ossos) | personagens/PROTAGONISTA/ref_*.jpg |
| LUCAS_ORIGINAL | base 3D gerada (aguardando aprovação) | personagens/LUCAS_ORIGINAL/ficha.md | humano.py ESPECS["LUCAS"] | personagens/LUCAS_ORIGINAL/ref_*.jpg |
| LUCAS_SUBSTITUTO | = modelo de LUCAS_ORIGINAL | personagens/LUCAS_SUBSTITUTO/ficha.md | humano.py ESPECS["LUCAS"] (o MESMO) | as de LUCAS_ORIGINAL |
| MARIANA | base 3D gerada (aguardando aprovação) | personagens/MARIANA/ficha.md | humano.py ESPECS["MARIANA"] (+ coque) | personagens/MARIANA/ref_*.jpg |
| BIA | aparência definida no ep. 1 (aguardando aprovação) | personagens/BIA/ficha.md | humano.py ESPECS["BIA"] | personagens/BIA/ref_*.jpg |

## Relações entre personagens
- PROTAGONISTA ("você" da narração) e LUCAS: colegas de trabalho.
- MARIANA: chefe de vocês (ep. 1). Ninguém a chama pelo nome completo, nem o diretor.
- BIA: colega da mesa ao lado do protagonista; acha que Lucas está só 'descansado'.
- PROTAGONISTA e LUCAS: trabalham juntos há 3 anos, mesas frente a frente.

## Cenários
| id | Status | layout.json |
|---|---|---|
| escritorio_principal | construído (cenarios.py), aguardando aprovação | cenarios/escritorio_principal/layout.json |
| mesa_protagonista | a criar (dentro do escritório) | idem |
| mesa_lucas | a criar (dentro do escritório) | idem |
| corredor | a criar | — |
| banheiro | a criar | — |
| elevador | a criar | — |
| estacionamento | a criar | — |
| apartamento_lucas | a criar | — |
| ruas_externas | a criar | — |

## Objetos importantes
- Celular de Lucas: na mesa dele, o dia inteiro, apagado (ep. 1). Recebe ligações/toques.
- Café de Lucas: caneca cheia, fria, intocada desde a manhã — continua lá no fim do dia (ep. 1).
- Bilhete do Lucas verdadeiro (letra torta): "Amanhã eu volto, não deixa ele sentar na minha mesa." Fica com o protagonista.
- Carro de Lucas no estacionamento (vaga de sempre): poeira no para-brisa; mala com etiqueta do aeroporto de 18 dias atrás no banco de trás.
- Mochilas: protagonista e Lucas têm mochilas (Lucas aparece com a dele no elevador).

## Acontecimentos por episódio
- Ep. 1: Lucas volta "das férias" igual por fora, mas não pisca, não come, não olha o celular, não lembra do protagonista;
  chama Mariana pelo nome completo; termina o relatório rápido demais; mensagem do número dele: "Eu não voltei das férias";
  ficha do protagonista aberta no computador dele; no banheiro, mensagens: "o que está aí do seu lado não sou eu",
  "não responde, ele está aprendendo a sua voz"; Lucas aparece no elevador sem ter saído da mesa; mala de 18 dias no carro.

## Informações reveladas
- Ep. 1: o substituto tem os DADOS do Lucas mas não as MEMÓRIAS afetivas; o voo de volta foi há 18 dias; ele 'aprende a voz' das pessoas.

## Mistérios não resolvidos
- Quem manda as mensagens do número do Lucas, se o celular dele está na mesa apagado?
- Onde o Lucas verdadeiro esteve nos 18 dias? Está preso em algum lugar?
- O que o substituto quer com a ficha do protagonista ("o próximo da lista pode ser você")?
- "Amanhã ele volta": quem volta?

## Decisões A/B
- Fim do ep. 1 — A: ir trabalhar e enfrentá-lo na frente de todo mundo. B: faltar, segui-lo até a casa dele e descobrir onde está o Lucas verdadeiro. (resultado: pendente, decide o ep. 2)

## Problemas de animação já corrigidos (não repetir)
(nenhum)
