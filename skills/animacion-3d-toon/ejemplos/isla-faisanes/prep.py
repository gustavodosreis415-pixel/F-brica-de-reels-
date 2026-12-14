import math,json,base64,numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
LON0,LAT0=-1.7661,43.3422
KX=111.32*math.cos(math.radians(LAT0)); KZ=111.13
def merc(l): return np.log(np.tan(np.radians(l))+1/np.cos(np.radians(l)))
DEMS={'eur':(-14,34,34,61),'pyr':(-5.0,41.6,3.6,44.8),'loc':(-1.84,43.31,-1.69,43.385)}
def sample_dem(name,lon,lat):
  lon0,lat0,lon1,lat1=DEMS[name]; H=np.load(name+'.npy'); h,w=H.shape
  x=(lon-lon0)/(lon1-lon0)*w-0.5; y=(merc(lat1)-merc(lat))/(merc(lat1)-merc(lat0))*h-0.5
  return ndimage.map_coordinates(H,[y,x],order=1,mode='nearest')
ED=np.asarray(Image.open('dl/earth_day.jpg').convert('RGB')).astype(np.float32)/255
EDb=np.stack([ndimage.gaussian_filter(ED[...,c],1.2) for c in range(3)],-1)
def sample_ed(lon,lat):
  x=(lon+180)/360*4096-0.5; y=(90-lat)/180*2048-0.5
  return np.stack([ndimage.map_coordinates(EDb[...,c],[y,x],order=3,mode='nearest') for c in range(3)],-1)
def grid(name,W,Hh):
  lon0,lat0,lon1,lat1=DEMS[name]
  lon=np.linspace(lon0,lon1,W)[None,:].repeat(Hh,0); lat=np.linspace(lat1,lat0,Hh)[:,None].repeat(W,1)
  return lon,lat
def shade(hm,cell_m,ex,light=(-0.6,0.75)):
  gy,gx=np.gradient(hm*ex,cell_m)
  n=np.stack([-gx,-gy,np.ones_like(hm)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
  L=np.array([light[0],light[1],0.9]); L/=np.linalg.norm(L)
  return np.clip((n*L).sum(-1),0,1), n[...,2]
rnd=np.random.default_rng(3)
ISL={};URB=[None];M_=[None]
TOWNS=[(-1.790,43.338,1.6),(-1.775,43.360,1.2),(-1.792,43.366,0.7),(-1.760,43.338,0.45),(-1.755,43.343,0.35),(-1.744,43.334,0.25)]
def noise(shape,s):
  return ndimage.gaussian_filter(rnd.standard_normal(shape),s)*s*0.9
def colorize(name,W,Hh,ex,sea_from_ed=True,local=False):
  lon,lat=grid(name,W,Hh); hm=sample_dem(name,lon,lat)
  cell=(DEMS[name][2]-DEMS[name][0])*KX*1000/W
  hm=ndimage.gaussian_filter(hm,2.5) if local else hm
  sh,nz=shade(np.maximum(hm,0),cell,ex)
  sea=hm<=0.3
  if local:
    base=np.zeros((Hh,W,3),np.float32)
    g=np.array([0.47,0.62,0.30]); f=np.array([0.24,0.40,0.20]); fld=np.array([0.62,0.68,0.38])
    n1=noise((Hh,W),6); n2=noise((Hh,W),2)
    forest=np.clip((1-nz)*9+n1*0.8-0.2,0,1)
    base=g*(1-forest[...,None])+f*forest[...,None]
    fields=np.clip(n2*2,0,1)[...,None]*(1-forest[...,None])
    base=base*(1-fields*0.5)+fld*fields*0.5
  else:
    base=sample_ed(lon,lat)
    # boost & warm
    base=np.clip((base-0.04)*1.35,0,1)
    alt=np.clip((hm-1500)/1500,0,1)[...,None]
    base=base*(1-alt*0.6)+np.array([0.55,0.50,0.44])*alt*0.6
    snow=np.clip((hm-2900)/500,0,1)[...,None]
    base=base*(1-snow*0.8)+np.array([0.93,0.94,0.96])*snow*0.8
    base*= (1+noise((Hh,W),1.5)[...,None]*0.15)
  light=0.45+0.75*sh
  global sh_loc; sh_loc=sh
  col=base*light[...,None]
  # sea
  depth=np.clip(-hm/3000,0,1)[...,None]
  seac=np.array([0.20,0.55,0.70])*(1-depth)+np.array([0.07,0.24,0.47])*depth
  if local: seac=np.array([0.22,0.50,0.58])+np.zeros_like(col)
  col=np.where(sea[...,None],seac,col)
  return col,hm,sea
def hgt_grid(name,W,Hh,local=False,water=None):
  lon,lat=grid(name,W,Hh); hm=sample_dem(name,lon,lat)
  return hm
out={}
for name,(TW,TH),(MW,MH) in [('eur',(2048,1580),(480,300)),('pyr',(3072,1572),(700,358)),('loc',(2430,1666),(486,333))]:
  local=name=='loc'
  col,hm,sea=colorize(name,TW,TH,{'eur':6,'pyr':3,'loc':1.5}[name],local=local)
  if local:
    # river mask: connected low area from the estuary; dilate
    lab,_=ndimage.label(sea); l=lab[int(TH*0.12),int(TW*0.02)] if sea[int(TH*0.12),int(TW*0.02)] else 0
    print('estuary label',l)
    m=sea.copy()
    lab,n=ndimage.label(m); sizes=ndimage.sum(m,lab,range(1,n+1)); keep=[i+1 for i,v in enumerate(sizes) if v>120]; m=np.isin(lab,keep)
    m=ndimage.binary_closing(m,iterations=14)
    m=ndimage.binary_dilation(m,iterations=4)
    # widen around island
    ix=(LON0-DEMS['loc'][0])/(DEMS['loc'][2]-DEMS['loc'][0])*TW; iy=(DEMS['loc'][3]-LAT0)/(DEMS['loc'][3]-DEMS['loc'][1])*TH
    yy,xx=np.mgrid[0:TH,0:TW]; cellm=(DEMS['loc'][2]-DEMS['loc'][0])*KX*1000/TW
    near=((xx-ix)**2+(yy-iy)**2)<(260/cellm)**2
    sel=m&near; py,px=np.nonzero(sel); cx,cy=px.mean(),py.mean(); C=np.cov(np.stack([px-cx,py-cy])); ev,evec=np.linalg.eigh(C); d=evec[:,-1]
    print('island near mask center px',cx,cy,'dir',d, 'island px',ix,iy)
    ang=math.atan2(d[1],d[0])
    # carve an elongated lake around island position (130 m wide x 420 m long)
    u=(xx-ix)*d[0]+(yy-iy)*d[1]; v=-(xx-ix)*d[1]+(yy-iy)*d[0]
    m|= (np.abs(u)<230/cellm)&(np.abs(v)<(44/cellm)*np.sqrt(np.clip(1-(u*cellm/260)**2,0,1))+ (24/cellm))
    from PIL import ImageDraw as _D
    up=np.load('upriver.npy'); rim=Image.new('L',(TW,TH),0); dr=_D.Draw(rim)
    dr.line([tuple(p) for p in up],fill=255,width=13,joint='curve')
    m|=np.asarray(rim)>0
    m=ndimage.binary_closing(m,iterations=6)
    ISL['ang']=ang; ISL['cellm']=cellm
    # urban
    urb=np.zeros((TH,TW),np.float32)
    lonA,latA=grid('loc',TW,TH)
    for lo,la,r in TOWNS:
      dd=np.hypot((lonA-lo)*KX,(latA-la)*KZ)
      urb=np.maximum(urb,np.clip(1-dd/r,0,1)**0.6)
    urb=np.clip(urb*1.6+noise((TH,TW),3)*0.6-0.25,0,1)*(~m)
    blocks=(noise((TH,TW),1.2)>0.0)
    uc=np.where(blocks[...,None],np.array([0.80,0.74,0.66]),np.array([0.62,0.60,0.58]))*(0.55+0.6*sh_loc[...,None])
    col=col*(1-urb[...,None]*0.85)+uc*urb[...,None]*0.85
    URB[0]=urb; M_[0]=m; np.save('locmask.npy',m); np.save('loch.npy',hm)
    pass
    sea=m
    wc=np.array([0.22,0.52,0.62])
    sand=ndimage.binary_dilation(m,iterations=3)&~m
    col[m]=wc; col[sand]=np.array([0.72,0.68,0.52])
  col=np.clip(col,0,1)
  Image.fromarray((col*255).astype(np.uint8)).save(f'web/tex_{name}.jpg',quality=90)
  hg=hgt_grid(name,MW,MH)
  if local:
    mm=np.asarray(Image.fromarray(sea.astype(np.uint8)*255).resize((MW,MH),Image.BILINEAR))>100
    hg=np.where(mm,-4.0,np.maximum(hg,2.5))
    hg=ndimage.gaussian_filter(hg,0.7)
    hg=np.where(mm,np.minimum(hg,-2),np.maximum(hg,2.0))
  else:
    hg=np.maximum(hg,0); hg[hg<5]=0
  lon0,lat0,lon1,lat1=DEMS[name]
  out[name]=dict(w=MW,h=MH,x0=(lon0-LON0)*KX,x1=(lon1-LON0)*KX,z0=-(lat1-LAT0)*KZ,z1=-(lat0-LAT0)*KZ,data=base64.b64encode(hg.astype(np.float32).tobytes()).decode())
  print(name,hg.min(),hg.max())
# border line
d=json.load(open('../geo/ne_10m_admin_0_boundary_lines_land.geojson'))
segs=[]
for f in d['features']:
  p=f['properties']; ab={p['ADM0_A3_L'],p['ADM0_A3_R']}
  if ab=={'ESP','FRA'} or ab=={'FRA','AND'}:
    g=f['geometry']; L=g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
    for l in L:
      if abs(l[0][0]-l[-1][0])<1e-6 and abs(l[0][1]-l[-1][1])<1e-6: print('ring skipped',len(l)); continue
      segs.append(l)
# chain segments from Hendaye (west) to east
segs=[s for s in segs]
start=min((p for s in segs for p in (s[0],s[-1])),key=lambda p:p[0])
chain=[];cur=start;used=set()
while True:
  best=None
  for i,s in enumerate(segs):
    if i in used: continue
    for rev in (0,1):
      q=s[-1] if rev else s[0]
      dd=(q[0]-cur[0])**2+(q[1]-cur[1])**2
      if best is None or dd<best[0]: best=(dd,i,rev)
  if best is None or best[0]>0.05**2: break
  _,i,rev=best; used.add(i); s=segs[i][::-1] if rev else segs[i]; chain+=s; cur=s[-1]
print('border pts',len(chain),chain[0],chain[-1],'unused',len(segs)-len(used))
out['border']=[[round((a-LON0)*KX,3),round(-(b-LAT0)*KZ,3)] for a,b in chain]
lon0,lat0,lon1,lat1=DEMS['loc']; TW,TH=2430,1666
urb=URB[0]; m=M_[0]; cellm=ISL['cellm']
Hl=sample_dem('loc',*grid('loc',TW,TH)); gy,gx=np.gradient(Hl,cellm); slope=np.hypot(gx,gy)
houses=[];occ=np.zeros((TH//4+1,TW//4+1),bool)
r2=np.random.default_rng(7)
for k in range(60000):
  x=r2.integers(0,TW); y=r2.integers(0,TH)
  if urb[y,x]<0.35 or m[y,x] or slope[y,x]>0.25 or r2.random()>urb[y,x]: continue
  if occ[y//4,x//4]: continue
  occ[max(0,y//4-1):y//4+2,max(0,x//4-1):x//4+2]=True
  # keep distance from water
  if m[max(0,y-6):y+7,max(0,x-6):x+7].any(): continue
  lo=lon0+(x+0.5)/TW*(lon1-lon0); la=lat1-(y+0.5)/TH*(lat1-lat0)
  houses.append([round((lo-LON0)*KX,4),round(-(la-LAT0)*KZ,4),round(float(r2.random()),3),round(float(r2.random()),3)])
  if len(houses)>=2600: break
trees=[]
for k in range(80000):
  x=r2.integers(0,TW); y=r2.integers(0,TH)
  if m[max(0,y-3):y+4,max(0,x-3):x+4].any() or urb[y,x]>0.2: continue
  if r2.random()>0.25: continue
  lo=lon0+(x+0.5)/TW*(lon1-lon0); la=lat1-(y+0.5)/TH*(lat1-lat0)
  trees.append([round((lo-LON0)*KX,4),round(-(la-LAT0)*KZ,4),round(float(r2.random()),3)])
  if len(trees)>=9000: break
print('houses',len(houses),'trees',len(trees))
out['houses']=houses; out['trees']=trees; out['isl']=dict(ang=ISL['ang'])
# near high-res patch
NX0,NX1,NZ0,NZ1=-0.7,0.7,-0.52,0.52; NW,NH=351,261
xs=np.linspace(NX0,NX1,NW); zs=np.linspace(NZ0,NZ1,NH)
XX,ZZ=np.meshgrid(xs,zs)
lonN=LON0+XX/KX; latN=LAT0-ZZ/KZ
hn=sample_dem('loc',lonN,latN)
ME=ndimage.binary_erosion(M_[0],iterations=3)
yy2,xx2=np.mgrid[0:TH,0:TW]; ixp=(LON0-lon0)/(lon1-lon0)*TW; iyp=(lat1-LAT0)/(lat1-lat0)*TH
dd=np.array([math.cos(ISL['ang']),math.sin(ISL['ang'])]); u2=(xx2-ixp)*dd[0]+(yy2-iyp)*dd[1]; v2=-(xx2-ixp)*dd[1]+(yy2-iyp)*dd[0]
c5=ISL['cellm']; near_isl=np.abs(u2)<300/c5
ME=np.where(near_isl,False,ME)|((np.abs(u2)<235/c5)&(np.abs(v2)<(44/c5)*np.sqrt(np.clip(1-(u2*c5/265)**2,0,1))+(24/c5)))
# connect lake ends to eroded river with a channel along the river axis
ME|=(np.abs(u2)<420/c5)&(np.abs(v2)<30/c5)
mk=ndimage.gaussian_filter(ME.astype(np.float32),1.2)
px=(lonN-lon0)/(lon1-lon0)*TW-0.5; py=(lat1-latN)/(lat1-lat0)*TH-0.5
mv=ndimage.map_coordinates(mk,[py,px],order=1)
land=np.maximum(ndimage.gaussian_filter(hn,1.5),2.6)
sm=np.clip((mv-0.35)/0.3,0,1)
hn=land*(1-sm)+(-4.0)*sm
out['near']=dict(w=NW,h=NH,x0=NX0,x1=NX1,z0=NZ0,z1=NZ1,data=base64.b64encode(hn.astype(np.float32).tobytes()).decode())
out['K']=dict(KX=KX,KZ=KZ,LON0=LON0,LAT0=LAT0)
open('web/hgt.js','w').write('window.HGT='+json.dumps(out)+';')
