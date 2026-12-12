# Mete cada mapa SVG inline en su diapositiva (así usan las fuentes de la página). Uso: python3 armar.py
import re
h=open('carrusel.html').read()
order=['mapa_portada','mapa_ruta','mapa_estrecho','fondo_estrecho','mapa_boca','fondo_sur','mapa_ruta','fondo_estrecho','fondo_sur']
parts=re.split(r'(<svg class="fondo".*?</svg>)',h,flags=re.S); i=0
for k,p in enumerate(parts):
    if p.startswith('<svg class="fondo"'):
        s=re.sub(r'<defs>.*?</defs>','',open(order[i]+'.svg').read(),flags=re.S).replace('<svg ','<svg class="fondo" ',1); parts[k]=s; i+=1
open('carrusel.html','w').write(''.join(parts))
