import json,sys
src,dst=sys.argv[1],sys.argv[2]
c=json.load(open(src)); dur=float(sys.argv[3])
by={}
for x in c['sfx']:
    if x['type']=='swipe': x['type']='whoosh'
    by.setdefault(x['type'],[]).append(x)
out=[]
for t,L in by.items():
    if len(L)<=2: out+=L; continue
    # strongest first; among ties pick two far apart
    L=sorted(L,key=lambda x:-x.get('db',0))
    top=L[0].get('db',0); cand=[x for x in L if x.get('db',0)>=top-2] or L
    if len(cand)<2: cand=L
    best=max(((a,b) for i,a in enumerate(cand) for b in cand[i+1:]),key=lambda p:abs(p[0]['t']-p[1]['t']))
    out+=list(best)
out.sort(key=lambda x:x['t'])
for x in out:
    if x['type'] in('whoosh','swipe'): x['db']=min(x.get('db',0),-10)
c['sfx']=out
json.dump(c,open(dst,'w'),indent=1)
from collections import Counter
print(Counter(x['type'] for x in out)); print([ (x['type'],x['t']) for x in out])
