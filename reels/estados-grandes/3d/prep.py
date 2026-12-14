import json, math, random, sys, os
import numpy as np
from shapely.geometry import shape, Polygon, MultiPolygon, Point, LineString
from shapely.ops import transform
import mapbox_earcut as earcut
# uso: python3 prep.py <carpeta con los .geojson> <salida web/geo.js>
G=os.path.join(sys.argv[1] if len(sys.argv)>1 else 'geo','')
OUT=sys.argv[2] if len(sys.argv)>2 else 'web/geo.js'
random.seed(4)
PAL=['#e9dcae','#c8dea5','#a9d3bd','#f1c9a6','#d6c6e3','#f0d9cd','#bcd5ea','#e4e2b6','#cfe2c5','#e6c9b8']
def parts(geom, tol, minarea):
    g=geom.simplify(tol, preserve_topology=True)
    ps=[g] if isinstance(g,Polygon) else list(g.geoms) if hasattr(g,'geoms') else []
    ps=[p for p in ps if isinstance(p,Polygon) and not p.is_empty]
    big=[p for p in ps if p.area>=minarea]
    if not big and ps: big=[max(ps,key=lambda p:p.area)]
    return big
def tri_poly(p, maxdeg=2.0):
    rings=[list(p.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in p.interiors]
    verts=np.array([c for r in rings for c in r],dtype=np.float64)
    ends=np.cumsum([len(r) for r in rings]).astype(np.uint32)
    if len(verts)<3: return []
    idx=earcut.triangulate_float64(verts,ends)
    out=[]
    for k in range(0,len(idx),3):
        a,b,c=verts[idx[k]],verts[idx[k+1]],verts[idx[k+2]]
        L=max(np.linalg.norm(a-b),np.linalg.norm(b-c),np.linalg.norm(c-a))
        n=max(1,math.ceil(L/maxdeg))
        if n==1: out+= [a,b,c]; continue
        P=lambda i,j: a+(b-a)*i/n+(c-a)*j/n
        for i in range(n):
            for j in range(n-i):
                out+=[P(i,j),P(i+1,j),P(i,j+1)]
                if i+j<n-1: out+=[P(i+1,j),P(i+1,j+1),P(i,j+1)]
    return out
def rnd(a): return [round(float(x),3) for x in a]
def region(rid, kind, name, color, geom, tol, minarea, a3=''):
    ps=parts(geom,tol,minarea)
    tris=[];rings=[]
    for p in ps:
        t=tri_poly(p)
        tris+= [v for pt in t for v in pt]
        rings.append(rnd(np.array(p.exterior.coords).ravel()))
        for r in p.interiors: rings.append(rnd(np.array(r.coords).ravel()))
    c=geom.representative_point()
    return {'id':rid,'kind':kind,'name':name,'a3':a3,'color':color,'tris':rnd(tris),'rings':rings,'c':[round(c.x,3),round(c.y,3)]}
ADM1={'BRA','USA','AUS','CAN','RUS'}
out={'regions':[]}
c0=json.load(open(G+'ne_50m_admin_0_countries.geojson'))
CG={}
for f in c0['features']:
    p=f['properties']; a3=p['ADM0_A3']; g=shape(f['geometry'])
    CG[a3]=g
    if a3 in ADM1 or a3=='ATA': continue
    out['regions'].append(region(a3,'country',p['NAME_ES'] or p['NAME'],PAL[(p['MAPCOLOR9'] or 1)%10],g,0.03,0.05,a3))
a1=json.load(open(G+'ne_10m_admin_1_states_provinces.geojson'))
STATE={}
for f in a1['features']:
    p=f['properties']; a3=p['adm0_a3']
    if a3 not in ADM1: continue
    g=shape(f['geometry']); p['name']=p['name'] or p.get('name_en') or str(p.get('adm1_code')); key=a3+':'+p['name']
    STATE[key]=g
    col=PAL[((p.get('mapcolor9') or 1)+ (sum(map(ord,p['name']))%3))%10]
    out['regions'].append(region(key,'state',p.get('name_es') or p['name'],col,g,0.05,0.08 if a3 in('CAN','RUS') else 0.03,a3))
print('regions',len(out['regions']))
# country outlines for thick borders of admin-1 countries
out['countryRings']={}
for a3 in ADM1|{'COL','VEN','MEX','GRL','DNK'}:
    ps=parts(CG[a3],0.04,0.08)
    out['countryRings'][a3]=[rnd(np.array(p.exterior.coords).ravel()) for p in ps]
# comparison shapes (copies)
for a3 in ['COL','VEN','MEX']:
    r=region('CMP_'+a3,'cmp',a3,'#fff',CG[a3],0.03,0.05,a3); out['regions'].append(r)
# lakes
lk=json.load(open(G+'ne_50m_lakes.geojson'))
for i,f in enumerate(lk['features']):
    g=shape(f['geometry'])
    if g.area<0.15: continue
    out['regions'].append(region('LAKE%d'%i,'lake',f['properties'].get('name') or '', '#6fb3e6', g, 0.03, 0.1))
# rivers
rv=json.load(open(G+'ne_50m_rivers_lake_centerlines.geojson'))
out['rivers']=[]
for f in rv['features']:
    g=shape(f['geometry']); sr=f['properties'].get('scalerank',9)
    if sr>5: continue
    ls=[g] if g.geom_type=='LineString' else list(g.geoms)
    for l in ls:
        l=l.simplify(0.05)
        if l.length<1.5: continue
        out['rivers'].append(rnd(np.array(l.coords).ravel()))
print('rivers',len(out['rivers']))
# cities
pp=json.load(open(G+'ne_10m_populated_places_simple.geojson'))
want={'Manaus':'BRA','Brasília':'BRA','Anchorage':'USA','Juneau':'USA','Washington, D.C.':'USA','København':'DNK','Kobenhavn':'DNK','Brisbane':'AUS','Cairns':'AUS','Canberra':'AUS','Perth':'AUS','Iqaluit':'CAN','Ottawa':'CAN','Nuuk':'GRL','Copenhagen':'DNK','Krasnoyarsk':'RUS','Norilsk':'RUS','Moscow':'RUS','Yakutsk':'RUS','Bogota':'COL','Caracas':'VEN','Mexico City':'MEX','Lima':'PER','Darwin':'AUS','Fairbanks':'USA','Sydney':'AUS'}
out['cities']=[]
for f in pp['features']:
    p=f['properties']
    if p['name'] in want and p['adm0_a3']==want[p['name']] and not any(c['name']==p['name'] for c in out['cities']):
        out['cities'].append({'name':p['name'],'lon':p['longitude'],'lat':p['latitude'],'cap':p['adm0cap']==1})
print('cities',[c['name'] for c in out['cities']])
# trees / props sampled inside
def sample(g,n,seed):
    random.seed(seed); pts=[]; minx,miny,maxx,maxy=g.bounds
    while len(pts)<n:
        x=random.uniform(minx,maxx); y=random.uniform(miny,maxy)
        if g.contains(Point(x,y)): pts.append([round(x,3),round(y,3)])
    return pts
out['props']={'amazonas':sample(STATE['BRA:Amazonas'],160,1),'krasno':sample(STATE['RUS:Krasnoyarsk'],170,2),'sakha':sample(STATE['RUS:Sakha (Yakutia)'],190,3),
 'qld':sample(STATE['AUS:Queensland'],50,4),'wa':sample(STATE['AUS:Western Australia'],60,5),'alaska':sample(max(STATE['USA:Alaska'].geoms,key=lambda p:p.area),50,6)}
# areas (equal-area check)

with open(OUT,'w') as fh:
    fh.write('window.GEO=' if OUT.endswith('.js') else '')
    json.dump(out,fh,separators=(',',':'))
print('->',OUT,os.path.getsize(OUT)//1024,'KB')
