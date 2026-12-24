import sys,os,glob,rooms
for k_,f_ in rooms.F.items(): # a source room that was written anew has a new file name
    if not os.path.exists(rooms.L+'data2/'+f_+'.js'): rooms.F[k_]=os.path.basename(max(glob.glob(rooms.L+'data2/'+f_.split('-')[0]+'-*.js'),key=os.path.getmtime))[:-3]
from parts import *
from prev import shots
# hand-lettered papers of the izakaya (own drawings)
_FD=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','sr','fonts'); _fc={}
def hf(n,px): return _fc.setdefault((n,int(px)),ImageFont.truetype(os.path.join(_FD,{'b':'YujiBoku.ttf','m':'YuseiMagic.ttf'}[n]),int(px)))
hr=np.random.default_rng(271)
def glyph(im,c,x,y,px,col,f,tilt=2.,up=True,fat=.02):
    """one hand-written letter, middle at (x,y); in upright lines the long dash stands, small kana sit up and right"""
    s=int(px*1.7); a=Image.new('L',(s,s),0); q=hf(f,px); dash=up and c in 'ー〜'; small=up and c in 'ゃゅょっャュョッァィゥェォ'
    b=q.getbbox(c,anchor='mm'); w=b[2]-b[0]; dx=dy=0
    if small: dx,dy=px*.1,-px*.1
    ImageDraw.Draw(a).text((s/2+dx,s/2+dy),c,font=q,fill=255,anchor='mm',stroke_width=int(round(px*fat)) if f=='b' else 0,stroke_fill=255)
    if dash: a=a.transpose(Image.ROTATE_270)
    a=a.rotate(hr.uniform(-tilt,tilt),Image.BICUBIC); im.paste(Image.new('RGB',a.size,col),(int(round(x-s/2)),int(round(y-s/2))),a)
def tate(im,t,x,y0,y1,px,col,f,tilt=2.,wob=.03):
    """an upright line of letters between y0 and y1 (blank = half a step)"""
    st=[.5 if c==' ' else .8 if c in 'ーっッょゃャィ' else 1. for c in t]; u=min(px*(1.02 if len(t)>3 else 1.22),(y1-y0)/sum(st)); px=min(px,u/.98); y=y0
    for c,k in zip(t,st):
        if c!=' ': glyph(im,c,x+hr.normal()*px*wob,y+u*k/2+hr.normal()*px*wob*.6,px*hr.uniform(.95,1.05),col,f,tilt)
        y+=u*k
def yoko(im,t,x,y,px,col,f,tilt=2.,maxw=None,anchor='m'):
    q=hf(f,px); W=[q.getlength(c) for c in t]; w=sum(W)
    if maxw and w>maxw: return yoko(im,t,x,y,px*maxw/w,col,f,tilt,None,anchor)
    x0=x-w/2 if anchor=='m' else x-w if anchor=='r' else x
    for c,k in zip(t,W): glyph(im,c,x0+k/2,y+hr.normal()*px*.02,px,col,f,tilt,False); x0+=k
def paper(w,h,col,up=3):
    """sheet with a little unevenness"""
    a=np.array(Image.new('RGB',(w*up,h*up),col)).astype(float); n=hr.normal(size=(max(2,h//24),max(2,w//24))); n=np.asarray(Image.fromarray(n.astype('f4')).resize((w*up,h*up),3)); a*=1+.012*n[...,None]; return Image.fromarray(np.clip(a,0,255).astype('u1'))
def tanzaku(t,yen,i,w=84,h=250,up=3):
    """menu strip: name with brush or marker, price in red, coloured border"""
    im=paper(w,h,['#f8f2e2','#f4ead0','#fbf6ea','#f2e6c8','#f7efdc'][i*3%5],up); d=ImageDraw.Draw(im); f='m' if i%3==2 else 'b'; W,H_=w*up,h*up; b=[None,'#c8402e','#d0602a','#c8402e','#cf5a62','#c8402e','#d0602a'][i%7]
    if b: d.rectangle((3*up,3*up,W-1-3*up,H_-1-3*up),outline=b,width=4*up)
    ink='#1b1614' if f=='b' else '#242021'; n=len(t); tate(im,t,W/2,14*up,H_*(.77 if n>4 else .74),(56 if n<4 else 52)*up,ink,f)
    yoko(im,str(yen),W/2,H_*.885,(36 if f=='m' else 42)*up,'#c22a1c',f,maxw=W*.76); return im.resize((w,h),Image.LANCZOS)
MENU=(('枝豆',380),('冷奴',350),('もつ煮込み',480),('焼鳥五本盛',880),('刺身盛合せ',1280),('さんま塩焼',680),('ポテトサラダ',420),('だし巻玉子',520),('いか一夜干し',620),('あさり酒蒸し',650),('鶏の唐揚げ',580),('肉じゃが',480),('焼おにぎり',300),('ソース焼そば',580),('まぐろぶつ',680),('しめさば',580),('あじフライ',550),('串カツ',450),('ハムカツ',400),('メンチカツ',450),('厚揚げ',400),('おでん',500),('もろきゅう',350),('お新香',350),('たこわさ',380),('いか塩辛',380),('ほっけ焼',780),('焼なす',400),('ニラ玉',480),('レバニラ炒め',650),('揚げ出し豆腐',480),('なす味噌炒め',580),('川えび唐揚げ',480),('板わさ',380),('エイヒレ',480),('冷しトマト',350),('山芋の短冊',450),('お茶漬け',450),('瓶ビール',620),('レモンサワー',420),('ウーロンハイ',420),('ハイボール',430),('日本酒一合',450),('麦焼酎',430))
def mugpic(half,w=256,h=192,up=2):
    """beer mug unrolled: glass rim, foam, beer with upright facets, thick clear base; half = drunk to the middle"""
    W,H_=w*up,h*up; u=(np.arange(W)+.5)/W; v=(np.arange(H_)+.5)/H_; g=np.random.default_rng(7+half); C=lambda *c:np.array(c,float); mix=lambda a,b,t:a*(1-t)+b*t; T=lambda a,b,x:np.clip((x-a)/(b-a),0,1)
    fc=np.abs(np.sin(np.pi*8*u)); edge=np.exp(-(fc/.16)**2); wob=np.asarray(Image.fromarray(g.normal(size=(1,24)).astype('f4')).resize((W,1),3))[0]; wob=wob-T(.9,1,u)*(wob[-1]-wob[0])
    dark=.5+.5*np.cos(2*np.pi*(2*u+.1)); beer=mix(C(236,168,40),C(168,106,16),(dark**2*.75*fc)[:,None]); beer=mix(beer,C(255,214,112),(edge*(.35+.4*(np.arange(W)*8//W%3==0)))[:,None]); B_=np.broadcast_to(beer,(H_,W,3)).copy(); vv=v[:,None,None]
    B_*=1.04-.16*vv; B_=mix(B_,C(255,206,96),(np.exp(-((vv-.86)/.02)**2)*.5))
    for _ in range(90): x,y=g.integers(0,W),int(g.uniform(.3,.86)*H_); B_[y:y+up,x:x+up]=mix(B_[y:y+up,x:x+up],C(255,232,160),.55)
    f0,f1=(.51,.555) if half else (.0,.25); lo=f1+wob*.007; k=T(-.006,.006,v[:,None]-lo[None])[...,None]; foam=np.broadcast_to(C(250,243,224),(H_,W,3))*(1+.015*np.asarray(Image.fromarray(g.normal(size=(H_//5,W//5)).astype('f4')).resize((W,H_),3))[...,None]); foam=mix(foam,C(240,214,150),(T(f1-.05,f1,v)**2)[:,None,None]*.6); o=mix(foam,B_,k)
    if half:
        gl=np.broadcast_to(C(116,96,74),(H_,W,3))*(1.08-.35*vv); gl=gl*(1+.16*edge[None,:,None]); film=np.asarray(Image.fromarray(g.normal(size=(9,30)).astype('f4')).resize((W,H_),3)); gl=mix(gl,C(214,200,172),(np.clip(film-.5,0,1)*.4*T(.05,.5,v)[:,None])[...,None])
        k=T(-.004,.004,v[:,None]-(f0+wob[::-1]*.004)[None])[...,None]; o=mix(gl,o,k)
    base=mix(C(196,176,134),C(120,92,50),(.5+.5*np.sin(2*np.pi*(5*u+.6*np.sin(4*np.pi*u))))[:,None]); base=np.broadcast_to(base,(H_,W,3)).copy(); base=mix(base,C(246,240,220),(edge*.6)[None,:,None]); base=mix(base,C(250,246,232),np.exp(-((vv-.975)/.012)**2)*.6); base=mix(base,C(92,64,26),np.exp(-((vv-.893)/.008)**2)*.7); o=mix(o,base,T(.885,.9,v)[:,None,None])
    for a,s,q in ((.13,.007,.8),(.18,.004,.5),(.46,.006,.75),(.8,.007,.8),(.85,.004,.45)): o=mix(o,C(255,252,240),(np.exp(-((u-a)/s)**2)[None]*(T(.03,.09,v)*T(.98,.9,v))[:,None])[...,None]*q*(.8 if half else .55))
    o=mix(o,C(238,234,220),np.exp(-((vv-.008)/.012)**2)*.9); return Image.fromarray(np.clip(o,0,255).astype('u1')).resize((w,h),Image.LANCZOS)
def mugfront(w,h):
    """the painted mug seen from the front, with its handle, on the poster's yellow"""
    U=3; a=np.asarray(mugpic(0,768,h*U,1)).astype(float); x=(np.arange(w*U)+.5)/(w*U)*2-1; u=np.arcsin(x*.999)/np.pi; a=a[:,((.31+u*.5)%1*768).astype(int)]*(1-.28*np.abs(x)**3)[None,:,None]; im=Image.new('RGB',(int(w*1.5)*U,h*U),'#f3c21c'); d=ImageDraw.Draw(im)
    for e,c in ((13,'#b98a1e'),(10,'#fdf6df'),(5,'#e8cf8c')): d.rounded_rectangle(((w-24-e+13)*U,(h*.2-e)*U,(w*1.42-13+e)*U,(h*.74+e)*U),(30+e)*U,outline=c,width=max(1,2*e*U) if e!=5 else 4*U)
    im.paste(Image.fromarray(np.clip(a,0,255).astype('u1')),(0,0)); return im.resize((int(w*1.5),h),Image.LANCZOS)
def card():
    """printed menu card on the counter and the tables"""
    L=[('r',0,0,200,34,'#7a1a16'),('t','お品書き',100,17,21,'#fff8e8','antique','mm')]; y=46
    for hd,it in (('おつまみ',(('枝豆',380),('冷奴',350),('もつ煮込み',480),('だし巻玉子',520))),('焼き物',(('焼鳥五本盛',880),('さんま塩焼',680))),('お食事',(('焼おにぎり',300),('ソース焼そば',580))),('お飲み物',(('生ビール',480),('レモンサワー',420)))):
        L+=[('t',hd,12,y,13,'#a8261c',K,'lm'),('l',70 if len(hd)>3 else 58,y,188,y,'#d8a090',1)]; y+=15.5
        for t,p in it: L+=[('t',t,18,y,12.5,'#201c1a',M_,'lm'),('t',f'{p}円',186,y,12.5,'#201c1a',M_,'rm')]; y+=15
        y+=1.5
    return pic(200,270,'#fcfaf4',L,4)
def daily(w=240,h=300,up=3):
    im=paper(w,h,'#f6efdc',up); d=ImageDraw.Draw(im); U=up; d.rectangle((5*U,5*U,(w-5)*U,(h-5)*U),outline='#c8402e',width=3*U)
    tate(im,'本日のおすすめ',(w-34)*U,20*U,(h-20)*U,34*U,'#c22a1c','b')
    for i,(t,p) in enumerate((('かつおたたき',780),('子持ちかれい煮',850),('里芋の煮物',420),('牡蠣フライ',780),('銀杏塩炒り',480))): x=(w-79-i*32)*U; tate(im,t,x,20*U,206*U,24*U,'#1d1816','m' if i%2 else 'b'); yoko(im,str(p),x,238*U,15*U,'#c22a1c','m',maxw=26*U)
    yoko(im,'売切れ御免',w*.4*U,272*U,20*U,'#1d1816','b'); return im.resize((w,h),Image.LANCZOS)
def sakes(w=200,h=320,up=3):
    im=paper(w,h,'#fbf8ee',up); d=ImageDraw.Draw(im); U=up; tate(im,'日本酒',(w-30)*U,16*U,170*U,40*U,'#1d1816','b'); tate(im,'一合',(w-30)*U,196*U,280*U,28*U,'#1d1816','b')
    for i,(t,k,p) in enumerate((('磯の花','辛口',650),('月見坂','純米',700),('雪わらべ','吟醸',850),('山ばと','燗酒',480))): x=(w-72-i*34)*U; tate(im,t,x,18*U,160*U,30*U,'#1d1816','b'); tate(im,k,x,182*U,232*U,19*U,'#9a4a20','m'); yoko(im,str(p),x,268*U,15*U,'#c22a1c','m',maxw=27*U)
    d.line((14*U,298*U,(w-14)*U,298*U),fill='#c8402e',width=2*U); return im.resize((w,h),Image.LANCZOS)
def calendar(w=200,h=270):
    """November, the first on a Sunday"""
    L=[('r',0,0,w,30,'#2d4a78'),('t','11',34,54,38,'#23314e',K,'mm'),('t','月',66,60,18,'#23314e',B,'mm'),('t','霜月',w-14,58,17,'#6a6a70','antique','rm'),('l',10,80,w-10,80,'#8a94a8',1)]
    for i,c in enumerate('日月火水木金土'): L.append(('t',c,20+i*26.7,92,12,'#c03028' if i==0 else '#2d5a9a' if i==6 else '#404048',B,'mm'))
    for n in range(1,31): i=(n-1)%7; k=(n-1)//7; L.append(('t',str(n),20+i*26.7,113+k*27,15,'#c03028' if i==0 or n in (3,23) else '#2d5a9a' if i==6 else '#26262c',B,'mm'))
    return pic(w,h,'#fbfbf8',L+[('t','十一日 定休日',w/2,h-13,12,'#c03028',B,'mm'),('e',20+3*26.7-12,113+27-12,20+3*26.7+12,113+27+12,'#f3c9c0'),('t','11',20+3*26.7,140,15,'#c03028',K,'mm')],4)
def notice(L,w,h,bg,col,f,up=3,line=None):
    im=paper(w,h,bg,up)
    if line: ImageDraw.Draw(im).rectangle((4*up,4*up,(w-4)*up,(h-4)*up),outline=line,width=3*up)
    for i,t in enumerate(L): yoko(im,t,w*up/2,h*up*(i+1)/(len(L)+1),h*up/(len(L)+1)*.78,col,f,maxw=w*up*.86)
    return im.resize((w,h),Image.LANCZOS)
def lantern(t,w=120,h=200):
    """paper lantern half: ribs, the bulb inside lights the middle, darker towards the rings"""
    a=np.asarray(vtxt(w,h,'#cf2a1f',t,'#fff6e0','antique',pad=.12)).astype(float); v=(np.arange(h)+.5)/h*2-1; m=np.exp(-(v/.62)**2)[:,None,None]; a=a*(.62+.46*m)+np.array([26,24,4])*m
    for y in range(3,h,7): a[y:y+2]*=.8; a[y+2:y+3]=np.minimum(a[y+2:y+3]*1.08,255)
    return Image.fromarray(np.clip(a,0,255).astype('u1'))
def crate(red,w=176,h=120):
    """side of a plastic beer crate"""
    m=lambda c:c if not red else '#%02x%02x%02x'%tuple(int(v) for v in np.clip(np.array([int(c[i:i+2],16) for i in (1,3,5)])*[.8,.24,.9],0,255))
    L=[('r',0,0,w,h,m('#d9a72a')),('r',0,0,w,9,m('#f0c248')),('r',0,h-8,w,h,m('#b98a1c')),('r',5,12,13,h-10,m('#e6b63a')),('r',w-13,12,w-5,h-10,m('#e6b63a'))]
    for i in range(3):
        x=20+i*47
        for y in (14,h-34): L+=[('r',x,y,x+42,y+22,'#5a3e0c',4),('r',x+2,y+3,x+42,y+22,'#2a1c08',4)]
    L+=[('r',18,40,w-18,h-38,m('#e2b035'),3),('t','麦の匠',w/2,h/2+1,34,'#f4ead0' if red else '#8a1a16','antique','mm')]; return pic(w,h,m('#d9a72a'),L,3)
def grille(w=96):
    """intake of the ceiling air conditioner"""
    return pic(w,w,'#c9c5ba',[('l',0,i*6+3,w,i*6+3,'#8f8b82',2) for i in range(16)]+[('l',w/2,0,w/2,w,'#d8d4c8',3)],3)
def caps(w=160,h=144):
    """looking down into a full crate: dividers and the caps of twenty bottles"""
    L=[('r',0,0,w,h,'#17100a')]+[('l',i*w/5,0,i*w/5,h,'#6a4c14',3) for i in range(6)]+[('l',0,i*h/4,w,i*h/4,'#6a4c14',3) for i in range(5)]
    for i in range(5):
        for j in range(4): x,y=(i+.5)*w/5+hr.uniform(-2,2),(j+.5)*h/4+hr.uniform(-2,2); L+=[('e',x-11,y-11,x+11,y+11,'#2c1808'),('e',x-7.5,y-7.5,x+7.5,y+7.5,'#b8942c'),('e',x-6,y-6.5,x+4,y+3.5,'#e6cf7a')]
    return pic(w,h,'#17100a',L,3)
H=2.55; X0,X1,Y0,Y1=.25,4.45,1.58,10.2; Dd=1.42
poly=[(X0,Y0),(X1,Y0),(X1,Y1),(X0,Y1)]; r=Room('27','izakaya',poly,H,(-69.8,-41.7),floor=1.08,seed=27); r.sky=.4
pl=(228,206,170); wd=(170,112,72); wdD=(92,62,44)
slab(r,poly,0,'slate',col=(214,204,196)); slab(r,poly,H,'plaster',up=False,col=(208,179,142))
w=.86; a=.2; dx0,dx1=a+2*w,a+3*w
hs=[(0.02,dx0-X0-.03,.85,1.98),(dx0-X0+.02,dx1-X0-.02,0,1.98),(dx1-X0+.03,X1-X0-.02,.85,1.98)]
def wal(p,q,holes=()):
    wallq(r,p,q,0,.9,'oak',(205,200,205),holes); wallq(r,p,q,.9,H,'plaster',pl,holes); A,B_=np.array(p,float),np.array(q,float); t=(B_-A)/np.linalg.norm(B_-A); n=np.array([-t[1],t[0]]); L=np.linalg.norm(B_-A); cut=[v for h in holes if h[2]<.9 for v in h[:2]]; S_=[0]+cut+[L]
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
for b in ((cx,cx+.09,cy,cyE),(X0,cx,cy,cy+.09)): r.box(b[0],b[1],b[2],b[3],0,.98,'oak',(160,142,132),faces='xXyY')
k_=len(r.V); r.box(cx-.06,cx+.46,cy-.37,cyE,.98,1.02,'oak',(255,255,255),.5,faces='XYZzy')
r.box(cx-.32,cx-.02,cy+.12,cyE,1.02,1.2,'oak',(236,232,236),.4,faces='xXyYZ')
for v in r.V[k_:]: m=np.abs(v['N'][:,2])>.9; v['t'][m]=v['t'][m][:,::-1] # the grain runs along the counter
r.box(X0,cx-.06,cy-.37,cy+.15,.98,1.02,'oak',(255,255,255),.5,faces='yYZz'); r.box(X0,cx-.02,cy+.0,cy+.12,1.02,1.2,'oak',(236,232,236),.4,faces='xXyYZ')
for y in np.arange(cy+.5,cyE,.62): r.box(cx+.09,cx+.1,y-.012,y+.012,0,.98,'',wdD,faces='XyY')
r.rod((cx+.2,cy-.12,.2),(cx+.2,cyE,.2),.02,col=(70,62,58)); r.rod((X0,cy-.12,.2),(cx+.2,cy-.12,.2),.02,col=(70,62,58))
sts=[(2.34,y) for y in np.arange(3.5,8.0,.62)]+[(x,2.52) for x in (.6,1.2)]
for i,(x,y) in enumerate(sts): r.put('12','stool',x,y,rot=.3*i,sz=(.42,.44,.69))
# kitchen: range with pots, cold case on the counter, shelves
rng=Fix('12',(.1,.92,1.15,4.35,0,1.75),lambda t,n,m:(t[:,:,2]<.004).all(1)) if 0 else Fix('12',(.1,.95,1.15,4.35,0,1.75),drop=lambda t,n,m:(t[:,:,2]<.004).all(1)|((t[:,:,0]<.17).all(1)),o=(.15,2.75)); rng.P[(rng.P[:,2]>1.15)&(rng.P[:,0]<.2),2]-=.085; r.use(rng,X0,5.1,0) # the ladles hang under the shelf
r.box(X0,X0+.62,6.75,8.15,0,.86,'steel',(255,255,255),.35,faces='XyYZ'); r.box(X0,X0+.3,3.35,8.15,1.55,1.58,'oak',(150,134,126),faces='XyYzZ'); r.box(X0,X0+.3,6.8,8.15,1.95,1.98,'oak',(150,134,126),faces='XyYzZ')
r.quad((X0+.004,3.4,.945),(X0+.004,6.75,.945),(X0+.004,6.75,1.545),(X0+.004,3.4,1.545),'steel',(225,222,216),.3)
for y in (4.24,5.07,5.91): r.quad((X0+.006,y-.002,.945),(X0+.006,y+.002,.945),(X0+.006,y+.002,1.545),(X0+.006,y-.002,1.545),'',(120,118,114),step=9)
# bottles shoulder to shoulder, the same ones together; big sake bottles where the hood leaves room
def bottles(y,z,L):
    for k,n,big in L:
        p,q,h=(.108,.105,.39) if big else (.088,.08,.3)
        for i in range(n): r.put('41','cond',X0+.13+hr.uniform(-.012,.012),y+p*(i+.5),z,rot=np.pi/2+hr.uniform(-.22,.22),cell=k,sz=(q,q,h))
        y+=p*n+hr.uniform(.09,.14)
bottles(3.42,1.58,((11,5,1),(15,4,0),(14,6,0),(11,5,1),(13,4,0),(15,5,0),(14,4,0),(11,5,0)))
bottles(6.86,1.98,((15,4,0),(11,3,0)))
def tumbler(x,y,z): r.put('41','tumb',x,y,z,sz=(.078,.078,.12))
for i in range(8): tumbler(X0+.08+(i%2)*.1+hr.uniform(-.008,.008),7.72+(i//2)*.095+hr.uniform(-.01,.01),1.98)
for i in range(8): tumbler(X0+.44+(i%2)*.095+hr.uniform(-.01,.01),7.3+(i//2)*.1+hr.uniform(-.012,.012),.862)
for y,x,n in ((6.95,.17,8),(7.19,.2,5),(7.86,.22,9)):
    for j in range(n): r.put('41','plate',X0+x+hr.uniform(-.003,.003),y+hr.uniform(-.003,.003),.862+j*.02,sz=(.2,.2,.04))
c0,c1=cx-.31,cx-.03; r.pane((c1,4.4,1.2),(c1,6.4,1.2),(c1,6.4,1.46),(c1,4.4,1.46),.55); r.pane((c0,4.4,1.2),(c1,4.4,1.2),(c1,4.4,1.46),(c0,4.4,1.46),.55); r.pane((c1,6.4,1.2),(c0,6.4,1.2),(c0,6.4,1.46),(c1,6.4,1.46),.55); r.pane((c0,4.4,1.46),(c1,4.4,1.46),(c1,6.4,1.46),(c0,6.4,1.46),.55)
for x,y in ((c0,4.4),(c1,4.4),(c0,6.4),(c1,6.4)): r.rod((x,y,1.2),(x,y,1.462),.006,n=5)
for p,q in (((c1,4.4),(c1,6.4)),((c0,4.4),(c0,6.4)),((c0,4.4),(c1,4.4)),((c0,6.4),(c1,6.4))): r.rod((*p,1.46),(*q,1.46),.006,n=5)
food=[r.scell('41',6),r.scell('41',4),r.scell('41',5)]; x_,y_,_,_=S('41').J['cells'][1]; food.append(r.cell(S('41').pic().crop((x_+65,y_+2,x_+263,y_+200)).resize((200,200),Image.LANCZOS)))
for i in range(8): # trays edge to edge, the food heaped a little in the middle
    y=4.5425+i*.245; r.box(cx-.295,cx-.045,y-.1175,y+.1175,1.203,1.226,'',(196,198,198),.4,faces='xXyYZ'); v=r.quad((cx-.055,y-.107,1.231),(cx-.055,y+.107,1.231),(cx-.285,y+.107,1.231),(cx-.285,y-.107,1.231),cell=food[(1,0,3,2)[i%4]],step=.12); v['P'][:,2]+=.024*np.prod(np.cos((v['P'][:,:2]-[cx-.17,y])/[.115,.107]*np.pi/2),1)
r.box(cx-.275,cx-.205,4.41,6.39,1.457,1.472,'',(120,122,122),.4,faces='xXyYZ')
r.quad((cx-.27,4.45,1.455),(cx-.27,6.35,1.455),(cx-.21,6.35,1.455),(cx-.21,4.45,1.455),'lamp',(255,232,200),em=.25,flip=True)
# on the counter
foot=[] # where small things stand: x, y, radius
def seatset(x,y,rot):
    foot.extend([(x,y,.04),(x,y+.07,.035),(x,y-.145,.06)])
    r.put('41','cond',x,y,1.02,rot=rot,cell=16,sz=(.055,.055,.17)); r.put('12','cond',x+.07*np.cos(rot),y+.07*np.sin(rot),1.02,rot=rot,cell=19,sz=(.045,.045,.09)); r.box(x-.04,x+.04,y-.185,y-.105,1.02,1.115,'',(72,58,48))
    for i in range(14): u,w_=x-.026+(i%5)*.0125+hr.uniform(-.003,.003),y-.163+i//5*.017+hr.uniform(-.003,.003); r.rod((u,w_,1.11),(u+hr.uniform(-.012,.012),w_+hr.uniform(-.012,.012),1.02+hr.uniform(.195,.222)),.0032,col=np.array([222,192,146])*hr.uniform(.88,1.04),n=4)
for y in (4.1,5.35,6.6,7.75): seatset(cx+.02,y,np.pi/2)
def wrap(x,y,prof,z,h,cell,n=14,a0=0.,em=.06,g=.6):
    """turned body with a picture wound round it once; prof = (radius, height), h = height of the picture"""
    A=np.linspace(0,2*np.pi,n+1); P=[];N=[];U=[]
    for q,k in prof:
        for i,b in enumerate(A): c,s_=np.cos(b+a0),np.sin(b+a0); P.append((x+q*c,y+q*s_,z+k)); N.append((c,s_,0)); U.append((i/n,1-k/h))
    T=[t for j in range(len(prof)-1) for i in range(n) for o in (j*(n+1)+i,) for t in ((o,o+1,o+n+2),(o,o+n+2,o+n+1))]; v=r.add(P,N,T,21,(255,255,255),g,U,em); v['cell']=cell; return v
def fan(x,y,z,rad,col,rise=0.,n=14,g=.3,em=0.): A=np.linspace(0,2*np.pi,n+1)[:-1]; r.add([(x,y,z+rise)]+[(x+rad*np.cos(b),y+rad*np.sin(b),z) for b in A],[0,0,1],[[0,i+1,(i+1)%n+1] for i in range(n)],20,col,g,None,em)
shad=[]; sauce=[]
def shade(x,y,z,ri,ro,n=12):
    """ring of the same wood just above the board; light() gives it the light of the board, darker towards the thing"""
    A=np.linspace(0,2*np.pi,n+1)[:-1]; P=np.array([(x+q*np.cos(b),y+q*np.sin(b),z+.0008) for q in (ri,ro) for b in A]); t=P[:,:2] if z<1 else P[:,1::-1]; v=r.add(P,[0,0,1],[q for i in range(n) for q in ((i,i+n,(i+1)%n+n),(i,(i+1)%n+n,(i+1)%n))],r.layer('oak'),(255,255,255) if z>1 else (255,252,255),.5,t); shad.append((r.n-2*n,r.n,n,z))
mug=[r.cell(mugpic(k)) for k in (0,1)]
def beer(x,y,z,half=False,a=0.):
    h=.168; wrap(x,y,[(.0395,0),(.0415,.01),(.0435,h)],z,h,mug[half],a0=a+.4)
    if half: # the empty upper half: inner side of the glass down to the beer
        A=np.linspace(0,2*np.pi,15); q=np.stack([np.cos(A),np.sin(A)],1); P=[(x+c*.0405,y+s_*.0405,z+k) for k in (.083,h) for c,s_ in q]; r.add(P,[(-c,-s_,0) for _ in (0,1) for c,s_ in q],[t for i in range(14) for t in ((i,i+16,i+1),(i,i+15,i+16))],20,(150,128,100),.6); fan(x,y,z+.083,.0405,(240,222,178))
        r.add([(x+c*k,y+s_*k,z+h) for k in (.0405,.0435) for c,s_ in q],[0,0,1],[t for i in range(14) for t in ((i,i+15,i+16),(i,i+16,i+1))],20,(236,232,216),.6)
    else: fan(x,y,z+h-.001,.0435,(250,244,226),.007,em=.04)
    foot.append((x,y,.045)); shade(x,y,z,.036,.08); D=np.array([(.0415,.139),(.062,.143),(.0755,.13),(.0785,.1),(.0755,.066),(.063,.044),(.0415,.037)]); T_=np.gradient(D,axis=0); T_/=np.linalg.norm(T_,axis=1)[:,None]; q=np.linspace(0,2*np.pi,7); c,s_=np.cos(a),np.sin(a); P=[];N=[] # handle: one bent glass rod
    for (p,k),(tx,tz) in zip(D,T_):
        for b in q: u,w_=np.cos(b),np.sin(b); nx,nz=-tz*u,tx*u; N.append((nx*c-w_*s_,nx*s_+w_*c,nz)); p_=p+nx*.0075; P.append((x+p_*c-w_*.0075*s_,y+p_*s_+w_*.0075*c,z+k+nz*.0075))
    r.add(P,N,[t for j in range(6) for i in range(6) for o in (j*7+i,) for t in ((o,o+7,o+8),(o,o+8,o+1))],20,(214,202,170),.6)
def dish(x,y,z,c,a=0.):
    """plate with a small heap of food, uneven at the edge, and its soft shadow on the plate"""
    foot.append((x,y,.09)); shade(x,y,z,.062,.118); r.put('41','plate',x,y,z,sz=(.17,.17,.025)); t=np.linspace(0,2*np.pi,13)[:-1]; f=.057*(1+.05*np.sin(3*t+x*9)+.05*np.sin(5*t+y*7)); C_,S_=np.cos(t),np.sin(t); P=[(x,y,z+.038)]+[(x+f[i]*k*C_[i],y+f[i]*k*S_[i],z+h) for k,h in ((.42,.035),(.76,.026),(1.,.0095)) for i in range(12)]
    v=r.add(P,[(0,0,1)]*13+[(.45*C_[i],.45*S_[i],.9) for i in range(12)]+[(.75*C_[i],.75*S_[i],.66) for i in range(12)],[[0,i+1,(i+1)%12+1] for i in range(12)]+[q for j in (0,1) for i in range(12) for o,e in ((1+j*12+i,1+j*12+(i+1)%12),) for q in ((o,o+12,e+12),(o,e+12,e))],21,(255,255,255),.45); v['cell']=c; v['t']=[(.5,.5)]+[(.5+.39*k*np.cos(q+a),.5-.39*k*np.sin(q+a)) for k in (.42,.76,1.) for q in t]
    v=r.add([(x+f[i]*k*C_[i],y+f[i]*k*S_[i],z+h) for k,h in ((.96,.009),(1.28,.0118)) for i in range(12)],[0,0,1],[q for i in range(12) for q in ((i,i+12,(i+1)%12+12),(i,(i+1)%12+12,(i+1)%12))],20,(238,237,232),.4); v['c'][:12,:3]=(150,104,66); sauce.append((r.n-24,r.n-24-37))
crd=r.cell(card())
for y in (3.81,5.05,6.29,7.53): r.quad((cx+.045,y-.095,1.022),(cx+.045,y+.095,1.022),(cx-.008,y+.095,1.272),(cx-.008,y-.095,1.272),cell=crd,g=.3); r.box(cx+.043,cx+.062,y-.1,y+.1,1.02,1.03,'',(120,92,66),faces='XyYZ'); foot.extend([(cx+.04,y+o,.05) for o in (-.07,0,.07)])
beer(cx+.2,4.78,1.02,a=.5); dish(cx+.2,4.55,1.02,food[0]); beer(cx+.22,7.2,1.02,True,-.6); dish(cx+.2,7.42,1.02,food[2])
# tables on the right with stools
for i,y in enumerate((2.75,4.5,6.25)):
    r.box(3.86,X1,y-.3,y+.3,.69,.72,'oak',(255,252,255),.5); r.box(3.96,4.36,y-.03,y+.03,0,.69,'',(60,46,38),faces='xXyY'); [r.put('12','stool',4.14,y+s*.52,rot=i+s) for s in (-1,1)]
    seatset2=(r.put('41','cond',4.38,y-.05,.72,rot=-np.pi/2,cell=16,sz=(.055,.055,.17)),r.put('12','cond',4.38,y+.03,.72,rot=-np.pi/2,cell=19,sz=(.045,.045,.09)))
    foot.extend([(4.38,y-.05,.04),(4.38,y+.03,.035),(4.4,y+.13,.05),(4.4,y+.23,.05)]); r.quad((4.38,y+.27,.722),(4.38,y+.09,.722),(4.427,y+.09,.96),(4.427,y+.27,.96),cell=crd,g=.3)
beer(4.0,4.4,.72,a=-2.2); beer(4.1,4.62,.72,True,2.5); dish(4.17,4.5,.72,food[1]); 
# hand-written menu strips, posters, clock, picture screen
pap={}
def note(g,a,b,c,d,cell,**k): n=r.n; r.quad(a,b,c,d,cell=cell,**k); pap.setdefault(g,[]).append((n,r.n))
cs=[r.cell(tanzaku(t,y,i)) for i,(t,y) in enumerate(MENU)]; PI_=.113; ZH=.336
for i in range(44): # two touching rows on the wall, first strip on the right as it is read
    y=3.2+i%22*PI_+hr.normal()*.002; z=1.985-(i//22)*(ZH+.012)+hr.normal()*.003; t=np.tan(np.radians(hr.uniform(-1.3,1.3))); o=hr.uniform(.008,.015); w_=PI_*.985
    note('w',(X1-o,y+w_+t*ZH,z),(X1-o,y+t*ZH,z),(X1-.003-i%2*.0016,y,z+ZH),(X1-.003-i%2*.0016,y+w_,z+ZH),cs[i])
RX=X0+.76; r.box(RX-.012,RX+.006,3.46,6.74,2.265,2.29,'oak',(230,220,215),faces='XYyzZ')
for i in range(28): # the row on the rail in front of the hood
    y=6.7-(i+1)*PI_-(i//14)*.03+hr.normal()*.002; t=np.tan(np.radians(hr.uniform(-1.3,1.3))); z=2.272-ZH+hr.normal()*.003; o=hr.uniform(.004,.016); w_=PI_*.985
    note('k',(RX+.008+o,y-t*ZH,z),(RX+.008+o,y+w_-t*ZH,z),(RX+.008+i%2*.0016,y+w_,z+ZH),(RX+.008+i%2*.0016,y,z+ZH),cs[(i*13+5)%44])
sign(r,(X1,6.35),(X1,6.95),1.15,1.75 if 0 else 1.98,r.scell('41',1),.012)
bp=r.cell(pic(420,600,'#f3c21c',[('r',0,0,420,120,'#8c1a1a'),('t','生ビール',210,62,72,'#fff',K,'mm'),('i',mugfront(170,360),110,152,255,360),('t','中ジョッキ 480円',210,560,40,'#5a1010',K,'mm',400)])); sign(r,(X1,7.2),(X1,7.7),1.3,2.0,bp,.008)
def sheet(y,z,w_,h,cell,deg=0.,o=.006):
    c,q=np.cos(np.radians(deg)),np.sin(np.radians(deg)); f=lambda a,b,d:(X1-d,y-(a*c-b*q),z+a*q+b*c); note('n',f(-w_/2,-h/2,o+.005),f(w_/2,-h/2,o+.005),f(w_/2,h/2,o),f(-w_/2,h/2,o),cell)
pn=[r.cell(p) for p in (daily(),sakes(),calendar(),notice(('二十歳未満の方への','酒類の提供は','いたしません'),240,150,'#fbf8ee','#1d1816','m'),notice(('お会計は','お席で','どうぞ'),150,200,'#f8e9a8','#a01c14','b',line='#a01c14'))]
for q in ((2.3,1.33,.21,.336,pn[1],1.5),(2.72,1.4,.15,.2,pn[4],-2.),(3.33,1.34,.25,.312,pn[0],-1.2),(3.68,1.42,.21,.30,bp,1.8),(4.02,1.3,.24,.15,pn[3],-1.),(4.84,1.36,.21,.284,pn[2],.8),(5.34,1.4,.2,.32,pn[1],-2.2),(5.49,1.28,.15,.2,pn[4],2.4,.012),(5.86,1.35,.27,.337,pn[0],1.6)): sheet(*q)
r.box(X1-.02,X1,7.82,9.2,1.69,1.745,'oak',(230,222,218),faces='xyYzZ')
for y in (8.07,8.51,8.95): # coat hangers on hooks
    x=X1-.045; r.rod((X1-.02,y,1.715),(X1-.06,y,1.725),.006,col=(90,84,78),n=5); r.rod((x,y,1.735),(x,y,1.655),.0025,col=(170,172,172),n=4); z=1.525+hr.uniform(-.004,.004)
    for s_ in (-1,1): r.rod((x,y,1.66),(x,y+s_*.205,z+.045),.0085,col=(206,168,118),g=.3,n=5)
    r.rod((x,y-.2,z+.045),(x,y+.2,z+.045),.006,col=(206,168,118),g=.3,n=5)
def ac(x,y):
    r.box(x-.42,x+.42,y-.42,y+.42,H-.035,H,'',(226,222,210),faces='xXyYz'); gr=r.cell(grille())
    for sx,sy,qx,qy in ((-1,-1,1,-1),(1,-1,1,1),(1,1,-1,1),(-1,1,-1,-1)): r.quad((x+sx*.36,y+sy*.36,H-.037),(x+sx*.3,y+sy*.3,H-.037),(x+qx*.3,y+qy*.3,H-.037),(x+qx*.36,y+qy*.36,H-.037),'',(74,72,68),flip=True)
    r.quad((x-.24,y+.24,H-.037),(x+.24,y+.24,H-.037),(x+.24,y-.24,H-.037),(x-.24,y-.24,H-.037),cell=gr)
ac(3.0,6.3)
r.put('12','clock',2.4,Y1-.03,2.15,rot=0); 
tv=r.cell(S('41').pic().crop([S('41').J['cells'][0][k%2]+v for k,v in enumerate((337,140,1023,530))]).resize((480,272),Image.LANCZOS)); r.box(3.62,4.4,Y1-.12,Y1-.06,1.7,2.16,'',(22,22,24)); r.quad((3.64,Y1-.122,1.72),(4.38,Y1-.122,1.72),(4.38,Y1-.122,2.14),(3.64,Y1-.122,2.14),cell=tv,em=.8)
# paper lanterns over the counter
lt=[r.cell(lantern(t)) for t in ('大衆','酒場')]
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
r.box(X0,X0+.62,8.4,9.3,0,.9,'steel',(255,255,255),.35,faces='XyYZ'); 
# till at the end of the counter
reg=Fix('34',(6.28,7.25,5.95,6.62,.86,1.7),drop=lambda t,n,m:(t[:,:,2].max(1)<.93),o=(6.75,6.28)); r.use(reg,cx+.16,8.0,1,.12) if 0 else None
r.box(cx+.02,cx+.4,7.95,8.17,1.02,1.12,'',(48,46,44)); r.box(cx+.06,cx+.36,8.02,8.1,1.12,1.3,'',(56,54,52)); r.quad((cx+.35,8.018,1.14),(cx+.08,8.018,1.14),(cx+.08,8.018,1.28),(cx+.35,8.018,1.28),'',(120,196,150),em=.25) if 0 else None
# beer crates, umbrella stand, mat, lucky cat
cr=[r.cell(crate(k)) for k in (0,1)]; cp=r.cell(caps())
for x,y,z,k,top in ((3.98,8.6,0,0,0),(3.99,8.605,.302,0,1),(3.98,9.05,0,1,1)):
    u,w_,h=x+.44,y+.4,z+.3; r.quad((x,w_,z),(x,y,z),(x,y,h),(x,w_,h),cell=cr[k],g=.3); r.quad((x,y,z),(u,y,z),(u,y,h),(x,y,h),cell=cr[k],g=.3); r.quad((u,w_,z),(x,w_,z),(x,w_,h),(u,w_,h),cell=cr[k],g=.3)
    if top:
        e=.016; c=((214,164,44),(166,42,38))[k]; r.quad((x+e,y+e,h-.03),(u-e,y+e,h-.03),(u-e,w_-e,h-.03),(x+e,w_-e,h-.03),cell=cp,step=.5)
        for p,q in (((x,y),(u,y+e)),((x,w_-e),(u,w_)),((x,y+e),(x+e,w_-e)),((u-e,y+e),(u,w_-e))): r.quad((*p,h),(q[0],p[1],h),(*q,h),(p[0],q[1],h),'',c,.3,step=.5)
        for a_,b_ in (((x+e,w_-e),(u-e,w_-e)),((u-e,w_-e),(u-e,y+e)),((x+e,y+e),(x+e,w_-e))): r.quad((*a_,h-.03),(*b_,h-.03),(*b_,h),(*a_,h),'',c,step=.5)
r.cyl(3.0,1.85,.12,0,.5,col=(70,64,60),g=.4); 
for i in range(3): r.rod((3.0+.04*i-.04,1.85,.05),(3.0+.05*i-.06,1.86,.82),.016,col=((40,50,80),(120,30,30),(50,50,52))[i])
r.quad((dx0-.05,1.7,.006),(dx1+.05,1.7,.006),(dx1+.05,2.25,.006),(dx0-.05,2.25,.006),'mat',(200,190,180)); r.put('12','ext',X1-.2,Y1-.35,0)
for x,y in ((1.3,3.9),(1.3,5.2),(1.3,6.5),(1.3,7.7),(3.0,2.3),(3.1,3.9),(3.1,5.5),(3.1,7.1),(3.1,8.7),(4.1,2.75),(4.1,4.5),(4.1,6.25),(1.0,2.5)): spot(r,x,y,H,.055,(255,206,150))
strip(r,1.12,1.72,4.0,4.1,H,(255,240,220),em=.5); strip(r,1.12,1.72,6.6,6.7,H,(255,240,220),em=.5)
n_=r.n; r.box(X0,X0+.75,3.45,6.75,2.02,2.5,'steel',(255,255,255),.29,faces='XyYz',step=.24); r.shell.append((n_,r.n))
for p,q in [((X0,Y0),(dx0,Y0)),((dx0,Y0),(dx0,1.4)),((dx1,1.4),(dx1,Y0)),((dx1,Y0),(X1,Y0)),((X1,Y0),(X1,Y1)),((X1,Y1),(X0,Y1)),((X0,Y1),(X0,Y0))]: r.wall(*p,*q)
for b in [(cx-.32,cx+.46,cy-.37,cyE,0,1.2),(X0,cx,cy-.37,cy+.15,0,1.2),(X0,cx+.1,8.25,8.35,0,2.0),(.3,1.95,Y1-.8,Y1,0,2.0),(3.96,X1,8.55,9.5,0,.6)]+[(3.86,X1,y-.3,y+.3,0,.72) for y in (2.75,4.5,6.25)]+[(4.0,4.28,y+s*.52-.14,y+s*.52+.14,0,.46) for y in (2.75,4.5,6.25) for s in (-1,1)]+[(x-.15,x+.15,y-.15,y+.15,0,.46) for x,y in sts]: r.block(*map(float,b))
def light(fin):
    r.probes=[(1.18,5.4),(4.14,3.98),(4.14,5.02),(2.4,6.0)]; r.fill=.05; r.gain=4.; r.bake(rays=256 if fin else 49,bounces=4,lamp=62.)
    # papers side by side share their light; the wall behind them gets the light of the papers, not their contact shadow
    V=np.concatenate(r.V); P=V['P']; near=lambda A,B,s:(lambda W:W/W.sum(1)[:,None])(np.exp(-((A[:,None,1:]-B[None,:,1:])**2/np.array(s)**2).sum(2))+1e-12)
    N=V['N']; wall_=(np.abs(P[:,0]-X1)<1e-4)&(V['m']==r.lay.index('plaster'))
    for g,L in pap.items():
        i=np.concatenate([np.arange(a,b) for a,b in L]); 
        if g!='n': r.Lv[i]=.25*r.Lv[i]+.75*near(P[i],P[i],(.16,.06))@r.Lv[i]
        if g=='k': continue
        hid=np.zeros(len(P),bool); w=np.where(wall_)[0]
        for a,b in L: q=P[a:b]; hid[w[((P[w,1:]>q[:,1:].min(0)-.02)&(P[w,1:]<q[:,1:].max(0)+.02)).all(1)]]=True
        h=np.where(hid)[0]; r.Lv[h]=near(P[h],P[i],(.12,.12))@r.Lv[i]
    # a corner point of the big surfaces that happens to lie under a mug or an air conditioner must not darken the whole square round it
    F=np.array(foot); hid=(np.hypot(P[:,None,0]-F[None,:,0],P[:,None,1]-F[None,:,1])<F[None,:,2]+.03).any(1); oak=V['m']==r.lay.index('oak'); up=N[:,2]>.9
    for on,hd,k in [(oak&up&(np.abs(P[:,2]-z)<1e-4)&(P[:,0]>x),hid,.86) for z,x in ((1.02,cx-.02),(.72,3.8))]+[(oak&(N[:,0]>.9)&(np.abs(P[:,0]-cx+.02)<1e-4),hid,.86),(np.abs(P[:,2]-H)<1e-4,(np.abs(P[:,0]-3.)<.43)&(np.abs(P[:,1]-6.3)<.43),.95)]:
        h,q=np.where(on&hd)[0],np.where(on&~hd)[0]
        if len(h): D=((P[h][:,None]-P[q][None])**2).sum(2); W=np.exp(-D/.22**2)+1e-12; r.Lv[h]=np.maximum(r.Lv[h],k*(W/W.sum(1)[:,None])@r.Lv[q])
    for a,b in sauce: r.Lv[a:a+24]=r.Lv[b:b+13].mean(0)*np.repeat([.75,1.],12)[:,None]
    T=np.concatenate(r.I); T=T[(up&oak)[T[:,0]]]; own=np.zeros(len(P),bool); [own.__setitem__(slice(a,b),True) for a,b,_,_ in shad]; T=T[~own[T[:,0]]]
    for a,b,n,z in shad:
        q=T[np.abs(P[T[:,0],2]-z)<1e-4]; A,B_,C=[P[q[:,k],:2] for k in range(3)]; d=(B_[:,0]-A[:,0])*(C[:,1]-A[:,1])-(C[:,0]-A[:,0])*(B_[:,1]-A[:,1])
        for k in range(a,b):
            p=P[k,:2]; u=((p[0]-A[:,0])*(C[:,1]-A[:,1])-(C[:,0]-A[:,0])*(p[1]-A[:,1]))/d; w=((B_[:,0]-A[:,0])*(p[1]-A[:,1])-(p[0]-A[:,0])*(B_[:,1]-A[:,1]))/d; j=np.argmax(np.minimum(np.minimum(u,w),1-u-w)); r.Lv[k]=(np.array([1-u[j]-w[j],u[j],w[j]])@r.Lv[q[j]])*(.22 if k<a+n else 1.)
if __name__=='__main__':
    fin=len(sys.argv)>1; light(fin)
    shots(r,[((2.9,1.9,1.55),88,-6),((3.3,8.9,1.55),248,-8),((3.2,5.2,1.55),190,-10),((2.8,3.2,1.5),45,-3)],'b27.png')
    V=np.concatenate(r.V); k=(V['N'][:,2]>.9)&(np.abs(V['P'][:,2]-1.02)<1e-4)&(V['P'][:,0]>1.7)&(V['P'][:,0]<2.1)&(V['P'][:,1]>3.4)&(V['P'][:,1]<8.); tab=[round(float(v),3) for v in np.median(r.Lv[k],0)]; print('light on the counter',tab) # for the dish and glass that are served
    if fin: r.write('o27',[[float(dx0),1.5],[float(dx1),1.5]],[0,1],[1,0],[2.9,4.8,1.5],extra={'tab':tab,'mug':mug,'menu':[['生ビール',480,'beer'],['焼鳥五本盛',880,'dish',food[3]],['ソース焼そば',580,'dish',food[2]]]})
