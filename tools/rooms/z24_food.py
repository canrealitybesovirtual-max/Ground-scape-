# own small still lifes, modelled and lit here, for the menu and the wall pictures of the cafe: z24_food.py name w h spp
import sys,math,time,numpy as np
import z24_src
from PIL import Image,ImageFilter
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
from z24_parts import Mesh
from rooms import load,lin
from roomkit import S
rng=np.random.default_rng(3)
class Scene:
    def __init__(s): s.P=[];s.N=[];s.T=[];s.M=[];s.mats=[];s.n=0
    def add(s,mesh,col=(.8,.8,.8),spec=0.,rough=0.,kind='d',tex=None,x=0,y=0,z=0,rot=0,tilt=0,sc=1.,sig=None,ior=1.33):
        P,N,T=mesh.out(); c,q=math.cos(rot),math.sin(rot); a,b=math.cos(tilt),math.sin(tilt); R=np.array([[c,-q,0],[q,c,0],[0,0,1.]])@np.array([[1,0,0],[0,a,-b],[0,b,a]]); sc=np.array(sc,float)*np.ones(3); N=N/sc; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
        s.P.append((P*sc)@R.T+[x,y,z]); s.N.append(N@R.T); s.T.append(T+s.n); s.M+=[len(s.mats)]*len(T); s.n+=len(P); s.mats.append(dict(col=np.array(col,float),spec=spec,rough=rough,kind=kind,tex=tex,sig=np.array(sig if sig is not None else (0,0,0),float),ior=ior)); return s
    def build(s): s.P,s.N,s.T,s.M=np.concatenate(s.P),np.concatenate(s.N),np.concatenate(s.T),np.array(s.M); s.sc=rtcs.EmbreeScene(); TriangleMesh(s.sc,s.P[s.T].astype('f4')); g=np.cross(s.P[s.T[:,1]]-s.P[s.T[:,0]],s.P[s.T[:,2]]-s.P[s.T[:,0]]); s.G=g/(np.linalg.norm(g,axis=1)[:,None]+1e-15)
def render(sc,eye,at,fov,W,H,spp,env,ss=2,lens=0.,ex=1.,up=(0,0,1),depth=9):
    sc.build(); w,h=W*ss,H*ss; eye,at=np.array(eye,float),np.array(at,float); f=at-eye; fd=np.linalg.norm(f); f/=fd; r=np.cross(f,up); r/=np.linalg.norm(r); u=np.cross(r,f); t=math.tan(math.radians(fov/2)); acc=np.zeros((w*h,3)); X,Y=np.meshgrid(np.arange(w),np.arange(h)); n=w*h
    K={k:np.array([m[k] for m in sc.mats]) for k in ('col','spec','rough','sig','ior')}; kind=np.array([{'d':0,'thin':1,'liq':2,'m':3}[m['kind']] for m in sc.mats])
    for _ in range(spp):
        a=((X.ravel()+rng.random(n))/w*2-1)*t; b=(1-(Y.ravel()+rng.random(n))/h*2)*t*h/w; D=f+r*a[:,None]+u*b[:,None]; O=np.tile(eye,(n,1)); 
        if lens: q=np.sqrt(rng.random(n))*lens; g=rng.random(n)*2*np.pi; o=r*(q*np.cos(g))[:,None]+u*(q*np.sin(g))[:,None]; F=O+D*fd; O=O+o; D=F-O
        D/=np.linalg.norm(D,axis=1)[:,None]; th=np.ones((n,3)); L=np.zeros((n,3)); idx=np.arange(n); ins=np.full(n,-1)
        for bn in range(depth):
            if not len(idx): break
            hh=sc.sc.run(O.astype('f4'),D.astype('f4'),output=1); pid=hh['primID'].astype(int); miss=pid<0
            if miss.any(): L[idx[miss]]+=th[miss]*env(D[miss]); 
            k=~miss; O,D,th,idx,ins=O[k],D[k],th[k],idx[k],ins[k]; pid=pid[k]
            if not len(idx): break
            uu,vv,tt=hh['u'][k][:,None].astype(float),hh['v'][k][:,None].astype(float),hh['tfar'][k][:,None].astype(float); T=sc.T[pid]; N=sc.N[T[:,0]]*(1-uu-vv)+sc.N[T[:,1]]*uu+sc.N[T[:,2]]*vv; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; Ng=sc.G[pid]; m=sc.M[pid]; X_=O+D*tt; th=th*np.where((ins>=0)[:,None],np.exp(-K['sig'][np.maximum(ins,0)]*tt),1)
            flip=(Ng*D).sum(1)>0; Ns=np.where(((N*D).sum(1)>0)[:,None],-N,N); c=np.clip(-(Ns*D).sum(1),0,1); col=K['col'][m].copy()
            for i in np.unique(m):
                if sc.mats[i]['tex'] is not None: q=m==i; col[q]*=sc.mats[i]['tex'](X_[q],N[q])
            kd=kind[m]; R=D+2*c[:,None]*Ns; ro=K['rough'][m][:,None]; j=rng.normal(size=R.shape); Rr=R+j*ro*.5; Rr/=np.linalg.norm(Rr,axis=1)[:,None]; fr=K['spec'][m]+(1-K['spec'][m])*(1-c)**5*(1-.7*ro[:,0]); fr=np.where((K['spec'][m]>0)|(kd>0),fr,0); pick=rng.random(len(m))<fr; nd=np.empty_like(D); 
            z1=rng.normal(size=D.shape); z1/=np.linalg.norm(z1,axis=1)[:,None]; di=Ns+z1*.999; di/=np.linalg.norm(di,axis=1)[:,None]
            nd[:]=di; w_=np.ones_like(th)
            q=(kd==0)&~pick; w_[q]=col[q]; q=(kd==0)&pick; nd[q]=Rr[q]
            q=(kd==1)&pick; nd[q]=R[q]; q=(kd==1)&~pick; nd[q]=D[q]; w_[q]=col[q]
            q=kd==3; nd[q]=Rr[q]; w_[q]=col[q]
            q=kd==2
            if q.any():
                io=K['ior'][m[q]]; eta=np.where(flip[q],io,1/io); cc=c[q]; k2=1-eta**2*(1-cc**2); tir=k2<0; pk=pick[q]|tir; rf=D[q]*eta[:,None]+Ns[q]*(eta*cc-np.sqrt(np.maximum(k2,0)))[:,None]; nd[q]=np.where(pk[:,None],R[q],rf); ins[q]=np.where(pk,ins[q],np.where(flip[q],-1,m[q]))
            nd/=np.linalg.norm(nd,axis=1)[:,None]; th=th*w_; O=X_+nd*1e-5; D=nd
            if bn>3: p=np.clip(th.max(1),.05,1); kp=rng.random(len(p))<p; O,D,th,idx,ins=O[kp],D[kp],th[kp]/p[kp][:,None],idx[kp],ins[kp]
        acc+=np.minimum(L,6)
    im=(acc/spp).reshape(h,w,3)
    med=np.asarray(Image.fromarray(np.zeros((1,1),'u1'))) # (no filter needed after averaging)
    im=im.reshape(H,ss,W,ss,3).mean((1,3)); c=1-np.exp(-im*ex*1.35); c=np.clip(np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055),0,1); return c*.72+.28*c*c*(3-2*c)
def light(key=(-.5,-.35,.8),size=.72,k=7.,fill=.45,warm=(1.,.96,.9),floor=.12):
    d=np.array(key,float); d/=np.linalg.norm(d)
    def env(D): c=(D@d); a=np.clip((c-size)/(1-size)*3,0,1); g=fill*(.55+.45*np.clip(D[:,2],-1,1)); g=np.where(D[:,2]<0,floor,g); return (a*k+g)[:,None]*np.array(warm)
    return env
_w={}
def wood(name,col,scale=.5,rot=0.):
    no,i={'oak':('12',2),'walnut':('12',8)}[name]; im=_w.setdefault(name,lin(S(no).surf[i*512:(i+1)*512])); im=im/im.mean((0,1))
    def tex(X,N): c,q=math.cos(rot),math.sin(rot); x,y=X[:,0]*c-X[:,1]*q,X[:,0]*q+X[:,1]*c; return im[((y/scale%1)*511).astype(int),((x/scale%1)*511).astype(int)]*np.array(col)
    return tex
def plane(s=4.): m=Mesh(); return m.box(-s,s,-s,s,-1,0,'Z')
def cupmesh(R=.041,r=.036,h=.082,n=64,handle=True):
    m=Mesh(); m.turn([(0,.003),(r*.7,.003),(r*.78,.0),(r*.9,.001),(r,.006),(R*.985,.02),(R,.045),(R,h-.004),(R-.0007,h-.001),(R-.0025,h),(R-.0040,h-.001),(R-.0048,h-.005),(R-.0050,.03),(r-.008,.010),(0,.008)],n)
    if handle: 
        Q=np.array([(R-.003,0,h*.84,.0055),(R+.010,0,h*.87,.005),(R+.023,0,h*.79,.0046),(R+.028,0,h*.60,.0045),(R+.024,0,h*.40,.0046),(R+.012,0,h*.26,.005),(R-.003,0,h*.22,.0055)]); E=np.vstack([2*Q[0]-Q[1],Q,2*Q[-1]-Q[-2]]); C=[]
        for i in range(1,len(E)-2):
            for t in np.arange(0,1,.2): p0,p1,p2,p3=E[i-1:i+3]; C.append(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
        C=np.array(C+[E[-2]]); m.tube(C[:,:3],C[:,3],14)
    return m
def disc(r,z,n=64): m=Mesh(); m.add([(0,0,z)]+[(r*math.cos(a),r*math.sin(a),z) for a in np.linspace(0,2*np.pi,n,endpoint=False)],(0,0,1),[[0,i+1,(i+1)%n+1] for i in range(n)]); return m
def crema(X0,Y0,R,dark=(.018,.007,.003),lt=(.30,.13,.045)):
    def tex(X,N): d=np.hypot(X[:,0]-X0,X[:,1]-Y0)/R; a=np.clip((d-.80)/.2,0,1)**1.5; a=np.clip(a+.05*np.sin(X[:,0]*900+3*np.sin(X[:,1]*700))*(d>.7),0,1); return np.array(dark)*(1-a)[:,None]+np.array(lt)*a[:,None]
    return tex
def saucer(n=64): m=Mesh(); return m.turn([(0,.004),(.03,.004),(.033,.001),(.045,.004),(.062,.011),(.074,.017),(.0755,.0185),(.074,.0195),(.06,.0135),(.04,.0065),(.028,.006),(0,.006)],n)
def bean(n=14):
    m=Mesh(); U=np.linspace(0,np.pi,n); V=np.linspace(0,2*np.pi,2*n,endpoint=False); P=[]
    for a in U:
        for b in V: x,y,z=math.sin(a)*math.cos(b),math.cos(a),math.sin(a)*math.sin(b); zz=z if z<0 else z*.45-.30*math.exp(-(x/.12)**2)*(1-abs(y)**6); P.append((x*.0042,y*.0058,(zz if z<0 else max(zz,-.2))*.0036*(-1 if 0 else 1)))
    P=np.array(P); k=2*n; T=[]
    for i in range(n-1):
        for j in range(k): l=(j+1)%k; T+=[[i*k+j,(i+1)*k+l,(i+1)*k+j],[i*k+j,i*k+l,(i+1)*k+l]]
    T=np.array(T); N=np.zeros_like(P); g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); [np.add.at(N,T[:,i],g) for i in range(3)]; s=np.sign((N*P).sum()); 
    if s<0: T=T[:,::-1]; N=-N
    return m.add(P,N,T)
def blob(R,n=40,amp=.03,seed=1,sq=1.):
    g=np.random.default_rng(seed); W=[(g.normal(size=3)*f,g.random()*6.3,1/f) for f in (2,3,5,8,13) for _ in range(4)]; m=Mesh(); P=[]
    for a in np.linspace(0,np.pi,n):
        for b in np.linspace(0,2*np.pi,2*n,endpoint=False): d=np.array([math.sin(a)*math.cos(b),math.sin(a)*math.sin(b),math.cos(a)]); P.append(d*R*(1+amp*sum(k*math.sin(v@d*3+p) for v,p,k in W))*[1,1,sq])
    P=np.array(P); k=2*n; T=np.array([t for i in range(n-1) for j in range(k) for t in ([i*k+j,(i+1)*k+j,(i+1)*k+(j+1)%k],[i*k+j,(i+1)*k+(j+1)%k,i*k+(j+1)%k])]); N=np.zeros_like(P); gg=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); [np.add.at(N,T[:,i],gg) for i in range(3)]
    if (N*P).sum()<0: T=T[:,::-1]; N=-N
    return m.add(P,N,T)
def rcube(a,rot3,p):
    "ice cube"
    m=Mesh(); m.box(-a,a,-a,a,-a,a,'xXyYzZ'); m.P=[q@rot3.T+p for q in m.P]; m.N=[q@rot3.T for q in m.N]; return m
def rnd3(g): q=g.normal(size=4); q/=np.linalg.norm(q); w,x,y,z=q; return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
def prism(poly,y0,y1):
    "upright outline (x,z) pushed from y0 to y1"
    m=Mesh(); n=len(poly); A=sum(poly[i-1][0]*poly[i][1]-poly[i][0]*poly[i-1][1] for i in range(n)); q=poly if A>0 else poly[::-1]
    for y,s in ((y0,1),(y1,-1)): m.add([(x,y,z) for x,z in q],(0,-s,0),[[0,i,i+1][::1 if s>0 else -1] for i in range(1,n-1)])
    for i in range(n): a,b=q[i-1],q[i]; d=np.array([b[0]-a[0],b[1]-a[1]]); m.add([(a[0],y0,a[1]),(a[0],y1,a[1]),(b[0],y1,b[1]),(b[0],y0,b[1])],(d[1],0,-d[0]),[[0,1,2],[0,2,3]])
    return m
white=(.70,.685,.65); PORC=dict(col=white,spec=.045,rough=.02)
def sheet(a,b,c,d,ex=1.): pass
def sc_hot(W,H,spp):
    s=Scene(); s.add(plane(),tex=wood('oak',(.16,.050,.028),.42,1.45),spec=.035,rough=.22); s.add(saucer(),**PORC,rot=.3); s.add(cupmesh(),**PORC,z=.006,rot=-.5); s.add(disc(.0362,.075),(1,1,1),tex=crema(0,0,.0362),spec=.03,rough=.02)
    sp=Mesh(); sp.tube([(-.055,-.075,.022),(-.02,-.068,.021),(.03,-.058,.020)],[.0022,.0018,.003],8); s.add(sp,(.75,.74,.72),kind='m',rough=.12); s.add(blob(.011,16,.0,1),(.75,.74,.72),kind='m',rough=.12,x=.040,y=-.056,z=.0195,sc=(1.3,.9,.22),rot=.2)
    return render(s,(.03,-.30,.235),(.010,.000,.030),25.5,W,H,spp,light(key=(-.75,.35,.62),size=.70,k=6.5,fill=.45),lens=.006,ex=1.05)
def glassmesh(R0,R1,h,n=64): m=Mesh(); return m.turn([(0,.001),(R0*.9,.001),(R0,.004),(R0+(R1-R0)*.5,h*.5),(R1,h-.001),(R1-.001,h),(R1-.002,h-.001)],n)
def sc_ice(W,H,spp,liquid=(.020,.0085,.004),top=(.030,.012,.006),bg=(.62,.50,.36),cream=False):
    s=Scene(); s.add(plane(),tex=wood('oak',(.42,.26,.15),.5,.1),spec=.03,rough=.3); hh=.128; R0,R1=.031,.038; s.add(glassmesh(R0,R1,hh+.012),(.96,.98,.98),kind='thin',spec=.045)
    f=lambda z:R0+(R1-R0)*z/(hh+.012)-.0022; m=Mesh(); m.turn([(0,.010),(f(.01),.010),(f(.012),.0115),(f(.06),.06),(f(hh-.012),hh-.012)],64)
    g=np.random.default_rng(5); lay=lambda X,N:np.where((X[:,2:3]<.045+.004*np.sin(X[:,0:1]*160)),1,1)*np.ones(3)
    if cream: s.add(m,(1,1,1),spec=.03,tex=lambda X,N:(lambda a:np.array([.62,.47,.33])*(1-a)+np.array([.16,.066,.028])*a)(np.clip((X[:,2:3]-.030-.010*np.sin(X[:,0:1]*120+2*np.sin(X[:,1:2]*90)))/.055,0,1)))
    else: s.add(m,liquid,spec=.035)
    s.add(disc(f(hh-.012),hh-.0125),top if not cream else (.16,.066,.03),spec=.03)
    for i in range(7): a=i*1.05; q=.017 if i<6 else 0; s.add(rcube(.0105,rnd3(g),np.array([q*math.cos(a),q*math.sin(a),hh-.012+g.uniform(-.002,.006)])),(.52,.44,.38) if not cream else (.66,.56,.46),spec=.04,rough=.03)
    st=Mesh(); st.tube([(.004,.004,.02),(.022,.012,hh+.012),(.034,.018,.205)],.0032,12); s.add(st,(.02,.02,.022),spec=.04,rough=.1); w=Mesh(); w.box(-3,3,.55,.6,-1,3,'y'); s.add(w,bg)
    return render(s,(.0,-.46,.165),(.006,0,.083),19.5,W,H,spp,light(key=(-.8,-.25,.55),size=.74,k=6.,fill=.75),lens=.004,ex=1.0)
def sc_soda(W,H,spp):
    s=Scene(); s.add(plane(),tex=wood('oak',(.45,.28,.17),.5,.1),spec=.03,rough=.3); prof=[(0,.0),(.030,.0),(.031,.003),(.012,.010),(.007,.020),(.0075,.030),(.020,.040),(.031,.060),(.036,.095),(.040,.140),(.0395,.1405),(.038,.139)]; m=Mesh(); m.turn(prof,64); s.add(m,(.97,.99,.98),kind='thin',spec=.045)
    q=Mesh(); q.turn([(0,.036),(.017,.040),(.0285,.060),(.0338,.095),(.0366,.124),(.0364,.1245),(0,.1245)],64); s.add(q,kind='liq',spec=.02,sig=(55,3.0,42),ior=1.33); g=np.random.default_rng(2)
    s.add(blob(.0275,40,.05,4,.92),(.86,.79,.62),x=-.003,y=.002,z=.139,spec=.02,rough=.4); s.add(blob(.0092,24,.0,1),(.50,.012,.016),spec=.05,rough=.05,x=.012,y=-.013,z=.166); st=Mesh(); st.tube([(.012,-.013,.174),(.016,-.012,.190),(.026,-.008,.203)],.0007,6); s.add(st,(.16,.12,.03))
    for i in range(6): a=i*1.05; s.add(rcube(.0085,rnd3(g),np.array([.022*math.cos(a),.022*math.sin(a),.1235])),(.62,.86,.68),spec=.04,rough=.03)
    st=Mesh(); st.tube([(-.014,.012,.11),(-.026,.02,.165),(-.036,.026,.215)],.003,12); s.add(st,(.78,.12,.14),spec=.04,rough=.1); w=Mesh(); w.box(-3,3,.5,.6,-1,3,'y'); s.add(w,(.74,.66,.52))
    return render(s,(0,-.50,.165),(-.002,0,.106),21,W,H,spp,light(key=(-.7,-.2,.62),size=.72,k=6,fill=.95),lens=.003,ex=1.0)
def wedge_sand(s,x,y,rot,fill,crust=False):
    L=.088; h=.066; d=[]; T=[(-L/2,0),(L/2,0),(0,h)]; b=.0135; z=0; g=np.random.default_rng(int(abs(x)*1e4)+3)
    # two slices stand on their long edge, filling between; the cut face looks up and forward
    def slab_(y0,y1,k,col,spec=0.,rough=0.,wav=0.): s.add(prism([(-L/2*k,0.001),(L/2*k,0.001),(0,h*k)],y0,y1),col,spec=spec,rough=rough,x=x,y=y,rot=rot,tex=None if not wav else None)
    for y0,y1,k,col,sp in fill: slab_(y0,y1,k,col,sp,.35)
def sc_sand(W,H,spp):
    s=Scene(); s.add(plane(),tex=wood('oak',(.20,.075,.040),.42,1.5),spec=.03,rough=.25); m=Mesh(); m.turn([(0,.004),(.075,.004),(.08,.002),(.10,.010),(.118,.017),(.1195,.0185),(.117,.0195),(.098,.0125),(.078,.0065),(0,.0062)],72); s.add(m,**PORC)
    br=(.78,.68,.50); eg=(.80,.52,.10); ham=(.70,.27,.23); let=(.22,.42,.07); ch=(.82,.55,.12)
    noise=lambda k,a:(lambda X,N:1+a*np.sin(X[:,0:1]*k+2*np.sin(X[:,2:3]*k*.8))*np.sin(X[:,2:3]*k*1.3+X[:,1:2]*k))
    def sand(x,y,rot,layers):
        "wedge lying on its crust side, the long cut face towards us: triangle seen from above, layers one over the other"
        z=.0063
        for i,(t,k,col,a) in enumerate(layers):
            L=.105; d=.052; q=[(-L/2*k,-d*.42*k),(L/2*k,-d*.42*k),(0,d*.58*k+.0)]; mm=Mesh(); N=26; g=np.random.default_rng(i+7)
            # outline with a wavy edge for leaves and egg
            P=[]
            for j in range(3):
                A,B=np.array(q[j]),np.array(q[(j+1)%3])
                for v in np.linspace(0,1,N,endpoint=False): p=A+(B-A)*v; n_=np.array([B[1]-A[1],-(B[0]-A[0])]); n_/=np.linalg.norm(n_); P.append(p+n_*a*(math.sin(v*37+i)+.6*math.sin(v*71+2*i)+.5*g.normal()))
            n=len(P); lo=[(p[0],p[1],0) for p in P]; hi=[(p[0],p[1],t) for p in P]
            NN=[]
            for j in range(n): e=np.array(P[(j+1)%n])-P[j-1]; NN.append((e[1],-e[0],0))
            mm.add(lo+hi,NN+NN,[t_ for j in range(n) for t_ in ([j,(j+1)%n,n+(j+1)%n],[j,n+(j+1)%n,n+j])]); mm.add(hi+[(0,0,t)],(0,0,1),[[n,j,(j+1)%n] for j in range(n)]); s.add(mm,col,x=x,y=y,z=z,rot=rot,spec=.02 if a else 0,rough=.4,tex=noise(900,.05) if not a else noise(500,.16)); z+=t
        return z
    A=[(.0135,1,br,0),(.003,1.01,let,.0016),(.0042,.99,ham,.0004),(.0030,.985,ch,.0002),(.0040,.99,ham,.0005),(.003,1.01,let,.0016),(.0135,1,br,0)]; Bz=[(.0135,1,br,0),(.017,.985,eg,.0010),(.0135,1,br,0)]
    sand(-.036,-.020,-.10,A); sand(.046,.012,.22,Bz); sand(-.020,.052,.05,Bz)
    p=Mesh(); g=np.random.default_rng(3)
    for i in range(9): a=g.uniform(0,6.28); s.add(blob(.010,18,.16,i,.6),(.13,.30,.04),x=.075+.012*math.cos(a),y=-.045+.010*math.sin(a),z=.014,rot=a,tilt=g.uniform(-.5,.5))
    return render(s,(.02,-.36,.21),(.003,.008,.018),31,W,H,spp,light(key=(-.55,-.55,.62),size=.72,k=5.6,fill=.60),lens=.005,ex=1.05)
def sc_cake(W,H,spp):
    s=Scene(); s.add(plane(),tex=wood('oak',(.20,.075,.040),.42,1.5),spec=.03,rough=.25); m=Mesh(); m.turn([(0,.004),(.055,.004),(.06,.002),(.075,.008),(.088,.013),(.0895,.0145),(.087,.0155),(.073,.0105),(.058,.0065),(0,.0062)],72); s.add(m,**PORC)
    def slice_(z0,z1,k,col,**kw):
        L=.095*k; a=.40; P=[(0,0)]+[(L*math.cos(t),L*math.sin(t)) for t in np.linspace(-a/1.0,a/1.0,14)]; mm=Mesh(); n=len(P); lo=[(*p,0) for p in P]; hi=[(*p,z1-z0) for p in P]
        for j in range(n): A,B=P[j],P[(j+1)%n]; mm.add([(*A,0),(*B,0),(*B,z1-z0),(*A,z1-z0)],(B[1]-A[1],-(B[0]-A[0]),0),[[0,1,2],[0,2,3]])
        mm.add(hi,(0,0,1),[[0,j,j+1] for j in range(1,n-1)]); s.add(mm,col,x=.044,y=-.028,z=.0063+z0,rot=2.75,**kw)
    noise=lambda k,a:(lambda X,N:1+a*np.sin(X[:,0:1]*k+2*np.sin(X[:,2:3]*k*.8))*np.sin(X[:,2:3]*k*1.3+X[:,1:2]*k))
    slice_(0,.007,1,(.36,.17,.06),tex=noise(1300,.35)); slice_(.007,.040,.995,(.84,.68,.40),tex=noise(700,.03)); slice_(.040,.0425,1,(.50,.22,.07),spec=.03,rough=.2,tex=noise(260,.12))
    s.add(blob(.0105,28,.05,3,1.15),(.86,.82,.74),x=.030,y=.034,z=.017,spec=.02,rough=.4); lf=Mesh(); 
    s.add(blob(.007,14,.0,1),(.10,.30,.05),x=.030,y=.031,z=.030,sc=(1,.5,.12),tilt=.5,rot=.5); s.add(blob(.007,14,.0,1),(.10,.30,.05),x=.036,y=.036,z=.029,sc=(1,.5,.12),tilt=-.4,rot=2.0)
    s.add(cupmesh(),**PORC,x=-.040,y=.140,z=.0,rot=-.25); s.add(disc(.0362,.069),(1,1,1),tex=crema(-.040,.140,.0362),spec=.03,rough=.02,x=-.040,y=.140)
    return render(s,(.0,-.36,.21),(-.002,.036,.026),29.5,W,H,spp,light(key=(-.65,-.2,.7),size=.72,k=5.8,fill=.55),lens=.006,ex=1.05)
def sc_beans(W,H,spp):
    "wall picture: a cup from above on dark wood with beans"
    s=Scene(); s.add(plane(),tex=wood('walnut',(.060,.036,.024),.40,.12),spec=.03,rough=.25); s.add(saucer(96),**PORC,x=-.045,y=.0); s.add(cupmesh(n=96),**PORC,x=-.045,z=.006,rot=.75); s.add(disc(.0362,.072,96),(1,1,1),tex=crema(-.045,0,.0362),spec=.03,rough=.02,x=-.045)
    g=np.random.default_rng(11); pts=[]
    while len(pts)<150:
        a,b=g.normal(.085,.036),g.normal(-.02,.05)
        if math.hypot(a+.045,b)<.083 or any(math.hypot(a-p,b-q)<.0088 for p,q in pts) and g.random()<.93: continue
        pts.append((a,b)); up=g.random()<.55; s.add(bean(),(.050,.019,.0095),spec=.04,rough=.3,x=a,y=b,z=.0032+(.004 if len(pts)>110 else 0),rot=g.random()*6.3,tilt=(0 if up else 3.14)+g.normal()*.25)
    return render(s,(.002,-.13,.40),(-.004,-.004,.01),38,W,H,spp,light(key=(-.80,.45,.45),size=.74,k=6.5,fill=.20),lens=.002,ex=1.0,up=(0,1,0))
def sc_row(W,H,spp):
    "wall picture in black and white: three cups in a row, long window light"
    s=Scene(); s.add(plane(),(.42,.42,.42),spec=.03,rough=.18); 
    for i,(x,y,ro) in enumerate(((-.150,.02,-.35),(-.012,-.012,-.15),(.135,.03,.1))): s.add(saucer(96),**PORC,x=x,y=y); s.add(cupmesh(n=96),**PORC,x=x,y=y,z=.006,rot=ro); s.add(disc(.0362,.073),(.012,.012,.012),x=x,y=y,spec=.03,rough=.02)
    w=Mesh(); w.box(-3,3,.42,.5,-1,3,'y'); s.add(w,(.10,.10,.10))
    im=render(s,(.05,-.55,.20),(.000,.0,.036),43,W,H,spp,light(key=(-.92,-.05,.34),size=.80,k=9.,fill=.16),lens=.004,ex=1.1); g=im@[.3,.59,.11]; g=np.clip(g*1.05-.01,0,1); return np.stack([g*1.0,g*.985,g*.955],2)
SC={'hot':sc_hot,'ice':sc_ice,'cafeau':lambda W,H,n:sc_ice(W,H,n,cream=True),'soda':sc_soda,'sand':sc_sand,'cake':sc_cake,'beans':sc_beans,'row':sc_row}
if __name__=='__main__':
    n,W,H,spp=sys.argv[1],*map(int,sys.argv[2:5]); t=time.time(); im=SC[n](W,H,spp); Image.fromarray((im*255).round().astype('u1')).save(f'z24_food/{n}{"_t" if len(sys.argv)>5 else ""}.png'); print(n,round(time.time()-t,1),'s')
