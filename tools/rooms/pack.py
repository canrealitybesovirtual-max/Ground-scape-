"""pack.py <build name, e.g. o30> <key> <game folder>: puts a built room into data2 and the page"""
import json,sys,hashlib,re,glob,os
out,key,G=sys.argv[1:4]; J=json.load(open(out+'.J.json')); d=json.load(open(out+'.pack.json')); no=out[1:]; fl=J.pop('floor')
page=['solid','H','o','ex','ey','door','inn','di','poly','see','deep','front','own','pit','low','far','shop','hinge','z0','bb']; d['j']={k:v for k,v in J.items() if k not in page}; Jp={k:J[k] for k in page if k in J}
r4=lambda x: round(x,4) if isinstance(x,float) else [r4(v) for v in x] if isinstance(x,list) else x; Jp={k:r4(v) for k,v in Jp.items()}
t=json.dumps(d,ensure_ascii=False,separators=(',',':')); h=hashlib.sha1(t.encode()).hexdigest()[:10]; n=f'{key}-{h}'
for f in glob.glob(f'{G}/data2/{key}-??????????.js'): os.remove(f)
open(f'{G}/data2/{n}.js','w').write(f'__D2["{n}.json"]='+json.dumps({'t':t},ensure_ascii=False)+';')
p=open(G+'/game.html',encoding='utf8').read(); line=f"ROOMS.add('{no}', {fl}, {json.dumps(Jp,separators=(',',':'))}, async () => (await (await realFetch('data2/{n}.json')).json()), '{key}');\n"
m=re.search(rf"^ROOMS\.add\('{no}',.*\n",p,re.M)
if m: p=p[:m.start()]+line+p[m.end():]
else: a=list(re.finditer(r"^ROOMS\.add\('\d+',.*\n",p,re.M))[-1].end(); p=p[:a]+line+p[a:]
open(G+'/game.html','w',encoding='utf8').write(p); print(n,os.path.getsize(f'{G}/data2/{n}.js')//1000,'kB, line',len(line))
