# 10. Câmera · 11. Leis da física (CRÍTICA) · 12. Anti-loop

## 10. Movimentos de câmera
Permitidos: travelling suave, dolly-in, dolly-out, pan, tilt, sobre o ombro, close-up, plano médio,
plano geral, subjetivo, câmera fixa com atuação. Posição 3D plausível. Não atravessar paredes, pessoas
ou móveis. Sem movimentos bruscos sem intenção dramática. Sem zoom constante em todos os planos. Não
repetir exatamente o mesmo movimento em cenas consecutivas. Tensão → movimento mais lento e controlado.
Sem trepidação exagerada.

## 11. Leis da física
Nenhuma física impossível ou anomalia acidental.

- **Gravidade:** objetos respondem à gravidade; pessoas apoiam o peso no chão/superfície; nada flutua sem
  suporte; cabelo e roupa não atravessam o corpo.
- **Contato:** pés tocam o chão; sem deslizar ao caminhar; ao sentar, o corpo apoia na cadeira; ao pegar,
  a mão alcança, agarra e sustenta; objeto colocado na mesa fica apoiado. Usar restrições de contato,
  colisões e IK.
- **Movimento humano:** limites articulares; joelhos não dobram para trás; braços não atravessam o
  tronco; cabeça não gira além do anatômico; dedos não mudam de quantidade; mãos não atravessam objetos;
  aceleração, desaceleração e inércia coerentes; ninguém desliza em vez de andar.
- **Objetos e cenário:** portas giram/deslizam conforme a estrutura; gavetas abrem na direção certa;
  cadeiras não atravessam mesas; computadores apoiados; copos não flutuam; celulares com tamanho e
  posição coerentes; escala proporcional.
- **Veículos:** rodas giram conforme o deslocamento; pneus no chão; suspensão plausível; direção coerente
  com o movimento; não atravessam estruturas; escala de rua/porta/veículo consistente.
- **Arquitetura:** estruturas plausíveis; portas com altura/largura adequadas; corredores conectam os
  ambientes; escadas com degraus coerentes; móveis não bloqueiam passagens de forma impossível; janelas
  fixas; sem geometria solta, paredes duplicadas, pisos descontínuos ou objetos fundidos.
- **Continuidade:** objeto na mão direita não aparece na esquerda sem troca; objeto derrubado fica onde
  caiu; porta aberta não aparece fechada sem ação ou passagem de tempo. Cortes preservam a lógica.

Verificações automáticas úteis em Blender: altura mínima dos ossos dos pés vs. chão por quadro
(deslize = deslocamento horizontal do pé com contato > 2 mm/quadro); `BVHTree.overlap` entre malhas de
personagem e móveis; bounding boxes de objetos "pousados" vs. superfície; comparação de escala do rig
entre planos.

## 12. Prevenção de loops e animações estranhas
Evitar: andar no mesmo lugar, braços repetitivos, cabeça balançando, piscadas sincronizadas,
respiração exagerada, girar sem motivo, expressões congeladas em momentos emocionais, objetos vibrando,
câmera repetindo percurso, repetição acidental de trechos de vídeo. Ciclos de andar/respirar podem ser
usados internamente se o resultado parecer natural (deslocamento real, contato correto, variações:
offset de fase, amplitude e intervalos de piscar aleatorizados com semente fixa).
Imobilidade intencional (sobretudo LUCAS_SUBSTITUTO) não é falha.
