"""A carriage of the Negishi Line train (JR East E233-1000): x along the train, y across (+y = the platform side), z from the floor. The middle of the car is the origin."""
import sys
from parts import *
from prev import shots
H=2.27; X=9.6; Y=1.39; D=(-7.23,-2.41,2.41,7.23); hw=.65; DH=1.87
r=Room('75','train',[(-X,-Y),(X,-Y),(X,Y),(-X,Y)],H,(0,0),ex=(1,0),ey=(0,1),floor=0.,seed=75); r.sky=.62
white=(232,233,231); grey=(196,198,199); steel_=(188,191,193); dark=(38,40,42)
fl=lambda x0,x1,y0,y1,z,c,m='',g=.35: r.quad((x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z),m,c,g)
# floor: pale speckled grey, a darker walkway down the middle, yellow plates and steel sills in the doorways
def spk():
    n=np.random.default_rng(3); im=np.zeros((360,360,3))+(158,160,161)
    for k in range(5200): x,y=n.integers(0,359,2); w=n.integers(1,3); im[y:y+w,x:x+w]=(118,122,126) if k%3==0 else (196,197,196) if k%3==1 else (134,128,120)
    return Image.fromarray(im.astype('u1'))
FL=r.cell(spk()); n0=r.n
for i in range(22):
    for j in range(3): x0,x1=-X+i*2*X/22,-X+(i+1)*2*X/22; y0,y1=-Y+j*2*Y/3,-Y+(j+1)*2*Y/3; r.quad((x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0),cell=FL,g=.4,step=.45,uv=((0,0,1,1),(1,0,0,1),(0,1,1,0),(1,1,0,0))[(i*7+j*3)%4])
for d in D:
    for s in (-1,1):
        a,b=sorted((s*(Y-.13),s*(Y-.01))); fl(d-hw,d+hw,a,b,.004,(236,188,34),'',.3); a,b=sorted((s*(Y-.01),s*(Y+.03))); fl(d-hw,d+hw,a,b,.003,(225,228,230),'steel',.6)
# side walls with windows; door openings
win=[(-1.62,-.06),(.06,1.62),(3.2,4.73),(4.85,6.4),(-4.73,-3.2),(-6.4,-4.85),(8.1,9.35),(-9.35,-8.1)]; W0,W1=.85,1.79
def side(s):
    a,b=((X,Y),(-X,Y)) if s>0 else ((-X,-Y),(X,-Y)); f=(lambda x:X-x) if s>0 else (lambda x:x+X)
    hs=[(*sorted((f(d-hw),f(d+hw))),0,DH) for d in D]; hw_=[(*sorted((f(p),f(q))),W0,W1) for p,q in win]
    wallq(r,a,b,0,1.9,'',white,hs+hw_,step=.35,g=.35)
    for h in hw_: slot(r,a,b,h,.05,'',dark,g=.4)
    for h in hs: slot(r,a,b,h,.032,'steel',(225,228,230),g=.55,sill=False)
    for p,q in win: r.pane((p,s*(Y+.03),W0),(q,s*(Y+.03),W0),(q,s*(Y+.03),W1),(p,s*(Y+.03),W1))
side(1); side(-1)
# ceiling: middle with the air slots, a row of lights either side, sloping panels, the band for posters
def prof(pts,c,m='',g=.2,em=0,x0=-X,x1=X):
    for (y0,z0),(y1,z1) in zip(pts,pts[1:]):
        for s in (1,-1): r.quad(*[(x,s*y,z) for x,y,z in ((x0,y0,z0),(x1,y0,z0),(x1,y1,z1),(x0,y1,z1))][::1 if s>0 else -1],m,c,g,step=.45)
pp=lambda pts,c,**k: prof([(y,z) for y,z in pts],c,**k)
pp([(1.39,1.9),(1.36,1.92),(1.22,2.09),(.84,2.2),(.84,2.245)],white); pp([(.64,2.245),(.64,2.22),(.3,2.22),(.3,2.19),(0,2.19)],white)
for s in (1,-1):
    for i in range(12): x0=-X+.06+i*1.59; a,b=sorted((s*.655,s*.825)); r.quad((x0,b,2.243),(x0+1.55,b,2.243),(x0+1.55,a,2.243),(x0,a,2.243),'lamp',(255,254,250),em=1.,step=.55); r.quad((x0+1.55,b,2.243),(x0+1.59,b,2.243),(x0+1.59,a,2.243),(x0+1.55,a,2.243),'',(200,202,203))
    a,b=sorted((s*.31,s*.36)); r.quad((-X,b,2.217),(X,b,2.217),(X,a,2.217),(-X,a,2.217),'',(46,48,50),step=.6)
for i in range(6): x=-8.0+i*3.2; r.box(x-.42,x+.42,-.2,.2,2.17,2.19,'',(206,208,208),faces='xXyYz'); [r.quad((x-.38,y+.012,2.169),(x+.38,y+.012,2.169),(x+.38,y-.012,2.169),(x-.38,y-.012,2.169),'',(70,72,74),step=.8) for y in np.linspace(-.15,.15,7)]
# posters
def ad(w,h,bg,big,small,fg='#fff',ac='#e8b030',px=None):
    return pic(w,h,bg,[('r',0,h*.80,w,h,ac),('e',w*.62,-h*.25,w*1.15,h*.75,ac),('t',big,w*.06,h*.36,px or h*.3,fg,K,'lm',w*.86),('t',small,w*.06,h*.66,h*.115,fg,M_,'lm',w*.86),('t','JR東日本',w*.94,h*.9,h*.09,'#1c1c1c',B,'rm')])
A=[r.cell(ad(480,340,*a)) for a in (('#0d3b66','みなとみらいの夜景','桜木町駅から歩いて5分','#fff','#f0c24b'),('#8f2d2d','鎌倉 紅葉さんぽ','大船乗り換え 横須賀線で7分','#fff','#e88f3a'),('#1f6f54','根岸森林公園','根岸駅からバス 芝生の丘へ','#fff','#c9dc6b'),('#f4efe4','中華街の朝粥','石川町駅 中華街口すぐ','#7c1d14','#e2584a'),('#31356e','駅ナカ 忘れ物は','遺失物センターへ お早めに','#fff','#7fb2e5'),('#fbfbf7','車内マナー','通話はご遠慮ください','#1d1d1d','#58b368'))]
S_=[r.cell(ad(620,170,*a)) for a in (('#fff6d8','ポイントがたまる','モバイルSuicaでお買い物','#2a2a2a','#38b26b'),('#12406b','横浜 元町 冬のセール','1月2日から','#fff','#ef5da8'),('#e9f4fb','優先席をゆずりましょう','お年寄り・からだの不自由な方・妊娠中の方','#0d3b66','#5bc0de'),('#7a1f2b','夜の動物園','金沢動物園 土曜は夜8時まで','#fff','#f2c14e'),('#fdfdfd','求人 駅のお仕事','未経験歓迎 横浜・関内・大船','#222','#ff8c42'))]
for s in (1,-1):
    k=0
    for c,n in ((0,6),(4.82,6),(-4.82,6),(8.6,2),(-8.6,2)):
        for i in range(n):
            x=c+(i-(n-1)/2)*.56; p,q=(x-.27,x+.27); y0,z0,y1,z1=1.352,1.925,1.232,2.075; e=.004; P=[(p,s*(y0-e),z0-e*0),(q,s*(y0-e),z0),(q,s*(y1-e),z1),(p,s*(y1-e),z1)]
            r.quad(*(P if s>0 else [P[1],P[0],P[3],P[2]]),cell=S_[(k*2+i*3+(s>0))%5]); 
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
def fab(c,h):
    n=np.random.default_rng(7); im=np.zeros((160,160,3))+c; 
    for _ in range(420): x,y=n.integers(0,158,2); im[y:y+2,x:x+2]=h if n.random()<.5 else np.array(c)*.6
    return Image.fromarray(im.clip(0,255).astype('u1'))
FB,FR=r.cell(fab((38,72,142),(104,148,206))),r.cell(fab((168,54,62),(224,150,140)))
def bench(x0,n,s,c):
    w=.457; T=lambda *P:P if s>0 else (P[1],P[0],P[3],P[2]); yy=lambda d:s*(Y-d)
    for i in range(n):
        a,b=x0+i*w+.0015,x0+(i+1)*w-.0015; m=(a+b)/2
        # cushion: hollow in the middle, rounded front; back leaning a little
        pr=[(.03,.41),(.10,.425),(.40,.44),(.46,.425),(.485,.39),(.475,.35)]; bk=[(.085,.43),(.075,.6),(.035,.84),(.01,.86)]
        for L in (pr,bk):
            for (d0,z0),(d1,z1) in zip(L,L[1:]):
                if L is pr: P=[(a,yy(d1),z1),(b,yy(d1),z1),(b,yy(d0),z0),(a,yy(d0),z0)]
                else: P=[(a,yy(d0),z0),(b,yy(d0),z0),(b,yy(d1),z1),(a,yy(d1),z1)]
                v=r.quad(*T(*P),cell=c,g=.05,step=.16,uv=(0,min(z0,d0),1,min(z0,d0)+.3)); P_=v['P']; q=np.sin(np.pi*(P_[:,0]-a)/(b-a)); P_[:,2 if L is pr else 1]-=.016*q*(1 if L is pr else -s); v['P']=P_
        for e,sg in ((a,-1),(b,1)):
            for L in (pr,): 
                Q=np.array([(e,yy(d),z) for d,z in L]+[(e,yy(.03),.35)]); r.add(Q,[sg,0,0],[[0,i_,i_+1] if sg*s>0 else [0,i_+1,i_] for i_ in range(1,len(Q)-1)],20,(24,48,100),.1)
    L_=x0,x0+n*w; y0,y1=sorted((yy(.42),yy(.03))); r.box(*L_,y0,y1,.325,.342,'',(150,153,155),faces='xXyYzZ'); r.quad(*T((L_[0],yy(.4),.385),(L_[1],yy(.4),.385),(L_[1],yy(.02),.385),(L_[0],yy(.02),.385)),'',(18,30,62)); r.quad(*T((L_[0],yy(.012),.38),(L_[1],yy(.012),.38),(L_[1],yy(.012),.85),(L_[0],yy(.012),.85)),'',(18,30,62)); y0,y1=sorted((yy(.14),yy(0))); r.box(*L_,y0,y1,0,.335,'',(206,208,208),faces='yY'); [r.quad(*T((x_-.16,yy(.143),.09),(x_+.16,yy(.143),.09),(x_+.16,yy(.143),.24),(x_-.16,yy(.143),.24)),'',(120,123,125)) for x_ in np.arange(L_[0]+.4,L_[1]-.2,.8)]
    r.block(float(L_[0]),float(L_[1]),float(min(yy(.47),yy(0))),float(max(yy(.47),yy(0))),0,.45)
seats=[]
for s in (1,-1):
    for c in (0,4.82,-4.82): bench(c-1.6,7,s,FB); seats.append((c-1.6,c+1.6,s))
    bench(8.08,3,s,FR); bench(-9.45,3,s,FB); seats+=[(8.08,9.45,s),(-9.45,-8.08,s)]
# end panels of the benches beside the doors, poles, luggage racks
ends=[]
for a,b,s in seats:
    for x,sg in ((a,-1),(b,1)):
        if abs(x)>9.4: continue
        xo=x+sg*.03; y0,y1=sorted((s*(Y-.5),s*(Y-.0))); r.box(xo-.016,xo+.016,y0,y1,.2,1.32,'',(226,229,230),.4,faces='xXyYZz'); [r.box(xo-.02,xo+.02,*sorted((s*(Y-.515),s*(Y-.49))),.2,1.34,'',(170,173,175),.6)]; ends.append((xo,s))
        p=s*(Y-.53); r.rod((xo,p,.0),(xo,p,2.2),.0165,col=steel_,g=.8,n=10); r.block(float(xo-.03),float(xo+.03),float(min(s*(Y-.55),s*Y)),float(max(s*(Y-.55),s*Y)),0,1.34)
    if b-a>2:
        for k in (2,5): x=a+.457*k; p=s*(Y-.5); r.rod((x,p,.43),(x,p-s*.07,.95),.0145,col=steel_,g=.8,n=8); r.rod((x,p-s*.07,.95),(x,p-s*.05,1.72),.0145,col=steel_,g=.8,n=8); r.rod((x,p-s*.05,1.72),(x,p+s*.17,1.76),.0145,col=steel_,g=.8,n=8)
    z=1.74; y1=s*(Y-.36); [r.rod((a+.03,s*(Y-.36+j*.058),z+(0 if j else .012)),(b-.03,s*(Y-.36+j*.058),z+(0 if j else .012)),.012 if j==0 else .0055,col=steel_,g=.8,n=8 if j==0 else 5) for j in range(6)]
    for x in [a+.05,b-.05]+([a+.457*2,a+.457*5] if b-a>2 else []): r.box(x-.008,x+.008,*sorted((s*(Y-.36),s*(Y-.0))),z-.022,z-.008,'',(176,179,181),.6)
# strap rails and straps
def ring():
    P=[];N=[];T=[]; pts=[(-.0,.0),(-.5,1.),(.5,1.)]
    def bar(p,q,rad,n=5):
        a,b=np.array(p,float),np.array(q,float); t=(b-a); L=np.linalg.norm(t); t/=L; h=np.array([0,1.,0]); x=np.cross(t,h); x/=np.linalg.norm(x); y=np.cross(t,x); o=len(P); A_=np.linspace(0,2*np.pi,n+1)
        for e in (a,b):
            for g_ in A_: nn=x*np.cos(g_)+y*np.sin(g_); P.append(e+nn*rad); N.append(nn)
        for i in range(n): T.extend([[o+i,o+i+n+1,o+i+1],[o+i+1,o+i+n+1,o+i+n+2]])
    # metres first, then scaled into a unit box .1 x .03 x .3 (hung from z 1)
    bar((-.052,0,.012),(.052,0,.012),.008); bar((-.052,0,.012),(0,0,.098),.0075); bar((.052,0,.012),(0,0,.098),.0075); bar((0,0,.098),(0,0,.3),.0085,4)
    P_=np.array(P)/[.12,.03,.3]; N_=np.array(N); return P_,N_,T
r.body('strap',*ring(),gloss=.35)
n_=0
for s in (1,-1):
    y=s*.8
    for a,b,q in [(c-1.62,c+1.62,s) for c in (0,4.82,-4.82)]+[(8.05,9.5,s),(-9.5,-8.05,s)]:
        r.rod((a,y,1.93),(b,y,1.93),.0125,col=steel_,g=.8,n=8); [r.rod((x,y,1.93),(x,y,2.2),.009,col=steel_,g=.8,n=6) for x in ([a+.05,b-.05]+([(a+b)/2] if b-a>2 else []))]; m=9 if b-a>2 else 4
        for i in range(m): x=a+(b-a)*(i+.5)/m; r.set('strap',x,y,1.632,0 if i%4 else .12,(.12,.03,.3),(232,186,60) if a>8 else (206,208,205),pc=i%2==1); n_+=1
for d in D:
    for x in (d-.42,d+.42):
        r.rod((x,-.62,2.06),(x,.62,2.06),.0125,col=steel_,g=.8,n=8); [r.rod((x,y,2.06),(x,y,2.2),.009,col=steel_,g=.8,n=6) for y in (-.58,.58)]
        for i in range(4): r.set('strap',x,-.45+i*.3,1.762,np.pi/2,(.12,.03,.3),(206,208,205),pc=i%2==1)
# doors: grey panels, tall rounded windows, yellow edges; platform side slides (leaf 0 to -x, leaf 1 to +x)
st1=r.cell(pic(150,230,'#ffffff',[('r',0,0,150,230,'#fff'),('e',25,20,125,120,'#e23b2e'),('e',38,33,112,107,'#fff'),('l',50,95,100,45,'#e23b2e',12),('t','ドアに',75,150,30,'#222',K,'mm'),('t','ご注意',75,190,30,'#222',K,'mm')]))
def leaf(d,sg,s):
    a,b=sorted((d+sg*.002,d+sg*(hw+.02))); y=s*(Y+.016); wa,wb=sorted((d+sg*.13,d+sg*.53)); t=.02; T=lambda *P:P if s>0 else (P[1],P[0],P[3],P[2]); yi,yo=y-s*t/2,y+s*t/2
    for p,q,z0,z1 in ((a,b,.012,W0),(a,b,W1,DH+.02),(a,wa,W0,W1),(wb,b,W0,W1)):
        r.quad(*T((p,yi,z0),(q,yi,z0),(q,yi,z1),(p,yi,z1)),'',(222,224,223),.45,step=.4); r.quad(*T((q,yo,z0),(p,yo,z0),(p,yo,z1),(q,yo,z1)),'',(150,153,155),.5,step=.9)
    for p,q,z0,z1 in ((wa-.012,wa,W0-.012,W1+.012),(wb,wb+.012,W0-.012,W1+.012),(wa,wb,W0-.012,W0),(wa,wb,W1,W1+.012)): r.box(p,q,*sorted((yi-s*.003,yo+s*.003)),z0,z1,'',(24,25,26),.4)
    e0,e1=sorted((d+sg*.004,d+sg*.034)); r.quad(*T((e0,yi-s*.001,.012),(e1,yi-s*.001,.012),(e1,yi-s*.001,DH),(e0,yi-s*.001,DH)),'',(238,190,32),.3,step=.4); r.box(*sorted((d,d+sg*.006)),*sorted((yi,yo)),.012,DH,'',(26,27,28),.3)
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
    a,b=((X,-Y),(X,Y)) if s>0 else ((-X,Y),(-X,-Y)); wallq(r,a,b,0,H,'',white,[(Y-.42,Y+.42,0,1.92)],step=.35,g=.3); x=s*(X+.02); T=0
    slot(r,a,b,(Y-.42,Y+.42,0,1.92),.05,'',(150,153,155),g=.5); q=lambda y0,y1,z0,z1,c,dx=0.,**k: r.quad(*T((x-s*dx,y1,z0),(x-s*dx,y0,z0),(x-s*dx,y0,z1),(x-s*dx,y1,z1)),k.pop('m',''),c,.45,**k) if 0 else r.quad(*[(x-s*dx,yy,zz) for yy,zz in (((y1,z0),(y0,z0),(y0,z1),(y1,z1)) if s>0 else ((y0,z0),(y1,z0),(y1,z1),(y0,z1)))],'',c,.45,**k)
    q(-.42,.42,.0,.42,(222,224,223)); q(-.42,.42,1.82,1.92,(222,224,223)); q(-.42,-.31,.42,1.82,(222,224,223)); q(.31,.42,.42,1.82,(222,224,223)); r.quad(*[(x+s*.012,yy,zz) for yy,zz in (((.31,.42),(-.31,.42),(-.31,1.82),(.31,1.82)) if s>0 else ((-.31,.42),(.31,.42),(.31,1.82),(-.31,1.82)))],cell=EC,em=.35); r.pane((x,-.31,.42),(x,.31,.42),(x,.31,1.82),(x,-.31,1.82)); r.rod((x-s*.04,.365*s,.85),(x-s*.04,.365*s,1.15),.012,col=steel_,g=.8)
    xw=s*(X-.004); f=lambda y0,y1,z0,z1,c: r.quad(*[(xw,yy,zz) for yy,zz in (((y1,z0),(y0,z0),(y0,z1),(y1,z1)) if s>0 else ((y0,z0),(y1,z0),(y1,z1),(y0,z1)))],cell=c); f(.62,.92,1.2,1.62,pr75 if s>0 else A[5]); f(-.98,-.56,1.25,1.55,A[4 if s>0 else 2]); f(-.9*1,.9,1.965,2.1,RT) if 0 else f(-.48,.48,1.98,2.1,RT)
    r.wall(*a,*b)
r.put('12','ext',X-.12,-.66,0)
r.wall(X,Y,-X,Y); r.wall(-X,-Y,X,-Y)
if __name__=='__main__':
    fin='final' in sys.argv; r.probes=[(0,.3),(4.8,0),(-4.8,0)]; r.fill=.05; r.gain=1.12; r.bake(rays=196 if fin else 36,bounces=3,lamp=26.)
    if '-e' in sys.argv: shots(r,[((-9.1,0,1.45),0,-3)],'e75f.png'); im=Image.open('e75f.png').convert('RGB').crop((300,60,500,460)).resize((300,600)); im.save('e75.png'); sys.exit()
    shots(r,[((-6.9,0,1.6),0,-6),((-2.4,-.6,1.6),55,-8),((8.9,.3,1.3),180,-2),((0,-.2,1.2),90,-4)],'b75.png')
    if fin: r.write('o75',[[-.65,Y],[.65,Y]],[0,-1],[1,0],[0,0,1.3],extra={'lgn':LG,'doors':list(D)})
