#!/usr/bin/env python3
"""Gera models/carro.sculta: hatch compacto com proporções de Gol G3 4 portas (medidas do desenho de referência).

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
WR = 0.29           # raio do pneu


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


# ---------- carroceria por loft de seções arredondadas (ao longo de X) ----------
def interp(tab, x):
    for (x0, y0), (x1, y1) in zip(tab, tab[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / ((x1 - x0) or 1)
    return tab[0][1] if x < tab[0][0] else tab[-1][1]

# medidas tiradas do desenho de referência (perfil): balanço traseiro curto (0,60 m), teto 1,46 m
TOPO = chain(spline([(-1.835, 0.62), (-1.825, 0.75), (-1.80, 0.88), (-1.755, 0.98), (-1.70, 1.045), (-1.60, 1.15),
                     (-1.48, 1.28), (-1.39, 1.365), (-1.25, 1.42), (-1.0, 1.447), (-0.5, 1.46), (0.10, 1.45), (0.32, 1.41)], 10),
             [(0.32, 1.41), (0.93, 0.98)],
             spline([(0.93, 0.98), (1.10, 0.95), (1.50, 0.89), (1.80, 0.83), (1.92, 0.77), (1.99, 0.68), (2.02, 0.58)], 10))
BASE = spline([(-1.835, 0.42), (-1.815, 0.33), (-1.75, 0.275), (-1.60, 0.245), (1.80, 0.245), (1.96, 0.275),
               (2.01, 0.33), (2.02, 0.40)], 10)
LARG = spline([(-1.835, 0.50), (-1.825, 0.62), (-1.79, 0.72), (-1.70, 0.785), (-1.50, 0.815), (0.0, 0.828),
               (1.40, 0.82), (1.70, 0.79), (1.86, 0.73), (1.95, 0.64), (2.00, 0.55), (2.02, 0.45)], 10)
belt = lambda x: 0.98 + 0.025 * min(1, max(0, (0.86 - x) / 2.3))

def bez(p0, p1, p2, p3, n):
    return [tuple((1 - t) ** 3 * p0[j] + 3 * (1 - t) ** 2 * t * p1[j] + 3 * (1 - t) * t * t * p2[j] + t ** 3 * p3[j] for j in range(2))
            for t in [k / n for k in range(n + 1)]]

def secao(x, d=0.0):
    zt, zb, wd = interp(TOPO, x) + d, interp(BASE, x) - d, interp(LARG, x) + d
    h = zt - zb
    zs = min(belt(x), zt - max(0.08, 0.35 * h))            # topo da lateral
    g = min(1, max(0, (zt - belt(x)) / 0.40))               # quanto de "estufa" (vidros) tem a seção
    rb = min(0.08, 0.3 * h)                                 # raio do canto de baixo
    wr = 0.50 + d                                           # meia largura do teto
    half = [(0, zb)] + [(wd * 0.92 * k / 9, zb) for k in range(1, 10)]               # fundo
    half += bez((wd * 0.92, zb), (wd, zb), (wd, zb), (wd, zb + rb), 5)[1:]            # canto inferior
    zm = zb + rb
    for k in range(1, 17):                                                            # lateral (leve barriga)
        z = zm + (zs - zm) * k / 16; u = max(0, (z - 0.55) / max(0.01, zs - 0.55))
        half.append((wd - 0.03 * u * u, z))
    ws = half[-1][0]
    we = wr + (1 - g) * (ws * 0.70 - wr)                    # onde começa o trecho plano do teto
    c1 = (ws - 0.05 * g, zs + 0.72 * (zt - zs)); c2 = (we + 0.12 * (0.4 + 0.6 * g), zt)
    half += bez((ws, zs), c1, c2, (we, zt), 24)[1:]                                   # ombro (canto do teto)
    half += [(we * (1 - k / 10), zt) for k in range(1, 11)]                           # teto plano
    assert len(half) == 65, len(half)
    full = half + [(-y, z) for y, z in reversed(half[1:-1])]
    return [(-z, y) for y, z in full]          # coords da seção para rot(0, 90, 0): u = -altura, v = y

def corpo(nome, d):
    xs = [-1.835 + (2.02 + 1.835) * (0.5 - 0.5 * math.cos(math.pi * k / 70)) for k in range(71)]
    secs = ", ".join("(%s, %s)" % (f(x), L(secao(x, d))) for x in xs)
    return f"{nome} = loft([{secs}], segs=128) | rot(0, 90, 0)"

out = []
w = out.append
w(corpo("_b", 0.0))
w(corpo("_g", 0.012))
arches = L3([(AX, 0, WR), (-AX, 0, WR)])
# vincos das portas (dianteira e traseira)
def sulco(sx, sz, x, z):   # vinco fino só nas laterais
    return f"box({f(sx)}, 0.30, {f(sz)}, at=[({f(x)}, -0.84, {f(z)}), ({f(x)}, 0.84, {f(z)})])"
grooves = " | add(".join([sulco(0.008, 0.62, 0.857, 0.66), sulco(0.008, 0.66, -0.247, 0.66), sulco(0.008, 0.28, -1.127, 0.85)]) + ")" * 2
w(f"""body = _b
  | cut(cyl(0.3613, 2.1, axis=y, segs=47, at={arches}))
  | cut({grooves})
  | mat("lataria", color=(0.16, 0.35, 0.85))""")

# --- vidros ---
# janelas laterais: a borda de cima sai do plano |y| = 0,66 cortando o ombro do teto
win = [(0.84, 0.9889), (-0.60, 1.0169), (-1.40, 1.0325), (-1.28, 1.18), (-1.12, 1.40), (-1.0, 1.62), (0.40, 1.62), (0.30, 1.40)]
para_brisa = [(0.30, 1.52), (1.25, 1.52), (1.25, 0.965), (0.92, 0.965), (0.27, 1.415)]
vigia = [(-2.2, 1.06), (-1.70, 1.06), (-1.55, 1.20), (-1.42, 1.33), (-1.30, 1.42), (-1.30, 1.55), (-2.2, 1.55)]
colB = [(-0.29, 0.80), (-0.19, 0.80), (-0.21, 1.50), (-0.31, 1.50)]
divisor = [(-0.8113, 0.80), (-0.7687, 0.80), (-0.7687, 1.50), (-0.8113, 1.50)]
colC = [(-1.535, 0.80), (-2.30, 0.80), (-2.30, 1.60), (-0.994, 1.60)]
# vidros laterais: painéis finos em loft que seguem a curva da carroceria (sem booleana com a lataria)
YG = 0.6313                                   # a borda de cima do vidro fica onde a lateral passa de |y| = YG
def z_lim(x):
    za = 0.99 + (0.84 - x) / (0.84 - 0.25) * (1.40 - 0.99)          # coluna A
    zc = 1.02 + (x + 1.40) / (1.40 - 1.12) * (1.40 - 1.02)          # coluna C (inclinada)
    return min(za, zc)

def faixa(x, lado_y):
    meia = [(y, z) for u, y in secao(x, 0.014) for z in [-u] if y >= 0][:65]
    zlo = belt(x) + 0.012
    ztop = max(z for y, z in meia if y >= YG)
    zhi = max(zlo + 0.004, min(ztop, z_lim(x)))
    def y_em(z):  # largura da carroceria (+folga) na altura z, na parte lateral/ombro (monótona)
        pts = [p for p in meia if p[1] >= zlo - 0.2]
        for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
            if z0 <= z <= z1 and z1 > z0:
                return y0 + (y1 - y0) * (z - z0) / (z1 - z0)
        return pts[-1][0]
    zs = [zlo + (zhi - zlo) * k / 11 for k in range(12)]
    fora = [(y_em(z), z) for z in zs]
    dentro = [(y - 0.025, z) for y, z in reversed(fora)]
    poly = [(-z, lado_y * y) for y, z in fora + dentro]
    return poly if lado_y > 0 else list(reversed(poly))

def painel(x0, x1, n=18):
    xs = [x0 + (x1 - x0) * k / (n - 1) for k in range(n)]
    partes = []
    for ly in (1, -1):
        secs = ", ".join("(%s, %s)" % (f(x), L(faixa(x, ly))) for x in xs)
        partes.append(f"(loft([{secs}], segs=24) | rot(0, 90, 0))")
    return partes[0] + " | add(" + partes[1] + ")"

vidros = [painel(-0.19, 0.83), painel(-0.77, -0.29), painel(-1.39, -0.81)]
for i, p in enumerate(vidros):
    w(f'glass_l{i} = {p} | mat("vidro", color=(0.24, 0.30, 0.40))')
w(f'glass_pb = _g | intersect({lado(para_brisa, -0.6113, 0.6113)}) | mat("vidro", color=(0.24, 0.30, 0.40))')
w(f'glass_tr = _g | intersect({lado(vigia, -0.58, 0.58)}) | mat("vidro", color=(0.24, 0.30, 0.40))')

# --- faróis (seguem o bico arredondado) e luzes de neblina ---
w('lights_0 = _g | intersect(box(0.6013, 0.4170, 0.1201, at=[(2.1071, -0.5217, 0.6882), (2.1071, 0.5217, 0.6882)])) | mat("farol", color=(0.93, 0.95, 0.98))')
w('lights = cyl(0.045, 0.06, axis=x, segs=20, at=[(2.0, -0.60, 0.42), (2.0, 0.60, 0.42)]) | mat("farol", color=(0.93, 0.95, 0.98))')
w(f"""taillights = _g | intersect(box(0.6150, 0.5523, 0.3035, at=[(-1.9085, -0.6850, 0.8443), (-1.9176, 0.6874, 0.8407)]))
  | mat("lanterna", color=(0.85, 0.12, 0.10))""")

# --- frisos e pretos: grade, entrada de ar, faixa do para-choque, soleira, retrovisores, maçanetas ---
pretos = ["box(0.4137, 0.5813, 0.1113, at=(2.0071, 0, 0.6857))",              # grade
          "box(0.5037, 0.9613, 0.1093, at=(2.1171, 0, 0.4313))",              # entrada de ar
          "box(0.4137, 2.0, 0.0413, at=(-1.9071, 0, 0.5613))", "box(0.3137, 2.0, 0.0379, at=(2.0506, 0, 0.5526))",                ]  # faixa do para-choque traseiro
for i, bx in enumerate(pretos):
    w(f'trim_{i} = _g | intersect({bx}) | mat("preto", color=(0.14, 0.15, 0.18))')
w("""trim = box(1.70, 1.676, 0.04, at=(0.0, 0, 0.60))
  | add(box(0.13, 0.22, 0.085, at=[(0.64, -0.80, 1.02), (0.64, 0.80, 1.02)]) | bevel(vertical, 0.03))
  | add(box(0.11, 0.03, 0.025, at=[(-0.06, -0.835, 0.82), (-0.06, 0.835, 0.82), (-0.99, -0.835, 0.82), (-0.99, 0.835, 0.82)]))
  | mat("preto", color=(0.14, 0.15, 0.18))""")

# roda (na origem, eixo Y): pneu + aro de liga com 5 furos
w(f"""tire = pipe({WR}, 0.205, 0.19, segs=48, axis=y)
  | mat("pneu", color=(0.17, 0.18, 0.22))""")
holes = L3([(0.12 * math.cos(a), 0, 0.12 * math.sin(a)) for a in [k * 6.2832 / 5 + 0.3 for k in range(5)]])
w(f"""rim = cyl(0.205, 0.17, axis=y, segs=48)
  | cut(cyl(0.05, 0.4, axis=y, segs=20, at={holes}))
  | cut(cyl(0.16, 0.05, axis=y, segs=48, at=(0, -0.09, 0)))
  | add(cyl(0.045, 0.16, axis=y, segs=6))
  | mat("aro", color=(0.80, 0.82, 0.86), metallic=0.8)""")

open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "carro.sculta"), "w").write("\n".join(out))
print("ok", len(side), len(top), len(front))
