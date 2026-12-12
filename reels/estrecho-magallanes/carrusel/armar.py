# Pone de fondo de cada diapositiva su mapa 3D (3d/salida/<mapa>.png) y encima las etiquetas
# (posiciones calculadas por la escena 3D). Uso: python3 armar.py
import re, json
E = json.load(open('3d/escenas.json')); POS = json.load(open('3d/salida/posiciones.json'))
def etiqueta(txt, x, y, dx, dy, tipo, size=30):
    if tipo == 'pais':
        return (f'<text x="{x}" y="{y}" font-family="Archivo Black" font-size="34" letter-spacing="4" text-anchor="middle" '
                f'fill="#fff" stroke="#000" stroke-width="5" paint-order="stroke fill">{txt}</text>')
    tx, ty = x+dx, y+dy; w = len(txt)*size*0.66+30; h = size*1.55
    bg, fg, bd = ('#F4B63F','#111','#000') if tipo == 'oro' else ('rgba(12,22,40,.88)','#fff','rgba(255,255,255,.92)')
    fl = (f'<line x1="{tx}" y1="{ty}" x2="{x}" y2="{y}" stroke="#000" stroke-width="7" stroke-linecap="round"/>'
          f'<line x1="{tx}" y1="{ty}" x2="{x}" y2="{y}" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>'
          f'<circle cx="{x}" cy="{y}" r="8" fill="#fff" stroke="#000" stroke-width="2.5"/>') if (dx, dy) != (0, 0) else ''
    return (fl+f'<rect x="{tx-w/2}" y="{ty-h/2}" width="{w}" height="{h}" rx="12" fill="{bg}" stroke="{bd}" stroke-width="2.5"/>'
            f'<text x="{tx}" y="{ty+size*0.36}" font-family="Archivo Black" font-size="{size}" fill="{fg}" text-anchor="middle">{txt}</text>')
def fondo(m):
    labs = ''.join(etiqueta(t, *POS[m][p], dx, dy, tipo) for t, p, dx, dy, tipo in E[m].get('etiquetas', []))
    return (f'<div class="fondo" data-mapa="{m}"><img src="3d/salida/{m}.png">'
            f'<svg viewBox="0 0 1080 1350" width="1080" height="1350">{labs}</svg></div>')
h = open('carrusel.html').read()
h = re.sub(r'<svg class="fondo".*?</svg>', lambda m: '<!--FONDO-->', h, flags=re.S)
h = re.sub(r'<div class="fondo" data-mapa=.*?</svg></div>', '<!--FONDO-->', h, flags=re.S)
order = ['mapa_portada','mapa_ruta','mapa_estrecho','fondo_estrecho','mapa_boca','fondo_sur','mapa_ruta','fondo_estrecho','fondo_sur']
parts = h.split('<!--FONDO-->')
h = parts[0] + ''.join(fondo(order[i]) + p for i, p in enumerate(parts[1:]))
h = h.replace('.slide > svg.fondo { position: absolute; inset: 0; width: 1080px; height: 1350px; }',
              '.fondo, .fondo img, .fondo svg { position: absolute; inset: 0; width: 1080px; height: 1350px; }\n  .slide.centro .fondo img { filter: brightness(.8); }')
open('carrusel.html','w').write(h)
