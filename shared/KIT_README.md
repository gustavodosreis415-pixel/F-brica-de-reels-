# Kit Claude — Histórias Reais Incríveis

## Arquivos
- `roteirista-historias-incriveis/SKILL.md`: roteirista completo, para criar roteiro e mapa de cenas em PT-BR.
- `illustrated-audio-video/SKILL.md`: skill de animação anterior, atualizada para o canal em formato vertical 9:16 e a mesma identidade visual.
- `shared/identidade_canal.json`: identidade fixa do canal, comum às duas skills.

## Como usar no Claude
1. Abra o projeto de produção de vídeos no Claude.
2. Adicione os documentos `SKILL.md` como instruções/skills segundo as opções disponíveis na sua interface. Se não houver a função de instalar skills, copie as instruções relevantes para as instruções do projeto ou anexe os documentos de referência ao projeto.
3. Adicione `shared/identidade_canal.json` aos documentos/arquivos de conhecimento do mesmo projeto, se a interface permitir. Não é uma integração/API: é um arquivo de regras para manter consistência.
4. Anexe também a imagem de referência de personagens ao projeto. Sem a imagem, as skills seguem as descrições textuais.
5. Peça ao roteirista: “Me dá 10 ideias de histórias reais tão incríveis que parecem inventadas.” Escolha uma e peça o roteiro.
6. Gere a narração do roteiro limpo no ElevenLabs ou outra ferramenta.
7. Envie o arquivo de voz à skill ilustradora e solicite: “Anime esta narração conforme identidade_canal.json; vertical 9:16; mostre o storyboard antes da renderização completa.”

## Importante
- O áudio manda no tempo final; o roteirista apenas estima durações.
- Esta skill não instala dependências nem garante exportação se o ambiente do Claude não tiver renderização, FFmpeg e navegador/software compatíveis.
- O exemplo original “A Colher” continua válido como inspiração de fábula **quando ficção for explicitamente solicitada**, mas não como estrutura factual obrigatória.
- Os dois vídeos fornecidos serviram como referência de princípios de gancho e variedade visual. Um dos arquivos contém navegação no Instagram: não interprete rolagens do aplicativo como cortes de edição do criador.
