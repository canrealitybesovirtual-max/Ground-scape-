import sys
from parts import *
from prev import shots
H=2.55; X0,X1,Y0,Y1=.25,4.45,1.58,10.2; Dd=1.42
poly=[(X0,Y0),(X1,Y0),(X1,Y1),(X0,Y1)]; r=Room('27','izakaya',poly,H,(-69.8,-41.7),floor=1.08,seed=27); r.sky=.4
pl=(228,206,170); wd=(170,112,72); wdD=(92,62,44)
slab(r,poly,0,'slate',col=(214,204,196)); slab(r,poly,H,'oak',up=False,col=(150,120,100))
w=.86; a=.2; dx0,dx1=a+2*w,a+3*w
hs=[(0.02,dx0-X0-.03,.85,1.98),(dx0-X0+.02,dx1-X0-.02,0,1.98),(dx1-X0+.03,X1-X0-.02,.85,1.98)]
def wal(p,q,holes=()):
    wallq(r,p,q,0,.9,'oak',(176,134,108),holes); wallq(r,p,q,.9,H,'plaster',pl,holes); A,B_=np.array(p,float),np.array(q,float); t=(B_-A)/np.linalg.norm(B_-A); n=np.array([-t[1],t[0]]); L=np.linalg.norm(B_-A); cut=[v for h in holes if h[2]<.9 for v in h[:2]]; S_=[0]+cut+[L]
    for s0,s1 in zip(S_[::2],S_[1::2]):
        P=lambda s,d,z:(*(A+t*s+n*d),z); r.quad(P(s1,.02,.88),P(s0,.02,.88),P(s0,.02,.94),P(s1,.02,.94),'',wdD); r.quad(P(s1,.02,.94),P(s0,.02,.94),P(s0,0,.94),P(s1,0,.94),'',wdD)
wal((X0,Y0),(X1,Y0),hs); wal((X1,Y0),(X1,Y1)); wal((X1,Y1),(X0,Y1)); wal((X0,Y1),(X0,Y0))
for h in hs: slot(r,(X0,Y0),(X1,Y0),h,.08,'',wdD,sill=h[2]>0)
r.quad((dx0,Dd,0),(dx1,Dd,0),(dx1,Y0,0),(dx0,Y0,0),'slate',(214,204,196))
# lattice panes of the front, inner side
for i in (0,1,3,4):
    p,q=a+i*w,a+(i+1)*w; r.pane((q,1.425,.85),(p,1.425,.85),(p,1.425,1.98),(q,1.425,1.98),.3)
    for j in range(1,5): x=p+j*w/5; r.box(x-.01,x+.01,1.43,1.45,.85,1.98,'',wdD,faces='xXY')
for i in (1,4): x=a+i*w; r.box(x-.03,x+.03,1.43,1.52,.85,1.98,'',wdD,faces='xXY')
for p,q in ((a,dx0-.0),(dx1,a+5*w)): r.box(p,q,1.36,1.42,.82,.88,'',(88,64,48),faces='yZz')
# sliding door
r.cur=0; y0,y1=1.485,1.52; r.box(dx0-.01,dx0+.05,y0,y1,.015,2.0,'',wdD); r.box(dx1-.05,dx1+.02,y0,y1,.015,2.0,'',wdD); r.box(dx0+.05,dx1-.05,y0,y1,.015,.3,'oak',(176,120,86)); r.box(dx0+.05,dx1-.05,y0,y1,1.93,2.0,'',wdD)
for j in range(1,5): x=dx0+j*w/5; r.box(x-.008,x+.008,y0+.004,y1-.004,.3,1.93,'',wdD,faces='xXyY')
r.box(dx1-.045,dx1-.02,y0-.006,y1+.006,.85,1.1,'',(26,24,24)); r.lg[0]=[dx0+.05,1.503,.3,dx1-.05,1.503,.3,dx1-.05,1.503,1.93,dx0+.05,1.503,1.93,.3]; r.cur=None
# counter: along the kitchen and round its front end
cx=1.62; cy=3.15; cyE=8.2
for b in ((cx,cx+.09,cy,cyE),(X0,cx,cy,cy+.09)): r.box(b[0],b[1],b[2],b[3],0,.98,'oak',(190,134,96),faces='xXyY')
r.box(cx-.06,cx+.46,cy-.37,cyE,.98,1.02,'oak',(240,190,146),.5,faces='XYZzy'); r.box(X0,cx-.06,cy-.37,cy+.15,.98,1.02,'oak',(240,190,146),.5,faces='yYZz')
r.box(cx-.32,cx-.02,cy+.12,cyE,1.02,1.2,'oak',(200,146,106),.4,faces='xXyYZ'); r.box(X0,cx-.02,cy+.0,cy+.12,1.02,1.2,'oak',(200,146,106),.4,faces='xXyYZ')
for y in np.arange(cy+.5,cyE,.62): r.box(cx+.09,cx+.1,y-.012,y+.012,0,.98,'',wdD,faces='XyY')
r.rod((cx+.2,cy-.12,.2),(cx+.2,cyE,.2),.02,col=(70,62,58)); r.rod((X0,cy-.12,.2),(cx+.2,cy-.12,.2),.02,col=(70,62,58))
sts=[(2.34,y) for y in np.arange(3.5,8.0,.62)]+[(x,2.52) for x in (.6,1.2)]
for i,(x,y) in enumerate(sts): r.put('12','stool',x,y,rot=.3*i,sz=(.42,.44,.69))
# kitchen: range with pots, cold case on the counter, shelves
rng=Fix('12',(.1,.92,1.15,4.35,0,1.75),lambda t,n,m:(t[:,:,2]<.004).all(1)) if 0 else Fix('12',(.1,.95,1.15,4.35,0,1.75),drop=lambda t,n,m:(t[:,:,2]<.004).all(1)|((t[:,:,0]<.17).all(1)),o=(.15,2.75)); r.use(rng,X0,5.1,0)
r.box(X0,X0+.62,6.75,8.15,0,.86,'steel',(255,255,255),.5,faces='XyYZ'); r.box(X0,X0+.3,3.35,8.15,1.55,1.58,'oak',(170,120,88)); r.box(X0,X0+.3,3.35,8.15,1.95,1.98,'oak',(170,120,88))
lab=dict(jun=11,lem=12,red=13,whi=14,gin=15)
for i in range(34): 
    y=3.45+i*.137; k=(11,11,14,11,13,15,11,14)[i%8]; r.put('41','cond',X0+.15,y,1.58,rot=np.pi/2,cell=k,sz=(.078,.078,.3)); 
    if i%2==0: r.put('41','cond',X0+.15,y+.03,1.98,rot=np.pi/2,cell=(11,14,11,13)[i//2%4],sz=(.085,.085,.33))
for i in range(5):
    for j in range(5): r.put('41','plate',X0+.16+.0*j,6.95+i*.24,.862+j*.02,sz=(.2,.2,.04))
for i in range(10): r.put('41','tumb',X0+.42+(i%2)*.1,6.95+(i//2)*.1,.862,sz=(.085,.085,.15))
r.box(cx-.31,cx-.03,4.4,6.4,1.2,1.46,'',(196,202,204),.4,faces='Z'); 
for s in ((cx-.03,),): r.pane((cx-.03,4.4,1.2),(cx-.03,6.4,1.2),(cx-.03,6.4,1.46),(cx-.03,4.4,1.46)); r.pane((cx-.31,4.4,1.2),(cx-.03,4.4,1.2),(cx-.03,4.4,1.46),(cx-.31,4.4,1.46)); r.pane((cx-.03,6.4,1.2),(cx-.31,6.4,1.2),(cx-.31,6.4,1.46),(cx-.03,6.4,1.46))
food=[r.scell('41',6),r.scell('41',4),r.scell('41',5)]
for i in range(7): y=4.55+i*.28; r.box(cx-.29,cx-.05,y-.11,y+.11,1.205,1.225,'',(236,238,236),faces='xXyYZ'); r.quad((cx-.05,y-.1,1.232),(cx-.05,y+.1,1.232),(cx-.29,y+.1,1.232),(cx-.29,y-.1,1.232),cell=food[i%3])
r.quad((cx-.27,4.45,1.455),(cx-.27,6.35,1.455),(cx-.21,6.35,1.455),(cx-.21,4.45,1.455),'lamp',(255,232,200),em=.25,flip=True)
# on the counter
def seatset(x,y,rot): r.put('41','cond',x,y,1.02,rot=rot,cell=16,sz=(.055,.055,.17)); r.put('12','cond',x+.07*np.cos(rot),y+.07*np.sin(rot),1.02,rot=rot,cell=19,sz=(.045,.045,.09)); r.box(x-.05,x+.05,y-.18,y-.1,1.02,1.12,'',(40,34,32)); [r.rod((x-.02+i*.012,y-.14,1.1),(x-.02+i*.012,y-.14,1.2),.003,col=(214,184,140),n=4) for i in range(5)]
for y in (4.1,5.35,6.6,7.75): seatset(cx+.02,y,np.pi/2)
def beer(x,y,z,f=.8): r.turn(x,y,[(0,z),(.04,z),(.043,z+.15*f)],'',(232,168,44),g=.6,n=14,em=.06); r.turn(x,y,[(.043,z+.15*f),(.044,z+.17),(0,z+.175)],'',(250,248,238),n=14); r.rod((x+.045,y,z+.03),(x+.075,y,z+.05),.007,col=(226,232,232)); r.rod((x+.075,y,z+.05),(x+.075,y,z+.12),.007,col=(226,232,232)); r.rod((x+.075,y,z+.12),(x+.045,y,z+.14),.007,col=(226,232,232))
def dish(x,y,z,c): r.put('41','plate',x,y,z,sz=(.17,.17,.025)); t=np.linspace(0,2*np.pi,13); P=[(x,y,z+.027)]+[(x+.066*np.cos(q),y+.066*np.sin(q),z+.026) for q in t[:-1]]; v=r.add(np.array(P),[0,0,1],[[0,i+1,(i+1)%12+1] for i in range(12)],21,(255,255,255)); v['cell']=c; v['t']=[(.5,.5)]+[(.5+.32*np.cos(q),.5-.32*np.sin(q)) for q in t[:-1]]
beer(cx+.2,4.78,1.02); dish(cx+.2,4.55,1.02,food[0]); beer(cx+.22,7.2,1.02,.6); dish(cx+.2,7.42,1.02,food[2])
# tables on the right with stools
for i,y in enumerate((2.75,4.5,6.25)):
    r.box(3.86,X1,y-.3,y+.3,.69,.72,'oak',(236,184,140),.5); r.box(3.96,4.36,y-.03,y+.03,0,.69,'',(60,46,38),faces='xXyY'); [r.put('12','stool',4.14,y+s*.52,rot=i+s) for s in (-1,1)]
    seatset2=(r.put('41','cond',4.38,y-.05,.72,rot=-np.pi/2,cell=16,sz=(.055,.055,.17)),r.put('12','cond',4.38,y+.03,.72,rot=-np.pi/2,cell=19,sz=(.045,.045,.09)))
    c=r.cid.setdefault('mn',r.cell(street('27:mn').resize((190,260)))) ; r.quad((4.44,y+.2,.75),(4.44,y+.08,.75),(4.44,y+.08,.95),(4.44,y+.2,.95),cell=c)
beer(4.0,4.4,.72); beer(4.1,4.62,.72,.5); dish(4.17,4.5,.72,food[1]); 
# hand-written menu strips, posters, clock, picture screen
L=('枝豆 三八〇円','冷奴 三五〇円','もつ煮込み 四八〇円','焼鳥五本盛 八八〇円','刺身盛合せ 一二八〇円','さんま焼 六八〇円','ポテトサラダ 四二〇円','だし巻玉子 五二〇円','いか一夜干し 六二〇円','あさり酒蒸し 六五〇円','唐揚げ 五八〇円','肉じゃが 四八〇円','焼おにぎり 三〇〇円','ソース焼そば 五八〇円')
def strip_(t,red): return r.cell(vtxt(84,420,'#f7efdc' if not red else '#f2c9a8',t.replace('〇','〇'),'#201814' if not red else '#a01c1c','antique',pad=.03))
cs=[strip_(t,i%5==4) for i,t in enumerate(L)]
for i,c in enumerate(cs): y=2.3+i*.27; r.quad((X1-.004,y+.115,1.62),(X1-.004,y,1.62),(X1-.004,y,2.2),(X1-.004,y+.115,2.2),cell=c)
sign(r,(X1,6.35),(X1,6.95),1.15,1.75 if 0 else 1.98,r.scell('41',1),.012)
bp=r.cell(pic(420,600,'#f3c21c',[('r',0,0,420,120,'#8c1a1a'),('t','生ビール',210,62,72,'#fff',K,'mm'),('r',130,180,290,520,'#e39a12',20),('r',120,160,300,240,'#fffaf0',26),('l',300,270,350,270,'#fffaf0',18),('l',350,270,350,420,'#fffaf0',18),('l',350,420,296,420,'#fffaf0',18),('t','中ジョッキ 480円',210,560,40,'#5a1010',K,'mm',400)])); sign(r,(X1,7.2),(X1,7.7),1.3,2.0,bp,.008)
r.put('12','clock',2.4,Y1-.03,2.15,rot=0); 
tv=r.scell('41',0); r.box(3.62,4.4,Y1-.12,Y1-.06,1.7,2.16,'',(22,22,24)); r.quad((3.64,Y1-.122,1.72),(4.38,Y1-.122,1.72),(4.38,Y1-.122,2.14),(3.64,Y1-.122,2.14),cell=tv,em=.8)
# paper lanterns over the counter
lt=[r.cell(vtxt(120,200,'#c8281e',t,'#fff6e0','antique',pad=.12)) for t in ('大衆','酒場')]
for i,y in enumerate((3.2,4.45,5.7,6.95,8.0)):
    x=cx+.35; z=1.93; r.rod((x,y,H),(x,y,z+.36),.004,col=(30,26,24),n=5); n0=len(r.V)
    prof=[(.075,z),(.115,z+.05),(.135,z+.12),(.138,z+.18),(.135,z+.24),(.115,z+.31),(.075,z+.36)]; m=16; A=np.linspace(0,2*np.pi,m+1); P=[];U=[]
    for q,h in prof:
        for s_ in A: P.append((x+q*np.cos(s_),y+q*np.sin(s_),h)); U.append(((s_/np.pi)%1.00001*.999,1-(h-z)/.36))
    N=np.array(P)-[x,y,z+.18]; N/=np.linalg.norm(N,axis=1)[:,None]; T=[[j*(m+1)+k,j*(m+1)+k+1,(j+1)*(m+1)+k+1] for j in range(6) for k in range(m)]+[[j*(m+1)+k,(j+1)*(m+1)+k+1,(j+1)*(m+1)+k] for j in range(6) for k in range(m)]
    # two halves so that the print does not run backwards at the seam
    U=np.array(U); U[:,0]=np.tile(np.concatenate([np.linspace(0,1,m//2+1),np.linspace(0,1,m//2+1)[1:]]),7); T=[t for t in T if len({k%(m+1)==m//2 for k in t})==1 or max(k%(m+1) for k in t)<=m//2]
    v=r.add(np.array(P),N,T,21,(255,255,255),.1,U,.55); v['cell']=lt[i%2]
    # second half with its own seam
    k2=[(j*(m+1)+m//2,j*(m+1)+m//2+1,(j+1)*(m+1)+m//2+1,(j+1)*(m+1)+m//2) for j in range(6)]; P=np.array(P)
    for q in k2: v=r.add(P[list(q)],N[list(q)],[[0,1,2],[0,2,3]],21,(255,255,255),.1,[(0,U[q[0],1]),(2/m,U[q[1],1]),(2/m,U[q[2],1]),(0,U[q[3],1])],.55); v['cell']=lt[i%2]
    for h in (z-.02,z+.36): r.cyl(x,y,.076,h,h+.022,col=(28,24,22),n=16)
# drinks fridge and the way to the back
fr=Fix('34',(.95,2.52,.14,1.0,0,2.02),drop=lambda t,n,m:(t[:,:,2]<.004).all(1)|(t[:,:,1]<.17).all(1),o=(1.73,.16)); r.use(fr,1.12,Y1,2)
r.box(.3,1.94,Y1-.8,Y1,2.02,2.06,'',(60,60,62))
nr=[r.cell(vtxt(260,420,'#22305c',c,'#f3eddc','antique',px=170,pad=.2)) for c in '酒処']; 
leafdoor(r,(3.35,Y1),(2.6,Y1),1.98,(150,104,72),(92,62,44),text=r.scell('12',34))
r.rod((X0,8.3,2.0),(cx+.1,8.3,2.0),.014,'oak'); 
for i in range(2): x=X0+.12+i*.62; r.quad((x,8.3,1.2),(x+.58,8.3,1.2),(x+.58,8.3,1.99),(x,8.3,1.99),cell=nr[i]); r.quad((x+.58,8.305,1.2),(x,8.305,1.2),(x,8.305,1.99),(x+.58,8.305,1.99),'',(34,48,92))
r.box(X0,X0+.62,8.4,9.3,0,.9,'steel',(255,255,255),.5,faces='XyYZ'); 
# till at the end of the counter
reg=Fix('34',(6.28,7.25,5.95,6.62,.86,1.7),drop=lambda t,n,m:(t[:,:,2].max(1)<.93),o=(6.75,6.28)); r.use(reg,cx+.16,8.0,1,.12) if 0 else None
r.box(cx+.02,cx+.4,7.95,8.17,1.02,1.12,'',(48,46,44)); r.box(cx+.06,cx+.36,8.02,8.1,1.12,1.3,'',(56,54,52)); r.quad((cx+.35,8.018,1.14),(cx+.08,8.018,1.14),(cx+.08,8.018,1.28),(cx+.35,8.018,1.28),'',(120,196,150),em=.25) if 0 else None
# beer crates, umbrella stand, mat, lucky cat
for i,(x,y,z,c) in enumerate(((3.98,8.6,0,(206,168,52)),(3.98,8.6,.31,(206,168,52)),(3.98,9.05,0,(178,44,40)))): r.box(x,x+.44,y,y+.4,z,z+.3,'',c,.25); [r.box(x-.002,x,y+.05+j*.16,y+.17+j*.16,z+.12,z+.22,'',(70,50,24),faces='x') for j in range(2)]
r.cyl(3.0,1.85,.12,0,.5,col=(70,64,60),g=.4); 
for i in range(3): r.rod((3.0+.04*i-.04,1.85,.05),(3.0+.05*i-.06,1.86,.82),.016,col=((40,50,80),(120,30,30),(50,50,52))[i])
r.quad((dx0-.05,1.7,.006),(dx1+.05,1.7,.006),(dx1+.05,2.25,.006),(dx0-.05,2.25,.006),'mat',(200,190,180)); r.put('12','ext',X1-.2,Y1-.35,0)
for x,y in ((1.0,3.9),(1.0,5.2),(1.0,6.5),(1.0,7.7),(3.0,2.3),(3.1,3.9),(3.1,5.5),(3.1,7.1),(3.1,8.7),(4.1,2.75),(4.1,4.5),(4.1,6.25),(1.0,2.5)): spot(r,x,y,H,.055,(255,206,150))
strip(r,.55,1.15,4.0,4.1,H,(255,240,220),em=.5); strip(r,.55,1.15,6.6,6.7,H,(255,240,220),em=.5)
r.box(X0,X0+.75,3.45,6.75,2.02,2.5,'steel',(255,255,255),.5,faces='XyYz')
for p,q in [((X0,Y0),(dx0,Y0)),((dx0,Y0),(dx0,1.4)),((dx1,1.4),(dx1,Y0)),((dx1,Y0),(X1,Y0)),((X1,Y0),(X1,Y1)),((X1,Y1),(X0,Y1)),((X0,Y1),(X0,Y0))]: r.wall(*p,*q)
for b in [(cx-.32,cx+.46,cy-.37,cyE,0,1.2),(X0,cx,cy-.37,cy+.15,0,1.2),(X0,cx+.1,8.25,8.35,0,2.0),(.3,1.95,Y1-.8,Y1,0,2.0),(3.96,X1,8.55,9.5,0,.6)]+[(3.86,X1,y-.3,y+.3,0,.72) for y in (2.75,4.5,6.25)]+[(4.0,4.28,y+s*.52-.14,y+s*.52+.14,0,.46) for y in (2.75,4.5,6.25) for s in (-1,1)]+[(x-.15,x+.15,y-.15,y+.15,0,.46) for x,y in sts]: r.block(*map(float,b))
if __name__=='__main__':
    fin=len(sys.argv)>1; r.probes=[(1.18,5.4),(4.14,3.98),(4.14,5.02),(2.4,6.0)]; r.fill=.05; r.gain=2.5; r.bake(rays=256 if fin else 49,bounces=4,lamp=62.)
    shots(r,[((2.9,1.9,1.55),88,-6),((3.3,8.9,1.55),248,-8),((3.2,5.2,1.55),190,-10),((2.8,3.2,1.5),45,-3)],'b27.png')
    if fin: r.write('o27',[[float(dx0),1.5],[float(dx1),1.5]],[0,1],[1,0],[2.9,4.8,1.5],extra={'menu':[['生ビール',480,'beer'],['焼鳥五本盛',880,'dish',food[0]],['ソース焼そば',580,'dish',food[2]]]})
