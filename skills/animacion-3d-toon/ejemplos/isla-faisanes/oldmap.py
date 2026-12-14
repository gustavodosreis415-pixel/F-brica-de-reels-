import numpy as np, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage
m=np.load('locmask.npy'); hm=np.load('loch.npy'); H,W=m.shape
rnd=np.random.default_rng(11)
def nz(s,a): return ndimage.gaussian_filter(rnd.standard_normal((H,W)),s)*s*a
paper=np.array([0.87,0.77,0.57])
base=paper[None,None,:]*(1+nz(40,0.02)[...,None]+nz(6,0.04)[...,None])
yy,xx=np.mgrid[0:H,0:W]; vig=((xx/W-0.5)**2+(yy/H-0.5)**2); base*=(1-vig*0.5)[...,None]
# water
dist=ndimage.distance_transform_edt(m)
water=np.array([0.74,0.72,0.60])
col=np.where(m[...,None],water,base)
bands=(m)&(dist<40)&((dist.astype(int)%9)<2)
col[bands]=col[bands]*0.78
# hill hachures
gy,gx=np.gradient(ndimage.gaussian_filter(hm,2),5.0); sl=np.hypot(gx,gy)
hach=(~m)&(rnd.random((H,W))<np.clip(sl*1.6,0,0.55))
ink=np.array([0.36,0.25,0.15])
col[hach]=col[hach]*0.55+ink*0.45
# coast line
edge=m^ndimage.binary_erosion(m,iterations=3)
col[edge]=ink
img=Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8))
d=ImageDraw.Draw(img)
F=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf',s)
c=(70,45,25)
d.text((1197-230,950-300),'FRANCIA',font=F(64),fill=c)
d.text((1197-330,950+170),'ESPAÑA',font=F(64),fill=c)
d.text((1197+40,950-62),'Bidasoa',font=F(34),fill=c)
d.text((1197-120,950+40),'Isla de los Faisanes',font=F(22),fill=c)
d.text((180,120),'Golfo de Vizcaya',font=F(70),fill=c)
# compass rose
cx,cy,r=1197+260,950+280,70
for a in range(0,360,45):
  L=r if a%90==0 else r*0.6; ang=math.radians(a)
  p=[(cx+math.cos(ang)*L,cy-math.sin(ang)*L),(cx+math.cos(ang+0.25)*r*0.18,cy-math.sin(ang+0.25)*r*0.18),(cx,cy),(cx+math.cos(ang-0.25)*r*0.18,cy-math.sin(ang-0.25)*r*0.18)]
  d.polygon(p,outline=c,fill=(120,80,45) if a%90==0 else None)
d.ellipse((cx-r*0.75,cy-r*0.75,cx+r*0.75,cy+r*0.75),outline=c,width=3)
d.text((cx-18,cy-r-70),'N',font=F(56),fill=c)
d.rectangle((30,30,W-30,H-30),outline=c,width=8); d.rectangle((52,52,W-52,H-52),outline=c,width=3)
ix,iy,ang=1197,950,0.058
import math as _m
pts=[]
for k in range(40):
  t=k/40*2*_m.pi; u=22.4*_m.cos(t); v=3.6*_m.sin(t)*(1-0.3*_m.cos(t))
  pts.append((ix+u*_m.cos(-ang)-v*_m.sin(-ang)*-1,iy+u*_m.sin(-ang)*-1+v))
d.polygon(pts,fill=(205,180,130),outline=c)
img=img.filter(ImageFilter.GaussianBlur(0.7))
# folds
a=np.asarray(img).astype(np.float32)/255
for fx in (W//3,2*W//3): a[:,fx-3:fx+3]*=0.85
a[H//2-3:H//2+3,:]*=0.87
Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save('web/tex_old.jpg',quality=88)
im=Image.open('web/tex_old.jpg'); im.thumbnail((800,800)); im.save('prev_old.jpg')
