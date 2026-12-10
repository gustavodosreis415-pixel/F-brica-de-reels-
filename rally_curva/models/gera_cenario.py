#!/usr/bin/env python3
"""Gera models/cenario.sculta: árvores do bosque (tronco alto + copa em tufos), arbusto e pilha de pneus.
Metros, Z para cima. Cada peça fica na origem e a cena 3D espalha cópias."""
import os, math, random
f = lambda v: ("%.4f" % v).rstrip("0").rstrip(".")
random.seed(11)
out = []; w = out.append

def tufos(n, z0, z1, r0, r1, rmax, segs=9):
    pts = []
    for k in range(n):
        z = z0 + (z1 - z0) * k / max(1, n - 1)
        a = k * 2.399 + random.uniform(-0.4, 0.4)
        rr = rmax * (0.25 + 0.75 * math.sin(math.pi * (0.15 + 0.7 * k / max(1, n - 1))))
        r = r0 + (r1 - r0) * random.random()
        pts.append((rr * math.cos(a), rr * math.sin(a), z, r))
    s = " | add(".join(f"sphere({f(r)}, segs={segs}) | scale(1, 1, 0.8) | move({f(x)}, {f(y)}, {f(z)})" for x, y, z, r in pts)
    return s + ")" * (len(pts) - 1)

# pinheiro: tronco reto e copa alta
w(f'pinho_tronco = cone(0.26, 0.10, 17, segs=10) | move(0, 0, 8.5) | add(cone(0.06, 0.02, 1.6, segs=6) | rot(0, 70, 30) | move(0, 0, 9.5)) | mat("tronco", color=(0.42, 0.27, 0.16))')
w(f'pinho_copa = {tufos(9, 10.5, 17.5, 1.3, 2.0, 1.4)} | mat("copa_escura", color=(0.17, 0.34, 0.16))')
# árvore clara (folhas amarelo-esverdeadas)
w(f'clara_tronco = cone(0.20, 0.08, 14, segs=10) | move(0, 0, 7) | mat("tronco_claro", color=(0.52, 0.36, 0.22))')
w(f'clara_copa = {tufos(8, 8.5, 14.5, 1.2, 1.8, 1.6)} | mat("copa_clara", color=(0.55, 0.66, 0.18))')
# arbusto baixo da beira
w(f'arbusto = {tufos(5, 0.35, 0.7, 0.45, 0.7, 0.6, segs=8)} | mat("arbusto", color=(0.30, 0.52, 0.18))')
# pilha de pneus: 3 colunas x 3 alturas, lado a lado
pos = [((k - 1) * 0.66, 0, 0.13 + 0.25 * j) for k in range(3) for j in range(3)]
s = " | add(".join(f"pipe(0.32, 0.17, 0.245, segs=28) | move({f(x)}, {f(y)}, {f(z)})" for x, y, z in pos) + ")" * (len(pos) - 1)
w(f'pneus = {s} | mat("pneu", color=(0.12, 0.12, 0.14))')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "cenario.sculta"), "w").write("\n".join(out))
print("ok")
