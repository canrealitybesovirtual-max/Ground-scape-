"""Cuts the sounds of rain, roofs, steps, doors and machines out of CC0 recordings and writes data2/sound-<hash>.js together with those of the first pack.
Freesound (CC0, the mp3 previews as src/<number>.mp3): 380651 rain (BonnyOrbit), 521017 rain on an umbrella (richwise), 834029 steps on steel (IENBA), 787465 steps in puddles (pascalcolors),
195906 automatic sliding door (klangfabrik), 363166 escalator (jpeek345), 636034 drink machine (doom.blu).
python3 tools/sound2.py <folder of the day and night game> <folder of the first night game> <game folder to write to>   needs numpy and ffmpeg"""
import numpy as np,subprocess,base64,json,glob,hashlib,sys,os
SR=32000;OUT='cut';os.makedirs(OUT,exist_ok=True)
def load(f,sr=SR): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
def filt(x,lo=0,hi=0,o=3):
    X=np.fft.rfft(x);q=np.maximum(np.fft.rfftfreq(len(x),1/SR),1e-3);g=np.ones(len(q))
    if lo: g*=1/np.sqrt(1+(lo/q)**(2*o))
    if hi: g*=1/np.sqrt(1+(q/hi)**(2*o))
    return np.fft.irfft(X*g,len(x))
def limit(x,th,win=.004): # soft peak limiter: loud single hits come down, the rest stays
    n=int(win*SR);e=np.abs(x);k=np.ones(n*2+1);m=np.array([e[max(0,i-n):i+n+1].max() for i in range(0,len(e),16)]);m=np.interp(np.arange(len(e)),np.arange(len(m))*16,m)
    g=np.where(m>th,(th/np.maximum(m,1e-9))**.7,1);g=np.convolve(np.pad(g,n,mode='edge'),np.hanning(2*n+1)/np.hanning(2*n+1).sum(),'valid');return x*g[:len(x)]
def loop(x,L,xf): # one turn of L seconds, its end melted into what comes before its start, written out a little longer than one turn
    n=int(L*SR);k=int(xf*SR);s=x[k:k+n].copy();a=np.sin(np.linspace(0,np.pi/2,k));s[-k:]=s[-k:]*np.cos(np.linspace(0,np.pi/2,k))+x[:k]*a;return np.concatenate([s,s[:int(.456*SR)]])
def rms(x,db): return x*10**(db/20)/x.std()
def put(nm,x,br,**m):
    x=np.asarray(x);p=abs(x).max()
    if p>.98: x=x*.98/p
    f=f"{OUT}/{nm}.wav";import wave
    w=wave.open(f,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-c:a','libmp3lame','-b:a',f'{br}k','-ar',str(SR),f'{OUT}/{nm}.mp3'],check=True)
    b=open(f'{OUT}/{nm}.mp3','rb').read();N[nm]={**m,'b':base64.b64encode(b).decode()};print(nm,round(len(x)/SR,2),'s',len(N[nm]['b'])//1000,'kB rms %.1f peak %.1f'%(20*np.log10(x.std()),20*np.log10(abs(x).max())))
N={}
# rain on the street: 380651, low traffic rumble taken out (the town has its own)
x=load('src/380651.mp3')[int(22.5*SR):int(34*SR)];x=filt(x,320,0,2);put('rain',rms(limit(loop(x,7,1.2),x.std()*5),-24.4),40,len=7.0)
# rain on stretched cloth: 521017 under an umbrella
x=load('src/521017.mp3')[int(12*SR):int(21*SR)];x=filt(x,170,0,2);put('roof',rms(limit(loop(x,7,1.),x.std()*5.5),-24.4),40,len=7.0)
# steps on a steel plate 834029, steps through puddles 787465: one step per half second
def steps(n,f,lo,at,br,db,hi=0):
    x=filt(load(f),lo,hi,2);o=np.zeros(int(len(at)*.5*SR)+int(.136*SR));
    for i,t in enumerate(at):
        s=x[int((t-.012)*SR):int((t+.40)*SR)].copy();s[:int(.006*SR)]*=np.linspace(0,1,int(.006*SR));k=int(.12*SR);s[-k:]*=np.linspace(1,0,k)**1.5;s*=10**(db/20)/np.sqrt((s**2).mean());a=int((i*.5+.02)*SR);o[a:a+len(s)]+=s
    o=limit(o,.7,.002);put(n,o,br,n=len(at),slot=.5)
A={"iron":[0.613,1.12,1.625,2.205,3.28,3.775],"pud":[0.568,1.278,1.883,2.618,4.048,5.455],"open":[[0.48,1.75],[3.35,4.15]],"close":[[5.16,6.75],[8.1,9.1]]} # where the steps begin, which pieces of the door are kept (seconds in the recordings)
steps('step_iron','src/834029.mp3',140,A['iron'],40,-23.5);steps('step_pud','src/787465.mp3',260,A['pud'],48,-25)
# an automatic sliding door 195906: opening and closing, the long middle of the run left out
x=filt(load('src/195906.mp3'),150,0,2)
def splice(parts,xf=.18):
    o=x[int(parts[0][0]*SR):int(parts[0][1]*SR)].copy()
    for a,b in parts[1:]:
        s=x[int(a*SR):int(b*SR)].copy();k=int(xf*SR);t=np.linspace(0,np.pi/2,k);o[-k:]=o[-k:]*np.cos(t)+s[:k]*np.sin(t);o=np.concatenate([o,s[k:]])
    o[:200]*=np.linspace(0,1,200);k=int(.15*SR);o[-k:]*=np.linspace(1,0,k);return o
o=splice(A['open']);c=splice(A['close']);sl=2.75;d=np.zeros(int(2*sl*SR)+4000);d[int(.02*SR):int(.02*SR)+len(o)]=o;d[int((sl+.02)*SR):int((sl+.02)*SR)+len(c)]=c;print('open',len(o)/SR,'close',len(c)/SR)
d=limit(d/d[np.abs(d)>1e-4].std()*.063,.45);put('door',d,40,n=2,slot=sl,dur=[round(len(o)/SR,2),round(len(c)/SR,2)])
# an escalator 363166: .8 s from step to step, as at half a metre a second
x=filt(load('src/363166.mp3'),90,0,2)[int(5.6*SR):int(10*SR)];put('escal',rms(limit(loop(x,.805*4,.805),x.std()*4),-24.4),32,len=3.22)
# the hum of a drink machine 636034
x=filt(load('src/636034.mp3'),70,3500,2)[int(6*SR):int(10*SR)];put('hum',rms(loop(x,2.7,.5),-24.4),32,len=2.7)
# from the first pack, needed at night too
import re
def pack(d):
    f=glob.glob(d+'/data2/sound-*.js')[0];s=open(f).read();j=json.loads(s[s.index('=')+1:s.rindex('}')+1]);return f,json.loads(j['t'])['s']
fP,sP=pack(sys.argv[1]);fN,sN=pack(sys.argv[2])
# dry steps (first pack): in some the tip of the shoe slapped louder than the heel, a sixth of a second late against the picture. Weak heels are cut off, loud tips turned down
open(OUT+'/dry0.mp3','wb').write(base64.b64decode(sP['step_dry']['b']));x=load(OUT+'/dry0.mp3',SR);n,w=sP['step_dry']['n'],int(sP['step_dry']['slot']*SR);x=np.pad(x,(0,max(0,n*w-len(x))));o=np.zeros(n*w+int(.136*SR))
for i in range(n):
    q=x[i*w:(i+1)*w].copy();a=np.abs(q);k=a.max();h=int(np.argmax(a>.12*k));p1=a[h:h+int(.07*SR)].max();r=h+int(.07*SR);j=r+int(a[r:].argmax());p2=a[j]
    if p1<.4*k: b=int(np.argmax(a[r:]>.35*k))+r-int(.008*SR);q=np.concatenate([np.zeros(h),q[b:]])[:w];q[h:h+64]*=np.linspace(0,1,64)
    elif p2>.6*p1: g=np.ones(w);g[j-int(.03*SR):]=.6*p1/p2;g=np.convolve(np.pad(g,320,mode='edge'),np.ones(641)/641,'valid');q*=g
    a=np.abs(q);q*=.62/a.max();q[-160:]*=np.linspace(1,0,160);o[i*w:i*w+len(q)]=q
put('step_dry',o,48,n=n,slot=.5)
S={k:v for k,v in sN.items() if k!='train'};S['signal']={**sP['signal'],'at':.15};S.update(N)
for k in ('city_night','road_night','roof','hall','signal','escal','hum'): S[k]['r']=16000 # next to nothing above 8 kHz in these: phones unpack them at 16 kHz
new=sum(len(v['b']) for k,v in S.items() if k not in sN);print('new in all',new//1000,'kB, taken out',len(sN['train']['b'])//1000,'kB')
t=json.dumps({'s':S},separators=(',',':'));h=hashlib.sha256(t.encode()).hexdigest()[:10];nm=f'sound-{h}'
W=sys.argv[3]
for f in glob.glob(W+'/data2/sound-*.js'): os.remove(f)
open(f'{W}/data2/{nm}.js','w').write(f'__D2["{nm}.json"]='+json.dumps({'t':t})+';');print(nm,os.path.getsize(f'{W}/data2/{nm}.js'))
g=open(W+'/game.html').read();g2=re.sub(r'data2/sound-[0-9a-f]{10}\.json',f'data2/{nm}.json',g);assert g2.count(nm)==1;open(W+'/game.html','w').write(g2)
