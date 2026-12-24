import sys
from parts import *
from prev import shots
from PIL import ImageFilter, ImageColor
FL=1.2; H=2.92; X0,X1,Y0,Y1=8.0,23.2,.36,12.5; E0,E1=16.45,20.05; W0,W1=8.2,13.85
poly=[(X0,Y0),(X1,Y0),(X1,Y1),(X0,Y1)]
shopsurf() # white ceiling boards, 0.91 x 0.455 m
def grain():
    """floor of this shop: fine grey stone grain like the small Maruetsu shops, hardly any joints; same mean colour as before (1.2 m = 512 px)"""
    s=S('34'); M=s.surf.copy(); g=np.random.default_rng(11); m0=M[:512].reshape(-1,3).mean(0); n=512
    def wn(k): c=g.normal(size=(k,k)); a=np.asarray(Image.fromarray(np.tile(c,(3,3)).astype('f4')).resize((3*n,3*n),3))[n:2*n,n:2*n]; return a/a.std()
    v=1+.010*wn(7)+.012*wn(24)+.020*wn(90)+.022*wn(256)+.018*g.normal(size=(n,n)); c=np.repeat(v[...,None],3,2); Y,X=np.mgrid[0:n,0:n]
    def chips(k,r0,r1,f0,f1,tint=(1,1,1)):
        for x,y,r_,e,a,f in zip(g.uniform(0,n,k),g.uniform(0,n,k),g.uniform(r0,r1,k),g.uniform(.45,1,k),g.uniform(0,3.15,k),g.uniform(f0,f1,k)):
            q=int(r_)+2; ix_,iy=np.arange(int(x)-q,int(x)+q+1),np.arange(int(y)-q,int(y)+q+1); U,V=np.meshgrid(ix_-x,iy-y); d=np.hypot(U*np.cos(a)+V*np.sin(a),(V*np.cos(a)-U*np.sin(a))/e); w=np.clip(r_+.5-d,0,1)[...,None]; I=np.ix_(iy%n,ix_%n); c[I]=c[I]*(1-w)+w*f*np.array(tint)
    chips(2600,.5,1.1,.72,.92); chips(1000,.5,1.2,1.05,1.16); chips(420,1.1,2.1,.58,.84,(1.,1.,.99)); chips(150,1.1,2.0,1.06,1.2,(1.,.985,.96))
    for i in (0,256): c[i]*=.955; c[:,i]*=.955
    c*=m0/c.reshape(-1,3).mean(0); M[:512]=np.clip(c,0,255); s.surf=M
grain()
r=Room('36','market',poly,H,(-181.42,184.75),ex=(-.2386,.9711),ey=(.9711,.2386),floor=FL,seed=36); r.sky=.45; rn=np.random.default_rng(36)
bad=lambda t,n,m:((t[:,:,2]<.004).all(1)&(n[:,2]>.9))|((t[:,:,2]>2.6).all(1))
F=lambda b,extra=None,**k:Fix('34',b,drop=(lambda t,n,m:bad(t,n,m)|extra(t,n,m)) if extra else bad,**k)
wall_=(238,238,232); GR=(26,104,70); CR=(246,240,222)
slab(r,poly,0,'terrazzo',g=.6,scale=1.2); slab(r,poly,H,'panel',up=False,g=.05,scale=1.82)
hw=[(E0-X0,E1-X0,0,2.0),(W0-X0,W1-X0,1.16,1.96)]
wallq(r,(X0,Y0),(X1,Y0),0,H,'',wall_,hw); slot(r,(X0,Y0),(X1,Y0),hw[0],.2,'',(120,124,122),sill=False); slot(r,(X0,Y0),(X1,Y0),hw[1],.19,'',(224,226,224))
for a,b in zip(poly[1:],poly[2:]+poly[:1]): wallq(r,a,b,0,H,'',wall_); skirt(r,a,b,.09,GR)
skirt(r,poly[0],poly[1],.09,GR,holes=[(E0-X0,E1-X0)]); r.quad((E0,.16,0),(E1,.16,0),(E1,Y0,0),(E0,Y0,0),'terrazzo',g=.6,scale=1.2)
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
pn=np.random.default_rng(36)
def noise(w,h,s,k=1.):
    a=Image.fromarray((pn.random((max(2,h//s+2),max(2,w//s+2)))*255).astype('u1')).resize((w,h),Image.BICUBIC); return (np.asarray(a)/255.-.5)*k
TRAY=dict(beef=(34,34,38),tuna=(34,34,38),sake=(34,34,38),chick=(226,138,98),belly=(226,138,98),salmon=(84,96,160),mack=(84,96,160),shrimp=(84,96,160),pork=(243,243,240),mince=(243,243,240),squid=(243,243,240))
def meat(kind):
    """fresh goods under film, 256 x 192 with the rim of the tray in its own colour"""
    w,h=240,176; yy,xx=np.mgrid[0:h,0:w]/1.; t=np.array(TRAY[kind],float); o=np.empty((h,w,3)); o[:]=t*.93; A=lambda *c:np.array(c,float); n1,n2,n3=noise(w,h,30,2.),noise(w,h,9,2.),noise(w,h,3,2.)
    def lay(m,c,a=1.): a=np.broadcast_to(np.asarray(a*m,float)[...,None] if np.ndim(a*m)==2 else a*m,(h,w,1)); o[:]=o*(1-a)+c*a
    def slab_(m,e,sh=.5): # soft shadow under the lower edge of a piece, light on its upper edge
        o[m]*=(1-sh*np.clip((e-.72)/.28,0,1)**1.5)[m][:,None]; o[m]+=(16*np.clip((-e-.55)/.3,0,1)*np.clip((1.05+e)/.2,0,1))[m][:,None]
    ani=lambda sx,sy:np.asarray(Image.fromarray((pn.random((h//sy+3,w//sx+3))*255).astype('u1')).resize((w,h),Image.BICUBIC))/127.5-1.
    if kind in ('beef','pork','belly'):
        n=5 if kind=='belly' else 4; base=dict(beef=(178,48,52),pork=(228,152,148),belly=(226,138,136))[kind]; fat=A(246,226,216)
        for i in range(n):
            cy=(i+.5)*h/n; sh=h/n*.62; wob=5*np.sin(xx/37+i*2.1)+4*n1; e=(yy-cy-wob)/sh; m=(np.abs(e)<=1)&(np.abs(xx-w/2+6*n2)<w/2-5); c=A(*base)*(1+.10*n1+.10*n2+.05*n3)[...,None]*(1+.05*np.sin(i*2.4)); lay(m,c)
            if kind=='belly': 
                for k,(p,q) in enumerate(((-.62,.16),(-.12,.14),(.42,.2))): lay(m,fat*(1+.03*n3[...,None]),np.clip((q-np.abs(e-p-.16*n1))/.07,0,1)*.9)
            else:
                q=ani(34,5)+.55*ani(15,3)+.35*n2; lay(m&(np.abs(e)<.86),fat,np.clip((q-(.62 if kind=='beef' else .85))/.45,0,1)*(.72 if kind=='beef' else .6)); lay(m,fat*(1+.03*n3[...,None]),np.clip((-e-.70+.12*n1)/.06,0,1)*.95)
            slab_(m,e)
    if kind=='chick':
        for i,(cx,cy,rx,ry) in enumerate(((62,58,64,56),(172,50,66,50),(66,128,66,52),(178,124,64,56))):
            e=np.hypot((xx-cx)/rx,(yy-cy)/ry)+.16*n1+.05*n2; m=e<=1; lay(m,A(238,190,172)*(1+.09*n1+.07*n2+.03*n3)[...,None]); lay(m,A(250,226,184),np.clip(n1*1.5-.12,0,1)*.8); lay(m,A(214,132,122),np.clip(-n1*1.5-.25,0,1)*.6); s=np.clip((e-.7)/.3,0,1); o[m]*=(1-.34*s**2)[m][:,None]; g=np.exp(-(((xx-cx+rx*.3)/16)**2+((yy-cy+ry*.35)/9)**2)); o+=(g*30*m)[...,None]
    if kind=='mince':
        a=np.arctan2(1.,.35); u=xx*.94+yy*.33+9*n1; v=yy*.94-xx*.33+9*np.roll(n1,40,1); s=np.sin(v/2.05+2.2*np.sin(u/16)); c=A(196,66,62)*(1+.10*n1)[...,None]; lay(np.ones((h,w),bool),c); o*=(1+.24*s+.14*n3)[...,None]; k=np.sin(u/3.1+v/6.7+3*n2); lay(np.ones((h,w),bool),A(246,206,196),np.clip((k-.72)/.2,0,1)*.7); e=np.maximum(np.abs(xx-w/2)/(w/2),np.abs(yy-h/2)/(h/2)); lay(e>.965+.02*n2,t*.9)
    if kind in ('salmon','sake'):
        n=3; 
        for i in range(n):
            cy=(i+.5)*h/n; e=(yy-cy-3*np.sin(xx/60+i))/(h/n/2*.93); x_=(xx-w/2)/(w/2); m=(np.abs(e)<=1-.18*np.clip(x_,0,1)**3)&(np.abs(x_)<.965+.02*n2); c=A(238,120,72)*(1+.06*n1+.04*n3)[...,None]; lay(m,c); v=((xx+30*np.abs(e+.1)**1.4+5*n1)%19)/19; lay(m,A(252,206,176),np.clip((.16-np.abs(v-.5))/.12,0,1)*.8); lay(m,A(248,224,206),np.clip((e-.80)/.07,0,1)*.85) if kind=='salmon' else None
            if kind=='salmon': lay(m,A(112,118,122),np.clip((-e-.87)/.05,0,1))
            slab_(m,e,.35)
    if kind=='tuna':
        for i in range(8):
            x0=(i+.5)*w/8; e=(xx-x0-6*np.sin(yy/60)-yy*.06+5)/(w/16*1.06); m=(np.abs(e)<=1)&(np.abs(yy-h/2)<h/2-12+4*n2); lay(m,A(176,34,46)*(1+.09*n1+.04*n3)[...,None]*(1+.05*np.sin(i*3))); v=((xx-x0+yy*.5+4*n1)%14)/14; lay(m,A(214,96,100),np.clip((.1-np.abs(v-.5))/.1,0,1)*.5); o[m]*=(1-.42*np.clip((e-.62)/.38,0,1)**1.4)[m][:,None]; o[m]+=(22*np.clip((-e-.5)/.3,0,1))[m][:,None]
    if kind=='mack':
        for i in range(2):
            cy=(i+.5)*h/2; x_=(xx-w/2)/(w/2); e=(yy-cy-5*np.sin(xx/70+i*3))/(h/4*.95); hw=np.sqrt(np.clip(1-np.abs(x_*1.0)**3.2,0,1))*(1-.22*np.clip(x_,0,1)); m=np.abs(e)<=hw; f=np.clip((e/np.maximum(hw,.01)+.15)*1.7,0,1)[...,None]; lay(m,((1-f)*A(66,96,108)+f*A(222,226,226))*(1+.05*n1+.03*n3)[...,None]); s=np.sin(xx/6.2+2.6*np.sin(yy/6+i)+2*n1); lay(m&(e<-.05*hw),A(24,40,50),np.clip((s-.25)/.35,0,1)*.85); lay(m,A(206,186,150),np.exp(-((e-.02)/.06)**2)*.5); q=np.abs(e)/np.maximum(hw,.01); o[m]*=(1-.35*np.clip((q-.8)/.2,0,1))[m][:,None]
    if kind=='shrimp':
        for i in range(14):
            r_,c_=divmod(i,7); cx=(c_+.55)*w/7.2+(r_*8-4); cy=(r_+.5)*h/2; dx,dy=xx-cx+2,yy-cy-2; a=np.arctan2(dy,dx+26); R_=np.hypot(dx+26,dy*.86); th=14*(1-.45*np.clip((a+.9)/2.2,0,1)); e=(R_-33)/th; m=(np.abs(e)<=1)&(np.abs(a)<1.18); o[(np.abs(e-.25)<=1.06)&(np.abs(a)<1.2)]*=.72; lay(m,A(214,188,176)*(1+.06*n2+.04*n3)[...,None]); lay(m,A(232,138,108),np.clip(np.sin(a*13.+.8*e)*2-.4,0,1)*.6); lay(m,A(158,112,104),np.clip((e-.55)/.3,0,1)*.6); o[m]+=(30*np.exp(-((e+.1)/.25)**2))[m][:,None]; o[m]*=(1-.35*np.clip((np.abs(e)-.72)/.28,0,1))[m][:,None]; k=(a>1.02)&(a<1.36)&(np.abs(e)<1.1); lay(k,A(222,92,66),.92)
    if kind=='squid':
        for i in range(3):
            cy=(i+.5)*h/3; x_=(xx-8)/(w*.62); e=(yy-cy-3*np.sin(xx/40+i))/(h/6*.9); hw=np.clip(1.0-.75*np.clip(1-x_*3.2,0,1)**1.4,0,1)*(x_>0)*(x_<1); m=np.abs(e)<=hw; lay(m,A(238,228,226)*(1+.03*n1)[...,None]); lay(m,A(150,78,84),np.clip((n3*1.2+n2*.9-.35)*2,0,1)*.6*(1-.5*np.abs(e))); o[m]*=(1-.3*np.clip((np.abs(e)/np.maximum(hw,.01)-.75)/.25,0,1))[m][:,None]
            for j in range(5): p=cy+(j-2)*8*(1+.25*np.clip((xx-150)/60,0,1))+4*np.sin(xx/11+j*2); m2=(np.abs(yy-p)<3.4)&(xx>w*.60)&(xx<w*.93-6*abs(j-2)); lay(m2,A(226,196,194)*(1-.12*(np.abs(yy-p)/3.4)**2)[...,None])
    # film: thin pale streaks of light
    f=np.exp(-((yy-xx*.34-18-9*n1)/5)**2)*np.clip(1.2-np.abs(xx-60)/60,0,1)+.7*np.exp(-((yy-xx*.30-6-9*n1)/2.2)**2)*np.clip(1.1-np.abs(xx-150)/50,0,1); o+=(f*30)[...,None]
    im=Image.fromarray(np.clip(o,0,255).astype('u1')).filter(ImageFilter.GaussianBlur(.6)); rim=Image.new('RGB',(256,192),TRAY[kind]); rim.paste(im,(8,8)); return rim
def label(im,name,yen,no=0):
    b=[]; x=6; g=np.random.default_rng(yen+len(name)*7+no)
    while x<44: q=int(g.integers(1,3)); b.append(('r',x,33,x+q,58,'#1a1a1c')); x+=q+int(g.integers(1,3))
    d=pic(108,70,'#fdfdfb',[('t',name,54,11,16,'#111',B,'mm',100),('l',5,21,103,21,'#9a9a98',.7),('t','要冷蔵',5,27,8,'#444',M_,'lm'),('t','100g当り%d円'%(yen*10//21+4),103,27,8,'#444',M_,'rm')]+b+[('t',str(yen),92,48,27,'#111',K,'rm',46),('t','円',103,53,10,'#111',B,'rm'),('t','保存方法は表示の通り',5,64,6.5,'#666',M_,'lm')]); im=im.copy(); im.paste(d,(140,112)); return im
FRESH=[('b1','beef','国産牛 切り落し',598),('b2','pork','豚ロース 生姜焼用',398),('b3','chick','若どり もも肉',298),('b4','mince','合挽き肉',358),('b5','belly','豚バラ うす切り',428),('b6','beef','牛 肩ロース',698),('f1','salmon','生銀鮭 切身',398),('f2','tuna','まぐろ 刺身',598),('f3','mack','塩さば',298),('f4','shrimp','バナメイえび',398),('f5','squid','するめいか',278),('f6','sake','サーモン 刺身',498)]
T={n:r.cell(label(meat(k),a,y)) for n,k,a,y in FRESH}; TC={n:TRAY[k] for n,k,_,_ in FRESH}
# ---- shapes for loose fruit and vegetables
def ball(nu=10,nv=6,f=lambda t:np.sin(t),zf=lambda t:-np.cos(t)):
    P,N=[],[]
    for j in range(nv+1):
        t=np.pi*j/nv; r_,z=f(t),zf(t); r2,z2=f(t+.01),zf(t+.01); r1,z1=f(t-.01),zf(t-.01); dr,dz=r2-r1,z2-z1
        for i in range(nu+1): a=2*np.pi*i/nu; P.append([r_*np.cos(a)*.5,r_*np.sin(a)*.5,(z+1)/2]); n=np.array([dz*np.cos(a),dz*np.sin(a),-dr]); N.append(n/(np.linalg.norm(n)+1e-9))
    k=nu+1; Q=[[j*k+i,j*k+i+1,(j+1)*k+i+1,(j+1)*k+i] for j in range(nv) for i in range(nu)]; T_=[[a,b,c] for a,b,c,d in Q[nu:]]+[[a,c,d] for a,b,c,d in Q[:-nu]]; return np.array(P),np.array(N),np.array(T_)
r.body('ball',*ball(),gloss=.45); r.body('onion',*ball(10,6,lambda t:np.sin(t)*(1 if t<2 else 1-.35*(t-2)),lambda t:-np.cos(t)*(1.0)),gloss=.4)
r.body('root',*ball(8,6,lambda t:max(np.sin(t*.5),0)**.6*(1 if t<2.9 else .55),lambda t:-np.cos(t)),gloss=.3); r.body('long',*ball(8,6,lambda t:min(1,abs(np.sin(t))*2.2) if 0<t<np.pi else 0,lambda t:-np.cos(t)),gloss=.4)
def leaves(S_=256):
    """head of cabbage from above, spread out flat (middle = top of the head, rim = underside); pale, the goods colour tints it"""
    U=4; n=S_*U; g=np.random.default_rng(12); L=Image.new('L',(n,n),128); c0=n/2
    def leaf(ang,tip,wd,base,seed):
        d=ImageDraw.Draw(L); ca,sa=np.cos(ang),np.sin(ang); P=lambda s,t:(c0+(ca*s-sa*t)*n/2,c0+(sa*s+ca*t)*n/2) # s along the rib from the middle outwards, t across
        q=np.linspace(-1,1,61); edge=lambda k:[(tip+(1.15-tip)*np.abs(v)**2.6*1.0+.02*np.sin(v*23+seed)+.014*np.sin(v*51+seed*2),v*wd*k*(1+.02*np.sin(v*31+seed))) for v in q]; E=edge(1)
        sh=Image.new('L',(n,n),0); ImageDraw.Draw(sh).polygon([P(s-.03,t*1.02) for s,t in E]+[P(1.5,wd),P(1.5,-wd)],fill=150); sh=sh.filter(ImageFilter.GaussianBlur(U*4)); L.paste(Image.new('L',(n,n),int(base*.55)),(0,0),sh); d.polygon([P(s,t) for s,t in E]+[P(1.5,wd),P(1.5,-wd)],fill=base); d.line([P(s+.004,t) for s,t in E],fill=min(255,base+34),width=int(U*1.6),joint='curve')
        rib=min(255,base+80)
        def vein(s0,t0,a,l,w,dep):
            pts=[]; s,t=s0,t0
            for i in range(12): pts.append((P(s,t),w*(1-i/13))); s-=np.cos(a)*l/11; t+=np.sin(a)*l/11; a*=.955
            for (p,w0),(q_,_) in zip(pts,pts[1:]): d.line([p,q_],fill=int(base+(rib-base)*(.95 if dep==0 else .7 if dep==1 else .42)),width=max(1,int(w0*U)))
            if dep<2:
                m=6 if dep==0 else 4
                for i in range(m):
                    for sg in (-1,1): j=int(1+i*(10/m)); (x,y),_=pts[j]; f=i/m; vs=s0-np.cos(a)*l*j/11; vt=t0+(np.sin(a)*l*j/11); vein(vs,vt,(sg*(.62+.25*g.random())+a),l*(.62-.42*f*.8)*(.8 if dep==0 else .5),w*.42,dep+1)
        vein(1.12,0,0.,1.12-tip-.05,4.2,0)
    for i,(a,tip,wd,b) in enumerate(((.4,.36,.80,166),(1.7,.34,.82,172),(3.0,.36,.80,166),(4.3,.32,.84,174),(5.5,.36,.80,168),(3.3,.10,.80,188),(5.0,-.02,.88,192),(1.9,.06,.8,184),(.95,-.30,.80,206))): leaf(a,tip,wd,b,i*1.7)
    a=np.asarray(L.filter(ImageFilter.GaussianBlur(U*.35)).resize((S_,S_),Image.LANCZOS)).astype(float); h=np.asarray(Image.fromarray((g.random((26,26))*255).astype('u1')).resize((S_,S_),Image.BICUBIC))/255.-.5; a*=1+.10*h; o=np.stack([a*1.0,a*1.02,a*.98],2); w=np.clip((a-222)/30,0,1)[...,None]; o=o*(1-w)+np.array([250,255,244])*w; return Image.fromarray(np.clip(o,0,255).astype('u1'))
def globe(nu,nv,rad,flat=1.):
    """round body with uneven outline rad(theta, phi); normals from the finished shape"""
    P=[]; E_=lambda t,p:np.array([rad(t,p)*np.sin(t)*np.cos(p)*.5,rad(t,p)*np.sin(t)*np.sin(p)*.5,-rad(t,p)*np.cos(t)*.5]); N=[]; Q=[]
    for j in range(nv+1):
        for i in range(nu): t,p=np.pi*j/nv,2*np.pi*i/nu; P.append(E_(t,p)); q=np.cross(E_(t,p+.02)-E_(t,p-.02),E_(t+.02,p)-E_(t-.02,p)) if 0<j<nv else np.array([0,0,-1. if j==0 else 1.]); N.append(q/(np.linalg.norm(q)+1e-12))
    P,N=np.array(P),np.array(N); k=lambda j,i:j*nu+i%nu
    for j in range(nv):
        for i in range(nu): Q+=([[k(j,i),k(j,i+1),k(j+1,i+1)]] if j>0 else [])+([[k(j,i),k(j+1,i+1),k(j+1,i)]] if j<nv-1 else [])
    P[:,2]-=P[:,2].min(); P[:,2]/=P[:,2].max(); return P,N,np.array(Q)
def headbody(name,P,N,T,cell,gloss):
    """like r.body, with a picture laid over it from above. One corner that no triangle uses is marked as print, so that the game still looks up the name and price of the record"""
    v=np.zeros(len(P)+1,SH); v['p'][:-1]=P; v['p'][-1]=(0,0,.5); v['n'][:-1]=np.clip(np.round(N*127),-127,127); v['k'][:-1]=3; q=P-[0,0,.5]; th=np.arctan2(np.hypot(q[:,0],q[:,1]),q[:,2]); ro=np.minimum(th/2.5,1)*.5; ph=np.arctan2(q[:,1],q[:,0]); v['t'][:-1,0]=.5+ro*np.cos(ph); v['t'][:-1,1]=.5+ro*np.sin(ph); ce=np.full(len(v),cell); ce[-1]=-1
    r.smesh[('own',name)]=len(r.shapes); r.shapes.append([name,gloss,(v,np.asarray(T,int),ce)])
LEAF=r.cell(leaves()); headbody('cabbage',*globe(12,7,lambda t,p:1+.030*np.sin(3*p+1.2*t)+.022*np.sin(5*p-2*t)+.012*np.sin(7*p)),LEAF,.3); r.body('pumpkin',*globe(20,6,lambda t,p:(1-.13*(1-np.abs(np.cos(5*p)))*np.sin(t)**.7)*(1-.20*np.exp(-((np.pi-t)/.40)**2))),gloss=.35)
def lay(name,x,y,z,rot,L,D,col,pc=False): r.set(name,x,y,z,rot+np.pi,(D,D,L),col,pc,tilt=-np.pi/2) # lit side and light samples up
jit=lambda c,k=14:tuple(int(np.clip(v+rn.integers(-k,k+1),0,255)) for v in c)
def card(a,b,y,c='#ffe24a'): return r.cell(pic(260,170,c,[('r',0,0,260,46,'#c81e28'),('t',a,130,23,29,'#fff',K,'mm',248),('t',b,14,72,20,'#333',B,'lm'),('t',str(y),150,122,74,'#c81e28',K,'mm',170),('t','円',232,138,28,'#c81e28',K,'mm')]))
def pop(x,y,z,nx,ny,c,w=.2,h=.13):
    """card on a clip, facing (nx,ny), leaning back a little"""
    n=np.array([nx,ny],float); t=np.array([-ny,nx]); x,y=x+n[0]*.032,y+n[1]*.032; a,b=np.array([x,y])-t*w/2,np.array([x,y])+t*w/2; k=n*.03; p=lambda q,z_,e:(*(q-k*e),z_); r.quad(p(a,z,0),p(b,z,0),p(b,z+h,1),p(a,z+h,1),cell=c); r.quad(p(b,z,.1),p(a,z,.1),p(a,z+h,1.1),p(b,z+h,1.1),'',(236,236,232)); r.rod((x-n[0]*.01,y-n[1]*.01,z-.1),(x-n[0]*.01,y-n[1]*.01,z),.004,col=(230,230,230),n=5)
PR=[('りんご','1個',128,'ball',(196,38,40),.085),('みかん','1袋',398,'ball',(240,134,28),.064),('トマト','1個',108,'ball',(214,44,32),.078),('玉ねぎ','1個',48,'onion',(206,146,84),.085),('じゃがいも','1個',58,'ball',(196,164,112),.075),('レモン','1個',98,'onion',(246,212,44),.062),('かぼちゃ','1個',498,'pumpkin',(58,88,48),.19),('キャベツ','1玉',198,'cabbage',(200,243,142),.19),('レタス','1玉',178,'cabbage',(179,240,106),.17),('なし','1個',178,'ball',(206,190,92),.09)]
LG=[('にんじん','1本',58,'root',(232,112,34),.19,.044),('大根','1本',178,'root',(240,240,232),.36,.078),('きゅうり','1本',58,'long',(46,96,42),.2,.034),('なす','1本',68,'root',(56,30,70),.15,.055),('長ねぎ','1束',198,'long',(222,232,204),.5,.026),('さつまいも','1本',148,'long',(146,52,72),.2,.062)]
def crate(x0,x1,y0,y1,z,item,face,slope=0.,col=(240,240,236),fl=None,big=1):
    """open tray full of one kind; face = the side the customer stands on"""
    r.tag=cards[item[0]]; r.names[r.tag]=[item[0],item[2],2 if item[0] in ('りんご','なし','トマト','みかん') else 0]
    fl=fl or tuple(v*.45 for v in item[4]); r.box(x0,x1,y0,y1,z,z+.015,'',fl,faces='Z'); r.box(x0,x1,y0,y0+.012,z,z+.075,'',col); r.box(x0,x1,y1-.012,y1,z,z+.075,'',col); r.box(x0,x0+.012,y0,y1,z,z+.075,'',col,faces='xXZ'); r.box(x1-.012,x1,y0,y1,z,z+.075,'',col,faces='xXZ')
    if len(item)==6:
        n,_,_,s,c,d=item; nx,ny=max(1,int((x1-x0-.03)/d)),max(1,int((y1-y0-.03)/d)); px,py=(x1-x0-.03)/nx,(y1-y0-.03)/ny
        if d<=.15 and nx>3: q_,h_=(1.3,1.15) if min(nx,ny)>4 else (1.,.55); r.quad((x0+.015+px*q_,y0+.015+py*q_,z+.015+d*h_),(x1-.015-px*q_,y0+.015+py*q_,z+.015+d*h_),(x1-.015-px*q_,y1-.015-py*q_,z+.015+d*h_),(x0+.015+px*q_,y1-.015-py*q_,z+.015+d*h_),'',tuple(v*.78 for v in c)) # stands in for the pieces nobody sees
        for l in range(big if d>.15 else 3):
            for i in range(nx-l):
                for j in range(ny-l):
                    if l==2 and rn.random()<.12: continue
                    if l==0 and 0<i<nx-1 and 0<j<ny-1 and nx-l>3 and (big>1 or d<=.15): continue # hidden under the next layer
                    q=d*(1+rn.uniform(-.05,.05)); r.set(s,x0+.015+px*(i+.5+l/2)+rn.uniform(-.004,.004),y0+.015+py*(j+.5+l/2)+rn.uniform(-.004,.004),z+.015+l*d*.72,np.arctan2(face[0],-face[1])+rn.uniform(-.7,.7),(q,q,q*(.88 if s in ('ball','cabbage') else .70 if s=='pumpkin' else 1.05)),jit(c),pc=l==1 and d<=.15 and 0<i<nx-2 and 0<j<ny-2,tilt=rn.uniform(-.25,.25) if s!='onion' or d<.07 else 0)
    else:
        n,_,_,s,c,Ln,d=item; ax=1 if abs(face[1])>.5 else 0; w=(x1-x0) if ax else (y1-y0); k=int((w-.03)/d); m=(y0+y1)/2 if ax else (x0+x1)/2
        for l in range(2 if d>.06 else 3):
            for i in range(k-l):
                u=(x0 if ax else y0)+.015+d*(i+.5+l/2)*(w-.03)/(k*d); e=rn.uniform(-.012,.012); sg=1 if rn.random()<.5 else -1; X_,Y_=(u,m-Ln/2*sg+e) if ax else (m-Ln/2*sg+e,u); rot=(np.pi if sg>0 else 0) if ax else (np.pi/2 if sg>0 else -np.pi/2); lay(s,X_,Y_,z+.015+d*.5+l*d*.86,rot,Ln*(1+rn.uniform(-.06,.06)),d*(1+rn.uniform(-.08,.08)),jit(c,10),pc=l==2)
                if n=='長ねぎ': lay(s,X_+(0 if ax else Ln*.38*sg),Y_+(Ln*.38*sg if ax else 0),z+.017+d*.5+l*d*.86,rot,Ln*.62,d*1.18,jit((70,120,62),12),pc=l==2)
cards={i[0]:card(*i[:3]) for i in PR+LG}
# produce island in the middle of the entrance: two steps on each side, green skirts
ix0,ix1,iy0,iy1=16.95,18.75,3.6,6.6; my=(ix0+ix1)/2
r.box(ix0+.06,ix1-.06,iy0+.06,iy1-.06,0,.1,'',(50,52,52),faces='xXyY'); slats=lambda x0,x1,y0,y1,z0,z1,n,f:([r.box(x0,x1,y0,y1,max(z0,z1-.143*(i+1)+.012),z1-.143*i,'',GR,.3,faces=f) for i in range(n)],r.box(x0+.008,x1-.008,y0+.008,y1-.008,z0,z1-.01,'',(16,34,27),faces=f,step=9)) # boards with dark gaps
slats(ix0,ix1,iy0,iy1,.1,.66,4,'xXyY'); r.box(ix0,ix1,iy0,iy1,.6,.66,'',GR,.3,faces='Z'); r.box(ix0+.45,ix1-.45,iy0+.45,iy1-.45,.66,.9,'',(196,160,112),faces='xXyYZ')
L1=[PR[0],PR[2],PR[1],PR[3],PR[4]]; L2=[PR[9],LG[0],LG[2],PR[5],LG[5]]; dy=(iy1-iy0-.1)/5
for k in range(5):
    y=iy0+.05+dy*k; crate(ix0+.03,ix0+.43,y+.01,y+dy-.01,.66,L1[k],(-1,0)); crate(ix1-.43,ix1-.03,y+.01,y+dy-.01,.66,L2[k],(1,0)); pop(ix0-.01,y+dy/2,.6,-1,0,cards[L1[k][0]]); pop(ix1+.01,y+dy/2,.6,1,0,cards[L2[k][0]])
dz=(iy1-iy0-1.0)/3
for k,it in enumerate([PR[7],PR[6],PR[8]]): y=iy0+.5+dz*k; crate(ix0+.48,ix1-.48,y+.01,y+dz-.01,.9,it,(-1,0),col=(196,160,112),big=2); pop(ix0+.44,y+dz/2,.99,-1,0,cards[it[0]],.18,.12); pop(ix1-.44,y+dz/2,.99,1,0,cards[it[0]],.18,.12)
slats(ix0+.1,ix1-.1,iy0-.38,iy0,0,.5,4,'xXy'); r.box(ix0+.1,ix1-.1,iy0-.38,iy0,.44,.5,'',GR,.3,faces='Z'); crate(ix0+.15,(ix0+ix1)/2-.01,iy0-.36,iy0-.02,.5,PR[5],(0,-1)); crate((ix0+ix1)/2+.01,ix1-.15,iy0-.36,iy0-.02,.5,PR[1],(0,-1)); pop((ix0+ix1)/2-.4,iy0-.4,.46,0,-1,cards['レモン']); pop((ix0+ix1)/2+.4,iy0-.4,.46,0,-1,cards['みかん'])
# price tags: one strip of pictures, one white tag per product
tg=lambda n,y,s: [('r',s[0]+.5,s[1]+.5,s[0]+127.5,s[1]+69.5,'#c4c4c0'),('r',s[0]+1.5,s[1]+1.5,s[0]+126.5,s[1]+68.5,'#fcfcfa'),('t',n,s[0]+6,s[1]+13,15.5,'#1b1b1d',B,'lm',115),('t',str(y),s[0]+110,s[1]+44,37,'#1b1b1d',K,'rm',76),('t','円',s[0]+122,s[1]+54,11.5,'#1b1b1d',B,'rm'),('t',f'税込{int(y*1.08)}円',s[0]+6,s[1]+60,8.5,'#444',M_,'lm')]+[('r',s[0]+6+i*2,s[1]+28,s[0]+7+i*2+(i*7%3==0),s[1]+50,'#26262a') for i in range(17) if (i*i*5+i*3)%7<4]
TN=[(n,a,y) for n,_,a,y in FRESH]+[('curry1','ビーフカレー 中辛',178),('curry2','欧風カレー',328),('sauce','ミートソース',258),('salt','天日塩 500g',168),('nori','焼のり 10枚',398),('wakame','乾燥わかめ',198),('z0','冷凍ギョーザ',228),('z1','冷凍チャーハン',298),('z2','冷凍から揚げ',398),('z3','冷凍うどん',178),('z4','冷凍枝豆',198),('z5','冷凍たこ焼き',278),('v0','ほうれん草',198),('v1','小松菜',158),('v2','もやし',38),('v3','しめじ',128),('v4','ブロッコリー',198),('v5','ニラ',128),('v6','ピーマン',138),('v7','ミニトマト',258),('c106','醤油ラーメン',198),('c107','味噌ラーメン',198),('k48','緑茶 紙パック',108),('k47','野菜一日分',148)]
TI={t[0]:i for i,t in enumerate(TN)}; TAG=r.cell(pic(768,420,'#fcfcfa',[q for i,(_,a,y) in enumerate(TN) for q in tg(a,y,(i%6*128,i//6*70))]))
r.tags=[]
def tag(n,p,u,v,g=.35,w=.1,h=.055):
    """price tag of product n: p = lower left corner, u to its right, v up (unit vectors)"""
    p,u,v=[np.array(q,float) for q in (p,u,v)]; i=TI[n]; c,d=i%6,i//6; r.tags.append(r.n); r.quad(p,p+u*w,p+u*w+v*h,p+v*h,g=g,cell=TAG,uv=((c+.004)/6,(d+.006)/6,(c+.996)/6,(d+.994)/6))
qn=np.random.default_rng(7) # own dice, so that nothing else in the shop moves
def stack(x,y,z,own,col,h,rot=0.,low=False,lean=.17,sz=(.2,.15,.032)):
    """h trays on top of each other, tipped towards the customer (rot as for r.put); low = the trays below the top one only on computers"""
    f=np.array([np.sin(rot),-np.cos(rot)])*np.sin(lean)*(sz[2]+.001)
    for k in range(h): g_=r.put('34','tray',x+f[0]*k+qn.uniform(-.003,.003),y+f[1]*k,z+.0125+np.cos(lean)*(sz[2]+.001)*k,rot=0,sz=sz,own=own,col=col,pc=bool(low) and k<h-1); g_[0]['r']=(rot+qn.uniform(-.018,.018),lean+qn.uniform(-.012,.012))
# chilled vegetable wall along the right side: sloping steps under a lit canopy
vy0,vy1=2.0,9.6; vx=X1
r.box(vx-.95,vx,vy0,vy1,0,.42,'',(236,237,234),.3,faces='xyYZ'); r.box(vx-.96,vx-.9,vy0-.005,vy1+.005,.0,.1,'',(50,52,52),faces='xyY'); r.box(vx-.98,vx-.94,vy0,vy1,.36,.5,'',(196,199,200),.6)
n0=r.n; r.box(vx-.06,vx,vy0,vy1,.42,2.1,'',(206,210,208),faces='x'); r.shell.append((n0,r.n)); r.box(vx-.8,vx,vy0,vy1,2.02,2.22,'',GR,.3); r.quad((vx-.74,vy1-.03,2.015),(vx-.4,vy1-.03,2.015),(vx-.4,vy0+.03,2.015),(vx-.74,vy0+.03,2.015),'lamp',(255,252,244),em=.55,step=.6)
for y in (vy0,vy1-.04): r.box(vx-.98,vx,y,y+.04,.0,.62,'',(236,237,234),faces='xXyYZ'); r.box(vx-.7,vx,y,y+.04,.62,1.4,'',(236,237,234),faces='xyYZ'); r.box(vx-.5,vx,y,y+.04,1.4,2.02,'',(236,237,234),faces='xyY')
N_=8; dy=(vy1-vy0-.1)/N_
def leafy(kind):
    """bagged greens, 200 x 280: dark leaves with pale veins on top, stems below"""
    U=3; w,h=200*U,280*U; g=np.random.default_rng(dict(horen=1,komatsu=2,nira=3)[kind]); c0,c1,st=dict(horen=((30,72,30),(66,122,48),(150,190,104)),komatsu=((52,112,42),(104,164,66),(196,218,156)),nira=((26,84,36),(62,132,58),(206,224,170)))[kind]
    im=Image.new('RGB',(w,h),tuple(int(v*.45) for v in c0)); d=ImageDraw.Draw(im); mix=lambda a,b,t:tuple(int(np.clip(p+(q-p)*t,0,255)) for p,q in zip(a,b)); X=lambda v:v*U
    if kind=='nira':
        for i in range(210):
            t=i/210; x0=g.uniform(28,172); x1=100+(x0-100)*1.06+g.uniform(-9,9); y1=g.uniform(4,60)*(1-t*.6); a=[(x0+(x1-x0)*q+3*np.sin(q*4+i),276-(276-y1)*q) for q in np.linspace(0,1,9)]; k=g.uniform(.0,1)*(.35+.65*t)
            for (ax,ay),(bx,by) in zip(a,a[1:]): f=np.clip((ay-206)/60,0,1); d.line([X(ax),X(ay),X(bx),X(by)],fill=mix(mix(c0,c1,k),st,f*.9),width=int(U*(4.6-1.6*(1-(ay-y1)/280))))
            d.line([X(a[1][0]+1),X(a[1][1]),X(a[-1][0]+1),X(a[-1][1])],fill=mix(c1,st,.45),width=U//2)
    else:
        for i in range(34): # stems, spreading from the root end
            x0=100+g.uniform(-40,40)*(.75 if kind=='horen' else 1.2); x1=100+(x0-100)*2.0+g.uniform(-12,12); y1=g.uniform(120,170); c=mix(st,c1,g.uniform(0,.5)); a=[(x0+(x1-x0)*q**1.4,274-(274-y1)*q) for q in np.linspace(0,1,8)]
            for o_,cc,ww in ((1.3,mix(c0,(0,0,0),.3),7.5),(0,c,6),(-1.2,mix(c,(255,255,255),.35),1.6)): d.line([(X(x+o_),X(y)) for x,y in a],fill=cc,width=int(U*ww*(1.35 if kind=='komatsu' else 1)),joint='curve')
        if kind=='horen': [d.ellipse((X(100+q*9-7),X(263),X(100+q*9+7),X(290)),fill=(200,104,108) if q%2 else (216,132,128)) for q in range(-3,4)]
        L=[(g.uniform(18,182),y,g.uniform(-.75,.75)) for y in np.sort(g.uniform(30,176,46))[::-1]]
        for i,(x,y,a) in enumerate(L):
            l=g.uniform(46,62); b=g.uniform(17,23)*(1.25 if kind=='komatsu' else 1); a=a*.6+(x-100)/150; ca,sa=np.cos(a),np.sin(a); k=.15+.85*i/len(L)*g.uniform(.6,1); c=mix(c0,c1,k); P=lambda u,v:(X(x+u*b*ca+v*l*sa),X(y+u*b*sa-v*l*ca)) # u across, v along
            q=np.linspace(0,np.pi,15); s_=lambda t:np.sin(t)**.8*(1+.05*np.sin(t*9+i)); out=[P(s_(t),-.5+t/np.pi) for t in q]+[P(-s_(t),-.5+t/np.pi) for t in q[::-1]]
            d.polygon([(p[0]+U*1.6,p[1]+U*2.4) for p in out],fill=mix(c0,(0,0,0),.55)); d.polygon(out,fill=c); d.polygon([P(0,-.5)]+[P(s_(t)*.96,-.5+t/np.pi) for t in q]+[P(0,.5)],fill=mix(c,c0,.28)); vein=mix(c,st,.62)
            for t in (.22,.4,.58,.74):
                for s in (-1,1): d.line([P(0,-.5+t),P(s*s_(t*np.pi+.3)*.82,-.5+t+.13)],fill=mix(c,st,.34),width=U)
            d.line([P(0,-.5),P(0,.44)],fill=vein,width=int(U*2))
    return im.resize((200,280),Image.LANCZOS)
def heads(kind,w,h):
    """things packed close together, seen from the front or from above: shaded balls with their own skin"""
    g=np.random.default_rng(len(kind)*5+1); yy,xx=np.mgrid[0:h,0:w]/1.; o=np.empty((h,w,3)); bg=dict(tomato=(96,18,14),shimeji=(92,74,56),moyashi=(170,166,140),broc=(26,50,26),piman=(18,54,22))[kind]; o[:]=bg; A=lambda *c:np.array(c,float); n1=noise(w,h,4,2.); n2=noise(w,h,2,2.)
    def ball_(cx,cy,rx,ry,c,hi=.5,sq=2.,rim=.45):
        dx,dy=(xx-cx)/rx,(yy-cy)/ry; q=np.abs(dx)**sq+np.abs(dy)**sq; m=q<=1; s=(.62+.5*np.clip(1-((dx+.25)**2+(dy+.35)**2)*.55,0,1))*(1-rim*np.clip((q-.55)/.45,0,1)); sh=(np.abs((xx-cx-1.5)/rx/1.08)**sq+np.abs((yy-cy-2.5)/ry/1.08)**sq)<=1; o[sh&~m]*=.6; o[m]=(np.array(c,float)*s[...,None])[m]; o[m]+=(hi*170*np.exp(-(((dx+.32)/.16)**2+((dy+.42)/.11)**2)))[m][:,None]; return m,dx,dy
    if kind=='tomato':
        for j in range(5):
            for i in range(7): cx,cy=(i+.5+(j%2)*.5)*w/7.2+g.uniform(-2,2),(j+.5)*h/5+g.uniform(-2,2); R=w/7.2*.56; m,dx,dy=ball_(cx,cy,R,R*1.02,A(214,38,26)+g.uniform(-16,16)); k=(j+i)%3==0; a=np.arctan2(dy+.1,dx); rr=np.hypot(dx,dy+.1); s=m&(rr<.18+.34*np.abs(np.cos(a*2.5))**3); k and o.__setitem__(s,A(66,122,44)*(.8+.3*n1[s])[:,None])
    if kind=='shimeji':
        for j in range(7):
            for i in range(10): cx,cy=(i+.5+(j%2)*.5)*w/10.3+g.uniform(-4,4),(j+.4)*h/6.6+g.uniform(-4,4); R=w/10.3*g.uniform(.42,.66); m,dx,dy=ball_(cx,cy,R,R*.86,A(168,134,100)*g.uniform(.82,1.12),.12); o[m]*=(1+.05*n1)[m][:,None]; o[m]+=(34*np.exp(-((np.hypot(dx,dy*1.02)-.93)/.05)**2)*(dy>-.2))[m][:,None]*np.array([1,.9,.72])
    if kind=='moyashi':
        im=Image.fromarray(o.astype('u1')).resize((w*3,h*3)); d=ImageDraw.Draw(im)
        for i in range(520):
            x,y,a,l,b=g.uniform(0,w),g.uniform(0,h),g.uniform(0,6.28),g.uniform(26,50),g.uniform(-.03,.03); t=i/520; c=tuple(int(v*(.72+.28*t)*g.uniform(.94,1.04)) for v in (246,244,230)); P=[]
            for k in range(9): P.append((x*3,y*3)); x+=np.cos(a)*l/8; y+=np.sin(a)*l/8; a+=b*l/8
            d.line([(p[0]+3,p[1]+4) for p in P],fill=(186,182,158),width=12,joint='curve'); d.line(P,fill=c,width=11,joint='curve'); d.line([(p[0]-1,p[1]-2) for p in P],fill=(255,254,246),width=3)
            if i%4==0: e=P[-1]; d.ellipse((e[0]-7,e[1]-8,e[0]+9,e[1]+7),fill=(228,204,110))
        o=np.asarray(im.resize((w,h),Image.LANCZOS)).astype(float)
    if kind=='broc':
        for cx,cy,R in ((w*.30,h*.36,w*.33),(w*.72,h*.30,w*.32),(w*.52,h*.60,w*.36)):
            for q in range(-1,2): ball_(cx+q*R*.22,cy+R*.95,R*.2,R*.55,A(150,180,104),.05)
            for i in range(26): a=i*2.4; q=np.sqrt(i/26)*R*.86; m,dx,dy=ball_(cx+np.cos(a)*q,cy+np.sin(a)*q*.86,R*.27,R*.25,A(70,130,60)*g.uniform(.86,1.15),0,2.,.36); o[m]*=(1+.42*n2+.18*n1)[m][:,None]
    if kind=='piman':
        for cx,cy,a in ((.27,.2,0),(.72,.17,1),(.5,.40,0),(.22,.58,1),(.77,.55,0),(.5,.78,1),(.2,.92,0),(.8,.92,1)):
            R=w*.24; m,dx,dy=ball_(cx*w,cy*h,R,R*1.12,A(52,132,44)*g.uniform(.85,1.12),.75,2.5,.5); o[m]*=(1-.22*np.exp(-((dx-.28+.1*dy)/.10)**2)-.15*np.exp(-((dx+.55)/.09)**2))[m][:,None]; s=(np.hypot(dx,dy+.93)<.17); o[s]=A(120,160,70)
    return Image.fromarray(np.clip(o,0,255).astype('u1'))
def bagged(im,name,yen,col='#1f7a43',at=.60,top=True):
    """film bag with a small printed label"""
    w,h=im.size; o=np.asarray(im).astype(float); yy,xx=np.mgrid[0:h,0:w]/1.; n=noise(w,h,40,2.); f=np.exp(-((xx-w*.16-5*n)/5)**2)*.55+np.exp(-((xx+yy*.22-w*.98-7*n)/7)**2)*.4+np.exp(-((yy-xx*.5-h*.08-6*n)/4)**2)*.25; o=o*.93+12; o+=f[...,None]*70
    if top: o[:int(h*.075)]=o[:int(h*.075)]*.45+np.array([228,234,230])*.5; o[int(h*.075)]*=.8
    im=Image.fromarray(np.clip(o,0,255).astype('u1')); lw,lh=int(w*.45),int(w*.36); im.paste(pic(lw,lh,'#fdfdfa',[('r',0,0,lw,lh*.40,col),('t',name,lw/2,lh*.20,lh*.27,'#fff',K,'mm',lw*.92),('t',str(yen),lw*.70,lh*.70,lh*.42,'#c81e28',K,'rm'),('t','円',lw*.73,lh*.75,lh*.2,'#c81e28',K,'lm')]),(int(w*.275),int(h*at))); return im
def boxed(im,name,yen,rim,col='#1f7a43'):
    """low tray under film, 256 x 192 with a rim in its own colour"""
    o=Image.new('RGB',(256,192),rim); o.paste(im,(8,8)); a=np.asarray(o).astype(float); yy,xx=np.mgrid[0:192,0:256]/1.; n=noise(256,192,36,2.); a+=(np.exp(-((yy-xx*.36-22-8*n)/5)**2)*np.clip(1.2-np.abs(xx-70)/60,0,1)*46)[...,None]; o=Image.fromarray(np.clip(a,0,255).astype('u1')); o.paste(pic(104,62,'#fdfdfa',[('r',0,0,104,25,col),('t',name,52,12.5,17,'#fff',K,'mm',98),('t',str(yen),74,43,27,'#c81e28',K,'rm'),('t','円',77,47,13,'#c81e28',K,'lm')]),(76,120)); return o
VEG=[('ほうれん草',198,lambda a,y:bagged(leafy('horen'),a,y,at=.36)),('小松菜',158,lambda a,y:bagged(leafy('komatsu'),a,y,'#4a8f2f',.36)),('もやし',38,lambda a,y:boxed(heads('moyashi',240,176),a,y,(236,236,226),'#2b6f9e')),('しめじ',128,lambda a,y:boxed(heads('shimeji',240,176),a,y,(238,236,230),'#8a5a2a')),('ブロッコリー',198,lambda a,y:bagged(heads('broc',200,250),a,y)),('ニラ',128,lambda a,y:bagged(leafy('nira'),a,y,'#5b3f8f',.42)),('ピーマン',138,lambda a,y:bagged(heads('piman',200,250),a,y)),('ミニトマト',258,lambda a,y:boxed(heads('tomato',240,176),a,y,(208,64,48),'#c81e28'))]
vb=[(r.cell(f(a,y)),card(a,'1袋' if a not in ('しめじ','ミニトマト','もやし') else '1パック',y)) for a,y,f in VEG]; VT={2:(236,236,226),3:(238,236,230),7:(208,64,48)} # trays, the others are bags
low=[LG[1],PR[8],LG[4],PR[7],LG[0],PR[2],LG[2],LG[3]]
for k in range(N_):
    y=vy0+.05+dy*k; crate(vx-.93,vx-.5,y+.005,y+dy-.005,.5,low[k],(-1,0),col=(236,237,234),fl=(60,64,60)); pop(vx-.955,y+dy/2,.46,-1,0,cards[low[k][0]],.18,.12)
    for lv,(x_,z) in enumerate(((vx-.66,.84),(vx-.52,1.18),(vx-.40,1.52))):
        n=((7,3,4,2,0,7,3,2),(4,0,2,6,7,1,5,3),(1,5,0,6,4,1,0,5))[lv][k]; it=vb[n] # low trays below, tall bags on top
        if k==0: r.box(x_,vx-.06,vy0+.04,vy1-.04,z-.02,z,'',(214,217,216),.4,faces='Zz'); r.box(x_-.012,x_,vy0+.04,vy1-.04,z-.046,z+.006,'',(216,219,217),.4,faces='xXzZ')
        if n in VT:
            for i in range(4):
                for d in range(2): stack(x_+.088+d*.158,y+.117+i*.2345,z,it[0],VT[n],3-int(qn.random()<.25),-np.pi/2,low=d==1,sz=(.226,.15,.036))
        else:
            for i in range(6):
                for d in range(2): g_=r.put('34','bag',x_+.045+d*.085,y+.083+i*(dy-.166)/5+qn.uniform(-.004,.004),z,rot=0,sz=(.158,.062,.236+qn.uniform(-.008,.008)),own=it[0],col=(255,255,255),pc=d==1); g_[0]['r']=(-np.pi/2+qn.uniform(-.09,.09),-.12+qn.uniform(-.03,.03))
        r.quad((x_-.016,y+dy/2+.09,z-.06),(x_-.016,y+dy/2-.09,z-.06),(x_-.016,y+dy/2-.09,z+.03),(x_-.016,y+dy/2+.09,z+.03),cell=it[1])
# back wall: three open cases, fish, meat, ready meals
ce=lambda t,n,m:(t[:,:,0]>8.985).all(1); case=F((8.1,9.01,1.06,5.2,0,2.4),ce,o=(9,3.13)); r.use(case,19.55,Y1,1)
shell=F((8.1,9.01,1.06,5.2,0,2.4),ce,o=(9,3.13),g=False,rails=False); CX=[10.95,15.25]; hd=lambda c,a,b,f='#fff':pic(512,48,c,[('t',a,24,24,24,f,K),('t',b,488,24,19,f,B,'rm')])
RF={205:hd('#1d5c94','産地直送 鮮魚','お刺身  切身  干物'),206:hd('#eaf3f8','毎朝入荷','さけ  まぐろ  さば  えび','#1d5c94')}; RM={205:hd('#a3222c','新鮮 お肉','牛肉  豚肉  とり肉'),206:hd('#fbeeec','本日お買得','ひき肉  切り落し  もも肉','#a3222c')}
gr=lambda c,m:np.where(((c[:,1]>c[:,0]*1.8)&(m==20))[:,None],np.array([214,216,213])/255.,c) # clear shelf edges for fish and meat, the price tags sit on them
for x_,R_ in zip(CX,(RF,RM)): n0=r.n; r.use(shell if x_!=CX[0] else shell.tint(gr),x_,Y1,1,rep=R_); r.shell.append((n0,r.n))
nori=r.cell(pic(120,165,'#14342a',[('r',0,0,120,22,'#c9a24a'),('r',14,34,106,96,'#0c1f19',4),('t','焼のり',60,65,31,'#f3e6bd',K,'mm',86),('r',20,106,100,146,'#1d2320',2),('l',20,119,100,119,'#2f3b36',1.5),('l',20,133,100,133,'#2f3b36',1.5),('t','10枚',60,156,12,'#f3e6bd',B,'mm')])); waka=r.cell(pic(120,165,'#e9f1ee',[('r',0,0,120,46,'#1c6f63'),('t','乾燥わかめ',60,23,21,'#fff',K,'mm',108),('e',16,58,104,132,'#fff')]+[('l',26+i*9,122-(i%3)*6,34+i*8,70+(i*7%4)*5,['#2f5a35','#3f7043','#27492c'][i%3],6) for i in range(8)]+[('t','お徳用 60g',60,150,15,'#1c6f63',B,'mm')]))
r.names[nori]=['焼のり 10枚',398,0]; r.names[waka]=['乾燥わかめ',198,0]
SL=[(.74,-.573),(1.04,-.513),(1.33,-.473)]; pop_at={(0,-1.34),(1,1.46),(2,-.54),(2,.46)}
def runs(n,ks,o):
    L=[]; i=o
    while len(L)<n: m=int(qn.choice([2,3,3,4])); L+=[(ks[i%len(ks)],j,m) for j in range(m)]; i+=1
    return L[:n]
AL=[-1.865+.2072*i for i in range(19)]
for ci,(cx,ks) in enumerate(zip(CX,(['f1','f3','f4','f2','f6','f5'],['b1','b2','b3','b4','b5','b6']))):
    edge=lambda n,al,y,z:tag(n,(cx-al-.05,Y1+y,z),(1,0,0),(0,0,1))
    for li,(z,fx) in enumerate(SL):
        for (kd,j,m),al in zip(runs(19,ks,li*2+1),AL):
            stack(cx-al,Y1+fx+.088,z,T[kd],TC[kd],max(1,3-int(qn.random()<.28)-int(qn.random()<.08)))
            if li<2: stack(cx-al,Y1+fx+.246,z,T[kd],TC[kd],int(qn.choice([2,3])),low=True)
            if (j%2==0 or m==2) and all(l!=li or abs(al-a)>.12 for l,a in pop_at): edge(kd,al,fx-.0025,z-.0425)
    W_=runs(19,ks,0)
    for x_,h in ((-.6,1),(-.44,2),(-.28,2)):
        for (kd,j,m),al in zip(W_,AL): stack(cx-al,Y1+x_,.35,T[kd],TC[kd],max(1,h-int(qn.random()<.2)),low=x_>-.6)
    for (kd,j,m),al in zip(W_,AL):
        if j%2==0: tag(kd,(cx-al-.05,Y1-.8625,.35),(1,0,0),(0,0,1))
    top=(('nori',nori,None,(.12,.022,.165)),('salt',None,81,(.08,.05,.115)),('wakame',waka,None,(.12,.03,.165)),('nori',nori,None,(.12,.022,.165)),('salt',None,81,(.08,.05,.115)),('wakame',waka,None,(.12,.03,.165))) if ci==0 else (('curry1',None,76,(.12,.03,.165)),('sauce',None,78,(.12,.03,.165)),('curry2',None,77,(.12,.03,.165)))*2
    al=-1.93
    for n,own,ce_,sz in top:
        k=int(.635/(sz[0]+.004)); 
        for i in range(k):
            for d in range(3):
                if d<2 or qn.random()<.7: g_=r.put('34','box',cx-(al+(i+.5)*(sz[0]+.004)),Y1-.41+sz[1]/2+d*(sz[1]+.012),1.6205,rot=qn.uniform(-.03,.03),cell=ce_,sz=sz,own=own,pc=d==2); g_[0]['r']=(g_[0]['r'][0],-.10 if sz[1]<.04 else 0)
        for i in (0,1): edge(n,al+.17+i*.31,-.4455,1.5775)
        al+=.643
fresh=[(n,a) for n,a in (('f1','生銀鮭'),('f2','まぐろ'),('f3','塩さば'),('f4','えび'),('b1','牛切り落し'),('b2','豚ロース'),('b3','若どりもも'),('b4','合挽き肉'))]
yen=dict(f1=398,f2=598,f3=298,f4=398,b1=598,b2=398,b3=298,b4=358); fc={n:card(a,'1パック',yen[n],'#fff') for n,a in fresh}
for cx,ks in zip(CX,(['f1','f2','f3','f4'],['b1','b2','b3','b4'])):
    for i in range(4): pop(cx-1.45+i*.96,Y1-.93,.42,0,-1,fc[ks[i]])
for n,k,a,y in FRESH: r.names[T[n]]=[a,y,0]
for (c,_),(a,y) in zip(vb,[q[:2] for q in VEG]): r.names[c]=[a,y,0]
def dept(a,e,c,w_=1100): return r.cell(pic(w_,200,c,[('t',a,60,92,112,'#fff',K),('t',e,w_-60,150,40,'#f3ead2',M_,'rm')]))
D=[dept(*x) for x in (('鮮魚','Fresh fish','#1d5c94'),('精肉','Meat','#a3222c'),('お惣菜','Deli','#b8621b'),('青果','Fruit & vegetables','#1a6846'),('冷たい飲み物・牛乳','Drinks & dairy','#2b6f9e'))]
for cx,c in zip(CX+[19.55],D[:3]): sign(r,(cx+1.35,Y1-.013),(cx-1.35,Y1-.013),2.44,2.9,c,.03,em=.25)
sign(r,(X1-.013,4.3),(X1-.013,7.0),2.44,2.9,D[3],.03,em=.25)
# drinks and milk behind glass on the left side
def band(c,m): sat=c.max(1)-c.min(1); o=c.copy(); k=sat>.25; o[k&(m==20)]=np.array(GR)/255.; o[(np.abs(c-np.array([58,63,67])/255.).max(1)<.01)]=np.array([150,156,158])/255.; return o # pale inside behind the drinks
def full(f,a,b,ax=0,leave=.12):
    """holes in a row of goods are closed with the neighbour's kind (about one in eight stays), from a to b along the row"""
    G=f.G; g=np.random.default_rng(5); add=[]; key=np.round((G['q'][:,[2,1-ax]]-[0,.5])/[.03,.08]).astype(int)
    for k_ in np.unique(key,axis=0):
        R=G[(key==k_).all(1)]
        if len(R)<8: continue
        R=R[np.argsort(R['q'][:,ax])]; x=R['q'][:,ax]; w=R['sz'][:,0]
        for i in range(-1,len(R)):
            l=R[max(i,0)]; q=R[min(i+1,len(R)-1)]; lo=x[i]+w[i]/2 if i>=0 else a; hi=x[i+1]-w[i+1]/2 if i+1<len(R) else b; n=int((hi-lo+.004)/(l['sz'][0]+.004))
            for j in range(n):
                if g.random()<leave: continue
                e=(l if (j<n/2 and i>=0) or i+1>=len(R) else q).copy(); e['q'][ax]=lo+(j+.5)*(hi-lo)/n; e['r'][0]+=g.uniform(-.2,.2); add.append(e)
    f.G=np.concatenate([G,np.array(add,G.dtype)]); return f
cool=F((.9,7.08,.06,1.02,0,2.64),lambda t,n,m:(t[:,:,1]<.17).all(1),o=(4,.16)).tint(band); full(cool,-2.99,2.95); n0=r.n; r.use(cool,X0,8.2,3); r.shell.append((n0,r.n))

# three rows of shelves
gA=F((1.55,7.15,3.8,4.75,0,1.6),o=(4.35,4.27)); gB=F((1.55,7.15,1.95,2.85,0,1.6),o=(4.35,2.41)); GX=[(10.6,gB),(12.75,gA),(14.9,gB)]
post=lambda c,a,b,y:pic(300,400,c,[('t',a,150,74,46,'#fff',K,'mm',270),('t',b,150,138,30,'#fff6d8',B,'mm',270),('e',60,190,240,370,'#ffe24a'),('t',str(y),150,270,76,'#c81e28',K,'mm',160),('t','円',150,334,28,'#c81e28',K,'mm')])
PE,PT,PM=post('#c8621a','たまご特売','10個入 1パック',158),post('#1a6846','火曜市','紙パック 緑茶',108),post('#a3222c','めん祭り','カップめん 各',198); P1={0:PE,2:PT,3:PM}; P2={0:PT,2:PE}
C_E,C_T,C_M=[r.scell('34',i,P1) for i in (0,2,3)]; r.cid[('34',2,id(PE))]=C_E; r.cid[('34',0,id(PT))]=C_T # one picture each, whichever end it hangs on
# the posters at the front ends stand on top of the end boards, clear of the goods on the tables
front=lambda lo:lambda t,n,m:(m==21)&((t[:,:,0]<1.66) if lo else (t[:,:,0]>7.04)).all(1); gB1,gB3=[F((1.55,7.15,1.95,2.85,0,1.6),front(q),o=(4.35,2.41)) for q in (True,False)]
for (x,_),f,c_ in zip(GX,(gB1,gA,gB3),(C_M,C_E,C_T)):
    r.use(f,x,7.7,1 if x!=14.9 else 3,rep=P2 if x==14.9 else P1); a,b=x-.165,x+.165
    r.quad((a,4.976,1.44),(b,4.976,1.44),(b,4.976,1.88),(a,4.976,1.88),cell=c_); r.quad((b,4.984,1.44),(a,4.984,1.44),(a,4.984,1.88),(b,4.984,1.88),'',(236,236,232)); [r.box(q-.006,q+.006,4.977,4.983,1.38,1.44,'',(200,202,203),faces='xXyY') for q in (a+.05,b-.05)]
def aisle(n,a,e,c='#1a6846'): return r.cell(pic(760,176,c,[('r',0,0,150,176,'#f3ead2'),('t',str(n),75,86,118,c,K,'mm'),('t',a,450,70,66,'#fff',K,'mm',580),('t',e,450,138,30,'#f3ead2',M_,'mm',580)]))
for x,n,a,e in ((9.75,1,'飲料・お菓子','Drinks · Snacks'),(11.7,2,'めん・カップ食品','Noodles'),(13.85,3,'調味料・缶詰','Seasoning · Cans'),(16.0,4,'日用品','Household')): hang(r,x,5.6,1.1,.255,2.3,aisle(n,a,e),0,top=H)
# frozen food island
fx0,fx1,fy0,fy1=17.0,18.7,8.0,10.2; [r.box(fx0,fx1,fy0,fy1,a,b,'',(240,241,240),.45,faces='xXyY') for a,b in ((.08,.5),(.5,.52),(.6,.62),(.62,.82))]; r.box(fx0-.005,fx1+.005,fy0-.005,fy1+.005,.52,.6,'',(43,111,158),faces='zZ',step=9); r.box(fx0+.05,fx1-.05,fy0+.05,fy1-.05,0,.08,'',(50,52,52),faces='xXyY'); r.box(fx0-.005,fx1+.005,fy0-.005,fy1+.005,.52,.6,'',(43,111,158),faces='xXyY')
for a,b,c,d in ((fx0,fx0+.08,fy0,fy1),(fx1-.08,fx1,fy0,fy1),(fx0+.08,fx1-.08,fy0,fy0+.08),(fx0+.08,fx1-.08,fy1-.08,fy1),((fx0+fx1)/2-.05,(fx0+fx1)/2+.05,fy0+.08,fy1-.08)): r.quad((a,c,.82),(b,c,.82),(b,d,.82),(a,d,.82),'',(226,229,229),g=.5)
for a,b in ((fx0+.08,(fx0+fx1)/2-.05),((fx0+fx1)/2+.05,fx1-.08)):
    r.quad((a,fy0+.08,.62),(b,fy0+.08,.62),(b,fy1-.08,.62),(a,fy1-.08,.62),'',(70,74,76)); c,d=fy0+.08,fy1-.08
    r.quad((a,d,.62),(b,d,.62),(b,d,.82),(a,d,.82),'',(232,235,236),flip=False); r.quad((b,c,.62),(a,c,.62),(a,c,.82),(b,c,.82),'',(232,235,236)); r.quad((a,c,.62),(a,d,.62),(a,d,.82),(a,c,.82),'',(232,235,236)); r.quad((b,d,.62),(b,c,.62),(b,c,.82),(b,d,.82),'',(232,235,236)); r.pane((a,c,.8),(b,c,.8),(b,d,.8),(a,d,.8),.2)
def frozen(kind,name,sub,c,c2):
    """printed film pack, 200 x 250: name on top, a plate of the food below"""
    w,h=368,280; g=np.random.default_rng(len(name)*3+1); yy,xx=np.mgrid[0:h,0:w]/1.; A=lambda *v:np.array(v,float); o=np.empty((h,w,3)); o[:]=A(*c2)*(1.05-.25*yy/h)[...,None]; n1,n2=noise(w,h,26,2.),noise(w,h,5,2.)
    e=np.hypot((xx-w/2)/176,(yy-h*.56)/112); o[np.hypot((xx-w/2-4)/178,(yy-h*.56-9)/114)<=1]*=.62; m=e<=1; o[m]=(A(248,246,240)*(1-.16*np.exp(-((e-.80)/.05)**2)-.10*(yy/h))[...,None])[m]
    def lump(cx,cy,rx,ry,col,a=0.,rough=.0,hi=.4,rim=.5,cut=None):
        ca,sa=np.cos(a),np.sin(a); u,v=((xx-cx)*ca+(yy-cy)*sa)/rx,((yy-cy)*ca-(xx-cx)*sa)/ry; q=np.hypot(u,v)+rough*n1; k=q<=1
        if cut is not None: k&=v<cut
        s_=(np.hypot(u-3/rx,v-6/ry)<=1.04)&~k; o[s_]*=.70; o[k]=(A(*col)*(1+rough*.7*n2)[...,None]*(1.08-rim*np.clip(q,0,1)**3-.12*v)[...,None])[k]; o[k]+=(hi*120*np.exp(-((u+.3)/.22)**2-((v+.45)/.15)**2))[k][:,None]; return k,u,v
    X,Y=w/2,h*.56
    if kind=='gyoza':
        for i in range(6):
            cx,cy=X-118+i*47,Y+(6 if i%2 else -6); k,u,v=lump(cx,cy,34,66,(244,226,186),.32,.05,.15,.30); b=k&(u>-.1); o[b]=o[b]*(1-.75*np.clip((u+.1)*1.6,0,1)[b][:,None])+A(178,96,34)*(.75*np.clip((u+.1)*1.6,0,1)*(1+.25*n2))[b][:,None]; r_=k&(u<-.55)&(np.sin(v*17)>.3); o[r_]*=.90
    if kind=='rice':
        for i in range(620):
            a,q=g.uniform(0,6.28),np.sqrt(g.random()); cx,cy=X+np.cos(a)*q*138,Y+np.sin(a)*q*78-26*(1-q*q); t=g.random(); col=(236,190,96) if t<.72 else (250,214,96) if t<.84 else (206,84,60) if t<.92 else (104,158,62); l_=g.uniform(0,3.14); ca,sa=np.cos(l_),np.sin(l_); x0,x1,y0,y1=[int(v) for v in (max(0,cx-12),min(w,cx+12),max(0,cy-12),min(h,cy+12))]; U=((xx[y0:y1,x0:x1]-cx)*ca+(yy[y0:y1,x0:x1]-cy)*sa)/(8 if t<.72 else 9); V=((yy[y0:y1,x0:x1]-cy)*ca-(xx[y0:y1,x0:x1]-cx)*sa)/(3.8 if t<.72 else 6.5); q_=np.hypot(U,V); P=o[y0:y1,x0:x1]; P[(np.hypot(U-.1,V-.35)<=1.1)&(q_>1)]*=.86; P[q_<=1]=(A(*col)*(1.08-.22*q_**2)[...,None])[q_<=1]
    if kind=='chicken':
        for cx,cy,rx,ry,a in ((-88,8,56,42,.3),(78,18,60,44,-.2),(-10,-34,58,42,.1),(-22,44,60,40,-.1),(96,-34,46,36,.5)): lump(X+cx,Y+cy,rx,ry,(188,108,40),a,.30,.5,.50)
        for sx in (-1,1): lump(X-148+sx*4,Y+30+sx*12,26,16,(94,150,62),sx*.5,.1,.3,.3)
    if kind=='udon':
        k=np.hypot((xx-X)/142,(yy-Y)/88)<=1; o[k]=(A(206,150,84)*(1+.05*n1)[...,None])[k]; im=Image.fromarray(np.clip(o,0,255).astype('u1')); d=ImageDraw.Draw(im)
        for i in range(46):
            p=g.uniform(0,6.28); q=g.uniform(.25,.92); s=[(X+np.cos(p+t*2.0)*142*(q-.05*np.sin(t*5+i))*.94,Y+np.sin(p+t*2.0)*88*(q-.05*np.sin(t*5+i))*.94-6) for t in np.linspace(0,1,18)]; d.line([(a+1,b+3) for a,b in s],fill=(176,134,84),width=11,joint='curve'); d.line(s,fill=(248,240,220),width=9,joint='curve'); d.line([(a-1,b-2) for a,b in s],fill=(255,254,246),width=2)
        o=np.asarray(im).astype(float); 
        for cx,cy in ((-52,-20),(-14,-34)): k,u,v=lump(X+cx,Y+cy,30,24,(252,250,246),.2,0,.1,.2); z=k&(np.hypot(u,v)>.80); o[z]=A(240,132,150)
        for i in range(34): cx,cy=X+52+g.normal(0,24),Y-8+g.normal(0,15); k,u,v=lump(cx,cy,6.5,5,(120,176,66),0,0,0,.2); z=np.hypot(u,v)<.45; o[z]=A(206,226,150)
    if kind=='edamame':
        for i in range(15):
            a=g.uniform(-.7,.7)+(i%2)*2.2; cx,cy=X+g.uniform(-104,104),Y+g.uniform(-54,54)
            for t in (-1,0,1): lump(cx+np.cos(a)*t*24,cy+np.sin(a)*t*24,21,15,A(112,172,60)*g.uniform(.92,1.08),a,.05,.45,.42)
    if kind=='tako':
        for i,(cx,cy) in enumerate(((-86,-28),(0,-34),(86,-28),(-86,36),(0,40),(86,36))):
            lump(X+cx,Y+cy,43,38,(206,140,66),0,.05,.0,.5); k,u,v=lump(X+cx,Y+cy-7,34,24,(92,42,18),0,.14,.7,.25); z=k&(np.abs(np.sin(u*6+v*2.2))<.20); o[z]=A(250,240,206); z=k&(n2>.62); o[z]=A(70,120,50)
    st=np.exp(-((e-.985)/.012)**2)*.35; o=o*(1-st[...,None])+255*st[...,None]; P=Image.fromarray(np.clip(o,0,255).astype('u1')); dk=tuple(int(v*.70) for v in ImageColor.getrgb(c))
    im=pic(200,250,c,[('r',0,0,200,10,dk),('r',0,240,200,250,dk),('r',8,16,192,74,'#fffdf4',9),('t',name,100,37,33,c,K,'mm',174),('t',sub,100,64,12.5,'#333',B,'mm',170),('i',P,8,80,184,140),('t','冷凍食品',14,230,13,'#fff',B,'lm'),('t','レンジで簡単' if kind!='edamame' else '自然解凍でOK',186,230,12,'#ffe88a',K,'rm')],up=2)
    a=np.asarray(im).astype(float); Y_,X_=np.mgrid[0:250,0:200]/1.; n=noise(200,250,40,2.); a+=(np.exp(-((X_-30-7*n-Y_*.05)/5)**2)*30+np.exp(-((X_-172+8*n)/6)**2)*22)[...,None]; return Image.fromarray(np.clip(a,0,255).astype('u1'))
FZ=[('gyoza','ギョーザ','肉汁たっぷり 12個入','#b8261f',(226,196,150),228),('rice','チャーハン','五目 450g','#c98a12',(150,50,34),298),('chicken','から揚げ','若どりもも 300g','#8a3a12',(238,214,164),398),('udon','うどん','さぬき風 3食入','#2b5c8f',(44,62,92),178),('edamame','枝豆','塩ゆで 400g','#2f7a38',(206,226,180),198),('tako','たこ焼き','大玉 16個入','#a82a4a',(240,212,172),278)]
fz=[r.cell(frozen(*f[:5])) for f in FZ]
for c,f in zip(fz,FZ): r.names[c]=['冷凍'+f[1],f[5],0]
for h,(a,b) in enumerate(((fx0+.08,(fx0+fx1)/2-.05),((fx0+fx1)/2+.05,fx1-.08))):
    kinds=((0,1,2,3),(4,5,0,2))[h]; px,py=(b-a)/4,(fy1-fy0-.17)/8 # packs lie flat near the rim, the print up, one kind over two rows
    def pack(i,j,z,pc=False): g_=r.put('34','bag',a+px*(j+.5)+qn.uniform(-.006,.006),fy0+.083+py*i+qn.uniform(-.005,.005),z,rot=0,sz=(.18,.046,.262),own=fz[kinds[min(i//2,3)]],col=(255,255,255),pc=pc); g_[0]['r']=(qn.uniform(-.07,.07),-np.pi/2+qn.uniform(.02,.09)*(-1 if z>.71 else 1))
    for i in range(8):
        for j in range(4):
            z=.676+.014*((i//2+j+h)%2)+qn.uniform(-.004,.004); pack(i,j,z)
            if qn.random()<.3 and i<7: pack(i,j,z+.044,True)
    for k_,kd in enumerate(kinds): tag('z%d'%kd,((fx0+fx1)/2-.046,fy0+.083+py*(2*k_+(.45 if h==0 else 1.15)),.8215),(1,0,0),(0,1,0),w=.092,h=.0506)
hang(r,(fx0+fx1)/2,(fy0+fy1)/2,1.5,.3,2.2,r.cell(pic(900,180,'#2b6f9e',[('t','冷凍食品',450,76,92,'#fff',K,'mm'),('t','Frozen food',450,150,34,'#dceaf4',M_,'mm')])),0,top=H)
# check-outs: counter, belt side, register with screens, number lamp
reg=[('birch',(255,255,255))]; scr=r.cell(pic(320,200,'#12324a',[('r',0,0,320,38,'#1a6846'),('t','いらっしゃいませ',160,19,22,'#fff',B,'mm'),('t','お買上点数',20,70,20,'#cfe2ee',M_),('t','0点',300,70,24,'#fff',B,'rm'),('t','合計',20,130,34,'#fff',K),('t','¥0',300,130,46,'#ffe24a',K,'rm'),('t','ポイントカードはお持ちですか',160,180,17,'#cfe2ee',M_,'mm')]))
def tillpic():
    """all small faces of a till in one 256 x 256 picture: scanner glass, card reader, printer lid, change machine, money tray"""
    S_=[('r',0,0,256,256,'#2c2e31'),
     ('r',0,0,128,138,'#8f9498'),('r',5,5,123,133,'#b4b9bc',5),('r',15,18,113,120,'#0c1216',6),('l',26,104,100,34,'#26343c',5),('l',38,108,106,46,'#1c2930',3),('l',40,30,88,108,'#8a1c22',1.6),('l',88,30,40,108,'#8a1c22',1.6),('l',24,69,104,69,'#8a1c22',1.6),('t','バーコード読取',64,11.5,8.5,'#33383b',B,'mm'),
     ('r',128,0,240,144,'#d9dbda'),('r',133,5,235,139,'#26292c',7),('r',141,14,227,62,'#cfe6ee',3),('r',141,14,227,27,'#1d5c94',3),('t','お支払い方法',184,20.5,9,'#fff',B,'mm'),('t','カードを',184,38,12,'#173042',K,'mm'),('t','どうぞ',184,52,12,'#173042',K,'mm')]
    for i in range(12): x,y=146+i%3*28,70+i//3*13.5; S_+=[('r',x,y,x+21,y+10,'#e8eaea' if i not in(9,11) else ('#d0453c' if i==9 else '#4d9a57'),2),('t','123456789C0E'[i],x+10.5,y+5,8,'#222',B,'mm')]
    S_+=[('r',150,128,218,133,'#07090a',2),('r',228,70,232,110,'#07090a'),
     ('r',0,140,100,254,'#dcdedd'),('r',4,144,96,250,'#ecedec',5),('r',16,176,84,184,'#15181a',2),('r',22,180,78,216,'#fdfdfb'),('l',28,190,70,190,'#777',1.2),('l',28,196,62,196,'#999',1.2),('l',28,202,72,202,'#999',1.2),('l',28,209,54,209,'#777',1.2),('e',76,152,84,160,'#3f9a55'),('r',18,152,54,160,'#c3c7c8',2),('t','レシート',36,156,7,'#444',B,'mm'),('r',22,226,78,240,'#c9cdce',3),
     ('r',100,146,256,190,'#34373a'),('r',104,150,176,186,'#24272a',4),('r',112,160,168,166,'#050607',2),('r',112,167.5,168,169,'#46c06a'),('t','お札',140,178,9.5,'#e6e8e8',B,'mm'),('r',182,150,252,186,'#24272a',4),('e',206,154,228,172,'#a9aeb1'),('e',209,157,225,169,'#0a0b0c'),('t','硬貨',217,179.5,9.5,'#e6e8e8',B,'mm'),
     ('r',100,194,200,254,'#1f4d7c'),('r',105,199,195,249,'#2f6aa3',6)]+[('l',110,206+i*7,190,206+i*7,'#24568a',2) for i in range(6)]
    return pic(256,256,'#2c2e31',S_,up=3)
TILL=r.cell(tillpic()); tuv=lambda x0,y0,x1,y1:((x0+.7)/256,(y0+.7)/256,(x1-.7)/256,(y1-.7)/256)
CK=[9.5,11.55,13.6]
for i,x in enumerate(CK):
    y0,y1=1.75,3.75; r.box(x-.3,x+.3,y0,y1,.08,.84,'',(226,222,208),.3,faces='xXyY'); r.box(x-.27,x+.27,y0+.03,y1-.03,0,.08,'',(50,52,52),faces='xXyY'); r.box(x-.33,x+.33,y0-.03,y1+.03,.84,.88,'steel',(255,255,255),.6); r.box(x-.305,x-.3,y0,y1,.6,.68,'',GR,faces='x')
    r.box(x-.28,x+.12,2.55,2.95,.88,.94,'',(40,42,44),.5); r.quad((x+.05,2.61,.9415),(x+.05,2.89,.9415),(x-.21,2.89,.9415),(x-.21,2.61,.9415),cell=TILL,uv=tuv(0,0,128,138),g=.7)      # scanner plate
    r.box(x-.12,x+.28,2.98,3.4,.88,1.0,'',(46,48,50),.4); r.rod((x+.1,3.2,1.0),(x+.1,3.2,1.34),.018,col=(70,72,74)); r.box(x+.085,x+.115,3.0,3.4,1.24,1.52,'',(30,32,34),.5); r.quad((x+.118,3.03,1.27),(x+.118,3.37,1.27),(x+.118,3.37,1.49),(x+.118,3.03,1.49),cell=scr,em=.7); r.quad((x+.082,3.37,1.27),(x+.082,3.03,1.27),(x+.082,3.03,1.49),(x+.082,3.37,1.49),cell=scr,em=.7)
    r.box(x-.29,x-.15,3.1,3.26,.88,1.0,'',(220,222,221),.4); r.quad((x-.29,3.26,1.0008),(x-.29,3.1,1.0008),(x-.15,3.1,1.0008),(x-.15,3.26,1.0008),cell=TILL,uv=tuv(0,140,100,254),g=.4) # receipt printer
    r.box(x-.28,x-.16,2.3,2.44,.88,1.06,'',(44,47,50),.4); r.quad((x-.2815,2.44,.88),(x-.2815,2.3,.88),(x-.2815,2.3,1.06),(x-.2815,2.44,1.06),cell=TILL,uv=tuv(128,0,240,144),g=.4,em=.12) # card reader, towards the customer
    r.quad((x-.12,2.9785,.88),(x+.28,2.9785,.88),(x+.28,2.9785,1.0),(x-.12,2.9785,1.0),cell=TILL,uv=tuv(100,146,256,190),g=.4); r.quad((x+.2815,2.98,.88),(x+.2815,3.4,.88),(x+.2815,3.4,1.0),(x+.2815,2.98,1.0),cell=TILL,uv=tuv(100,146,256,190),g=.4) # change machine
    r.box(x-.295,x-.175,3.31,3.51,.88,.892,'',(31,77,124),.3,faces='xXyY'); r.quad((x-.295,3.51,.892),(x-.295,3.31,.892),(x-.175,3.31,.892),(x-.175,3.51,.892),cell=TILL,uv=tuv(100,194,200,254)) # money tray
    num=r.cell(pic(200,200,'#ffe24a',[('t',str(i+1),100,92,150,'#1a6846',K,'mm'),('t','レジ',100,176,34,'#1a6846',B,'mm')])); r.rod((x+.26,3.6,.88),(x+.26,3.6,2.0),.016,col=(200,202,204))
    for q in (((x+.14,3.48),(x+.38,3.48)),((x+.38,3.72),(x+.14,3.72)),((x+.14,3.72),(x+.14,3.48)),((x+.38,3.48),(x+.38,3.72))): (a,b),(c,d)=q; r.quad((a,b,2.0),(c,d,2.0),(c,d,2.24),(a,b,2.24),cell=num,em=.15)
    r.quad((x+.14,3.72,2.0),(x+.38,3.72,2.0),(x+.38,3.48,2.0),(x+.14,3.48,2.0),'',(230,226,190),flip=True)
    for j in range(8):
        for z in (0,): pass
# shopping baskets: stacks of open grey-green baskets with handles
slots=r.cell(pic(128,64,'#f2f2f2',[('r',0,0,128,5,'#ffffff'),('r',0,58,128,64,'#dcdcdc')]+[('r',4+i*10.2,9,10.4+i*10.2,29,'#5c5c5c',2) for i in range(12)]+[('r',4+i*10.2,34,10.4+i*10.2,54,'#585858',2) for i in range(12)],up=4)) # wall of a basket: two rows of slots, tinted by the colour of the basket
def basket(x,y,z,rot=0,col=(70,150,108)):
    k=len(r.V); n0=r.n; a,b,h=.21,.145,.21; t=.86; sl=lambda u:dict(cell=slots,uv=(0,0,u,1))
    for s in (1,-1): r.quad((-a*t,-b*t*s,0),(a*t,-b*t*s,0),(a,-b*s,h),(-a,-b*s,h),'',col,.3,step=.5,flip=s<0,**sl(1)); r.quad((-a*t,-b*t*s*.97,.006),(a*t,-b*t*s*.97,.006),(a*.98,-b*s*.97,h),(-a*.98,-b*s*.97,h),'',col,.3,step=.5,flip=s>0,**sl(1)); r.quad((a*t*s,-b*t,0),(a*t*s,b*t,0),(a*s,b,h),(a*s,-b,h),'',col,.3,step=.5,flip=s<0,**sl(.72)); r.quad((a*t*s*.98,-b*t,.006),(a*t*s*.98,b*t,.006),(a*s*.98,b,h),(a*s*.98,-b,h),'',col,.3,step=.5,flip=s>0,**sl(.72))
    r.quad((-a*t,-b*t,.006),(a*t,-b*t,.006),(a*t,b*t,.006),(-a*t,b*t,.006),'',col,.3,step=.5)
    for s in (1,-1): r.box(-a-.012,a+.012,b*s-.008,b*s+.012,h-.012,h+.006,'',tuple(int(v*.8) for v in col),step=.5); r.box(a*s-.008,a*s+.012,-b,b,h-.012,h+.006,'',tuple(int(v*.8) for v in col),step=.5)
    turnv(r,k,np.cos(rot),np.sin(rot),x,y); [v['P'].__setitem__((slice(None),2),v['P'][:,2]+z) for v in r.V[k:]]
for y in (.62,.88): r.box(15.53,16.27,y-.011,y+.011,.066,.09,'',(188,191,193),.6)
for x in (15.55,16.25): r.rod((x,.5,.078),(x,1.0,.078),.011,col=(188,191,193),n=6); [(r.rod((x-.012,y,.028),(x+.012,y,.028),.028,col=(40,42,44),n=10),r.rod((x,y,.05),(x,y,.075),.008,col=(150,153,155),n=5)) for y in (.53,.97)] # low trolley on wheels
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
# tables at the front ends of the shelves: cup noodles, eggs, small cartons, each with a second row on a board above
def eggs():
    """ten eggs in a clear pack seen from above: every egg shaded, a pale rim, a paper strip"""
    h,w=150,256; yy,xx=np.mgrid[0:h,0:w]/1.; o=np.empty((h,w,3)); o[:]=(196,204,207); g=np.random.default_rng(4)
    for j in range(2):
        for i in range(5):
            cx,cy=27+i*50.5,40+j*70; dx,dy=(xx-cx)/21,(yy-cy)/29; q=np.hypot(dx,dy); s=np.clip(1.04-.34*np.clip(q,0,1)**2.4-.10*(dx+dy),.5,1.12); m=q<=1; o[(np.hypot((xx-cx-2)/24,(yy-cy-3)/32)<=1)&~m]*=.80; c=np.array([238,206,178.])+g.uniform(-7,7); o[m]=(c*s[...,None])[m]; o+=(np.exp(-(((dx+.35)/.16)**2+((dy+.42)/.13)**2))*60)[...,None]; e=np.exp(-((q-1.10)/.035)**2)*.55; o=o*(1-e[...,None])+np.array([240,246,248])*e[...,None]
    k=np.minimum(np.minimum(xx,w-1-xx),np.minimum(yy,h-1-yy)); o[k<7]=o[k<7]*.25+np.array([232,239,241])*.75; o[(k>=7)&(k<9)]*=.88; im=Image.fromarray(np.clip(o,0,255).astype('u1')); im.paste(pic(150,40,'#fffdf6',[('r',0,0,150,40,'#d6342c'),('r',3,3,147,37,'#fffdf6'),('t','たまご',46,20,23,'#d6342c',K,'mm'),('t','10個入',112,20,17,'#333',B,'mm')]),(53,55)); return im
egg=r.cell(eggs()); r.names[egg]=['たまご 10個',158,0]
for x,_ in GX:
    r.box(x-.44,x+.44,4.28,4.8,0,.55,'',(232,232,226),faces='xXyZ'); r.box(x-.4,x+.4,4.56,4.97,1.03,1.05,'',(222,224,222),.4,faces='xXyYZz'); r.box(x-.4,x+.4,4.548,4.56,1.0,1.056,'',(216,219,217),.4,faces='xXyYZz'); [r.box(q-.012,q+.012,4.94,4.965,.0,1.03,'',(196,199,200),faces='xXy') for q in (x-.38,x+.38)]
    if x==10.6: # cup noodles, one kind to a column
        for i in range(8):
            ce_=(106,106,106,107,107,107,108,108)[i]
            for d in range(4):
                for l in range((d>0)+(d>2),1+(d>0)+(d>2)): r.put('34','cup',x-.3675+i*.105,4.345+d*.105,.55+l*.1095,rot=qn.uniform(-.25,.25),cell=ce_) # steps; what nobody sees is left out
            for d in range(3): r.put('34','cup',x-.3675+i*.105,4.615+d*.105,1.05,rot=qn.uniform(-.25,.25),cell=ce_,pc=d>0)
        for q,n in ((x-.3,'c106'),(x+.05,'c107')): tag(n,(q,4.5455,1.0),(1,0,0),(0,0,1))
        pop(x+.2,4.26,.5,0,-1,card('カップめん','1個',198),.26,.17)
    elif x==14.9:
        for i in range(11):
            ce_=(48,48,48,48,47,47,47,48,48,48,48)[i]
            for d in range(5): r.put('34','carton',x-.38+i*.076,4.33+d*.0765,.55,rot=qn.uniform(-.05,.05),cell=ce_,pc=d>1)
            for d in range(3): r.put('34','carton',x-.38+i*.076,4.60+d*.0765,1.05,rot=qn.uniform(-.05,.05),cell=ce_,pc=d>1)
        for q,n in ((x-.34,'k48'),(x-.03,'k47'),(x+.24,'k48')): tag(n,(q,4.5455,1.0),(1,0,0),(0,0,1))
        pop(x-.2,4.26,.5,0,-1,card('緑茶 紙パック','1本',108),.26,.17)
    else:
        for i in range(3):
            for j in range(2):
                for k in range(5-(i==1 and j==0)): r.put('34','tray',x-.28+i*.28,4.42+j*.2,.55+k*.062,rot=rn.uniform(-.02,.02),sz=(.25,.15,.062),own=egg,col=(226,212,198),pc=k<3 and j==1)
            for k in range(2): r.put('34','tray',x-.265+i*.265,4.65,1.05+k*.062,rot=qn.uniform(-.02,.02),sz=(.25,.15,.062),own=egg,col=(226,212,198))
        pop(x,4.26,.5,0,-1,card('たまご','1パック',158),.26,.17)
# lights and air
for y in (1.35,4.6,7.6,10.4):
    for x0 in (8.8,12.4,16.0,19.6): strip(r,x0,x0+2.6,y-.09,y+.09,H,drop=.05)
def acface(n=300):
    im=Image.new('RGB',(n*2,n*2),(238,238,236)); d=ImageDraw.Draw(im); q=2*n/.95; m=lambda *v:[(e+.475)*q for e in v]
    for k in range(4):
        d.rounded_rectangle(m(-.33,-.425,.33,-.35),.03*q,fill=(206,208,207)); d.rounded_rectangle(m(-.315,-.412,.315,-.366),.02*q,fill=(62,65,67)); d.rounded_rectangle(m(-.315,-.392,.315,-.366),.012*q,fill=(150,153,153)); im=im.rotate(90); d=ImageDraw.Draw(im)
    d.rounded_rectangle(m(-.29,-.29,.29,.29),.035*q,fill=(214,216,215)); d.rounded_rectangle(m(-.283,-.283,.283,.283),.03*q,fill=(232,233,231))
    for i in range(17): z=-.24+i*.03; d.rectangle(m(-.25,z-.0085,.25,z+.0085),fill=(150,154,155))
    d.rectangle(m(-.006,-.25,.006,.25),fill=(232,233,231)); return im.resize((n,n),Image.LANCZOS)
acf=r.cell(acface())
def ac(x,y,h=.42): r.box(x-h,x+h,y-h,y+h,H-.035,H,'',(238,238,236),faces='xXyY'); r.quad((x-h,y+h,H-.035),(x+h,y+h,H-.035),(x+h,y-h,H-.035),(x-h,y-h,H-.035),cell=acf)
ac(11.7,3.0); ac(18.2,3.0); ac(13.8,9.0); ac(20.7,8.9)
for x,y in ((15.7,3.6),(21.6,10.9),(9.2,11.0)): r.turn(x,y,[(0,H-.09),(.05,H-.085),(.06,H-.05),(.06,H)],'',(34,35,37),n=14)
r.quad((16.7,.7,.006),(19.8,.7,.006),(19.8,2.1,.006),(16.7,2.1,.006),'mat',(255,255,255))
# solid parts
r.wall(X0,Y0,E0,Y0); r.wall(E0,Y0,E0,.16); r.wall(E0,.17,X[1],.17); r.wall(X[3],.17,E1,.17); r.wall(E1,.16,E1,Y0); r.wall(E1,Y0,X1,Y0); r.wall(X1,Y0,X1,Y1); r.wall(X1,Y1,X0,Y1); r.wall(X0,Y1,X0,Y0)
for b in [(8.75,21.75,Y1-.93,Y1,0,2.2),(X0,X0+.96,5.05,11.35,0,2.6),(X1-.98,X1,vy0,vy1,0,2.),(ix0,ix1,iy0-.38,iy1,0,1.),(fx0,fx1,fy0,fy1,0,.85),(W0+.1,W1,Y0,Y0+.52,0,.82),(15.5,16.3,.5,1.0,0,.7)]+[(x-.47,x+.47,4.26,10.52,0,1.45) for x,_ in GX]+[(x-.33,x+.33,1.7,3.8,0,1.0) for x in CK]: r.block(*b)
def even(P,L,dx=.45,dy=.03,dz=.025):
    """goods in one row get the middle value of their neighbours' light: single lucky hits of a lamp close by would leave white trays"""
    return np.array([np.median(L[(np.abs(P[:,0]-p[0])<dx)&(np.abs(P[:,1]-p[1])<dy)&(np.abs(P[:,2]-p[2])<dz)],0) for p in P])
def bake(r,rays=49,bounces=3):
    r.probes=[(18.2,2.6),(10.1,2.8),(20.9,7.0),(16.1,11.1)]; r.fill=.05; r.bake(rays=rays,bounces=bounces,lamp=20.)
    r.boost(lambda P:(P[:,0]<X0+.9)&(P[:,1]>5.0)&(P[:,1]<11.4),[1.38,1.46,1.53]); r.boost(lambda P:(P[:,0]<X0+.065)&(P[:,1]>5.15)&(P[:,1]<11.25)&(P[:,2]<2.05)&(P[:,2]>.16),[1.8,1.8,1.8]) # the inside of the doors is lit all round
    ow=np.concatenate([np.full(len(x[2]),x[0]=='own') for x in r.G]); L=r.Lg[ow]; L[:,1]=np.maximum(L[:,1],L[:,0]*.5); r.Lg[ow]=L # fruit: the lower sample lies deep in the heap
    G=np.concatenate([x[2] for x in r.G]); Q=G['q']; k=(Q[:,1]>Y1-.75)&(Q[:,0]<17.3)&(Q[:,2]<2.); r.Lg[k]=even(Q[k],r.Lg[k])
    k=(Q[:,0]>fx0)&(Q[:,0]<fx1)&(Q[:,1]>fy0)&(Q[:,1]<fy1); r.Lg[k]=even(Q[k],r.Lg[k],.3,.3,.09)
    k=(Q[:,0]<X0+.9)&(Q[:,1]>5.); r.Lg[k]=even(Q[k][:,[1,0,2]],r.Lg[k],.3,.05)
    k=(Q[:,0]>vx-.7)&(Q[:,1]>vy0)&(Q[:,1]<vy1)&(Q[:,2]>.8); r.Lg[k]=even(Q[k][:,[1,0,2]],r.Lg[k])
    P=np.concatenate(r.V)['P']; k=(P[:,0]<X0+.8)&(P[:,1]>5.1)&(P[:,1]<11.3)&(P[:,2]<2.1); r.Lv[k]=np.minimum(r.Lv[k],np.percentile(r.Lv[k],96,0)) # the same for the shelf edges behind the doors
    q=np.array(r.tags)[:,None]+np.arange(4); r.Lv[q]=even(P[q].mean(1),r.Lv[q].mean(1),.5,.02,.02)[:,None]
if __name__=='__main__':
    fin=len(sys.argv)>1; bake(r,256 if fin else 49,4 if fin else 3)
    shots(r,[((18.2,1.0,1.7),112,-3,96),((16.3,1.6,1.7),35,-6,96),((17.8,7.35,1.7),90,-24,96),((16.2,10.9,1.7),120,-4,96),((14.5,10.9,1.7),90,-10,96),((10.8,11.1,1.6),90,-18,75),((21.2,5.8,1.6),0,-14,90),((16.2,3.0,1.6),35,-24,70),((10.2,2.4,1.7),45,-4,96),((13.9,2.9,1.6),75,-14,90),((9.0,3.9,1.6),-70,-28,75),((18.6,2.4,1.7),-160,-8,96),((10.4,8.2,1.6),180,-6,80),((11.7,4.0,1.7),90,-3,96)],'b36.png')
    if fin: r.write('o36',[[17.35,.14],[19.15,.14]],[0,1],[1,0],[18.2,4.0,1.5],extra={'shop':True})
