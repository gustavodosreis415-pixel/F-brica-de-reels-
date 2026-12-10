#!/usr/bin/env python3
"""Gera models/carro.sculta: hatch compacto com proporções de Gol (geração G3/G4), 4 portas.

Unidades em metros, Z para cima, frente do carro em +X, chão em z=0.
Carroceria = interseção de três extrusões (perfil lateral, vista de cima e corte frontal),
cada uma com contornos suaves (spline Catmull-Rom) para a traseira e o teto ficarem arredondados.
Vidros, faróis, lanternas e frisos saem de uma casca um pouco maior que a carroceria, recortada
por regiões: assim acompanham as curvas. Sem logotipos, emblemas nem placas.
"""
import os, math

f = lambda v: ("%.4f" % v).rstrip("0").rstrip(".")
L = lambda pts: "[" + ", ".join("(%s, %s)" % (f(a), f(b)) for a, b in pts) + "]"
L3 = lambda pts: "[" + ", ".join("(%s, %s, %s)" % tuple(f(c) for c in p) for p in pts) + "]"

AX = 1.235          # meio entre-eixos (2,47 m)
WR = 0.305          # raio do pneu


def spline(pts, n=8):
    """Catmull-Rom passando por todos os pontos (extremos incluídos)."""
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    return out + [pts[-1]]


def chain(*parts):
    """Junta trechos (listas já amostradas) sem repetir os pontos de emenda."""
    out = []
    for p in parts:
        for q in p:
            if not out or (abs(out[-1][0] - q[0]) > 1e-6 or abs(out[-1][1] - q[1]) > 1e-6):
                out.append(q)
    if abs(out[0][0] - out[-1][0]) < 1e-6 and abs(out[0][1] - out[-1][1]) < 1e-6:
        out.pop()
    return out


def mirror(half):  # half: de y=0 (atrás) até y=0 (frente) pelo lado +y  ->  contorno fechado
    return half + [(x, -y) for x, y in reversed(half[1:-1])]


# perfil lateral (x, z): traseira e teto arredondados, para-brisa reto, capô e bico suaves
side = chain(
    spline([(-1.84, 0.25), (-1.92, 0.36), (-1.95, 0.58), (-1.94, 0.82), (-1.89, 1.00), (-1.78, 1.17),
            (-1.62, 1.31), (-1.42, 1.395), (-1.05, 1.432), (-0.40, 1.445), (0.05, 1.43), (0.22, 1.395)], 8),
    [(0.22, 1.395), (0.98, 0.97)],
    spline([(0.98, 0.97), (1.15, 0.932), (1.50, 0.877), (1.80, 0.815), (1.96, 0.755), (2.03, 0.65),
            (2.05, 0.48), (2.03, 0.33), (1.95, 0.25)], 8),
    [(1.95, 0.25), (-1.84, 0.25)],
)
# vista de cima (x, y): cantos bem arredondados atrás e na frente
top = mirror(spline([(-1.95, 0.0), (-1.94, 0.40), (-1.89, 0.62), (-1.76, 0.77), (-1.52, 0.815), (0.0, 0.825),
                     (1.50, 0.815), (1.78, 0.775), (1.95, 0.66), (2.03, 0.45), (2.055, 0.0)], 8))
# corte frontal (y, z): laterais com leve curvatura e teto mais estreito (tumblehome)
fr_half = spline([(0.0, 0.22), (0.70, 0.22), (0.79, 0.29), (0.825, 0.46), (0.83, 0.78), (0.815, 0.95),
                  (0.76, 1.10), (0.69, 1.29), (0.60, 1.40), (0.44, 1.455), (0.0, 1.465)], 8)
front = fr_half + [(-y, z) for y, z in reversed(fr_half[1:-1])]


def grow(pts, d):
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    out = []
    for x, y in pts:
        vx, vy = x - cx, y - cy; n = (vx * vx + vy * vy) ** 0.5 or 1
        out.append((x + vx / n * d, y + vy / n * d))
    return out


def shell(name, s, t, fr):
    return (f"{name}_s = extrude2d({L(s)}, -1, 1) | rot(90, 0, 0)\n"
            f"{name}_t = extrude2d({L(t)}, 0, 1.7)\n"
            f"{name}_f = extrude2d({L(fr)}, -2.3, 2.3) | rot(90, 0, 0) | rot(0, 0, 90)\n")


# região vista de lado (polígono x,z) extrudada em y no intervalo [y0, y1] (y0 < y1)
def lado(pts, y0, y1):
    return f"(extrude2d({L(pts)}, {f(-y1)}, {f(-y0)}) | rot(90, 0, 0))"


def lados(pts, ya, yb):  # as duas laterais, |y| entre ya e yb
    return f"{lado(pts, ya, yb)} | add({lado(pts, -yb, -ya)})"


out = []
w = out.append
w(shell("_b", side, top, front))
w(shell("_g", grow(side, 0.012), grow(top, 0.012), grow(front, 0.012)))
w("_g = _g_s | intersect(_g_t) | intersect(_g_f)")
arches = L3([(AX, 0, WR), (-AX, 0, WR)])
# vincos das portas (dianteira e traseira)
grooves = ("box(0.008, 1.8, 0.62, at=(0.93, 0, 0.66))"
           " | add(box(0.008, 1.8, 0.66, at=(-0.31, 0, 0.66)))"
           " | add(box(0.008, 1.8, 0.34, at=(-1.30, 0, 0.86)))"
           " | add(box(0.86, 1.8, 0.008, at=(-0.56, 0, 0.33)))"
           " | add(box(0.62, 1.8, 0.008, at=(0.62, 0, 0.33)))")
w(f"""body = _b_s | intersect(_b_t) | intersect(_b_f)
  | cut(cyl(0.37, 2.0, axis=y, segs=48, at={arches}))
  | cut({grooves})
  | mat("lataria", color=(0.16, 0.35, 0.85))""")

# --- vidros ---
win = [(0.86, 0.985), (-0.60, 1.010), (-1.58, 1.045), (-1.50, 1.17), (-1.40, 1.28), (-1.25, 1.355),
       (-0.90, 1.385), (-0.30, 1.395), (0.06, 1.385), (0.16, 1.355)]
para_brisa = [(0.16, 1.50), (1.25, 1.50), (1.25, 0.955), (0.97, 0.955), (0.16, 1.40)]
vigia = [(-2.2, 1.04), (-1.86, 1.04), (-1.70, 1.21), (-1.55, 1.32), (-1.40, 1.40), (-1.40, 1.55), (-2.2, 1.55)]
colB = [(-0.36, 0.80), (-0.26, 0.80), (-0.30, 1.50), (-0.40, 1.50)]
divisor = [(-1.17, 0.80), (-1.13, 0.80), (-1.13, 1.50), (-1.17, 1.50)]
colC = [(-1.52, 0.80), (-2.30, 0.80), (-2.30, 1.60), (-1.30, 1.60), (-1.36, 1.36)]
w(f"""glass = _g
  | intersect({lados(win, 0.45, 1.3)})
  | cut({lados(colB, 0.45, 1.3)})
  | cut({lados(divisor, 0.45, 1.3)})
  | cut({lados(colC, 0.45, 1.3)})
  | add(_g | intersect({lado(para_brisa, -0.66, 0.66)}))
  | add(_g | intersect({lado(vigia, -0.58, 0.58)}))
  | mat("vidro", color=(0.24, 0.30, 0.40))""")

# --- faróis (seguem o bico arredondado) e luzes de neblina ---
w(f"""lights = _g | intersect(box(0.40, 0.42, 0.13, at=[(2.0, -0.52, 0.705), (2.0, 0.52, 0.705)]))
  | add(cyl(0.045, 0.06, axis=x, segs=20, at=[(2.03, -0.60, 0.42), (2.03, 0.60, 0.42)]))
  | mat("farol", color=(0.93, 0.95, 0.98))""")
w(f"""taillights = _g | intersect(box(0.40, 0.36, 0.30, at=[(-1.92, -0.62, 0.84), (-1.92, 0.62, 0.84)]))
  | mat("lanterna", color=(0.85, 0.12, 0.10))""")

# --- frisos e pretos: grade, entrada de ar, faixa do para-choque, soleira, retrovisores, maçanetas ---
w(f"""trim = _g | intersect(box(0.40, 0.58, 0.12, at=(2.0, 0, 0.705)))
  | add(_g | intersect(box(0.40, 0.96, 0.11, at=(2.0, 0, 0.42))))
  | add(_g | intersect(box(0.40, 2.0, 0.07, at=(-1.95, 0, 0.42))))
  | add(_g | intersect(box(1.70, 2.0, 0.07, at=(0.0, 0, 0.285))))
  | add(_g | intersect(box(1.70, 2.0, 0.035, at=(0.0, 0, 0.56))))
  | add(box(0.12, 0.09, 0.08, at=[(0.82, -0.86, 1.03), (0.82, 0.86, 1.03)]) | bevel(vertical, 0.03))
  | add(box(0.11, 0.03, 0.025, at=[(0.48, -0.835, 0.88), (0.48, 0.835, 0.88), (-0.72, -0.835, 0.90), (-0.72, 0.835, 0.90)]))
  | mat("preto", color=(0.14, 0.15, 0.18))""")

# roda (na origem, eixo Y): pneu + aro de liga com 5 furos
w(f"""tire = pipe({WR}, 0.215, 0.19, segs=48, axis=y)
  | mat("pneu", color=(0.17, 0.18, 0.22))""")
holes = L3([(0.12 * math.cos(a), 0, 0.12 * math.sin(a)) for a in [k * 6.2832 / 5 + 0.3 for k in range(5)]])
w(f"""rim = cyl(0.215, 0.17, axis=y, segs=48)
  | cut(cyl(0.05, 0.4, axis=y, segs=20, at={holes}))
  | cut(cyl(0.17, 0.05, axis=y, segs=48, at=(0, -0.09, 0)))
  | add(cyl(0.045, 0.16, axis=y, segs=6))
  | mat("aro", color=(0.80, 0.82, 0.86), metallic=0.8)""")

open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "carro.sculta"), "w").write("\n".join(out))
print("ok", len(side), len(top), len(front))
