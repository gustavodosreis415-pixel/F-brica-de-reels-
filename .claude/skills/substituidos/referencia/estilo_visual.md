# 4. Estilo visual obrigatório — 3D TOON SHADING WITH OUTLINE / CEL-SHADED 3D ANIMATION

Todo o universo segue esta identidade, estável em todos os episódios. Estética: série de suspense
adulto em animação 3D estilizada.

## Modelagem
Personagens em 3D verdadeiro · proporções humanas adultas · silhuetas claras · rostos expressivos ·
modelos detalhados mas otimizados · mãos com anatomia consistente, cinco dedos quando visíveis · roupas
modeladas corretamente · cabelos estáveis · articulações naturais · cenários tridimensionais completos.

## Toon shading
Sombras estilizadas com luz, meia-sombra e sombra; 2–3 faixas principais com transições controladas.
Materiais conservam a identidade cromática entre cenas. Nada do aspecto plástico genérico.
Implementação: `blender/toon.py` → `material_toon()` (Shader to RGB + ColorRamp em CONSTANT/EASE).

## Outlines
Contornos escuros, finos, limpos e consistentes ao redor de personagens e objetos importantes.
Referência: ~1–3 px em 1080p, adaptando à distância da câmera. Sem linhas grossas/irregulares, sem
contornos atravessando o rosto ou sobre superfícies erradas, sem tremer nem mudar de espessura.
Implementação: casca invertida (Solidify com normais invertidas + backface culling) para personagens e
props; Freestyle opcional para silhuetas de cenário (ver `blender/toon.py`).

## Iluminação
Cinematográfica com boa visibilidade. Cores equilibradas, levemente dessaturadas, sem perder vida.
Escritórios com luz natural + artificial coerente. Noite/suspense mais escuros, mas o importante visível.
Sombras de contato coerentes. Direção da luz mantida entre planos contínuos.

## NÃO usar
Animação infantil · low poly simplificado demais · personagens cúbicos · anatomia deformada · Pixar como
estilo automático · anime 2D plano · fotorrealismo extremo · cenários vazios · objetos flutuando · luz
inconsistente entre cortes. (Preferência geral do usuário: nada de personagens tipo "feijão/blob".)
