# own shapes and helpers of the cafe (room 24)
import numpy as np, math
def upright(r,k0):
    "the boards of the pieces added since k0 stand up instead of lying"
    for v in r.V[k0:]:
        k=(v['m']<20); v['t'][k]=v['t'][k][:,::-1]
def panel(r,x0,x1,z0,z1,y,joint,dark,light,ins=.07,w=.013):
    "one framed field of a counter front that looks along -y: the joint at its left and a moulding, its upper left sides in shadow"
    q=lambda a,b,c,d,col,e=.004:r.quad((a,y-e,c),(b,y-e,c),(b,y-e,d),(a,y-e,d),'',col,.3,step=9)
    q(x0-.003,x0+.003,z0-.02,z1+.02,joint); a,b,c,d=x0+ins,x1-ins,z0+ins,z1-ins
    q(a,b,d-w,d,dark); q(a,a+w,c,d-w,dark); q(a+w,b,c,c+w,light); q(b-w,b,c+w,d-w,light)
class Mesh:
    "small smooth-shaded shapes in metres, collected into one body for goods"
    def __init__(s): s.P=[];s.N=[];s.T=[];s.n=0
    def add(s,P,N,T): P=np.asarray(P,float); N=np.broadcast_to(np.asarray(N,float),P.shape); s.P.append(P); s.N.append(N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)); s.T.append(np.asarray(T,int)+s.n); s.n+=len(P); return s
    def tube(s,pts,r,n=6,closed=False):
        P=np.array(pts,float); m=len(P); t=(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; R=np.broadcast_to(np.asarray(r,float),(m,)); V=[];N=[]; h=np.array([0,1.,0]) if abs(t[0][1])<.8 else np.array([1.,0,0]); x=np.cross(t[0],h)
        for i in range(m):
            x=x-t[i]*(x@t[i]); x/=np.linalg.norm(x); y=np.cross(t[i],x)
            for k in range(n): a=2*np.pi*k/n; d=x*np.cos(a)+y*np.sin(a); V.append(P[i]+d*R[i]); N.append(d)
        T=[]
        for i in range(m if closed else m-1):
            j=(i+1)%m
            for k in range(n): l=(k+1)%n; T+=[[i*n+k,i*n+l,j*n+l],[i*n+k,j*n+l,j*n+k]]
        return s.add(V,N,T)
    def turn(s,prof,n=16,x=0,y=0,flat=()):
        "profile (radius, height) from the bottom up; no triangles where the radius is nought"
        R=np.array(prof,float); m=len(R); d=np.gradient(R,axis=0); V=[];N=[]
        for (r,z),(dr,dz) in zip(R,d):
            for k in range(n): a=2*np.pi*k/n; V.append((x+r*np.cos(a),y+r*np.sin(a),z)); N.append((dz*np.cos(a),dz*np.sin(a),-dr))
        T=[]
        for i in range(m-1):
            for k in range(n):
                l=(k+1)%n
                if R[i+1,0]>1e-6: T.append([i*n+k,(i+1)*n+l,(i+1)*n+k])
                if R[i,0]>1e-6: T.append([i*n+k,i*n+l,(i+1)*n+l])
        return s.add(V,N,T)
    def box(s,x0,x1,y0,y1,z0,z1,faces='xXyYZ'):
        F={'x':((x0,y1,z0),(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(-1,0,0)),'X':((x1,y0,z0),(x1,y1,z0),(x1,y1,z1),(x1,y0,z1),(1,0,0)),'y':((x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1),(0,-1,0)),'Y':((x1,y1,z0),(x0,y1,z0),(x0,y1,z1),(x1,y1,z1),(0,1,0)),'Z':((x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1),(0,0,1)),'z':((x0,y1,z0),(x1,y1,z0),(x1,y0,z0),(x0,y0,z0),(0,0,-1))}
        for f in faces: a=F[f]; s.add(a[:4],a[4],[[0,1,2],[0,2,3]])
        return s
    def out(s): return np.concatenate(s.P),np.concatenate(s.N),np.concatenate(s.T)
    def body(s,r,name,sz,gloss):
        P,N,T=s.out(); sz=np.array(sz,float); N=N*sz; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; r.body(name,P/sz,N,T,gloss); return len(T)
    def shell(s,r,x,y,z,col,g=.4,rot=0.,m=20,em=0.):
        "the same shape as part of the room itself, so every corner gets its own light"
        P,N,T=s.out(); c,q=np.cos(rot),np.sin(rot); M=np.array([[c,-q,0],[q,c,0],[0,0,1.]]); return r.add(P@M.T+[x,y,z],N@M.T,T,m,col,g,None,em)
CHSZ=(.42,.48,.87)
def chairbody(r):
    "black bentwood chair: round padded seat, two hoops for a back; looks along its -y, seat top .463"
    m=Mesh(); m.turn([(.186,.424),(.203,.440),(.197,.456),(.165,.463),(0,.464)],16,0,-.015)
    ar=lambda w,z0,z1,y0,y1,k:[(w*math.cos(math.pi*i/k),y0+(y1-y0)*math.sin(math.pi*i/k),z0+(z1-z0)*math.sin(math.pi*i/k)) for i in range(k+1)]
    A=ar(.176,.665,.857,.203,.226,8); m.tube([(.200,.222,0),(.174,.176,.43)]+A+[(-.174,.176,.43),(-.200,.222,0)],.0125,6)
    A=ar(.098,.63,.787,.200,.220,6); m.tube([(.092,.170,.45)]+A+[(-.092,.170,.45)],.0095,5)
    for q in (-1,1): m.tube([(q*.148,-.150,.43),(q*.186,-.205,0)],[.0145,.011],6)
    m.tube([(.150*math.cos(a),-.012+.150*math.sin(a),.265) for a in np.arange(12)*math.pi/6],.0075,3,closed=True)
    return m.body(r,'chair',CHSZ,.5)
from PIL import Image as _I, ImageFilter as _F
import os as _o
_d=_o.path.dirname(_o.path.abspath(__file__))
food=lambda n:_I.open(next(f for f in (_d+f'/z24_food/{n}.png',_d+f'/z24_food/{n}_t.png',_d+f'/z24_food/{n[4:]}.png',_d+f'/z24_food/{n[4:]}_t.png') if _o.path.exists(f))).convert('RGB')
def flat(r,x0,x1,z0,z1,y,col,g=.2,**k): "upright plain piece that looks along -y"; r.quad((x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1),'',col,g,step=9,**k)
def framed(r,a,b,z0,z1,cell,mat=0.,w=.022,d=.025,col=(34,28,26),mcol=(236,230,216)):
    "picture in a dark frame on the wall a->b (room on its left); mat = width of a paper mount round the print"
    a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); t=(b-a)/L; n=np.array([-t[1],t[0]]); p=lambda s,e,z:(*(a+t*s+n*e),z); Q=lambda s0,s1,e,z0,z1,**k:r.quad(p(s1,e,z0),p(s0,e,z0),p(s0,e,z1),p(s1,e,z1),**{'step':.4,**k})
    if mat: Q(w,L-w,.010,z0+w,z1-w,col=mcol,g=.3)
    Q(w+mat,L-w-mat,.012,z0+w+mat,z1-w-mat,cell=cell,g=.42)
    for s0,s1,y0,y1 in ((0,L,z0,z0+w),(0,L,z1-w,z1),(0,w,z0+w,z1-w),(L-w,L,z0+w,z1-w)): Q(s0,s1,d,y0,y1,col=col,g=.45,step=9)
    side=lambda A,B,C,D:r.quad(A,B,C,D,'',col,.3,step=9)
    side(p(0,d,z0),p(0,0,z0),p(0,0,z1),p(0,d,z1)); side(p(L,0,z0),p(L,d,z0),p(L,d,z1),p(L,0,z1)); side(p(L,d,z1),p(L,0,z1),p(0,0,z1),p(0,d,z1)); side(p(0,0,z0),p(0,d,z0),p(L,d,z0),p(L,0,z0))
BRASS=(188,146,78)
def bowl(r,x,y,H,n=16):
    "opal glass bowl under the ceiling with a brass ring"
    for prof,em in (([(0,H-.170),(.075,H-.163)],.258),([(.075,H-.163),(.128,H-.140)],.236),([(.128,H-.140),(.166,H-.095),(.170,H-.075)],.212)):
        m=Mesh(); m.turn(prof,n); P,N,T=m.out(); r.add(P+[x,y,0],N,T,22,(255,226,186),.2,None,em)
    m=Mesh(); m.turn([(.166,H-.084),(.182,H-.080),(.182,H-.062),(.160,H-.058)],n).turn([(.03,H-.058),(.03,H-.03),(.075,H-.026),(.075,H)],10); m.shell(r,x,y,0,BRASS,.7)
    m=Mesh(); m.turn([(.160,H-.058),(.03,H-.050)],n); m.shell(r,x,y,0,(236,222,196),.3)
def acbox(r,x,y,H):
    "four-way ceiling air conditioner: louvred middle, four slots"
    r.box(x-.42,x+.42,y-.42,y+.42,H-.035,H,'',(238,236,230),faces='xXyYz'); z=H-.037; q=lambda x0,x1,y0,y1,z,c:r.quad((x0,y1,z),(x1,y1,z),(x1,y0,z),(x0,y0,z),'',c,step=9)
    for s in (-1,1):
        q(x-.27,x+.27,y+s*.335-.026,y+s*.335+.026,z,(66,62,60)); q(x+s*.335-.026,x+s*.335+.026,y-.27,y+.27,z,(66,62,60)); q(x-.25,x+.25,y+s*.335-.004,y+s*.335+.010,z-.002,(214,211,204)); q(x+s*.335-.004,x+s*.335+.010,y-.25,y+.25,z-.002,(214,211,204))
    q(x-.235,x+.235,y-.235,y+.235,z,(206,203,196))
    for i in range(11): v=y-.20+i*.04; q(x-.22,x+.22,v-.005,v+.005,z-.002,(120,116,110))
STEEL=(255,255,255)
def espresso(r,x,y,z):
    "two-group machine, front towards -y, x = left end, y = back"
    W,D,H=.74,.50,.46; y0=y-D; b=lambda a,c,e,f,g,h,mat,col,gl=.6,faces='xXyZ',**k:r.box(x+a,x+c,y0+e,y0+f,z+g,z+h,mat,col,gl,faces=faces,step=.4,**k)
    b(0,W,.0,D,.02,.10,'steel',STEEL); b(.03,W-.03,.015,.30,.10,.108,'',(26,26,28),.4,'Z'); b(0,W,.27,D,.10,.30,'steel',(214,214,214),faces='xXy'); b(0,W,.03,D,.30,H,'steel',STEEL,faces='xXyzZ')
    flat(r,x+.02,x+W-.02,z+.325,z+.405,y0+.027,(30,30,33),.5)
    for g in (.20,.54):
        m=Mesh(); m.turn([(0,.225),(.036,.226),(.036,.262),(.030,.264),(.030,.30)],10); m.shell(r,x+g,y0+.13,z,(150,152,154),.7); m=Mesh(); m.tube([(x+g,y0+.095,z+.244),(x+g,y0-.005,z+.236),(x+g,y0-.055,z+.226)],[.011,.013,.012],6); m.shell(r,0,0,0,(28,26,26),.5)
        for i in range(4): m=Mesh(); m.add([(0,0,0)]+[(.010*math.cos(a),0,.010*math.sin(a)) for a in np.arange(6)*math.pi/3],(0,-1,0),[[0,j+1,(j+1)%6+1] for j in range(6)]); m.shell(r,x+g-.048+i*.032,y0+.024,z+.365,((214,214,208),(214,214,208),(214,214,208),(150,190,120))[i],.4)
        m=Mesh(); m.turn([(.019,.108),(.030,.150),(.032,.166)],10); m.shell(r,x+g,y0+.13,z,(240,238,232),.6)
    m=Mesh(); m.add([(0,0,0)]+[(.024*math.cos(a),0,.024*math.sin(a)) for a in np.arange(12)*math.pi/6],(0,-1,0),[[0,j+1,(j+1)%12+1] for j in range(12)]); m.shell(r,x+W/2,y0+.024,z+.365,(236,234,226),.5)
    for g in (.045,W-.045): r.rod((x+g,y0+.06,z+.31),(x+g,y0-.01,z+.13),.005,col=(206,208,210),g=.8,n=5)
    for yy in (y0+.05,y-.03): r.rod((x+.02,yy,z+H+.045),(x+W-.02,yy,z+H+.045),.005,col=(206,208,210),g=.8,n=5)
    for xx in (x+.02,x+W-.02): r.rod((xx,y0+.05,z+H+.045),(xx,y-.03,z+H+.045),.005,col=(206,208,210),g=.8,n=5)
def grinder(r,x,y,z,h=.36,col=(46,46,48)):
    "coffee grinder with a bean hopper; x,y = middle"
    r.box(x-.085,x+.085,y-.13,y+.13,z,z+.05,'',col,.5,faces='xXyZ',step=9); r.box(x-.075,x+.075,y-.02,y+.13,z+.05,z+h,'',col,.5,faces='xXyZ',step=9); r.box(x-.045,x+.045,y-.10,y-.02,z+h-.14,z+h-.05,'',(150,152,154),.7,faces='xXyzZ',step=9)
    m=Mesh(); m.turn([(.045,h),(.055,h+.03),(.088,h+.13),(.088,h+.20)],10); m.shell(r,x,y+.05,z,(70,38,22),.6); m=Mesh(); m.turn([(.091,h+.20),(.091,h+.215),(0,h+.222)],10); m.shell(r,x,y+.05,z,(34,32,32),.5)
def brewer(r,x,y,z):
    "steel twin brewer with two servers; x = left end, y = back"
    W,D,H=.50,.42,.66; y0=y-D; r.box(x,x+W,y0,y,z,z+.10,'steel',STEEL,.6,faces='xXyZ',step=.4); r.box(x,x+W,y0+.24,y,z+.10,z+.40,'steel',(205,205,205),.6,faces='xXy',step=.4); r.box(x,x+W,y0+.02,y,z+.40,z+H,'steel',STEEL,.6,faces='xXyzZ',step=.4)
    flat(r,x+.03,x+W-.03,z+.54,z+.62,y0+.016,(30,30,33),.5)
    for g in (.13,.37):
        m=Mesh(); m.turn([(0,.355),(.07,.36),(.085,.40)],10); m.shell(r,x+g,y0+.13,z,(34,34,36),.5); m=Mesh(); m.turn([(.066,.102),(.074,.125),(.072,.25),(.050,.30),(.052,.325),(0,.328)],12); m.shell(r,x+g,y0+.13,z,(188,190,192),.75); m=Mesh(); m.tube([(x+g,y0+.062,z+.29),(x+g,y0+.022,z+.275),(x+g,y0+.022,z+.17),(x+g,y0+.060,z+.155)],.008,5); m.shell(r,0,0,0,(26,26,28),.5)
        for i in range(3): m=Mesh(); m.add([(0,0,0)]+[(.012*math.cos(a),0,.012*math.sin(a)) for a in np.arange(6)*math.pi/3],(0,-1,0),[[0,j+1,(j+1)%6+1] for j in range(6)]); m.shell(r,x+g-.045+i*.045,y0+.012,z+.58,((206,206,200),(206,206,200),(178,60,50))[i],.4)
def jug(r,x,y,z,s=1.,rot=0.):
    m=Mesh(); m.turn([(.044*s,0),(.047*s,.02*s),(.043*s,.075*s),(.036*s,.10*s),(.040*s,.115*s)],12); m.shell(r,x,y,z,(196,198,200),.8); m=Mesh(); a=np.array([math.cos(rot),math.sin(rot)]); q=lambda d,h:(x+a[0]*d*s,y+a[1]*d*s,z+h*s); m.tube([q(.038,.10),q(.066,.095),q(.068,.05),q(.046,.03)],.0045*s,5); m.shell(r,0,0,0,(196,198,200),.8); m=Mesh(); m.turn([(.034*s,.088*s),(0,.0875*s)],10); m.shell(r,x,y,z,(50,50,52),.3)
def canister(r,x,y,z,h=.19,rad=.062,col=(232,228,218)):
    m=Mesh(); m.turn([(rad,0),(rad,.025),(rad,h-.03)],14); m.shell(r,x,y,z,col,.5); m=Mesh(); m.turn([(rad+.004,h-.03),(rad+.004,h),(rad-.004,h+.006),(0,h+.008)],14); m.shell(r,x,y,z,(96,52,40),.5)
def cake(r,x,y,z,rot):
    "slice of baked cheesecake: biscuit, cream, browned top"
    c,q=math.cos(rot),math.sin(rot); L=.092; a=.36; O=[(-.045,0),(-.045+L*math.cos(a),-L*math.sin(a)),(-.045+L*1.02,0),(-.045+L*math.cos(a),L*math.sin(a))]; O=[(x+c*u-q*v,y+q*u+c*v) for u,v in O]
    for z0,z1,col in ((0,.007,(150,98,52)),(.007,.042,(246,226,170)),(.042,.046,(186,118,52))):
        m=Mesh()
        for j in range(4): A,B=O[j],O[(j+1)%4]; m.add([(*A,z+z0),(*B,z+z0),(*B,z+z1),(*A,z+z1)],(B[1]-A[1],-(B[0]-A[0]),0),[[0,1,2],[0,2,3]])
        if z1>.045: m.add([(*p,z+z1) for p in O],(0,0,1),[[0,1,2],[0,2,3]])
        m.shell(r,0,0,0,col,.3)
def pudding(r,x,y,z):
    m=Mesh(); m.turn([(.036,0),(.031,.030),(.0275,.043)],12); m.shell(r,x,y,z,(238,196,96),.5); m=Mesh(); m.turn([(.0285,.040),(.0265,.046),(0,.0475)],12); m.shell(r,x,y,z,(104,48,18),.7); m=Mesh(); m.turn([(.052,.0),(.044,.0025),(.034,.003)],12); m.shell(r,x,y,z,(122,60,24),.7)
def jelly(r,x,y,z):
    "footed glass with coffee jelly and a cap of cream"
    m=Mesh(); m.turn([(.030,0),(.030,.003),(.006,.008),(.005,.030),(.022,.040)],10); m.shell(r,x,y,z,(214,220,220),.8); m=Mesh(); m.turn([(.022,.040),(.034,.060),(.037,.088)],10); m.shell(r,x,y,z,(52,28,18),.75); m=Mesh(); m.turn([(.038,.088),(.036,.094),(.022,.104),(.012,.122),(0,.128)],10); m.shell(r,x,y,z,(246,240,226),.25)
MUGSZ=(.13,.083,.088)
def mugbody(r):
    "straight white mug with a rounded handle towards +x"
    m=Mesh(); R,h=.041,.088; m.turn([(.034,0),(.0395,.003),(R,.012),(R,h-.003),(R-.0015,h),(R-.004,h-.003),(R-.0048,.012),(0,.010)],14); m.tube([(R-.002,0,h*.82),(R+.013,0,h*.84),(R+.025,0,h*.70),(R+.025,0,h*.38),(R+.013,0,h*.22),(R-.002,0,h*.22)],.0048,5); return m.body(r,'mug',MUGSZ,.6)
def poster(t,s,p,im,w=300,h=370):
    from parts import pic,K,B,M_
    ph=food(im).resize((w,int(w*372/300)),_I.LANCZOS).crop((0,40,w,40+int(h*.76))); H_=ph.size[1]
    return pic(w,h,'#f3ead6',[('i',ph,0,0,w,H_),('r',0,H_,w,H_+3,'#6e1f2b'),('t',t,16,H_+34,30,'#5a1822',K,'lm',162),('t',s,17,H_+66,16,'#4a3228',M_,'lm',180),('t',p,w-14,H_+46,34,'#9c1f30',K,'rm',96)],up=3)
def exitsign(w=200,h=100):
    "lit sign over the way out: a person running through a door, white on green"
    from PIL import ImageDraw
    from parts import font,K,B
    k=6; g='#0a8f55'; im=_I.new('RGB',(w*k,h*k),g); d=ImageDraw.Draw(im); W='#f4fff8'; q=lambda *p:[v*k for v in p]
    d.rectangle(q(20,12,82,90),fill=W); d.rectangle(q(27,19,75,90),fill=g); d.rectangle(q(12,86,92,90),fill=W); X=lambda P:[(x-83,y) for x,y in P]
    L=lambda pts,wd:(d.line([(x*k,y*k) for x,y in X(pts)],fill=W,width=int(wd*k),joint='curve'),[d.ellipse(q(x-wd/2,y-wd/2,x+wd/2,y+wd/2),fill=W) for x,y in X(pts)])
    d.ellipse(q(36,24,48,36),fill=W); L([(122,42),(131,57)],11); L([(120,42),(109,47),(105,58)],5); L([(126,42),(139,49),(149,44)],5); L([(130,59),(120,70),(107,71)],6.5); L([(133,59),(145,67),(141,82)],6.5)
    d.text((146*k,40*k),'非常口',font=font(K,28*k),fill=W,anchor='mm'); d.text((146*k,70*k),'EXIT',font=font(B,22*k),fill=W,anchor='mm'); return im.resize((w,h),_I.LANCZOS)
def tray(r,x,y,z,w=.27,l=.36,col=(62,44,37)):
    "brown plastic tray with a low rim, long side along y"
    def ring(e,h,c=.035):
        o=[]; a,b=w/2+e,l/2+e
        for sx,sy,q in ((1,1,0),(-1,1,1),(-1,-1,2),(1,-1,3)): o+=[(sx*(a-c)+c*math.cos((q+t)*math.pi/2),sy*(b-c)+c*math.sin((q+t)*math.pi/2),h) for t in (0,.33,.67,1)]
        return np.array(o)
    m=Mesh(); A,B2,C2,D2=ring(-.014,.004),ring(-.003,.015),ring(0,.015),ring(-.010,.001); n=len(A); out=np.stack([np.cos(np.arctan2(A[:,1],A[:,0])),np.sin(np.arctan2(A[:,1],A[:,0])),0*A[:,0]],1)
    m.add(np.concatenate([[(0,0,.004)],A]),(0,0,1),[[0,i+1,(i+1)%n+1] for i in range(n)])
    for P,Q_,N in ((A,B2,-out+[0,0,.8]),(B2,C2,np.tile((0,0,1.),(n,1))),(C2,D2,out)): m.add(np.concatenate([P,Q_]),np.concatenate([N,N]),[t for i in range(n) for t in ([i,n+(i+1)%n,n+i],[i,(i+1)%n,n+(i+1)%n])][::1] if P is C2 and 0 else [t for i in range(n) for t in ([i,n+i,n+(i+1)%n],[i,n+(i+1)%n,(i+1)%n])])
    return m.shell(r,x,y,z,col,.5)
