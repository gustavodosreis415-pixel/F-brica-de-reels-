"""Prepara datos/ para el reel de Australia (mapas estilo Alaska, relieve, zonas, globo, contornos).
Uso: python3 prep_datos.py <carpeta con geojson de Natural Earth y tiles/ terrarium z5>"""
import sys, os, json, math, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'datos'); os.makedirs(OUT, exist_ok=True)
LON0, LON1, LAT0, LAT1 = 108, 158, -6, -46
PAL = ['#e9dcae', '#c8dea5', '#a9d3bd', '#f1c9a6', '#d6c6e3', '#f0d9cd', '#bcd5ea', '#e4e2b6', '#cfe2c5', '#e6c9b8']
OCEAN, LAKE, RIVER, BORDER, GRAT, AUSC = '#2f6fb8', '#5aa2e0', '#3d8fdc', '#1b2535', '#4f86c8', '#f2b46e'
def feats(name):
    d = json.load(open(os.path.join(SRC, name)))
    for f in d['features']:
        g = f['geometry']
        if not g: continue
        if g['type'] == 'Polygon': polys = [g['coordinates']]
        elif g['type'] == 'MultiPolygon': polys = g['coordinates']
        elif g['type'] == 'LineString': polys = [[g['coordinates']]]
        elif g['type'] == 'MultiLineString': polys = [g['coordinates']]
        else: continue
        yield f['properties'], polys
countries = list(feats('ne_50m_admin_0_countries.geojson'))
lakes = list(feats('ne_50m_lakes.geojson')); rivers = list(feats('ne_50m_rivers_lake_centerlines.geojson'))
states = list(feats('aus_states.geojson'))
is_aus = lambda p: p.get('ADM0_A3') == 'AUS'

def render(W, H, lon0, lon1, lat0, lat1, bw, rw, grat, sbw):
    P = lambda lo, la: ((lo - lon0) / (lon1 - lon0) * W, (lat0 - la) / (lat0 - lat1) * H)
    col = Image.new('RGB', (W, H), OCEAN); d = ImageDraw.Draw(col)
    land = Image.new('L', (W, H), 0); dl = ImageDraw.Draw(land)
    aus = Image.new('L', (W, H), 0); da = ImageDraw.Draw(aus)
    if grat:
        for lo in range(-180, 181, 15): d.line([P(lo, 90), P(lo, -90)], fill=GRAT, width=3)
        for la in range(-75, 76, 15): d.line([P(-180, la), P(180, la)], fill=GRAT, width=3)
    for rec, polys in countries:
        c = AUSC if is_aus(rec) else PAL[(rec.get('MAPCOLOR9') or 1) % 10]
        for poly in polys:
            for k, ring in enumerate(poly):
                pts = [P(*p[:2]) for p in ring]
                if len(pts) > 2:
                    d.polygon(pts, fill=c if k == 0 else OCEAN); dl.polygon(pts, fill=255 if k == 0 else 0)
                    if is_aus(rec): da.polygon(pts, fill=255 if k == 0 else 0)
    for rec, polys in lakes:
        for poly in polys:
            pts = [P(*p[:2]) for p in poly[0]]
            cx = sum(p[0] for p in poly[0]) / len(poly[0]); cy = sum(p[1] for p in poly[0]) / len(poly[0])
            salt = 110 < cx < 155 and -40 < cy < -10  # lagos salados de Australia: casi siempre secos
            if len(pts) > 2 and rec.get('scalerank', 9) < 6: d.polygon(pts, fill='#efe6cf' if salt else LAKE)
    for rec, polys in rivers:
        for ln in polys[0] if False else [l for p in polys for l in p]:
            d.line([P(*p[:2]) for p in ln], fill=RIVER, width=rw, joint='curve')
    if sbw:
        for rec, polys in states:
            for poly in polys:
                for ring in poly: d.line([P(*p[:2]) for p in ring], fill='#7a4a24', width=sbw, joint='curve')
    for rec, polys in countries:
        for poly in polys:
            for ring in poly: d.line([P(*p[:2]) for p in ring], fill=BORDER, width=bw, joint='curve')
    return col, land, aus, P

# ---- mapa plano de Australia (60 px por grado)
W, H = 3000, 2400
col, land, aus, P = render(W, H, LON0, LON1, LAT0, LAT1, 6, 4, False, 3)
col.save(os.path.join(OUT, 'estilo_au.png')); land.filter(ImageFilter.GaussianBlur(4)).save(os.path.join(OUT, 'tierra_au.png'))
# zonas: R árido, G árido+semiárido (aprox. clasificación climática del BoM), B Gran Barrera de Coral
ARID = [(113.6,-21.6),(116,-20.8),(119,-20.4),(122,-19.6),(125,-19.6),(128,-18.6),(132,-18.9),(136,-19.6),(139,-20.6),(141.5,-22.2),(143,-24.6),(144,-27.6),(143.4,-30.6),(141,-32.6),(138.2,-32.4),(136,-31.6),(134,-31.4),(131,-31.4),(128,-31.6),(125,-31.6),(122,-30.6),(119,-29.6),(116.2,-28.6),(114,-27.2),(113,-24)]
SEMI = [(113,-19.8),(117,-18.2),(121,-16.8),(124,-16.4),(129,-15.6),(133,-16.2),(137,-17.4),(140.6,-17.2),(144.2,-18.6),(146.6,-22.2),(148.4,-26),(148,-30),(146.6,-33.4),(143.6,-35.4),(140.2,-34.6),(138.4,-33.6),(136.2,-33.6),(134.5,-32.6),(131,-31.7),(126,-32.6),(123.6,-33.4),(120.2,-33.2),(118,-31.8),(116.2,-30.4),(114.6,-28.8),(113,-26)]
REEF = [(143.5,-9.6),(143.9,-11.4),(144.2,-12.9),(145.2,-14.5),(146.1,-16.3),(147.3,-18.2),(148.8,-19.5),(150.5,-20.5),(151.8,-21.8),(152.6,-23.2),(152.9,-24.4)]
z = Image.new('RGB', (W, H), 0); dz = ImageDraw.Draw(z)
zr = Image.new('L', (W, H), 0); ImageDraw.Draw(zr).polygon([P(*p) for p in ARID], fill=255)
zg = Image.new('L', (W, H), 0); ImageDraw.Draw(zg).polygon([P(*p) for p in SEMI], fill=255)
zr = zr.filter(ImageFilter.GaussianBlur(10)); zg = zg.filter(ImageFilter.GaussianBlur(10))
ar = np.array(aus) / 255.0
zb = Image.new('L', (W, H), 0); ImageDraw.Draw(zb).line([P(*p) for p in REEF], fill=255, width=26, joint='curve'); zb = zb.filter(ImageFilter.GaussianBlur(5))
Z = np.stack([np.array(zr) * ar, np.array(zg) * ar, np.array(zb)], -1).astype(np.uint8)
Image.fromarray(Z).save(os.path.join(OUT, 'zonas_au.png')); aus.save(os.path.join(OUT, 'aus_mask.png'))
# porcentaje del área (ponderado por cos(lat))
lat = LAT0 - (np.arange(H) + 0.5) / H * (LAT0 - LAT1); wgt = np.cos(np.radians(lat))[:, None]
print('semiárido+árido sobre Australia: %.0f%%' % (100 * (Z[..., 1] / 255 * ar * wgt).sum() / (ar * wgt).sum()), ' árido: %.0f%%' % (100 * (Z[..., 0] / 255 * ar * wgt).sum() / (ar * wgt).sum()))

# ---- relieve (terrarium z5, Mercator -> equirectangular)
tiles = {}
for f in glob.glob(os.path.join(SRC, 'tiles', '*.png')):
    _, x, y = os.path.basename(f)[:-4].split('_'); a = np.array(Image.open(f).convert('RGB')).astype(np.float32)
    tiles[(int(x), int(y))] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
HW, HH = 1250, 1000; n = 2 ** 5
lons = LON0 + (np.arange(HW) + 0.5) / HW * (LON1 - LON0); lats = LAT0 - (np.arange(HH) + 0.5) / HH * (LAT0 - LAT1)
X = (lons + 180) / 360 * n; Y = (1 - np.log(np.tan(np.radians(lats)) + 1 / np.cos(np.radians(lats))) / math.pi) / 2 * n
E = np.zeros((HH, HW), np.float32)
for j in range(HH):
    ty = int(Y[j]); py = min(255, int((Y[j] - ty) * 256))
    for i in range(HW):
        tx = int(X[i]); t = tiles.get((tx, ty))
        if t is not None: E[j, i] = t[py, min(255, int((X[i] - tx) * 256))]
E = np.clip(E, 0, 2300); Hh = np.sqrt(E / 2300)
Image.fromarray((Hh * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)).save(os.path.join(OUT, 'au_h8.png'))

# ---- globo
col, land, aus2, _ = render(8192, 4096, -180, 180, 90, -90, 5, 3, True, 0)
col.save(os.path.join(OUT, 'estilo_mundo.png')); land.filter(ImageFilter.GaussianBlur(3)).resize((4096, 2048)).save(os.path.join(OUT, 'tierra_mundo.png'))
aus2.filter(ImageFilter.GaussianBlur(3)).resize((4096, 2048)).save(os.path.join(OUT, 'aus_mundo.png'))
PM = lambda lo, la: ((lo + 180) / 360 * 4096, (90 - la) / 180 * 2048)
rm = Image.new('L', (4096, 2048), 0); ImageDraw.Draw(rm).line([PM(*p) for p in REEF], fill=255, width=7, joint='curve'); rm.filter(ImageFilter.GaussianBlur(1.5)).save(os.path.join(OUT, 'reef_mundo.png'))

# ---- contornos para comparar (Australia y EE. UU. continental) y ranking
def rings(code, test=lambda lo, la: True, tol=0.08):
    out = []
    for rec, polys in countries:
        if rec.get('ADM0_A3') != code: continue
        for poly in polys:
            r = poly[0]; cx = sum(p[0] for p in r) / len(r); cy = sum(p[1] for p in r) / len(r)
            if len(r) < 25 or not test(cx, cy): continue
            s = [r[0]]
            for p in r[1:]:
                if math.hypot(p[0] - s[-1][0], p[1] - s[-1][1]) > tol: s.append(p)
            out.append([[round(a, 3), round(b, 3)] for a, b in [q[:2] for q in s]])
    return out
geo = {'REEF': REEF, 'AUS': rings('AUS', lambda lo, la: lo > 110 and la < -9), 'USA': rings('USA', lambda lo, la: -126 < lo < -65 and 24 < la < 50)}
json.dump(geo, open(os.path.join(OUT, 'geo.json'), 'w'))
print('ok', {k: len(v) for k, v in geo.items()})
