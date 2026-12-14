import math,sys,os,io,urllib.request,numpy as np
from PIL import Image
def t(lon,lat,z):
  n=2**z; x=(lon+180)/360*n; y=(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n; return x,y
def fetch(lon0,lat0,lon1,lat1,z,name):
  x0,y0=t(lon0,lat1,z); x1,y1=t(lon1,lat0,z)
  X0,Y0,X1,Y1=int(x0),int(y0),int(x1),int(y1)
  H=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256),np.float32)
  for X in range(X0,X1+1):
    for Y in range(Y0,Y1+1):
      p=f'dl/t{z}_{X}_{Y}.png'
      if not os.path.exists(p):
        urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{X}/{Y}.png',p)
      a=np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
      H[(Y-Y0)*256:(Y-Y0+1)*256,(X-X0)*256:(X-X0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
  # crop exact
  cx0=int((x0-X0)*256); cy0=int((y0-Y0)*256); cx1=int((x1-X0)*256); cy1=int((y1-Y0)*256)
  H=H[cy0:cy1,cx0:cx1]
  np.save(name+'.npy',H); print(name,H.shape,H.min(),H.max())
  v=np.clip(H,0,None); im=(255*(v/max(1,v.max()))**0.6).astype(np.uint8); im[H<=0.5]=0
  Image.fromarray(im).save(name+'.png')
args=sys.argv[1:]
fetch(*map(float,args[:4]),int(args[4]),args[5])
