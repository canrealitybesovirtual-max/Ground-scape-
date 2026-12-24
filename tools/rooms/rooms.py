# reads the walk-in rooms of the game back into arrays
import re,json,base64,zlib,numpy as np
L='/tmp/claude-0/s/455936828217/scratchpad/wt/L/'
_s=None
def src():
    global _s
    if _s is None: _s=open(L+'game.html',encoding='utf-8').read()
    return _s
F={'34':'store-9a7bbdde61','12':'ramen-bbd65113aa','41':'hall-f1d28855e4'}
def head(no):
    s=src(); m=re.search(r"ROOMS\.add\('%s', ([\d.]+), "%no,s); d,e=json.JSONDecoder().raw_decode(s[m.end():]); return float(m.group(1)),d,s[m.end()+e:m.end()+e+200]
def pack(no):
    t=open(L+'data2/'+F[no]+'.js',encoding='utf-8').read(); i=t.index('={')+1; d=json.JSONDecoder().raw_decode(t[i:])[0]
    import gzip
    return json.loads(gzip.decompress(base64.b64decode(d['t'])) if d.get('z') else d['t'])
def load(no):
    fl,J,_=head(no); d=pack(no); B=zlib.decompress(base64.b64decode(d['b']),-15); return fl,J,B,d
SV=np.dtype([('p','<i2',3),('g','<i2'),('n','i1',3),('m','i1'),('t','<f4',2),('c','u1',4),('l','u1',4)])
GD=np.dtype([('s','u1'),('a','u1'),('b','u1'),('keep','u1'),('q','<f4',3),('sz','<f4',3),('r','<f4',2),('c','u1',4),('l','u1',4),('l2','u1',4)])
def sv(J,B): o,l=J['parts']['sv']; return np.frombuffer(B,SV,l//28,o)
def ix(J,B,n='si'): o,l=J['parts'][n]; return np.frombuffer(B,'<u4',l//4,o)
def goods(J,B): o,l=J['parts']['goods']; return np.frombuffer(B,GD,l//48,o)

import io
from PIL import Image
SH=np.dtype([('p','<f4',3),('n','i1',3),('k','i1'),('t','<f4',2)])
lin=lambda c:(np.asarray(c)/255.)**2.2
def shape(J,B,nm):
    o,l=J['parts']['v_'+nm]; v=np.frombuffer(B,SH,l//24,o); o,l=J['parts']['i_'+nm]; return v,np.frombuffer(B,'<u2',l//2,o).reshape(-1,3)
def rotm(r):
    a,b,d,e=np.cos(r[0]),np.sin(r[0]),np.cos(r[1]),np.sin(r[1]); return np.array([[a,-b*d,b*e],[b,a*d,-a*e],[0,e,d]])
def soup(no,withgoods=True):
    """every triangle of a room: P (n,3,3), uv (n,3,2), col (n,3,3) linear incl. light, mat (n)"""
    fl,J,B,d=load(no); v=sv(J,B); I=ix(J,B).reshape(-1,3); q=J.get('q') or 5000; P=v['p']/q+np.array(J['c']); L=(v['l'][:,:3]/255.)**2*4; C=lin(v['c'][:,:3]); E=v['c'][:,3:4]/255.
    m=v['m']; c=np.where((m==22)[:,None],C*E*7,C*L+C*E*2.2)
    for n in ('d0','d1'): I=np.concatenate([I,ix(J,B,n).reshape(-1,3)])
    out=[[P[I],v['t'][I],c[I],m[I[:,0]]]]
    if withgoods:
        g=goods(J,B); W,H=J['atlas']; R=lambda i:np.array([(J['cells'][i][0]+.5)/W,(J['cells'][i][1]+.5)/H,(J['cells'][i][2]-1)/W,(J['cells'][i][3]-1)/H])
        for s,(nm,*_) in enumerate(J['shapes']):
            S,T=shape(J,B,nm)
            for r in g[g['s']==s]:
                M=rotm(r['r']); X=(S['p']*r['sz'])@M.T+r['q']; k=S['k']; ra,rb=R(r['a']),R(r['b']); rr=np.where((k==1)[:,None],rb,ra); uv=np.where((k==3)[:,None],S['t'],rr[:,:2]+S['t']*rr[:,2:]); ma=np.where(k==2,20,21); l=(r['l'][:3]/255.)**2*4; l2=(r['l2'][:3]/255.)**2*4; z=np.clip(S['p'][:,2:3],0,1); col=np.where(((k==2)|(k==3))[:,None],lin(r['c'][:3]),1.)*(l2*(1-z)+l*z)
                out.append([X[T],uv[T],col[T],ma[T[:,0]]])
    return J,d,[np.concatenate([o[i] for o in out]) for i in range(4)]
def pics(d):
    return [np.asarray(Image.open(io.BytesIO(base64.b64decode(d[k]))).convert('RGB')) for k in ('a','m')]
