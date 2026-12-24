"""poses.py <no> out.json name,x,y,dir,pitch[,fov] ...   room metres; dir in degrees, 0 = along the room's x, 90 = along its y. u:name,u,v,dir,pitch = street metres (dir 0 = +u, 90 = +v)"""
import re,json,sys,math
s=open('../wt/L/game.html').read(); m=re.search(r'const SITE *= *\{[^;]*?\}',s).group(0); c=[float(x) for x in re.search(r'c: *\[([^\]]*)\]',m).group(1).split(',')]; turn=float(re.search(r'turn: *(-?[\d.]+)',m).group(1)); cu,su=math.cos(math.radians(turn)),math.sin(math.radians(turn))
xz=lambda u,v:(c[0]+u*cu-v*su,c[1]+u*su+v*cu)
no=sys.argv[1]; r=re.search(rf"^ROOMS\.add\('{no}', ([\d.]+), .*$",s,re.M); 
if r: g=lambda k:[float(v) for v in re.search(rf'"{k}":\[([^\]]*)\]',r.group(0)).group(1).split(',')]; o,ex,ey=g('o'),g('ex'),g('ey'); fl=float(r.group(1))
L=[]
for a in sys.argv[3:]:
    st=a.startswith('u:'); n,x,y,d,p,*f=a[2*st:].split(','); x,y,d,p=map(float,(x,y,d,p)); q={'id':n}
    dx,dy=math.cos(math.radians(d)),math.sin(math.radians(d))
    if st: u,v,du,dv=x,y,dx,dy
    else: u,v=o[0]+ex[0]*x+ey[0]*y,o[1]+ex[1]*x+ey[1]*y; du,dv=ex[0]*dx+ey[0]*dy,ex[1]*dx+ey[1]*dy; q['y']=fl
    X,Z=xz(u,v); a_,b_=du*cu-dv*su,du*su+dv*cu; q.update(x=round(X,3),z=round(Z,3),yaw=round(math.degrees(math.atan2(-a_,-b_)),1),pitch=p)
    if f: q['fov']=float(f[0])
    L.append(q)
json.dump(L,open(sys.argv[2],'w')); print(len(L))
