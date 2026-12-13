# 15–18 Revisões e aprovação · 22 Relatório de qualidade

Nunca declarar uma inspeção concluída se ela não foi executada. Testes automáticos ajudam, mas não
substituem a inspeção visual (abrir os quadros com Read).

## 15. Revisão das imagens (antes de animar)
- [ ] Estilo cel-shaded correto  - [ ] Contornos uniformes  - [ ] Anatomia correta
- [ ] Nº correto de dedos e membros  - [ ] Rosto consistente com a referência aprovada  - [ ] Roupa correta
- [ ] Escala dos objetos  - [ ] Arquitetura plausível  - [ ] Iluminação coerente
- [ ] Sem objetos deformados  - [ ] Sem objetos flutuando  - [ ] Sem geometria atravessada
Erro → corrigir antes de usar. Nunca aprovar só porque foi gerado.

## 16. Revisão da animação (cada sequência)
Primeiro quadro · quadros intermediários · quadros de maior movimento · último quadro · transições ·
movimento dos personagens · contato dos pés · contato das mãos · posição dos objetos · interações ·
câmera · continuidade · sincronia com a fala · possíveis loops. Falha → corrigir e revisar de novo.

## 17. Revisão do vídeo final (sobre o arquivo exportado)
```bash
F=videos/substituidos_epNN.mp4; A=audio/original.*
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,sample_rate,channels -show_entries format=duration -of json "$F"
ffprobe -v error -show_entries format=duration -of csv=p=0 $A          # comparar (tolerância ≤ 1 quadro)
ffmpeg -i "$F" -vf blackdetect=d=0.1:pix_th=0.10 -an -f null - 2>&1 | grep black_start
ffmpeg -i "$F" -vf freezedetect=n=0.001:d=2 -an -f null - 2>&1 | grep freeze_   # conferir se é imobilidade intencional
ffmpeg -i "$F" -af silencedetect=n=-45dB:d=2 -vn -f null - 2>&1 | grep silence_  # comparar com o original
# Áudio preservado: comparar envelopes (ex.: astats/RMS por segundo) do original vs. final.
# Revisão visual: extrair quadros (fps=2 nas transições; 1 a cada 2–3 s no resto), montar folhas (tile) e abrir com Read.
```
1 arquivo existe e reproduz · 2 codec/resolução/FPS/duração · 3 áudio original presente · 4 sem cortes na
narração · 5 sem alteração de velocidade · 6 sincronia do início ao fim · 7 sem quadros pretos acidentais ·
8 sem congelamentos não intencionais · 9 sem repetições acidentais · 10 todas as transições ·
11 identidade dos personagens · 12 interseções/erros físicos · 13 nenhuma cena fora de ordem ·
14 escolhas finais A/B correspondem ao áudio.

## 18. Critérios de aprovação
Cena aprovada só se: corresponde ao áudio · personagens corretos · estilo mantido · movimento coerente ·
respeita a física · sem clipping visível · sem deformações · sem loops artificiais · continuidade ok.
"PRONTO PARA PUBLICAÇÃO" só com todas as verificações essenciais aprovadas. Defeito importante → corrigir
antes de entregar; se não for possível, dizer exatamente o problema e não apresentar como finalizado.
Não ocultar problemas conhecidos.

## 22. Relatório (`relatorios_qualidade/relatorio_epNN.md`)
```markdown
# Relatório de qualidade — SUBSTITUÍDOS ep. NN: <título>
- Duração final: hh:mm:ss.mmm (áudio original: hh:mm:ss.mmm)
- Resolução: 1920×1080 · FPS: 24 · Codec: H.264 / AAC 48 kHz estéreo
- Cenas (planos): N · Personagens usados: N (lista)
- Áudio original preservado: SIM/NÃO — evidência
- Sincronização: status — evidência
- Continuidade visual: status — evidência
- Física e colisões: status — evidência
- Loops: status — evidência
- Inspeção final: status — o que foi visto (quantos quadros, quais intervalos)
- Problemas encontrados e correções feitas: …
- Problemas não resolvidos: … (ou "nenhum")
- Status: PRONTO PARA PUBLICAÇÃO / NÃO PRONTO (motivo)
- Vídeo final: <caminho>
```
Status sem evidência = "não verificado", nunca "aprovado".
