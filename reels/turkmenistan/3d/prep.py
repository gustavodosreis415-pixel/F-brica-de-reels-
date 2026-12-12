# Datos geográficos (Natural Earth, dominio público) -> web/geo.js   Uso: python3 prep.py <carpeta_geojson>
import json, math, random, sys
import numpy as np
from shapely.geometry import shape, Polygon, Point
import mapbox_earcut as earcut
G = sys.argv[1].rstrip('/') + '/'
random.seed(4)
PAL = ['#e9dcae','#c8dea5','#a9d3bd','#f1c9a6','#d6c6e3','#f0d9cd','#bcd5ea','#e4e2b6','#cfe2c5','#e6c9b8']
def parts(geom, tol, minarea):
    g = geom.simplify(tol, preserve_topology=True)
    ps = [g] if isinstance(g, Polygon) else list(g.geoms) if hasattr(g, 'geoms') else []
    ps = [p for p in ps if isinstance(p, Polygon) and not p.is_empty]
    big = [p for p in ps if p.area >= minarea]
    if not big and ps: big = [max(ps, key=lambda p: p.area)]
    return big
def tri_poly(p, maxdeg=2.0):
    rings = [list(p.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in p.interiors]
    verts = np.array([c for r in rings for c in r], dtype=np.float64)
    ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    if len(verts) < 3: return []
    idx = earcut.triangulate_float64(verts, ends); out = []
    for k in range(0, len(idx), 3):
        a, b, c = verts[idx[k]], verts[idx[k+1]], verts[idx[k+2]]
        L = max(np.linalg.norm(a-b), np.linalg.norm(b-c), np.linalg.norm(c-a)); n = max(1, math.ceil(L/maxdeg))
        if n == 1: out += [a, b, c]; continue
        P = lambda i, j: a + (b-a)*i/n + (c-a)*j/n
        for i in range(n):
            for j in range(n-i):
                out += [P(i,j), P(i+1,j), P(i,j+1)]
                if i+j < n-1: out += [P(i+1,j), P(i+1,j+1), P(i,j+1)]
    return out
def rnd(a): return [round(float(x), 3) for x in a]
def region(rid, kind, name, color, geom, tol, minarea, a3='', maxdeg=2.0):
    ps = parts(geom, tol, minarea); tris = []; rings = []
    for p in ps:
        tris += [v for pt in tri_poly(p, maxdeg) for v in pt]
        rings.append(rnd(np.array(p.exterior.coords).ravel()))
        for r in p.interiors: rings.append(rnd(np.array(r.coords).ravel()))
    c = geom.representative_point()
    return {'id': rid, 'kind': kind, 'name': name, 'a3': a3, 'color': color, 'tris': rnd(tris), 'rings': rings, 'c': [round(c.x,3), round(c.y,3)]}
out = {'regions': []}
c0 = json.load(open(G+'ne_50m_admin_0_countries.geojson')); CG = {}
for f in c0['features']:
    p = f['properties']; a3 = p['ADM0_A3']; g = shape(f['geometry']); CG[a3] = g
    if a3 == 'ATA': continue
    near = a3 in ('TKM','UZB','KAZ','IRN','AFG','AZE','TJK','KGZ','ARM','GEO')
    out['regions'].append(region(a3, 'country', p['NAME_ES'] or p['NAME'], PAL[(p['MAPCOLOR9'] or 1) % 10], g, (0.006 if a3=='TKM' else 0.015) if near else 0.03, 0.01 if near else 0.05, a3, 1.0 if near else 2.0))
out['countryRings'] = {}
lk = json.load(open(G+'ne_50m_lakes.geojson'))
for i, f in enumerate(lk['features']):
    g = shape(f['geometry'])
    if g.area < 0.15: continue
    out['regions'].append(region('LAKE%d' % i, 'lake', f['properties'].get('name') or '', '#6fb3e6', g, 0.02, 0.1, '', 0.8))
rv = json.load(open(G+'ne_50m_rivers_lake_centerlines.geojson')); out['rivers'] = []
for f in rv['features']:
    g = shape(f['geometry']); sr = f['properties'].get('scalerank', 9)
    if sr > 6: continue
    for l in ([g] if g.geom_type == 'LineString' else list(g.geoms)):
        l = l.simplify(0.03)
        if l.length < 1.0: continue
        out['rivers'].append(rnd(np.array(l.coords).ravel()))
pp = json.load(open(G+'ne_10m_populated_places_simple.geojson'))
want = {'Ashgabat':'TKM','Türkmenbaşy':'TKM','Mary':'TKM','Türkmenabat':'TKM','Daşoguz':'TKM','Balkanabat':'TKM','Tashkent':'UZB','Tehran':'IRN','Kabul':'AFG','Baku':'AZE','Astana':'KAZ','Samarqand':'UZB','Bukhara':'UZB','Mashhad':'IRN','Herat':'AFG'}
out['cities'] = []
for f in pp['features']:
    p = f['properties']
    if p['name'] in want and p['adm0_a3'] == want[p['name']] and not any(c['name'] == p['name'] for c in out['cities']):
        out['cities'].append({'name': p['name'], 'lon': p['longitude'], 'lat': p['latitude'], 'cap': p['adm0cap'] == 1})
print('ciudades', [c['name'] for c in out['cities']])
tk = CG['TKM']
def sample(g, n, seed, cond=lambda x, y: True):
    random.seed(seed); pts = []; minx, miny, maxx, maxy = g.bounds
    while len(pts) < n:
        x = random.uniform(minx, maxx); y = random.uniform(miny, maxy)
        if g.contains(Point(x, y)) and cond(x, y): pts.append([round(x,3), round(y,3)])
    return pts
# Karakum: el desierto ocupa el centro y el norte (lejos del borde sur montañoso y del Amu Daria)
kara = lambda x, y: y > 37.9 + (0.35 if x > 60 else 0) and not (x > 61.5 and y < 40.5 and abs(y - (37.6 + (x-61.5)*0.55)) < 0.35) and x > 53.6
out['props'] = {'dunes': sample(tk, 230, 1, kara), 'green': sample(tk, 40, 2, lambda x, y: not kara(x, y))}
# Asjabad: edificios blancos alrededor de la capital
random.seed(7); city = []
for i in range(46):
    a = random.random() * 6.283; r = 0.06 + random.random() ** 0.7 * 0.32
    city.append([round(58.38 + math.cos(a) * r * 1.25, 3), round(37.95 + math.sin(a) * r * 0.75, 3)])
out['props']['city'] = city
json.dump(out, open('web/geo.json', 'w'), separators=(',', ':'))
open('web/geo.js', 'w').write('window.GEO=' + open('web/geo.json').read() + ';')
print('regiones', len(out['regions']))
