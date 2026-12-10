#!/usr/bin/env python3
"""Gera models/rally.sculta: sedã de rally genérico (sem marca), com aerofólio e pintura em blocos.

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

AX = 1.30           # meio entre-eixos (2,60 m)
WR = 0.31           # raio do pneu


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


def grow(pts, d):
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    return [(x + (x - cx) / (((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 or 1) * d, y + (y - cy) / (((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 or 1) * d) for x, y in pts]

def lado(pts, y0, y1):
    return f"(extrude2d({L(pts)}, {f(-y1)}, {f(-y0)}) | rot(90, 0, 0))"

def interp(tab, x):
    for (x0, y0), (x1, y1) in zip(tab, tab[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / ((x1 - x0) or 1)
    return tab[0][1] if x < tab[0][0] else tab[-1][1]

XR, XF = -2.12, 2.24
# sedã: porta-malas alto e curto, vigia inclinada, teto, para-brisa, capô longo
TOPO = chain(spline([(XR, 0.60), (-2.115, 0.78), (-2.10, 0.92), (-2.06, 1.005), (-1.95, 1.04), (-1.62, 1.055)], 8),
             spline([(-1.62, 1.055), (-1.45, 1.15), (-1.28, 1.29), (-1.12, 1.375), (-0.90, 1.415), (-0.40, 1.43), (0.10, 1.425), (0.32, 1.40)], 10),
             [(0.32, 1.40), (0.98, 0.975)],
             spline([(0.98, 0.975), (1.15, 0.945), (1.60, 0.88), (1.95, 0.81), (2.12, 0.75), (2.21, 0.66), (XF, 0.55)], 10))
BASE = spline([(XR, 0.42), (-2.10, 0.32), (-2.02, 0.26), (-1.85, 0.235), (1.95, 0.235), (2.15, 0.27),
               (2.22, 0.33), (XF, 0.40)], 10)
# para-lamas alargados: largura cresce sobre os eixos
def bulge(x):
    return 0.035 * (math.exp(-((x - AX) / 0.42) ** 2) + math.exp(-((x + AX) / 0.42) ** 2))
LARG0 = spline([(XR, 0.52), (-2.11, 0.64), (-2.07, 0.74), (-1.97, 0.80), (-1.75, 0.83), (0.0, 0.84),
                (1.60, 0.835), (1.92, 0.80), (2.10, 0.74), (2.19, 0.64), (2.23, 0.54), (XF, 0.46)], 10)
belt = lambda x: 0.99 + 0.02 * min(1, max(0, (0.90 - x) / 2.5))

def bez(p0, p1, p2, p3, n):
    return [tuple((1 - t) ** 3 * p0[j] + 3 * (1 - t) ** 2 * t * p1[j] + 3 * (1 - t) * t * t * p2[j] + t ** 3 * p3[j] for j in range(2))
            for t in [k / n for k in range(n + 1)]]

def secao(x, d=0.0):
    zt, zb = interp(TOPO, x) + d, interp(BASE, x) - d
    wd = interp(LARG0, x) + d
    h = zt - zb
    zs = min(belt(x), zt - max(0.08, 0.35 * h))
    g = min(1, max(0, (zt - belt(x)) / 0.40))
    rb = min(0.08, 0.3 * h)
    wr = 0.52 + d
    bg = bulge(x)
    half = [(0, zb)] + [(wd * 0.92 * k / 9, zb) for k in range(1, 10)]
    half += bez((wd * 0.92, zb), (wd, zb), (wd, zb), (wd, zb + rb), 5)[1:]
    zm = zb + rb
    for k in range(1, 17):
        z = zm + (zs - zm) * k / 16; u = max(0, (z - 0.55) / max(0.01, zs - 0.55))
        fb = bg * max(0, 1 - abs(z - 0.62) / 0.40)          # alargamento na altura da roda
        half.append((wd + fb - 0.03 * u * u, z))
    ws = half[-1][0]
    we = wr + (1 - g) * (ws * 0.70 - wr)
    c1 = (ws - 0.05 * g, zs + 0.72 * (zt - zs)); c2 = (we + 0.12 * (0.4 + 0.6 * g), zt)
    half += bez((ws, zs), c1, c2, (we, zt), 24)[1:]
    half += [(we * (1 - k / 10), zt) for k in range(1, 11)]
    full = half + [(-y, z) for y, z in reversed(half[1:-1])]
    return [(-z, y) for y, z in full]

def corpo(nome, d):
    xs = [XR + (XF - XR) * (0.5 - 0.5 * math.cos(math.pi * k / 76)) for k in range(77)]
    return f"{nome} = loft([" + ", ".join("(%s, %s)" % (f(x), L(secao(x, d))) for x in xs) + "], segs=128) | rot(0, 90, 0)"

out = []; w = out.append
w(corpo("_b", 0.0)); w(corpo("_g", 0.012))
arches = L3([(AX, 0, 0.3137), (-AX, 0, 0.3137)])
def sulco(sx, sz, x, z):
    return f"box({f(sx)}, 0.30, {f(sz)}, at=[({f(x)}, -0.88, {f(z)}), ({f(x)}, 0.88, {f(z)})])"
grooves = " | add(".join([sulco(0.008, 0.60, 0.8941, 0.67), sulco(0.008, 0.64, -0.2542, 0.67), sulco(0.008, 0.60, -1.1695, 0.70)]) + ")" * 2
w(f"""body = _b
  | cut(cyl(0.3913, 2.2, axis=y, segs=45, at={arches}))
  | mat("lataria", color=(0.86, 0.12, 0.10))""")

# vidros laterais em painéis
YG = 0.6513
def z_lim(x):
    za = 0.99 + (0.89 - x) / (0.89 - 0.33) * (1.37 - 0.99)
    zc = 1.05 + (x + 1.40) / (1.40 - 1.02) * (1.37 - 1.05)
    return min(za, zc)

def faixa(x, lado_y):
    meia = [(y, z) for u, y in secao(x, 0.014) for z in [-u] if y >= 0][:65]
    zlo = belt(x) + 0.012
    ztop = max(z for y, z in meia if y >= YG)
    zhi = max(zlo + 0.004, min(ztop, z_lim(x)))
    def y_em(z):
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
        partes.append("(loft([" + ", ".join("(%s, %s)" % (f(x), L(faixa(x, ly))) for x in xs) + "], segs=24) | rot(0, 90, 0))")
    return partes[0] + " | add(" + partes[1] + ")"

for i, p in enumerate([painel(-0.15, 0.87), painel(-1.33, -0.29)]):
    w(f'glass_l{i} = {p} | mat("vidro", color=(0.20, 0.24, 0.32))')
para_brisa = [(0.35, 1.52), (1.30, 1.52), (1.30, 0.97), (0.97, 0.97), (0.31, 1.413)]
vigia = [(-2.4, 1.0813), (-1.58, 1.0813), (-1.45, 1.17), (-1.30, 1.29), (-1.17, 1.37), (-1.17, 1.55), (-2.4, 1.55)]
w(f'glass_pb = _g | intersect({lado(para_brisa, -0.6213, 0.6213)}) | mat("vidro", color=(0.20, 0.24, 0.32))')
w(f'glass_tr = _g | intersect({lado(vigia, -0.6013, 0.6013)}) | mat("vidro", color=(0.20, 0.24, 0.32))')

# pintura de rally: faixa branca baixa e blocos branco/cinza nas portas (formas abstratas, sem texto)
w('livery_0 = _g | intersect(box(3.2936, 2.1333, 0.1592, at=(0.05, 0, 0.5544))) | mat("branco", color=(0.9365, 0.9607, 0.9783))')
w('livery_1 = _g | intersect(box(0.7485, 2.2054, 0.3126, at=(0.3316, 0, 0.7784))) | mat("branco", color=(0.9542, 0.9479, 0.9591))')
w('livery_2 = _g | intersect(box(0.6213, 2.2, 0.2213, at=(-0.73, 0, 0.7307))) | mat("cinza", color=(0.72, 0.74, 0.78))')
w('livery_3 = _g | intersect(box(0.4613, 2.2, 0.1713, at=(-1.68, 0, 0.7107))) | mat("branco", color=(0.95, 0.95, 0.96))')

w('lights_0 = _g | intersect(box(0.6013, 0.4370, 0.1101, at=[(2.3271, -0.5517, 0.6782), (2.3271, 0.5517, 0.6782)])) | mat("farol", color=(0.93, 0.95, 0.98))')
w('lights = cyl(0.06, 0.06, axis=x, segs=20, at=[(2.24, -0.55, 0.40), (2.24, 0.55, 0.40)]) | mat("farol", color=(0.97, 0.95, 0.80))')
w('taillights = _g | intersect(box(0.6150, 0.5523, 0.1435, at=[(-2.1885, -0.6850, 0.9043), (-2.1976, 0.6874, 0.9007)])) | mat("lanterna", color=(0.70, 0.06, 0.06))')
pretos = ["box(0.4137, 0.6813, 0.1013, at=(2.2271, 0, 0.6657))",
          "box(0.5037, 1.0613, 0.1293, at=(2.3371, 0, 0.4213))",
          "box(0.4137, 2.1, 0.0767, at=(-2.1871, 0, 0.4183))"]
for i, bx in enumerate(pretos):
    w(f'trim_{i} = _g | intersect({bx}) | mat("preto", color=(0.12, 0.13, 0.15))')
# aerofólio, entrada de ar no capô, retrovisores, para-barros
w("""asa = box(0.30, 1.56, 0.035, at=(-1.93, 0, 1.30))
  | add(box(0.34, 0.02, 0.16, at=[(-1.92, -0.79, 1.27), (-1.92, 0.79, 1.27)]))
  | add(box(0.07, 0.04, 0.27, at=[(-1.90, -0.55, 1.16), (-1.90, 0.55, 1.16)]))
  | mat("lataria", color=(0.86, 0.12, 0.10))""")
w("""trim = box(0.34, 0.24, 0.05, at=(1.55, 0, 0.885))
  | add(box(0.13, 0.22, 0.085, at=[(0.70, -0.84, 1.03), (0.70, 0.84, 1.03)]) | bevel(vertical, 0.03))
  | add(box(0.11, 0.03, 0.025, at=[(-0.02, -0.875, 0.84), (-0.02, 0.875, 0.84), (-0.93, -0.875, 0.84), (-0.93, 0.875, 0.84)]))
  | add(box(0.02, 0.22, 0.24, at=[(-AXF, -0.72, 0.17), (-AXF, 0.72, 0.17), (AXR, -0.72, 0.17), (AXR, 0.72, 0.17)]))
  | mat("preto", color=(0.12, 0.13, 0.15))""".replace("-AXF", f(-AX - 0.44)).replace("AXR", f(AX - 0.46)))
w(f"""tire = pipe({WR}, 0.215, 0.21, segs=48, axis=y)
  | mat("pneu", color=(0.13, 0.14, 0.17))""")
spokes = " | add(".join(f"box(0.035, 0.05, 0.17, at=(0, -0.06, 0)) | move(0, 0, 0.09) | rot(0, {k*36}, 0)" for k in range(10)) + ")" * 9
w(f"""rim = pipe(0.215, 0.18, 0.19, axis=y, segs=48)
  | add(cyl(0.05, 0.16, axis=y, segs=16))
  | add({spokes})
  | mat("aro", color=(0.92, 0.93, 0.95))""")
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "rally.sculta"), "w").write("\n".join(out))
print("ok")
