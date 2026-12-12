# Recorta Natural Earth 10m (países) a la zona y lo deja en datos.js para la escena 3D.
# Uso: python3 prep.py <ne_10m_admin_0_countries.geojson>
import json, sys
G = json.load(open(sys.argv[1]))
LO0, LO1, LA0, LA1 = -82, -50, -42, -60
PAL = ['#e9dcae','#c8dea5','#a9d3bd','#f1c9a6','#d6c6e3','#f0d9cd','#bcd5ea','#e4e2b6','#cfe2c5','#e6c9b8']
def area(r): return abs(sum(r[i][0]*r[i-1][1]-r[i-1][0]*r[i][1] for i in range(len(r))))/2
out=[]
for f in G['features']:
    p=f['properties']; g=f['geometry']
    polys = g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    keep=[]
    for poly in polys:
        ext=poly[0]
        if not any(LO0<x<LO1 and LA1<y<LA0 for x,y in ext): continue
        if area(ext) < 0.0015: continue
        keep.append([[[round(x,4),round(y,4)] for x,y in r] for r in poly if area(r)>0.0005 or r is ext])
    if keep: out.append({'iso':p['ADM0_A3'],'color':PAL[(p.get('MAPCOLOR9') or 1)%10],'polys':keep})
open('datos.js','w').write('window.PAISES='+json.dumps(out,separators=(',',':'))+';')
print([(o['iso'],len(o['polys'])) for o in out])
