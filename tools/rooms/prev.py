# quick picture of a built room (own light) without the browser
import sys
from roomkit import *
import view
def soup_of(r,goods=True):
    A=r.atlas(); W,H=A.size; V=np.concatenate(r.V); T=np.concatenate(r.I+r.leaf[0]+r.leaf[1]); C=lin(V['c'][:,:3]); E=V['c'][:,3:]/255.; c=np.where((V['m']==22)[:,None],C*E*7,C*r.Lv+C*E*2.2); k=V['m']==21; ce=np.array(r.cells,float) if r.cells else np.zeros((1,4)); t=V['t'].copy(); 
    if k.any(): q=ce[V['cell'][k]]; t[k]=(q[:,:2]+.5+np.clip(t[k],0,1)*(q[:,2:]-1))/[W,H]
    out=[[V['P'][T],t[T],c[T],V['m'][T[:,0]]]]
    if goods and r.G:
        g=np.concatenate([x[2] for x in r.G]); R=lambda i:np.array([(ce[i][0]+.5)/W,(ce[i][1]+.5)/H,(ce[i][2]-1)/W,(ce[i][3]-1)/H])
        for i,q in enumerate(g):
            S_,I=r.placed(r.shapes[q['s']][2]); M=rotm(q['r']); X=(S_['p']*q['sz'])@M.T+q['q']; k=S_['k']; ra,rb=R(q['a']),R(q['b']); rr=np.where((k==1)[:,None],rb,ra); uv=np.where((k==3)[:,None],S_['t'],rr[:,:2]+S_['t']*rr[:,2:]); ma=np.where(k==2,20,21); z=np.clip(S_['p'][:,2:3],0,1); n=(S_['n']/127./np.maximum(q['sz'],1e-6)); n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
            col=np.where(((k==2)|(k==3))[:,None],lin(q['c'][:3]),1.)*(r.Lg[i,1]*(1-z)+r.Lg[i,0]*z)*(.5+.5*np.clip(-n[:,1:2],0,1)+.22*np.clip(n[:,2:3],-1,1)); out.append([X[I],uv[I],col[I],ma[I[:,0]]])
    M=np.concatenate([S(LAY[x][0]).surf[LAY[x][1]*512:(LAY[x][1]+1)*512] if x else np.full((512,512,3),128,'u1') for x in r.lay[:max([i for i,x in enumerate(r.lay) if x]+[0])+1]]); return [np.concatenate([o[i] for o in out]) for i in range(4)],np.asarray(A),M
def shots(r,cams,out,W=800,H=500,ex=1.22):
    s,A,M=soup_of(r); ims=[view.cam(s,A,M,c[0],c[1],c[2] if len(c)>2 else 0,c[3] if len(c)>3 else 72,W,H,ex) for c in cams]; n=2; rows=[np.concatenate(ims[i:i+n]+[np.zeros_like(ims[0])]*(n-len(ims[i:i+n])),1) for i in range(0,len(ims),n)]; Image.fromarray(np.concatenate(rows)).save(out)
