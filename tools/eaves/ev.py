# picks the edges that really drip and packs them: x0 z0 x1 z1 (5 cm steps from the middle of the square), height of the lip, floor at both ends (cm)
import json,math,base64,struct,collections,sys
r=json.load(open('bake.json')); C=json.load(open('c.json')) if 0 else None
import re
E=r['out']; out=[]; K=collections.Counter()
for no,x0,z0,x1,z1,y,ox,oz,run,wd in E:
    n=len(run); L=math.hypot(x1-x0,z1-z0)
    def ok(q):
        if not q: return False
        if no=='64': return wd>=.15 and 8.9<q[2]<9.5 and L>9
        h=q[2]-q[0]
        return wd>=.35 and h>=1.7 and (.3<=q[1]<=5 and h<=(9.6 if no=='31' else 6.5) or q[1]>5 and no in('65','31') and h<4)
    i=0
    while i<n:
        if not ok(run[i]): i+=1; continue
        j=i
        while j+1<n and ok(run[j+1]) and abs(run[j+1][0]-run[j][0])<.09 and abs(run[j+1][2]-run[j][2])<.05: j+=1
        a,b=i/n,(j+1)/n; q=run[i:j+1]
        out.append([no,x0+(x1-x0)*a+ox*.05,z0+(z1-z0)*a+oz*.05,x0+(x1-x0)*b+ox*.05,z0+(z1-z0)*b+oz*.05,min(t[2] for t in q),q[0][0],q[-1][0],q[len(q)//2][1],wd]); K[no]+=L*(b-a); i=j+1

# one edge where several lie on top of each other (box, trim, lettered band): the outermost, longest first
cu,su=.8181497,.5750053
out.sort(key=lambda e:-math.hypot(e[3]-e[1],e[4]-e[2])); seen=set(); keep=[]; m=0
from PIL import Image
W=Image.open('../rainw/wet.webp').convert('RGB').load(); CX,CZ=None,None
g=json.load(open('site.json')); CX,CZ=g['c']
def op(x,z):
    a,b=x-CX,z-CZ; u=a*g['cu']+b*g['su']; v=b*g['cu']-a*g['su']; i,j=int((u+220)*2),int((v+220)*2)
    return W[i,j][1]/255 if 0<=i<880 and 0<=j<880 else 0
for e in out:
    no,x0,z0,x1,z1,y,f0,f1,dp,wd=e; L=math.hypot(x1-x0,z1-z0); n=max(1,round(L/.25)); run=[]; tx,tz=(x1-x0)/L,(z1-z0)/L; ox,oz=tz,-tx
    P=[(x0+(x1-x0)*(i+.5)/n,z0+(z1-z0)*(i+.5)/n) for i in range(n)]
    good=[]
    for x,z in P:
        c=(round(x/.3),round(z/.3)); dup=any((c[0]+a,c[1]+b,round(y)+k) in seen for a in(-1,0,1) for b in(-1,0,1) for k in(-1,0,1))
        good.append(not dup and max(op(x+ox*.8,z+oz*.8),op(x-ox*.8,z-oz*.8),op(x,z))>.6)
    i=0
    while i<n:
        if not good[i]: i+=1; continue
        j=i
        while j+1<n and good[j+1]: j+=1
        a,b=i/n,(j+1)/n
        if L*(b-a)>=.3: keep.append([no,x0+(x1-x0)*a,z0+(z1-z0)*a,x0+(x1-x0)*b,z0+(z1-z0)*b,y,f0+(f1-f0)*a,f0+(f1-f0)*b,dp]); m+=L*(b-a)
        i=j+1
    for x,z in P: seen.add((round(x/.3),round(z/.3),round(y)))
K=collections.Counter()
for e in keep: K[e[0]]+=math.hypot(e[3]-e[1],e[4]-e[2])
print(len(keep),round(m),[(k,round(v)) for k,v in K.most_common(60)])
json.dump(keep,open('eaves.json','w'))
I=[]
for no,x0,z0,x1,z1,y,f0,f1,dp in keep: I+=[round((x0-CX)*50),round((z0-CZ)*50),round((x1-CX)*50),round((z1-CZ)*50),round(y*100),round(f0*100),round(f1*100)]
b=base64.b64encode(struct.pack('<%dh'%len(I),*I)).decode(); open('eaves.b64','w').write(b); print('bytes',len(b),'max',max(map(abs,I)))
