"""Builds rooms you can walk into, in the game's own format: new shell and fittings, fixtures lifted out of the finished rooms (34 store, 12 ramen, 41 hall), light traced on every corner point."""
import json,base64,zlib,io,math,re,os,numpy as np
from PIL import Image
from rooms import SV,GD,SH,sv,ix,goods,load,shape,lin,rotm,head,pics
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
Image.MAX_IMAGE_PIXELS=None
SR='/tmp/claude-0/s/455936828217/scratchpad/sr/'
HI={'34':'store_a_t.png','12':'ramen_a_t.png','41':'hall_a_t.png'}
LAY={'terrazzo':('34',0),'panel':('34',1),'birch':('34',2),'steel':('34',3),'black':('34',4),'mat':('34',5),'slate':('12',0),'plaster':('12',1),'oak':('12',2),'wtile':('12',5),'btile':('12',6),'beige':('12',7),'walnut':('12',8),'herring':('41',0),'parquet':('41',5),'concrete':('41',6),'brick':('41',7)}
_c={}
class Src:
    """a finished room as arrays in metres"""
    def __init__(s,no):
        s.no=no; fl,J,B,d=load(no)
        if no=='34': J=json.load(open('s34.J.json')); B=open('s34.bin','rb').read()
        s.J,s.B=J,B; v=sv(J,B); q=J.get('q') or 5000; s.P=v['p']/q+np.array(J['c']); s.N=v['n']/127.; s.g=v['g']/1000.; s.m=v['m'].copy(); s.t=v['t'].copy(); s.c=v['c'].copy(); s.l=v['l'].copy(); s.T=ix(J,B).reshape(-1,3); s.surf=pics(d)[1]
        s.G=np.frombuffer(open('s34.goods','rb').read(),GD).copy() if no=='34' else goods(J,B).copy(); s.rails=json.load(open('s34.rails.json')) if no=='34' else []
        if no=='34':
            ph=np.frombuffer(open('s34.goodsp','rb').read(),GD); K={(tuple(np.round(r['q'],3)),int(r['s'])) for r in ph if r['keep']==0}; s.G['keep']=[0 if (tuple(np.round(r['q'],3)),int(r['s'])) in K else 1 for r in s.G]
        o,l=J['parts']['glass']; s.glass=np.frombuffer(B,'<f4',l//4,o).reshape(-1,13); s.atlas=None
    def pic(s):
        if s.atlas is None: s.atlas=Image.open(SR+HI[s.no]).convert('RGB')
        return s.atlas
def S(no): return _c.setdefault(no,None) or _c.__setitem__(no,Src(no)) or _c[no]
class Fix:
    """a piece cut out of a room: box = x0,x1,y0,y1,z0,z1; origin moved to (ox,oy)"""
    def __init__(s,no,box,o=None,keep=None,drop=None,g=True,rails=True,glass=True):
        R=S(no); s.R=R; b=np.array(box,float).reshape(3,2); tri=R.P[R.T]; ok=((tri>=b[:,0]-1e-4)&(tri<=b[:,1]+1e-4)).all((1,2)); 
        if keep is not None: ok&=keep(tri,R.N[R.T[:,0]],R.m[R.T[:,0]])
        if drop is not None: ok&=~drop(tri,R.N[R.T[:,0]],R.m[R.T[:,0]])
        T=R.T[ok]; u,inv=np.unique(T,return_inverse=True); s.T=inv.reshape(-1,3); o=np.array([*(o or ((b[0,0]+b[0,1])/2,(b[1,0]+b[1,1])/2)),0.]); s.o=o
        s.P=R.P[u]-o; s.N=R.N[u]; s.g=R.g[u]; s.m=R.m[u]; s.t=R.t[u].copy(); s.c=R.c[u].copy()
        q=R.G['q']; k=((q>=b[:,0]-.01)&(q<=b[:,1]+.01)).all(1) if g else np.zeros(len(q),bool); s.G=R.G[k].copy(); s.G['q']-=o.astype('f4')
        gl=R.glass[:,:12].reshape(-1,4,3); k=((gl>=b[:,0]-.02)&(gl<=b[:,1]+.02)).all((1,2)) if glass else np.zeros(len(gl),bool); s.gl=R.glass[k].copy(); s.gl[:,:12]-=np.tile(o,4).astype('f4')
        s.rails=[]
        for r in (R.rails if rails else []):
            p=[0,0]; p[r['ax']]=(r['a']+r['b'])/2; p[1-r['ax']]=r['c']
            if b[0,0]<=p[0]<=b[0,1] and b[1,0]<=p[1]<=b[1,1] and b[2,0]-.05<=r['z']<=b[2,1]: r=json.loads(json.dumps(r)); r['c']-=o[1-r['ax']]; d=o[r['ax']]; r['a']-=d; r['b']-=d; [L.__setitem__(0,L[0]-d) for L in r['L']]; [c.__setitem__('al',c['al']-d) for c in r['cols']]; s.rails.append(r)
    def tint(s,f):
        """f(rgb float 0..1 gamma, m) -> rgb"""
        c=s.c[:,:3]/255.; s.c[:,:3]=np.clip(f(c,s.m)*255,0,255).round().astype('u1'); return s
class Room:
    def __init__(s,no,key,poly,H,o,ex=(1,0),ey=(0,-1),floor=1.,seed=1):
        s.no,s.key,s.poly,s.H,s.o,s.ex,s.ey,s.floor=no,key,poly,H,o,ex,ey,floor; s.V=[];s.I=[];s.n=0;s.leaf=[[],[]];s.G=[];s.gl=[];s.lg=[None,None];s.rails=[];s.solid=[];s.cells=[];s.cimg=[];s.cid={};s.lay=[None]*20;s.shapes=[];s.smesh={}; s.rnd=np.random.default_rng(seed); s.sky=.35; s.cur=None; s.boxes=[]; s.gain=1.; s.names={}; s.tag=0; s.fill=0.; s.probes=[]; s.shell=[]
    # surfaces and picture places
    def layer(s,name):
        if name in s.lay: return s.lay.index(name)
        i=3 if name=='steel' else next(k for k in range(20) if s.lay[k] is None and k!=3 and not(k==0 and name not in ('terrazzo','slate','herring','parquet','floor') and s.lay[0] is None)); s.lay[i]=name; return i
    def cell(s,im,name=None):
        """a picture (PIL) for the atlas -> index"""
        if name and name in s.cid: return s.cid[name]
        s.cimg.append(im.convert('RGB')); i=len(s.cimg)-1
        if name: s.cid[name]=i
        return i
    def scell(s,no,i,rep=None):
        k=(no,int(i)) if not(rep and int(i) in rep) else (no,int(i),id(rep[int(i)]))
        if k in s.cid: return s.cid[k]
        if len(k)==3: im=rep[int(i)]
        else: x,y,w,h=S(no).J['cells'][int(i)]; im=S(no).pic().crop((x,y,x+w,y+h))
        s.cid[k]=s.cell(im); return s.cid[k]
    # geometry
    def add(s,P,N,T,m,c,g=.2,t=None,em=0.):
        n=len(P); a=np.zeros(n,dtype=[('P','f8',3),('N','f8',3),('g','f8'),('m','i4'),('cell','i4'),('t','f8',2),('c','u1',4)]); a['P']=P; a['N']=N; a['g']=g; a['m']=m; a['cell']=-1
        if t is not None: a['t']=t
        c=np.broadcast_to(np.asarray(c,float),(n,3)); a['c'][:,:3]=np.clip(c,0,255).round(); a['c'][:,3]=round(min(em,1)*255); s.V.append(a); T=np.asarray(T)+s.n; (s.I if s.cur is None else s.leaf[s.cur]).append(T); s.n+=n; return a
    def quad(s,a,b,c,d,mat='',col=(255,255,255),g=.2,em=0.,scale=1.,step=.3,cell=None,uv=None,flip=False):
        """a,b,c,d counter-clockwise seen from the front. mat: '' plain, a layer name, 'lamp', or with cell= a picture (a = lower left)"""
        a,b,c,d=[np.array(p,float) for p in (a,b,c,d)]; 
        if flip: a,b,c,d=b,a,d,c
        lu,lv=np.linalg.norm(b-a),np.linalg.norm(d-a); nu,nv=[max(1,math.ceil(l/step-.01)) for l in (lu,lv)]; U,W=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1)); u,w=U.ravel()[:,None],W.ravel()[:,None]
        P=(a*(1-u)+b*u)*(1-w)+(d*(1-u)+c*u)*w; n=np.cross(b-a,d-a); n/=np.linalg.norm(n)+1e-12; k=nu+1; q=np.array([[j*k+i,j*k+i+1,(j+1)*k+i+1,(j+1)*k+i] for j in range(nv) for i in range(nu)]); T=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
        if cell is not None:
            v=s.add(P,n,T,21,col,g,None,em); q=uv or (0,0,1,1); v['t'][:,0]=q[0]+(q[2]-q[0])*u[:,0]; v['t'][:,1]=q[1]+(q[3]-q[1])*(1-w[:,0]); v['cell']=cell; return v
        if mat=='lamp': return s.add(P,n,T,22,col,g,None,em or 1.)
        if mat: 
            t=np.stack([u[:,0]*lu,w[:,0]*lv],1)/scale; ax=np.abs(n).argmax(); t=np.stack([P[:,0],P[:,1]] if ax==2 else [P[:,0]+P[:,1],P[:,2]],1)/scale; return s.add(P,n,T,s.layer(mat),col,g,t,em)
        return s.add(P,n,T,20,col,g,None,em)
    def box(s,x0,x1,y0,y1,z0,z1,mat='',col=(255,255,255),g=.2,faces='xXyYZ',**k):
        A=lambda *p:np.array(p,float); q=lambda *a:s.quad(*a,mat,col,g,**k)
        if 'y' in faces: q(A(x0,y0,z0),A(x1,y0,z0),A(x1,y0,z1),A(x0,y0,z1))
        if 'Y' in faces: q(A(x1,y1,z0),A(x0,y1,z0),A(x0,y1,z1),A(x1,y1,z1))
        if 'x' in faces: q(A(x0,y1,z0),A(x0,y0,z0),A(x0,y0,z1),A(x0,y1,z1))
        if 'X' in faces: q(A(x1,y0,z0),A(x1,y1,z0),A(x1,y1,z1),A(x1,y0,z1))
        if 'Z' in faces: q(A(x0,y0,z1),A(x1,y0,z1),A(x1,y1,z1),A(x0,y1,z1))
        if 'z' in faces: q(A(x0,y1,z0),A(x1,y1,z0),A(x1,y0,z0),A(x0,y0,z0))
    def turn(s,x,y,prof,mat='',col=(255,255,255),g=.2,n=16,em=0.,scale=1.):
        """body turned about an upright axis: prof = [(radius, height)...] from the bottom up"""
        R=np.array(prof,float); a=np.linspace(0,2*np.pi,n+1); m=len(R); P=np.array([[x+r*np.cos(b),y+r*np.sin(b),z] for r,z in R for b in a]); d=np.gradient(R,axis=0); N=np.array([[dz*np.cos(b),dz*np.sin(b),-dr] for dr,dz in d for b in a]); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
        T=[[i*(n+1)+j,i*(n+1)+j+1,(i+1)*(n+1)+j+1] for i in range(m-1) for j in range(n)]+[[i*(n+1)+j,(i+1)*(n+1)+j+1,(i+1)*(n+1)+j] for i in range(m-1) for j in range(n)]; t=np.array([[b*max(R[:,0])/scale,z/scale] for r,z in R for b in a])
        return s.add(P,N,T,22 if mat=='lamp' else s.layer(mat) if mat else 20,col,g,t,em)
    def cyl(s,x,y,r,z0,z1,cap=True,**k): s.turn(x,y,([(0,z0)] if cap else [])+[(r,z0),(r,z0+1e-4),(r,z1-1e-4),(r,z1)]+([(0,z1)] if cap else []),**k)
    def rod(s,a,b,r,mat='',col=(180,182,184),g=.5,n=8):
        a,b=np.array(a,float),np.array(b,float); t=b-a; L=np.linalg.norm(t); t/=L; h=np.array([1,0,0]) if abs(t[2])>.9 else np.array([0,0,1]); x=np.cross(t,h); x/=np.linalg.norm(x); y=np.cross(t,x); A=np.linspace(0,2*np.pi,n+1); N=np.array([x*np.cos(q)+y*np.sin(q) for q in A]); P=np.concatenate([a+N*r,b+N*r]); T=[[i,i+n+1,i+1] for i in range(n)]+[[i+1,i+n+1,i+n+2] for i in range(n)]; s.add(P,np.concatenate([N,N]),T,s.layer(mat) if mat else 20,col,g,np.zeros((len(P),2)))
    def use(s,F,x,y,rot=0,z=0.,rep=None,mats=None,goods=True,rails=True):
        """puts a fixture down, turned by rot x 90 degrees. rep = {cell: picture} swaps printed parts; mats = {old layer: new name}"""
        c,q=[(1,0),(0,1),(-1,0),(0,-1)][rot%4]; M=np.array([[c,-q,0],[q,c,0],[0,0,1.]]); no=F.R.no; J=F.R.J; W,Hh=J['atlas']; P=F.P@M.T+[x,y,z]; v=s.add(P,F.N@M.T,F.T,20,F.c[:,:3],F.g); v['c']=F.c; v['m']=F.m; v['t']=F.t
        inv={n:k for k,(r,n) in LAY.items() if r==no}; inv.setdefault(3,'steel')
        if no!='34': inv.update({4:'black'}); 
        if no=='41': inv.update({1:'plaster',2:'birch',8:'wtile',9:'walnut'})
        for m in np.unique(F.m[F.m<20]): v['m'][F.m==m]=s.layer((mats or {}).get(int(m)) or inv[int(m)])
        k=F.m==21
        if k.any():
            C=np.array(J['cells'],float); uv=F.t*[W,Hh]; X=F.T[F.m[F.T[:,0]]==21]
            for tri in X:
                ce=uv[tri].mean(0); i=np.where((ce[0]>=C[:,0]-1)&(ce[0]<=C[:,0]+C[:,2]+1)&(ce[1]>=C[:,1]-1)&(ce[1]<=C[:,1]+C[:,3]+1))[0]
                if not len(i): v['m'][tri]=20; continue
                i=i[0]; v['cell'][tri]=s.scell(no,i,rep); v['t'][tri]=(uv[tri]-C[i,:2])/C[i,2:]
        if goods and len(F.G):
            g=F.G.copy(); g['q']=(g['q']@M.T+[x,y,z]).astype('f4'); g['r'][:,0]+=rot*np.pi/2; names=[a[0] for a in J['shapes']]; 
            for r in g:
                nm=names[r['s']]; key=(no,nm)
                if key not in s.smesh: s.smesh[key]=len(s.shapes); s.shapes.append([nm if nm not in [a[0] for a in s.shapes] else nm+no,J['shapes'][r['s']][1],s.own(no,J,shape(J,F.R.B,nm),W,Hh,rep)])
                r['s']=s.smesh[key]; s.gcell(no,r,rep)
            s.G.append((no,F.G,g))
        for r in F.gl: p=(r[:12].reshape(4,3)@M.T+[x,y,z]).ravel(); s.gl.append([*p,r[12]])
        if rails:
            for r in F.rails:
                r=json.loads(json.dumps(r)); ax=r['ax']; D=np.array([0,0.]); D[1-ax]=r['s']; D2=np.array([[c,-q],[q,c]])@D; nax=ax if rot%2==0 else 1-ax; A=np.zeros(2); A[ax]=1; sg=(np.array([[c,-q],[q,c]])@A)[nax]; f=lambda al:al*sg+(x,y)[nax]
                p=np.zeros(2); p[1-ax]=r['c']; p2=np.array([[c,-q],[q,c]])@p+[x,y]; a,b=sorted((f(r['a']),f(r['b']))); r.update(ax=nax,s=int(round(D2[1-nax])),c=float(p2[1-nax]),z=r['z']+z,a=a,b=b); [L.__setitem__(0,f(L[0])) for L in r['L']]; r['L'].sort(); [o.__setitem__('al',f(o['al'])) for o in r['cols']]; r['cols'].sort(key=lambda o:o['al']); s.rails.append(r)
        return v
    def gcell(s,no,r,rep=None):
        """picture places of one piece of goods; things without a print take none"""
        ks=set(np.unique(s.shapes[r['s']][2][0]['k'])) if isinstance(s.shapes[r['s']][2],tuple) else {0,1}
        r['a']=s.scell(no,r['a'],rep) if 0 in ks else 0; r['b']=s.scell(no,r['b'],rep) if 1 in ks else 0
    def put(s,no,name,x,y,z=0.,rot=0.,cell=None,col=None,sz=None,pc=False,own=None):
        """one piece of the goods of room no: shape name, its place, turned by rot (radians)"""
        R=S(no); J=R.J; names=[a[0] for a in J['shapes']]; i=names.index(name); k=R.G['s']==i
        if cell is not None: k&=R.G['a']==cell
        g=R.G[k][:1].copy(); assert len(g),(name,cell); key=(no,name)
        if key not in s.smesh: W,Hh=J['atlas']; s.smesh[key]=len(s.shapes); s.shapes.append([name if name not in [a[0] for a in s.shapes] else name+no,J['shapes'][i][1],s.own(no,J,shape(J,R.B,name),W,Hh,None)])
        r=g[0]; r['s']=s.smesh[key]; r['q']=(x,y,z); r['r']=(rot,0); r['keep']=1 if pc else 0
        if sz is not None: r['sz']=sz
        if col is not None: r['c'][:3]=col
        s.gcell(no,r)
        if own is not None: r['a']=own; r['b']=own
        s.G.append((no,None,g)); return g
    def body(s,name,P,N,T,gloss=.2):
        """a new shape for goods, one unit big, standing on z 0, in the colour of each piece"""
        v=np.zeros(len(P),SH); v['p']=P; v['n']=np.clip(np.round(np.asarray(N)*127),-127,127); v['k']=2; s.smesh[('own',name)]=len(s.shapes); s.shapes.append([name,gloss,(v,np.asarray(T,int),np.full(len(P),-1))])
    def set(s,name,x,y,z,rot,sz,col,pc=False,tilt=0.):
        g=np.zeros(1,GD); r=g[0]; r['s']=s.smesh[('own',name)]; r['q']=(x,y,z); r['r']=(rot,tilt); r['sz']=sz; r['c']=(*col,0) if len(col)==3 else col; r['keep']=1 if pc else 0; r['a']=s.tag; s.G.append(('own',None,g))
    def own(s,no,J,sh,W,Hh,rep):
        v,T=sh; v=v.copy(); ce=np.full(len(v),-1); C=np.array(J['cells'],float); uv=v['t']*[W,Hh]
        rest=[]
        for tri in T[v['k'][T[:,0]]==3]:
            m=uv[tri].mean(0); i=np.where((m[0]>=C[:,0]-1)&(m[0]<=C[:,0]+C[:,2]+1)&(m[1]>=C[:,1]-1)&(m[1]<=C[:,1]+C[:,3]+1))[0]
            if len(i): ce[tri]=s.scell(no,i[0],rep); v['t'][tri]=(uv[tri]-C[i[0],:2])/C[i[0],2:]
            else: rest.append(tri)
        if rest: # pictures of modelled things lie outside the named places: group them by the squares they were packed in
            rest=np.array(rest); b=[(uv[t].min(0)-1.5,uv[t].max(0)+1.5) for t in rest]; box=[]
            for lo,hi in b:
                hit=[k for k in box if (k[0]<=hi+2).all() and (k[1]>=lo-2).all()]; box=[k for k in box if not any(k is h for h in hit)]; box.append((np.min([lo]+[h[0] for h in hit],0),np.max([hi]+[h[1] for h in hit],0)))
            ch=True
            while ch:
                ch=False
                for a in range(len(box)):
                    for c in range(a+1,len(box)):
                        if (box[a][0]<=box[c][1]+2).all() and (box[a][1]>=box[c][0]-2).all(): box[a]=(np.minimum(box[a][0],box[c][0]),np.maximum(box[a][1],box[c][1])); box.pop(c); ch=True; break
                    if ch: break
            for lo,hi in box:
                lo=np.floor(np.maximum(lo,0)).astype(int); hi=np.minimum(np.ceil(hi).astype(int),[W,Hh]); key=(no,*lo,*hi)
                if key not in s.cid: s.cid[key]=s.cell(S(no).pic().crop((*lo,*hi)))
                for t in rest:
                    m=uv[t].mean(0)
                    if (m>=lo).all() and (m<=hi).all(): ce[t]=s.cid[key]; v['t'][t]=(uv[t]-lo)/(hi-lo)
        return v,T,ce
    def placed(s,sh):
        "the same with places in the finished atlas"
        v,T,ce=sh; v=v.copy(); k=ce>=0; W,H=s.A.size
        if k.any(): C=np.array(s.cells,float)[ce[k]]; v['t'][k]=(C[:,:2]+.5+np.clip(v['t'][k],0,1)*(C[:,2:]-1))/[W,H]
        return v,T
    def pane(s,a,b,c,d,k=.3): s.gl.append([*a,*b,*c,*d,k])
    def wall(s,x0,y0,x1,y1): s.solid.append(['w',[x0,y0],[x1,y1]])
    def block(s,x0,x1,y0,y1,z0,z1): s.solid.append(['b',x0,x1,y0,y1,z0,z1])
    # light
    def bake(s,rays=160,bounces=3,lamp=1.,verbose=1):
        V=np.concatenate(s.V); T=np.concatenate(s.I+s.leaf[0]+s.leaf[1]); P=V['P']; alb=lin(V['c'][:,:3]); m=V['m']; LM=s.lmean(); 
        for i,x in enumerate(LM): alb[m==i]*=x
        pic=m==21
        if pic.any():
            for ci in np.unique(V['cell'][pic]): alb[pic&(V['cell']==ci)]*=lin(np.asarray(s.cimg[ci].resize((8,8)))).mean((0,1))
        em=np.where((m==22)[:,None],lin(V['c'][:,:3])*V['c'][:,3:]/255.*lamp,0); em+=np.where((pic|(m==20))[:,None],alb*V['c'][:,3:]/255.*2.2,0)
        # goods stand in as boxes
        bp,bt,ba=[],[],[]; n=len(P); cube=np.array([[i,j,k] for k in (0,1) for j in (-.5,.5) for i in (-.5,.5)],float); f=np.array([[0,1,5],[0,5,4],[1,3,7],[1,7,5],[3,2,6],[3,6,7],[2,0,4],[2,4,6],[4,5,7],[4,7,6]])
        g=np.concatenate([x[2] for x in s.G]) if s.G else np.zeros(0,GD)
        for r in g: bp.append((cube*r['sz']*[.94,.94,.97])@rotm(r['r']).T+r['q']); bt.append(f+n+8*len(bt)); ba.append(np.full((8,3),.35))
        for b in s.boxes: pass
        AP=np.concatenate([P]+bp); AT=np.concatenate([T]+bt).astype('i4'); AA=np.concatenate([np.clip(alb,0,.92)]+ba); AE=np.concatenate([em,np.zeros((len(AP)-n,3))]); 
        sc=rtcs.EmbreeScene(); TriangleMesh(sc,AP[AT].astype('f4')); FN=np.cross(AP[AT[:,1]]-AP[AT[:,0]],AP[AT[:,2]]-AP[AT[:,0]]); area=np.linalg.norm(FN,axis=1)/2; FN/=(2*area[:,None]+1e-12)
        key=np.concatenate([np.round(P,3),np.round(V['N'],1)],1); _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); 
        gt=[]; gn=[]
        for r in g: M=rotm(r['r']); gt+=[M@(np.array([0,-.52,1.02])*r['sz'])+r['q'],M@(np.array([0,-.56,.12])*r['sz'])+r['q']]; q=M@np.array([0,-.6,.8]); gn+=[q,M@np.array([0,-.9,.43])]
        X=np.concatenate([P[ui]+V['N'][ui]*.004]+([np.array(gt)] if gt else [])); N=np.concatenate([V['N'][ui]]+([np.array(gn)] if gn else [])); K=len(ui)
        DI=np.array([[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0],[0,1,0]],float)
        for x_,y_ in s.probes: X=np.concatenate([X,[[x_,y_,h] for h in (.45,1.4) for _ in range(6)]]); N=np.concatenate([N,DI,DI])
        KG=K+len(gt)
        # direct light from the lamps, sampled by area
        le=np.where(AE[AT].mean((1,2))>.05)[0]; D=np.zeros((len(X),3)); R=s.rnd
        if len(le):
            w=area[le]*AE[AT[le]].mean((1,2)); pr=w/w.sum(); ns=48
            for k in range(ns):
                i=le[np.searchsorted(np.cumsum(pr),(R.random(len(X))+k)/ns*.999999)]; a,b=np.sqrt(R.random(len(X))),R.random(len(X)); W=np.stack([1-a,a*(1-b),a*b],1); q=(AP[AT[i]]*W[...,None]).sum(1); E=(AE[AT[i]]*W[...,None]).sum(1); d=q-X; r=np.linalg.norm(d,axis=1)+1e-9; d/=r[:,None]; c1=(d*N).sum(1); c2=-(d*FN[i]).sum(1); up=FN[i][:,2]<-.9; c2=np.where(up,np.maximum(c2,0)*.85+.15*np.sqrt(np.clip(1-c2*c2,0,1))*(c2>-.02),c2); ok=(c1>0)&(c2>0); hit=np.full(len(X),False); j=np.where(ok)[0]
                if len(j): h=sc.run(X[j].astype('f4'),d[j].astype('f4'),dists=(r[j]*.998-.004).astype('f4')); hit[j]=h<0
                p=pr[np.searchsorted(le,i)]/area[i]; D+=np.where(hit[:,None],E*(c1*c2/(np.pi*np.maximum(r,.05)**2)/p)[:,None],0)/ns
        t1=np.cross(N,np.where(np.abs(N[:,2:])<.9,[[0,0,1.]],[[1.,0,0]])); t1/=np.linalg.norm(t1,axis=1)[:,None]+1e-12; t2=np.cross(N,t1); L=D.copy(); tot=D.copy()
        nr=int(math.sqrt(rays)); hits=[]
        for a in range(nr):
            for b in range(nr):
                u,v=(a+R.random(len(X)))/nr,(b+R.random(len(X)))/nr; r=np.sqrt(u); ph=2*np.pi*v; d=(t1*(r*np.cos(ph))[:,None]+t2*(r*np.sin(ph))[:,None]+N*np.sqrt(1-u)[:,None]).astype('f4'); o=sc.run(X.astype('f4'),d,output=1); hits.append((o['primID'].astype('i4'),o['u'].astype('f4'),o['v'].astype('f4'),((d*FN[o['primID']]).sum(1)<0)))
        for bn in range(bounces):
            VL=np.zeros((len(AP),3)); VL[:n]=L[:K][inv]
            if len(g): gl=L[K:KG].reshape(-1,2,3).mean(1); VL[n:]=np.repeat(gl,8,0)
            RA=AA*VL; nw=np.zeros_like(L)
            for pid,u,v,front in hits:
                T_=AT[pid]; q=RA[T_[:,0]]*(1-u-v)[:,None]+RA[T_[:,1]]*u[:,None]+RA[T_[:,2]]*v[:,None]; q=np.where((pid<0)[:,None],s.sky if bn==0 else 0,np.where(front[:,None],q,0)); nw+=q
            L=nw/len(hits); tot+=L
        if s.shell: # big plain walls and ceilings: the grain of the light samples is evened out between neighbours
            me=np.zeros(n,bool); [me.__setitem__(slice(a,b),True) for a,b in s.shell]; q=T[me[T[:,0]]]; e=np.unique(np.sort(inv[np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,0]]])],1),axis=0); e=e[e[:,0]!=e[:,1]]; on=np.zeros(len(tot),bool); on[inv[me]]=True
            for _ in range(3):
                S_=np.zeros_like(tot); W_=np.zeros(len(tot)); np.add.at(S_,e[:,0],tot[e[:,1]]); np.add.at(S_,e[:,1],tot[e[:,0]]); np.add.at(W_,e[:,0],1); np.add.at(W_,e[:,1],1); k=on&(W_>0); tot[k]=tot[k]*.4+S_[k]/W_[k][:,None]*.6
        tot=tot*s.gain+s.fill; s.Lv=tot[:K][inv]; s.Lg=tot[K:KG].reshape(-1,2,3) if len(g) else None; s.cubes=tot[KG:].reshape(-1,12,3).round(3).tolist()
        if len(g) and any(x[0]=='own' for x in s.G): # loose fruit: the few light samples of a piece deep in the heap must not leave it black
            ow=np.concatenate([np.full(len(x[2]),x[0]=='own') for x in s.G]); Q=g['q'][ow]; L_=s.Lg[ow].copy()
            for i in range(len(Q)): k=np.abs(Q-Q[i]).max(1)<.3; L_[i]=np.maximum(s.Lg[ow][i],np.median(s.Lg[ow][k],0)*.8)
            s.Lg[ow]=L_
        if verbose: print(s.no,'verts',n,'unique',K,'goods',len(g),'light mean',tot[:K].mean().round(3),'p10/p90',np.percentile(tot[:K].mean(1),[10,50,90]).round(2))
    def boost(s,f,k):
        """more light where f(points) says so (behind the doors of the drinks wall)"""
        V=np.concatenate(s.V); m=f(V['P']); s.Lv[m]*=k
        if s.Lg is not None: g=np.concatenate([x[2] for x in s.G]); s.Lg[f(g['q'])]*=k
    def lmean(s):
        o=[]
        for n in s.lay: o.append(lin(np.asarray(S(LAY[n][0]).surf[LAY[n][1]*512:(LAY[n][1]+1)*512])).mean((0,1)) if n else np.ones(3))
        return o
    # out
    def atlas(s,W=2048,maxh=8192,gap=8):
        im=s.cimg; od=sorted(range(len(im)),key=lambda i:-im[i].size[1]); x=y=gap//2; rh=0; pos=[None]*len(im)
        for i in od:
            w,h=im[i].size
            if x+w+gap//2>W: x=gap//2; y+=rh+gap; rh=0
            pos[i]=[x,y,w,h]; x+=w+gap; rh=max(rh,h)
        H=int(math.ceil((y+rh+gap)/128)*128); A=np.zeros((H,W,3),'u1')
        for i,(x,y,w,h) in enumerate(pos): e=np.pad(np.asarray(im[i]),((gap//2,gap//2),(gap//2,gap//2),(0,0)),'edge'); A[y-gap//2:y+h+gap//2,x-gap//2:x+w+gap//2]=e
        s.cells=pos; s.A=Image.fromarray(A); return s.A
    def write(s,out,door,inn,di,pc,deep=None,extra=None,quality=92):
        A=s.atlas(); W,H=A.size; V=np.concatenate(s.V); P=V['P']; c=(P.min(0)+P.max(0))/2; q=int(min(5000,32000/np.abs(P-c).max())); a=np.zeros(len(V),SV); a['p']=np.round((P-c)*q); a['g']=np.round(np.clip(V['g'],-1,2)*1000); a['n']=np.round(V['N']*127); a['m']=V['m']; a['c']=V['c']; a['l'][:,:3]=np.round(np.sqrt(np.clip(s.Lv,0,4)/4)*255); a['l'][:,3]=255; k=V['m']==21; C=np.array(s.cells,float); t=V['t'].copy(); 
        if k.any(): ce=C[V['cell'][k]]; t[k]=(ce[:,:2]+.5+np.clip(t[k],0,1)*(ce[:,2:]-1))/[W,H]
        a['t']=t; B=bytearray(); parts={}
        def put(n,b):
            while len(B)%4: B.append(0)
            parts[n]=[len(B),len(b)]; B.extend(b)
        put('sv',a.tobytes()); put('si',np.concatenate(s.I).astype('<u4').tobytes())
        for i in (0,1): put(f'd{i}',(np.concatenate(s.leaf[i]) if s.leaf[i] else np.zeros((0,3))).astype('<u4').tobytes())
        g=np.concatenate([x[2] for x in s.G]) if s.G else np.zeros(0,GD)
        if len(g): g['l2'][:,:3]=np.round(np.sqrt(np.clip(s.Lg[:,1],0,4)/4)*255); g['l'][:,:3]=np.round(np.sqrt(np.clip(s.Lg[:,0],0,4)/4)*255); assert g['a'].max()<256 and len(s.cells)<256,len(s.cells)
        put('goods',g.tobytes()); lg=[r if r is not None else [0]*13 for r in s.lg]; put('glass',np.array(s.gl+lg,'<f4').tobytes())
        for nm,gls,sh in s.shapes: v,i=s.placed(sh); put('v_'+nm,v.tobytes()); put('i_'+nm,i.astype('<u2').tobytes())
        used=[n for n in s.lay if n]; n=max(i for i,x in enumerate(s.lay) if x)+1; M=np.concatenate([S(LAY[x][0]).surf[LAY[x][1]*512:(LAY[x][1]+1)*512] if x else np.full((512,512,3),128,'u1') for x in s.lay[:n]])
        r3=lambda x:round(float(x),4); J=dict(floor=s.floor,atlas=[W,H],cells=[[int(v) for v in p] for p in s.cells],shapes=[[a,b] for a,b,_ in s.shapes],parts=parts,solid=s.solid,layers=n,H=s.H,o=list(s.o),ex=list(s.ex),ey=list(s.ey),c=[r3(x) for x in c],q=q,pc=pc,door=door,inn=inn,di=di,poly=[list(p) for p in s.poly]+[list(s.poly[0])],R=r3(np.linalg.norm(P-c,axis=1).max()+.3)); J.update({'deep':deep} if deep else {}); J.update(extra or {})
        ids=[-1]*len(s.cells)
        for k_,i_ in s.cid.items():
            if isinstance(k_,tuple) and k_[0]=='34' and len(k_)==2: ids[i_]=int(k_[1])
        J['ids']=ids; J['cubes']=s.cubes
        if s.names: J['names']={str(k):v for k,v in s.names.items()}
        if s.rails: J['rails']=[dict(ax=r['ax'],s=r['s'],c=r3(r['c']),z=r3(r['z']),a=r3(r['a']),b=r3(r['b']),h=r['h'],L=[[r3(e) for e in r['L'][0]],[r3(e) for e in r['L'][-1]]],cols=[dict(al=r3(o['al']),w=r3(o['w']),k=str(o['k'])) for o in r['cols']]) for r in s.rails]
        def wp(im,q): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); return base64.b64encode(b.getvalue()).decode()
        z=zlib.compressobj(9,zlib.DEFLATED,-15); d={'b':base64.b64encode(z.compress(bytes(B))+z.flush()).decode(),'a':wp(A,quality),'m':wp(Image.fromarray(M),85)}
        s.B=bytes(B); s.J=J; s.M=M; json.dump(J,open(out+'.J.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(d,open(out+'.pack.json','w')); A.save(out+'_a.png'); Image.fromarray(M).save(out+'_m.png'); print(out,'bin',len(B)//1000,'kB, pack',sum(map(len,d.values()))//1000,'kB, atlas',A.size,'cells',len(s.cells),'tris',sum(map(len,s.I)),'layers',n); return J
