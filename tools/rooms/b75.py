"""A carriage of the Negishi Line train (JR East E233-1000): x along the train, y across (+y = the platform side), z from the floor. The middle of the car is the origin."""
import sys,os,rooms
for q_ in ('L','T'): # the extinguisher is lifted out of the ramen shop: take a game folder that still has the copy rooms.py knows
    if os.path.exists(f'../wt/{q_}/data2/{rooms.F["12"]}.js'): rooms.L=os.path.abspath(f'../wt/{q_}')+'/'; break
from parts import *
from prev import shots
H=2.27; X=9.6; Y=1.39; D=(-7.23,-2.41,2.41,7.23); hw=.65; DH=1.87
r=Room('75','train',[(-X,-Y),(X,-Y),(X,Y),(-X,Y)],H,(0,0),ex=(1,0),ey=(0,1),floor=0.,seed=75); r.sky=.62
def packed(W=2048,gap=8):
    """the picture sheet: every picture goes on the first shelf that has room for it"""
    im=r.cimg; od=sorted(range(len(im)),key=lambda i:-im[i].size[1]); sh=[]; pos=[None]*len(im); y=gap//2
    for i in od:
        w,h=im[i].size; q=next((q for q in sh if q[0]+w+gap//2<=W and q[2]>=h),None)
        if q is None: q=[gap//2,y,h]; sh.append(q); y+=h+gap
        pos[i]=[q[0],q[1],w,h]; q[0]+=w+gap
    A=np.zeros((int(math.ceil(y/128)*128),W,3),'u1')
    for i,(x,y,w,h) in enumerate(pos): A[y-gap//2:y+h+gap//2,x-gap//2:x+w+gap//2]=np.pad(np.asarray(im[i]),((gap//2,gap//2),(gap//2,gap//2),(0,0)),'edge')
    r.cells=pos; r.A=Image.fromarray(A); return r.A
r.atlas=packed
white=(232,233,231); grey=(196,198,199); steel_=(188,191,193); dark=(38,40,42)
fl=lambda x0,x1,y0,y1,z,c,m='',g=.35,**k: r.quad((x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z),m,c,g,**k)
def tube(path,rad,mat='steel',col=(236,238,240),g=.9,n=7):
    """one bent tube through the points of path, rings shared at the bends"""
    p=np.array(path,float); d=np.diff(p,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; k=len(p); t=np.concatenate([d[:1],d[:-1]+d[1:],d[-1:]]); t/=np.linalg.norm(t,axis=1)[:,None]; h=np.array([0,0,1.]) if abs(t[0][2])<.9 else np.array([1.,0,0]); x=np.cross(t[0],h); x/=np.linalg.norm(x); A=np.linspace(0,2*np.pi,n+1); P=[];N=[]
    for i in range(k):
        x=x-t[i]*(x@t[i]); x/=np.linalg.norm(x); y=np.cross(t[i],x); q=x*np.cos(A)[:,None]+y*np.sin(A)[:,None]
        if 0<i<k-1: # on the plane that halves the bend
            b=d[i]-d[i-1]; l=np.linalg.norm(b)
            if l>1e-6: b/=l; q=q+b*(q@b)[:,None]*(1/max(.5,abs(t[i]@d[i]))-1)
        P.append(p[i]+q*rad); N.append(q/np.linalg.norm(q,axis=1)[:,None])
    T=[[i*(n+1)+j,i*(n+1)+j+1,(i+1)*(n+1)+j+1] for i in range(k-1) for j in range(n)]+[[i*(n+1)+j,(i+1)*(n+1)+j+1,(i+1)*(n+1)+j] for i in range(k-1) for j in range(n)]; P=np.concatenate(P); a,b,c=T[0]; f=1 if np.cross(P[b]-P[a],P[c]-P[a])@N[0][0]>0 else -1
    return r.add(P,np.concatenate(N),[u[::f] for u in T],r.layer(mat) if mat else 20,col,g,np.zeros((len(P),2)))
# floor: glossy beige down the middle, dark strips under the seats, deep yellow studded plates and steel sills in the doorways
def stud():
    im=np.zeros((160,160,3))+(205,160,50)
    for j in range(16):
        for i in range(9): x,y=int(i*17.8+(j%2)*8.9),j*10; im[y+2:y+7,x+1:min(160,x+14)]=(219,175,64); im[y+7:y+8,x+1:min(160,x+14)]=(172,130,36)
    return Image.fromarray(im.astype('u1'))
YL=r.cell(stud()); YF=.83; PX=8.02; n_=r.n; fl(-X,PX,-YF,YF,0,(136,122,107),'',.78,step=.45); r.shell.append((n_,r.n)); CR=(240,231,207)
for i in range(21): w_=(X-PX)/21; fl(PX+i*w_,PX+(i+1)*w_,-YF,YF,0,(150,82,78) if i%2 else (166,104,96),'',.7,step=.83) # floor of the priority corner: soft red stripes
for s in (-1,1):
    for x0,x1 in zip((-X,*(d+hw for d in D)),(*(d-hw for d in D),X)): a,b=sorted((s*YF,s*Y)); fl(x0,x1,a,b,0,(46,45,43),'',.5,step=.6)
    for d in D:
        a,b=sorted((s*YF,s*(Y-.01))); [r.quad((x,a,0),(x+hw*2/3,a,0),(x+hw*2/3,b,0),(x,b,0),cell=YL,g=.3,step=.45) for x in (d-hw,d-hw/3,d+hw/3)]; a,b=sorted((s*(Y-.01),s*(Y+.03))); fl(d-hw,d+hw,a,b,.003,(225,228,230),'steel',.6)
# side walls with windows; door openings
win=[(-1.,1.),(3.82,5.82),(-5.82,-3.82),(8.35,9.1),(-9.1,-8.35)]; W0,W1=.85,1.79; WR=.1 # TRAIN.geo in trainpatch.py has the same windows outside
FC=lambda s,*P:P if s>0 else (P[1],P[0],P[3],P[2]) # four corners given left to right along x, seen from the room on either side
def window(s,p,q):
    """one pane with round corners in a dark rubber seat, off the middle an upright"""
    c=[(p+WR,W0+WR,180),(q-WR,W0+WR,270),(q-WR,W1-WR,0),(p+WR,W1-WR,90)]; ring=[]; y=s*Y; n=[0,-s,0]
    for (cx,cz,a0),(kx,kz) in zip(c,((p,W0),(q,W0),(q,W1),(p,W1))):
        arc=[(cx+WR*np.cos(t),cz+WR*np.sin(t)) for t in np.radians(a0+np.array([0,30,60,90]))]; ring+=arc; T=[[0,i+2,i+1] if s>0 else [0,i+1,i+2] for i in range(3)]; r.add(np.array([(kx,y,kz)]+[(x,y,z) for x,z in arc]),n,T,20,white,.35)
    for (x0,z0),(x1,z1) in zip(ring,ring[1:]+ring[:1]):
        P=[(x0,y,z0),(x1,y,z1),(x1,y+s*.045,z1),(x0,y+s*.045,z0)]; r.quad(*(P if s>0 else P[::-1]),'',(34,36,38),.4,step=.7)
    r.pane((p,y+s*.03,W0),(q,y+s*.03,W0),(q,y+s*.03,W1),(p,y+s*.03,W1))
    if q-p>1: m=(p+q)/2+.2; r.box(m-.03,m+.03,*sorted((y+s*.01,y+s*.045)),W0,W1,'',(24,25,27),.4,faces='xXy' if s>0 else 'xXY',step=.5)
def side(s):
    a,b=((X,Y),(-X,Y)) if s>0 else ((-X,-Y),(X,-Y)); f=(lambda x:X-x) if s>0 else (lambda x:x+X)
    hs=[(*sorted((f(d-hw),f(d+hw))),0,DH) for d in D]; hw_=[(*sorted((f(p),f(q))),W0,W1) for p,q in win]
    wallq(r,a,b,0,1.9,'',white,hs+hw_,step=.35,g=.35)
    for h in hs: slot(r,a,b,h,.032,'steel',(225,228,230),g=.55,sill=False)
    for p,q in win: window(s,p,q)
k_=len(r.V); side(1); side(-1)
for v in r.V[k_:]:
    if v['P'][:,0].min()>7.879: k=(v['m']==20)&(v['c'][:,0]>220); v['c'][k,:3]=CR # the wall round the priority seats is cream
# ceiling: middle with the air slots, a row of lights either side, sloping panels, the band for posters
def prof(pts,c,m='',g=.2,em=0,x0=-X,x1=X,step=.5):
    for (y0,z0),(y1,z1) in zip(pts,pts[1:]):
        for s in (1,-1): r.quad(*[(x,s*y,z) for x,y,z in ((x0,y0,z0),(x1,y0,z0),(x1,y1,z1),(x0,y1,z1))][::1 if s>0 else -1],m,c,g,em,step=step if abs(y1-y0)>.1 else 1.)
pp=lambda pts,c,**k: prof([(y,z) for y,z in pts],c,**k)
EC_=.25 # own light of the ceiling boards: they hang above the lamps' edge and the dark floor sends little up
n_=r.n; pp([(1.39,1.9),(1.36,1.92),(1.22,2.09)],white); pp([(1.22,2.09),(.84,2.2)],white,em=EC_*.4); pp([(.84,2.2),(.84,2.245)],white); pp([(.64,2.245),(.64,2.22),(.2,2.22),(.2,2.19)],white,em=EC_); r.shell.append((n_,r.n))
GR=r.cell(Image.fromarray(np.repeat(np.array([(196,197,196) if y<10 or y>245 else (100,102,103) if (y-10)%14<5 else (207,208,206) for y in range(256)],'u1')[:,None],32,1))) # the air grille: fine ribs along the car
r.quad((-X,.2,2.19),(X,.2,2.19),(X,-.2,2.19),(-X,-.2,2.19),cell=GR,step=.8,em=EC_*.6)
for s in (1,-1):
    for i in range(12): x0=-X+.06+i*1.59; a,b=sorted((s*.655,s*.825)); r.quad((x0,b,2.243),(x0+1.55,b,2.243),(x0+1.55,a,2.243),(x0,a,2.243),'lamp',(255,254,250),em=1.,step=.55); r.quad((x0+1.55,b,2.243),(x0+1.59,b,2.243),(x0+1.59,a,2.243),(x0+1.55,a,2.243),'',(200,202,203))
    a,b=sorted((s*.6,s*.62)); r.quad((-X,b,2.217),(X,b,2.217),(X,a,2.217),(-X,a,2.217),'',(46,48,50),step=.6)
# posters
def ad(w,h,bg,big,small,fg='#fff',ac='#e8b030',px=None):
    return pic(w,h,bg,[('r',0,h*.80,w,h,ac),('e',w*.62,-h*.25,w*1.15,h*.75,ac),('t',big,w*.06,h*.36,px or h*.3,fg,K,'lm',w*.86),('t',small,w*.06,h*.66,h*.115,fg,M_,'lm',w*.86),('t','JR東日本',w*.94,h*.9,h*.09,'#1c1c1c',B,'rm')])
A=[r.cell(ad(480,340,*a)) for a in (('#0d3b66','みなとみらいの夜景','桜木町駅から歩いて5分','#fff','#f0c24b'),('#8f2d2d','鎌倉 紅葉さんぽ','大船乗り換え 横須賀線で7分','#fff','#e88f3a'),('#1f6f54','根岸森林公園','根岸駅からバス 芝生の丘へ','#fff','#c9dc6b'),('#f4efe4','中華街の朝粥','石川町駅 中華街口すぐ','#7c1d14','#e2584a'),('#31356e','駅ナカ 忘れ物は','遺失物センターへ お早めに','#fff','#7fb2e5'),('#fbfbf7','車内マナー','通話はご遠慮ください','#1d1d1d','#58b368'))]
S_=[r.cell(ad(480,340,*a)) for a in (('#fff6d8','ポイントがたまる','モバイルSuicaでお買い物','#2a2a2a','#38b26b'),('#12406b','横浜 元町 冬のセール','1月2日から','#fff','#ef5da8'),('#e9f4fb','優先席をゆずりましょう','お年寄り・からだの不自由な方・妊娠中の方','#0d3b66','#5bc0de'),('#7a1f2b','夜の動物園','金沢動物園 土曜は夜8時まで','#fff','#f2c14e'),('#fdfdfd','求人 駅のお仕事','未経験歓迎 横浜・関内・大船','#222','#ff8c42'))]
for s in (1,-1):
    k=0
    for c,n in ((0,6),(4.82,6),(-4.82,6),(8.6,2),(-8.6,2)):
        for i in range(n):
            x=c+(i-(n-1)/2)*.54; p,q=x-.255,x+.255; L=[(1.352,1.924),(1.217,2.088),(1.075,2.129)]; l1=np.hypot(.135,.164); l2=np.hypot(.142,.041); v0=1.
            for (y0,z0),(y1,z1),h in zip(L,L[1:],(l1,l2)): v1=v0-h/(l1+l2); P=[(p,s*y0,z0),(q,s*y0,z0),(q,s*y1,z1),(p,s*y1,z1)]; r.quad(*(P if s>0 else [P[1],P[0],P[3],P[2]]),cell=S_[(k*2+i*3+(s>0))%5],step=.52,uv=(0,v1,1,v0)); v0=v1
        k+=1
for i,x in enumerate((-8.6,-5.9,-4.0,-.8,.8,4.0,5.9,8.6)):
    for j,o in enumerate((-.27,.27)): r.box(x-.004,x+.004,o-.262,o+.262,1.83,2.19,'',(240,240,238),faces='yYz'); c=A[(i*2+j)%6]; r.quad((x-.005,o+.258,1.835),(x-.005,o-.258,1.835),(x-.005,o-.258,2.185),(x-.005,o+.258,2.185),cell=c); r.quad((x+.005,o-.258,1.835),(x+.005,o+.258,1.835),(x+.005,o+.258,2.185),(x+.005,o-.258,2.185),cell=A[(i*2+j+3)%6])
# over the doors: box with two screens, route map
lm=pic(640,360,'#f7f9fa',[('r',0,0,640,64,'#1d2530'),('t','根岸線  Negishi Line',24,33,34,'#fff',B),('t','関内',320,160,112,'#111',K,'mm'),('t','Kannai   かんない',320,244,34,'#333',M_,'mm'),('l',60,312,580,312,'#00b2e5',14)]+[('e',x-15,297,x+15,327,'#fff') for x in (100,210,320,430,540)]+[('e',308,300,332,324,'#e5352b')]+[('t',t,x,344,20,'#333',B,'mm') for t,x in (('横浜',100),('桜木町',210),('関内',320),('石川町',430),('山手',540))])
nw=pic(640,360,'#0e4c92',[('r',0,0,640,70,'#0a2f5c'),('t','ニュース・天気',24,36,34,'#fff',B),('t','横浜',90,150,48,'#fff',K,'lm'),('e',250,100,350,200,'#ffc83d'),('t','14° / 6°',400,150,52,'#fff',B,'lm'),('r',0,250,640,360,'#f4f7fb'),('t','みなとみらい線・根岸線とも平常運転',320,305,30,'#12305a',B,'mm')])
rt=pic(900,120,'#fff',[('l',40,72,860,72,'#00b2e5',12)]+[z for i,t in enumerate(('大宮','赤羽','上野','東京','品川','川崎','鶴見','横浜','桜木町','関内','石川町','山手','根岸','磯子','洋光台','大船')) for z in (('e',40+i*54.6-8,64,40+i*54.6+8,80,'#fff' if t!='関内' else '#e5352b'),('t',t,40+i*54.6,98,15,'#222',B,'mm'))]+[('t','京浜東北線・根岸線  路線図',20,24,24,'#0d3b66',B)])
LC,NW,RT=r.cell(lm),r.cell(nw),r.cell(rt)
for s in (1,-1):
    for d in D:
        p,q=d-hw-.1,d+hw+.1; y0,y1=sorted((s*1.2,s*(Y+.01))); r.box(p,q,y0,y1,DH,2.09,'',(236,237,236),.3,faces='xXzyY'); y=s*1.197
        def face(a,b,z0,z1,c,em=0.):
            P=[(a,y,z0),(b,y,z0),(b,y,z1),(a,y,z1)]; r.quad(*(P if s>0 else [P[1],P[0],P[3],P[2]]),cell=c,em=em)
        # -y side looks along +y: left and right swap on the other side
        z0,z1=1.905,2.075; ww=(z1-z0)*16/9; face(d-ww-.02,d-.02,z0,z1,LC,.75); face(d+.02,d+ww+.02,z0,z1,NW,.75); 
        [r.quad(*(lambda P:P if s>0 else [P[1],P[0],P[3],P[2]])([(a,s*1.198,z0-.012),(b,s*1.198,z0-.012),(b,s*1.198,z1+.012),(a,s*1.198,z1+.012)]),'',(20,21,23)) for a,b in ((d-ww-.035,d+ww+.035),)]
# benches: seven places between the doors, three at the ends (priority seats at one end)
def cush(c):
    """cushion: one deep colour, only the grain of the plush"""
    n=np.random.default_rng(7); return Image.fromarray((np.array(c)*(1+n.normal(0,.035,(64,64,1)))).clip(0,255).astype('u1'))
def back(c,B_):
    """back: rows of short bars, a little lighter, greyer or darker than the ground, broken like bricks; the ends meet when the picture is laid side by side"""
    n=np.random.default_rng(11); W,Hh=240,226; im=np.zeros((Hh,W,3))+c
    for y in range(0,Hh,8):
        x=int(n.integers(0,W)); e=x+W-20
        while x<e: l=min(int(n.integers(18,76)),e-x+8); im[y:y+7,np.arange(x,x+l)%W]=B_[int(n.integers(len(B_)))]; x+=l+int(n.choice((0,0,14,46)))
    return Image.fromarray((im*(1+n.normal(0,.03,(Hh,W,1)))).clip(0,255).astype('u1'))
def slant(c,h):
    """back of the priority seats: slanting stripes 7 cm wide"""
    W,Hh=240,226; y,x=np.mgrid[0:Hh*2,0:W*2]/2.; im=np.where((((x+y)%60)<30)[...,None],c,h).astype('f4'); return Image.fromarray(im.astype('u1')).resize((84,Hh),Image.LANCZOS)
FB=r.cell(cush((25,36,96))),r.cell(back((50,60,134),[(72,84,156),(80,104,160),(92,86,142),(60,90,154),(44,52,118),(64,72,146),(86,92,150)])),(24,34,92)
FR=r.cell(cush((34,38,37))),r.cell(slant((128,28,44),(66,18,28))),(30,33,32)
def bench(x0,n,s,c):
    w=.457; T=lambda *P:P if s>0 else (P[1],P[0],P[3],P[2]); yy=lambda d:s*(Y-d); vb=lambda z:1-(z-.43)/.43 # the back's picture is .457 wide and .43 high, laid on by height
    for i in range(n):
        a,b=x0+i*w+.0015,x0+(i+1)*w-.0015
        # cushion: hollow in the middle, rounded front; back leaning a little
        pr=[(.03,.41),(.10,.425),(.40,.44),(.46,.425),(.485,.39),(.475,.35)]; bk=[(.085,.43),(.075,.6),(.035,.84),(.01,.86)]
        for L in (pr,bk):
            for (d0,z0),(d1,z1) in zip(L,L[1:]):
                if L is pr: P=[(a,yy(d1),z1),(b,yy(d1),z1),(b,yy(d0),z0),(a,yy(d0),z0)]; uv=(0,min(d0,d1)*2,1,max(d0,d1)*2)
                else: P=[(a,yy(d0),z0),(b,yy(d0),z0),(b,yy(d1),z1),(a,yy(d1),z1)]; uv=(0,vb(z1),1,vb(z0))
                v=r.quad(*T(*P),cell=c[L is bk],g=.05,step=.16,uv=uv); P_=v['P']; q=np.sin(np.pi*(P_[:,0]-a)/(b-a)); P_[:,2 if L is pr else 1]-=.016*q*(1 if L is pr else -s); v['P']=P_
        for e,sg in ((a,-1),(b,1)):
            Q=np.array([(e,yy(d),z) for d,z in pr]+[(e,yy(.03),.35)]); r.add(Q,[sg,0,0],[[0,i_,i_+1] if sg*s>0 else [0,i_+1,i_] for i_ in range(1,len(Q)-1)],20,c[2],.1)
    L_=x0,x0+n*w; y0,y1=sorted((yy(.42),yy(.03))); f='y' if s>0 else 'Y'; r.box(*L_,y0,y1,.325,.342,'',(150,153,155),faces='xXz'+f,step=.8); dk=tuple(v*.7 for v in c[2]); r.quad(*T((L_[0],yy(.4),.385),(L_[1],yy(.4),.385),(L_[1],yy(.02),.385),(L_[0],yy(.02),.385)),'',dk,step=.8); r.quad(*T((L_[0],yy(.012),.38),(L_[1],yy(.012),.38),(L_[1],yy(.012),.85),(L_[0],yy(.012),.85)),'',dk,step=.8); y0,y1=sorted((yy(.14),yy(.002))); r.box(*L_,y0,y1,0,.335,'',(206,208,208),faces='xX'+f); [r.quad(*T((x_-.16,yy(.143),.09),(x_+.16,yy(.143),.09),(x_+.16,yy(.143),.24),(x_-.16,yy(.143),.24)),'',(120,123,125)) for x_ in np.arange(L_[0]+.4,L_[1]-.2,.8)]
    r.block(float(L_[0]),float(L_[1]),float(min(yy(.47),yy(0))),float(max(yy(.47),yy(0))),0,.45)
seats=[]
for s in (1,-1):
    for c in (0,4.82,-4.82): bench(c-1.6,7,s,FB); seats.append((c-1.6,c+1.6,s))
    bench(8.08,3,s,FR); bench(-9.45,3,s,FB); seats+=[(8.08,9.45,s),(-9.45,-8.08,s)]
# end panels of the benches beside the doors: moulded white boards clear of the floor, a raised pad towards the door, a hollow towards the seats
PW=(238,237,233); CH=(236,238,240); ST_=('steel',CH,.9); YE=(225,150,45)
PO=[(0,.26),(.36,.24),(.45,.26),(.5,.32),(.522,.42),(.53,.78),(.505,.88),(.44,.97),(.24,1.17),(.17,1.215),(.09,1.23),(0,1.23)]
PAD=[(.1,.62),(.38,.6),(.42,.66),(.42,.8),(.37,.89),(.25,.985),(.12,1.0),(.09,.96)]; HOL=[(.07,.47),(.42,.45),(.455,.52),(.46,.77),(.41,.87),(.21,1.075),(.13,1.13),(.07,1.13)]
def band(A,B):
    """triangles between an outline A and a smaller one B, both running the same way round"""
    A,B=np.array(A),np.array(B); k=int(np.linalg.norm(B-A[0],axis=1).argmin()); i=j=0; T=[]; na,nb=len(A),len(B); jj=lambda j:na+(k+j)%nb
    while i<na or j<nb:
        da=np.linalg.norm(A[(i+1)%na]-B[(k+j)%nb]) if i<na else 9; db=np.linalg.norm(A[i%na]-B[(k+j+1)%nb]) if j<nb else 9
        if da<=db: T.append([i%na,(i+1)%na,jj(j)]); i+=1
        else: T.append([i%na,jj(j+1),jj(j)]); j+=1
    return T
def shrink(P,w):
    P=np.array(P); a=P-np.roll(P,1,0); b=np.roll(P,-1,0)-P; a/=np.linalg.norm(a,axis=1)[:,None]; b/=np.linalg.norm(b,axis=1)[:,None]; n=np.stack([-(a+b)[:,1],(a+b)[:,0]],1); n/=(1+(a*b).sum(1))[:,None]; return P+n*w
def panel(xo,sg,s,PW=PW):
    pt=lambda q,x:np.array([(x,s*(Y-d),z) for d,z in q]); 
    def face(e,out,rim,h):
        """one side of the board: e = where, out = which way it looks, rim = outline of the pad, h = how far it stands out"""
        f=1 if (out>0)==(s<0) else -1; g=lambda T:[t[::f] for t in T]; top=shrink(rim,.022); n0=[out,0,0]
        r.add(np.concatenate([pt(PO,e),pt(rim,e)]),n0,g(band(PO,rim)),20,PW,.45); k=len(rim); q=np.roll(np.array(rim),-1,0)-np.array(rim); q=q+np.roll(q,1,0); q/=np.linalg.norm(q,axis=1)[:,None]; nn=np.array([(out*.022,-s*u[1]*h,-u[0]*h) for u in q]) # sloping edge of the pad
        nn=np.array([(out*.022,-s*u[1]*h*-1*-1,-u[0]*h) for u in q]); nn/=np.linalg.norm(nn,axis=1)[:,None]
        r.add(np.concatenate([pt(rim,e),pt(top,e+out*h)]),np.concatenate([nn,nn]),g([[i,(i+1)%k,k+(i+1)%k] for i in range(k)]+[[i,k+(i+1)%k,k+i] for i in range(k)]),20,PW,.45); r.add(pt(top,e+out*h),n0,g([[0,i,i+1] for i in range(1,k-1)]),20,PW,.45)
    face(xo+sg*.02,sg,PAD,.012); face(xo-sg*.02,-sg,HOL,-.01); O=np.array(PO); t=np.gradient(O,axis=0); nn=np.array([(0,-s*b,-a) for a,b in t]); nn/=np.linalg.norm(nn,axis=1)[:,None]; k=len(PO)
    for w,o,c,i0,i1 in ((.02,0,PW,0,k),(.0035,.002,(40,41,43),2,k-1)): # the edge, and the dark seam between its two halves
        q=O[i0:i1]; m=i1-i0; e=np.stack([t[i0:i1,1],-t[i0:i1,0]],1); e/=np.linalg.norm(e,axis=1)[:,None]; q=q+e*o; f=1 if s>0 else -1; r.add(np.concatenate([pt(q,xo-w),pt(q,xo+w)]),np.concatenate([nn[i0:i1]]*2),[v[::f] for i in range(m-1) for v in ([i,m+i,m+i+1],[i,m+i+1,i+1])],20,c,.45)
def rack(a,b,s,col):
    """luggage rack: a solid board with a chrome tube along its front that bends down into the end panels, white brackets"""
    yy=lambda d:s*(Y-d); z=1.735; f=lambda d0,d1,z0,z1:r.quad(*FC(s,(a+.05,yy(d0),z0),(b-.05,yy(d0),z0),(b-.05,yy(d1),z1),(a+.05,yy(d1),z1)),'',(228,230,229),.4,step=.8); f(.35,.0,z,z); f(.0,.35,z-.012,z-.012); f(.35,.35,z-.012,z)
    for x in (a+.05,b-.05):
        for e,o in ((x-.004,-1),(x+.004,1)):
            for q in (((0,1.712),(.3,1.716),(.3,1.755),(0,1.755)),((.3,1.716),(.38,1.742),(.37,1.768),(.3,1.755)),((0,1.755),(.085,1.755),(.05,1.912),(.0,1.9))): P=[(e,yy(d),z_) for d,z_ in q]; r.quad(*(P if (o>0)==(s<0) else P[::-1]),'',PW,.35)
        L=[(0,1.712),(.3,1.716),(.38,1.742),(.37,1.768),(.3,1.755),(.085,1.755),(.05,1.912)]
        for (d0,z0),(d1,z1) in zip(L,L[1:]): P=[(x-.004,yy(d0),z0),(x+.004,yy(d0),z0),(x+.004,yy(d1),z1),(x-.004,yy(d1),z1)]; r.quad(*(P if s>0 else P[::-1]),'',PW,.35)
    en=lambda x,o:[(x-o*.14,.36,1.752),(x-o*.05,.362,1.75),(x+o*.005,.38,1.744),(x+o*.028,.425,1.722),(x+o*.03,.475,1.675),(x+o*.03,.515,1.595),(x+o*.03,.53,1.49),(x+o*.03,.53,1.13),(x+o*.03,.515,1.05),(x+o*.03,.475,.995),(x+o*.03,.42,.965)]
    L=(en(a,-1)[::-1] if a>-9.4 else [(a,.36,1.752)])+[(x,.36,1.752) for x in np.linspace(a,b,4)[1:-1]]+(en(b,1) if b<9.4 else [(b,.36,1.752)]); 
    if col[0]: tube([(x,yy(d),z_) for x,d,z_ in L],.0155,*col,n=7)
    else: tube([(x,yy(d),z_) for x,d,z_ in L[10:]],.0155,*ST_,n=7); tube([(x,yy(d),z_) for x,d,z_ in L[:11]],.0155,*col,n=7) # yellow pole, plain rail
ends=[]
for a,b,s in seats:
    col=('',YE,.4) if a>8 else ST_
    for x,sg in ((a,-1),(b,1)):
        if abs(x)>9.4: continue
        xo=x+sg*.03; panel(xo,sg,s,CR if a>8 else PW); ends.append((xo,s)); r.block(float(xo-.03),float(xo+.03),float(min(s*(Y-.55),s*Y)),float(max(s*(Y-.55),s*Y)),0,1.23)
    if b-a>2:
        for k in (2,5): x=a+.457*k; tube([(x,s*(Y-d),z) for d,z in ((.465,.36),(.505,.47),(.545,.75),(.557,1.1),(.538,1.42),(.47,1.665),(.362,1.752))],.0155,*col,n=7)
    rack(a,b,s,col)
# long handles on the door posts, steel kick plates, framed posters beside the windows
for s in (1,-1):
    for d in D:
        for o in (-1,1):
            x=d+o*.7; tube([(x,s*(Y-q),z) for q,z in ((0,.45),(.055,.47),(.055,1.4),(0,1.42))],.0125,n=5); e=8.05 if abs(d+o)>8 else 0; x0,x1=sorted((d+o*hw,d+o*(.815 if abs(d+o)>8 else .775))); r.quad(*FC(s,(x0,s*(Y-.003),0),(x1,s*(Y-.003),0),(x1,s*(Y-.003),.14),(x0,s*(Y-.003),.14)),'steel',(205,208,210),.7)
    for i,c in enumerate((-4.82,0,4.82)):
        for j,o in enumerate((-1.32,1.32)):
            x0,x1,z0,z1=c+o-.26,c+o+.26,1.265,1.635; y=s*(Y-.012); f=.014; AL=(205,207,208); r.quad(*FC(s,(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)),cell=A[(i*2+j*3+(s>0)*4+1)%6],step=.3)
            for p0,p1,q0,q1 in ((x0-f,x1+f,z0-f,z0),(x0-f,x1+f,z1,z1+f),(x0-f,x0,z0,z1),(x1,x1+f,z0,z1)): r.box(p0,p1,*sorted((s*Y,y-s*.003)),q0,q1,'steel',AL,.7,faces=('y' if s>0 else 'Y')+('zZ' if p1-p0>.1 else 'xX'),step=.7)
# strap rails all along the car and one across every doorway; black straps with a sleeve, their rings facing down the car
def ring():
    pts=[(0,.122),(.05,.024),(.041,.009),(-.041,.009),(-.05,.024)]; P=[];N=[];T=[]; k=len(pts); n=4; A=np.arange(n+1)*np.pi*2/n+np.pi/4 # a closed ring, four-sided and softly shaded
    for i in range(k):
        a,b,c=[np.array(pts[(i+j)%k]) for j in (-1,0,1)]; t=c-b; u=b-a; t=t/np.linalg.norm(t); u=u/np.linalg.norm(u); m=t+u; m/=np.linalg.norm(m); o=np.array([m[1],-m[0]]); w=1/max(.6,m@t)
        for q in A: P.append((b[0]+o[0]*np.cos(q)*.0098*w,np.sin(q)*.0098,b[1]+o[1]*np.cos(q)*.0098*w)); N.append((o[0]*np.cos(q),np.sin(q),o[1]*np.cos(q)))
    for i in range(k):
        for j in range(n): a,b=i*(n+1)+j,(i+1)%k*(n+1)+j; T+=[[a,b,a+1],[a+1,b,b+1]]
    def bar(z0,z1,rx,ry):
        o=len(P)
        for z in (z0,z1):
            for q in A: P.append((np.cos(q)*rx,np.sin(q)*ry,z)); N.append((np.cos(q),np.sin(q),0))
        for j in range(n): T.extend([[o+j,o+j+1,o+j+n+1],[o+j+1,o+j+n+2,o+j+n+1]])
    bar(.114,.18,.0165,.0145); bar(.18,.3,.0125,.004); S=np.array([.12,.03,.3]); N_=np.array(N)*S; P_=np.array(P); T=np.array(T)
    f=np.cross(P_[T[:,1]]-P_[T[:,0]],P_[T[:,2]]-P_[T[:,0]]); w=(f*np.array(N)[T].sum(1)).sum(1)<0; T[w]=T[w][:,[0,2,1]]; return P_/S,N_/np.linalg.norm(N_,axis=1)[:,None],T
r.body('strap',*ring(),gloss=.42); BK=(25,25,27); rn=np.random.default_rng(4)
def strap(x,y,z,rot,c,pc):
    t=rn.uniform(-.07,.07); rot+=rn.choice((0,np.pi)); M=rotm((rot,t)); q=np.array([x,y,z])-M@np.array([0,0,.3]); r.set('strap',*map(float,q),float(rot),(.12,.03,.3),c,pc=pc,tilt=float(t))
for s in (1,-1):
    y=s*.8; tube([(x,y,1.93) for x in np.linspace(-9.5,9.5,15)],.0135,n=6)
    for x in (-9.45,-8.05,-6.4,-4.82,-3.24,-1.6,0,1.6,3.24,4.82,6.4,8.05,9.45): r.rod((x,y,1.93),(x,y,2.243),.009,'steel',CH,g=.9,n=5)
    xs=[c-1.62+3.24*(i+.5)/9 for c in (-4.82,0,4.82) for i in range(9)]+[d+(i-1.5)*.4 for d in D for i in range(4)]+[e+1.45*(i+.5)/4 for e in (-9.5,8.05) for i in range(4)]
    for i,x in enumerate(sorted(xs)): strap(x,y,1.935,np.pi/2,(246,180,66) if x>8.05 else BK,i%2==1)
for d in D:
    tube([(d,y,2.06) for y in (-.62,0,.62)],.0125,n=6); [r.rod((d,y,2.06),(d,y,2.2),.009,'steel',CH,g=.9,n=5) for y in (-.58,.58)]
    for i in range(4): strap(d,-.45+i*.3,2.065,0,BK,i%2==1)
# doors: grey panels, tall rounded windows, yellow edges; platform side slides (leaf 0 to -x, leaf 1 to +x)
st1=r.cell(pic(150,230,'#ffffff',[('r',0,0,150,230,'#fff'),('e',25,20,125,120,'#e23b2e'),('e',38,33,112,107,'#fff'),('l',50,95,100,45,'#e23b2e',12),('t','ドアに',75,150,30,'#222',K,'mm'),('t','ご注意',75,190,30,'#222',K,'mm')]))
def leaf(d,sg,s):
    a,b=sorted((d+sg*.002,d+sg*(hw+.02))); y=s*(Y+.016); wa,wb=sorted((d+sg*.13,d+sg*.53)); t=.02; T=lambda *P:P if s>0 else (P[1],P[0],P[3],P[2]); yi,yo=y-s*t/2,y+s*t/2
    for p,q,z0,z1 in ((a,b,.012,W0),(a,b,W1,DH+.02),(a,wa,W0,W1),(wb,b,W0,W1)):
        r.quad(*T((p,yi,z0),(q,yi,z0),(q,yi,z1),(p,yi,z1)),'',(222,224,223),.45,step=.4); r.quad(*T((q,yo,z0),(p,yo,z0),(p,yo,z1),(q,yo,z1)),'',(150,153,155),.5,step=.9)
    for p,q,z0,z1 in ((wa-.012,wa,W0-.012,W1+.012),(wb,wb+.012,W0-.012,W1+.012),(wa,wb,W0-.012,W0),(wa,wb,W1,W1+.012)): r.box(p,q,*sorted((yi-s*.003,yo+s*.003)),z0,z1,'',(24,25,26),.4,step=1.)
    e0,e1=sorted((d+sg*.004,d+sg*.034)); r.quad(*T((e0,yi-s*.001,.012),(e1,yi-s*.001,.012),(e1,yi-s*.001,DH),(e0,yi-s*.001,DH)),'',(238,190,32),.3,step=.4); r.box(*sorted((d,d+sg*.006)),*sorted((yi,yo)),.012,DH,'',(26,27,28),.3,step=2.)
    p,q=(a+.036,b) if sg>0 else (a,b-.036); r.quad(*T((p,yi-s*.0015,.012),(q,yi-s*.0015,.012),(q,yi-s*.0015,.15),(p,yi-s*.0015,.15)),'steel',(205,208,210),.7,step=.4)
    m=(wa+wb)/2; r.quad(*T((m-.055,yi-s*.0012,1.28+.0),(m+.055,yi-s*.0012,1.28),(m+.055,yi-s*.0012,1.45),(m-.055,yi-s*.0012,1.45)),cell=st1) if sg>0 else None
    return [wa,y,W0,wb,y,W0,wb,y,W1,wa,y,W1,.3]
LG=[[],[]]
for d in D:
    for i,sg in enumerate((-1,1)):
        r.gl.append(leaf(d,sg,-1)); r.cur=i; LG[i].append(leaf(d,sg,1)); r.cur=None
# ends: wall, gangway door with a tall window, extinguisher, notices
pr75=r.cell(pic(260,360,'#fff',[('r',0,0,260,70,'#1a6fb5'),('t','優先席',130,36,42,'#fff',K,'mm'),('t','Priority Seat',130,100,26,'#1a6fb5',B,'mm')]+[('e',30+i*70,140,80+i*70,190,'#1a6fb5') for i in range(3)]+[('r',34+i*70,196,76+i*70,300,'#1a6fb5',10) for i in range(3)]+[('t','携帯電話の電源をお切りください',130,335,14,'#333',B,'mm')]))
import os
eim=Image.open('e75.png') if os.path.exists('e75.png') else Image.new('RGB',(300,600),'#8c9092'); EC=r.cell(eim.resize((300,600)).point(lambda v:int(v*.77)))
for s in (1,-1):
    a,b=((X,-Y),(X,Y)) if s>0 else ((-X,Y),(-X,-Y)); wallq(r,a,b,0,H,'',CR if s>0 else white,[(Y-.42,Y+.42,0,1.92)],step=.35,g=.3); x=s*(X+.02); T=0
    slot(r,a,b,(Y-.42,Y+.42,0,1.92),.05,'',(150,153,155),g=.5); q=lambda y0,y1,z0,z1,c,dx=0.,**k: r.quad(*T((x-s*dx,y1,z0),(x-s*dx,y0,z0),(x-s*dx,y0,z1),(x-s*dx,y1,z1)),k.pop('m',''),c,.45,**k) if 0 else r.quad(*[(x-s*dx,yy,zz) for yy,zz in (((y1,z0),(y0,z0),(y0,z1),(y1,z1)) if s>0 else ((y0,z0),(y1,z0),(y1,z1),(y0,z1)))],'',c,.45,**k)
    q(-.42,.42,.0,.42,(222,224,223)); q(-.42,.42,1.82,1.92,(222,224,223)); q(-.42,-.31,.42,1.82,(222,224,223)); q(.31,.42,.42,1.82,(222,224,223)); r.quad(*[(x+s*.012,yy,zz) for yy,zz in (((.31,.42),(-.31,.42),(-.31,1.82),(.31,1.82)) if s>0 else ((-.31,.42),(.31,.42),(.31,1.82),(-.31,1.82)))],cell=EC,em=.35); r.pane((x,-.31,.42),(x,.31,.42),(x,.31,1.82),(x,-.31,1.82)); r.rod((x-s*.04,.365*s,.85),(x-s*.04,.365*s,1.15),.012,col=steel_,g=.8)
    for y0,y1 in ((-Y,-.42),(.42,Y)): r.quad(*[(s*(X-.003),yy,zz) for yy,zz in (((y1,0),(y0,0),(y0,.14),(y1,.14)) if s>0 else ((y0,0),(y1,0),(y1,.14),(y0,.14)))],'steel',(205,208,210),.7,step=.5)
    xw=s*(X-.004); f=lambda y0,y1,z0,z1,c: r.quad(*[(xw,yy,zz) for yy,zz in (((y1,z0),(y0,z0),(y0,z1),(y1,z1)) if s>0 else ((y0,z0),(y1,z0),(y1,z1),(y0,z1)))],cell=c); f(.62,.92,1.2,1.62,pr75 if s>0 else A[5]); f(-.98,-.56,1.25,1.55,A[4 if s>0 else 2]); f(-.9*1,.9,1.965,2.1,RT) if 0 else f(-.48,.48,1.98,2.1,RT)
    r.wall(*a,*b)
r.put('12','ext',X-.12,-.66,0)
r.wall(X,Y,-X,Y); r.wall(-X,-Y,X,-Y)
def light(rays): r.probes=[(0,.3),(4.8,0),(-4.8,0)]; r.fill=.05; r.gain=1.12; r.bake(rays=rays,bounces=3,lamp=26.)
if __name__=='__main__':
    fin='final' in sys.argv; light(196 if fin else 36)
    if '-e' in sys.argv: shots(r,[((-9.1,0,1.45),0,-3)],'e75f.png',W=1600,H=1000); a=np.asarray(Image.open('e75f.png').convert('RGB').crop((600,120,1000,920))).copy(); a[(a==0).all(2)]=(84,95,102); Image.fromarray(a).resize((300,600),Image.LANCZOS).save('e75.png'); sys.exit() # what one sees through the end doors; empty windows get a dull grey-blue that passes by day and by night
    shots(r,[((-6.9,0,1.6),0,-6),((-2.4,-.6,1.6),55,-8),((8.9,.3,1.3),180,-2),((0,-.2,1.2),90,-4)],'b75.png')
    if fin: r.write('o75',[[-.65,Y],[.65,Y]],[0,-1],[1,0],[0,0,1.3],extra={'lgn':LG,'doors':list(D)})
