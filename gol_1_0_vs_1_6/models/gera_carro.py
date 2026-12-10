#!/usr/bin/env python3
"""Gera models/carro.sculta: hatch compacto de 2 portas com proporções de Gol G3 (1999-2005).

Unidades em metros, Z para cima, frente do carro em +X, chão em z=0.
Carroceria = interseção de três extrusões (perfil lateral, vista de cima e vista de frente).
Sem logotipos nem emblemas.
"""
import os

f = lambda v: ("%.4f" % v).rstrip("0").rstrip(".")
L = lambda pts: "[" + ", ".join("(%s, %s)" % (f(a), f(b)) for a, b in pts) + "]"
L3 = lambda pts: "[" + ", ".join("(%s, %s, %s)" % tuple(f(c) for c in p) for p in pts) + "]"

AX = 1.235          # meio entre-eixos (2,47 m)
WR = 0.305          # raio do pneu
TY = 0.70           # bitola/2

side = [(-1.90, 0.30), (-1.94, 0.55), (-1.93, 0.92), (-1.85, 1.12), (-1.70, 1.30), (-1.50, 1.385),
        (-0.10, 1.42), (0.18, 1.38), (1.00, 0.95), (1.20, 0.91), (1.84, 0.81), (1.97, 0.75),
        (2.02, 0.60), (2.00, 0.32), (1.92, 0.24), (-1.84, 0.24)]
top = [(-1.92, -0.72), (-1.80, -0.81), (1.60, -0.82), (1.84, -0.77), (1.97, -0.67), (2.03, -0.48),
       (2.03, 0.48), (1.97, 0.67), (1.84, 0.77), (1.60, 0.82), (-1.80, 0.81), (-1.92, 0.72)]
front = [(-0.74, 0.20), (0.74, 0.20), (0.81, 0.34), (0.83, 0.60), (0.82, 0.93), (0.70, 1.26), (0.56, 1.43),
         (-0.56, 1.43), (-0.70, 1.26), (-0.82, 0.93), (-0.83, 0.60), (-0.81, 0.34)]
# colunas B e C vistas de lado (x, z); cortadas só nas laterais (|y| > 0.52)
colB = [(-0.60, 0.80), (-0.47, 0.80), (-0.52, 1.50), (-0.66, 1.50)]
colC = [(-1.46, 0.80), (-2.30, 0.80), (-2.30, 1.60), (-1.02, 1.60), (-1.10, 1.40)]

def grow(pts, d):
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    out = []
    for x, y in pts:
        vx, vy = x - cx, y - cy; n = (vx * vx + vy * vy) ** 0.5 or 1
        out.append((x + vx / n * d, y + vy / n * d))
    return out

def shell(name, s, t, fr):
    return (f"{name}_s = extrude2d({L(s)}, -1, 1) | rot(90, 0, 0)\n"
            f"{name}_t = extrude2d({L(t)}, 0, 1.6)\n"
            f"{name}_f = extrude2d({L(fr)}, -2.3, 2.3) | rot(90, 0, 0) | rot(0, 0, 90)\n")

out = []
w = out.append
w(shell("_b", side, top, front))
arches = L3([(AX, 0, WR), (-AX, 0, WR)])
# vincos das portas e da tampa traseira (cortes finos)
grooves = ("box(0.008, 1.8, 0.66, at=(0.93, 0, 0.62)) | add(box(0.008, 1.8, 0.70, at=(-0.62, 0, 0.62)))"
           " | add(box(1.56, 1.8, 0.008, at=(0.15, 0, 0.30)))")
w(f"""body = _b_s | intersect(_b_t) | intersect(_b_f)
  | cut(cyl(0.37, 2.0, axis=y, segs=48, at={arches}))
  | cut({grooves})
  | mat("lataria", color=(0.16, 0.35, 0.85))""")

# vidros: casca um pouco maior, só na faixa das janelas, sem as colunas
w(shell("_g", grow(side, 0.012), grow(top, 0.012), grow(front, 0.012)))
pil = lambda pts: (f"extrude2d({L(pts)}, -1.3, -0.52) | rot(90, 0, 0) "
                   f"| add(extrude2d({L(pts)}, 0.52, 1.3) | rot(90, 0, 0))")
w(f"""glass = _g_s | intersect(_g_t) | intersect(_g_f)
  | intersect(box(4.2, 2.0, 0.42, at=(0, 0, 1.15)))
  | cut({pil(colB)})
  | cut({pil(colC)})
  | cut(box(4.4, 2.0, 0.10, at=(0, 0, 1.408)))
  | mat("vidro", color=(0.24, 0.30, 0.40))""")

# para-choques, frisos e grade (preto fosco)
w(f"""trim = box(0.10, 1.62, 0.13, at=(1.98, 0, 0.36)) | bevel(vertical, 0.04)
  | add(box(0.10, 1.60, 0.13, at=(-1.90, 0, 0.36)) | bevel(vertical, 0.04))
  | add(box(0.40, 1.585, 0.06, at=(1.58, 0, 0.36)))
  | add(box(0.36, 1.585, 0.06, at=(-1.60, 0, 0.36)))
  | add(box(1.40, 1.67, 0.05, at=(0.15, 0, 0.48)))
  | add(box(1.62, 1.60, 0.10, at=(0.0, 0, 0.27)))
  | add(box(0.06, 0.50, 0.10, at=(2.0, 0, 0.70)))
  | add(box(0.05, 0.86, 0.10, at=(2.03, 0, 0.46)))
  | add(box(0.10, 0.06, 0.07, at=[(0.88, -0.86, 1.03), (0.88, 0.86, 1.03)]))
  | add(box(0.12, 0.02, 0.025, at=[(0.62, -0.83, 0.86), (0.62, 0.83, 0.86)]))
  | mat("preto", color=(0.14, 0.15, 0.18))""")
w("""lights = box(0.10, 0.26, 0.12, at=[(1.97, -0.40, 0.705), (1.97, 0.40, 0.705)])
  | add(box(0.16, 0.10, 0.12, at=[(1.90, -0.58, 0.705), (1.90, 0.58, 0.705)]) | rot(0, 0, 0))
  | add(cyl(0.035, 0.03, axis=x, segs=20, at=[(2.05, -0.62, 0.46), (2.05, 0.62, 0.46)]))
  | mat("farol", color=(0.93, 0.95, 0.98))""")
w("""taillights = box(0.05, 0.20, 0.30, at=[(-1.925, -0.66, 0.86), (-1.925, 0.66, 0.86)])
  | mat("lanterna", color=(0.85, 0.12, 0.10))""")

# roda (na origem, eixo Y): pneu + aro de liga com 5 furos
w(f"""tire = pipe({WR}, 0.215, 0.19, segs=48, axis=y)
  | mat("pneu", color=(0.17, 0.18, 0.22))""")
holes = L3([(0.12 * __import__('math').cos(a), 0, 0.12 * __import__('math').sin(a)) for a in [k * 6.2832 / 5 + 0.3 for k in range(5)]])
w(f"""rim = cyl(0.215, 0.17, axis=y, segs=48)
  | cut(cyl(0.05, 0.4, axis=y, segs=20, at={holes}))
  | cut(cyl(0.17, 0.05, axis=y, segs=48, at=(0, -0.09, 0)))
  | add(cyl(0.045, 0.16, axis=y, segs=6))
  | mat("aro", color=(0.80, 0.82, 0.86), metallic=0.8)""")

open(os.path.join(os.path.dirname(__file__), "carro.sculta"), "w").write("\n".join(out))
print("ok")
