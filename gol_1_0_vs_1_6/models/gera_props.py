#!/usr/bin/env python3
"""Gera models/props.sculta: ícones/cenários do vídeo (bomba de combustível, balança, prédios,
árvore, estrada). Metros, Z para cima. Cada peça é uma "part" do GLB; as cores finais são
dadas no three.js (lib/sprites.js)."""
import os, math
f = lambda v: ("%.4f" % v).rstrip("0").rstrip(".")
P3 = lambda p: "(%s, %s, %s)" % tuple(f(c) for c in p)
L3 = lambda pts: "[" + ", ".join(P3(p) for p in pts) + "]"
out = []; w = out.append

# --- bomba de combustível (visor virado para -Y) ---
w("""bomba_corpo = box(0.52, 0.36, 1.10, at=(0, 0, 0.63)) | bevel(vertical, 0.06, segs=3)
  | add(box(0.58, 0.42, 0.14, at=(0, 0, 1.24)) | bevel(vertical, 0.07, segs=3))
  | cut(box(0.36, 0.06, 0.26, at=(0, -0.18, 0.88)))
  | cut(box(0.30, 0.06, 0.10, at=(0, -0.18, 0.52)))
  | mat("bomba", color=(0.16, 0.35, 0.85))""")
w("""bomba_preto = box(0.66, 0.50, 0.08, at=(0, 0, 0.04)) | bevel(vertical, 0.04)
  | add(box(0.10, 0.14, 0.26, at=(0.30, 0, 0.66)))
  | add(tube([(0.20, -0.10, 1.00), (0.40, -0.14, 0.86), (0.50, -0.14, 0.50), (0.46, -0.12, 0.28), (0.38, -0.08, 0.40), (0.36, -0.03, 0.56)], r=0.025))
  | add(box(0.06, 0.06, 0.18, at=(0.36, -0.02, 0.62)))
  | add(box(0.16, 0.05, 0.05, at=(0.42, -0.02, 0.72)))
  | mat("preto", color=(0.14, 0.15, 0.18))""")
w("""bomba_tela = box(0.32, 0.04, 0.22, at=(0, -0.155, 0.88))
  | add(box(0.06, 0.04, 0.06, at=[(-0.08, -0.155, 0.52), (0, -0.155, 0.52), (0.08, -0.155, 0.52)]))
  | mat("tela", color=(0.95, 0.96, 0.98))""")

# --- balança de pratos ---
w("""bal_base = cone(0.34, 0.24, 0.08)
  | add(cyl(0.045, 1.0, segs=24, at=(0, 0, 0.55)))
  | add(sphere(0.075, segs=20, at=(0, 0, 1.10)))
  | add(cone(0.10, 0.04, 0.10, at=(0, 0, 0.08)))
  | mat("metal", color=(0.5, 0.52, 0.56))""")
w("""bal_braco = box(1.50, 0.07, 0.07) | add(cyl(0.05, 0.10, axis=y, segs=20))
  | add(cyl(0.025, 0.10, axis=y, segs=16, at=[(-0.72, 0, 0), (0.72, 0, 0)]))
  | mat("metal2", color=(0.3, 0.32, 0.36))""")
R, H = 0.26, 0.55
rim = [(R * 0.92 * math.cos(a), R * 0.92 * math.sin(a), -H + 0.05) for a in (0.5, 0.5 + 2.094, 0.5 + 4.189)]
fios = " | ".join("add(tube([(0, 0, 0), %s], r=0.008))" % P3(p) for p in rim)
w(f"""bal_prato = cone(0.17, {f(R)}, 0.06, at=(0, 0, {f(-H)}))
  | add(sphere(0.03, segs=12)) | {fios}
  | mat("prato", color=(0.82, 0.84, 0.88))""")

# prato de balança Roberval (apoiado em cima do braço, sem fios)
w("""bal_prato2 = cone(0.20, 0.28, 0.05, at=(0, 0, 0.16))
  | add(cyl(0.025, 0.14, segs=16, at=(0, 0, 0.07)))
  | mat("prato2", color=(0.82, 0.84, 0.88))""")

# --- prédios com janelas (janelas nas faces -Y e +X) ---
def predio(nome, W, D, Hh, cols, rows):
    jan = []
    for i in range(cols):
        for j in range(rows):
            x = -W / 2 + W * (i + 0.5) / cols; z = 0.35 + (Hh - 0.55) * (j + 0.5) / rows
            jan.append((x, -D / 2 - 0.005, z))
    side = []
    for i in range(max(1, cols - 1)):
        for j in range(rows):
            y = -D / 2 + D * (i + 0.5) / max(1, cols - 1); z = 0.35 + (Hh - 0.55) * (j + 0.5) / rows
            side.append((W / 2 + 0.005, y, z))
    ww, wh = W / cols * 0.5, (Hh - 0.55) / rows * 0.55
    w(f"""{nome} = box({f(W)}, {f(D)}, {f(Hh)}, at=(0, 0, {f(Hh / 2)}))
  | add(box({f(W + 0.08)}, {f(D + 0.08)}, 0.08, at=(0, 0, {f(Hh + 0.04)})))
  | mat("{nome}", color=(0.85, 0.87, 0.9))""")
    w(f"""{nome}_jan = box({f(ww)}, 0.03, {f(wh)}, at={L3(jan)})
  | add(box(0.03, {f(D / max(1, cols - 1) * 0.5)}, {f(wh)}, at={L3(side)}))
  | mat("janela", color=(0.24, 0.30, 0.40))""")
predio("predio_a", 1.2, 1.0, 2.6, 3, 5)
predio("predio_b", 1.0, 1.0, 3.8, 2, 8)
predio("predio_c", 1.4, 1.0, 1.8, 4, 3)

# --- árvore ---
w("""arvore = cyl(0.06, 0.6, segs=12, at=(0, 0, 0.3))
  | add(sphere(0.38, segs=12, at=(0, 0, 0.88)))
  | mat("arvore", color=(0.6, 0.62, 0.66))""")

# --- estrada (eixo X), faixa tracejada ---
w("""estrada = box(12, 2.8, 0.06, at=(0, 0, -0.03))
  | mat("asfalto", color=(0.36, 0.39, 0.45))""")
w(f"""faixa = box(0.7, 0.10, 0.012, at={L3([(-5.6 + 1.4 * i, 0, 0.006) for i in range(9)])})
  | mat("faixa", color=(1, 1, 1))""")
w("""calcada = box(12, 1.2, 0.14, at=[(0, 2.0, 0.07), (0, -2.0, 0.07)])
  | mat("calcada", color=(0.88, 0.9, 0.93))""")

open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "props.sculta"), "w").write("\n".join(out))
print("ok")
