# 8. Sincronização dos personagens · 9. Storyboard temporal

## 8. Sincronização (uma das regras mais importantes)
A animação segue o que o áudio conta. Nada de imagens genéricas desconectadas.

**Quando um personagem aparece:** narração descreve Lucas sentado no escritório → Lucas no escritório.
Protagonista olhando o celular → mostrar isso. Mensagem recebida → aparelho no momento certo. Porta
aberta → animar a abertura no momento narrativo. Alguém andando pelo corredor → deslocamento real.

**Quando um personagem fala:** identificar o falante. Visível e falando → lip-sync (visemas/keyframes
fonéticos a partir dos tempos por palavra). Não mexer os lábios durante a narração externa. Não fazer
Lucas mexer a boca quando fala o protagonista. Conversa a dois → plano/contraplano coerente (respeitar o
eixo de 180°). Nem toda fala exige o rosto de quem fala; reação do interlocutor pode ser melhor.
Mensagens de texto lidas pelo narrador NÃO são falas em voz alta de Lucas.

**Expressões e reações:** só com motivo na história. Sem sorrisos aleatórios, sem assentir sem parar,
sem balançar a cabeça repetitivamente, sem gestos de mão para preencher tempo. Medo → expressão,
postura e movimento de medo.

**Personagens ausentes:** quem não participa não entra para ocupar espaço. Se Lucas está no banheiro,
não aparece na mesa ao mesmo tempo (salvo justificativa narrativa explícita).

## 9. Storyboard temporal
Episódio dividido em sequências e planos. Planos de ~5–12 s, durações variadas (nunca todas iguais);
planos longos ok se houver atuação/deslocamento/ação. Evitar trocas de câmera excessivas em diálogos.
A cada plano, confirmar que a ação corresponde ao trecho do áudio.

Arquivo: `episodios/episodio_NN/storyboards/storyboard.json`. Campos obrigatórios por plano:

```json
{
  "episodio": 1,
  "titulo": "…",
  "duracao_audio": 842.316,
  "fps": 24,
  "planos": [
    {
      "id": "S01P001",
      "sequencia": "S01",
      "inicio": 0.0,
      "fim": 7.42,
      "audio": "Você chega ao escritório numa segunda-feira…",
      "falante": "narrador",
      "ambiente": "escritorio_principal",
      "personagens": ["PROTAGONISTA"],
      "acao": "Protagonista entra pela porta da esquerda e caminha até sua mesa",
      "emocao": {"PROTAGONISTA": "tranquilo"},
      "posicoes": {"PROTAGONISTA": "porta_entrada -> mesa_protagonista"},
      "enquadramento": "plano geral",
      "camera": "travelling lateral lento acompanhando",
      "objetos": ["mochila no ombro direito"],
      "transicao": "corte seco",
      "sincronizacao": ["passos sem deslizar", "senta em 'sua mesa' (t=6.9)"],
      "verificacoes_fisicas": ["pés no chão", "cadeira não atravessa mesa"],
      "lipsync": null,
      "incertezas": []
    }
  ]
}
```

Regras: `inicio` do primeiro = 0; planos contíguos; `fim` do último = duração exata do áudio; cortes
no início de palavra ou em pausa; tempos vindos de `palavras.json` (medidos).
