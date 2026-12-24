import sys
from parts import *
from prev import shots
from PIL import ImageFilter
FL=1.2; H=2.92; X0,X1,Y0,Y1=8.0,23.2,.36,12.5; E0,E1=16.45,20.05; W0,W1=8.2,13.85
poly=[(X0,Y0),(X1,Y0),(X1,Y1),(X0,Y1)]
r=Room('36','market',poly,H,(-181.42,184.75),ex=(-.2386,.9711),ey=(.9711,.2386),floor=FL,seed=36); r.sky=.45; rn=np.random.default_rng(36)
bad=lambda t,n,m:((t[:,:,2]<.004).all(1)&(n[:,2]>.9))|((t[:,:,2]>2.6).all(1))
F=lambda b,extra=None,**k:Fix('34',b,drop=(lambda t,n,m:bad(t,n,m)|extra(t,n,m)) if extra else bad,**k)
wall_=(238,238,232); GR=(26,104,70); CR=(246,240,222)
slab(r,poly,0,'terrazzo'); slab(r,poly,H,'panel',up=False)
hw=[(E0-X0,E1-X0,0,2.0),(W0-X0,W1-X0,1.16,1.96)]
wallq(r,(X0,Y0),(X1,Y0),0,H,'',wall_,hw); slot(r,(X0,Y0),(X1,Y0),hw[0],.2,'',(120,124,122),sill=False); slot(r,(X0,Y0),(X1,Y0),hw[1],.19,'',(224,226,224))
for a,b in zip(poly[1:],poly[2:]+poly[:1]): wallq(r,a,b,0,H,'',wall_); skirt(r,a,b,.09,GR)
skirt(r,poly[0],poly[1],.09,GR,holes=[(E0-X0,E1-X0)]); r.quad((E0,.16,0),(E1,.16,0),(E1,Y0,0),(E0,Y0,0),'terrazzo')
# green band with cream line along the top of the walls
for a,b in ((poly[1],poly[2]),(poly[2],poly[3]),(poly[3],poly[0])):
    a,b=np.array(a),np.array(b); t=(b-a)/np.linalg.norm(b-a); n=np.array([-t[1],t[0]])*.01; wallq(r,a+n,b+n,2.42,H,'',GR); n*=1.6; wallq(r,a+n,b+n,2.40,2.44,'',CR)
# street glass: high window, fixed panes and two sliding leaves
g=.3; w=(W1-W0)/3
for i in range(3): r.pane((W0+w*i+w,.17,1.16),(W0+w*i,.17,1.16),(W0+w*i,.17,1.96),(W0+w*i+w,.17,1.96),g)
for x in (W0+w,W0+2*w): r.box(x-.035,x+.035,.17,.23,1.16,1.96,'',(60,62,62),faces='xXY')
X=[16.45,17.35,18.25,19.15,20.05]; dk=(58,60,60)
auto=r.cell(pic(200,200,'#fff',[('e',4,4,196,196,'#0d7a43'),('t','自動',100,72,60,'#fff',K,'mm'),('t','ドア',100,134,60,'#fff',K,'mm')])); dash=r.cell(pic(480,40,'#f4f4ee',[('l',14+i*48,20,44+i*48,20,'#1a6846',12) for i in range(10)]))
for i in (0,3): r.pane((X[i+1]-.03,.165,.12),(X[i]+.03,.165,.12),(X[i]+.03,.165,2.0),(X[i+1]-.03,.165,2.0),g); r.box(X[i],X[i+1],.165,.215,0,.12,'',dk,faces='YZ'); r.quad((X[i+1]-.06,.175,1.02),(X[i]+.06,.175,1.02),(X[i]+.06,.175,1.08),(X[i+1]-.06,.175,1.08),cell=dash)
for x in (X[0],X[1],X[3],X[4]): r.box(x-.03,x+.03,.165,.225,0,2.0,'',dk,faces='xXY')
for i in (0,1):
    r.cur=i; a,b=X[i+1],X[i+2]; q=lambda s0,s1,z0,z1:r.box(s0,s1,.12,.155,z0,z1,'',dk); q(a,b,0,.1); q(a,b,1.93,2.0); q(a,a+.045,.1,1.93); q(b-.045,b,.1,1.93); r.lg[i]=[b-.045,.137,.1,a+.045,.137,.1,a+.045,.137,1.93,b-.045,.137,1.93,g]
    r.quad((b-.06,.158,1.02),(a+.06,.158,1.02),(a+.06,.158,1.08),(b-.06,.158,1.08),cell=dash); r.quad((b-.36,.158,1.3),(a+.36,.158,1.3),(a+.36,.158,1.48),(b-.36,.158,1.48),cell=auto); r.quad((a+.06,.118,1.02),(b-.06,.118,1.02),(b-.06,.118,1.08),(a+.06,.118,1.08),cell=dash); r.quad((a+.36,.118,1.3),(b-.36,.118,1.3),(b-.36,.118,1.48),(a+.36,.118,1.48),cell=auto)
r.cur=None; r.box(X[1]-.05,X[3]+.05,.17,.25,2.0,2.1,'',(206,208,206),faces='YzxX')
# ---- pictures of fresh things
def noise(w,h,s,k=1.):
    a=Image.fromarray((rn.random((max(2,h//s+2),max(2,w//s+2)))*255).astype('u1')).resize((w,h),Image.BICUBIC); return (np.asarray(a)/255.-.5)*k
def meat(kind):
    w,h=240,176; o=np.zeros((h,w,3)); yy,xx=np.mgrid[0:h,0:w]/1.; base={'beef':(150,34,34),'pork':(214,132,120),'chick':(232,178,150),'mince':(176,62,56),'salmon':(236,118,66),'tuna':(166,28,40),'mack':(120,130,140),'shrimp':(228,150,124),'squid':(236,228,224)}[kind]
    o[:]=base; o*=1+noise(w,h,22,.35)[...,None]+noise(w,h,5,.18)[...,None]
    if kind in('beef','pork','chick'):
        n=4 if kind!='chick' else 3
        for i in range(n):
            cy=(i+.5)*h/n; e=np.abs(yy-cy+8*np.sin(xx/31+i*2))/(h/n/2); o[e>.84]=np.array([240,214,204]) if kind!='chick' else np.array([246,214,190]); v=np.abs(np.sin(xx/17+yy/9+i*3+3*noise(w,h,30,1.5)))<(.10 if kind=='beef' else .07); o[v&(e<.8)]=o[v&(e<.8)]*.35+np.array([244,222,212])*.65; o[e>.97]*=.55
    if kind=='salmon': 
        for i in range(3): cy=(i+.5)*h/3; e=(yy-cy)/(h/6); v=((xx+26*np.abs(e)**1.3)%17)<3.2; o[v]=o[v]*.4+np.array([252,214,190])*.6; o[np.abs(e)>.93]*=.5
    if kind=='tuna':
        for i in range(8): x0=(i+.5)*w/8; e=np.abs(xx-x0-6*np.sin(yy/60))/(w/16); o[e>.88]*=.45; v=((xx-x0+yy*.5)%13)<1.6; o[v]=o[v]*.7+60
    if kind=='mack':
        for i in range(3): cy=(i+.5)*h/3; e=(yy-cy)/(h/6); t=np.clip((e+.1)*2.4,0,1)[...,None]; o[:]=np.where((np.abs(e)<.92)[...,None],np.where(np.abs(e)[...,None]<.93,(1-t)*np.array([52,78,92])+t*np.array([214,218,220]),o),o); v=(np.sin(xx/7+3*np.sin(yy/5))>.55)&(e<-.05)&(e>-.9); o[v]=[24,38,46]; o[np.abs(e)>.92]=[232,232,230]
    if kind=='mince': v=np.sin((xx+10*np.sin(yy/11))/2.3)>.55; o[v]*=.78; o+=noise(w,h,4,60)[...,None]
    if kind in('shrimp','squid'):
        for i in range(7): x0=(i+.5)*w/7; e=np.abs(xx-x0-9*np.sin(yy/28+i))/(w/14); o[e>.86]*=.62; v=(yy%19)<2.5; kind=='shrimp' and o.__setitem__(v,o[v]*.8)
    o*= (1.08-.22*np.maximum(np.abs(xx/w-.5),np.abs(yy/h-.5))*2)[...,None]; im=Image.fromarray(np.clip(o,0,255).astype('u1')).filter(ImageFilter.GaussianBlur(.8)); rim=Image.new('RGB',(256,192),'#f3f3f1' if kind not in('beef','tuna','salmon') else '#1d1d20'); rim.paste(im,(8,8)); return rim
def label(im,name,yen):
    d=pic(108,70,'#fff',[('r',0,0,108,18,'#c81e28' if yen%2 else '#0d6b46'),('t','本日加工',54,9,12,'#fff',B,'mm'),('t',name,54,29,16,'#111',B,'mm',100),('t',f'{yen}円',54,53,24,'#c81e28',K,'mm',100)]); im=im.copy(); im.paste(d,(140,112)); return im
T={n:r.cell(label(meat(k),a,y)) for n,k,a,y in [('b1','beef','国産牛 切り落し',598),('b2','pork','豚ロース 生姜焼用',398),('b3','chick','若どり もも肉',298),('b4','mince','合挽き肉',358),('b5','pork','豚バラ うす切り',428),('b6','beef','牛 肩ロース',698),('f1','salmon','生銀鮭 切身',398),('f2','tuna','まぐろ 刺身',598),('f3','mack','塩さば',298),('f4','shrimp','バナメイえび',398),('f5','squid','するめいか',278),('f6','salmon','サーモン 刺身',498)]}
# ---- shapes for loose fruit and vegetables
def ball(nu=10,nv=6,f=lambda t:np.sin(t),zf=lambda t:-np.cos(t)):
    P,N=[],[]
    for j in range(nv+1):
        t=np.pi*j/nv; r_,z=f(t),zf(t); r2,z2=f(t+.01),zf(t+.01); r1,z1=f(t-.01),zf(t-.01); dr,dz=r2-r1,z2-z1
        for i in range(nu+1): a=2*np.pi*i/nu; P.append([r_*np.cos(a)*.5,r_*np.sin(a)*.5,(z+1)/2]); n=np.array([dz*np.cos(a),dz*np.sin(a),-dr]); N.append(n/(np.linalg.norm(n)+1e-9))
    k=nu+1; Q=[[j*k+i,j*k+i+1,(j+1)*k+i+1,(j+1)*k+i] for j in range(nv) for i in range(nu)]; T_=[[a,b,c] for a,b,c,d in Q[nu:]]+[[a,c,d] for a,b,c,d in Q[:-nu]]; return np.array(P),np.array(N),np.array(T_)
r.body('ball',*ball(),gloss=.45); r.body('onion',*ball(10,6,lambda t:np.sin(t)*(1 if t<2 else 1-.35*(t-2)),lambda t:-np.cos(t)*(1.0)),gloss=.4)
r.body('root',*ball(8,6,lambda t:max(np.sin(t*.5),0)**.6*(1 if t<2.9 else .55),lambda t:-np.cos(t)),gloss=.3); r.body('long',*ball(8,6,lambda t:min(1,abs(np.sin(t))*2.2) if 0<t<np.pi else 0,lambda t:-np.cos(t)),gloss=.4)
def lay(name,x,y,z,rot,L,D,col,pc=False): r.set(name,x,y,z,rot,(D,D,L),col,pc,tilt=np.pi/2)
jit=lambda c,k=14:tuple(int(np.clip(v+rn.integers(-k,k+1),0,255)) for v in c)
def card(a,b,y,c='#ffe24a'): return r.cell(pic(260,170,c,[('r',0,0,260,46,'#c81e28'),('t',a,130,23,29,'#fff',K,'mm',248),('t',b,14,72,20,'#333',B,'lm'),('t',str(y),150,122,74,'#c81e28',K,'mm',170),('t','円',232,138,28,'#c81e28',K,'mm')]))
def pop(x,y,z,nx,ny,c,w=.2,h=.13):
    """card on a clip, facing (nx,ny), leaning back a little"""
    n=np.array([nx,ny],float); t=np.array([-ny,nx]); x,y=x+n[0]*.032,y+n[1]*.032; a,b=np.array([x,y])-t*w/2,np.array([x,y])+t*w/2; k=n*.03; p=lambda q,z_,e:(*(q-k*e),z_); r.quad(p(a,z,0),p(b,z,0),p(b,z+h,1),p(a,z+h,1),cell=c); r.quad(p(b,z,.1),p(a,z,.1),p(a,z+h,1.1),p(b,z+h,1.1),'',(236,236,232)); r.rod((x-n[0]*.01,y-n[1]*.01,z-.1),(x-n[0]*.01,y-n[1]*.01,z),.004,col=(230,230,230),n=5)
PR=[('りんご','1個',128,'ball',(196,38,40),.085),('みかん','1袋',398,'ball',(240,134,28),.064),('トマト','1個',108,'ball',(214,44,32),.078),('玉ねぎ','1個',48,'onion',(206,146,84),.085),('じゃがいも','1個',58,'ball',(196,164,112),.075),('レモン','1個',98,'onion',(246,212,44),.062),('かぼちゃ','1個',498,'ball',(58,88,48),.19),('キャベツ','1玉',198,'ball',(160,196,112),.19),('レタス','1玉',178,'ball',(142,190,84),.17),('なし','1個',178,'ball',(206,190,92),.09)]
LG=[('にんじん','1本',58,'root',(232,112,34),.19,.044),('大根','1本',178,'root',(240,240,232),.36,.078),('きゅうり','1本',58,'long',(46,96,42),.2,.034),('なす','1本',68,'root',(56,30,70),.15,.055),('長ねぎ','1束',198,'long',(222,232,204),.5,.026),('さつまいも','1本',148,'long',(146,52,72),.2,.062)]
def crate(x0,x1,y0,y1,z,item,face,slope=0.,col=(240,240,236)):
    """open tray full of one kind; face = the side the customer stands on"""
    r.tag=cards[item[0]]; r.names[r.tag]=[item[0],item[2],2 if item[0] in ('りんご','なし','トマト','みかん') else 0]
    r.box(x0,x1,y0,y1,z,z+.015,'',col,faces='Z'); r.box(x0,x1,y0,y0+.012,z,z+.075,'',col); r.box(x0,x1,y1-.012,y1,z,z+.075,'',col); r.box(x0,x0+.012,y0,y1,z,z+.075,'',col,faces='xXZ'); r.box(x1-.012,x1,y0,y1,z,z+.075,'',col,faces='xXZ')
    if len(item)==6:
        n,_,_,s,c,d=item; nx,ny=max(1,int((x1-x0-.03)/d)),max(1,int((y1-y0-.03)/d)); px,py=(x1-x0-.03)/nx,(y1-y0-.03)/ny
        for l in range(1 if d>.15 else 3):
            for i in range(nx-l):
                for j in range(ny-l):
                    if l==2 and rn.random()<.35: continue
                    if l==0 and 0<i<nx-1 and 0<j<ny-1 and nx-l>3: continue # hidden under the next layer
                    q=d*(1+rn.uniform(-.05,.05)); r.set(s,x0+.015+px*(i+.5+l/2)+rn.uniform(-.004,.004),y0+.015+py*(j+.5+l/2)+rn.uniform(-.004,.004),z+.015+l*d*.72,rn.uniform(0,6.28),(q,q,q*(.88 if s=='ball' else 1.05)),jit(c),pc=l==1 and (i+j)%2==1,tilt=rn.uniform(-.25,.25) if s!='onion' or d<.07 else 0)
    else:
        n,_,_,s,c,Ln,d=item; ax=1 if abs(face[1])>.5 else 0; w=(x1-x0) if ax else (y1-y0); k=int((w-.03)/d); m=(y0+y1)/2 if ax else (x0+x1)/2
        for l in range(2 if d>.06 else 3):
            for i in range(k-l):
                u=(x0 if ax else y0)+.015+d*(i+.5+l/2)*(w-.03)/(k*d); e=rn.uniform(-.012,.012); sg=1 if rn.random()<.5 else -1; X_,Y_=(u,m-Ln/2*sg+e) if ax else (m-Ln/2*sg+e,u); rot=(np.pi if sg>0 else 0) if ax else (np.pi/2 if sg>0 else -np.pi/2); lay(s,X_,Y_,z+.015+d*.5+l*d*.86,rot,Ln*(1+rn.uniform(-.06,.06)),d*(1+rn.uniform(-.08,.08)),jit(c,10),pc=l==2)
                if n=='長ねぎ': lay(s,X_+(0 if ax else Ln*.38*sg),Y_+(Ln*.38*sg if ax else 0),z+.017+d*.5+l*d*.86,rot,Ln*.62,d*1.18,jit((70,120,62),12),pc=l==2)
cards={i[0]:card(*i[:3]) for i in PR+LG}
# produce island in the middle of the entrance: two steps on each side, green skirts
ix0,ix1,iy0,iy1=16.95,18.75,3.6,6.6; my=(ix0+ix1)/2
r.box(ix0+.06,ix1-.06,iy0+.06,iy1-.06,0,.1,'',(50,52,52),faces='xXyY'); r.box(ix0,ix1,iy0,iy1,.1,.66,'',GR,.3); r.box(ix0+.45,ix1-.45,iy0+.45,iy1-.45,.66,.9,'',(196,160,112),faces='xXyYZ')
L1=[PR[0],PR[2],PR[1],PR[3],PR[4]]; L2=[PR[9],LG[0],LG[2],PR[5],LG[5]]; dy=(iy1-iy0-.1)/5
for k in range(5):
    y=iy0+.05+dy*k; crate(ix0+.03,ix0+.43,y+.01,y+dy-.01,.66,L1[k],(-1,0)); crate(ix1-.43,ix1-.03,y+.01,y+dy-.01,.66,L2[k],(1,0)); pop(ix0-.01,y+dy/2,.6,-1,0,cards[L1[k][0]]); pop(ix1+.01,y+dy/2,.6,1,0,cards[L2[k][0]])
dz=(iy1-iy0-1.0)/3
for k,it in enumerate([PR[7],PR[6],PR[8]]): y=iy0+.5+dz*k; crate(ix0+.48,ix1-.48,y+.01,y+dz-.01,.9,it,(-1,0),col=(196,160,112)); pop(ix0+.44,y+dz/2,.99,-1,0,cards[it[0]],.18,.12); pop(ix1-.44,y+dz/2,.99,1,0,cards[it[0]],.18,.12)
r.box(ix0+.1,ix1-.1,iy0-.38,iy0,0,.5,'',GR,.3,faces='xXyZ'); crate(ix0+.15,(ix0+ix1)/2-.01,iy0-.36,iy0-.02,.5,PR[5],(0,-1)); crate((ix0+ix1)/2+.01,ix1-.15,iy0-.36,iy0-.02,.5,PR[1],(0,-1)); pop((ix0+ix1)/2-.4,iy0-.4,.46,0,-1,cards['レモン']); pop((ix0+ix1)/2+.4,iy0-.4,.46,0,-1,cards['みかん'])
# chilled vegetable wall along the right side: sloping steps under a lit canopy
vy0,vy1=2.0,9.6; vx=X1
r.box(vx-.95,vx,vy0,vy1,0,.42,'',(236,237,234),.3,faces='xyYZ'); r.box(vx-.96,vx-.9,vy0-.005,vy1+.005,.0,.1,'',(50,52,52),faces='xyY'); r.box(vx-.98,vx-.94,vy0,vy1,.36,.5,'',(196,199,200),.6)
r.box(vx-.06,vx,vy0,vy1,.42,2.1,'',(226,230,228),faces='x'); r.box(vx-.8,vx,vy0,vy1,2.02,2.22,'',GR,.3); r.quad((vx-.74,vy1-.03,2.015),(vx-.4,vy1-.03,2.015),(vx-.4,vy0+.03,2.015),(vx-.74,vy0+.03,2.015),'lamp',(255,252,244),em=.55,step=.6)
for y in (vy0,vy1-.04): r.box(vx-.98,vx,y,y+.04,.0,.62,'',(236,237,234),faces='xXyYZ'); r.box(vx-.7,vx,y,y+.04,.62,1.4,'',(236,237,234),faces='xyYZ'); r.box(vx-.5,vx,y,y+.04,1.4,2.02,'',(236,237,234),faces='xyY')
N_=8; dy=(vy1-vy0-.1)/N_
veg=lambda a,c1,c2,yen:r.cell((lambda im:(im.paste(pic(150,60,'#fff',[('t',a,75,18,22,'#0d6b46',K,'mm',140),('t',f'{yen}円',75,43,24,'#c81e28',K,'mm')]),(20,150)),im)[1])((lambda n1,n2:Image.fromarray(np.clip(np.array(c1)+(np.array(c2)-np.array(c1))*np.clip(.5+n1*1.6,0,1)[...,None]+n2[...,None],0,255).astype('u1')))(noise(190,240,9,1.)+noise(190,240,26,.8),noise(190,240,3,40))))
vb=[(veg(a,c1,c2,y),card(a,'1袋',y)) for a,c1,c2,y in [('ほうれん草',(24,70,24),(96,150,58),198),('小松菜',(34,88,34),(130,178,82),158),('もやし',(226,222,204),(250,248,238),38),('しめじ',(150,118,84),(232,222,204),128),('ブロッコリー',(34,66,38),(92,128,76),198),('ニラ',(20,74,30),(64,124,50),128),('ピーマン',(22,84,30),(74,146,52),138),('ミニトマト',(176,28,24),(238,84,56),258)]]
low=[LG[1],PR[8],LG[4],PR[7],LG[0],PR[2],LG[2],LG[3]]
for k in range(N_):
    y=vy0+.05+dy*k; crate(vx-.93,vx-.5,y+.005,y+dy-.005,.5,low[k],(-1,0),col=(236,237,234)); pop(vx-.955,y+dy/2,.46,-1,0,cards[low[k][0]],.18,.12)
    for lv,(x_,z) in enumerate(((vx-.62,.98),(vx-.4,1.42))):
        it=vb[(k+3*lv)%8]; k==0 and r.box(x_-.0,vx-.06,vy0+.04,vy1-.04,z-.025,z,'',(214,217,216),.4,faces='xZz'); 
        for i in range(6 if lv==0 else 5):
            for d in range(2 if lv==0 else 1): r.put('34','bag',x_+.1+d*.13,y+.09+i*(dy-.16)/(5 if lv==0 else 4),z,rot=-np.pi/2+rn.uniform(-.08,.08),sz=(.15,.05,.21 if lv==0 else .2),own=it[0],col=(255,255,255),pc=d==1)
        r.quad((x_-.004,y+dy/2+.09,z-.06),(x_-.004,y+dy/2-.09,z-.06),(x_-.004,y+dy/2-.09,z+.03),(x_-.004,y+dy/2+.09,z+.03),cell=it[1])
# back wall: three open cases, fish, meat, ready meals
ce=lambda t,n,m:(t[:,:,0]>8.985).all(1); case=F((8.1,9.01,1.06,5.2,0,2.4),ce,o=(9,3.13)); r.use(case,19.55,Y1,1)
shell=F((8.1,9.01,1.06,5.2,0,2.4),ce,o=(9,3.13),g=False,rails=False); CX=[10.95,15.25]; hd=lambda c,a,b,f='#fff':pic(512,48,c,[('t',a,24,24,24,f,K),('t',b,488,24,19,f,B,'rm')])
RF={205:hd('#1d5c94','産地直送 鮮魚','お刺身  切身  干物'),206:hd('#eaf3f8','毎朝入荷','さけ  まぐろ  さば  えび','#1d5c94')}; RM={205:hd('#a3222c','新鮮 お肉','牛肉  豚肉  とり肉'),206:hd('#fbeeec','本日お買得','ひき肉  切り落し  もも肉','#a3222c')}
r.use(shell,CX[0],Y1,1,rep=RF); r.use(shell,CX[1],Y1,1,rep=RM)
SL=[(.35,(-.52,-.35),.05),(.74,(-.41,-.22),.05),(1.04,(-.34,),.05),(1.33,(-.3,),.05),(1.62,(-.26,),.045)]
for cx,ks in zip(CX,(['f1','f2','f3','f4','f5','f6'],['b1','b2','b3','b4','b5','b6'])):
    for li,(z,xs,_h) in enumerate(SL):
        for i in range(15):
            al=-1.8+i*.257; kd=ks[(i//3+li*2)%6]
            for d,x_ in enumerate(xs):
                for s in range(1+int(rn.random()<(.8 if li<2 else .35))): r.put('34','tray',cx-al,Y1+x_,z+s*.052,rot=rn.uniform(-.04,.04),sz=(.225,.158,.05),own=T[kd],col=(255,255,255),pc=s==1 and d==1)
fresh=[(n,a) for n,a in (('f1','生銀鮭'),('f2','まぐろ'),('f3','塩さば'),('f4','えび'),('b1','牛切り落し'),('b2','豚ロース'),('b3','若どりもも'),('b4','合挽き肉'))]
yen=dict(f1=398,f2=598,f3=298,f4=398,b1=598,b2=398,b3=298,b4=358); fc={n:card(a,'1パック',yen[n],'#fff') for n,a in fresh}
for cx,ks in zip(CX,(['f1','f2','f3','f4'],['b1','b2','b3','b4'])):
    for i in range(4): pop(cx-1.45+i*.96,Y1-.93,.42,0,-1,fc[ks[i]])
for n,k,a,y in [('b1','beef','国産牛 切り落し',598),('b2','pork','豚ロース 生姜焼用',398),('b3','chick','若どり もも肉',298),('b4','mince','合挽き肉',358),('b5','pork','豚バラ うす切り',428),('b6','beef','牛 肩ロース',698),('f1','salmon','生銀鮭 切身',398),('f2','tuna','まぐろ 刺身',598),('f3','mack','塩さば',298),('f4','shrimp','バナメイえび',398),('f5','squid','するめいか',278),('f6','salmon','サーモン 刺身',498)]: r.names[T[n]]=[a,y,0]
for (c,_),(a,y) in zip(vb,(('ほうれん草',198),('小松菜',158),('もやし',38),('しめじ',128),('ブロッコリー',198),('ニラ',128),('ピーマン',138),('ミニトマト',258))): r.names[c]=[a,y,0]
def dept(a,e,c,w_=1100): return r.cell(pic(w_,200,c,[('t',a,60,92,112,'#fff',K),('t',e,w_-60,150,40,'#f3ead2',M_,'rm')]))
D=[dept(*x) for x in (('鮮魚','Fresh fish','#1d5c94'),('精肉','Meat','#a3222c'),('お惣菜','Deli','#b8621b'),('青果','Fruit & vegetables','#1a6846'),('冷たい飲み物・牛乳','Drinks & dairy','#2b6f9e'))]
for cx,c in zip(CX+[19.55],D[:3]): sign(r,(cx+1.35,Y1-.013),(cx-1.35,Y1-.013),2.44,2.9,c,.03,em=.25)
sign(r,(X1-.013,4.3),(X1-.013,7.0),2.44,2.9,D[3],.03,em=.25)
# drinks and milk behind glass on the left side
def band(c,m): sat=c.max(1)-c.min(1); o=c.copy(); k=sat>.25; o[k&(m==20)]=np.array(GR)/255.; return o
cool=F((.9,7.08,.06,1.02,0,2.64),lambda t,n,m:(t[:,:,1]<.17).all(1),o=(4,.16)).tint(band); r.use(cool,X0,8.2,3)

# three rows of shelves
gA=F((1.55,7.15,3.8,4.75,0,1.6),o=(4.35,4.27)); gB=F((1.55,7.15,1.95,2.85,0,1.6),o=(4.35,2.41)); GX=[(10.6,gB),(12.75,gA),(14.9,gB)]
post=lambda c,a,b,y:pic(300,400,c,[('t',a,150,74,46,'#fff',K,'mm',270),('t',b,150,138,30,'#fff6d8',B,'mm',270),('e',60,190,240,370,'#ffe24a'),('t',str(y),150,270,76,'#c81e28',K,'mm',160),('t','円',150,334,28,'#c81e28',K,'mm')])
P1={0:post('#c8621a','たまご特売','10個入 1パック',158),2:post('#1a6846','火曜市','全品お買得',98),3:post('#a3222c','めん祭り','カップめん 各',118)}; P2={0:post('#1a6846','火曜市','全品お買得',98),2:post('#c8621a','たまご特売','10個入 1パック',158)}
for x,f in GX: r.use(f,x,7.7,1 if x!=14.9 else 3,rep=P2 if x==14.9 else P1)
def aisle(n,a,e,c='#1a6846'): return r.cell(pic(760,176,c,[('r',0,0,150,176,'#f3ead2'),('t',str(n),75,86,118,c,K,'mm'),('t',a,450,70,66,'#fff',K,'mm',580),('t',e,450,138,30,'#f3ead2',M_,'mm',580)]))
for x,n,a,e in ((9.75,1,'飲料・お菓子','Drinks · Snacks'),(11.7,2,'めん・カップ食品','Noodles'),(13.85,3,'調味料・缶詰','Seasoning · Cans'),(16.0,4,'日用品','Household')): hang(r,x,5.6,1.1,.255,2.3,aisle(n,a,e),0,top=H)
# frozen food island
fx0,fx1,fy0,fy1=17.0,18.7,8.0,10.2; r.box(fx0,fx1,fy0,fy1,.08,.82,'',(240,241,240),.45,faces='xXyY'); r.box(fx0+.05,fx1-.05,fy0+.05,fy1-.05,0,.08,'',(50,52,52),faces='xXyY'); r.box(fx0-.005,fx1+.005,fy0-.005,fy1+.005,.52,.6,'',(43,111,158),faces='xXyY')
for a,b,c,d in ((fx0,fx0+.08,fy0,fy1),(fx1-.08,fx1,fy0,fy1),(fx0+.08,fx1-.08,fy0,fy0+.08),(fx0+.08,fx1-.08,fy1-.08,fy1),((fx0+fx1)/2-.05,(fx0+fx1)/2+.05,fy0+.08,fy1-.08)): r.quad((a,c,.82),(b,c,.82),(b,d,.82),(a,d,.82),'',(226,229,229),g=.5)
for a,b in ((fx0+.08,(fx0+fx1)/2-.05),((fx0+fx1)/2+.05,fx1-.08)):
    r.quad((a,fy0+.08,.45),(b,fy0+.08,.45),(b,fy1-.08,.45),(a,fy1-.08,.45),'',(214,219,221)); c,d=fy0+.08,fy1-.08
    r.quad((a,d,.45),(b,d,.45),(b,d,.82),(a,d,.82),'',(232,235,236),flip=False); r.quad((b,c,.45),(a,c,.45),(a,c,.82),(b,c,.82),'',(232,235,236)); r.quad((a,c,.45),(a,d,.45),(a,d,.82),(a,c,.82),'',(232,235,236)); r.quad((b,d,.45),(b,c,.45),(b,c,.82),(b,d,.82),'',(232,235,236)); r.pane((a,c,.8),(b,c,.8),(b,d,.8),(a,d,.8),.2)
fz=[r.cell(pic(200,250,c,[('r',14,16,186,70,'#fff',10),('t',a,100,43,30,c,K,'mm',166),('e',30,90,170,214,'#f4efe4'),('e',44,102,156,202,d),('e',70,120,100,150,e),('e',100,150,134,180,e),('t','冷凍食品',100,234,18,'#fff',B,'mm')])) for a,c,d,e in (('ギョーザ','#b8261f','#d9a55c','#f0d9a8'),('チャーハン','#c98a12','#e8c25a','#d4472f'),('から揚げ','#8a3a12','#b86a2a','#d99548'),('うどん','#2b5c8f','#efe6cf','#fbf7ea'),('枝豆','#2f7a38','#6fae4a','#9ccf66'),('たこ焼き','#a82a4a','#c07a3a','#5a2f1a'))]
for c,(a,y) in zip(fz,(('冷凍ギョーザ',228),('冷凍チャーハン',298),('冷凍から揚げ',398),('冷凍うどん',178),('冷凍枝豆',198),('冷凍たこ焼き',278))): r.names[c]=[a,y,0]
for h,(a,b) in enumerate(((fx0+.08,(fx0+fx1)/2-.05),((fx0+fx1)/2+.05,fx1-.08))):
    for i in range(12):
        for j in range(4): r.put('34','bag',a+.1+j*(b-a-.2)/3,fy0+.2+i*(fy1-fy0-.4)/11,.455,rot=(0 if h else 0)+rn.uniform(-.06,.06),sz=(.17,.05,.23),own=fz[(i//2+h*3)%6],col=(255,255,255),pc=(i+j)%2==0)
hang(r,(fx0+fx1)/2,(fy0+fy1)/2,1.5,.3,2.2,r.cell(pic(900,180,'#2b6f9e',[('t','冷凍食品',450,76,92,'#fff',K,'mm'),('t','Frozen food',450,150,34,'#dceaf4',M_,'mm')])),0,top=H)
# check-outs: counter, belt side, register with screens, number lamp
reg=[('birch',(255,255,255))]; scr=r.cell(pic(320,200,'#12324a',[('r',0,0,320,38,'#1a6846'),('t','いらっしゃいませ',160,19,22,'#fff',B,'mm'),('t','お買上点数',20,70,20,'#cfe2ee',M_),('t','0点',300,70,24,'#fff',B,'rm'),('t','合計',20,130,34,'#fff',K),('t','¥0',300,130,46,'#ffe24a',K,'rm'),('t','ポイントカードはお持ちですか',160,180,17,'#cfe2ee',M_,'mm')]))
CK=[9.5,11.55,13.6]
for i,x in enumerate(CK):
    y0,y1=1.75,3.75; r.box(x-.3,x+.3,y0,y1,.08,.84,'',(226,222,208),.3,faces='xXyY'); r.box(x-.27,x+.27,y0+.03,y1-.03,0,.08,'',(50,52,52),faces='xXyY'); r.box(x-.33,x+.33,y0-.03,y1+.03,.84,.88,'steel',(255,255,255),.6); r.box(x-.305,x-.3,y0,y1,.6,.68,'',GR,faces='x')
    r.box(x-.28,x+.12,2.55,2.95,.88,.94,'',(40,42,44),.5); r.quad((x-.2,2.62,.942),(x+.04,2.62,.942),(x+.04,2.88,.942),(x-.2,2.88,.942),'',(24,30,34),g=.9)      # scanner plate
    r.box(x-.12,x+.28,2.98,3.4,.88,1.0,'',(46,48,50),.4); r.rod((x+.1,3.2,1.0),(x+.1,3.2,1.34),.018,col=(70,72,74)); r.box(x+.085,x+.115,3.0,3.4,1.24,1.52,'',(30,32,34),.5); r.quad((x+.118,3.03,1.27),(x+.118,3.37,1.27),(x+.118,3.37,1.49),(x+.118,3.03,1.49),cell=scr,em=.7); r.quad((x+.082,3.37,1.27),(x+.082,3.03,1.27),(x+.082,3.03,1.49),(x+.082,3.37,1.49),cell=scr,em=.7)
    r.box(x-.29,x-.15,3.1,3.26,.88,1.0,'',(228,228,224),.4); r.box(x-.28,x-.16,2.3,2.44,.88,1.06,'',(238,238,234),.4) # receipt printer, coin tray
    num=r.cell(pic(200,200,'#ffe24a',[('t',str(i+1),100,92,150,'#1a6846',K,'mm'),('t','レジ',100,176,34,'#1a6846',B,'mm')])); r.rod((x+.26,3.6,.88),(x+.26,3.6,2.0),.016,col=(200,202,204))
    for q in (((x+.14,3.48),(x+.38,3.48)),((x+.38,3.72),(x+.14,3.72)),((x+.14,3.72),(x+.14,3.48)),((x+.38,3.48),(x+.38,3.72))): (a,b),(c,d)=q; r.quad((a,b,2.0),(c,d,2.0),(c,d,2.24),(a,b,2.24),cell=num,em=.5)
    r.quad((x+.14,3.72,2.0),(x+.38,3.72,2.0),(x+.38,3.48,2.0),(x+.14,3.48,2.0),'',(230,226,190),flip=True)
    for j in range(8):
        for z in (0,): pass
# shopping baskets: stacks of open grey-green baskets with handles
def basket(x,y,z,rot=0,col=(60,132,96)):
    k=len(r.V); n0=r.n; a,b,h=.21,.145,.21; q=lambda *p:r.quad(*p,'',col,.3,step=.5); t=.86
    for s in (1,-1): r.quad((-a*t,-b*t*s,0),(a*t,-b*t*s,0),(a,-b*s,h),(-a,-b*s,h),'',col,.3,step=.5,flip=s<0); r.quad((-a*t,-b*t*s*.97,.006),(a*t,-b*t*s*.97,.006),(a*.98,-b*s*.97,h),(-a*.98,-b*s*.97,h),'',col,.3,step=.5,flip=s>0); r.quad((a*t*s,-b*t,0),(a*t*s,b*t,0),(a*s,b,h),(a*s,-b,h),'',col,.3,step=.5,flip=s<0); r.quad((a*t*s*.98,-b*t,.006),(a*t*s*.98,b*t,.006),(a*s*.98,b,h),(a*s*.98,-b,h),'',col,.3,step=.5,flip=s>0)
    r.quad((-a*t,-b*t,.006),(a*t,-b*t,.006),(a*t,b*t,.006),(-a*t,b*t,.006),'',col,.3,step=.5)
    for s in (1,-1): r.box(-a-.012,a+.012,b*s-.008,b*s+.012,h-.012,h+.006,'',tuple(int(v*.8) for v in col),step=.5); r.box(a*s-.008,a*s+.012,-b,b,h-.012,h+.006,'',tuple(int(v*.8) for v in col),step=.5)
    turnv(r,k,np.cos(rot),np.sin(rot),x,y); [v['P'].__setitem__((slice(None),2),v['P'][:,2]+z) for v in r.V[k:]]
r.box(15.55,16.25,.55,.95,0,.1,'',(70,72,74)); 
for sx in (15.72,16.08):
    for i in range(9): basket(sx,.75,.1+i*.05,np.pi/2)
for x in CK: basket(x+.02,2.05,.88,np.pi/2,(206,60,52))
sign(r,(15.4,Y0),(16.35,Y0),1.15,1.65,r.cell(pic(640,340,'#1a6846',[('t','いらっしゃいませ',320,80,64,'#fff',K,'mm',600),('t','買い物かごをお使いください',320,170,40,'#f3ead2',B,'mm',600),('t','24時間 営業中',320,262,46,'#ffe24a',K,'mm',600)])))
# packing table under the window
r.box(W0+.15,W1-.1,Y0+.02,Y0+.5,.76,.8,'birch',(255,255,255),.4,faces='xXyYZz')
for x in (W0+.2,(W0+W1)/2,W1-.18): r.box(x-.02,x+.02,Y0+.1,Y0+.42,0,.76,'',(190,193,195))
for x in (9.2,11.3,13.1): r.box(x-.09,x+.09,Y0+.06,Y0+.2,.8,.98,'',(238,238,236),.4); r.box(x+.18,x+.3,Y0+.08,Y0+.18,.8,.86,'',(60,120,170))
sign(r,(W0+.2,Y0),(W0+1.5,Y0),.86,1.1,r.cell(pic(640,120,'#fff',[('r',0,0,16,120,'#1a6846'),('t','袋詰めは こちらの台で お願いします',330,60,34,'#1a6846',B,'mm',590)])),.006)
basket(12.3,.62,.8,.1,(206,60,52)); basket(12.3,.62,.85,.1,(206,60,52))
# notices on the front wall, clock, extinguisher, staff door
sign(r,(14.1,Y0),(15.25,Y0),1.05,1.95,r.cell(pic(560,440,'#fff',[('r',0,0,560,90,'#c81e28'),('t','お得な情報',280,45,56,'#fff',K,'mm'),('t','毎週火曜日',280,150,54,'#1a6846',K,'mm'),('t','卵 1パック',150,236,40,'#222',B,'mm'),('t','158円',410,236,62,'#c81e28',K,'mm'),('t','毎週金曜日',280,320,54,'#1a6846',K,'mm'),('t','冷凍食品 2割引',280,396,48,'#c81e28',K,'mm')])))
sign(r,(20.3,Y0),(21.5,Y0),1.1,1.9,r.cell(pic(600,400,'#fff8e4',[('r',0,0,600,84,'#1a6846'),('t','今日のおすすめ',300,42,50,'#fff',K,'mm'),('t','青森産 りんご',40,150,44,'#222',B),('t','1個 128円',560,150,44,'#c81e28',K,'rm'),('t','国産 若どりもも',40,230,44,'#222',B),('t','298円',560,230,44,'#c81e28',K,'rm'),('t','生銀鮭 切身',40,310,44,'#222',B),('t','398円',560,310,44,'#c81e28',K,'rm')])))
r.put('34','clock',21.95,Y0+.025,2.1,rot=np.pi); r.put('34','ext',X1-.2,1.1,0,rot=-np.pi/2)
leafdoor(r,(22.95,Y1),(22.05,Y1),2.0,text=r.cell(pic(260,80,'#e9ebec',[('t','関係者以外立入禁止',130,40,27,'#c81e28',B,'mm',245)])),pane=True)
emg=r.cell(pic(480,160,'#0b8a4a',[('r',150,14,330,146,'#fff'),('t','非常口',405,80,44,'#fff',K,'mm',130),('e',222,30,248,56,'#0b8a4a'),('l',236,60,226,96,'#0b8a4a',20),('l',226,96,200,128,'#0b8a4a',11),('l',228,94,252,122,'#0b8a4a',11),('l',238,66,266,80,'#0b8a4a',9),('l',232,68,206,84,'#0b8a4a',9),('t','←',75,80,80,'#fff',K,'mm')])); sign(r,(17.9,Y0),(18.6,Y0),2.22,2.45,emg,.03,em=.8)
# eggs and bread at the ends of the shelves: a table with stacked packs
egg=r.cell(pic(256,150,'#e9eef0',[('e',14+(i%5)*47,14+(i//5)*64,54+(i%5)*47,66+(i//5)*64,'#f3dcc2') for i in range(10)]+[('r',60,52,196,96,'#d6342c'),('t','たまご 10個',128,74,24,'#fff',K,'mm')]))
r.names[egg]=['たまご 10個',158,0]
for x,_ in GX: 
    r.box(x-.44,x+.44,4.28,4.8,0,.55,'',(232,232,226),faces='xXyZ')
    for i in range(3):
        for j in range(2):
            for k in range(5): r.put('34','tray',x-.28+i*.28,4.42+j*.2,.55+k*.062,rot=rn.uniform(-.02,.02),sz=(.25,.15,.062),own=egg,col=(236,238,240),pc=k<3 and j==1)
    pop(x,4.26,.5,0,-1,card('たまご','1パック',158),.26,.17)
# lights and air
for y in (1.35,4.6,7.6,10.4):
    for x0 in (8.8,12.4,16.0,19.6): strip(r,x0,x0+2.6,y-.09,y+.09,H,drop=.05)
def ac(x,y): r.box(x-.42,x+.42,y-.42,y+.42,H-.035,H,'',(238,238,236),faces='xXyYz'); [r.quad((x+sx*.36,y+sy*.36,H-.037),(x+sx*.3,y+sy*.3,H-.037),(x+qx*.3,y+qy*.3,H-.037),(x+qx*.36,y+qy*.36,H-.037),'',(70,72,74),flip=True) for sx,sy,qx,qy in ((-1,-1,1,-1),(1,-1,1,1),(1,1,-1,1),(-1,1,-1,-1))]; r.quad((x-.24,y+.24,H-.037),(x+.24,y+.24,H-.037),(x+.24,y-.24,H-.037),(x-.24,y-.24,H-.037),'',(206,207,206))
ac(11.7,3.0); ac(18.2,3.0); ac(13.8,9.0); ac(20.7,8.9)
for x,y in ((15.7,3.6),(21.6,10.9),(9.2,11.0)): r.turn(x,y,[(0,H-.09),(.05,H-.085),(.06,H-.05),(.06,H)],'',(34,35,37),n=14)
r.quad((16.7,.7,.006),(19.8,.7,.006),(19.8,2.1,.006),(16.7,2.1,.006),'mat',(255,255,255))
# solid parts
r.wall(X0,Y0,E0,Y0); r.wall(E0,Y0,E0,.16); r.wall(E0,.17,X[1],.17); r.wall(X[3],.17,E1,.17); r.wall(E1,.16,E1,Y0); r.wall(E1,Y0,X1,Y0); r.wall(X1,Y0,X1,Y1); r.wall(X1,Y1,X0,Y1); r.wall(X0,Y1,X0,Y0)
for b in [(8.75,21.75,Y1-.93,Y1,0,2.2),(X0,X0+.96,5.05,11.35,0,2.6),(X1-.98,X1,vy0,vy1,0,2.),(ix0,ix1,iy0-.38,iy1,0,1.),(fx0,fx1,fy0,fy1,0,.85),(W0+.1,W1,Y0,Y0+.52,0,.82),(15.5,16.3,.5,1.0,0,.7)]+[(x-.47,x+.47,4.26,10.52,0,1.45) for x,_ in GX]+[(x-.33,x+.33,1.7,3.8,0,1.0) for x in CK]: r.block(*b)
if __name__=='__main__':
    fin=len(sys.argv)>1; r.probes=[(18.2,2.6),(10.1,2.8),(20.9,7.0),(16.1,11.1)]; r.fill=.05; r.bake(rays=256 if fin else 49,bounces=4 if fin else 3,lamp=20.)
    r.boost(lambda P:(P[:,0]<X0+.9)&(P[:,1]>5.0)&(P[:,1]<11.4),[1.21,1.3,1.38])
    shots(r,[((18.2,1.0,1.55),100,-8),((20.8,2.6,1.5),75,-10),((15.9,11.0,1.55),182,-6),((20.6,11.1,1.55),250,-8),((8.6,4.3,1.5),-40,-8),((16.0,5.2,1.5),200,-6),((18.0,10.9,1.5),92,-14),((10.6,1.2,1.5),60,-8),((20.4,5.0,1.45),185,-18)],'b36.png')
    if fin: r.write('o36',[[17.35,.14],[19.15,.14]],[0,1],[1,0],[18.2,4.0,1.5],extra={'shop':True})
