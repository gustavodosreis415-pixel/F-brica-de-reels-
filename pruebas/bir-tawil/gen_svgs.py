"""Ilustraciones SVG del video de prueba Bir Tawil (estilo editorial vectorial 2.5D)."""
import math
import os
import random

W, H = 1080, 1920
os.makedirs("svg", exist_ok=True)


def svg(nombre, cuerpo, defs=""):
    with open(f"svg/{nombre}.svg", "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
                f'<defs>{defs}</defs>{cuerpo}</svg>')


def grad(id_, paradas, x2=0, y2=1):
    s = "".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in paradas)
    return f'<linearGradient id="{id_}" x1="0" y1="0" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def rgrad(id_, paradas, cx=0.5, cy=0.5, r=0.5):
    s = "".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in paradas)
    return f'<radialGradient id="{id_}" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'


def duna(y0, amp, ondas, fase, abajo=H, n=160, x0=-40, x1=W + 40):
    pts = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        y = y0
        for k, (a, f) in enumerate(ondas):
            y += amp * a * math.sin(x / W * math.pi * f + fase * (k + 1))
        pts.append((x, y))
    d = f"M{x0},{abajo} " + " ".join(f"L{x:.1f},{y:.1f}" for x, y in pts) + f" L{x1},{abajo} Z"
    return d, pts


def ondulas(pts, n, sep, color, op, ancho=3, rnd=None):
    """líneas de viento sobre la arena, siguiendo la cresta."""
    rnd = rnd or random.Random(3)
    out = []
    for j in range(1, n + 1):
        off = j * sep
        segs = []
        i = rnd.randint(0, 20)
        while i < len(pts) - 8:
            largo = rnd.randint(6, 18)
            tramo = pts[i:i + largo]
            dd = "M" + " L".join(f"{x:.1f},{y + off + 6 * math.sin(x / 37 + j):.1f}" for x, y in tramo)
            segs.append(f'<path d="{dd}" fill="none" stroke="{color}" stroke-opacity="{op}" stroke-width="{ancho}" stroke-linecap="round"/>')
            i += largo + rnd.randint(4, 14)
        out += segs
    return "".join(out)


def ruido_puntos(n, y0, y1, color, op, r=(1, 2.5), semilla=1):
    rnd = random.Random(semilla)
    return "".join(f'<circle cx="{rnd.uniform(0, W):.0f}" cy="{rnd.uniform(y0, y1):.0f}" r="{rnd.uniform(*r):.1f}" '
                   f'fill="{color}" fill-opacity="{op}"/>' for _ in range(n))


# ------------------------------------------------------------------ A: desierto vacío
defs = grad("cieloA", [(0, "#7FB3D5", 1), (0.55, "#F3D9A4", 1), (1, "#F6C98A", 1)]) + \
    rgrad("solA", [(0, "#FFF8E1", 1), (0.25, "#FFE6A8", 0.9), (1, "#FFE6A8", 0)]) + \
    grad("lejA", [(0, "#E8BE84", 1), (1, "#D9A867", 1)]) + \
    grad("medA", [(0, "#E3AE6B", 1), (1, "#C98F4E", 1)])
d1, _ = duna(1020, 60, [(1, 1.3), (0.4, 3.1)], 0.6)
d2, p2 = duna(1180, 90, [(1, 0.9), (0.3, 2.7)], 2.1)
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#cieloA)"/>
<circle cx="760" cy="880" r="420" fill="url(#solA)"/><circle cx="760" cy="880" r="70" fill="#FFF6DA"/>
<path d="{d1}" fill="url(#lejA)" opacity="0.85"/>
<path d="{d2}" fill="url(#medA)"/>
{ondulas(p2, 6, 38, "#B07A3E", 0.35)}
<path d="M0,1300 C 200,1240 420,1290 640,1250 C 820,1220 960,1250 1080,1230 L1080,1920 L0,1920 Z" fill="#B9844A" opacity="0.25"/>'''
svg("A_fondo", cuerpo, defs)

defs = grad("cercaA", [(0, "#E6B676", 1), (0.5, "#CF9655", 1), (1, "#A8723A", 1)]) + \
    grad("sombraA", [(0, "#8E5E2E", 0.55), (1, "#8E5E2E", 0)], x2=1, y2=0)
d3, p3 = duna(1480, 120, [(1, 0.7), (0.35, 2.2)], 4.0)
rocas = ""
for x, y, s in ((170, 1640, 1.0), (300, 1700, 0.6), (880, 1760, 1.3)):
    rocas += (f'<g transform="translate({x},{y}) scale({s})"><ellipse cx="0" cy="40" rx="95" ry="18" fill="#6E4A27" opacity="0.35"/>'
              f'<path d="M-80,40 C-75,-10 -30,-45 10,-40 C55,-35 85,0 80,40 Z" fill="#7A5634"/>'
              f'<path d="M-80,40 C-75,-10 -30,-45 10,-40 C-10,-10 -20,15 -15,40 Z" fill="#94693F"/></g>')
cuerpo = f'''<path d="{d3}" fill="url(#cercaA)"/>
<path d="M0,1560 C 300,1500 500,1650 1080,1540 L1080,1920 L0,1920 Z" fill="url(#sombraA)"/>
{ondulas(p3, 9, 34, "#8E5E2E", 0.3, 4, random.Random(9))}
{ruido_puntos(500, 1520, 1920, "#7A5634", 0.25, semilla=4)}
{rocas}'''
svg("A_frente", cuerpo, defs)

# ------------------------------------------------------------------ C: mapa antiguo en la mesa
defs = grad("mesa", [(0, "#5B3A22", 1), (1, "#3B2414", 1)]) + \
    rgrad("viñeta", [(0, "#000", 0), (0.75, "#000", 0), (1, "#000", 0.45)], r=0.8) + \
    grad("perg", [(0, "#F2E3BF", 1), (1, "#E2CB98", 1)])
vetas = "".join(f'<path d="M0,{y} C 300,{y + 18} 700,{y - 14} 1080,{y + 6}" stroke="#2E1B0E" stroke-opacity="0.35" stroke-width="3" fill="none"/>'
                for y in range(60, 1920, 70))
# costa estilizada del Mar Rojo y el Nilo (dibujo antiguo, no exacto)
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#mesa)"/>{vetas}
<g transform="rotate(-4 540 960)">
<rect x="120" y="420" width="840" height="1080" rx="10" fill="#1E120A" opacity="0.4" transform="translate(18,24)"/>
<rect x="120" y="420" width="840" height="1080" rx="10" fill="url(#perg)"/>
<rect x="150" y="450" width="780" height="1020" fill="none" stroke="#8A6A3A" stroke-width="3"/>
<path d="M760,450 C 740,620 790,760 820,900 C 850,1040 880,1180 930,1330" fill="none" stroke="#6E8FA3" stroke-width="10" opacity="0.7"/>
<path d="M780,450 C 765,620 810,760 840,900 C 870,1040 900,1180 930,1300 L930,450 Z" fill="#9DB8C4" opacity="0.45"/>
<path d="M430,450 C 450,560 420,650 470,760 C 520,870 480,980 520,1100 C 560,1220 520,1350 560,1470" fill="none" stroke="#5F87A0" stroke-width="7"/>
<line x1="150" y1="980" x2="930" y2="980" stroke="#B0302A" stroke-width="7"/>
<path d="M150,980 L 560,980 L 575,1040 L 680,1045 L 690,980 L 720,980 L 760,860 L 845,850" fill="none" stroke="#1F4E79" stroke-width="7" stroke-dasharray="22 14"/>
<text x="540" y="540" font-family="DejaVu Serif" font-size="46" fill="#5B4423" text-anchor="middle" opacity="0.8">EGYPT · SOUDAN</text>
<text x="200" y="965" font-family="DejaVu Serif" font-size="30" fill="#B0302A">1899</text>
<text x="200" y="1040" font-family="DejaVu Serif" font-size="30" fill="#1F4E79">1902</text>
</g>
<g transform="translate(150,1560) rotate(-8)"><rect x="0" y="0" width="760" height="70" rx="6" fill="#C9A26B"/>
{"".join(f'<line x1="{20 + i * 24}" y1="0" x2="{20 + i * 24}" y2="{28 if i % 5 else 44}" stroke="#5B3A22" stroke-width="3"/>' for i in range(31))}</g>
<g transform="translate(860,300)"><ellipse cx="0" cy="120" rx="80" ry="22" fill="#000" opacity="0.35"/>
<path d="M-60,0 L60,0 L70,110 L-70,110 Z" fill="#1C2A3A"/><rect x="-30" y="-40" width="60" height="45" fill="#2C3E50"/></g>
<rect width="{W}" height="{H}" fill="url(#viñeta)"/>'''
svg("C", cuerpo, defs)

# ------------------------------------------------------------------ D: regla y pluma trazando la línea recta
defs = grad("perg2", [(0, "#F4E6C4", 1), (1, "#E5CF9E", 1)]) + rgrad("viñeta2", [(0, "#000", 0), (0.75, "#000", 0), (1, "#3A2410", 0.4)], r=0.8)
fibras = ruido_puntos(900, 0, H, "#B89660", 0.18, r=(1, 3), semilla=7)
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#perg2)"/>{fibras}
<path d="M0,1250 C 200,1200 300,1320 420,1290 C 560,1250 640,1380 800,1330 C 900,1300 1000,1350 1080,1320" fill="none" stroke="#9C8257" stroke-width="5" opacity="0.5"/>
<line x1="0" y1="1000" x2="610" y2="1000" stroke="#B0302A" stroke-width="12" stroke-linecap="round"/>
<g><rect x="-20" y="1018" width="1140" height="150" fill="#2B1A0C" opacity="0.25" transform="translate(10,16)"/>
<rect x="-20" y="1012" width="1140" height="150" fill="#D8B47A"/><rect x="-20" y="1012" width="1140" height="18" fill="#E8C994"/>
{"".join(f'<line x1="{i * 36}" y1="1012" x2="{i * 36}" y2="{1060 if i % 5 else 1090}" stroke="#5B3A22" stroke-width="4"/>' for i in range(31))}
<text x="540" y="1135" font-family="DejaVu Sans" font-size="34" fill="#5B3A22" text-anchor="middle" opacity="0.7">22° N</text></g>
<g transform="translate(612,996) rotate(-38)">
<path d="M0,0 L34,-14 L520,-14 L540,0 L520,14 L34,14 Z" fill="#1B1B22"/>
<path d="M0,0 L34,-14 L34,14 Z" fill="#C9A227"/><rect x="200" y="-16" width="40" height="32" fill="#C9A227"/>
<path d="M40,-10 L500,-10" stroke="#4A4A58" stroke-width="4"/></g>
<circle cx="612" cy="1000" r="10" fill="#8E1E1A"/>
<rect width="{W}" height="{H}" fill="url(#viñeta2)"/>'''
svg("D", cuerpo, defs)


# ------------------------------------------------------------------ E: campamento de pastores al atardecer
def camello(x, y, s, color, flip=False):
    t = f"translate({x},{y}) scale({-s if flip else s},{s})"
    return (f'<g transform="{t}" fill="{color}">'
            '<path d="M-90,-60 C-95,-110 -60,-150 -20,-150 C0,-190 50,-190 60,-145 C85,-140 95,-110 92,-70 '
            'C92,-55 80,-45 70,-45 L-75,-45 C-85,-45 -90,-52 -90,-60 Z"/>'          # cuerpo y joroba
            '<path d="M80,-110 C110,-120 125,-160 128,-200 L150,-205 C150,-160 140,-110 100,-75 Z"/>'  # cuello
            '<path d="M125,-210 C140,-225 175,-222 185,-208 C180,-196 160,-192 140,-195 Z"/>'          # cabeza
            '<rect x="-80" y="-50" width="12" height="100" rx="5"/><rect x="-55" y="-50" width="12" height="100" rx="5"/>'
            '<rect x="50" y="-50" width="12" height="100" rx="5"/><rect x="72" y="-50" width="12" height="100" rx="5"/>'
            '<path d="M-90,-80 C-110,-70 -112,-40 -104,-20" stroke="' + color + '" stroke-width="6" fill="none"/></g>')


def persona(x, y, s, color):
    # adulto con túnica y turbante, silueta proporcionada
    return (f'<g transform="translate({x},{y}) scale({s})" fill="{color}">'
            '<circle cx="0" cy="-168" r="17"/><path d="M-19,-176 C-18,-198 18,-198 19,-176 Z"/>'
            '<path d="M-10,-152 L10,-152 L14,-140 L-14,-140 Z"/>'
            '<path d="M-30,-140 C-36,-100 -40,-40 -36,0 L36,0 C40,-40 36,-100 30,-140 Z"/>'
            '<path d="M-30,-136 C-44,-110 -48,-80 -44,-60 L-36,-60 C-38,-84 -32,-110 -24,-126 Z"/>'
            '<path d="M30,-136 C44,-110 50,-84 46,-62 L38,-62 C38,-86 32,-110 24,-126 Z"/>'
            '<rect x="-16" y="0" width="10" height="22"/><rect x="6" y="0" width="10" height="22"/></g>')


defs = grad("cieloE", [(0, "#2E2350", 1), (0.45, "#8E4A6B", 1), (0.75, "#E9875A", 1), (1, "#F6C177", 1)]) + \
    rgrad("solE", [(0, "#FFE3A3", 1), (0.3, "#FFC07A", 0.7), (1, "#FFC07A", 0)])
mont = "M-20,1180 L120,1080 L230,1130 L360,1010 L470,1100 L600,1040 L720,1120 L860,1000 L980,1090 L1100,1050 L1100,1300 L-20,1300 Z"
d1, _ = duna(1240, 40, [(1, 1.1), (0.4, 3.0)], 1.2)
estrellas = ruido_puntos(80, 0, 600, "#FFFFFF", 0.7, r=(1, 2.2), semilla=11)
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#cieloE)"/>{estrellas}
<circle cx="300" cy="1140" r="360" fill="url(#solE)"/><circle cx="300" cy="1150" r="60" fill="#FFE9B8"/>
<path d="{mont}" fill="#6B3A4E" opacity="0.8"/>
<path d="{d1}" fill="#9A5A4A"/>'''
svg("E_fondo", cuerpo, defs)
d2, p2 = duna(1420, 60, [(1, 0.8), (0.3, 2.4)], 2.5)
tiendas = ""
for x, y, s in ((520, 1440, 1.0), (760, 1460, 1.25)):
    tiendas += (f'<g transform="translate({x},{y}) scale({s})"><path d="M-130,0 C-100,-60 -40,-110 0,-115 C40,-110 100,-60 130,0 Z" fill="#3A2230"/>'
                f'<path d="M-30,0 L0,-70 L30,0 Z" fill="#F0A35E" opacity="0.85"/><line x1="0" y1="-115" x2="0" y2="-150" stroke="#3A2230" stroke-width="6"/></g>')
cuerpo = f'''<path d="{d2}" fill="#5E3440"/>
{ondulas(p2, 6, 40, "#3E2030", 0.35, 4)}
{tiendas}
{camello(250, 1520, 1.15, "#2A1622")}{camello(960, 1560, 0.95, "#2A1622", flip=True)}
{persona(640, 1500, 1.05, "#2A1622")}{persona(690, 1505, 0.95, "#2A1622")}
<path d="M0,1700 C 300,1650 700,1720 1080,1660 L1080,1920 L0,1920 Z" fill="#3E2030"/>'''
svg("E_frente", cuerpo, defs)

# ------------------------------------------------------------------ F: costa del Mar Rojo (Hala'ib)
defs = grad("cieloF", [(0, "#4A90C2", 1), (1, "#CFE6F2", 1)]) + grad("marF", [(0, "#1FA2A8", 1), (1, "#0B5E7A", 1)]) + \
    grad("montF", [(0, "#B88A62", 1), (1, "#8C6040", 1)])
olas = "".join(f'<path d="M{x},{y} q 20,-8 40,0" stroke="#E8FBFF" stroke-width="3" fill="none" opacity="0.6"/>'
               for x, y in ((random.Random(i).uniform(500, 1060), random.Random(i + 99).uniform(1050, 1900)) for i in range(70)))
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#cieloF)"/>
<path d="M-20,900 L90,720 L200,800 L330,620 L450,760 L560,680 L640,820 L640,1000 L-20,1000 Z" fill="#A88B78" opacity="0.6"/>
<path d="M-20,1000 L60,860 L180,930 L300,780 L420,900 L520,840 L600,960 L600,1100 L-20,1100 Z" fill="url(#montF)"/>
<rect x="0" y="960" width="{W}" height="960" fill="url(#marF)"/>
<path d="M-20,960 L640,960 C 600,1100 520,1250 560,1400 C 600,1560 470,1720 420,1940 L-20,1940 Z" fill="#E4C99A"/>
<path d="M640,960 C 600,1100 520,1250 560,1400 C 600,1560 470,1720 420,1940" fill="none" stroke="#9BE7E4" stroke-width="22" opacity="0.7"/>
<path d="M640,960 C 600,1100 520,1250 560,1400 C 600,1560 470,1720 420,1940" fill="none" stroke="#FFFFFF" stroke-width="6" opacity="0.8"/>
{olas}
{ruido_puntos(300, 1000, 1920, "#B9925E", 0.35, semilla=21)}
<g transform="translate(250,1350)"><rect x="-70" y="-60" width="140" height="60" fill="#F3EDE2"/><path d="M-80,-60 L80,-60 L70,-75 L-70,-75 Z" fill="#C9B8A0"/>
<rect x="-20" y="-40" width="18" height="40" fill="#6E5A45"/><rect x="20" y="-48" width="26" height="20" fill="#7FA9C9"/></g>
<g transform="translate(900,1500) rotate(-8)"><path d="M-90,0 L90,0 L60,30 L-70,30 Z" fill="#F4F1EA"/><rect x="-20" y="-40" width="50" height="40" fill="#E05A3A"/></g>'''
svg("F", cuerpo, defs)

# ------------------------------------------------------------------ G: 4x4 cruzando dunas (2014)
defs = grad("cieloG", [(0, "#5DA3D9", 1), (1, "#F2DFB5", 1)]) + grad("dunaG", [(0, "#E8B874", 1), (1, "#C28447", 1)])
d1, _ = duna(1150, 70, [(1, 1.0), (0.3, 2.8)], 0.3)
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#cieloG)"/>
<path d="{d1}" fill="#E2BB85" opacity="0.8"/>'''
svg("G_fondo", cuerpo, defs)
d2, p2 = duna(1430, 40, [(1, 0.6)], 1.7)
auto = '''<g transform="translate(560,1385) scale(1.4)">
<ellipse cx="0" cy="62" rx="250" ry="22" fill="#7A4E25" opacity="0.4"/>
<path d="M-235,20 C-235,-10 -225,-30 -200,-36 L-120,-44 C-90,-95 -60,-112 0,-114 L110,-114 C150,-112 170,-95 185,-60 L215,-48 C238,-40 245,-20 245,10 L245,30 L-235,30 Z" fill="#E9E4DA"/>
<path d="M-95,-48 C-72,-90 -50,-100 -8,-100 L-8,-48 Z" fill="#2B3A4A"/>
<path d="M8,-100 L100,-100 C130,-100 150,-88 162,-52 L8,-48 Z" fill="#2B3A4A"/>
<rect x="-60" y="-128" width="200" height="12" rx="5" fill="#4A4A4A"/>
<path d="M-235,0 L245,0" stroke="#B9B3A6" stroke-width="5"/>
<circle cx="-140" cy="32" r="44" fill="#1E1E1E"/><circle cx="-140" cy="32" r="20" fill="#8C8C8C"/>
<circle cx="150" cy="32" r="44" fill="#1E1E1E"/><circle cx="150" cy="32" r="20" fill="#8C8C8C"/>
<rect x="225" y="-20" width="22" height="14" rx="4" fill="#FFE9A8"/></g>'''
polvo = "".join(f'<circle cx="{c[0]}" cy="{c[1]}" r="{c[2]}" fill="#E9C996" opacity="{c[3]}"/>' for c in
                ((290, 1420, 70, 0.55), (200, 1390, 90, 0.4), (110, 1360, 110, 0.3), (20, 1330, 130, 0.2), (330, 1450, 45, 0.6)))
cuerpo = f'''<path d="{d2}" fill="url(#dunaG)"/>{ondulas(p2, 10, 36, "#9A6431", 0.3, 4)}
<path d="M0,1460 C 200,1452 380,1462 560,1458" stroke="#B07A40" stroke-width="10" fill="none" opacity="0.6"/>
{polvo}{auto}'''
svg("G_frente", cuerpo, defs)

# ------------------------------------------------------------------ H: bandera clavada en la duna
defs = grad("cieloH", [(0, "#3F6FA8", 1), (0.6, "#E6A770", 1), (1, "#F3C98B", 1)]) + grad("dunaH", [(0, "#E0A866", 1), (1, "#A86E36", 1)])
d1, _ = duna(1250, 50, [(1, 1.2)], 2.2)
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#cieloH)"/>
<circle cx="840" cy="1180" r="85" fill="#FFE6B0"/><path d="{d1}" fill="#C98E54" opacity="0.8"/>'''
svg("H_fondo", cuerpo, defs)
cresta = "M-40,1920 L-40,1500 C 200,1440 420,1310 560,1300 C 700,1310 900,1420 1120,1480 L1120,1920 Z"
estr = "".join(f'<path transform="translate({x},{y}) scale(1.1)" d="M0,-16 L4.7,-5 L16,-5 L7,2 L10,14 L0,7 L-10,14 L-7,2 L-16,-5 L-4.7,-5 Z" fill="#FFFFFF"/>'
               for x, y in ((610, 820), (680, 800), (750, 815), (640, 880), (720, 870)))
cuerpo = f'''<path d="{cresta}" fill="url(#dunaH)"/>
<path d="M560,1300 C 700,1310 900,1420 1120,1480 L1120,1920 L700,1920 C 680,1700 620,1450 560,1300 Z" fill="#8E5A2B" opacity="0.35"/>
<ellipse cx="575" cy="1305" rx="40" ry="10" fill="#6E4520" opacity="0.5"/>
<rect x="566" y="720" width="14" height="585" fill="#5A5A5A"/><circle cx="573" cy="716" r="12" fill="#C9C9C9"/>
<path d="M580,740 C 660,715 720,770 800,745 C 860,728 900,745 930,735 L930,935 C 890,950 850,930 800,945 C 720,970 660,915 580,940 Z" fill="#1F5FAD"/>
<path d="M580,740 C 660,715 720,770 800,745 L800,945 C 720,970 660,915 580,940 Z" fill="#174A88" opacity="0.4"/>
{estr}'''
svg("H_frente", cuerpo, defs)

# ------------------------------------------------------------------ I: corona sobre la arena junto al mástil
defs = grad("arenaI", [(0, "#F0C98D", 1), (1, "#C98F52", 1)]) + grad("oro", [(0, "#FFE27A", 1), (1, "#C9921E", 1)]) + \
    rgrad("luzI", [(0, "#FFF3D6", 0.7), (1, "#FFF3D6", 0)])
d, p = duna(600, 30, [(1, 1.4), (0.4, 3.3)], 1.0)
cuerpo = f'''<rect width="{W}" height="{H}" fill="url(#arenaI)"/>
{ondulas(p, 30, 46, "#A8723C", 0.28, 5, random.Random(31))}
{ruido_puntos(1200, 0, H, "#8E5E2E", 0.22, r=(1, 3), semilla=33)}
<circle cx="540" cy="1100" r="520" fill="url(#luzI)"/>
<rect x="150" y="-10" width="38" height="1300" fill="#5A5A5A"/><ellipse cx="169" cy="1290" rx="70" ry="18" fill="#6E4520" opacity="0.45"/>
<g transform="translate(560,1180)">
<ellipse cx="30" cy="120" rx="260" ry="50" fill="#7A4A1E" opacity="0.4"/>
<path d="M-220,100 L-240,-90 L-130,0 L-60,-150 L0,-10 L60,-150 L130,0 L240,-90 L220,100 Z" fill="url(#oro)"/>
<path d="M-220,100 L220,100 L215,60 L-215,60 Z" fill="#B57F14"/>
<circle cx="-240" cy="-100" r="22" fill="#FFE27A"/><circle cx="-60" cy="-160" r="22" fill="#FFE27A"/>
<circle cx="60" cy="-160" r="22" fill="#FFE27A"/><circle cx="240" cy="-100" r="22" fill="#FFE27A"/>
<circle cx="0" cy="40" r="26" fill="#2F7BD6"/><circle cx="-120" cy="50" r="18" fill="#D83A3A"/><circle cx="120" cy="50" r="18" fill="#3AA35A"/>
<path d="M-200,80 L-215,-50" stroke="#FFF3B0" stroke-width="8" opacity="0.6"/></g>'''
svg("I", cuerpo, defs)
print("ok")
