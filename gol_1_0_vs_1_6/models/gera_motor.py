#!/usr/bin/env python3
"""Gera models/motor4d.sculta: motor 4 cilindros em linha detalhado, peças separadas.

Eixos (Sculta, Z para cima): virabrequim ao longo de X, frente do corte em -Y.
As peças móveis (pistão, biela, virabrequim, comando) ficam na origem para animar.
"""
import math, os

CYL = [-0.18, -0.06, 0.06, 0.18]
BR, CR, L = 0.05, 0.04, 0.15
out = []
w = out.append
f = lambda v: f"{v:.4f}".rstrip("0").rstrip(".") if abs(v) > 1e-9 else "0"
P = lambda *v: "(" + ", ".join(f(x) for x in v) + ")"
LST = lambda pts: "[" + ", ".join(P(*p) for p in pts) + "]"

# ---------- bloco ----------
win_cut = "box(0.49, 0.12, 0.36, at=(0, -0.06, 0.14))"          # janela do corte (metade da frente)
w("_bores = cyl(%s, 0.40, segs=48, at=%s)" % (f(BR), LST([(x, 0, 0.2) for x in CYL])))
w("_crankbay = cyl(0.078, 0.52, axis=x, segs=48)")
w("_bulk = box(0.022, 0.20, 0.10, at=%s) | cut(cyl(0.024, 0.2, axis=x, segs=32, at=%s))" % (
    LST([(x, 0, 0.0) for x in (-0.24, -0.12, 0.0, 0.12, 0.24)]), LST([(x, 0, 0) for x in (-0.24, -0.12, 0.0, 0.12, 0.24)])))
w("""block = box(0.56, 0.20, 0.30, at=(0, 0, 0.18)) | bevel(vertical, 0.015, segs=2)
  | add(box(0.58, 0.23, 0.11, at=(0, 0, -0.005)) | bevel(vertical, 0.02, segs=2))
  | cut(_bores) | cut(_crankbay) | add(_bulk)
  | cut(%s)
  | add(box(0.012, 0.012, 0.25, at=%s))
  | add(box(0.03, 0.012, 0.012, at=%s))
  | mat("bloco", color=(0.16, 0.35, 0.85))""" % (
    win_cut,
    LST([(x, 0.106, 0.2) for x in (-0.15, -0.05, 0.05, 0.15)]),          # nervuras atrás
    LST([(0.286, y, z) for y in (-0.05, 0.05) for z in (0.08, 0.2, 0.3)])))  # ressaltos laterais
# parafusos do quadro do corte (frente)
bolts = [(x, -0.105, z) for x in (-0.265, 0.265) for z in (-0.03, 0.06, 0.15, 0.24)] + \
        [(x, -0.105, 0.322) for x in (-0.2, -0.1, 0.0, 0.1, 0.2)] + [(x, -0.118, -0.045) for x in (-0.2, -0.1, 0.0, 0.1, 0.2)]
w("bolts = cyl(0.007, 0.012, axis=y, segs=6, at=%s) | mat(\"parafuso\", color=(0.7, 0.72, 0.76))" % LST(bolts))

# camisas dos cilindros (meia-cana visível no corte)
w("""liners = pipe(0.054, %s, 0.29, segs=48, at=%s) | cut(box(0.6, 0.2, 0.4, at=(0, -0.1, 0.185)))
  | mat("camisa", color=(0.83, 0.85, 0.88))""" % (f(BR - 0.0005), LST([(x, 0, 0.185) for x in CYL])))

# ---------- cabeçote (cinza claro) ----------
w("""head = box(0.57, 0.21, 0.075, at=(0, 0, 0.3725)) | bevel(vertical, 0.012, segs=2)
  | cut(box(0.49, 0.12, 0.09, at=(0, -0.06, 0.385)))
  | mat("cabecote", color=(0.88, 0.89, 0.91))""")
# porta-comando com poços de vela e mancais
w("""camcarrier = box(0.55, 0.15, 0.05, at=(0, 0.02, 0.435)) | bevel(top_rim, 0.012, segs=2)
  | cut(box(0.47, 0.12, 0.06, at=(0, -0.07, 0.43)))
  | cut(cyl(0.017, 0.08, segs=24, at=%s))
  | add(pipe(0.024, 0.017, 0.012, segs=32, at=%s))
  | mat("porta", color=(0.88, 0.89, 0.91))""" % (
    LST([(x, 0.045, 0.45) for x in CYL]), LST([(x, 0.045, 0.466) for x in CYL])))
w("caps = box(0.026, 0.05, 0.018, at=%s) | bevel(top_rim, 0.006) | add(cyl(0.005, 0.012, segs=6, at=%s)) | mat(\"mancal\", color=(0.78, 0.8, 0.84))" % (
    LST([(x, -0.005, 0.437) for x in (-0.24, -0.12, 0.0, 0.12, 0.24)]),
    LST([(x, y, 0.449) for x in (-0.24, -0.12, 0.0, 0.12, 0.24) for y in (-0.022, 0.012)])))

# válvulas: haste, cabeça, mola (anéis), prato
vx = [(c + d) for c in CYL for d in (-0.022, 0.022)]
w("valvestem = cyl(0.0045, 0.085, segs=12, at=%s) | add(cone(0.0045, 0.019, 0.009, at=%s)) | mat(\"valvula\", color=(0.75, 0.77, 0.81))" % (
    LST([(x, -0.01, 0.38) for x in vx]), LST([(x, -0.01, 0.337) for x in vx])))
coils = [(x, -0.01, 0.366 + 0.0055 * i) for x in vx for i in range(7)]
w("springs = torus(0.0125, 0.0032, segs=16, at=%s) | mat(\"mola\", color=(0.45, 0.48, 0.54))" % LST(coils))
w("retainers = cyl(0.0145, 0.006, segs=20, at=%s) | mat(\"prato\", color=(0.82, 0.84, 0.87))" % LST([(x, -0.01, 0.408) for x in vx]))

# comando de válvulas (na origem do eixo; posição no render: z=0.425, y=-0.01)
lobes = []
for i, x in enumerate(vx):
    lobes.append((x, 0, 0))
w("_lobe = extrude2d(%s, -0.007, 0.007) | rot(0, 90, 0)" % LST(
    [(0.019 * math.cos(a) if math.cos(a) > 0 else 0.013 * math.cos(a), 0.013 * math.sin(a)) for a in [k * 2 * math.pi / 28 for k in range(28)]]))
w("cam = cyl(0.009, 0.56, axis=x, segs=24) | add(%s) | mat(\"comando\", color=(0.72, 0.75, 0.79))" %
  " | add(".join(f"_lobe | rot({(i * 90 + (j * 45)) % 360}, 0, 0) | move({f(x)}, 0, 0)" for i, c in enumerate(CYL) for j, x in enumerate((c - 0.022, c + 0.022))) + ")" * (len(vx) - 1))

# ---------- pistão, biela, virabrequim (na origem) ----------
w("""piston = cyl(0.047, 0.062, segs=48, at=(0, 0, 0.01))
  | cut(pipe(0.05, 0.0452, 0.0028, segs=48, at=[(0, 0, 0.03), (0, 0, 0.021), (0, 0, 0.013)]))
  | cut(cyl(0.03, 0.006, segs=32, at=(0, 0, 0.042)))
  | add(cyl(0.0105, 0.09, axis=x, segs=20))
  | mat("pistao", color=(0.89, 0.22, 0.17))""")
rod = [(0, -0.008), (L, -0.013), (L, 0.013), (0, 0.008)]
w("""rod = extrude2d(%s, -0.006, 0.006) | rot(0, 90, 0)
  | add(cyl(0.0155, 0.014, axis=x, segs=24))
  | add(cyl(0.027, 0.018, axis=x, segs=32, at=(0, 0, %s)))
  | add(cyl(0.004, 0.02, axis=y, segs=6, at=[(0, -0.02, %s), (0, 0.02, %s)]))
  | mat("biela", color=(0.62, 0.65, 0.70))""" % (LST(rod), f(-L), f(-L - 0.02), f(-L - 0.02)))

# braço do virabrequim: contrapeso (arco) + braço até o moente; perfil no plano XY, extrudado e girado p/ eixo X
web = []
for k in range(25):
    a = math.pi * 0.15 + (math.pi * 0.7) * k / 24          # arco do contrapeso (lado oposto ao moente)
    web.append((0.055 * math.cos(a + math.pi / 2) * -1, -0.055 * math.sin(a + math.pi / 2) * -1))
web = [(0.052 * math.sin(t), -0.052 * math.cos(t)) for t in [(-0.55 + 1.1 * k / 20) * math.pi / 2 * 1.6 for k in range(21)]]
web += [(0.017, CR), (0.0, CR + 0.02), (-0.017, CR)]
w("_web = extrude2d(%s, -0.0075, 0.0075) | rot(0, 90, 0) | rot(0, 0, 0)" % LST(web))
parts = ["cyl(0.019, 0.70, axis=x, segs=32, at=(-0.03, 0, 0))"]
for c, ph in zip(CYL, (0, 180, 180, 0)):
    for d in (-0.029, 0.029):
        parts.append(f"(_web | rot({ph + 90}, 0, 0) | move({f(c + d)}, 0, 0))")
    zz = CR if ph == 0 else -CR
    parts.append(f"cyl(0.017, 0.05, axis=x, segs=24, at=(%s, 0, %s))" % (f(c), f(zz)))
w("crank = " + parts[0] + "".join(f"\n  | add({p})" for p in parts[1:]) + "\n  | mat(\"virabrequim\", color=(0.7, 0.73, 0.78))")

# ---------- distribuição, polias, volante ----------
w("camgear = gear(44, module=0.003, h=0.016, bore=0.01) | cut(cyl(0.016, 0.05, segs=24, at=[(0.033,0,0),(-0.033,0,0),(0,0.033,0),(0,-0.033,0)])) | rot(0, 90, 0) | mat(\"engrenagem\", color=(0.66, 0.69, 0.74))")
w("crankgear = gear(22, module=0.003, h=0.016, bore=0.01) | rot(0, 90, 0) | mat(\"engrenagem2\", color=(0.66, 0.69, 0.74))")
w("""pulley = cyl(0.056, 0.03, axis=x, segs=48)
  | cut(pipe(0.06, 0.05, 0.0045, axis=x, segs=48, at=[(-0.008, 0, 0), (0, 0, 0), (0.008, 0, 0)]))
  | cut(cyl(0.008, 0.05, axis=x, segs=16, at=[(0, 0.028, 0), (0, -0.028, 0), (0, 0, 0.028), (0, 0, -0.028)]))
  | mat("polia", color=(0.6, 0.63, 0.68))""")
w("tensioner = cyl(0.022, 0.02, axis=x, segs=32) | add(cyl(0.008, 0.026, axis=x, segs=16)) | mat(\"tensor\", color=(0.75, 0.77, 0.8))")
w("flywheel = gear(110, module=0.0024, h=0.022, bore=0.025) | cut(cyl(0.012, 0.05, segs=20, at=%s)) | rot(0, 90, 0) | mat(\"volante\", color=(0.66, 0.69, 0.74))" %
  LST([(0.07 * math.cos(a), 0.07 * math.sin(a), 0) for a in [k * math.pi / 3 for k in range(6)]]))

# correia dentada: laço em volta da engrenagem do comando (z=0.425) e do virabrequim (z=0)
def belt(c1, r1, c2, r2, tens):
    pts = []
    for k in range(25):                                    # meia volta em cima
        a = math.pi * k / 24
        pts.append((c1[0] + r1 * math.cos(a), c1[1] + r1 * math.sin(a)))
    pts.append(tens)
    for k in range(25):                                    # meia volta embaixo
        a = math.pi + math.pi * k / 24
        pts.append((c2[0] + r2 * math.cos(a), c2[1] + r2 * math.sin(a)))
    pts.append(pts[0])
    return pts
bp = belt((0, 0.425), 0.071, (0, 0.0), 0.040, (-0.085, 0.2))
bp = bp[::-1]
w("belt = tube(%s, r=0.006) | mat(\"correia\", color=(0.22, 0.24, 0.3))" % LST([(-0.335, y, z) for y, z in bp]))

# frente da distribuição (placa azul atrás das engrenagens) e cárter
w("""frontplate = extrude2d(%s, -0.012, 0.012) | rot(0, 90, 0) | move(-0.302, 0, 0)
  | mat("placa", color=(0.16, 0.35, 0.85))""" % LST([(-z, y) for y, z in
    [(-0.11, -0.06), (0.11, -0.06), (0.12, 0.3), (0.09, 0.47), (-0.09, 0.47), (-0.12, 0.3)]]))
w("""pan = loft([(-0.06, [(-0.27,-0.105), (0.27,-0.105), (0.27,0.105), (-0.27,0.105)]), (-0.19, [(-0.235,-0.085), (0.235,-0.085), (0.235,0.085), (-0.235,0.085)])])
  | add(box(0.012, 0.012, 0.10, at=%s))
  | add(cyl(0.012, 0.016, axis=y, segs=6, at=(0.12, -0.1, -0.16)))
  | add(box(0.59, 0.24, 0.012, at=(0, 0, -0.064)) | bevel(vertical, 0.02))
  | mat("carter", color=(0.16, 0.35, 0.85))""" % LST([(x, -0.098, -0.125) for x in (-0.18, -0.06, 0.06, 0.18)]))

open(os.path.join(os.path.dirname(__file__), "motor4d.sculta"), "w").write("\n\n".join(out) + "\n")
print("ok", len(out), "blocos")
