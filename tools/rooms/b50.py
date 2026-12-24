import sys
from parts import *
from prev import shots
W=lambda x,z:(-4.85+x+.011*z,-20.6-.011*x+z); p0,p1=np.array(W(-38.4,-10.3)),np.array(W(-38.4,.75)); T=(p1-p0)/np.linalg.norm(p1-p0); EX=tuple(T); EY=(T[1],-T[0]); H=2.75; X0,X1,Y0,Y1=.35,10.85,.34,6.5
poly=[(X0,Y0),(X1,Y0),(X1,Y1),(X0,Y1)]; r=Room('50','pharmacy',poly,H,tuple(p0),ex=EX,ey=EY,floor=1.495,seed=50); r.sky=.5
wh=(243,243,240); gr=(28,132,96); grl=(206,232,218); bl=(62,110,160)
slab(r,poly,0,'terrazzo',col=(250,244,232),g=.65); slab(r,poly,H,'',up=False,col=(243,243,240))
a,w=.5,1.7; dx0,dx1=a+4*w,a+5*w
hs=[(.17,dx0-X0-.03,.22,H),(dx0-X0+.02,dx1-X0-.02,0,2.0),(dx0-X0+.02,dx1-X0-.02,2.08,H),(dx1-X0+.03,10.66-X0,.22,H)]
def wallw(a,b,holes=()):
    """wall whose lowest 7.5 cm (behind the skirting, dark) are pieces of their own, and whose grid has a line 6 cm round every hole, so the dark of hidden points stays short"""
    cut=[(v,v,z,z) for h in holes if h[3]<H for v,z in ((h[0]-.06,h[2]-.06),(h[1]+.06,h[3]+.06))]; wallq(r,a,b,0,.075,'',wh,[h for h in holes if h[2]<.07]); r.shell.pop(); wallq(r,a,b,.075,H,'',wh,[*holes,*cut])
wallw((X0,Y0),(X1,Y0),hs); wallw((X1,Y0),(X1,Y1)); wallw((X1,Y1),(X0,Y1),[(X1-10.82,X1-7.08,1.45,2.0)]); wallw((X0,Y1),(X0,Y0),[(Y1-1.95,Y1-1.05,2.03,2.55)])
for h in hs: slot(r,(X0,Y0),(X1,Y0),h,.13,'',(214,216,216),sill=h[2]>0)
r.quad((dx0,.19,0),(dx1,.19,0),(dx1,Y0,0),(dx0,Y0,0),'terrazzo',(250,244,232),.65); r.quad((X0,.215,H+.5),(X0,.215,H),(X1,.215,H),(X1,.215,H+.5),'',(226,226,222))
for p,q,h in (((X0,Y0),(X1,Y0),[(dx0-X0,dx1-X0)]),((X1,Y0),(X1,Y1),()),((X1,Y1),(X0,Y1),()),((X0,Y1),(X0,Y0),())): skirt(r,p,q,col=(120,130,126),holes=h)
dkf=(46,47,48)
for i in range(6):
    s0,s1=a+i*w,a+(i+1)*w
    if i!=4: r.pane((s1,.2,.22),(s0,.2,.22),(s0,.2,2.0),(s1,.2,2.0),.3)
    r.pane((s1,.2,2.07),(s0,.2,2.07),(s0,.2,3.22),(s1,.2,3.22),.3)
    if i: r.box(s0-.035,s0+.035,.201,.25,0,H,'',dkf,faces='xXY')
r.box(a,10.7,.201,.25,2.0,2.08,'',dkf,faces='zZY')
r.quad((5.72,.225,2.09),(.56,.225,2.09),(.56,.225,H),(5.72,.225,H),'',(206,208,204)) # back of the lit name board outside
# two sliding leaves
al=(192,195,196); m=(dx0+dx1)/2; psh=r.cell(pic(360,72,'#fff',[('t','自動ドア  AUTOMATIC',180,36,30,'#1c6a4a',B,'mm')])); cr=r.cell(street('50:cross').resize((240,240)))
for i,(x0,x1) in enumerate(((dx0+.03,m),(m,dx1-.03))):
    r.cur=i; y0,y1=.155,.19; r.box(x0,x0+.04,y0,y1,.01,2.0,'',al); r.box(x1-.04,x1,y0,y1,.01,2.0,'',al); r.box(x0+.04,x1-.04,y0,y1,.01,.1,'',al); r.box(x0+.04,x1-.04,y0,y1,1.93,2.0,'',al); r.lg[i]=[x0+.04,.172,.1,x1-.04,.172,.1,x1-.04,.172,1.93,x0+.04,.172,1.93,.3]
    c=(x0+x1)/2; r.quad((c+.2,.176,1.1),(c-.2,.176,1.1),(c-.2,.176,1.18),(c+.2,.176,1.18),cell=psh); r.quad((c-.2,.168,1.1),(c+.2,.168,1.1),(c+.2,.168,1.18),(c-.2,.168,1.18),cell=psh); r.quad((c-.13,.168,1.4),(c+.13,.168,1.4),(c+.13,.168,1.66),(c-.13,.168,1.66),cell=cr); r.quad((c+.13,.176,1.4),(c-.13,.176,1.4),(c-.13,.176,1.66),(c+.13,.176,1.66),'',(236,238,240))
r.cur=None
# reception counter: three places with screens between them
c0,c1,cy=.35,6.9,4.05
# the notices of the shop: 17 sheets of 150 x 212 and one of 300 x 424 in one picture (wording and drawings our own)
NW,NH=1050,636
def sheets():
    I=[]; S_=[]
    def t(x,y,s,px,c='#333',w=M_,an='mm',mw=140): I.append(('t',s,X+x,Y+y,px,c,w,an,mw))
    def R(x0,y0,x1,y1,c,q=0): I.append(('r',X+x0,Y+y0,X+x1,Y+y1,c,q))
    def E(x0,y0,x1,y1,c): I.append(('e',X+x0,Y+y0,X+x1,Y+y1,c))
    def L(x0,y0,x1,y1,c,w=1): I.append(('l',X+x0,Y+y0,X+x1,Y+y1,c,w))
    def txt(y,rows,c='#444',px=9.5,x=10,dy=13.5): [t(x,y+i*dy,s,px,c,M_,'lm',132) for i,s in enumerate(rows)]
    slots=[(c,q) for q in range(3) for c in range(7) if not(c<2 and q<2)]
    def big():
        R(0,0,300,424,'#e9f4fb'); R(0,0,300,92,'#1f6fb0'); t(150,34,'かぜ・インフルエンザ',29,'#fff',K,mw=280); t(150,69,'予防の三つの習慣',22,'#ffe98a',B,mw=280)
        for i,(a,b) in enumerate((('手洗い','外から帰ったら三十秒'),('換気','一時間に一度 窓を開ける'),('マスク','せきが出るときに'))):
            y=106+i*92; R(12,y,288,y+82,'#fff',10); E(22,y+8,88,y+74,('#bfe3f5','#d8efd0','#fbe0d0')[i]); t(102,y+28,a,25,'#1f4f80',K,'lm',180); t(102,y+58,b,14.5,'#444',M_,'lm',180)
        for x,y,q in ((36,140,9),(52,128,12),(62,148,14),(44,156,10),(56,166,7)): E(x-q,y-q,x+q,y+q,'#ffffff'); E(x-q+2.5,y-q+2.5,x+q-2.5,y+q-2.5,'#8fcdec')
        R(36,218,74,254,'#5f9a50',2); R(39,221,53.5,251,'#eaf6ff'); R(56.5,221,71,251,'#eaf6ff')
        L(30,326,42,321,'#e08a60',2.5); L(68,321,80,326,'#e08a60',2.5); L(30,342,42,345,'#e08a60',2.5); L(68,345,80,342,'#e08a60',2.5); R(39,316,71,350,'#fff',7); [L(43,y,67,y,'#d8b8a8',1.2) for y in (325,333,341)]
        R(0,388,300,424,'#1f6fb0'); t(150,406,'中央薬局',18,'#fff',B)
    def table(rows,y,c,wd=(62,130)):
        for i,(a,b) in enumerate(rows): R(10,y+i*19,140,y+i*19+17,'#fff' if i%2 else c); t(15,y+i*19+8.5,a,9.5,'#333',M_,'lm',60); t(136,y+i*19+8.5,b,9.5,'#333',B,'rm',66)
    def head(s,c,h=34,px=17,fc='#fff',bg='#fff'): R(0,0,150,212,'#d9dad8'); R(.7,.7,149.3,211.3,bg); R(.7,.7,149.3,h,c); t(75,h/2+.5,s,px,fc,K,mw=138)
    def d0(): head('処方せん受付','#2f6ea8'); t(75,58,'どこの病院の',14,'#222',B); t(75,77,'処方せんでも',14,'#222',B); t(75,96,'お受けします',14,'#c0392b',K); R(18,116,132,190,'#eef4fa',5); [L(28,130+i*12,(122,104,116,92,110)[i],130+i*12,'#9fb6cc',2) for i in range(5)]
    def d1(): head('お薬手帳','#1c8460'); R(38,48,112,142,'#1c8460',5); R(44,48,112,142,'#8fd0b4',5); R(54,62,102,84,'#fff',3); t(78,73,'手帳',14,'#1c6a4a',B); [L(56,98+i*11,100,98+i*11,'#5faf8d',1.6) for i in range(3)]; t(75,160,'毎回お持ちください',13,'#222',B); txt(180,('のみ合わせを確認し','お代がかわることがあります'),dy=14)
    def d2(): head('本日の薬剤師','#f3f6f4',34,16,'#1c6a4a'); L(8,34,142,34,'#1c8460',2); [(R(12,46+i*50,50,90+i*50,'#e4ecf2',3),E(24,51+i*50,38,67+i*50,'#c99c7c'),R(18,70+i*50,44,89+i*50,'#fdfdfd',6),t(60,58+i*50,'薬剤師',10,'#555',M_,'lm'),t(60,76+i*50,n,16,'#222',B,'lm')) for i,n in enumerate(('山口 早苗','森 健一','大野 真理'))]
    def d3(): head('営業時間','#1c8460'); table((('月〜金','9:00–18:00'),('土曜','9:00–13:00'),('日・祝','お休み')),46,'#e9f5ef'); t(75,126,'時間外のご相談',13,'#1c6a4a',B); txt(146,('お電話で承ります。','お急ぎのときは','遠慮なくどうぞ。'),dy=15,px=11)
    def d4(): head('ジェネリック医薬品','#e07b1a',34,15); R(26,52,66,72,'#e8b36c',10); R(46,52,66,72,'#fff4e2',10); R(84,52,124,72,'#e8b36c',10); R(104,52,124,72,'#fff4e2',10); t(75,62,'＝',15,'#555',B); t(75,92,'同じ有効成分で',13.5,'#222',B); t(75,111,'お薬代を軽く',13.5,'#c0392b',K); R(16,128,134,196,'#fff4e6',5); txt(142,('切りかえをご希望の方は','受付でお申し出ください。','薬剤師がご説明します。'),x=21,dy=16,px=9)
    def d5():
        head('調剤報酬点数表','#fff',28,13,'#222'); L(8,28,142,28,'#444',1.2)
        for i in range(12): y=36+i*14; L(8,y+12,142,y+12,'#bbb',.7); t(10,y+6,('調剤基本料','地域支援体制加算','薬剤調製料','調剤管理料','服薬管理指導料','自家製剤加算','計量混合加算','夜間・休日等加算','時間外加算','在宅訪問管理料','無菌製剤処理加算','外来服薬支援料')[i],8.2,'#333',M_,'lm',96); t(140,y+6,f'{(45,32,24,28,59,20,45,40,72,65,69,18)[i]}点',8.2,'#333',M_,'rm')
        L(108,34,108,202,'#bbb',.7)
    def d6(): head('個人情報の取り扱い','#fff',28,12.5,'#222'); L(8,28,142,28,'#444',1.2); txt(42,('当薬局では、お預かりした','個人情報を次の目的に','かぎって利用します。','・お薬の調製と記録','・病院への問い合わせ','・保険の請求','・安全のための確認','ご本人の同意なく、ほかに','お伝えすることはありません。','ご質問は受付までどうぞ。'),px=9.2,dy=15); t(140,200,'中央薬局',9,'#333',B,'rm')
    def d7(): head('健康相談','#e2608a',bg='#fff5f8'); E(45,52,77,84,'#e2608a'); E(73,52,105,84,'#e2608a'); [L(47.5+k*.5,75+k*.62,102.5-k*.5,75+k*.62,'#e2608a',1.6) for k in range(0,55,1)]; t(75,71,'無料',15,'#fff',K); t(75,132,'血圧・お薬・食事',13,'#222',B); txt(152,('気になることがあれば','薬剤師と栄養士まで','声をおかけください。'),dy=15,px=10.5)
    def d8(): head('せきエチケット','#3a9ec2',34,16,bg='#eef8fc'); E(42,46,108,116,'#f0c8a8'); L(44,82,56,78,'#dfe8ec',3); L(106,82,94,78,'#dfe8ec',3); R(52,76,98,108,'#fff',9); [L(57,y,93,y,'#c6d6de',1.2) for y in (84,92,100)]; E(60,64,66,70,'#444'); E(84,64,90,70,'#444'); t(75,134,'マスクの着用に',13.5,'#222',B); t(75,153,'ご協力ください',13.5,'#222',B); txt(177,('マスクは受付に',' ございます（一枚 三十円）'),dy=15,px=10)
    def d9(): head('水分をとりましょう','#2b87c8',34,14.5,bg='#f2faff'); R(62,46,88,56,'#2b87c8',2); R(56,56,94,128,'#bfe2f6',9); R(56,80,94,110,'#fff'); t(75,95,'水',18,'#2b87c8',K); t(75,146,'一日 コップ八杯',14,'#222',B); txt(166,('のどがかわく前に','少しずつ、こまめに。'),dy=16,px=11)
    def d10(): head('血圧を測りましょう','#b83a3a',34,14.5); R(30,48,120,104,'#e8ecee',6); R(38,55,84,97,'#c9d8c4',2); t(61,68,'124',17,'#223',K); t(61,86,'78',15,'#223',K); E(94,64,112,82,'#b83a3a'); txt(120,('朝  起きて一時間以内','夜  寝る前'),px=11,dy=17,c='#222'); R(12,152,138,200,'#fbeeee',5); txt(166,('記録用紙は受付で','お配りしています。'),x=20,dy=17,px=11)
    def d11():
        head('お休みのご案内','#5b6fb5',30,14.5); 
        for i,c in enumerate('日月火水木金土'): t(16+i*19.7,43,c,10,('#c0392b' if i==0 else '#2f6ea8' if i==6 else '#444'),B)
        for k in range(31): i=(k+2)%7; j=(k+2)//7; x=16+i*19.7; y=62+j*24; (i==0 or k in (28,29,30)) and E(x-9,y-9,x+9,y+9,'#f6c9c4'); t(x,y,str(k+1),11,('#c0392b' if i==0 or k in (28,29,30) else '#2f6ea8' if i==6 else '#333'),B)
        E(12,186,24,198,'#f6c9c4'); t(30,192,'の日はお休みします',10.5,'#333',M_,'lm')
    def d12(): head('電子処方せん 対応','#128a8a',34,14.5); R(50,46,100,130,'#334',7); R(54,54,96,120,'#dff4f4'); [L(60,66+i*10,(90,82,88,76)[i],66+i*10,'#7fb8b8',2) for i in range(4)]; R(62,104,88,114,'#128a8a',3); t(75,148,'紙がなくても',13.5,'#222',B); t(75,167,'受け付けできます',13.5,'#222',B); t(75,190,'引換番号をお伝えください',10,'#555')
    def d13(): head('マイナ保険証','#7a5ab0',34,17); R(28,48,122,106,'#f4eefa',6); R(28,48,122,62,'#d9c8ee',6); E(38,68,58,88,'#c99c7c'); R(34,88,62,102,'#7a5ab0',4); [L(72,74+i*10,(112,104,108)[i],74+i*10,'#a994cc',2) for i in range(3)]; t(75,126,'ご利用いただけます',13.5,'#222',B); txt(150,('受付の読み取り機に','カードを置いてください。'),dy=16,px=11); t(75,192,'保険証・資格確認書も可',9.8,'#555')
    def d14(): head('花粉症対策','#f2c21a',34,18,'#5a4300','#fffbe8'); [E(75+22*np.cos(a)-13,82+22*np.sin(a)-13,75+22*np.cos(a)+13,82+22*np.sin(a)+13,'#f6b93b') for a in np.arange(0,6.2,2*np.pi/6)]; E(62,69,88,95,'#8a5a1e'); t(75,136,'早めの準備が大切',13.5,'#222',B); txt(158,('目薬 点鼻薬 マスク','ご相談ください。'),dy=17,px=11.5)
    def d15(): R(0,0,150,212,'#d9dad8'); R(.7,.7,149.3,211.3,'#fff'); E(27,22,123,118,'#d0312d'); E(38,33,112,107,'#fff'); R(48,65,92,75,'#ddd'); R(92,65,102,75,'#e07b1a'); L(48,43,102,97,'#d0312d',11); t(75,142,'店内 禁煙',22,'#d0312d',K); t(75,172,'禁煙のご相談も',12,'#222',B); t(75,190,'承っております',12,'#222',B)
    def d16(): head('お支払い方法','#2b8c5e'); [(R(12+(i%2)*66,46+(i//2)*50,72+(i%2)*66,90+(i//2)*50,('#e9f5ef','#eaf1fa','#fdf1e2','#f3ecf9')[i],5),t(42+(i%2)*66,68+(i//2)*50,n,13,'#222',B,mw=54)) for i,n in enumerate(('現金','カード','電子マネー','コード'))]; txt(162,('お会計は番号で','お呼びします。'),dy=17,px=11.5)
    X=Y=0; big(); 
    for (c,q),f in zip(slots,(d0,d1,d2,d3,d4,d5,d6,d7,d8,d9,d10,d11,d12,d13,d14,d15,d16)): X,Y=c*150,q*212; f()
    uv=[((c*150+1)/NW,(q*212+1)/NH,(c*150+149)/NW,(q*212+211)/NH) for c,q in slots]
    return pic(NW,NH,'#fff',I),uv,(1/NW,1/NH,299/NW,423/NH)
nt,nuv,nbig=sheets(); nc=r.cell(nt)
def sheet(a,b,z0,h,k,tilt=0.): """notice k with its lower edge on the line a->b (seen from the front, left to right), h high, leaning back by tilt"""; q=nbig if k=='big' else nuv[k]; n=np.array([-(b[1]-a[1]),b[0]-a[0]]); n=n/np.linalg.norm(n)*tilt; r.quad((*a,z0),(*b,z0),(b[0]+n[0],b[1]+n[1],z0+h),(a[0]+n[0],a[1]+n[1],z0+h),cell=nc,uv=q,step=.35)
BX=[(.38,2.485),(2.515,3.585),(3.615,4.685),(4.715,6.89)]; oak=(255,250,240)
for x0,x1 in BX: # front below and above the writing ledge, the ledge, the foot
    [r.quad((x0,cy,a),(x1,cy,a),(x1,cy,b),(x0,cy,b),'birch',oak,.3,step=.4) for a,b in ((.09,.36),(.36,.62),(.62,.71),(.71,.735),(.76,.785),(.785,.87),(.87,.955),(.955,.98))]; r.box(x0,x1,cy-.19,cy,.735,.76,'',(246,246,242),.5,faces='yYzZ'); r.box(x0,x1,cy-.004,cy,0,.09,'',(60,66,64),faces='yZ')
r.box(c0,c1,cy,cy+.55,0,.98,'birch',oak,faces='XY'); r.box(c0,c1,cy-.06,cy+.6,.98,1.02,'',(246,246,242),.5,faces='yYZzX')
def wing(x0,x1,glass=0,no=None):
    """side panel between two places, front upper corner rounded; on the middle ones a frosted screen with the number of the place"""
    y0,y1=cy-.24,cy+.3; q=.07; arc=[(y0+q-q*np.cos(t),1.25-q+q*np.sin(t)) for t in np.linspace(0,np.pi/2,5)]
    for x,sg in ((x0,-1),(x1,1)):
        Q=lambda ya,yb,za,zb:r.quad(*(((x,ya,za),(x,yb,za),(x,yb,zb),(x,ya,zb)) if sg>0 else ((x,yb,za),(x,ya,za),(x,ya,zb),(x,yb,zb))),'birch',oak,.3)
        out=(x>6.91,x<.36)[sg<0]; Q(y0,cy,0,.735); Q(y0,cy,.76,.98); Q(y0,(cy-.06,cy)[out],.98,1.02); Q(y0,(cy-.19,cy)[out],.735,.76); out and Q(cy,y1,0,1.02); Q(y0,y1,1.02,1.25-q); Q(y0+q,y1,1.25-q,1.25)
        P=[(x,y0+q,1.25-q)]+[(x,*a) for a in arc]; t=np.array([[a[0]+a[1],a[2]] for a in P]); r.add(np.array(P),(sg,0,0),[(0,j+1,j+2) if sg<0 else (0,j+2,j+1) for j in range(4)],r.layer('birch'),oak,.3,t)
    r.quad((x0,y0,0),(x1,y0,0),(x1,y0,1.25-q),(x0,y0,1.25-q),'birch',oak,.3); r.box(x0,x1,y1-.01,y1,1.02,1.25,'birch',oak,faces='Y'); r.quad((x0,y0+q,1.25),(x1,y0+q,1.25),(x1,y1,1.25),(x0,y1,1.25),'birch',oak,.3)
    for (ya,za),(yb,zb) in zip(arc,arc[1:]): r.quad((x0,ya,za),(x1,ya,za),(x1,yb,zb),(x0,yb,zb),'birch',oak,.3)
    if glass:
        m=(x0+x1)/2; g0,g1,q=cy-.17,cy+.26,.14; arc=[(g0+q-q*np.cos(t),1.66-q+q*np.sin(t)) for t in np.linspace(0,np.pi/2,7)]; O=[(g1,1.25),(g1,1.66),*arc[::-1],(g0,1.25)]; mid=(cy+.05,1.46)
        for x,sg in ((m-.005,-1),(m+.005,1)):
            P=np.array([(x,*mid)]+[(x,*a) for a in O]); u=(P[:,1]-g0)/(g1-g0); u=u if sg>0 else 1-u; v=r.add(P,(sg,0,0),[((0,j+1,j+2) if sg>0 else (0,j+2,j+1)) for j in range(len(O)-1)]+[((0,len(O),1) if sg>0 else (0,1,len(O)))],21,(255,255,255),.45,np.stack([(no-1+.01+u*.98)/3,1-(P[:,2]-1.25)/.41],1)); v['cell']=num
        for a,b in zip(O,O[1:]): r.quad((m+.005,*a),(m-.005,*a),(m-.005,*b),(m+.005,*b),'',(150,196,186),.4)
def frost():
    A=np.linspace(0,1,336)[:,None,None]**1.5; im=Image.fromarray(np.broadcast_to(np.array([222,240,236.])*(1-A)+np.array([176,212,204.])*A,(336,1056,3)).astype('u1')); d=ImageDraw.Draw(im)
    for i in range(3): c=i*352+176; d.ellipse((c-62,82,c+62,206),fill='#1c8460'); d.ellipse((c-54,90,c+54,198),fill=(210,233,228)); d.text((c,143),str(i+1),font=font(B,84),fill='#1c8460',anchor='mm')
    return im.resize((528,168),Image.LANCZOS)
num=r.cell(frost())
wing(.35,.38); wing(2.485,2.515,1,1); wing(3.585,3.615,1,2); wing(4.685,4.715,1,3); wing(6.89,6.92)
# sheets taped to the ledge, leaflets standing on it
for i,(x,k) in enumerate(((.92,0),(1.155,13),(1.395,12),(1.65,2),(1.88,6),(2.13,1),(4.95,16),(5.19,4),(5.44,11),(5.68,3))): z=.452+(0,.006,-.004,.003,-.007)[i%5]; sheet((x,cy-.1935),(x+.21,cy-.1935),z,.297,k)
for x,k in ((1.02,7),(1.2,14),(2.28,9),(2.62,10),(4.42,8),(6.3,15),(6.48,5)): sheet((x,cy-.115),(x+.148,cy-.115),.7615,.2,k,.065)
def board(x,t,e,c): cc=r.cell(pic(760,200,c,[('t',t,380,82,88,'#fff',K,'mm',720),('t',e,380,160,34,'#fff',M_,'mm',700)])); hang(r,x,cy-.1,1.5,.395,2.1,cc,0,H)
board(1.45,'処方せん受付','Prescriptions','#2f6ea8'); board(3.6,'お薬お渡し口','Pick-up','#1c8460'); board(5.75,'お会計','Cashier','#1c8460')
reg=Fix('34',(6.28,7.25,5.95,6.62,.86,1.7),drop=lambda t,n,m:(t[:,:,2].max(1)<.93),o=(6.75,6.28)); r.use(reg,5.8,cy+.27,0,.09)
def monitor(x,y,z,rot=0):
    k=len(r.V); r.box(-.21,.21,-.012,.012,.12,.4,'',(38,40,42)); r.quad((.2,.013,.13),(-.2,.013,.13),(-.2,.013,.39),(.2,.013,.39),'',(188,214,226),em=.5); r.box(-.02,.02,-.012,.012,0,.13,'',(60,62,64)); r.box(-.09,.09,-.07,.07,0,.012,'',(60,62,64)); turnv(r,k,np.cos(rot),np.sin(rot),x,y); [v['P'].__setitem__((slice(None),2),v['P'][:,2]+z) for v in r.V[k:]]
monitor(1.2,cy+.36,1.02,.2); monitor(3.1,cy+.36,1.02,-.2)
tray=lambda x:(r.box(x-.13,x+.13,cy+.02,cy+.2,1.02,1.035,'',(70,140,180),.4),r.box(x-.12,x+.12,cy+.03,cy+.19,1.035,1.037,'',(120,180,210)))
tray(1.75); tray(4.15)
# number machine at the reception: green front with a button, paper slot with a ticket coming out
nb=r.cell(pic(300,340,'#f4f6f5',[('r',14,14,286,112,'#1c8460',10),('t','受付番号',150,44,42,'#fff',K,'mm'),('t','番号札をお取りください',150,88,20,'#fff',M_,'mm'),('e',88,130,212,254,'#0f5a40'),('e',94,134,206,246,'#e8452c'),('t','押す',150,190,40,'#fff',K,'mm'),('r',70,284,230,300,'#22272a',5)]))
r.box(.55,.83,cy+.03,cy+.25,1.02,1.34,'',(238,240,239),.4,faces='xXYZ'); r.quad((.55,cy+.03,1.02),(.83,cy+.03,1.02),(.83,cy+.03,1.34),(.55,cy+.03,1.34),cell=nb,g=.4); r.quad((.65,cy+.016,1.0215),(.73,cy+.016,1.0215),(.73,cy+.0285,1.062),(.65,cy+.0285,1.062),'',(252,252,250))
# card reader: white foot, dark screen leaning back, slot for the card in front
cr2=r.cell(pic(200,240,'#23282c',[('r',10,10,190,150,'#eaf4fb',8),('t','保険証の確認',100,36,24,'#1f4f80',B,'mm'),('e',72,58,128,114,'#f0c8a8'),('t','顔を画面に',100,130,16,'#333',M_,'mm'),('r',20,170,180,222,'#3a4248',6),('t','カードを置く',100,196,20,'#cfe3f0',M_,'mm')]))
x0,x1=2.16,2.33; za,zb=1.045,1.235; ya,yb=cy+.02,cy+.13; r.box(x0-.01,x1+.01,cy-.03,cy+.2,1.02,za,'',(244,246,246),.4); r.quad((x0,ya,za),(x1,ya,za),(x1,yb,zb),(x0,yb,zb),cell=cr2,g=.55)
r.quad((x1,cy+.17,za),(x0,cy+.17,za),(x0,yb,zb),(x1,yb,zb),'',(236,239,240),.4)
for x,q in ((x0,0),(x1,1)): P=np.array([(x,ya,za),(x,cy+.17,za),(x,yb,zb)]); r.add(P,(1 if q else -1,0,0),[(0,1,2) if q else (0,2,1)],20,(236,239,240),.4)
# dispensary behind it: glass screen, shelves, drawers
drw=pic(900,640,'#e7e2d4',[z for i in range(9) for j in range(8) for z in (('r',8+i*99,8+j*78,8+i*99+91,8+j*78+70,'#f6f3ea',4),('r',34+i*99,14+j*78,74+i*99,32+j*78,'#ffffff',2),('t',('A錠','C散','D錠','E顆粒','F錠','G散','H錠','K液')[(i*3+j*5)%8],54+i*99,23+j*78,14,'#333',M_,'mm'),('r',40+i*99,46+j*78,68+i*99,54+j*78,'#a9a396',3))]); dc=r.cell(drw.resize((720,512),Image.LANCZOS))
for x0 in (.45,2.55): r.box(x0,x0+2.0,Y1-.45,Y1,0,1.45,'',(231,226,212),faces='xXyZ'); r.quad((x0+.02,Y1-.452,.06),(x0+1.98,Y1-.452,.06),(x0+1.98,Y1-.452,1.42),(x0+.02,Y1-.452,1.42),cell=dc)
med=[r.cell(pic(200,130,'#fff',[('r',0,0,200,34,c),('t',t,100,62,27,'#222',B,'mm',185),('t',u,100,102,18,'#555',M_,'mm',185),('r',150,8,190,26,'#fff',3)])) for t,u,c in (('ロキサール錠','60mg 100錠','#2f6ea8'),('アムロピン錠','5mg 100錠','#c0392b'),('カルボナ錠','250mg 100錠','#1c8460'),('ムコダイン散','50% 100g','#d08a1c'),('レバミド錠','100mg 100錠','#7a4aa0'),('外用テープ','20mg 70枚','#36a0a8'))]
rn=np.random.default_rng(5)
def binstrip(w=1024,h=128):
    """one shelf of clear bins with blister sheets and small labels, soft contrast"""
    g=np.random.default_rng(11); k=2; im=Image.new('RGB',(w*k,h*k),(112,117,119)); d=ImageDraw.Draw(im); x=0
    while x<w:
        b=int(g.choice([64,64,80,96])); b=w-x if w-x-b<64 else b; X=[(x+2)*k,(x+b-2)*k]; d.rectangle((X[0],6*k,X[1],h*k),fill=(172,177,178)); c=[(196,120,112),(120,150,186),(214,178,108),(134,176,150),(186,188,192),(170,140,182),(226,226,222)][int(g.integers(0,7))]; sv=(200,204,206) if g.random()<.7 else (206,190,160); top=int(g.integers(16,52)); n=int(g.integers(3,7)); q=(b-10)/n
        for i in range(n): # upright blister sheets, a little uneven
            y=top+int(g.integers(-7,8)); x0=(x+5+i*q)*k; x1=x0+(q-1)*k; d.rectangle((x0,y*k,x1,h*k),fill=tuple(int(v*(.93+.1*g.random())) for v in sv)); [d.ellipse((x0+q*k*.24,(y+6+j*13)*k,x0+q*k*.72,(y+14+j*13)*k),fill=c) for j in range(int((h-y)/13))]
        F=Image.new('L',im.size,0); ImageDraw.Draw(F).rectangle((X[0],64*k,X[1],h*k),fill=90); im.paste((230,234,234),mask=F); d=ImageDraw.Draw(im); d.rectangle((X[0],62*k,X[1],65*k),fill=(222,226,226)); m=(x+b/2)*k; d.rectangle((m-21*k,84*k,m+21*k,106*k),fill=(246,246,243)); d.rectangle((m-21*k,84*k,m-16*k,106*k),fill=tuple(int(v*.85) for v in c)); d.text((m+2*k,95*k),str(g.choice(list('アカサタナハマヤラワ')))+str(int(g.integers(1,40))),font=font(B,13*k),fill=(70,72,74),anchor='mm'); x+=b
    return im.resize((w,h),Image.LANCZOS)
bs=r.cell(binstrip())
def rack(x0,x1,y,zs,top,d=.28,pitch=.16):
    """wall rack: bins of loose blister sheets, medicine boxes on the upper boards"""
    yf=y-d
    for k,z in enumerate(zs): # boards and the row of bins on them, every other row mirrored and begun elsewhere
        r.box(x0,x1,yf-.012,y-.18,z-.014,z,'',(232,234,232),.3,faces='yZz'); x=x0; u=(k*.37+x0*.21)%.8; L=1.1
        while x<x1-.01: e=min(x1,x+(1-u)*L); u1=u+(e-x)/L; q=(u,0,u1,1) if k%2==0 else (1-u,0,1-u1,1); r.quad((x,yf-.0105,z+.003),(e,yf-.0105,z+.003),(e,yf-.0105,z+.141),(x,yf-.0105,z+.141),cell=bs,uv=q,step=.5); x=e; u=0
    for z in top:
        r.box(x0,x1,yf-.012,y,z-.014,z,'',(232,234,232),.3,faces='yZz'); x=x0+.04
        while x<x1-.15:
            if rn.random()<.2: x+=.05+.12*rn.random()
            k=int(rn.integers(0,6)); n=int(rn.integers(1,4)); w,h=((.105,.06),(.125,.075),(.09,.05),(.115,.09),(.135,.055),(.1,.07))[k]
            for i in range(n):
                if x+w>x1-.02: break
                [r.put('34','box',x+w/2+.004*rn.random(),yf+.075+.03*rn.random(),z+j*(h+.001),rot=.06*(rn.random()-.5),sz=(w,.12,h),own=med[k],col=(250,250,250),pc=j>1) for j in range(1+int(rn.integers(0,3 if z<max(top) else 2)))]; x+=w+.006
            x+=.02
    for x in (x0,x1): r.box(x-.011,x+.011,yf-.014,y,zs[0]-.02,top[-1]+.16,'',(222,225,223))
rack(4.72,6.85,Y1,[.3+.16*i for i in range(9)],(1.76,1.95)); rack(.45,4.55,Y1,(1.49,1.65,1.81),(1.98,2.17))
r.box(1.2,3.9,5.15,5.6,0,.9,'',(240,241,238),.4); r.box(1.18,3.92,5.13,5.62,.9,.93,'',(214,220,218),.5)
# printer: paper drawer, output slot with a sheet, panel, scanner lid; three letter trays; boxes made ready
x0,x1,ya,yb=1.5,2.06,5.2,5.58; pw=(233,234,231)
r.box(x0,x1,ya,yb,.94,1.06,'',(214,216,214),.35,faces='xXy'); r.box(x0,x1,ya,yb,1.066,1.13,'',pw,.35,faces='xXy'); r.box(x0+.01,x1-.01,ya+.01,yb,1.06,1.066,'',(70,74,76),faces='xXy'); r.box(x0+.18,x1-.18,ya-.012,ya,1.01,1.025,'',(120,124,126))
r.box(x0,x0+.04,ya,yb,1.13,1.25,'',pw,.35,faces='xXy'); r.box(x1-.15,x1,ya,yb,1.13,1.25,'',pw,.35,faces='xXy'); r.quad((x0+.04,ya+.2,1.13),(x1-.15,ya+.2,1.13),(x1-.15,ya+.2,1.25),(x0+.04,ya+.2,1.25),'',(44,47,49)); r.quad((x0+.04,ya-.05,1.125),(x1-.15,ya-.05,1.125),(x1-.15,ya+.2,1.14),(x0+.04,ya+.2,1.14),'',(206,208,206)); r.quad((x0+.09,ya-.03,1.131),(x1-.2,ya-.03,1.131),(x1-.2,ya+.18,1.144),(x0+.09,ya+.18,1.144),'',(252,252,250))
r.quad((x0+.04,ya-.05,1.1),(x1-.15,ya-.05,1.1),(x1-.15,ya-.05,1.125),(x0+.04,ya-.05,1.125),'',(190,192,190)); r.box(x0,x1,ya,yb,1.25,1.3,'',pw,.35); r.box(x0+.015,x1-.015,ya+.015,yb,1.3,1.345,'',(204,207,206),.35); r.quad((x1-.135,ya-.002,1.165),(x1-.015,ya-.002,1.165),(x1-.015,ya-.002,1.235),(x1-.135,ya-.002,1.235),'',(40,43,46),.5); r.quad((x1-.125,ya-.0035,1.185),(x1-.055,ya-.0035,1.185),(x1-.055,ya-.0035,1.228),(x1-.125,ya-.0035,1.228),'',(120,176,206),em=.3)
for k in range(3):
    z=.94+k*.075; r.box(2.55,2.87,5.2,5.5,z,z+.008,'',(112,118,122),faces='yZzxX'); r.box(2.58,2.84,5.22,5.48,z+.008,z+.02+.012*((k*2)%3),'',(250,250,247),faces='yZxX')
    if k<2: [r.box(x,x+.012,y,y+.012,z,z+.075,'',(112,118,122),faces='xXyY') for x in (2.55,2.858) for y in (5.2,5.488)]
for i,(k,x,n) in enumerate(((0,3.08,2),(3,3.21,1),(5,3.33,3),(1,3.47,1),(4,3.62,2))): [r.put('34','box',x,5.34+.02*(i%2),.93+j*.066,rot=.1*(i%3-1),sz=(.11,.11,.065),own=med[k],col=(250,250,250)) for j in range(n)]
# glazed frame between counter and dispensary; the bay on the right is the way through
fw=(238,240,239); FX=(.375,1.98,3.6,5.2,6.852)
for x in FX: r.box(x-.025,x+.025,5.06,5.1,0,H,'',fw,.4,faces='xXyY')
for x0,x1 in zip(FX,FX[1:]): r.box(x0+.025,x1-.025,5.06,5.1,2.05,2.1,'',fw,.4,faces='yYzZ'); r.box(x0+.025,x1-.025,5.06,5.1,H-.05,H,'',fw,.4,faces='yYz'); r.pane((x0+.025,5.08,2.1),(x1-.025,5.08,2.1),(x1-.025,5.08,H-.05),(x0+.025,5.08,H-.05),.5); x1<5.3 and (r.box(x0+.025,x1-.025,5.06,5.1,.86,.9,'',fw,.4,faces='yYzZ'),r.pane((x0+.025,5.08,.9),(x1-.025,5.08,.9),(x1-.025,5.08,2.05),(x0+.025,5.08,2.05),.5))
PT=[((6.94,Y1),(6.94,cy+.6)),((6.94,cy+.6),(6.88,cy+.6)),((6.88,cy+.6),(6.88,Y1))]; [wallw(*q) for q in PT]; [skirt(r,*q,col=(120,130,126)) for q in PT[:2]]
# waiting benches
def bench(x0,x1,y,n=3,col=(72,150,122)):
    """long upholstered bench: n units of three sewn fields each, back rest on the window side"""
    seat=[(.2,.30),(.219,.313),(.225,.335),(.225,.385),(.217,.408),(.196,.42),(.0,.427),(-.23,.42),(-.246,.41),(-.246,.30)]; back=[(-.174,.41),(-.196,.66),(-.204,.755),(-.215,.785),(-.234,.797),(-.254,.79),(-.267,.765),(-.262,.64),(-.248,.41)]; w=(x1-x0)/n/3
    for O in (seat,back):
        O=np.array(O); d=np.gradient(O,axis=0); N=np.stack([d[:,1],-d[:,0]],1); N/=np.linalg.norm(N,axis=1)[:,None]; m=len(O)
        for i in range(3*n):
            u=i%3==0; v=i%3==2; X=[x0+i*w,x0+i*w+.014,x0+(i+1)*w-.014,x0+(i+1)*w]; P=[];Q=[];C=[]
            for k,x in enumerate(X):
                e=k in (0,3); g=(.013 if (k==0 and u) or (k==3 and v) else .005) if e else 0; out=e and (i==0 and k==0 or i==3*n-1 and k==3)
                P+=[(x,y+a-b*g,z-c*g) for (a,z),(b,c) in zip(O,N)]; q=(-.8 if k==0 else .8) if e else 0; Q+=[(q,b*(1-abs(q)*.5),c*(1-abs(q)*.5)) for b,c in N]; C+=[tuple(h*(1 if out else .5) if e else h for h in col)]*m
            T=[t for k in range(3) for j in range(m-1) for a_ in (k*m+j,) for t in ((a_,a_+1,a_+m+1),(a_,a_+m+1,a_+m))]; Q=np.array(Q); r.add(np.array(P),Q/np.linalg.norm(Q,axis=1)[:,None],T,20,np.array(C),.45)
        for x,q in ((x0,-1),(x1,1)): # ends
            A=O-N*.013; c=A.mean(0); r.add(np.array([(x,y+c[0],c[1])]+[(x,y+a,z) for a,z in A]),(q,0,0),[(0,j+2,j+1) if q<0 else (0,j+1,j+2) for j in range(m-1)]+[(0,1,m) if q<0 else (0,m,1)],20,col,.45)
    for i in range(n):
        for x in (x0+i*3*w+.09,x0+(i+1)*3*w-.09):
            for d in (-.19,.16): r.rod((x,y+d,0),(x,y+d,.31),.017,col=(186,189,191),g=.6)
bench(1.0,5.4,1.35); bench(1.0,5.4,2.55)
# shop side: shelves on the right wall and beside the counter
# packs of the shop's own goods, all names invented: key -> (name, price before tax, 1 = 10 % tax, shape, width, depth, height, how many on top of each other, picture)
def art():
    o={}
    def P(w,h,bg,I,px=1900): W_,H_=int(round(w*px)),int(round(h*px)); return pic(W_,H_,bg,I(W_,H_),3)
    T=lambda s,x,y,px,c='#fff',w=K,an='mm',mw=None:('t',s,x,y,px,c,w,an,mw)
    o['ph1']=('ナオリス錠 36錠',1280,1,'box',.105,.045,.068,2,P(.105,.068,'#c8242c',lambda W,H:[('r',0,H*.62,W,H,'#fff'),('r',W*.72,0,W,H*.62,'#f2b233'),T('かぜの諸症状に',W*.36,H*.13,H*.115,'#ffe9b0',B),T('ナオリス錠',W*.36,H*.38,H*.25,mw=W*.66),T('総合',W*.86,H*.2,H*.15,'#7a1014'),T('かぜ薬',W*.86,H*.42,H*.15,'#7a1014',K,'mm',W*.25),T('熱・のど・せき・鼻みず',W*.05,H*.8,H*.105,'#333',B,'lm',W*.6),T('36錠',W*.96,H*.8,H*.18,'#c8242c',K,'rm')]))
    o['ph2']=('ヤワラグ錠 24錠',880,1,'box',.085,.035,.06,2,P(.085,.06,'#1f57a4',lambda W,H:[('e',W*.6,-H*.35,W*1.25,H*1.05,'#2f7fd0'),('r',0,H*.8,W,H,'#e9f0f8'),T('頭痛・生理痛に',W*.06,H*.15,H*.12,'#cfe4fb',B,'lm'),T('ヤワラグ錠',W*.06,H*.46,H*.24,'#fff',K,'lm',W*.88),T('はやく効いて、胃にやさしい',W*.06,H*.69,H*.085,'#fff',M_,'lm',W*.8),T('24錠',W*.95,H*.9,H*.14,'#1f57a4',K,'rm')]))
    o['ph3']=('葛根湯エキス顆粒 12包',980,1,'box',.12,.05,.085,2,P(.12,.085,'#f3ead2',lambda W,H:[('r',0,0,W*.2,H,'#7a2f22'),*[T(c,W*.1,H*(.2+.3*i),H*.21,'#f3ead2','antique') for i,c in enumerate('葛根湯')],T('漢方',W*.33,H*.16,H*.12,'#7a2f22',B),T('かぜのひきはじめ',W*.6,H*.36,H*.125,'#3a2a1e',B,'mm',W*.7),T('肩こり・さむけ',W*.6,H*.54,H*.105,'#3a2a1e',M_),T('エキス顆粒 12包',W*.6,H*.82,H*.12,'#7a2f22',B,'mm',W*.7)]))
    o['ph4']=('おなか日和 120錠',1180,1,'box',.066,.062,.108,1,P(.066,.108,'#fff',lambda W,H:[('r',0,0,W,H*.3,'#3c9a4a'),('e',W*.2,H*.5,W*.8,H*.86,'#dff0d4'),('e',W*.34,H*.585,W*.66,H*.775,'#8cc878'),T('整腸薬',W*.5,H*.09,H*.075,'#e6f7d8',B),T('おなか日和',W*.5,H*.2,H*.1,'#fff',K,'mm',W*.92),T('生きた乳酸菌',W*.5,H*.4,H*.07,'#2d6b36',B),T('120錠',W*.5,H*.93,H*.075,'#333',B)]))
    o['ph5']=('ひとみの泉 15ml',780,1,'box',.046,.028,.09,1,P(.046,.09,'#e8f6fb',lambda W,H:[('r',0,H*.76,W,H,'#1b8fb8'),('e',W*.2,H*.42,W*.8,H*.68,'#fff'),('e',W*.34,H*.45,W*.66,H*.65,'#1b8fb8'),('e',W*.43,H*.5,W*.57,H*.6,'#0c3d52'),T('目薬',W*.5,H*.09,H*.085,'#1b8fb8',B),T('ひとみの',W*.5,H*.21,H*.1,'#0c4a62',K,'mm',W*.9),T('泉',W*.5,H*.33,H*.12,'#0c4a62',K),T('かすみ・疲れ',W*.5,H*.84,H*.06,'#fff',B,'mm',W*.9),T('15ml',W*.5,H*.93,H*.065,'#fff',B)],2200))
    o['ph6']=('ひんやり冷却シート 16枚',498,1,'box',.13,.035,.092,2,P(.13,.092,'#2aa3dc',lambda W,H:[('r',0,H*.74,W,H,'#0d5fa8'),*[('e',W*x-H*q,H*y-H*q,W*x+H*q,H*y+H*q,'#8fd6f2') for x,y,q in ((.78,.2,.05),(.9,.34,.08),(.84,.54,.1),(.7,.38,.035),(.94,.62,.04))],T('急な発熱に',W*.05,H*.14,H*.11,'#fff',B,'lm'),T('ひんやり',W*.05,H*.36,H*.23,'#fff',K,'lm',W*.6),T('冷却シート',W*.05,H*.6,H*.17,'#fff6c8',K,'lm',W*.62),T('大人用 16枚入り',W*.5,H*.87,H*.12,'#fff',B)]))
    o['ph7']=('ぬくもり湿布 20枚',698,1,'box',.105,.022,.15,1,P(.105,.15,'#f4f1ea',lambda W,H:[('r',0,0,W,H*.36,'#d9571e'),('r',W*.12,H*.44,W*.88,H*.76,'#e9d3b4',10),('r',W*.2,H*.5,W*.62,H*.72,'#fbf6ee',6),T('温感',W*.5,H*.075,H*.06,'#ffe3b8',B),T('ぬくもり',W*.5,H*.165,H*.095,'#fff',K,'mm',W*.9),T('湿布',W*.5,H*.285,H*.1,'#fff',K),T('肩こり・腰痛に',W*.5,H*.835,H*.062,'#7a3010',B),T('20枚入り',W*.5,H*.925,H*.06,'#333',B)],1500))
    o['ph8']=('ビタミンC 60日分',598,0,'bag',.115,.02,.165,1,P(.115,.165,'#f7c531',lambda W,H:[('e',W*.1,H*.36,W*.9,H*.92,'#fbe08a'),('e',W*.2,H*.43,W*.8,H*.85,'#f29b1d'),('e',W*.24,H*.458,W*.76,H*.822,'#fbc858'),*[('l',W*.5,H*.64,W*(.5+.25*np.cos(a)),H*.64+W*.25*np.sin(a),'#f29b1d',3) for a in np.arange(0,6.2,np.pi/4)],T('ビタミンC',W*.5,H*.19,H*.105,'#b84a00',K,'mm',W*.9),T('栄養機能食品',W*.5,H*.3,H*.05,'#5a3a00',B),T('60日分',W*.5,H*.95,H*.055,'#b84a00',K)],1350))
    o['ph9']=('鉄・葉酸 30日分',498,0,'bag',.105,.02,.15,1,P(.105,.15,'#8e2f56',lambda W,H:[('r',W*.08,H*.34,W*.92,H*.72,'#fff',10),T('毎日のみかた',W*.5,H*.13,H*.055,'#ffd9e6',B),T('サプリメント',W*.5,H*.24,H*.07,'#fff',B,'mm',W*.9),T('鉄・葉酸',W*.5,H*.47,H*.13,'#8e2f56',K,'mm',W*.78),T('一日 二粒',W*.5,H*.63,H*.06,'#444',B),T('30日分',W*.5,H*.86,H*.08,'#ffd9e6',K)],1350))
    o['pha']=('除菌ウェットシート 40枚',178,1,'bag',.17,.045,.1,2,P(.17,.1,'#e6f5ea',lambda W,H:[('r',0,H*.68,W,H,'#2e9d5b'),('r',W*.32,H*.08,W*.68,H*.3,'#fff',8),('r',W*.36,H*.12,W*.64,H*.26,'#cfe8d8',5),T('除菌ウェットシート',W*.5,H*.49,H*.17,'#1c6a3c',K,'mm',W*.92),T('手指・テーブルに 40枚',W*.5,H*.84,H*.13,'#fff',B,'mm',W*.9)],1250))
    o['phb']=('経口補水パウダー 10包',980,0,'box',.075,.06,.125,1,P(.075,.125,'#fff',lambda W,H:[('r',0,0,W,H*.42,'#1c74c4'),('r',0,H*.42,W,H*.45,'#8ec7f0'),T('水分・塩分補給',W*.5,H*.09,H*.055,'#dff0ff',B,'mm',W*.9),T('経口補水',W*.5,H*.2,H*.105,'#fff',K,'mm',W*.9),T('パウダー',W*.5,H*.325,H*.085,'#fff',K,'mm',W*.9),('r',W*.32,H*.53,W*.68,H*.84,'#d8ecfa',10),('r',W*.32,H*.65,W*.68,H*.84,'#7dbfea',10),T('10包',W*.5,H*.925,H*.075,'#1c74c4',K)]))
    return o
AR=art(); G34=S('34').G; N34=[a[0] for a in S('34').J['shapes']]; OWN={k:230+i for i,k in enumerate(AR)}; pics_={OWN[k]:v[8] for k,v in AR.items()}
def restock(F,plan,out):
    """takes the goods named in out off the shelves and fills the bays of plan: (height, left end) -> the packs from left to right, each (key, how many side by side)"""
    F.G=F.G[[N34[g['s']] not in out for g in F.G]]; rg=np.random.default_rng(3); add=[]
    for R in F.rails:
        L=plan.get((round(R['z'],2),round(R['a'],1)))
        if not L: continue
        z=R['z']-.012; F.G=F.G[[not(R['a']-.02<g['q'][0]<R['b']+.02 and abs(g['q'][2]-z)<.13) for g in F.G]]; R['cols']=[]; it=[]
        for k,n in L:
            if k in AR: _,_,_,sh,w,d,h,st,_=AR[k]; c=OWN[k]
            else: q=G34[(G34['a']==k)&np.isin(G34['s'],[N34.index('box'),N34.index('bag')])][0]; sh=N34[q['s']]; w,d,h=map(float,q['sz']); st=1; c=k
            it+=[(k,sh,w,d,h,st,c,j==0) for j in range(n)]
        gap=(R['b']-R['a']-.03-sum(i[2] for i in it))/len(it); assert gap>.001,(R['z'],R['a'],gap); x=R['a']+.015
        for k,sh,w,d,h,st,c,_ in it:
            x+=gap/2; al=x+w/2; x+=w+gap/2; R['cols'].append(dict(al=float(al),w=float(w),k=str(k))); y=R['c']-.022-d/2; row=0
            while y>.06 and row<(2 if sh=='bag' else 3):
                g=G34[G34['s']==N34.index(sh)][:1].copy(); g['a']=g['b']=c; g['keep']=1 if row else 0; g['c'][0][:3]=235; g['sz']=(w,d,h)
                for j in range(1 if st==1 else st-int(row==0 and rg.random()<.3)): e=g.copy(); e['q']=(al+rg.normal()*.0015,y,z+j*(h+.0005)); e['r']=(3.14+rg.normal()*.03,0); add.append(e)
                y-=d+(.006 if sh=='box' else .012); row+=1
    F.G=np.concatenate([F.G,*add]) if add else F.G
hB=Fix('34',(1.6,5.3,2.38,2.86,0,1.6),drop=lambda t,n,m:(t[:,:,2]<.004).all(1),o=(3.45,2.41))
restock(hB,{(.98,0.):[(32,4),(30,3)],(.73,-.9):[(98,3),(113,2)],(.14,-1.8):[(28,3),(27,2)],(.14,-.9):[('phb',5),(113,2)],(.14,0.):[(33,4),(93,5)]},('w1','w2','w4','bean','toma','cond')); r.use(hB,X1-.01,2.75,1,rep=pics_)
hA=Fix('34',(3.4,7.12,4.24,4.76,0,1.6),drop=lambda t,n,m:(t[:,:,2]<.004).all(1),o=(5.25,4.27))
restock(hA,{(.98,-1.8):[('ph1',4),('ph2',4)],(.98,.9):[('ph5',5),('ph4',5),(94,2)],(1.2,0.):[('ph3',4),('ph1',3)],(.73,-1.8):[('ph3',3),('ph4',6)],(.46,-1.8):[('ph6',4),('ph7',2)],(.46,-.9):[('ph8',4),('ph9',3)],(.46,0.):[('ph7',4),('ph6',3)],(.14,-.9):[('pha',4)],(.14,0.):[('phb',5),('ph8',3)]},('bleach','drain','mcb','apc','tin','lcan')); r.use(hA,8.95,Y1-.01,2,rep=pics_)
for k,(t,y,tax,*_) in AR.items(): r.names[r.cid[('34',OWN[k],id(pics_[OWN[k]]))]]=[t,round((int(y*(1.1 if tax else 1.08)+1e-6)+.5)/1.08,3),0]
r.box(7.08,10.82,Y1-.03,Y1,1.45,2.0,'',(232,236,234),faces='yXxZ'); hd=lambda t,e,c:r.cell(pic(900,180,c,[('t',t,450,72,80,'#fff',K,'mm',860),('t',e,450,146,34,'#fff',M_,'mm')]))
r.quad((7.3,Y1-.032,1.6),(10.6,Y1-.032,1.6),(10.6,Y1-.032,1.96),(7.3,Y1-.032,1.96),'',grl); r.quad((8.05,Y1-.034,1.62),(9.85,Y1-.034,1.62),(9.85,Y1-.034,1.94),(8.05,Y1-.034,1.94),cell=hd('一般用医薬品・衛生用品','Medicines and care','#1c8460'))
sign(r,(X1,1.75),(X1,3.75),1.62,2.02,hd('食品・日用品','Food and daily goods','#2f6ea8'),.0035)
# posters, clock, screen, water, blood pressure
def poster(t,L,c,bg='#fff'): return r.cell(pic(360,500,bg,[('r',0,0,360,96,c),('t',t,180,48,40,'#fff',K,'mm',340)]+[('t',l,180,150+i*52,29,'#222',M_ if i%2 else B,'mm',330) for i,l in enumerate(L)]+[('r',40,430,320,470,c,8),('t','中央薬局',180,450,26,'#fff',B,'mm')]))
P1=poster('お薬手帳',('いつも同じ手帳に','記録しましょう','のみ合わせを','確認できます'),'#1c8460'); P2=poster('手洗い・うがい',('外から帰ったら','石けんで三十秒','指のあいだも','ていねいに'),'#2f6ea8','#f3f9ff'); P3=poster('健康相談',('血圧 体脂肪','お気軽に','薬剤師まで','ご相談ください'),'#d08a1c','#fffaf0')
for i,p in enumerate((P1,P2,P3)): sign(r,(X0,3.1-i*.8),(X0,2.6-i*.8),1.25,1.95,p,.0035)
lw=lambda y,z,k,h=.297:sheet((X0+.0035,y),(X0+.0035,y+h/297*210),z,h,k)
for y,z,k in ((2.345,1.64,1),(2.35,1.27,11),(1.548,1.655,8),(1.54,1.285,6),(3.17,1.62,3),(3.165,1.262,12),(.69,1.63,5),(.70,1.30,9)): lw(y,z,k)
pw_=lambda y,z,k,h=.297:sheet((6.9435,y),(6.9435,y+h/297*210 if k!='big' else y+h/424*300),z,h,k)
pw_(4.83,1.24,'big',.594)
for y,z,k in ((5.325,1.532,4),(5.565,1.54,7),(5.812,1.528,10),(5.33,1.198,16),(5.572,1.205,14),(5.806,1.19,13),(4.845,1.872,3),(5.085,1.865,15)): pw_(y,z,k)
r.put('34','clock',X0+.025,3.62,1.95,rot=np.pi/2)
r.box(X0,X0+.05,1.05,1.95,2.03,2.55,'',(24,24,26)) ; tvp=r.cell(pic(640,360,'#0f5f8a',[('t','ただいまの呼び出し番号',320,60,44,'#fff',B,'mm'),('t','21',180,200,150,'#ffe27a',K,'mm'),('t','22',460,200,150,'#ffe27a',K,'mm'),('t','お薬の準備ができました',320,320,34,'#fff',M_,'mm')])); r.quad((X0+.052,1.08,2.06),(X0+.052,1.92,2.06),(X0+.052,1.92,2.52),(X0+.052,1.08,2.52),cell=tvp,em=.5)
# water server: rounded body, niche with two taps and a drip tray, blue bottle, cup tube at its side
def rbox(x0,x1,y0,y1,z0,z1,q=.03,col=(240,242,242),g=.45,top=True):
    A=[(x1-q,y1-q,0),(x0+q,y1-q,1),(x0+q,y0+q,2),(x1-q,y0+q,3)]; O=[(cx+q*np.cos(t),cy_+q*np.sin(t),np.cos(t),np.sin(t)) for cx,cy_,k in A for t in np.linspace(k*np.pi/2,(k+1)*np.pi/2,4)]; O.append(O[0]); Z=[z0+(z1-z0)*i/4 for i in range(5)]; m=len(O)
    r.add(np.array([(a,b,z) for z in Z for a,b,_,_ in O]),np.array([(c,d,0) for z in Z for _,_,c,d in O]),[t for i in range(4) for j in range(m-1) for t in ((i*m+j,i*m+j+1,(i+1)*m+j+1),(i*m+j,(i+1)*m+j+1,(i+1)*m+j))],20,col,g)
    if top: r.add(np.array([((x0+x1)/2,(y0+y1)/2,z1)]+[(a,b,z1) for a,b,_,_ in O]),(0,0,1),[(0,j+1,j+2) for j in range(m-1)],20,col,g)
wx=6.115; rbox(5.965,6.265,.465,.765,0,.012,col=(92,96,98),top=False); rbox(5.95,6.28,.45,.78,.012,1.05)
r.turn(wx,.615,[(.105,1.05),(.105,1.062),(.06,1.066)],'',(226,229,229),g=.4,n=18); r.turn(wx,.615,[(.05,1.055),(.055,1.075),(.1,1.095),(.128,1.125),(.13,1.16),(.124,1.17),(.13,1.18),(.13,1.225),(.124,1.235),(.13,1.245),(.13,1.29),(.124,1.3),(.13,1.31),(.13,1.38),(.115,1.41),(.06,1.42),(0,1.42)],'',(70,130,190),g=.7,n=18)
Q=lambda x0,x1,z0,z1,y,c,**k:r.quad((x1,y,z0),(x0,y,z0),(x0,y,z1),(x1,y,z1),'',c,**k)
Q(wx-.125,wx+.125,.62,.93,.7815,(112,118,122)); [r.box(a,b,.78,.792,c,d,'',(214,218,219),.4) for a,b,c,d in ((wx-.145,wx-.125,.6,.95),(wx+.125,wx+.145,.6,.95),(wx-.125,wx+.125,.93,.95),(wx-.125,wx+.125,.6,.62))]
for x,c in ((wx-.055,(60,120,200)),(wx+.055,(206,60,52))): r.rod((x,.782,.88),(x,.822,.88),.012,col=(224,227,228)); r.rod((x,.818,.892),(x,.818,.842),.012,col=c)
r.box(wx-.12,wx+.12,.78,.86,.62,.64,'',(86,91,94),.4); Q(wx-.1,wx+.1,.975,1.02,.7815,(222,230,236)); [Q(wx+d-.008,wx+d+.008,.99,1.006,.783,c,em=.4) for d,c in ((-.05,(90,170,240)),(.05,(240,110,90)))]
r.box(6.28,6.3,.57,.63,.74,.79,'',(60,64,66)); r.box(6.28,6.3,.57,.63,1.0,1.04,'',(60,64,66)); r.cyl(6.336,.6,.038,.7,1.1,col=(238,240,238),g=.4,n=12); r.cyl(6.336,.6,.041,.69,.72,col=(60,64,66),n=12)
r.box(X0,X0+.45,3.2,3.85,0,.72,'birch',(255,250,240),faces='XyYZ'); bx,by=X0+.05,3.33; w2=(238,240,239); r.box(bx,bx+.36,by,by+.3,.72,.77,'',(206,211,212),.4); r.box(bx+.02,bx+.2,by+.17,by+.29,.77,.88,'',w2,.4); r.quad((bx+.2015,by+.18,.785),(bx+.2015,by+.28,.785),(bx+.2015,by+.28,.87),(bx+.2015,by+.18,.87),'',(34,40,44),.5); [r.quad((bx+.203,by+.195,z),(bx+.203,by+.255,z),(bx+.203,by+.255,z+.012),(bx+.203,by+.195,z+.012),'',(150,214,190),em=.4) for z in (.845,.825,.8)]
cz=.77+.085; r.rod((bx+.03,by+.085,cz),(bx+.25,by+.085,cz),.082,col=w2,g=.4,n=18); T_=np.linspace(0,2*np.pi,19); q=lambda R,x:[(x,by+.085+R*np.cos(t),cz+R*np.sin(t)) for t in T_]
r.add(np.array(q(.082,bx+.25)+q(.058,bx+.256)),(1,0,0),[t for i in range(18) for t in ((i,i+1,i+20),(i,i+20,i+19))],20,(150,170,186),.4); r.add(np.array([(bx+.2555,by+.085,cz)]+q(.058,bx+.256)),(1,0,0),[(0,i+1,i+2) for i in range(18)],20,(58,64,70),.2); r.turn(X0+.24,3.72,[(.0,.72),(.075,.72),(.075,.9),(.055,.9)],'',(150,160,168),n=16)
# magazine rack against the partition: three leaning tiers
ry0,ry1,rx=5.3,5.7,6.945; mg=[52,54,53,56,57,51]
for y0,y1 in ((ry0,ry0+.014),(ry1-.014,ry1)):
    for y,sg in ((y0,-1),(y1,1)): P=np.array([(rx,y,.0),(rx+.27,y,.0),(rx+.27,y,.2),(rx+.12,y,1.0),(rx,y,1.0)]); r.add(P,(0,sg,0),[(0,1,2),(0,2,3),(0,3,4)] if sg<0 else [(0,2,1),(0,3,2),(0,4,3)],r.layer('birch'),oak,.3,np.stack([P[:,0],P[:,2]],1))
    for (a,za),(b,zb) in (((.27,0),(.27,.2)),((.27,.2),(.12,1.0)),((.12,1.0),(0,1.0))): r.quad((rx+a,y0,za),(rx+a,y1,za),(rx+b,y1,zb),(rx+b,y0,zb),'birch',oak,.3)
for i in range(3):
    xf,z=rx+.252-.052*i,.12+.28*i; r.quad((xf-.02,ry0+.014,z),(xf-.02,ry1-.014,z),(xf-.085,ry1-.014,z+.3),(xf-.085,ry0+.014,z+.3),'birch',oak,.3); r.quad((xf,ry0+.014,z-.03),(xf,ry1-.014,z-.03),(xf,ry1-.014,z+.04),(xf,ry0+.014,z+.04),'birch',oak,.3); r.quad((xf,ry0+.014,z+.04),(xf,ry1-.014,z+.04),(xf-.02,ry1-.014,z+.04),(xf-.02,ry0+.014,z+.04),'birch',oak,.3)
    for j in range(2): y=ry0+.022+j*.182; r.quad((xf-.014,y,z+.005),(xf-.014,y+.17,z+.005),(xf-.062,y+.17,z+.232),(xf-.062,y,z+.232),cell=r.scell('34',mg[i*2+j]),g=.4)
r.quad((rx+.255,ry0+.014,.0),(rx+.255,ry1-.014,.0),(rx+.255,ry1-.014,.09),(rx+.255,ry0+.014,.09),'birch',oak,.3)
r.box(9.35,10.55,.45,.85,0,.42,'birch',(255,250,240),faces='xXYZ'); 
for i,c in enumerate(((214,84,72),(236,190,70),(80,150,200))): r.box(9.45+i*.36,9.7+i*.36,.52,.76,.42,.42+.12*(1+i%2),'',c)
r.quad((dx0+.1,Y0+.1,.006),(dx1-.1,Y0+.1,.006),(dx1-.1,1.5,.006),(dx0+.1,1.5,.006),'mat',(255,255,255))
r.put('34','ext',X0+.2,.62,0)
for y in (1.35,2.95,4.9): 
    for x in (1.0,4.1,7.6): strip(r,x,x+2.4,y-.09,y+.09,H)
def acface(n=300):
    im=Image.new('RGB',(n*2,n*2),(238,238,236)); d=ImageDraw.Draw(im); q=2*n/.95; m=lambda *v:[(e+.475)*q for e in v]
    for k in range(4):
        d.rounded_rectangle(m(-.33,-.425,.33,-.35),.03*q,fill=(206,208,207)); d.rounded_rectangle(m(-.315,-.412,.315,-.366),.02*q,fill=(62,65,67)); d.rounded_rectangle(m(-.315,-.392,.315,-.366),.012*q,fill=(150,153,153)); im=im.rotate(90); d=ImageDraw.Draw(im)
    d.rounded_rectangle(m(-.29,-.29,.29,.29),.035*q,fill=(214,216,215)); d.rounded_rectangle(m(-.283,-.283,.283,.283),.03*q,fill=(232,233,231))
    for i in range(17): z=-.24+i*.03; d.rectangle(m(-.25,z-.0085,.25,z+.0085),fill=(150,154,155))
    d.rectangle(m(-.006,-.25,.006,.25),fill=(232,233,231)); return im.resize((n,n),Image.LANCZOS)
acf=r.cell(acface())
def ac(x,y,h=.475): r.box(x-h,x+h,y-h,y+h,H-.035,H,'',(238,238,236),faces='xXyY'); r.quad((x-h,y+h,H-.035),(x+h,y+h,H-.035),(x+h,y-h,H-.035),(x-h,y-h,H-.035),cell=acf)
ac(3.7,2.15); ac(8.3,3.9)
def hatch(x,y,w=.45,b=.008,c=(176,178,177)): h=w/2; [r.quad((x+x0,y+y1,H-.0035),(x+x1,y+y1,H-.0035),(x+x1,y+y0,H-.0035),(x+x0,y+y0,H-.0035),'',c,step=9) for x0,x1,y0,y1 in ((-h,h,-h,-h+b),(-h,h,h-b,h),(-h,-h+b,-h+b,h-b),(h-b,h,-h+b,h-b))]
hatch(5.6,2.15); hatch(8.3,5.6)
for x,y in ((2.4,2.15),(9.6,2.2)): r.turn(x,y,[(0,H-.045),(.022,H-.043),(.03,H-.03),(.05,H-.026),(.052,H-.001)],'',(240,240,238),n=16)
for p,q in [((X0,Y0),(dx0,Y0)),((dx0,Y0),(dx0,.15)),((dx1,.15),(dx1,Y0)),((dx1,Y0),(X1,Y0)),((X1,Y0),(X1,Y1)),((X1,Y1),(X0,Y1)),((X0,Y1),(X0,Y0))]: r.wall(*p,*q)
for b in [(c0,c1+.02,cy-.24,cy+.6,0,1.05),(6.88,6.94,cy+.6,Y1,0,H),(1.0,5.4,1.08,1.57,0,.8),(1.0,5.4,2.28,2.77,0,.8),(X1-.48,X1,.85,4.65,0,1.5),(7.05,10.85,Y1-.5,Y1,0,1.5),(5.95,6.38,.45,.86,0,1.4),(6.94,7.23,5.28,5.72,0,1.0),(X0,X0+.45,3.2,3.85,0,.95),(9.35,10.55,.45,.85,0,.6)]: r.block(*map(float,b))
def light(rays):
    r.probes=[(3.5,4.92),(2.4,1.35),(9.6,3.2)]; r.fill=.06; r.gain=1.0; r.bake(rays=rays,bounces=4,lamp=21.); r.boost(lambda P:(abs(P[:,1]-cy)<.006)&(P[:,2]<.74)&(P[:,0]<c1),1.25)
if __name__=='__main__':
    fin=len(sys.argv)>1; light(196 if fin else 49)
    shots(r,[((7.4,1.0,1.55),130,-6),((8.2,2.6,1.55),20,-6),((1.2,3.4,1.55),-20,-5),((3.6,1.9,1.5),92,-3)],'b50.png')
    if fin: r.write('o50',[[float(dx0),.18],[float(dx1),.18]],[0,1],[1,0],[5.2,3.1,1.6],extra={'shop':True},quality=90)
