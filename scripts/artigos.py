# Consulta rápida: python -X utf8 scripts/artigos.py cf88 37-41 144  (mostra os artigos do texto oficial)
import re,sys,os
t=open(os.path.join(os.path.dirname(__file__),'../fontes/lei-seca',sys.argv[1]+'.txt'),encoding='utf8').read().split('\n')
lim=int(os.environ.get('LIM','100000'))
def num(l):
    m=re.match(r'^[“"]?Art(?:igo)?\.? ?(\d[\d.]*)',l,re.I); return int(m[1].replace('.','')) if m else None
faixas=[tuple(map(int,(a+'-'+a).split('-')[:2])) if '-' not in a else tuple(map(int,a.split('-'))) for a in sys.argv[2:]]
on=False; vistos=set(); ult=0
for l in t:
    n=num(l)
    if n is not None:
        if n<ult-3 and ult>5: break   # começou outro texto (ADCT, anexos)
        ult=n; on=any(a<=n<=b for a,b in faixas)
    if on: print(re.sub(r' ?\((Reda[cç][aã]o dada|Inclu[ií]d[oa]) (pel[oa]) ([^)]*?)n[ºo°.]+ ?([\d.]+), de (\d{4})\)',lambda m:f' [{m[4]}/{m[5][2:]}]' if int(m[5])>=2017 else '',re.sub(r' ?\((Vide|Regulamento|Vig[eê]ncia|Vetado)[^)]*\)','',l))[:lim])
