# Extrai do texto do PDF (pdftotext sem -layout) as 62 datas do cronograma -> conteudo/cronograma.json
import re, json, sys
t=open(sys.argv[1],encoding='utf8').read()
t=re.sub(r'(?m)^[ \t]+|[ \t]+$','',re.sub(r'[ \t]+',' ',t))
DISC={'Conhecimentos específicos':'esp','Português':'port','Matemática / Raciocínio Lógico':'mat','Direito Adm. e Constitucional':'dir','Informática':'info'}
dias=[]
for pg in t.split('\f'):
    m=re.search(r'SEMANA (\d\d) / (\d{4}) / (.+)\n+(\d\d)/(\d\d) • (\w+)',pg)
    if not m: continue
    sem,ano,fase,d,mes,dow=m.groups(); L=[x.strip() for x in pg[m.end():].split('\n') if x.strip()]
    dia=dict(data=f'{ano}-{mes}-{d}',diaSemana=dow,semana=int(sem),fase=fase.strip(),blocos=[],revisoes=[],taf='',aviso='')
    J='\n'.join(L); J=re.sub(r'GCM MUCAMBO.*|^\d\d$','',J,flags=re.M)
    P=list(re.finditer(r'^('+'|'.join(map(re.escape,DISC))+r') \| (\d+) min$',J,re.M))
    if P: dia['aviso']=' '.join(J[:P[0].start()].split())
    for i,p in enumerate(P):
        fim=P[i+1].start() if i+1<len(P) else re.search(r'^(QUESTÕES|Sem questões)',J,re.M).start()
        c=J[p.end():fim].strip().split('\n'); corpo=' '.join(c[1:]); a=corpo.split('Atividade:')
        dia['blocos'].append(dict(disc=DISC[p[1]],min=int(p[2]),titulo=c[0],desc=a[0].strip(),atividade=a[1].strip()))
    q=re.search(r'QUESTÕES \| (\d+) em (\d+) min',J); dia['questoesPdf']=int(q[1]) if q else 0
    k=re.search(r'Simulado (parcial|completo) • (\d+)',J)
    if k: dia['simulado']=dict(tipo=k[1],n=int(k[2]),meta=int(re.search(r'Meta: (\d+)%',J)[1]))
    dia['tipo']='estudo' if P else ('simulado' if k else 'descanso')
    for r in re.finditer(r'(R\d+) • (\d\d)/(\d\d) \(10 min\)',J): dia['revisoes'].append(dict(tipo=r[1],de=f"{2026 if r[3]=='12' else 2027}-{r[3]}-{r[2]}"))
    f=re.search(r'TAF \(se estiver recuperado\): (.+)',J); dia['taf']=f[1] if f else ''
    dias.append(dia)
# mapa das 93 unidades do edital
un={}
for m in re.finditer(r'\[ \] ([PMDIE]\d\d) (.+?) \|\s+([\d/, \n]+)',t,re.S):
    un[m[1]]=dict(nome=' '.join(m[2].split()),datas=[f"{2026 if x[3:]=='12' else 2027}-{x[3:]}-{x[:2]}" for x in re.findall(r'\d\d/\d\d',m[3])])
json.dump(dict(prova='2027-02-21',corteLegislacao='2026-12-07',dias=dias,unidades=un),open(sys.argv[2],'w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(dias),dias[0]['data'],dias[-1]['data'],len(un)); 
from collections import Counter; print(Counter(d['tipo'] for d in dias),Counter(len(d['blocos']) for d in dias), sum(len(d['revisoes']) for d in dias))
