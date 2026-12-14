import numpy as np, heapq, json
h=np.load('loch.npy'); H,W=h.shape; s=4
g=h[::s,::s]; gh,gw=g.shape
cost=1+np.clip(g,0,None)**1.6
start=(950//s,1250//s); goal=(gh-1,1676//s)
D=np.full(g.shape,np.inf); D[start]=0; prev={}; pq=[(0,start)]
while pq:
  d,u=heapq.heappop(pq)
  if u==goal: break
  if d>D[u]: continue
  for dy in(-1,0,1):
    for dx in(-1,0,1):
      if dy==dx==0: continue
      v=(u[0]+dy,u[1]+dx)
      if not(0<=v[0]<gh and 0<=v[1]<gw): continue
      nd=d+cost[v]*(1.414 if dy and dx else 1)
      if nd<D[v]: D[v]=nd; prev[v]=u; heapq.heappush(pq,(nd,v))
p=[goal]
while p[-1]!=start: p.append(prev[p[-1]])
p=p[::-1]
pts=np.array([(x*s,y*s) for y,x in p],float)
# smooth
from scipy.ndimage import gaussian_filter1d
pts=np.stack([gaussian_filter1d(pts[:,0],3,mode='nearest'),gaussian_filter1d(pts[:,1],3,mode='nearest')],1)
np.save('upriver.npy',pts); print(len(pts), pts[::20].astype(int).tolist())
