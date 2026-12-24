import sys,z24_src
from parts import *
from prev import shots
from z24_parts import *
C=[(-125.03,-42.14),(-114.21,-42.36)]; T=np.array(C[1])-C[0]; Lf=np.linalg.norm(T); T/=Lf; EX=tuple(T); EY=(T[1],-T[0]); H=2.6; X0,X1,Y0,Y1=.28,10.5,.565,8.4
poly=[(X0,Y0),(X1,Y0),(X1,Y1),(X0,Y1)]; r=Room('24','cafe',poly,H,C[0],ex=EX,ey=EY,floor=1.12,seed=24); r.sky=.5
o=-.37; a_,b_,qb=6.49+o,9.56+o,2.46+o+.2; hb=5.46+o; d0,d1,d2,t0,t1=a_+.2,a_+1.07,a_+1.37,a_+1.55,b_-.17
cream=(250,243,230); dk=(84,34,34); bur=(118,36,46); FLOOR=(236,220,232); FG=.55
WAIN=(207,103,143); RAIL=(150,70,92); JOINT=(58,18,20); UNIT=(178,84,110); TOP=(196,190,180) # red-brown wood: tints of the oak picture
stair=(X0,1.36,5.3,Y1)
slab(r,poly,0,'parquet',col=FLOOR,g=FG,step=.21); slab(r,poly,H,'plaster',up=False,col=(247,248,243),holes=[stair])
wins=[(qb-X0,hb-X0,1.02,2.4),(d0-X0,d2-X0,0,2.3),(t0-X0,t1-X0,1.02,2.4)]
def wains(a,b,holes=(),door=()):
    "wall: upright boards with thin joints, a level rail on top, plaster above; door = stretches without rail and skirting"
    k0=len(r.V); wallq(r,a,b,0,.84,'oak',WAIN,holes); upright(r,k0); wallq(r,a,b,.84,.95,'oak',RAIL,holes); wallq(r,a,b,.95,H,'plaster',cream,holes)
    A,B_=np.array(a,float),np.array(b,float); t=(B_-A)/np.linalg.norm(B_-A); n=np.array([-t[1],t[0]]); L=np.linalg.norm(B_-A); S_=[0]+sorted(v for h in (*holes,*door) if h[2]<.95 for v in h[:2])+[L]
    for s0,s1 in zip(S_[::2],S_[1::2]):
        p=lambda s,d,z:(*(A+t*s+n*d),z); r.quad(p(s1,.02,.93),p(s0,.02,.93),p(s0,.02,.98),p(s1,.02,.98),'',dk); r.quad(p(s1,.02,.98),p(s0,.02,.98),p(s0,0,.98),p(s1,0,.98),'',dk); r.quad(p(s1,.015,0),p(s0,.015,0),p(s0,.015,.1),p(s1,.015,.1),'',dk); r.quad(p(s1,.015,.1),p(s0,.015,.1),p(s0,0,.1),p(s1,0,.1),'',dk)
        n_=max(1,round((s1-s0)/.9))
        for i in range(1,n_): s_=s0+(s1-s0)*i/n_; r.quad(p(s_+.003,.004,.1),p(s_-.003,.004,.1),p(s_-.003,.004,.84),p(s_+.003,.004,.84),'',JOINT,step=9)
bx0,bx1,by=5.4,X1,Y1-.62
wains((X0,Y0),(X1,Y0),wins); wains((X1,Y0),(X1,Y1)); wains((bx0,Y1),(1.36,Y1),door=[(bx0-2.25,bx0-1.45,0,2.)]); wallq(r,(X1,Y1),(bx0,Y1),.88,H,'plaster',cream); wains((X0,5.3),(X0,Y0)); wains((1.36,Y1),(1.36,5.3))
for h in wins: slot(r,(X0,Y0),(X1,Y0),h,Y0-.43,'',bur,sill=h[2]>0)
r.quad((d0,.42,0),(d2,.42,0),(d2,Y0,0),(d0,Y0,0),'parquet',FLOOR,FG); r.quad((qb-.1,.44,H+.05),(qb-.1,.44,2.38),(t1+.1,.44,2.38),(t1+.1,.44,H+.05),'',(60,30,32))
# window glass, inner sides of the panels below
for a,b,n in ((qb,hb,1),(t0,t1,1)): r.pane((b,.425,1.02),(a,.425,1.02),(a,.425,2.38),(b,.425,2.38),.3)
r.pane((d2-.05,.43,.14),(d1+.07,.43,.14),(d1+.07,.43,2.26),(d2-.05,.43,2.26),.3); r.box(d1-.005,d1+.07,.38,.47,0,2.3,'',(184,187,189),faces='xXY'); r.box(d2-.05,d2,.38,.47,0,2.3,'',(184,187,189),faces='xY'); r.box(d1+.07,d2-.05,.4,.46,0,.14,'',(184,187,189),faces='ZY')
r.box(d0-.0,d2,.4,.47,2.26,2.42,'',(184,187,189),faces='zY')
for a,b,n in ((qb,hb,10),(t0,t1,4)):
    for i in range(1,n): x=a+(b-a)*i/n; r.box(x-.015,x+.015,.43,.45,1.02,2.38,'',bur,faces='xXY')
    r.box(a,b,.43,.47,1.9,2.01,'',bur,faces='zZY') if n==10 else None
# the two paper banners of the street front, seen from behind: clean paper with the letters shining through (facade 24: papers from x 2.31 to 3.67, z 1.45 to 1.66 and x 2.87 to 3.39, z 1.67 to 1.88, y .408)
def back(t,w,h,px): return pic(w,h,'#efede4',[('t',t,w/2,h/2,px,'#cfccc3',K,'mm',w*.94)],up=3).transpose(Image.FLIP_LEFT_RIGHT)
for t,x0_,x1_,z0_,z1_,w,h in (('サマーバッグ販売中!!',2.292,3.70,1.425,1.668,428,74),('数量限定',2.845,3.415,1.668,1.905,172,72)): r.quad((x1_,.4275,z0_),(x0_,.4275,z0_),(x0_,.4275,z1_),(x1_,.4275,z1_),cell=r.cell(back(t,w,h,52)),em=.3)
# hinged door with its glass
r.cur=0; al=(186,189,191); r.box(d0,d0+.06,.395,.435,.02,2.24,'',al); r.box(d1-.07,d1-.01,.395,.435,.02,2.24,'',al); r.box(d0+.06,d1-.07,.395,.435,.02,.15,'',al); r.box(d0+.06,d1-.07,.395,.435,2.16,2.24,'',al); r.lg[0]=[d0+.06,.415,.15,d1-.07,.415,.15,d1-.07,.415,2.16,d0+.06,.415,2.16,.3]
for y in (.32,.51): r.rod((d1-.11,y,.5),(d1-.11,y,1.38),.014,col=(196,199,201)); [r.rod((d1-.11,y,z),(d1-.11,.415,z),.008,col=(196,199,201)) for z in (.56,1.32)]
pu=r.cell(pic(180,180,'#fff',[('t','引',90,66,84,'#7a1f2c',K,'mm'),('t','PULL',90,140,38,'#7a1f2c',B,'mm')])); op=r.cell(pic(234,336,'#f6f2e8',[('e',42,26,192,176,'#6e1f2b'),('e',52,36,182,166,'#f6f2e8'),('t','珈琲',117,99,50,'#6e1f2b','antique','mm'),('t','自家焙煎',117,226,38,'#4a3228',B,'mm'),('t','COFFEE',117,280,28,'#4a3228',M_,'mm')],up=3)); 
q=lambda x0,x1,z0,z1,c,y: r.quad((x1,y,z0),(x0,y,z0),(x0,y,z1),(x1,y,z1),cell=c)
q(d0+.36,d0+.5,1.2,1.34,pu,.418); r.quad((d0+.28,.41,1.36),(d0+.58,.41,1.36),(d0+.58,.41,1.78),(d0+.28,.41,1.78),cell=op); r.cur=None
# counter with till and food case
cx0,cx1,cy=5.0,X1,5.75
r.box(cx0,cx1,cy,cy+.62,0,.1,'',(40,34,34),faces='xy'); k0=len(r.V); r.box(cx0,cx1,cy-.02,cy+.62,.1,.9,'oak',UNIT,faces='xyY'); upright(r,k0); r.box(cx0-.03,cx1,cy-.05,cy+.66,.9,.94,'',TOP,.5,faces='xyYZz')
for i in range(9): x=cx0+.03+i*.605; panel(r,x,x+.605,.12,.88,cy-.02,JOINT,(60,20,24),(126,44,46))
reg=Fix('34',(6.28,7.25,5.95,6.62,.86,1.7),drop=lambda t,n,m:(t[:,:,2].max(1)<.93),o=(6.75,6.28)); r.use(reg,8.1,cy+.34,2,.0); r.use(reg,9.55,cy+.34,2,.0)
# cold case: packed sandwich wedges below, puddings, cheesecake and coffee jelly above
px0,px1=5.15,7.15; fy,ky=cy+.02,cy+.56; SF=(176,178,180); r.box(px0,px1,fy,ky,.94,.98,'steel',(236,236,236),.6); r.box(px0,px1,fy,ky,1.46,1.49,'steel',(226,226,226),.6)
for x in (px0,px1-.02): r.box(x,x+.02,fy-.004,fy+.016,.98,1.46,'',SF,.6,step=9); r.box(x,x+.02,ky-.02,ky,.98,1.46,'',SF,.6,step=9)
r.box(px0+.02,px1-.02,cy+.06,cy+.52,1.2,1.212,'',(192,196,198),.5,faces='xXyYZz'); r.box(px0+.02,px1-.02,cy+.052,cy+.06,1.192,1.222,'',SF,.6,faces='yZz')
r.quad((px0+.05,cy+.2,1.459),(px1-.05,cy+.2,1.459),(px1-.05,cy+.12,1.459),(px0+.05,cy+.12,1.459),'lamp',(255,240,214),em=.07); r.quad((px0+.05,cy+.13,1.199),(px1-.05,cy+.13,1.199),(px1-.05,cy+.07,1.199),(px0+.05,cy+.07,1.199),'lamp',(255,240,214),em=.045)
r.pane((px0,fy,.98),(px1,fy,.98),(px1,fy,1.46),(px0,fy,1.46),.55); r.pane((px0,ky,.98),(px0,fy,.98),(px0,fy,1.46),(px0,ky,1.46),.55); r.pane((px1,fy,.98),(px1,ky,.98),(px1,ky,1.46),(px1,fy,1.46),.55)
m=Mesh(); a_,b2,c2=(-.5,0),(-.5,1),(.5,.5) # upright triangle, its long cut side in front
for s_ in (-1,1): m.add([(s_*.5,*a_),(s_*.5,*b2),(s_*.5,*c2)],(s_,0,0),[[0,1,2][::-s_]])
for A,B2 in ((a_,b2),(b2,c2),(c2,a_)): d_=(B2[0]-A[0],B2[1]-A[1]); m.add([(-.5,*A),(.5,*A),(.5,*B2),(-.5,*B2)],(0,-d_[1],d_[0]),[[0,1,2],[0,2,3]])
r.body('wedge',*m.out(),.5); r.tag=0; g_=np.random.default_rng(41); FILL=((214,140,130),(226,196,92),(120,152,74))
STR=[]
def strip_(x,y,z,ro,ti,col):
    "the filling, seen on the cut side"
    M=rotm((ro,ti)); w=.0068; STR.append(r.n); r.quad(*[M@np.array(p)+[x,y,z] for p in ((-w,-.0392,.004),(w,-.0392,.004),(w,-.0392,.146),(-w,-.0392,.146))],'',col,.5,step=9)
for row,(y,gap) in enumerate(((.125,(7,19)),(.305,(3,12,22)))):
    for i in range(26):
        if i in gap: continue
        k=min(2,i//9); x=px0+.09+i*.072; ro,ti=g_.uniform(-.05,.05),-g_.uniform(.09,.14); r.set('wedge',x,cy+y+.03,.984,ro,(.052,.075,.15),(244,238,224),tilt=ti); strip_(x,cy+y+.03,.984,ro,ti,FILL[k] if k<2 else FILL[i%3])
for i in range(9):
    x=px0+.16+i*.21; k=i//3
    if k<2: r.put('41','plate',x,cy+.17,1.213,sz=(.15,.15,.018),col=(250,248,244)); pudding(r,x,cy+.17,1.224) if k==0 else cake(r,x,cy+.17,1.224,-1.9+.12*(i%2))
for x,y in ((px0+1.42,.15),(px0+1.58,.17),(px0+1.74,.15),(px0+1.88,.17)): jelly(r,x,cy+y,1.213)
for i in range(3): pudding(r,px0+.24+i*.2,cy+.38,1.215); r.put('41','plate',px0+.80+i*.2,cy+.38,1.213,sz=(.15,.15,.018),col=(250,248,244)); cake(r,px0+.80+i*.2,cy+.38,1.224,-1.75)
tg=lambda a,b:r.cell(pic(220,100,'#fffdf6',[('t',a,110,32,28,'#3a241c',B,'mm',205),('t',b,110,74,34,'#8c2030',K,'mm')]))
for i,(a,b) in enumerate((('ハムサンド','320円'),('たまごサンド','290円'),('ミックスサンド','340円'))): x=px0+.37+i*.63; r.quad((x-.08,cy+.045,.985),(x+.08,cy+.045,.985),(x+.08,cy+.06,1.055),(x-.08,cy+.06,1.055),cell=tg(a,b))
for i,(a,b) in enumerate((('カスタードプリン','280円'),('チーズケーキ','260円'),('コーヒーゼリー','290円'))): x=px0+.37+i*.63; r.quad((x-.07,cy+.066,1.214),(x+.07,cy+.066,1.214),(x+.07,cy+.08,1.276),(x-.07,cy+.08,1.276),cell=tg(a,b))
m=Mesh(); m.turn([(.40,0),(.50,.35),(.36,.80),(0,1)],8); r.body('bun',*m.out(),.5)
for bx,cols in ((5.62,((206,158,98),(196,144,84))),(6.42,((150,92,54),(214,176,120)))): # two flat baskets of wrapped cakes on the lid
    w_,l_=.30,.20; r.box(bx-w_/2,bx+w_/2,cy+.18,cy+.18+l_,1.491,1.496,'oak',(190,150,112),faces='Z'); 
    for x0_,x1_,y0_,y1_ in ((bx-w_/2,bx+w_/2,cy+.18,cy+.188),(bx-w_/2,bx+w_/2,cy+.172+l_,cy+.18+l_),(bx-w_/2,bx-w_/2+.008,cy+.188,cy+.172+l_),(bx+w_/2-.008,bx+w_/2,cy+.188,cy+.172+l_)): r.box(x0_,x1_,y0_,y1_,1.49,1.535,'oak',(214,172,132),.25,step=9)
    for i in range(6): r.set('bun',bx-.095+i%3*.095,cy+.232+i//3*.095,1.497+.004*(i%2),g_.uniform(-.3,.3),(.092,.085,.045),cols[i//3])
# back bar: steel unit, pale splashback, coffee machines, grinders, jugs, cups
r.box(bx0,bx1,by,Y1,0,.88,'steel',(255,255,255),.5,faces='xy'); r.box(bx0-.02,bx1,by-.03,Y1,.88,.91,'',(180,182,182),.6,faces='xyZ')
wallq(r,(X1,Y1-.005),(bx0,Y1-.005),.91,1.99,'',(222,214,200),g=.32,step=.17); r.quad((bx0,Y1,.91),(bx0,Y1-.005,.91),(bx0,Y1-.005,1.99),(bx0,Y1,1.99),'',(200,192,178),step=9)
for i in range(1,6): x=bx0+i*.9; r.quad((x-.002,Y1-.007,.91),(x+.002,Y1-.007,.91),(x+.002,Y1-.007,1.99),(x-.002,Y1-.007,1.99),'',(166,158,146),step=9)
for i,(x,h_) in enumerate(((5.56,.19),(5.71,.19),(5.87,.16))): canister(r,x,Y1-.16,.91,h_)
espresso(r,6.08,Y1-.05,.91); grinder(r,7.02,Y1-.22,.91); grinder(r,7.25,Y1-.20,.91,.32,(120,34,36)); jug(r,7.52,Y1-.20,.91,1.1,-1.2); jug(r,7.66,Y1-.28,.91,.9,-1.9); jug(r,7.77,Y1-.17,.91,1.25,-.9); brewer(r,8.0,Y1-.06,.91)
for x,y,n in ((8.70,.17,5),(8.90,.20,7),(9.15,.18,6),(9.39,.18,6),(9.63,.18,4),(9.15,.42,5),(9.39,.42,6)): [r.put('41','plate',x,Y1-y,.912+j*.022,sz=(.19,.19,.045)) for j in range(n)]
for i in range(14): r.put('41','tumb',9.95+(i%5)*.1,Y1-.14-(i//5)*.1,.91,sz=(.08,.08,.12))
for z_,x0_,L_ in ((1.42,8.72,(0,.11,.22,.33,.52,.63,.74,.98,1.09,1.20,1.52)),(1.70,8.72,(.05,.16,.27,.38,.86,.97,1.08,1.36,1.58))):
    r.box(x0_-.06,X1,Y1-.24,Y1-.006,z_,z_+.025,'oak',UNIT,faces='xyZz')
    for i,x in enumerate(L_): r.put('41','tumb',x0_+x,Y1-.13+.012*(i%3-1),z_+.025,col=(246,244,238),sz=(.085,.085,.09))
for x in (0,1,2,3.4,4.5): r.put('41','tumb',6.16+x*.115,Y1-.22-.09*(int(x)%2),1.374,col=(246,244,238),sz=(.08,.08,.07))
# menu: a red-brown wood band with twelve framed sheets and photographs
def sheet_(t,L): return r.cell(pic(170,212,'#efe6cf',[('r',0,0,170,34,'#6e1f2b'),('t',t,85,17,18,'#fff3dc',K,'mm',156)]+[z for i,(a,b) in enumerate(L) for z in (('t',a,9,(52 if len(L)>6 else 55)+i*(23.6 if len(L)>6 else 27),14.5,'#3a1c18',B,'lm',106),('t',b,162,(52 if len(L)>6 else 55)+i*(23.6 if len(L)>6 else 27),14.5,'#7c1c2a',B,'rm'))]+[('l',9,202 if len(L)<8 else 208,161,202 if len(L)<8 else 208,'#c9b68e',1)],up=4))
fp=lambda n:r.cell(food(n))
SH=[fp('hot'),sheet_('ホットコーヒー',(('ブレンドコーヒー','300円'),('アメリカン','300円'),('カフェラテ','380円'),('カプチーノ','380円'),('カフェモカ','420円'),('エスプレッソ','280円'))),fp('ice'),sheet_('アイスコーヒー',(('アイスコーヒー','320円'),('アイスカフェラテ','400円'),('アイスカフェモカ','440円'),('水出しコーヒー','360円'),('コーヒーフロート','450円'),('アイスココア','420円'))),
    fp('soda'),sheet_('ティー・ココア',(('紅茶（温・冷）','320円'),('ミルクティー','360円'),('抹茶ラテ','420円'),('ほうじ茶ラテ','420円'),('ココア','400円'),('ゆず茶','380円'))),sheet_('ソフトドリンク',(('オレンジジュース','350円'),('クリームソーダ','480円'),('メロンソーダ','350円'),('ジンジャーエール','350円'),('コーラ','350円'),('ミルク','300円'))),fp('cafeau'),
    fp('sand'),sheet_('サンドイッチ',(('ハムサンド','320円'),('たまごサンド','290円'),('ミックスサンド','340円'),('ツナサンド','320円'),('ハムチーズトースト','360円'),('ジャムトースト','280円'))),fp('cake'),sheet_('デザート',(('コーヒーゼリー','290円'),('カスタードプリン','280円'),('チーズケーキ','260円'),('ソフトクリーム','350円'),('ガトーショコラ','380円'),('ケーキセット','+300円')))]
my=by-.05; k0=len(r.V); r.box(5.5,X1-.05,my,my+.08,1.98,2.56,'oak',(196,96,122),faces='xyzZ',em=.14); r.box(5.5,X1-.05,my-.012,my,1.98,2.0,'',dk,faces='yzZ'); r.box(5.5,X1-.05,my-.012,my,2.54,2.56,'',dk,faces='yzZ')
for i,c in enumerate(SH):
    x=5.5+.4075*(i+.5); w_,z0_,z1_=.17,2.055,2.485; r.quad((x-w_,my-.004,z0_),(x+w_,my-.004,z0_),(x+w_,my-.004,z1_),(x-w_,my-.004,z1_),cell=c,em=.15,step=.4); fr=(52,30,24)
    for a,b,c_,d_ in ((-w_-.012,w_+.012,z0_-.012,z0_),(-w_-.012,w_+.012,z1_,z1_+.012),(-w_-.012,-w_,z0_,z1_),(w_,w_+.012,z0_,z1_)): r.quad((x+a,my-.010,c_),(x+b,my-.010,c_),(x+b,my-.010,d_),(x+a,my-.010,d_),'',(178,140,82),.6,step=9)
# service: water, sugar, trays, waste
k0=len(r.V); r.box(3.55,4.6,Y1-.5,Y1,0,.95,'oak',UNIT,faces='xXy'); upright(r,k0); r.box(3.52,4.63,Y1-.53,Y1,.95,.98,'',TOP,.5,faces='xXyZ'); 
for i in range(2): panel(r,3.55+i*.525,4.075+i*.525,.12,.9,Y1-.5,JOINT,(60,20,24),(126,44,46))
for i in range(9): r.put('41','tumb',3.65+(i%3)*.1,Y1-.12-(i//3)*.1,.98,sz=(.075,.075,.11))
r.box(4.05,4.35,Y1-.4,Y1-.12,.98,1.38,'steel',(255,255,255),.6); r.quad((4.12,Y1-.402,1.2),(4.28,Y1-.402,1.2),(4.28,Y1-.402,1.3),(4.12,Y1-.402,1.3),cell=r.cell(pic(200,120,'#2c6aa0',[('t','お冷',100,60,62,'#fff',K,'mm')])))
rb=r.cell(pic(360,120,'#f4efe4',[('t','トレー・カップ返却口',180,60,33,'#3a241c',B,'mm',340)])); k0=len(r.V); r.box(2.35,3.35,Y1-.55,Y1,0,1.25,'oak',UNIT,faces='xXyZ'); upright(r,k0); r.quad((2.45,Y1-.553,.72),(3.25,Y1-.553,.72),(3.25,Y1-.553,1.02),(2.45,Y1-.553,1.02),'',(26,22,22)); r.quad((2.5,Y1-.554,1.06),(3.2,Y1-.554,1.06),(3.2,Y1-.554,1.2),(2.5,Y1-.554,1.2),cell=rb); r.quad((2.5,Y1-.553,.12),(2.88,Y1-.553,.12),(2.88,Y1-.553,.62),(2.5,Y1-.553,.62),'',(60,42,38)); r.quad((2.92,Y1-.553,.12),(3.3,Y1-.553,.12),(3.3,Y1-.553,.62),(2.92,Y1-.553,.62),'',(60,42,38))
for i in range(5): r.box(2.4+.02*i,2.8+.02*i,Y1-.5,Y1-.18,1.255+i*.018,1.268+i*.018,'',(92,50,40))
# stairs up to the first floor, closed off
n=13
for i in range(n):
    y=5.4+i*.24; z=(i+1)*.2; r.quad((X0,y,z-.2),(1.3,y,z-.2),(1.3,y,z),(X0,y,z),'',(120,84,66)) ; r.quad((X0,y,z),(1.3,y,z),(1.3,y+.24,z),(X0,y+.24,z),'parquet',FLOOR); r.box(X0,1.3,y-.004,y+.03,z,z+.004,'',(52,48,46),faces='yZ')
wallq(r,(1.3,5.3),(1.3,Y1),0,H+1.6,'plaster',cream); r.quad((1.3,5.3,.98),(1.36,5.3,.98),(1.36,5.3,H),(1.3,5.3,H),'plaster',cream); r.quad((1.3,5.3,.1),(1.36,5.3,.1),(1.36,5.3,.98),(1.3,5.3,.98),'',dk); r.box(1.295,1.375,5.285,5.3,0,.1,'',dk,faces='xXyZ'); r.box(1.295,1.38,5.28,5.3,.93,.98,'',dk,faces='xXyZz')
wallq(r,(X0,Y1),(X0,5.3),0,H+1.6,'plaster',cream); r.quad((1.3,Y1,2.5),(X0,Y1,2.5),(X0,Y1,H+1.6),(1.3,Y1,H+1.6),'plaster',cream); r.quad((X0,5.3,H),(1.3,5.3,H),(1.3,5.3,H+1.6),(X0,5.3,H+1.6),'plaster',cream,flip=True)
r.rod((1.24,5.45,1.05),(1.24,5.45+2.95,1.05+2.46),.02,'oak',UNIT); 
for i in (1,5,9,12): r.rod((1.24,5.45+i*.24,1.05+i*.2),(1.3,5.45+i*.24,1.02+i*.2),.008)
for x in (.42,1.18): r.cyl(x,5.05,.025,0,.9,col=(196,170,110),g=.7); r.turn(x,5.05,[(0,0),(.14,0),(.14,.015),(.03,.03)],'',(196,170,110),g=.7)
for i in range(8): u0,u1=i/8,(i+1)/8; f=lambda u:(.42+.76*u,5.05,.84-.22*4*u*(1-u)); r.rod(f(u0),f(u1),.014,col=(120,24,36),g=.1)
st=r.cell(pic(420,300,'#fff8ec',[('t','2階席',210,70,62,'#5a1c26',K,'mm'),('t','ただいま準備中です',210,160,38,'#3a241c',B,'mm'),('t','1階をご利用ください',210,220,32,'#3a241c',M_,'mm')])); r.quad((.62,5.03,.88),(.98,5.03,.88),(.98,5.03,1.14),(.62,5.03,1.14),cell=st); r.quad((.98,5.035,.88),(.62,5.035,.88),(.62,5.035,1.14),(.98,5.035,1.14),'',(230,226,216)); r.cyl(.8,5.05,.012,0,.9,col=(196,170,110)); r.turn(.8,5.05,[(0,0),(.12,0),(.12,.012),(.02,.02)],'',(196,170,110))
# tables and chairs; a bench along the left wall
ch=(46,39,35); chairbody(r); r.tag=0
def tb(x,y,w=.6,d=.6): r.box(x-w/2,x+w/2,y-d/2,y+d/2,.69,.72,'oak',(250,208,204),.5,faces='xXyYZz'); r.turn(x,y,[(0,0),(.2,0),(.2,.012),(.03,.03),(.022,.05),(.022,.69)],'',(38,34,34),g=.4,n=16)
mugbody(r)
def cup(x,y,rot=0.,z=.7205,k=.076): r.set('mug',x,y,z,rot,MUGSZ,(250,248,244)); m=Mesh(); m.turn([(.0362,z+k),(0,z+k)],12); m.shell(r,x,y,0,(52,28,17),.6)
r.box(X0,X0+.5,.75,4.85,0,.36,'oak',UNIT,faces='XyY'); r.box(X0,X0+.52,.75,4.85,.36,.46,'',(124,40,46),.15); r.box(X0,X0+.12,.75,4.85,.46,.95,'',(124,40,46),.15,faces='XyYZ')
for y in np.arange(1.4,4.8,.68): r.box(X0+.118,X0+.123,y-.004,y+.004,.48,.94,'',(84,24,30),faces='X')
tabs=[(1.22,1.35),(1.22,2.45),(1.22,3.55),(1.22,4.5)]; free=[(3.4,1.25),(3.4,2.75),(3.4,4.2),(5.3,1.35),(5.3,2.85),(9.55,1.3),(9.55,2.75),(9.55,4.1)]
for i,(x,y) in enumerate(tabs): tb(x,y); r.set('chair',x+.62,y,0,-np.pi/2+.1*(i%2),CHSZ,ch)
cd=r.cell(pic(180,200,'#fff',[('r',0,0,180,60,'#6e1f2b'),('t','季節の',90,30,32,'#fff',B,'mm'),('t','ケーキセット',90,100,26,'#3a241c',B,'mm',170),('t','580円',90,156,40,'#a02034',K,'mm')]))
def card_(x,y,rot):
    "menu card, 4 mm thick, leaning back in a small foot"
    c,s=np.cos(rot),np.sin(rot); P=lambda u,v,z:(x+c*u-s*v,y+s*u+c*v,.7205+z); w,h,b,t=.045,.10,.017,.004; r.quad(P(-w,-t,.003),P(w,-t,.003),P(w,b-t,h),P(-w,b-t,h),cell=cd); r.quad(P(w,0,.003),P(-w,0,.003),P(-w,b,h),P(w,b,h),cell=cd); r.quad(P(-w,b-t,h),P(w,b-t,h),P(w,b,h),P(-w,b,h),'',(240,236,228),step=9)
    for q_ in (-1,1): r.quad(P(q_*w,-t if q_>0 else 0,.003),P(q_*w,0 if q_>0 else -t,.003),P(q_*w,b if q_>0 else b-t,h),P(q_*w,b-t if q_>0 else b,h),'',(228,224,214),step=9)
    r.box(x-.05,x+.05,y-.016,y+.016,.7205,.728,'',(60,34,28),.4,step=9) if abs(s)<.05 else None
for i,(x,y) in enumerate(free):
    tb(x,y); r.set('chair',x-.6,y+.03*(i%3-1),0,np.pi/2-.08*(i%3),CHSZ,ch); r.set('chair',x+.6,y,0,-np.pi/2+.1*(i%2),CHSZ,ch)
    if i in (0,2,4,6): card_(x+(.0,0,-.02,0,.03,0,.0)[i],y+.22,0.)
cup(1.16,1.4,.6); cup(3.28,2.7,-2.2); cup(3.52,2.86,.7); 
for x,y,c_,q_,k in ((9.43,1.28,(9.41,1.23),-.8,.074),(9.67,4.10,(9.66,4.17),2.3,.016)): # two trays, one of them left behind
    tray(r,x,y,.7205); cup(*c_,q_,.7247,k); a,b=(x-.02,y+.12) if k>.05 else (x+.03,y-.10); r.quad((a-.045,b-.045,.7262),(a+.045,b-.04,.7262),(a+.045,b+.05,.7262),(a-.045,b+.045,.7262),'',(238,236,230),step=9)
# lamps
for x in (1.7,3.4,5.3,7.4,9.5):
    for y in (1.4,2.85,4.3): spot(r,x,y,H,.06,(255,228,196))
for x in (5.8,7.0,8.2,9.4): spot(r,x,6.9,H,.06,(255,232,206))
for x in (2.2,3.4,4.4): spot(r,x,7.4,H,.06,(255,228,196))
r.quad((X0+.05,7.0,H+1.59),(1.25,7.0,H+1.59),(1.25,6.6,H+1.59),(X0+.05,6.6,H+1.59),'lamp',(255,228,196),em=.5)
for x in (5.6,6.7,7.8,8.9,10.0): bowl(r,x,cy+.3,H)
# pictures on the walls, staff door, air, exit sign
framed(r,(X1,1.72),(X1,2.32),1.24,1.98,r.cell(poster('アイスカフェラテ','ミルクたっぷり','400円','big_cafeau'))); framed(r,(X1,3.52),(X1,4.12),1.24,1.98,r.cell(poster('ケーキセット','お好きなケーキと','+300円','big_cake')))
framed(r,(X0,2.1),(X0,1.2),1.26,1.944,r.cell(food('beans')),mat=.04); framed(r,(X0,4.1),(X0,3.4),1.28,1.93,r.cell(pic(420,390,'#5b2a22',[('t','珈琲',210,150,130,'#f0dcb6','antique','mm'),('t','自家焙煎',210,285,48,'#f0dcb6',M_,'mm')])))
framed(r,(1.36,7.3),(1.36,6.2),1.25,1.95,r.cell(food('row').crop((0,18,470,289))),mat=.055)
leafdoor(r,(2.25,Y1),(1.45,Y1),2.0,(126,78,56),(92,52,40),text=r.cid.setdefault('wc',r.cell(pic(260,80,'#f4efe4',[('t','化粧室',130,40,44,'#3a241c',B,'mm')]))))
acbox(r,6.5,3.3,H)
ex=r.cell(exitsign()); xe=(d0+d2)/2; r.box(xe-.185,xe+.185,Y0,Y0+.035,2.36,2.55,'',(232,234,230),faces='xXzZ',step=9); r.quad((xe+.185,Y0+.036,2.36),(xe-.185,Y0+.036,2.36),(xe-.185,Y0+.036,2.55),(xe+.185,Y0+.036,2.55),cell=ex,em=.5)
r.put('34','ext',X1-.2,.8,0); r.turn(4.55,5.35,[(0,H-.05),(.05,H-.045),(.055,H-.01),(.055,H)],'',(240,238,232),n=12)
q_=lambda x0,x1,y0,y1:r.quad((x0,y0,.006),(x1,y0,.006),(x1,y1,.006),(x0,y1,.006),'mat',scale=1.); q_(d0-.05,d2+.1,.62,1.5)
for x0,y0,x1,y1 in [(X0,Y0,d0,Y0),(d0,Y0,d0,.4),(d1+.03,Y0,d1+.03,.4),(d1+.03,.42,d2,.42),(d2,Y0,X1,Y0),(X1,Y0,X1,Y1),(X1,Y1,X0,Y1),(X0,Y1,X0,Y0)]: r.wall(x0,y0,x1,y1)
for b in [(cx0-.03,cx1,cy-.05,Y1,0,1.3),(2.35,4.63,Y1-.55,Y1,0,1.3),(X0,1.36,5.0,Y1,0,2.4),(X0,X0+.52,.75,4.85,0,.95)]+[(x-.3,x+.3,y-.3,y+.3,0,.72) for x,y in tabs+free]+[(x+s*.6-.19,x+s*.6+.19,y-.2,y+.2,0,.8) for x,y in free for s in (-1,1)]+[(x+.43,x+.81,y-.2,y+.2,0,.8) for x,y in tabs]: r.block(*b)
GAIN=4.6
def settle(r):
    "packed sandwiches: each takes the light found on its own filling, evened out with its neighbours"
    if r.Lg is None: return
    g=np.concatenate([x[2] for x in r.G]); w=np.where(g['s']==r.smesh[('own','wedge')])[0]; Q=g['q'][w]; L_=np.array([[(r.Lv[k+2]+r.Lv[k+3])/2,(r.Lv[k]+r.Lv[k+1])/2] for k in STR]); assert len(w)==len(STR)
    for i in range(len(w)): k=(np.abs(Q[:,1]-Q[i,1])<.03)&(np.abs(Q[:,0]-Q[i,0])<.8); r.Lg[w[i]]=L_[k].mean(0)
    for i,k in enumerate(STR): r.Lv[k:k+2]=r.Lg[w[i]][1]; r.Lv[k+2:k+4]=r.Lg[w[i]][0]
if __name__=='__main__':
    fin=len(sys.argv)>1; r.probes=[(8.3,7.2),(.62,1.4),(2.8,2.75),(4.0,2.75)]; r.fill=.05; r.gain=GAIN; r.bake(rays=256 if fin else 49,bounces=4,lamp=62.); settle(r)
    shots(r,[((6.7,1.2,1.5),75,-6),((9.9,5.2,1.5),215,-6),((3.0,5.4,1.5),-35,-4),((2.3,4.7,1.5),35,-3),((5.6,4.9,1.5),110,-5),((8.4,4.6,1.5),265,-4)],'b24.png')
    if fin: r.write('o24',[[float(d0+.03),.415],[float(d1-.04),.415]],[0,1],[1,0],[5.6,3.6,1.5],extra={'hinge':[[float(d0+.03),.415,1.5]]},quality=88)
