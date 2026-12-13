# SUBSTITUÍDOS — especificação do usuário (texto integral, organizado)

Instruções entregues pelo usuário em 2026-12-13. As seções 4–6, 8–12 e 15–18/22 estão nos outros
arquivos desta pasta (o índice abaixo diz onde). Juntos, estes arquivos contêm a especificação completa.

| Seção | Arquivo |
|---|---|
| 1 Instalação · 2 Função · 3 Formato · 7 Análise do áudio · 13 Etapas · 14 Ferramentas · 19 Arquivos · 20 Memória · 21 Prioridades · 23 Comportamento automático | este arquivo |
| 4 Estilo visual | `estilo_visual.md` |
| 5 Personagens · 6 Continuidade visual (bibliotecas) | `personagens.md` |
| 8 Sincronização · 9 Storyboard temporal | `storyboard_formato.md` |
| 10 Câmera · 11 Física · 12 Loops | `fisica_e_continuidade.md` |
| 15 Revisão de imagens · 16 Revisão da animação · 17 Vídeo final · 18 Aprovação · 22 Relatório | `controle_qualidade.md` |

## 1. Instalação e ativação

- Nome oficial: `substituidos`. Série: SUBSTITUÍDOS.
- Gatilhos: Sustituidos, Substituidos, Substituídos, SUBSTITUÍDOS, /substituidos — ignorar maiúsculas,
  minúsculas e acentos. Ao ouvir qualquer variante, carregar a skill e seguir as instruções.
- Se o usuário enviar áudio ou vídeo narrado junto: iniciar o fluxo de produção.
- Se disser só o nome: procurar primeiro o arquivo de entrada mais recente claramente identificado como
  do episódio atual. Não reutilizar áudio antigo por engano. Sem áudio identificável: dizer qual arquivo falta.
- CLAUDE.md do projeto tem instrução curta para consultar esta skill (sem apagar o que existia).

## 2. Função principal

Transformar um ÁUDIO NARRADO em EPISÓDIO ANIMADO. Roteiro e narração vêm de outra ferramenta; não
reescrever roteiro nem substituir vozes.

1. Receber o áudio original. 2. Analisar a duração real. 3. Transcrever e identificar acontecimentos.
4. Identificar diálogos e personagens. 5. Determinar quando cada personagem aparece. 6. Storyboard
sincronizado. 7. Criar ou reutilizar personagens 3D. 8. Cenários consistentes. 9. Animações de acordo
com o áudio. 10. Movimentos de câmera. 11. Montar na ordem correta. 12. Manter a narração original.
13. Revisar qualidade de imagens e animações. 14. Detectar e corrigir erros visuais. 15. Renderizar o
vídeo final. 16. Revisar o arquivo exportado. 17. Entregar resultado + relatório de qualidade.

Entrega ideal: episódio completo pronto para o YouTube. Não entregar só imagens estáticas quando se
pede vídeo animado. Não confundir storyboard com vídeo final.

## 3. Formato da série

YouTube · horizontal 16:9 · 1920×1080 · 24 fps constantes · H.264 · MP4 · AAC estéreo, de preferência
48 kHz · duração = áudio recebido (normalmente 12–17 min). Não acelerar a narração, não remover frases,
não reordenar diálogos, não acrescentar falas, não gerar nova narração sem autorização.

## 7. Análise do áudio

O áudio é a fonte principal. Aceitar MP3, WAV, MP4 e outros formatos suportados. Antes de criar cenas:
1. Inspecionar o arquivo. 2. Duração exata. 3. Idioma. 4. Transcrever. 5. Localizar pausas.
6. Mudanças de voz. 7. Falas de personagens. 8. Acontecimentos narrativos. 9. Linha do tempo.
10. Mapa de personagens por cena.

Usar ferramentas de análise e alinhamento temporal (FFmpeg, Whisper ou compatíveis). Não inventar
timestamps como se fossem medidos. Identificação de vozes incerta: combinar transcrição + contexto e
registrar a incerteza. A narração é a referência absoluta de tempo.

## 13. Processo em etapas

1 ANÁLISE (linha do tempo) · 2 CONTINUIDADE (carregar aprovados) · 3 STORYBOARD · 4 VALIDAÇÃO DE
REFERÊNCIAS (estilo cel-shaded) · 5 ANIMATIC (prévia simples com o áudio original; ordem correta) ·
6 CENA-TESTE (personagem, ambiente, câmera, movimento; verificar estilo, rig, materiais, escala, física —
não iniciar o render final do episódio antes de validar o pipeline) · 7 ANIMAÇÃO · 8 INSPEÇÃO DAS
SEQUÊNCIAS · 9 CORREÇÃO (re-renderizar só o necessário) · 10 MONTAGEM (áudio original) · 11 EXPORTAÇÃO ·
12 CONTROLE DE QUALIDADE FINAL.

## 14. Ferramentas e renderização

Blender e ferramentas audiovisuais disponíveis. Reutilizar rigs, modelos, materiais, iluminação e
cenários. Render otimizado para cel-shaded; preferir Eevee ou tempo real compatível. Nada de render
pesado se um método mais rápido dá resultado equivalente. Verificar se dá para renderizar localmente.
GPU em nuvem já configurada e autorizada: usar quando fizer sentido. Não presumir conexão ativa com
Google Colab ou outro serviço. Não contratar serviços pagos, consumir créditos pagos inesperados ou mudar
faturamento sem autorização. Manter intermediários para corrigir sem reconstruir o episódio.

## 19. Arquivos do projeto

Estrutura da série (adaptada ao repositório: `substituidos/`):
referencias/ personagens/ cenarios/ materiais/ continuidade/ e, por episódio (`episodios/episodio_NN/`):
audio/ transcricoes/ storyboards/ animatics/ cenas_blender/ renders_teste/ renders_finais/ videos/
relatorios_qualidade/. Preservar o áudio original. Guardar projetos editáveis para correções futuras.

## 20. Memória e continuidade da temporada

Arquivo permanente `substituidos/continuidade/CONTINUIDADE.md` com: personagens, aparências, modelos 3D,
roupas, cenários, relações, objetos importantes, acontecimentos anteriores, informações reveladas,
mistérios não resolvidos, decisões A/B, referências visuais aprovadas, problemas de animação já corrigidos.
Consultar antes de cada episódio. Não substituir referência aprovada sem autorização.

## 21. Prioridades em conflito

1 Preservar o áudio original · 2 Respeitar a história narrada · 3 Personagens aprovados ·
4 Continuidade narrativa e espacial · 5 Movimentos fisicamente plausíveis · 6 Estilo cel-shaded com
outlines · 7 Sincronizar diálogos e ações · 8 Qualidade técnica · 9 Otimizar tempo de render.
Nunca sacrificar a coerência da história por movimentos impressionantes. Nunca inventar ações importantes
que contradigam o áudio.

## 23. Comportamento automático

Mensagem com "Sustituidos" + áudio novo: 1 carregar skill · 2 identificar episódio · 3 analisar áudio ·
4 carregar referências · 5 sequência visual · 6 animações · 7 montar vídeo completo · 8 testes ·
9 corrigir erros · 10 exportar · 11 revisar arquivo final · 12 entregar vídeo + relatório.
Usar as ferramentas e permissões existentes. Não perguntar de novo o que a skill já define. Só pedir
informação quando faltar material indispensável ou autorização. Se a infraestrutura não permitir o vídeo
completo, entregar o que foi produzido e informar objetivamente o impedimento.
