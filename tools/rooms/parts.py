# walls, floors, lamps, signs and small furniture every new shop is made of
from roomkit import *
from PIL import ImageDraw, ImageFont, ImageFilter
import os
_d=os.path.dirname(os.path.abspath(__file__))
def font(w,px): return ImageFont.truetype({'antique':_d+'/f/expo-google-fonts-zen-antique-0.4.2/package/400Regular/ZenAntique_400Regular.ttf'}.get(w) or _d+f'/f/expo-google-fonts-noto-sans-jp-0.4.4/package/{w}/NotoSansJP_{w}.ttf',int(px))
B,M_,K='700Bold','500Medium','900Black'
def pic(w,h,bg='#fff',items=(),up=2):
    """items: ('t',text,x,y,px,colour,weight,anchor,maxw) | ('r',x0,y0,x1,y1,colour,radius) | ('e',x0,y0,x1,y1,colour) | ('l',x0,y0,x1,y1,colour,width) | ('i',image,x,y,w,h); all in final pixels"""
    im=Image.new('RGB',(w*up,h*up),bg); d=ImageDraw.Draw(im); q=lambda *a:[v*up for v in a]
    for o in items:
        if o[0]=='t':
            _,t,x,y,px,col,*r=o; w_=(r+[B])[0] if r else B; an=r[1] if len(r)>1 else 'lm'; mw=r[2] if len(r)>2 else None; f=font(w_,px*up)
            if mw and f.getlength(t)>mw*up: f=font(w_,px*up*mw*up/f.getlength(t))
            d.text((x*up,y*up),t,font=f,fill=col,anchor=an)
        elif o[0]=='r': d.rounded_rectangle(q(*o[1:5]),(o[6] if len(o)>6 else 0)*up,fill=o[5])
        elif o[0]=='e': d.ellipse(q(*o[1:5]),fill=o[5])
        elif o[0]=='l': d.line(q(*o[1:5]),fill=o[5],width=int((o[6] if len(o)>6 else 1)*up))
        elif o[0]=='i': im.paste(o[1].convert('RGB').resize((int(o[4]*up),int(o[5]*up)),Image.LANCZOS),(int(o[2]*up),int(o[3]*up)))
    return im.resize((w,h),Image.LANCZOS) if up>1 else im
def vtxt(w,h,bg,text,col,wt=B,px=None,pad=.06):
    """upright lettering, one below the other"""
    n=len(text); px=px or min(w*.8,h*(1-2*pad)/n*.98); s=h*(1-2*pad)/n; return pic(w,h,bg,[('t',c,w/2,h*pad+s*(i+.5),px,col,wt,'mm') for i,c in enumerate(text)])
def _clip(P,ax,v,sg):
    o=[]
    for i in range(len(P)):
        a,b=P[i-1],P[i]; da,db=(a[ax]-v)*sg,(b[ax]-v)*sg
        if (da>=0)!=(db>=0): t=da/(da-db); o.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
        if db>=0: o.append(b)
    return o
def slab(r,poly,z,mat='',up=True,step=.3,col=(255,255,255),g=.2,scale=1.,holes=()):
    """flat floor or ceiling over any outline (corner points become grid lines); holes = (x0,x1,y0,y1)"""
    def grid(k):
        L=sorted({round(p[k],4) for p in poly}|{v for h in holes for v in h[2*k:2*k+2]}); o=[]
        for a,b in zip(L,L[1:]): n=max(1,math.ceil((b-a)/step-.01)); o+=[a+(b-a)*i/n for i in range(n)]
        return o+[L[-1]]
    A=sum(poly[i-1][0]*poly[i][1]-poly[i][0]*poly[i-1][1] for i in range(len(poly))); Q=list(poly) if A>0 else list(poly)[::-1]; X,Y=grid(0),grid(1); P=[];T=[]
    for x0,x1 in zip(X,X[1:]):
        for y0,y1 in zip(Y,Y[1:]):
            mx,my=(x0+x1)/2,(y0+y1)/2
            if any(h[0]<mx<h[1] and h[2]<my<h[3] for h in holes) or x1-x0<1e-5 or y1-y0<1e-5: continue
            c=_clip(_clip(_clip(_clip(Q,0,x0,1),0,x1,-1),1,y0,1),1,y1,-1)
            if len(c)<3: continue
            ar=sum(c[i-1][0]*c[i][1]-c[i][0]*c[i-1][1] for i in range(len(c)))/2
            if ar<1e-6: continue
            n=len(P); P+=[(*p,z) for p in c]; T+=[[n,n+i,n+i+1] if up else [n,n+i+1,n+i] for i in range(1,len(c)-1)]
    P=np.array(P); t=P[:,:2]/scale; mat!='lamp' and r.shell.append((r.n,r.n+len(P))); r.add(P,[0,0,1 if up else -1],T,22 if mat=='lamp' else r.layer(mat) if mat else 20,col,g,t)
def wallq(r,a,b,z0,z1,mat='',col=(255,255,255),holes=(),step=.3,g=.1,scale=1.,**k):
    """wall from a to b, the room on its left hand; holes = (s0,s1,z0,z1)"""
    holes=[(h[0],h[1],max(h[2],z0),min(h[3],z1)) for h in holes if h[2]<z1 and h[3]>z0]; a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); t=(b-a)/L; S_=sorted({0,L}|{v for h in holes for v in h[:2]}); Z=sorted({z0,z1}|{v for h in holes for v in h[2:]}); q=lambda s,z:(*(a+t*s),z); n0=r.n
    for s0,s1 in zip(S_,S_[1:]):
        for y0,y1 in zip(Z,Z[1:]):
            if any(h[0]<(s0+s1)/2<h[1] and h[2]<(y0+y1)/2<h[3] for h in holes) or s1-s0<1e-4 or y1-y0<1e-4: continue
            r.quad(q(s1,y0),q(s0,y0),q(s0,y1),q(s1,y1),mat,col,g,step=step,scale=scale,**k)
    r.shell.append((n0,r.n))
def slot(r,a,b,h,depth,mat='',col=(235,236,236),g=.3,sill=True):
    """the four sides of an opening h=(s0,s1,z0,z1) in wall a->b, running depth metres away from the room"""
    a,b=np.array(a,float),np.array(b,float); t=(b-a)/np.linalg.norm(b-a); n=np.array([t[1],-t[0]])*depth; s0,s1,z0,z1=h; p=lambda s,d,z:(*(a+t*s+n*d),z)
    r.quad(p(s0,1,z0),p(s0,0,z0),p(s0,0,z1),p(s0,1,z1),mat,col,g); r.quad(p(s1,0,z0),p(s1,1,z0),p(s1,1,z1),p(s1,0,z1),mat,col,g); r.quad(p(s0,0,z1),p(s1,0,z1),p(s1,1,z1),p(s0,1,z1),mat,col,g)
    if sill: r.quad(p(s0,1,z0),p(s1,1,z0),p(s1,0,z0),p(s0,0,z0),mat,col,g)
def skirt(r,a,b,h=.07,col=(70,72,74),holes=()):
    a,b=np.array(a,float),np.array(b,float); t=(b-a)/np.linalg.norm(b-a); n=np.array([-t[1],t[0]])*.008; wallq(r,a+n,b+n,0,h,'',col,[(p,q,0,h) for p,q in holes],g=.3)
def sign(r,a,b,z0,z1,cell,d=.012,back=False,**k):
    """picture standing d in front of the line a->b (seen from its left side), with a rim"""
    a,b=np.array(a,float),np.array(b,float); t=(b-a)/np.linalg.norm(b-a); n=np.array([-t[1],t[0]])*d; A,B_=a+n,b+n; r.quad((*B_,z0),(*A,z0),(*A,z1),(*B_,z1),cell=cell,**k); c=(228,229,228)
    if d>.004: r.quad((*A,z0),(*a,z0),(*a,z1),(*A,z1),'',c); r.quad((*b,z0),(*B_,z0),(*B_,z1),(*b,z1),'',c); r.quad((*a,z1),(*b,z1),(*B_,z1),(*A,z1),'',c); r.quad((*A,z0),(*B_,z0),(*b,z0),(*a,z0),'',c)
def hang(r,x,y,w,h,z,cell,ax=0,top=2.65,cell2=None,t=.02,**k):
    """two-sided sign hanging from the ceiling, centre (x,y), lower edge z"""
    u=np.array([1,0.]) if ax==0 else np.array([0,1.]); n=np.array([-u[1],u[0]])*t/2; c=np.array([x,y]); a,b=c-u*w/2,c+u*w/2
    r.quad((*(b+n),z),(*(a+n),z),(*(a+n),z+h),(*(b+n),z+h),cell=cell if cell2 is None else cell2,**k); r.quad((*(a-n),z),(*(b-n),z),(*(b-n),z+h),(*(a-n),z+h),cell=cell,**k); r.quad((*(a-n),z+h),(*(b-n),z+h),(*(b+n),z+h),(*(a+n),z+h),'',(230,230,230)); r.quad((*(a+n),z),(*(b+n),z),(*(b-n),z),(*(a-n),z),'',(230,230,230))
    for e in (-.4,.4): r.rod((*(c+u*w*e),z+h),(*(c+u*w*e),top),.0025,col=(150,150,150),n=5)
def strip(r,x0,x1,y0,y1,z,col=(255,253,248),em=1.,body=(236,237,236),drop=.05):
    """ceiling light: flat box with a glowing underside"""
    r.box(x0,x1,y0,y1,z-drop,z,'',body,faces='xXyY'); r.quad((x0,y1,z-drop),(x1,y1,z-drop),(x1,y0,z-drop),(x0,y0,z-drop),'',body,step=9); i=.012; r.quad((x0+i,y1-i,z-drop-.001),(x1-i,y1-i,z-drop-.001),(x1-i,y0+i,z-drop-.001),(x0+i,y0+i,z-drop-.001),'lamp',col,em=em,step=.6)
def spot(r,x,y,z,rad=.05,col=(255,226,186),em=1.):
    """recessed downlight"""
    r.turn(x,y,[(rad*1.35,z-.004),(rad,z-.006),(rad*.96,z-.002)],'',(238,238,236),n=14); a=np.linspace(0,2*np.pi,13)[:-1]; P=[(x,y,z-.003)]+[(x+rad*np.cos(q),y+rad*np.sin(q),z-.003) for q in a]; r.add(np.array(P),[0,0,-1],[[0,(i+1)%12+1,i+1] for i in range(12)],22,col,.2,None,em)
def leafdoor(r,a,b,z1,col=(196,199,200),frame=(150,153,155),pane=None,text=None):
    """closed staff door in the wall a->b (room on the left)"""
    a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); t=(b-a)/L; n=np.array([-t[1],t[0]]); p=lambda s,d,z:(*(a+t*s+n*d),z); Q=lambda A,B,C,D_,c,**k:r.quad(B,A,D_,C,'',c,**k); f=lambda s0,s1,z0,z1_,d,c:(Q(p(s0,d,z0),p(s1,d,z0),p(s1,d,z1_),p(s0,d,z1_),c,g=.3),Q(p(s0,0,z0),p(s0,d,z0),p(s0,d,z1_),p(s0,0,z1_),c),Q(p(s1,d,z0),p(s1,0,z0),p(s1,0,z1_),p(s1,d,z1_),c),Q(p(s0,d,z1_),p(s1,d,z1_),p(s1,0,z1_),p(s0,0,z1_),c))
    f(0,.05,0,z1,.03,frame); f(L-.05,L,0,z1,.03,frame); f(.05,L-.05,z1-.05,z1,.03,frame); f(.05,L-.05,.01,z1-.05,.012,col); f(L-.16,L-.13,.95,1.15,.05,(205,208,210)); f(L-.24,L-.13,1.02,1.045,.065,(205,208,210))
    if pane: f(L*.3,L*.7,1.35,1.85,.016,(120,134,138))
    if text is not None: r.quad(p(L*.72,.018,1.5),p(L*.22,.018,1.5),p(L*.22,.018,1.66),p(L*.72,.018,1.66),cell=text)
def stool(r,x,y,h=.62,rad=.17,seat=(52,54,58),leg=(196,199,201)):
    r.turn(x,y,[(0,.0),(rad*1.15,0),(rad*1.15,.012),(.03,.03),(.024,.05),(.024,h-.07)],'',leg,g=.6,n=18); r.turn(x,y,[(.05,h-.07),(rad,h-.06),(rad*1.03,h-.03),(rad*.97,h),(0,h+.006)],'',seat,g=.25,n=20)
def chair(r,x,y,rot=0,w=.42,d=.44,h=.45,back=.82,seat=(150,104,66),leg=(60,48,40),mat='',pad=None):
    """plain chair facing its local -y"""
    n0=r.n; c,s=np.cos(rot),np.sin(rot); k=len(r.V)
    r.box(-w/2,w/2,-d/2,d/2,h-.035,h,mat,seat); 
    if pad: r.box(-w/2+.015,w/2-.015,-d/2+.01,d/2-.03,h,h+.035,'',pad,faces='xXyYZ')
    for sx in (-1,1):
        X=sx*(w/2-.02); r.box(X-.017,X+.017,-d/2+.005,-d/2+.039,0,h-.035,mat,leg,faces='xXyY'); r.box(X-.017,X+.017,d/2-.036,d/2-.002,0,back,mat,leg)
    r.box(-w/2+.035,w/2-.035,d/2-.032,d/2-.012,back-.2,back-.02,mat,seat); r.box(-w/2+.035,w/2-.035,d/2-.03,d/2-.014,h+.1,h+.14,mat,leg)
    turnv(r,k,c,s,x,y)
def turnv(r,k,c,s,x,y):
    for v in r.V[k:]: P=v['P'].copy(); v['P'][:,0]=c*P[:,0]-s*P[:,1]+x; v['P'][:,1]=s*P[:,0]+c*P[:,1]+y; N=v['N'].copy(); v['N'][:,0]=c*N[:,0]-s*N[:,1]; v['N'][:,1]=s*N[:,0]+c*N[:,1]
def table(r,x0,x1,y0,y1,h=.71,t=.03,mat='walnut',col=(255,255,255),leg=(44,44,46),single=False):
    r.box(x0,x1,y0,y1,h-t,h,mat,col,g=.45,faces='xXyYZz')
    if single: x,y=(x0+x1)/2,(y0+y1)/2; r.turn(x,y,[(0,0),(.21,0),(.21,.012),(.03,.03),(.025,.05),(.025,h-t)],'',leg,g=.4,n=20)
    else:
        for X in (x0+.03,x1-.06):
            for Y in (y0+.03,y1-.06): r.box(X,X+.03,Y,Y+.03,0,h-t,'',leg,faces='xXyY')
kc=json.load(open(_d+'/kitcells.json')); _ki=None
def street(n):
    """a sign of the building fronts"""
    global _ki; _ki=_ki or Image.open(_d+'/kit_hd.png'); x,y,w,h=kc[n]; return _ki.crop((x,y,x+w,y+h))
def shopsurf(floor=None):
    """repaints the first two surface pictures (floor 'terrazzo', ceiling 'panel') for one shop: plain white boards 0.91 x 0.455 m (use scale=1.82) and, if asked, 0.6 m cream or beige porcelain tiles (use scale=1.2)"""
    s=S('34'); M=np.array(s.surf).copy(); g=np.random.default_rng(5)
    def cloud(n,a):
        o=np.zeros((512,512)); 
        for k in n: c=g.normal(size=(k,k)); im=Image.fromarray(np.tile(c,(3,3)).astype('f4')).resize((1536,1536),3); o+=np.asarray(im)[512:1024,512:1024]
        return a*o[...,None]/max(1e-6,np.abs(o).max())
    c=np.array([236,235,231.])*(1+cloud((4,9),.008)); 
    for i in range(2): c[:,i*256:i*256+1]=[210,209,204]
    for i in range(4): c[i*128:i*128+1]=[210,209,204]
    X,Y=g.integers(0,512,(2,900))
    for x,y in zip(X,Y): c[y,x:min(512,x+int(g.integers(1,4)))]*=.955
    M[512:1024]=np.clip(c,0,255)
    if floor is not None:
        c=np.array(floor,float)*(1+cloud((3,7,18),.02)); 
        for a in (0,1):
            for b in (0,1): c[a*256:a*256+256,b*256:b*256+256]*=1+g.uniform(-.012,.012)
        for i in (0,256): c[i]=c[:,i]=np.array(floor)*[.66,.64,.6]
        M[:512]=np.clip(c,0,255)
    s.surf=M
