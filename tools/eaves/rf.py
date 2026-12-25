import json,math,collections
from PIL import Image
r=json.load(open('bake.json')); g=json.load(open('site.json')); CX,CZ=g['c']; cu,su=g['cu'],g['su']
W=Image.open('../rainw/wet.webp').convert('RGB').load()
def uv(x,z): a,b=x-CX,z-CZ; return a*cu+b*su,b*cu-a*su
def G(u,v):
    i,j=int((u+220)*2),int((v+220)*2); return W[i,j][1]/255 if 0<=i<880 and 0<=j<880 else 0
# overhang edges that are free below
free=collections.defaultdict(list)
for e in r['out']:
    if any(q and .8<=q[1] for q in e[8]): free[e[0]].append(e)
out=[];K=collections.Counter()
for q in r['roofs']:
    no=q[0];P=q[1:]; y=max(p[1] for p in P); U=[uv(p[0],p[2]) for p in P]
    A=abs(sum(U[i][0]*U[(i+1)%4][1]-U[(i+1)%4][0]*U[i][1] for i in range(4)))/2
    per=[math.dist(U[i],U[(i+1)%4]) for i in range(4)]; dep=A/max(per)
    if dep<.85 or max(per)<1.2: continue
    # open below: sample inside points: mask says open sky
    S=[(a,b) for a in(.2,.5,.8) for b in(.2,.5,.8)]
    m=[G(*( (1-a)*(1-b)*U[0][k]+a*(1-b)*U[1][k]+a*b*U[2][k]+(1-a)*b*U[3][k] for k in(0,1))) for a,b in S]
    if sum(v>.5 for v in m)<4: continue
    # some long edge is free with depth
    ok=0
    for e in free[no]:
        for i in range(4):
            if math.hypot(e[1]-P[i][0],e[2]-P[i][2])<.05 and math.hypot(e[3]-P[(i+1)%4][0],e[4]-P[(i+1)%4][2])<.05:
                d=[t for t in e[8] if t and .7<=t[1]]; 
                if d and max(per)*.5<per[i]: ok=max(ok,sorted(x[2]-x[0] for x in d)[0])
    if not ok or ok>6: continue
    out.append((no,[round(x,2) for p in U for x in p],round(dep,2),round(max(per),1),round(ok,1))); K[no]+=A
print(len(out),K); 
for o in out: print(o)
json.dump([o[1] for o in out],open('roofs.json','w'))
u,v=uv(-80.8,-12.1); print('36 shelter',u,v,[[round(G(u+a,v+b),2) for a in(-3,-2,-1,0,1,2,3)] for b in(-1,-.5,0,.5,1)])
R=[o[1] for o in out]; R.append([c for p in ((-78.969,-14.745),(-83.633,-10.675),(-82.588,-9.477),(-77.923,-13.546)) for c in uv(*p)])
s='['+','.join('['+','.join(('%.1f'%x).replace('.0','').replace('-0.','-.').replace('0.','.') if abs(x)<1 else ('%.1f'%x).replace('.0','') for x in q)+']' for q in R)+']'
open('roofs.txt','w').write(s); print(len(s),s[:200])
