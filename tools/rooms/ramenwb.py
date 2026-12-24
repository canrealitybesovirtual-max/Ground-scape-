"""white balance of the ramen bowl picture (room 12, cell 3): writes sr/ramen_a_t.png copy, data2/hd-ramen.js, data2/ramen-*.js"""
import json,io,base64,sys,glob
import numpy as np
from PIL import Image
G=sys.argv[1]; go=len(sys.argv)>2
def rd(p):
    t=open(p,encoding='utf8').read(); i=t.index('=')+1; d=json.JSONDecoder().raw_decode(t[i:]); return t[:i],d[0],t[i+d[1]:]
def pic(b): return Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB')
def wb(im,k):
    A=np.asarray(im).copy(); x,y,w,h=[int(v*k) for v in (1208,4,500,375)]; c=A[y:y+h,x:x+w].astype(float)/255; L=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)*[1.16,.95,.86]
    Y=(L*[.2126,.7152,.0722]).sum(2,keepdims=True); L=np.clip(L*np.maximum(Y,1e-4)**-.15,0,1); A[y:y+h,x:x+w]=np.clip(np.where(L<=.0031308,L*12.92,1.055*L**(1/2.4)-.055)*255+.5,0,255); return Image.fromarray(A)
s=Image.open('../sr/ramen_a_t.png').convert('RGB'); ph=[p for p in glob.glob(G+'/data2/ramen-*.js')][0]; a0,d,a1=rd(ph); dd=json.loads(d['t']); b0,h,b1=rd(G+'/data2/hd-ramen.js'); A,Hh=pic(dd['a']),pic(h['a'])
df=lambda p,q: float(np.abs(np.asarray(p).astype(int)-np.asarray(q)).mean()); print('hd vs source',df(Hh,s),'phone vs half source',df(A,s.resize(A.size,Image.LANCZOS)))
S2=wb(s,1)
if not go:
    o=Image.new('RGB',(1000,750)); o.paste(s.crop((1208,4,1708,379)),(0,0)); o.paste(S2.crop((1208,4,1708,379)),(500,0)); o.paste(A.crop((604,2,854,190)).resize((500,375)),(0,375)); o.paste(Hh.crop((1208,4,1708,379)),(500,375)); o.save('cmp/bowl.png')
else:
    def enc(im,n):
        for q in range(94,60,-2):
            f=io.BytesIO(); im.save(f,'WEBP',quality=q,method=6)
            if f.tell()*4/3<=n*1.03: break
        print('q',q,f.tell()); return base64.b64encode(f.getvalue()).decode()
    h['a']=enc(S2,len(h['a'])); open(G+'/data2/hd-ramen.js','w',encoding='utf8').write(b0+json.dumps(h,ensure_ascii=False,separators=(',',':'))+b1)
    dd['a']=enc(wb(A,.5),len(dd['a'])); d['t']=json.dumps(dd,ensure_ascii=False,separators=(',',':')); open(ph,'w',encoding='utf8').write(a0+json.dumps(d,ensure_ascii=False)+a1)
    print('after: hd vs new source',df(pic(h['a']),S2),'phone',df(pic(dd['a']),S2.resize(A.size,Image.LANCZOS)))
