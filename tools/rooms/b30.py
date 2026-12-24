import sys
from parts import *
from prev import shots
FL=1.18; H=2.65; O=(-42.5,-113.85); XE,YN=12.65,11.3
# ground plan: the cut corner with the doors, the street front, the bay with the big window
P0,P1=(.42,3.078),(2.513,1.05); poly=[P0,P1,(7.95,1.05),(7.95,.42),(XE,.42),(XE,YN),(.42,YN)]
shopsurf((203,191,166))
r=Room('30','seven',poly,H,O,floor=FL,seed=30); r.sky=.5
bad=lambda t,n,m:((t[:,:,2]<.004).all(1)&(n[:,2]>.9))|((t[:,:,2]>2.6).all(1))
F=lambda b,extra=None,**k:Fix('34',b,drop=(lambda t,n,m:bad(t,n,m)|extra(t,n,m)) if extra else bad,**k)
brand=[(238,122,32),(8,140,72),(214,40,44)]
wall_=(240,240,237); 
slab(r,poly,0,'terrazzo',g=.8,scale=1.2); slab(r,poly,H,'panel',up=False,g=.05,scale=1.82)
t=np.array([.7183,-.6957]); n=np.array([.6957,.7183]); bl=np.array([-.26,2.79]); D=lambda s,d:bl+t*s+n*d; qs,qe=.49,2.82
c0=np.array(P0); s_=lambda s:(D(s,.68)-c0)@t  # along the inner corner wall
wallq(r,P0,P1,0,H,'',wall_,[(s_(qs),s_(qe),0,2.0)]); slot(r,P0,P1,(s_(qs),s_(qe),0,2.0),.12,'',(196,199,200),sill=False)
r.quad((*D(qs,.55),0),(*D(qe,.55),0),(*D(qe,.68),0),(*D(qs,.68),0),'terrazzo',g=.8,scale=1.2)
wh=[(3.54-P1[0]+.03,7.04-P1[0]-.03,.12,2.1),(3.54-P1[0]+.03,7.04-P1[0]-.03,2.37,H)]; wallq(r,P1,(7.95,1.05),0,H,'',wall_,wh); [slot(r,P1,(7.95,1.05),h,.085,'',(190,193,195)) for h in wh]
r.quad((3.5,.975,H+.32),(3.5,.975,H),(7.1,.975,H),(7.1,.975,H+.32),'',(232,232,230)) # edge of the ceiling behind the top light, seen from the street
wallq(r,(7.95,1.05),(7.95,.42),0,H,'',wall_)
sw=(8.44-7.95,12.6-7.95,.46,H); wallq(r,(7.95,.42),(XE,.42),0,H,'',wall_,[sw]); slot(r,(7.95,.42),(XE,.42),sw,.06,'',(226,228,229)); r.quad((8.3,.37,H+.3),(8.3,.37,H),(12.8,.37,H),(12.8,.37,H+.3),'',(232,232,230))
wallq(r,(XE,.42),(XE,YN),0,H,'',wall_); wallq(r,(XE,YN),(.42,YN),0,H,'',wall_); wallq(r,(.42,YN),P0,0,H,'',wall_)
for a,b,h in [(P0,P1,[(s_(qs),s_(qe))]),(P1,(7.95,1.05),()),((7.95,1.05),(7.95,.42),()),((7.95,.42),(XE,.42),()),((XE,.42),(XE,YN),()),((XE,YN),(.42,YN),()),((.42,YN),P0,())]: skirt(r,a,b,holes=h)
# street glass: panes, bars and the backs of the films
g=.3
for a,b in [(3.54,4.32),(4.32,6.16),(6.16,7.04)]:
    for z0,z1 in [(.12,2.1),(2.37,2.88)]: r.pane((b,.96,z0),(a,.96,z0),(a,.96,z1),(b,.96,z1),g)
for x in (4.32,6.16): r.box(x-.045,x+.045,.962,1.0,.0,H,'',(206,209,211),faces='xXY')
r.quad((6.11,.972,.3),(4.37,.972,.3),(4.37,.972,1.32),(6.11,.972,1.32),'',(214,220,217)); r.box(3.54,7.04,.962,1.0,2.1,2.37,'',(206,209,211),faces='zY')
NN=[8.44,9.59,10.74,11.86,12.79]
for a,b in zip(NN[:3],NN[1:4]):
    for z0,z1 in [(.44,2.06),(2.06,2.95)]: r.pane((b,.35,z0),(a,.35,z0),(a,.35,z1),(b,.35,z1),g)
    r.quad((b-.07,.36,.5),(a+.07,.36,.5),(a+.07,.36,1.32),(b-.07,.36,1.32),'',(214,220,217))
r.quad((12.79,.36,.44),(11.86,.36,.44),(11.86,.36,H),(12.79,.36,H),'',(236,238,238))
for x in NN[1:4]: r.box(x-.04,x+.04,.352,.41,.44,H,'',(222,224,226),faces='xXY')
r.box(8.44,11.86,.352,.41,2.02,2.1,'',(222,224,226),faces='zZY')
# automatic doors: fixed side lights in the frame, two leaves
def bar(s0,s1,d0,d1,z0,z1,col=(192,195,197)):
    p=lambda s,d,z:(*D(s,d),z); r.quad(p(s0,d0,z0),p(s1,d0,z0),p(s1,d0,z1),p(s0,d0,z1),'',col,flip=False); r.quad(p(s1,d1,z0),p(s0,d1,z0),p(s0,d1,z1),p(s1,d1,z1),'',col)
    r.quad(p(s0,d1,z0),p(s0,d0,z0),p(s0,d0,z1),p(s0,d1,z1),'',col); r.quad(p(s1,d0,z0),p(s1,d1,z0),p(s1,d1,z1),p(s1,d0,z1),'',col); r.quad(p(s0,d0,z1),p(s1,d0,z1),p(s1,d1,z1),p(s0,d1,z1),'',col); r.quad(p(s1,d0,z0),p(s0,d0,z0),p(s0,d1,z0),p(s1,d1,z0),'',col)
def pane(s0,s1,d,z0,z1): return [*D(s0,d),z0,*D(s1,d),z0,*D(s1,d),z1,*D(s0,d),z1,g]
M=[qs,qs+.5,qs+1.16,qs+1.82,qe]
for i in (0,3): r.gl.append(pane(M[i],M[i+1],.57,.04,2.0)); bar(M[i],M[i+1],.55,.6,0,.07)
bar(qs,qe,.5,.62,2.0,2.09)
hot,op=r.cell(street('30:hot').resize((156,192))),r.cell(street('30:open').resize((184,192))); auto=r.cell(pic(200,200,'#fff',[('e',4,4,196,196,'#0d7a43'),('t','自動',100,72,60,'#fff',K,'mm'),('t','ドア',100,134,60,'#fff',K,'mm')]))
dash=r.cell(pic(480,56,'#f2f4f2',[('l',20+i*48,50,38+i*48,6,'#20302a',9) for i in range(10)]))
def pics(s0,s1,z0,z1,d,c,out=True):
    p=lambda s,z:(*D(s,d),z); out and r.quad(p(s0,z0),p(s1,z0),p(s1,z1),p(s0,z1),cell=c); q=lambda s,z:(*D(s,d+.004),z); r.quad(q(s1,z0),q(s0,z0),q(s0,z1),q(s1,z1),cell=c)
for i in (0,1):
    r.cur=i; a,b=M[i+1],M[i+2]; bar(a,b,.51,.545,0,.09); bar(a,b,.51,.545,1.93,2.0); bar(a,a+.04,.51,.545,.09,1.93); bar(b-.04,b,.51,.545,.09,1.93); r.lg[i]=pane(a+.04,b-.04,.53,.09,1.93)
    pics(a+.05,b-.05,1.09,1.19,.522,dash); pics(a+.16,a+.5,1.44,1.86,.522,(hot,op)[i]); pics(a+.27,a+.39,1.24,1.36,.522,auto)
r.cur=None
for i in (0,3): pics(M[i]+.03,M[i+1]-.03,1.1,1.18,.575,dash,False)
# fixtures
NMS=[a[0] for a in S('34').J['shapes']]
def stock(F,D0=0,skip=8,stack=(),seed=3):
    """fills a fixture up: a front piece where only the second row is left, one more column where a gap is wide enough (one hole in `skip` stays), and a second layer of what stacks well and has room under the next board"""
    rn=np.random.default_rng(seed); nm=[a[0] for a in F.R.J['shapes']]; add=[]; ax=F.rails[0]['ax']; ay=1-ax; zs=sorted({round(x['z'],2) for x in F.rails}); q=F.G['q']; w,d,h=F.G['sz'].T; free=lambda p,sz:not any((abs(a['q'][ax]-p[ax])<(a['sz'][0]+sz[0])/2-.012) and abs(a['q'][ay]-p[ay])<(a['sz'][1]+sz[1])/2-.012 and abs(a['q'][2]-p[2])<.02 for a in add)
    def new(i,al=None,de=None,x=None,dz=0.,keep=None):
        o=F.G[i].copy(); 
        if al is not None: o['q'][ax]=al
        if de is not None: o['q'][ay]=x['c']-de*x['s']
        o['q'][2]+=dz; o['r'][0]+=rn.uniform(-.03,.03)
        if keep is not None: o['keep']=keep
        if free(o['q'],o['sz']): add.append(o); return 1
        return 0
    cnt=[0,0,0]
    for x in F.rails:
        D=D0 or abs(x['c'])-.02; de=(x['c']-q[:,ay])*x['s']; z1=min([z for z in zs if z>x['z']+.05]+[x['z']+.26]); on=np.where((q[:,ax]>x['a']-.03)&(q[:,ax]<x['b']+.03)&(de>0)&(de<D)&(q[:,2]>x['z']-.03)&(q[:,2]<z1-.04))[0]
        if not len(on): continue
        z0=q[on,2].min(); top=x['z']>1.15 and not D0; C=[]
        for i in on[np.argsort(q[on,ax],kind='stable')]:
            if C and q[i,ax]-q[C[-1][0],ax]<min(.022,w[i]*.4): C[-1].append(i)
            else: C.append([i])
        C=[sorted(c,key=lambda i:(round(de[i],2),q[i,2])) for c in C]; ff=min(de[c[0]]-d[c[0]]/2 for c in C)
        for c in C: # the front piece is gone: the row moves up
            i=c[0]
            if de[i]-d[i]/2>ff+.55*d[i] and rn.integers(skip): cnt[0]+=sum(new(j,de=ff+d[i]/2,x=x,keep=0) for j in c if abs(de[j]-de[i])<.012)
        E=[(x['a']-.004,None)]+[(None,c) for c in C]+[(x['b']+.004,None)]; r1=lambda e,sg:e[0] if e[1] is None else q[e[1][0],ax]+sg*w[e[1][0]]/2
        for a,b in zip(E,E[1:]): # room for one more column
            u,v=r1(a,1),r1(b,-1); c=a[1] or b[1]; W=w[c[0]]+.006; n=int((v-u)/W)
            for k in range(n):
                if not rn.integers(skip): continue
                al=u+W*(k+.5) if a[1] else v-W*(k+.5); t=sum(new(j,al=al,de=de[j]-(de[c[0]]-d[c[0]]/2-ff),x=x) for j in c); cnt[1]+=t>0
                if t: x['cols'].append(dict(al=float(al),w=float(w[c[0]]),k=next((o['k'] for o in x['cols'] if abs(o['al']-q[c[0],ax])<.03),x['cols'][0]['k'])))
        x['cols'].sort(key=lambda o:o['al'])
        o=[(F.G[i],i) for i in on]; al2=[a for a in add if x['a']-.03<a['q'][ax]<x['b']+.03 and 0<(x['c']-a['q'][ay])*x['s']<D and abs(a['q'][2]-z0)<.02]
        for a in [F.G[i] for i in on]+al2: # second layer
            if nm[a['s']] not in stack or abs(a['q'][2]-z0)>.02: continue
            t=(x['c']-a['q'][ay])*x['s']-a['sz'][1]/2-ff
            if t>a['sz'][1]*1.5 or (top and nm[a['s']]!='cup') or 2*a['sz'][2]>(.25 if top else z1-.02-.045-z0+.01): continue
            if any(abs(b['q'][2]-a['q'][2]-a['sz'][2])<.03 and np.abs(b['q'][:2]-a['q'][:2]).max()<.03 for b in F.G[on]): continue
            n=a.copy(); n['q'][2]+=n['sz'][2]+.001; n['q'][:2]+=rn.uniform(-.003,.003,2); n['r'][0]+=rn.uniform(-.2,.2) if nm[a['s']]=='cup' else rn.uniform(-.03,.03); add.append(n); cnt[2]+=1
    if add: F.G=np.concatenate([F.G,np.array(add,F.G.dtype)])
    F.added=cnt; return F
def thin(F,far=()):
    """what nobody can see goes: boxes deep inside a stack (three full rows, the top layer and both sides stay). On phones bags show two rows, and of the heavy shapes in `far` only the first row above the lowest board"""
    q=F.G['q']; w,d,h=F.G['sz'].T; nm=np.array([a[0] for a in F.R.J['shapes']])[F.G['s']]; out=np.zeros(len(q),bool); zb=min(x['z'] for x in F.rails)
    for x in F.rails:
        de=(x['c']-q[:,1])*x['s']; on=np.where((q[:,0]>x['a']-.03)&(q[:,0]<x['b']+.03)&(de>0)&(de<abs(x['c'])-.02)&(q[:,2]>x['z']-.03)&(q[:,2]<x['z']+.21))[0]; Q=q[on]
        for i in on:
            dx=Q[:,0]-q[i,0]; dy=np.abs(de[on]-de[i]); dz=Q[:,2]-q[i,2]; low=np.abs(dz)<.015; rank=(low&(np.abs(dx)<.03)&(de[on]<de[i]-.01)).sum()
            if nm[i]=='box' and rank>2 and ((np.abs(dz-h[i])<.012)&(np.abs(dx)<.02)&(dy<.012)).any() and (low&(dy<.03)&(dx>.02)&(dx<w[i]+.03)).any() and (low&(dy<.03)&(dx<-.02)&(dx>-w[i]-.03)).any(): out[i]=True
            if nm[i]=='bag' and rank>2 and x['z']<1.15: out[i]=True  # a fourth row behind three
            if (nm[i]=='bag' and rank>1) or (nm[i] in far and rank>0 and x['z']>zb+.1): F.G['keep'][i]=1
    F.G=F.G[~out]; F.thinned=int(out.sum()); return F
white=lambda *C:lambda c,m:np.where(np.any([np.abs(c*255-np.array(q)).max(1)<1.5 for q in C],0)[:,None],np.array([240,242,241])/255,c)
mag=F((.13,.62,1.2,5.34,0,2.0),lambda t,n,m:(t[:,:,0]<.18).all(1)&(t[:,:,2].max(1)>1.29)|((t[:,:,0]<.162).all(1)&(t[:,:,2].min(1)>.98)),o=(.16,3.27))  # without the wall board and its posters: the window behind is open
def rack(c,m):
    v=np.round(c*255); o=c.copy(); o[np.any([np.abs(v-q).max(1)<1.5 for q in ((185,190,192),(143,149,152),(141,147,150))],0)]=np.array([236,238,237])/255; o[np.abs(v-(76,81,84)).max(1)<1.5]=np.array([214,217,216])/255; return o
mag.tint(rack); g_=mag.G; fr=[i for i in range(len(g_)) if not ((np.abs(g_['q'][:,2]-g_['q'][i,2])<.03)&(np.abs(g_['q'][:,1]-g_['q'][i,1])<.03)&(g_['q'][:,0]>g_['q'][i,0]+.004)).any()]
g_=g_[fr].copy(); g_['q']+=np.array([-.063,.11,.16],'f4'); g_['r'][:,1]=-.1; g_['a']=51+(g_['a']-51+3)%8; g_['b']=g_['a']; mag.G=np.concatenate([mag.G,g_[g_['q'][:,1]<1.95]])  # a second cover peeps over every stack
r.use(mag,5.29,1.052,1)            # magazines along the front window
case=F((8.1,9.01,1.06,5.2,0,2.4),lambda t,n,m:(t[:,:,0]>8.985).all(1),o=(9,3.13)).tint(white((28,154,82),(18,146,78)))
def decks(F_):
    "three more boards between the old ones (a fourth over the lunch boxes); the upper layer of the desserts moves up onto them"
    g=F_.G; q=g['q']; nm=np.array(NMS)[g['s']]; add=[]; up=lambda k,dz,dx,phone=None:(lambda n:(n['q'].__setitem__((slice(None),2),n['q'][:,2]+dz),n['q'].__setitem__((slice(None),0),n['q'][:,0]+dx),n['r'].__setitem__((slice(None),0),n['r'][:,0]+rn.uniform(-.05,.05,len(n))),add.append(n)))(g[k].copy())
    rn=np.random.default_rng(8); at=lambda n,z:(nm==n)&(np.abs(q[:,2]-z)<.02)
    for n,z,dz,dx in (('oni',1.04,.145,.012),('oni',1.33,.145,.012),('tray',.74,.15,.02)): up(at(n,z)&(q[:,0]<-.27),dz,dx)
    up((at('tray',.35)|at('tray',.40))&(q[:,0]<-.4),.195,.125); g=g[~((nm=='oni')&(q[:,0]>-.29+.04*(q[:,2]>1.2)))]; q=g['q']; nm=np.array(NMS)[g['s']]
    for z,dx in ((1.11,.012),(1.40,.012)): k=at('des',z); g['q'][k,2]=(1.185,1.475)[z>1.2]+.001; g['q'][k,0]+=dx
    F_.G=np.concatenate([g]+add); R0={round(x['z'],2):[y for y in F_.rails if abs(y['z']-x['z'])<.02] for x in F_.rails}; new=[]
    for z,c,src,half in ((.545,-.598,.75,(0,1)),(.89,-.543,.75,(1,)),(1.185,-.492,1.05,(0,1)),(1.475,-.457,1.34,(0,1))):
        for x in R0[src]:
            if int(x['b']>1) not in half: continue
            y=json.loads(json.dumps(x)); y.update(c=c,z=z+.01,h=.036)
            if z==.545: on=F_.G[(np.abs(F_.G['q'][:,2]-z)<.02)&(F_.G['q'][:,1]>x['a'])&(F_.G['q'][:,1]<x['b'])]; f0=on['q'][:,0].min(); y['cols']=[dict(al=float(v['q'][1]),w=.225,k=int(v['a'])) for v in sorted(on[on['q'][:,0]<f0+.05],key=lambda v:v['q'][1])]
            new.append(y)
    F_.rails+=new; F_.decks=[(z,c,(-2.,1.99) if len(h)==2 else (.0,1.99)) for z,c,_,h in ((.545,-.598,0,(0,1)),(.89,-.543,0,(1,)),(1.185,-.492,0,(0,1)),(1.475,-.457,0,(0,1)))]
stock(case,.6,skip=6); case.c[case.m==22,3]=62; case.c[(case.m==21)&(case.c[:,3]==191),3]=110; decks(case)
for y_ in (3.75,7.86):
    v=r.use(case,XE,y_,0); n0=r.n-len(v); k=np.where((v['c'][:,:3]==(230,234,234)).all(1))[0]; r.shell+=[(n0+a[0],n0+a[-1]+1) for a in np.split(k,np.where(np.diff(k)>1)[0]+1)]  # the grain of the light is evened out on the white back
    for z,c,(a,b) in case.decks:
        r.box(XE+c+.012,XE-.062,y_+a,y_+b,z-.022,z,'',(233,235,234),faces='zZ',step=.5); r.box(XE+c,XE+c+.012,y_+a,y_+b,z-.028,z+.01,'',(240,242,241),faces='xXzZ',step=.67)
poster=lambda t,n,m:(t[:,:,0]>7.062).all(1)|(t[:,:,0]<1.638).all(1)  # the picture frames on the end boards: goods stand there now
gA=F((1.55,7.15,3.8,4.75,0,1.6),poster,o=(4.35,4.27)); gB=F((1.55,7.15,1.95,2.85,0,1.6),poster,o=(4.35,2.41))
STK=('cup','tin','bean','toma','cond','fish','lcan','box'); yellow=white((242,197,49))
stock(gA,stack=STK).tint(yellow); thin(gA,('apc','bleach','drain','mcb','lcan','tin')); stock(gB,stack=STK).tint(yellow); thin(gB)
# the ends of the shelves are stocked too: single bays cut out of the long ones, each with a back board, two posts and a base of its own
def end(x,y,bay,back,**k):
    x0,sd=bay; f=F((x0-.02,x0+.92,*((2.4,2.86) if sd=='B+' else (1.94,2.42) if sd=='B-' else (4.26,4.76)),0,1.6),lambda t,n,m:(np.abs(t[:,:,1]-(4.27 if sd=='A+' else 2.41))<.045).all(1)|(t[:,:,2]<.112).all(1),o=(x0+.45,4.27 if sd=='A+' else 2.41))
    f.G=f.G[np.abs(f.G['q'][:,0])<.44]; [c.__setitem__('cols',[o for o in c['cols'] if abs(o['al'])<.44]) for c in f.rails]; stock(f,stack=STK,**k).tint(yellow); q=f.G['q']
    for c in f.rails: # each board filled evenly to both sides
        on=(q[:,2]>c['z']-.03)&(q[:,2]<c['z']+.18); u=(q[on,0]-f.G['sz'][on,0]/2).min(); v=(q[on,0]+f.G['sz'][on,0]/2).max(); sh=-(u+v)/2; q[on,0]+=sh; [o.__setitem__('al',o['al']+sh) for o in c['cols']]
    f.G['keep'][f.G['s']==NMS.index('box')]=0; thin(f); d=1 if back else -1; r.use(f,x,y,(0 if back else 2) if sd[1]=='+' else (2 if back else 0))
    b=lambda x0,x1,a0,a1,z0,z1,c,fc,**q:r.box(x0,x1,*sorted((y+d*a0,y+d*a1)),z0,z1,'',c,faces=fc,**q); fr='Y' if back else 'y'
    b(x-.45,x+.45,.001,.012,.1,1.38,(228,231,230),'xXZ'+fr,step=.45); b(x-.44,x+.44,.012,.36,0,.112,(74,79,82),'xX'+fr,step=.5)
    for e in (-1,1): b(x+e*.45-.014,x+e*.45+.014,0,.03,0,1.4,(238,240,240),'xXZ'+fr,step=.7)
    return f
r.use(gA,5.0,5.75,1); r.use(gB,7.1,5.75,1); r.use(gA,9.25,5.75,3)
yF,yB=5.75-2.722,5.75+2.722
ends=[end(5.0,yF,(3.45,'B-'),0),end(7.1,yF,(5.25,'B+'),0),end(9.25,yF,(4.35,'B-'),0),end(5.0,yB,(4.35,'B+'),1),end(7.1,yB,(3.45,'B-'),1),end(9.25,yB,(1.65,'A+'),1)]
def band(c,m):
    o=c.copy(); sat=c.max(1)-c.min(1); bu=(c[:,2]>c[:,0]+.12)&(c[:,2]>c[:,1])&(sat>.2); gr=(c[:,1]>c[:,0]+.12)&~bu&(sat>.2); o[gr]=np.array(brand[1])/255; o[bu]=np.array(brand[0])/255; return o
back_=lambda c,m:np.where((np.abs(c*255-np.array((58,63,67))).max(1)<1.5)[:,None],np.array([150,156,158])/255,c)  # white inside of the drinks wall
cool=F((.9,7.08,.06,1.02,0,2.64),lambda t,n,m:(t[:,:,1]<.17).all(1),o=(4,.16)).tint(band); stock(cool,.6).tint(back_); cool.c[cool.m==22,3]=46; r.use(cool,9.55,YN,2)
co2=F((.9,4.02,.06,1.02,0,2.64),lambda t,n,m:(t[:,:,1]<.17).all(1),o=(2.5,.16)).tint(band); stock(co2,.6,seed=4).tint(back_); co2.c[co2.m==22,3]=46; r.use(co2,5.02,YN,2)
# deeper rows of the drinks wall: a picture strip per door and deck, 11 cm behind the front row, painted from the shop's own bottles and cans
def rowpic(kind,wide,h,W=640,seed=1):
    import copy,view; from prev import soup_of
    G=cool.G; k=(G['s']==NMS.index(kind))&(G['sz'][:,2]<h+.004)&(G['sz'][:,0]<wide+.002)&(G['sz'][:,0]>wide-.002); g=G[k]; rn=np.random.default_rng(seed); _,u=np.unique(g['a'],return_index=True); g=g[u]; p=wide+.009; L=.98; o=[]
    for j in (1,0):
        i=-1; x=-.06+j*p/2
        while x<L+.05:
            i+=1; t=g[rn.integers(len(g))] if i%4==0 else t; c=t.copy(); c['q']=(x+rn.uniform(-.002,.002),-.075*j,0); c['r'][0]+=rn.uniform(-.1,.1); o.append(c); x+=p
    f=copy.copy(cool); f.T=np.zeros((1,3),int); f.P=np.zeros((1,3))-[0,9,0]; f.N=np.array([[0,1.,0]]); f.g=np.array([.2]); f.m=np.array([20]); f.t=np.zeros((1,2)); f.c=np.array([[150,156,158,0]],'u1'); f.G=np.array(o,G.dtype); f.gl=[]
    q=Room('30','x',[(0,0),(1,0),(1,1)],1.,(0,0)); q.use(f,0,0,0,rails=False); q.quad((2,-.2,-.1),(-1,-.2,-.1),(-1,-.2,1),(2,-.2,1),'',(150,156,158),step=9); q.Lv=np.ones((q.n,3))*.9; q.Lg=np.ones((len(o),2,3))*[[[.82]],[[1.]]][0]; q.Lg[:,1]*=.62; n=len(o)//2; q.Lg[:n+1]*=.72
    s_,A,M=soup_of(q); H=int(round(W*h/L)); X,Z=np.meshgrid(L-(np.arange(W*2)+.5)/W/2*L,h-(np.arange(H*2)+.5)/H/2*h); O_=np.stack([X.ravel(),np.full(X.size,1.),Z.ravel()],1); im=view.render(s_,A,M,O_,np.tile([0,-1.,0],(X.size,1)),(H*2,W*2)); return Image.fromarray(im).resize((W,H),Image.LANCZOS).filter(ImageFilter.GaussianBlur(.6))
RP=[(rowpic('bottle',.066,.222),.222),(rowpic('can',.066,.124,seed=2),.124)]; RC=[r.cell(p) for p,_ in RP]
def behind(F_,X,Y,y=.468):
    for i,x in enumerate(F_.rails):
        g=F_.G; k=(g['q'][:,0]>x['a'])&(g['q'][:,0]<x['b'])&(np.abs(g['q'][:,2]-x['z'])<.05)
        if x['z']<.3 or not k.any(): continue
        z=g['q'][k,2].min(); j=0 if x['z']<1.2 else 1; h=RP[j][1]; w=(x['b']-x['a'])/.98; u=(i*.37)%1*(1-w); r.quad((X-x['a'],Y-y,z),(X-x['b'],Y-y,z),(X-x['b'],Y-y,z+h),(X-x['a'],Y-y,z+h),cell=RC[j],uv=(u,0,u+w,1),step=.36,flip=True)
behind(cool,9.55,YN); behind(co2,5.02,YN); r.box(3.5,3.53,YN-.77,YN,0,2.36,'',(238,240,240),faces='xyZ',step=.4)  # the open side of the drinks wall is closed
desk=F((4.5,9.02,5.66,8.02,0,1.975),lambda t,n,m:(t[:,:,1]>7.99).all(1)|(t[:,:,0]>8.99).all(1),o=(6.8,8)).tint(lambda c,m:np.where((m==2)[:,None],np.array([100,88,80])/255,band(c,m)))
for i in np.where(desk.G['s']==NMS.index('man'))[0]:
    o=desk.G[i]; lv=int(o['q'][2]>1.2)+int(o['q'][2]>1.35)
    if lv<2: o['s']=NMS.index(('bun3','bun2')[(lv+int(round(float(o['q'][0])*8.3)))%2]); o['sz']=(.082,.078,.043); o['c'][:3]=((214,150,86),(190,120,60))[lv]
r.use(desk,.42,6.75,1)
r.quad((2.64,8.965,0),(1.8,8.965,0),(1.8,8.965,.9),(2.64,8.965,.9),'birch',(100,88,80)); r.quad((1.0,8.965,0),(.43,8.965,0),(.43,8.965,.86),(1.0,8.965,.86),'',(214,216,217))
cop=F((3.8,4.75,9.55,10.24,0,1.7),lambda t,n,m:(t[:,:,1]>10.235).all(1),o=(4.25,10.25)); r.use(cop,.43,9.85,1); atm=F((5.05,5.645,9.45,10.24,0,2.2),lambda t,n,m:(t[:,:,0]>5.64).all(1),o=(5.65,9.85)); r.use(atm,2.75,YN-.01,1)
bas=F((.3,.72,6.05,6.7,0,1.0),o=(.5,6.4)); r.use(bas,3.0,1.5,0); ext=F((.15,.6,5.55,5.9,0,1.),lambda t,n,m:(t[:,:,0]<.165).all(1),o=(.16,5.72)); r.use(ext,.42,3.45,0)
matd=(1.55+.0)
# lights, air, signs under the ceiling
glow=[]
def strip(r,x0,x1,y0,y1,z,col=(255,253,248),em=1.,body=(236,237,236),drop=.05):
    "ceiling light as in parts.py; its white sides glow a little (put on after the bake, so that they do not leave spots on the ceiling)"
    n0=r.n
    r.box(x0,x1,y0,y1,z-drop,z,'',body,faces='xXyY'); r.quad((x0,y1,z-drop),(x1,y1,z-drop),(x1,y0,z-drop),(x0,y0,z-drop),'',body,step=9); glow.append((n0,r.n)); i=.012; r.quad((x0+i,y1-i,z-drop-.001),(x1-i,y1-i,z-drop-.001),(x1-i,y0+i,z-drop-.001),(x0+i,y0+i,z-drop-.001),'lamp',col,em=em,step=.6)
for y in (2.6,4.5,6.4,8.3): strip(r,3.4,11.4,y-.06,y+.06,H)
for y in (4.9,7.6): strip(r,1.0,2.3,y-.06,y+.06,H)
strip(r,8.6,12.2,1.1,1.2,H); strip(r,2.4,7.4,1.95,2.05,H,em=.8)
def acface(n=300):
    im=Image.new('RGB',(n*2,n*2),(238,238,236)); d=ImageDraw.Draw(im); q=2*n/.95; m=lambda *v:[(e+.475)*q for e in v]
    for k in range(4):
        d.rounded_rectangle(m(-.33,-.425,.33,-.35),.03*q,fill=(206,208,207)); d.rounded_rectangle(m(-.315,-.412,.315,-.366),.02*q,fill=(62,65,67)); d.rounded_rectangle(m(-.315,-.392,.315,-.366),.012*q,fill=(150,153,153)); im=im.rotate(90); d=ImageDraw.Draw(im)
    d.rounded_rectangle(m(-.29,-.29,.29,.29),.035*q,fill=(214,216,215)); d.rounded_rectangle(m(-.283,-.283,.283,.283),.03*q,fill=(232,233,231))
    for i in range(17): z=-.24+i*.03; d.rectangle(m(-.25,z-.0085,.25,z+.0085),fill=(150,154,155))
    d.rectangle(m(-.006,-.25,.006,.25),fill=(232,233,231)); return im.resize((n,n),Image.LANCZOS)
acf=r.cell(acface())
def ac(x,y,h=.42): r.box(x-h,x+h,y-h,y+h,H-.035,H,'',(238,238,236),faces='xXyY'); r.quad((x-h,y+h,H-.035),(x+h,y+h,H-.035),(x+h,y-h,H-.035),(x-h,y-h,H-.035),cell=acf)
ac(6.05,3.55); ac(8.2,7.35); ac(3.4,8.9)
def aisle(a,e,c): return r.cell(pic(640,176,c,[('t',a,320,76,86,'#fff',K,'mm',600),('t',e,320,142,28,'#fff',M_,'mm',600)]))
for x,y,a,e,c in [(6.05,4.6,'お菓子','Snacks','#e8731c'),(6.05,7.2,'カップめん・食品','Instant food','#c9202c'),(8.2,4.6,'日用品・化粧品','Daily goods','#0a7d45'),(8.2,7.2,'パン','Bread','#b9741f'),(10.6,5.75,'おにぎり・お弁当','Rice balls · Lunch boxes','#0a7d45')]: hang(r,x,y,.92,.25,2.12,aisle(a,e,c),0)
# picture boards on the walls
name=r.cell(pic(760,220,'#fff',[('t','セブン-イレブン',380,86,92,'#1c5a3a',K,'mm',700),('r',40,150,720,166,'#ee7a20'),('r',40,170,720,186,'#088c48'),('r',40,190,720,206,'#d6282c')])); 
menu=r.cell(pic(900,300,'#7a2418',[('t','揚げたて',30,46,48,'#ffe9b0',K),('t','から揚げ棒',30,120,36,'#fff',B),('t','168円',360,120,36,'#ffe9b0',K),('t','コロッケ',30,176,36,'#fff',B),('t','95円',360,176,36,'#ffe9b0',K),('t','フランク',30,232,36,'#fff',B),('t','159円',360,232,36,'#ffe9b0',K),('t','中華まん',500,46,48,'#ffe9b0',K),('t','肉まん',500,120,36,'#fff',B),('t','148円',760,120,36,'#ffe9b0',K),('t','ピザまん',500,176,36,'#fff',B),('t','158円',760,176,36,'#ffe9b0',K),('t','あんまん',500,232,36,'#fff',B),('t','148円',760,232,36,'#ffe9b0',K)]))
cof=r.cell(pic(900,300,'#2b1c14',[('t','セブンカフェ',34,60,62,'#fff',K),('t','挽きたて 淹れたて',34,124,34,'#d9b98a',M_),('t','ホット R',34,196,38,'#fff',B),('t','120円',300,196,42,'#ffd37a',K),('t','アイス R',34,250,38,'#fff',B),('t','140円',300,250,42,'#ffd37a',K),('e',620,60,820,260,'#f3efe8'),('e',650,90,790,230,'#4a2b1b'),('e',690,118,750,170,'#8a5a38')]))
for y0,y1,c in [(4.75,6.25,cof),(6.4,7.9,menu),(8.0,9.0,name)]: sign(r,(.42,y1),(.42,y0),2.0,2.5 if c!=name else 2.29,c,.03,em=.15 if c==menu else .35)
sign(r,(3.72,YN),(3.32,YN),1.2,1.72,r.cell(pic(400,520,'#fff',[('r',0,0,400,96,'#0a7d45'),('t','お客様へ',200,48,52,'#fff',K,'mm'),('t','トイレをご利用の際は',200,170,33,'#222',M_,'mm'),('t','店員に声を',200,226,33,'#222',M_,'mm'),('t','おかけください',200,282,33,'#222',M_,'mm'),('t','防犯カメラ作動中',200,420,38,'#c81e28',K,'mm')])))
leafdoor(r,(2.02,YN),(1.1,YN),2.0,text=r.cell(pic(260,80,'#e9ebec',[('t','関係者以外立入禁止',130,40,27,'#c81e28',B,'mm',245)])))
emg=r.cell(pic(480,160,'#0b8a4a',[('r',150,14,330,146,'#fff'),('t','非常口',405,80,44,'#fff',K,'mm',130),('e',222,30,248,56,'#0b8a4a'),('l',236,60,226,96,'#0b8a4a',20),('l',226,96,200,128,'#0b8a4a',11),('l',228,94,252,122,'#0b8a4a',11),('l',238,66,266,80,'#0b8a4a',9),('l',232,68,206,84,'#0b8a4a',9),('t','←',75,80,80,'#fff',K,'mm')]))
sign(r,P0+(np.array(P1)-c0)*(s_(1.35)/np.linalg.norm(np.array(P1)-c0)),c0+t*s_(1.95),2.2,2.4,emg,.03,em=.8)
# place to eat at the big window
r.box(8.5,12.5,.43,.82,.97,1.0,'birch',(255,255,255),.4,faces='yYxXZz'); 
for x in (8.6,10.5,12.4): r.box(x-.02,x+.02,.5,.76,0,.97,'',(190,193,195))
for x in (9.0,9.8,11.0,11.8): stool(r,x,1.12,.7,.17)
for x in (9.4,11.4): r.box(x-.05,x+.05,.43,.5,1.02,1.14,'',(238,238,236)); 
sign(r,(XE,.95),(XE,1.65),1.35,1.75,r.cell(pic(560,320,'#fff',[('r',0,0,560,84,'#ee7a20'),('t','イートインコーナー',280,42,46,'#fff',K,'mm',530),('t','ご利用は30分以内で',280,150,40,'#222',B,'mm'),('t','お願いいたします',280,205,40,'#222',B,'mm'),('t','7:00 – 21:00',280,275,40,'#0a7d45',K,'mm')])))
b1,b2=[r.cell(pic(240,300,c,[('t',a,120,120,54,'#fff',K,'mm',220),('t',e,120,190,26,'#fff',M_,'mm')])) for a,e,c in (('燃えるごみ','Burnable','#c9462c'),('ビン・カン','Bottles · Cans','#2a6fb0'))]
for x,c in ((8.12,b1),):
    r.box(7.98,8.36,.86,1.36,0,.95,'',(226,228,229)); r.quad((8.365,.92,.4),(8.365,1.3,.4),(8.365,1.3,.86),(8.365,.92,.86),cell=b1); r.box(7.98,8.36,1.4,1.9,0,.95,'',(226,228,229)); r.quad((8.365,1.46,.4),(8.365,1.84,.4),(8.365,1.84,.86),(8.365,1.46,.86),cell=b2)
# rain mat inside the doors
p=lambda s,d,z=.006:(*D(s,d),z); r.quad(p(qs+.35,.85),p(qe-.35,.85),p(qe-.35,2.0),p(qs+.35,2.0),'mat',(255,255,255),scale=1.)
for c in ((5.2,2.1),(11.9,9.9),(2.9,10.6)): x,y=c; r.turn(x,y,[(0,H-.09),(.05,H-.085),(.06,H-.05),(.06,H)],'',(34,35,37),n=14)
# what cannot be walked through
r.wall(.42,YN,*P0); a,b=D(qs,.68),D(qs+.5,.6); r.wall(*P0,*D(qs,.68)); r.wall(*D(qs,.6),*D(qs+.5,.6)); r.wall(*D(qs+1.82,.6),*D(qe,.6)); r.wall(*D(qs,.68),*D(qs,.55)); r.wall(*D(qe,.55),*D(qe,.68)); r.wall(*D(qe,.68),*P1); r.wall(*P1,7.95,1.05); r.wall(7.95,1.05,7.95,.42); r.wall(7.95,.42,XE,.42); r.wall(XE,.42,XE,YN); r.wall(XE,YN,.42,YN)
for b in [(3.2,7.4,1.05,1.56,0,1.3),(4.52,5.48,2.58,8.92,0,1.45),(6.62,7.58,2.58,8.92,0,1.45),(8.77,9.73,2.58,8.92,0,1.45),(XE-.9,XE,1.7,9.92,0,2.1),(3.4,XE,YN-.88,YN,0,2.4),(2.15,3.0,YN-.6,YN,0,2.0),(.42,1.1,9.4,10.3,0,1.2),(1.72,2.75,4.45,8.96,0,1.05),(.42,1.0,4.6,8.96,0,2.),(8.5,12.5,.42,.82,0,1.02),(7.95,8.37,.86,1.9,0,.95),(2.8,3.2,1.2,1.85,0,.7)]: r.block(*b)
miss=[]
def light(rays):
    r.probes=[(1.54,6.65),(9.5,9.85),(6.12,5.2)]; r.fill=.12; r.bake(rays=rays,bounces=4,lamp=43.)
    k=0
    for v in r.V:
        for a,b in glow: v['c'][max(a-k,0):max(b-k,0),3]=100
        k+=len(v)
    r.boost(lambda P:P[:,1]>YN-.82,[1.21,1.3,1.38])
    g=np.concatenate([x[2] for x in r.G]); q=g['q']; L0=r.Lg.copy(); o=np.argsort(q[:,2],kind='stable'); zz=q[o,2]
    for i in range(len(q)): # a single piece right under a lamp strip must not flash up among its neighbours
        c=o[np.searchsorted(zz,q[i,2]-.03):np.searchsorted(zz,q[i,2]+.03)]; d=q[c,:2]-q[i,:2]; a=float(g['r'][i,0]); c=c[(np.abs(d).max(1)<.36)&(np.abs(d@[math.sin(a),-math.cos(a)])<.03)]  # its own row only
        if len(c)>3: m=np.median(L0[c],0); r.Lg[i]=np.clip(L0[i],m*.6,m*1.45)
    k=(q[:,0]>2.)&(q[:,0]<2.45)&(q[:,1]>4.95)&(q[:,1]<6.1)&(q[:,2]>1.)&(q[:,2]<1.55); r.Lg[k]=np.maximum(r.Lg[k],[.75,.68,.55])  # even warm light in the hot food case
    V=np.concatenate(r.V); P=V['P']; fr=np.abs(V['N'][:,2])<.3
    for x in r.rails: # the price cards take the light of this room
        ax=x['ax']; k=np.where(fr&(np.abs(P[:,1-ax]-x['c'])<.03)&(P[:,2]<x['z']+.01)&(P[:,2]>x['z']-.07)&(P[:,ax]>x['a']-.05)&(P[:,ax]<x['b']+.05)&(V['N'][:,1-ax]*x['s']>.5))[0]
        if len(k):
            for l in x['L']: j=k[np.abs(P[k,ax]-l[0]).argsort()[:4]]; l[1:]=[float(e) for e in np.sqrt(np.clip(r.Lv[j].mean(0),0,4)/4)]
        else: miss.append(x['z'])
if __name__=='__main__':
    light(256 if len(sys.argv)>1 else 64)
    shots(r,[((1.9,2.5,1.5),48,-8),((3.9,9.9,1.55),245,-5),((11.2,1.9,1.5),135,-6),((3.4,3.3,1.5),205,0),((10.7,3.2,1.5),100,-4),((7.4,9.3,1.5),160,-3)],'b30.png')
    if len(sys.argv)>1: r.write('o30',[list(map(float,D(qs+.5,.56))),list(map(float,D(qs+1.82,.56)))],[.6957,.7183],[.7183,-.6957],[6.05,5.2,1.5],extra={'shop':True,'see':[[8,1,0,1]]})
