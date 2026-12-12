"""Mapas estilo "Alaska" (colores pastel por país, bordes oscuros, mar azul, ríos) para el mapa plano y el globo.
Uso: python3 prep_estilo.py <carpeta con ne_50m_admin_0_countries, ne_50m_lakes, ne_50m_rivers_lake_centerlines (.shp)>
Salida en datos/: estilo_sa.png, tierra_sa.png (mapa plano) y estilo_mundo.png, tierra_mundo.png (globo)."""
import sys, os
import shapefile
from PIL import Image, ImageDraw, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'datos')
PAL = ['#e9dcae', '#c8dea5', '#a9d3bd', '#f1c9a6', '#d6c6e3', '#f0d9cd', '#bcd5ea', '#e4e2b6', '#cfe2c5', '#e6c9b8']
OCEAN, LAKE, RIVER, BORDER, GRAT = '#2f6fb8', '#5aa2e0', '#3d8fdc', '#1b2535', '#4f86c8'

def shapes(name):
    r = shapefile.Reader(os.path.join(SRC, name)); f = [x[0] for x in r.fields[1:]]
    for sr in r.iterShapeRecords():
        pts = sr.shape.points; parts = list(sr.shape.parts) + [len(pts)]
        yield dict(zip(f, sr.record)), [pts[parts[i]:parts[i + 1]] for i in range(len(parts) - 1)]

countries = list(shapes('ne_50m_admin_0_countries'))
lakes = list(shapes('ne_50m_lakes'))
rivers = list(shapes('ne_50m_rivers_lake_centerlines'))

def render(W, H, lon0, lon1, lat0, lat1, bw, rw, grat):
    P = lambda lo, la: ((lo - lon0) / (lon1 - lon0) * W, (lat0 - la) / (lat0 - lat1) * H)
    col = Image.new('RGB', (W, H), OCEAN); d = ImageDraw.Draw(col)
    land = Image.new('L', (W, H), 0); dl = ImageDraw.Draw(land)
    if grat:
        for lo in range(-180, 181, 15): d.line([P(lo, 90), P(lo, -90)], fill=GRAT, width=3)
        for la in range(-75, 76, 15): d.line([P(-180, la), P(180, la)], fill=GRAT, width=3)
    for rec, rings in countries:
        c = PAL[(rec.get('MAPCOLOR9') or 1) % 10]
        for ring in rings:
            pts = [P(*p) for p in ring]
            if len(pts) > 2: d.polygon(pts, fill=c); dl.polygon(pts, fill=255)
    for rec, rings in lakes:
        for ring in rings:
            pts = [P(*p) for p in ring]
            if len(pts) > 2: d.polygon(pts, fill=LAKE)
    for rec, lines in rivers:
        for ln in lines: d.line([P(*p) for p in ln], fill=RIVER, width=rw, joint='curve')
    for rec, rings in countries:
        for ring in rings: d.line([P(*p) for p in ring], fill=BORDER, width=bw, joint='curve')
    return col, land

# mapa plano (mismos límites que mapa.js, 60 px por grado)
col, land = render(3120, 4320, -84, -32, 14, -58, 6, 4, False)
col.save(os.path.join(OUT, 'estilo_sa.png')); land.filter(ImageFilter.GaussianBlur(4)).save(os.path.join(OUT, 'tierra_sa.png'))
# globo (equirectangular)
col, land = render(8192, 4096, -180, 180, 90, -90, 5, 3, True)
col.save(os.path.join(OUT, 'estilo_mundo.png')); land.filter(ImageFilter.GaussianBlur(3)).resize((4096, 2048)).save(os.path.join(OUT, 'tierra_mundo.png'))
print('ok')
