# Baixa os textos compilados do Planalto para fontes/lei-seca (auditoria e consulta offline)
import re, html, os, sys, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
B='https://www.planalto.gov.br/ccivil_03/'
L={'ec142':'constituicao/emendas/emc/emc142.htm','cf88':'constituicao/constituicao.htm','cp':'decreto-lei/del2848compilado.htm','lei13022':'_ato2011-2014/2014/lei/l13022.htm',
'lei10826':'leis/2003/l10.826compilado.htm','lei13869':'_ato2019-2022/2019/lei/l13869.htm','eca':'leis/l8069compilado.htm','lei11343':'_ato2004-2006/2006/lei/l11343.htm',
'lei10741':'leis/2003/l10.741.htm','lei12288':'_ato2007-2010/2010/lei/l12288.htm','lei13146':'_ato2015-2018/2015/lei/l13146.htm','lei6683':'leis/l6683compilada.htm','lei9474':'leis/l9474.htm',
'dec591':'decreto/1990-1994/d0591.htm','dec592':'decreto/1990-1994/d0592.htm','lei12986':'_ato2011-2014/2014/lei/l12986.htm','cedaw':'decreto/2002/d4377.htm','palermo':'_ato2004-2006/2004/decreto/d5015.htm',
'belem':'decreto/1996/d1973.htm','cadh':'decreto/d0678.htm','lei11340':'_ato2004-2006/2006/lei/l11340.htm','lei7716':'leis/l7716compilado.htm','lei12852':'_ato2011-2014/2013/lei/l12852.htm',
'lei14133':'_ato2019-2022/2021/lei/l14133.htm','lei8429':'leis/l8429compilada.htm','lei9784':'leis/l9784.htm','lei8987':'leis/l8987compilada.htm'}
out=sys.argv[1]
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
def limpar(t):
    t=re.sub(r'(?is)<(script|style|head)\b.*?</\1>','',t)
    t=re.sub(r'(?is)<(strike|s|del)\b[^>]*>.*?</\1>','',t)  # retira texto riscado (revogado)
    t=re.sub(r'\s+',' ',t); t=re.sub(r'(?i)<(/p|br|/tr|/h\d)[^>]*>','\n',t)
    t=html.unescape(re.sub(r'<[^>]+>','',t))
    return '\n'.join(re.sub(r'\s+',' ',x).strip() for x in t.split('\n') if x.strip())
def baixar(kv):
    k,u=kv
    b=subprocess.run(['curl','-sLf','-m','50','--retry','2','--compressed','-A',UA,'-H','Accept-Language: pt-BR',B+u],capture_output=True).stdout
    if len(b)<2000: return f'FALHA {k}'
    if b[:2]==b'\xff\xfe': t=b.decode('utf16','ignore')
    else:
        try:t=b.decode('utf8')
        except UnicodeDecodeError:t=b.decode('cp1252','replace')
    t=limpar(t); open(os.path.join(out,k+'.txt'),'w',encoding='utf8').write('Fonte: '+B+u+'\n'+t)
    return f'{k} {len(t)}'
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(baixar,L.items()): print(r)
