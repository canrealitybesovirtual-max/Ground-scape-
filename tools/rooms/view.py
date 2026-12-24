
# picture of a room: view.py out.png W H  cam  | plan
import sys,numpy as np,trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from PIL import Image
from rooms import *
def render(S,A,Mx,O,D,shape,ex=1.22):
    P,uv,col,mat=S; mesh=trimesh.Trimesh(P.reshape(-1,3),np.arange(len(P)*3).reshape(-1,3),process=False); R=RayMeshIntersector(mesh)
    loc,ray,tri=R.intersects_location(O,D,multiple_hits=False); out=np.zeros((len(O),3)); 
    a,b,c=[P[tri,i] for i in range(3)]; v0,v1,v2=b-a,c-a,loc-a; d=lambda x,y:(x*y).sum(1); d00,d01,d11,d20,d21=d(v0,v0),d(v0,v1),d(v1,v1),d(v2,v0),d(v2,v1); den=d00*d11-d01*d01+1e-18; w1=(d11*d20-d01*d21)/den; w2=(d00*d21-d01*d20)/den; w=np.stack([1-w1-w2,w1,w2],1)[...,None]
    U=(uv[tri]*w).sum(1); K=(col[tri]*w).sum(1); m=mat[tri]; tx=np.ones_like(K)
    q=m==21; h,wd=A.shape[:2]; t=U[q]; tx[q]=lin(A[(np.clip(t[:,1],0,.99999)*h).astype(int),(np.clip(t[:,0],0,.99999)*wd).astype(int)])
    q=m<20; n=Mx.shape[0]//512; t=U[q]%1; tx[q]=lin(Mx[np.minimum((t[:,1]*512).astype(int),511)+512*np.minimum(m[q],n-1),np.minimum((t[:,0]*512).astype(int),511)])
    c=1-np.exp(-K*tx*ex); out[ray]=np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055); return (np.clip(out,0,1)*255).astype('u1').reshape(shape+(3,))
def plan(S,A,Mx,zc,res=90,pad=.2):
    P=S[0]; lo=P.reshape(-1,3).min(0)[:2]-pad; hi=P.reshape(-1,3).max(0)[:2]+pad; W,H=((hi-lo)*res).astype(int); k=P[:,:,2].min(1)<zc; T=[s[k] for s in S]
    X,Y=np.meshgrid(lo[0]+(np.arange(W)+.5)/res,hi[1]-(np.arange(H)+.5)/res); O=np.stack([X.ravel(),Y.ravel(),np.full(X.size,zc)],1); D=np.tile([0,0,-1.],(X.size,1)); return render(T,A,Mx,O,D,(H,W)),lo,hi
def cam(S,A,Mx,p,yaw,pitch=0,fov=70,W=960,H=600,ex=1.22):
    y,pi=np.radians(yaw),np.radians(pitch); f=np.array([np.cos(y)*np.cos(pi),np.sin(y)*np.cos(pi),np.sin(pi)]); r=np.array([np.sin(y),-np.cos(y),0]); u=np.cross(r,f); t=np.tan(np.radians(fov/2)); X,Y=np.meshgrid((np.arange(W)+.5)/W*2-1,1-(np.arange(H)+.5)/H*2); D=f+r*(X.ravel()[:,None]*t)+u*(Y.ravel()[:,None]*t*H/W); D/=np.linalg.norm(D,axis=1)[:,None]; return render(S,A,Mx,np.tile(p,(len(D),1)).astype(float),D,(H,W),ex)
