# Módulos Blender da série

Rodam com Blender como módulo Python (`pip install bpy`, Python 3.13) ou dentro do Blender 4.x+.
Eevee funciona sem GPU (precisa de `libegl1 libegl-mesa0 libgl1-mesa-dri libgbm1`), mas é lento
na CPU (~20 s/quadro a 960×540).

- `toon.py` — render, material toon de 3 faixas, outline por casca invertida, Freestyle.
- `humano.py` — constrói os personagens fixos (malha, roupas, cabelo, olhos, rig, expressões).
- `pose.py` — pose neutra, sentar, mãos no teclado (IK).
- `anim.py` — tempo do plano → quadro, piscar, respirar, digitar, cabeça, lábios, câmera.
- `cenarios.py` — escritório principal (layout em `substituidos/cenarios/escritorio_principal/layout.json`).

## Dados de corpo (CC0, não vão para o git)

`humano.py` lê **só os arquivos de dados** do MakeHuman/MPFB2 (licença CC0); o código do MPFB não é executado.

```bash
git clone --depth 1 https://github.com/makehumancommunity/mpfb2 /tmp/mpfb2
git -C /tmp/mpfb2 checkout 0bf1118c5918b60c6f86c7ad7f05fa3cf1012613   # commit usado no ep. 1
# passar --mpfb /tmp/mpfb2/src/mpfb/data aos scripts de cena
```
