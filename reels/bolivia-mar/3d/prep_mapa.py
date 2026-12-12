# Recorta el ráster Natural Earth (color natural + relieve) y arma el mapa de alturas (Terrarium) de Sudamérica.
# Uso (desde reels/bolivia-mar/3d): bajar y descomprimir en /tmp/fabrica-bolivia/ne los zip de Natural Earth
# 10m_raster/NE1_HR_LC_SR_W, 10m_cultural/ne_10m_admin_0_countries y 10m_physical/ne_10m_lakes; luego python3 prep_mapa.py
import tifffile, numpy as np, math, io, os, urllib.request, json, shapefile
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
B='/tmp/fabrica-bolivia'  # carpeta de trabajo con las descargas
LON0,LON1,LAT0,LAT1=-84.0,-32.0,14.0,-58.0   # oeste, este, norte, sur
OUT='datos'
im=tifffile.memmap(B+'/ne/NE1_HR_LC_SR_W.tif')
print(im.shape,im.dtype)
px=lambda lon:int(round((lon+180)*60)); py=lambda lat:int(round((90-lat)*60))
crop=np.array(im[py(LAT0):py(LAT1),px(LON0):px(LON1),:3])
Image.fromarray(crop).save(OUT+'/sa_color_full.jpg',quality=92)
Image.fromarray(crop).resize((crop.shape[1]*2//3,crop.shape[0]*2//3),Image.LANCZOS).save(OUT+'/sa_color.jpg',quality=90)
# alturas
Z=6; os.makedirs(B+'/tiles',exist_ok=True)
def tx(lon): return (lon+180)/360*2**Z
def ty(lat): r=math.radians(lat); return (1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*2**Z
x0,x1=int(tx(LON0)),int(tx(LON1)); y0,y1=int(ty(LAT0)),int(ty(LAT1))
tiles={}
for x in range(x0,x1+1):
  for y in range(y0,y1+1):
    f=f'{B}/tiles/{Z}_{x}_{y}.png'
    if not os.path.exists(f):
      urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',f)
    a=np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
    tiles[(x,y)]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
# muestreo a 20 px/grado
R=20; W=int((LON1-LON0)*R); H=int((LAT0-LAT1)*R)
lons=LON0+(np.arange(W)+0.5)/R; lats=LAT0-(np.arange(H)+0.5)/R
hm=np.zeros((H,W),np.float32)
for j,lat in enumerate(lats):
  fy=ty(lat); ty_=int(fy); py_=min(255,int((fy-ty_)*256))
  for i,lon in enumerate(lons):
    fx=tx(lon); tx_=int(fx); px_=min(255,int((fx-tx_)*256))
    hm[j,i]=tiles[(tx_,ty_)][py_,px_]
hm=np.maximum(hm,-200)
print('alt',hm.min(),hm.max())
# guardar 16 bits en PNG (metros + 1000)
Image.fromarray(np.clip(hm+1000,0,65535).astype(np.uint16)).save(OUT+'/sa_height.png')
# fronteras: Bolivia, Chile, Perú, Argentina (polígonos lon/lat)
sf=shapefile.Reader(B+'/ne/ne_10m_admin_0_countries.shp')
want={'BOL','CHL','PER','ARG','BRA','PRY'}
geo={}
fields=[f[0] for f in sf.fields[1:]]
for sr in sf.iterShapeRecords():
  rec=dict(zip(fields,sr.record)); iso=rec['ADM0_A3']
  if iso in want:
    s=sr.shape; parts=list(s.parts)+[len(s.points)]
    rings=[s.points[parts[k]:parts[k+1]] for k in range(len(parts)-1)]
    rings=[[(round(x,3),round(y,3)) for x,y in r[::2]] for r in rings if len(r)>40]
    geo[iso]=rings
json.dump({'bounds':[LON0,LON1,LAT0,LAT1],'countries':geo},open(OUT+'/geo.json','w'))
print({k:len(v) for k,v in geo.items()})
# alturas en 8 bits (0..6500 m) para el shader
h=np.asarray(Image.open(OUT+'/sa_height.png')).astype(np.float32)-1000
from PIL import ImageFilter
Image.fromarray(np.clip(h/6500*255,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)).save(OUT+'/sa_h8.png')
