s=open('../../../wt/R1n/game.html',encoding='utf8').read()
a="    sh ||= NOSH; r ||= 0; if (this.fz) a = b = c = d = this.fz;"
assert s.count(a)==1
s=s.replace(a,"    if (!this.fz) (window.__qq ||= []).push([this.no, ...a, ...b, ...c, ...d]);\n"+a)
open('bk/game.html','w',encoding='utf8').write(s)
