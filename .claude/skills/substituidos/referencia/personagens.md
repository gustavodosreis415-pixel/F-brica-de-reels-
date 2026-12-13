# 5. Personagens fixos · 6. Continuidade visual

Antes de criar qualquer modelo, procurar personagens aprovados em `substituidos/personagens/<ID>/`.
Referências aprovadas têm prioridade sobre descrições genéricas. Nunca trocar um personagem aprovado por
um rosto gerado aleatoriamente. Sem referências → usar as especificações abaixo para os modelos-base.
Não criar novos personagens principais sem necessidade.

## PERSONAGEM 01 — PROTAGONISTA (`PROTAGONISTA`)
Homem brasileiro, ~28 anos. Cabelo escuro curto, rosto adulto, expressões naturais, camisa azul,
calça escura, sapatos casuais, proporções humanas estilizadas.
Personalidade: observador, inteligente, inicialmente tranquilo, progressivamente desconfiado,
assustado quando percebe o perigo.
Animação: movimentos discretos de cabeça, mudanças de expressão, reações naturais aos diálogos, olhar
dirigido a pessoas e objetos, respiração sutil, gestos moderados, movimentos defensivos com medo.
A história é narrada em 2ª pessoa: ele é o "você". Usar planos subjetivos quando úteis, mas também
mostrá-lo em 3ª pessoa para atuação facial e continuidade.

## PERSONAGEM 02 — LUCAS ORIGINAL (`LUCAS_ORIGINAL`)
Homem ~32 anos. Cabelo castanho-escuro curto, camisa social cinza-clara, calça escura, relógio de pulso,
corpo adulto equilibrado.
Personalidade: amigável, humano, espontâneo; capaz de medo, alegria e nervosismo.
Animação: expressões variadas, movimentos espontâneos, olhar natural, pequenos gestos em conversas,
reações coerentes.

## PERSONAGEM 03 — LUCAS SUBSTITUTO (`LUCAS_SUBSTITUTO`)
**Usa EXATAMENTE o mesmo modelo visual do LUCAS_ORIGINAL** (rosto, cabelo, proporções, aparência).
A diferença é o COMPORTAMENTO: movimentos excessivamente controlados, pouca expressividade, reações
ligeiramente atrasadas, sorriso perfeito demais, olhar inquietante, postura muito estável, poucas
mudanças espontâneas. No ep. 1 pode ficar sem piscar em momentos específicos — intencional, não é erro.
NÃO pode: flutuar, atravessar objetos, girar partes do corpo de forma impossível, movimentos
mecanicamente absurdos, mudar de tamanho, teletransportar sem corte narrativo, anatomia deformada.
Aparência continua humana; o terror vem de pequenas diferenças de comportamento.
Implementação: mesmo `.blend`/rig do LUCAS_ORIGINAL; só muda a camada de animação (curvas mais lisas,
atrasos de 4–8 quadros nas reações, piscar desligado quando o roteiro pede).

## PERSONAGEM 04 — MARIANA (`MARIANA`)
Mulher ~42 anos. Cabelos castanhos presos, blazer bege, roupa profissional, expressão séria.
Personalidade: objetiva, profissional, segura, pouco emocional no trabalho.
Animação: gestos moderados, postura firme, movimentos naturais, reações coerentes ao ambiente.

## PERSONAGEM 05 — BIA (`BIA`)
Colega de trabalho ~27 anos, secundária recorrente, só quando relevante ao áudio/cena.
Aparência definida uma única vez (na primeira aparição) e registrada em `substituidos/personagens/BIA/`.

## Biblioteca de personagens (salvar para cada um, em `substituidos/personagens/<ID>/`)
Modelo 3D · arquivo de rigging · materiais · paleta de cores · referência frontal, lateral e traseira ·
expressões neutra, feliz, assustada, desconfiada · roupas principais · escala corporal (altura em m) ·
identificador único. Ficha: `ficha.md` (modelo em `substituidos/personagens/_MODELO_FICHA.md`).
Sempre reutilizar; nunca regenerar rostos do zero a cada capítulo.

## Biblioteca de cenários (`substituidos/cenarios/<id>/`)
Escritório principal · mesa do protagonista · mesa de Lucas · corredor · banheiro · elevador ·
estacionamento · apartamento de Lucas · ruas externas. Guardar posições dos objetos (planta com
coordenadas em `layout.json`). Mesa não muda de lugar sem explicação; porta não muda de parede; janela
não desaparece; cadeiras e computadores mantêm dimensões. Continuidade espacial obrigatória.
