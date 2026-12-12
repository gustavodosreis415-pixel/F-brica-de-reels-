# Genera los mapas SVG del carrusel desde Natural Earth 10m (países).
# Uso: python3 mapas.py <ne_10m_admin_0_countries.geojson>
import json, math, sys
G = json.load(open(sys.argv[1]))
PAIS = {f['properties']['ADM0_A3']: f['geometry'] for f in G['features']}
AC = '#FFD60A'
# línea central aproximada del estrecho (este → oeste), lon/lat
ESTRECHO = [(-68.40,-52.47),(-69.0,-52.45),(-69.5,-52.38),(-70.0,-52.45),(-70.3,-52.68),(-70.6,-52.95),(-70.8,-53.2),(-70.82,-53.5),(-70.95,-53.78),(-71.25,-53.95),(-71.7,-53.88),(-72.1,-53.7),(-72.5,-53.45),(-73.0,-53.15),(-73.5,-52.95),(-74.0,-52.8),(-74.6,-52.62)]
DUNG, ESPI = (-68.45,-52.37), (-68.62,-52.65)
PA = (-70.91,-53.16); MALV = (-59.3,-51.75)

def mapa(nombre, b, extra, W=888, H=760):
    lo0, lo1, la0, la1 = b; k = math.cos(math.radians((la0+la1)/2))
    sx = W/((lo1-lo0)*k); sy = H/(la0-la1); s = min(sx, sy)
    ox = (W-(lo1-lo0)*k*s)/2; oy = (H-(la0-la1)*s)/2
    P = lambda lo, la: (ox+(lo-lo0)*k*s, oy+(la0-la)*s)
    def path(geom):
        polys = geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]
        d=[]
        for poly in polys:
            for ring in poly:
                if not any(lo0-3<x<lo1+3 and la1-3<y<la0+3 for x,y in ring): continue
                d.append('M'+'L'.join('%.1f,%.1f'%P(x,y) for x,y in ring)+'Z')
        return ''.join(d)
    out=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
         f'<rect width="{W}" height="{H}" fill="#f4f4f4"/>']
    for iso,col in [('ARG','#cfcfcf'),('CHL','#9a9a9a'),('FLK','#cfcfcf')]:
        out.append(f'<path d="{path(PAIS[iso])}" fill="{col}" stroke="#fff" stroke-width="1.5"/>')
    ctx = dict(P=P, AC=AC)
    out += extra(ctx)
    out.append('</svg>'); open(f'{nombre}.svg','w').write('\n'.join(out))

def linea(P, pts, col, w, dash=''):
    d='M'+'L'.join('%.1f,%.1f'%P(*p) for p in pts)
    da=f' stroke-dasharray="{dash}"' if dash else ''
    return [f'<path d="{d}" fill="none" stroke="#0b0b0b" stroke-width="{w+6}" stroke-linecap="round" stroke-linejoin="round"{da}/>',
            f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{da}/>']
def etiqueta(P, txt, p, dx, dy, size=26):
    x,y=P(*p); tx,ty=x+dx,y+dy; w=len(txt)*size*0.62+28
    return [f'<line x1="{tx}" y1="{ty}" x2="{x}" y2="{y}" stroke="#0b0b0b" stroke-width="3"/>',
            f'<circle cx="{x}" cy="{y}" r="7" fill="#0b0b0b"/>',
            f'<rect x="{tx-w/2}" y="{ty-size*0.85}" width="{w}" height="{size*1.7}" rx="{size*0.85}" fill="#0b0b0b"/>',
            f'<text x="{tx}" y="{ty+size*0.35}" font-family="Inter" font-weight="800" font-size="{size}" fill="#fff" text-anchor="middle">{txt}</text>']
def punto(P,p,r=9): x,y=P(*p); return [f'<circle cx="{x}" cy="{y}" r="{r}" fill="#0b0b0b"/>']

SUR = (-76,-56,-46,-56.5)
mapa('mapa_portada', SUR, lambda c: linea(c['P'],ESTRECHO,AC,9)+linea(c['P'],[DUNG,ESPI],'#fff',5,'6 8')
     +etiqueta(c['P'],'CHILE',(-73.7,-49.0),0,0)+etiqueta(c['P'],'ARGENTINA',(-67.5,-48.5),0,0)
     +etiqueta(c['P'],'Estrecho de Magallanes',(-71.6,-53.88),40,120)+etiqueta(c['P'],'Aguas argentinas',(-67.9,-52.5),60,-110))
mapa('mapa_ruta', (-76,-56,-48,-56), lambda c: linea(c['P'],ESTRECHO[:8],AC,9)
     +linea(c['P'],[PA,(-70.8,-53.2),(-70.6,-52.95),(-70.3,-52.68),(-70.0,-52.45),(-69.5,-52.38),(-69.0,-52.45),(-68.0,-52.47),(-64,-52.1),MALV],'#0b0b0b',4,'14 10')
     +punto(c['P'],PA)+etiqueta(c['P'],'Punta Arenas',PA,-40,110)+etiqueta(c['P'],'Malvinas / Falklands',MALV,-40,-110))
mapa('mapa_estrecho', (-75.5,-67.5,-51.6,-54.4), lambda c: linea(c['P'],ESTRECHO,AC,12)
     +etiqueta(c['P'],'Pacífico',(-74.6,-52.62),30,-90)+etiqueta(c['P'],'Atlántico',(-68.42,-52.53),-40,-110)
     +etiqueta(c['P'],'Punta Arenas',PA,110,90))
mapa('mapa_boca', (-70.0,-66.8,-51.7,-53.2), lambda c: linea(c['P'],ESTRECHO[:5],AC,14)+linea(c['P'],[DUNG,ESPI],'#0b0b0b',6,'10 10')
     +etiqueta(c['P'],'Punta Dungeness',DUNG,-60,-150)+etiqueta(c['P'],'Cabo del Espíritu Santo',ESPI,170,190)
     +etiqueta(c['P'],'Aguas argentinas',(-67.7,-52.5),60,-60)+etiqueta(c['P'],'CHILE',(-69.75,-53.0),0,0)+etiqueta(c['P'],'ARGENTINA',(-69.6,-51.9),0,0))
print('ok')
