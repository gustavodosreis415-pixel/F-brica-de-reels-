# Mapas del carrusel en el estilo del reel de Alaska (estados-grandes): océano azul con
# meridianos, países pastel con borde oscuro y relieve, el país del tema en dorado elevado.
# Uso: python3 mapas.py <ne_10m_admin_0_countries.geojson>
import json, math, sys
G = json.load(open(sys.argv[1]))
FEAT = G['features']
W, H = 1080, 1350
PAL = ['#e9dcae','#c8dea5','#a9d3bd','#f1c9a6','#d6c6e3','#f0d9cd','#bcd5ea','#e4e2b6','#cfe2c5','#e6c9b8']
OCEANO, GRAT, BORDE, ORO, ORO_LADO, AMAR = '#2f6fb8', '#5b93d4', '#1b2535', '#F4B63F', '#a8761c', '#FFD23F'
# línea central del estrecho (este → oeste), calibrada sobre Natural Earth 10m
ESTRECHO = [(-68.40,-52.47),(-69.0,-52.45),(-69.5,-52.38),(-70.0,-52.45),(-70.3,-52.68),(-70.6,-52.95),(-70.8,-53.2),(-70.82,-53.5),(-70.95,-53.78),(-71.25,-53.95),(-71.7,-53.88),(-72.1,-53.7),(-72.5,-53.45),(-73.0,-53.15),(-73.5,-52.95),(-74.0,-52.8),(-74.6,-52.62)]
DUNG, ESPI = (-68.45,-52.37), (-68.62,-52.65)
PA = (-70.91,-53.16); MALV = (-59.3,-51.75)

def proyeccion(clon, clat, ancho_grados, cy=0.62):
    # clon/clat quedan en (W/2, H*cy): el tema abajo, aire arriba para el título
    k = math.cos(math.radians(clat)); s = W / (ancho_grados * k)
    return lambda lo, la: (W/2 + (lo-clon)*k*s, H*cy - (la-clat)*s), s

def anillos(geom):
    polys = geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]
    return [r for p in polys for r in p]

def d_de(P, rings, dx=0, dy=0):
    out=[]
    for r in rings:
        pts=[P(x,y) for x,y in r]
        if all(px<-200 or px>W+200 for px,_ in pts) or all(py<-200 or py>H+200 for _,py in pts): continue
        out.append('M'+'L'.join('%.1f,%.1f'%(px+dx,py+dy) for px,py in pts)+'Z')
    return ''.join(out)

def linea(P, pts, col, w, dash=''):
    d='M'+'L'.join('%.1f,%.1f'%P(*p) for p in pts); da=f' stroke-dasharray="{dash}"' if dash else ''
    return (f'<path d="{d}" fill="none" stroke="#000" stroke-width="{w+4}" stroke-linecap="round" stroke-linejoin="round"{da}/>'
            f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{da}/>')

def etiqueta(P, txt, p, dx, dy, oro=False, size=30):
    x,y=P(*p); tx,ty=x+dx,y+dy; w=len(txt)*size*0.66+30; h=size*1.55
    bg, fg, bd = (ORO,'#111','#000') if oro else ('rgba(12,22,40,.88)','#fff','rgba(255,255,255,.92)')
    flecha = '' if (dx,dy)==(0,0) else (f'<line x1="{tx}" y1="{ty}" x2="{x}" y2="{y}" stroke="#000" stroke-width="8" stroke-linecap="round"/>'
             f'<line x1="{tx}" y1="{ty}" x2="{x}" y2="{y}" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
             f'<circle cx="{x}" cy="{y}" r="9" fill="#fff" stroke="#000" stroke-width="3"/>')
    return (flecha+f'<rect x="{tx-w/2}" y="{ty-h/2}" width="{w}" height="{h}" rx="12" fill="{bg}" stroke="{bd}" stroke-width="3"/>'
            f'<text x="{tx}" y="{ty+size*0.36}" font-family="Archivo Black" font-size="{size}" fill="{fg}" text-anchor="middle">{txt}</text>')

def pais_lab(P, txt, p, size=34):
    x,y=P(*p)
    return (f'<text x="{x}" y="{y}" font-family="Archivo Black" font-size="{size}" letter-spacing="4" text-anchor="middle" '
            f'fill="rgba(255,255,255,.95)" stroke="rgba(0,0,0,.8)" stroke-width="4" paint-order="stroke fill">{txt}</text>')

def mapa(nombre, clon, clat, ancho, extra, oscurecer=0.0, cy=0.62):
    P, s = proyeccion(clon, clat, ancho, cy)
    o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
       '<defs><style>@font-face{font-family:"Archivo Black";src:url(archivo-black-latin-400-normal.woff2)}</style></defs>',
       f'<rect width="{W}" height="{H}" fill="{OCEANO}"/>']
    paso = 1 if ancho < 12 else 5
    for lo in range(-100,-20,paso):
        o.append(linea_simple(P,[(lo,-80),(lo,0)]))
    for la in range(-80,0,paso):
        o.append(linea_simple(P,[(x,la) for x in range(-100,-20)]))
    lift = max(5, min(12, s*0.02))
    tierras=[]
    for f in FEAT:
        pr=f['properties']; iso=pr['ADM0_A3']; r=anillos(f['geometry'])
        if not d_de(P,r): continue
        tierras.append((iso, r, ORO if iso=='CHL' else PAL[(pr.get('MAPCOLOR9') or 1)%10]))
    for iso,r,c in tierras:   # sombra y lados (relieve)
        if iso=='CHL': o.append(f'<path d="{d_de(P,r,lift*1.2,lift*1.8)}" fill="rgba(0,0,0,.35)"/>')
        o.append(f'<path d="{d_de(P,r,0,lift*(1.6 if iso=="CHL" else 0.8))}" fill="{ORO_LADO if iso=="CHL" else BORDE}" stroke="{BORDE}" stroke-width="2" stroke-linejoin="round"/>')
    for iso,r,c in tierras:
        o.append(f'<path d="{d_de(P,r)}" fill="{c}" stroke="{"#000" if iso=="CHL" else BORDE}" stroke-width="{2.5 if iso=="CHL" else 2}" stroke-linejoin="round"/>')
    if oscurecer: o.append(f'<rect width="{W}" height="{H}" fill="#0b1830" opacity="{oscurecer}"/>')
    o.append(extra(P))
    o.append('</svg>'); open(f'{nombre}.svg','w').write('\n'.join(o))

def linea_simple(P, pts):
    return '<path d="M'+'L'.join('%.1f,%.1f'%P(*p) for p in pts)+f'" fill="none" stroke="{GRAT}" stroke-width="2.5" opacity=".8"/>'

# 1 portada: extremo sur, estrecho y aguas argentinas
mapa('mapa_portada', -67.5, -52.5, 19, lambda P: linea(P,ESTRECHO,AMAR,10)+linea(P,[DUNG,ESPI],'#fff',5,'4 9')
     +pais_lab(P,'CHILE',(-72.9,-50.6))+pais_lab(P,'ARGENTINA',(-68.9,-50.3))
     +etiqueta(P,'Estrecho de Magallanes',(-71.25,-53.95),60,130)+etiqueta(P,'Aguas argentinas',(-67.6,-52.5),110,-120),
     cy=0.70)
# 2 y 7 ruta Punta Arenas → Malvinas
mapa('mapa_ruta', -65.5, -52.2, 18, lambda P: linea(P,ESTRECHO[:8],AMAR,9)
     +linea(P,[PA,(-70.8,-53.2),(-70.6,-52.95),(-70.3,-52.68),(-70.0,-52.45),(-69.5,-52.38),(-69.0,-52.45),(-68.0,-52.47),(-64,-52.1),MALV],'#fff',5,'14 12')
     +pais_lab(P,'ARGENTINA',(-68.8,-49.4))+etiqueta(P,'Punta Arenas',PA,-30,140,oro=True)+etiqueta(P,'Malvinas / Falklands',MALV,-60,-130), cy=0.70)
# 3 el estrecho entero
mapa('mapa_estrecho', -71.3, -53.15, 8.6, lambda P: linea(P,ESTRECHO,AMAR,14)
     +etiqueta(P,'Pacífico',(-74.6,-52.62),40,-120)+etiqueta(P,'Atlántico',(-68.40,-52.47),-40,-130)
     +etiqueta(P,'Punta Arenas',PA,150,110,oro=True), cy=0.66)
# 5 boca oriental
mapa('mapa_boca', -68.6, -52.55, 3.4, lambda P: linea(P,ESTRECHO[:5],AMAR,16)+linea(P,[DUNG,ESPI],'#fff',7,'6 12')
     +pais_lab(P,'ARGENTINA',(-69.3,-51.95))+pais_lab(P,'CHILE',(-69.6,-53.0))
     +etiqueta(P,'Punta Dungeness',DUNG,-70,-120)+etiqueta(P,'Cabo del Espíritu Santo',ESPI,60,230)
     +etiqueta(P,'Aguas argentinas',(-67.7,-52.5),20,-150), cy=0.64)
# fondos de las diapositivas de solo texto
mapa('fondo_sur', -68.5, -52.8, 22, lambda P: '', oscurecer=0.2, cy=0.6)
mapa('fondo_estrecho', -71.3, -53.15, 9, lambda P: linea(P,ESTRECHO,AMAR,12), oscurecer=0.2, cy=0.6)
print('ok')
