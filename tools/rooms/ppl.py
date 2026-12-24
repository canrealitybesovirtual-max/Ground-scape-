"""ppl.py <no> specs.json : puts the people of a room into the plan. spec: id, i (which light probe), xy [x,y], dir (0 = along x, 90 = along y, room degrees), act, who, cloth, hair ..."""
import json,sys,re,math
no,sp=sys.argv[1:3]; J=json.load(open(f'o{no}.J.json')); G='../wt/L/game.html'; s=open(G,encoding='utf8').read(); i=s.index("  plan: [{")+8; P,n=json.JSONDecoder().raw_decode(s[i:]); m=re.search(rf"^ROOMS\.add\('{no}', ([\d.]+), .*'(\w+)'\);$",s,re.M); fl=float(m.group(1)); key=m.group(2); S=json.load(open(sp)); ids={q['id'] for q in S}; P=[p for p in P if p['id'] not in ids]
for q in S:
    q=dict(q); x,y=q.pop('xy'); d=math.radians(q.pop('dir')); z=q.pop('z',0); c=J['cubes'][q.pop('i')]; ex,ey,o=J['ex'],J['ey'],J['o']; du,dv=ex[0]*math.cos(d)+ey[0]*math.sin(d),ex[1]*math.cos(d)+ey[1]*math.sin(d)
    e=dict(id=q.pop('id'),who=q.pop('who'),cloth=q.pop('cloth'),hair=q.pop('hair'),u=round(o[0]+ex[0]*x+ey[0]*y,3),v=round(o[1]+ex[1]*x+ey[1]*y,3),yaw=round(math.degrees(math.atan2(du,-dv)),1),act=q.pop('act'),room=key,xyz=[x,y,z],**q,y=round(fl+z,3),cube=c); P.append(e)
s=s[:i]+json.dumps(P,ensure_ascii=False,separators=(',',':'))+s[i+n:]; open(G,'w',encoding='utf8').write(s); print(len(P),'people')
