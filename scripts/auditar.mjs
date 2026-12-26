// Auditoria de integridade do conteúdo. Uso: node scripts/auditar.mjs [--final]
import { compilar } from './compilar.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), final = process.argv.includes('--final');
const limpo = h => h.replace(/<[^>]+>/g, '').replace(/&\w+;/g, ' ');
const pal = s => limpo(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) ?? [];
export function auditar() {
  const ind = compilar(), erros = [], avisos = [], todas = [], linhas = [];
  for (const d of ind.dias) {
    const er = m => erros.push(`${d.data}: ${m}`), av = m => avisos.push(`${d.data}: ${m}`);
    if (!d.pronto) { linhas.push(`| ${d.data} | ${d.tipo} | pendente | – | – | – |`); if (final) er('sem conteúdo'); continue; }
    const c = JSON.parse(readFileSync(join(R, 'app/dados', d.data + '.json'), 'utf8')), cron = JSON.parse(readFileSync(join(R, 'conteudo/cronograma.json'), 'utf8')).dias.find(x => x.data === d.data);
    if (c.questoes.length !== 20) er(`${c.questoes.length} questões (esperadas 20)`);
    if (c.cartoes.length < 12) er(`${c.cartoes.length} cartões (mínimo 12)`);
    for (const b of cron.blocos) if (!c.blocos.some(x => x.disc === b.disc)) er(`falta leitura de ${b.disc}`);
    if (!c.blocos.length) er('sem material teórico');
    let palavras = 0;
    for (const b of c.blocos) {
      const n = pal(b.licao.map(x => x.h + ' ' + (x.t === 'perg' ? x.r : '')).join(' ')).length; palavras += n;
      if (n < 450) er(`leitura curta em ${b.titulo}: ${n} palavras`);
      if (!b.licao.some(x => x.t === 'perg')) er(`sem recuperação ativa em ${b.titulo}`);
      if (!b.licao.some(x => x.t === 'h3' && /^Resumo/.test(x.h))) er(`sem resumo em ${b.titulo}`);
      if (!b.licao.some(x => x.t === 'tab')) av(`sem tabela em ${b.titulo}`);
      if (!b.fontes.length || !b.youtube.length || !b.pontos.length) er(`metadados incompletos em ${b.titulo}`);
      for (const f of b.fontes) if (!/^https:\/\//.test(f.url)) er(`fonte sem endereço: ${f.nome} ${f.url}`);
      if (c.questoes.filter(q => q.disc === b.disc).length < 5 && b.disc !== 'misto') er(`menos de 5 questões de ${b.disc}`);
    }
    let maior = 0;
    for (const q of c.questoes) {
      const t = limpo(q.enun.join(' '));
      if (t.length < 30) er(`${q.id}: enunciado curto`);
      if (!q.exp || limpo(q.exp).length < 40) er(`${q.id}: sem explicação suficiente`);
      if (q.alts.some(a => !a.t || a.j.length < 12)) er(`${q.id}: alternativa sem justificativa`);
      if (new Set(q.alts.map(a => pal(a.t).join(' ') || a.t)).size < 4 && new Set(q.alts.map(a => a.t)).size < 4) er(`${q.id}: alternativas repetidas`);
      if (/letra [A-D]\b|alternativa [A-D]\b|todas as anteriores|nenhuma das anteriores/i.test(limpo(JSON.stringify(q)))) er(`${q.id}: cita letra de alternativa`);
      if (['esp', 'dir'].includes(q.disc) && !q.ref) er(`${q.id}: sem referência`);
      const L = q.alts.map(a => limpo(a.t).length); if (L[q.g] > 1.25 * Math.max(...L.filter((_, i) => i !== q.g))) maior++;
      todas.push([q.id, new Set(pal(t + ' ' + q.alts.map(a => limpo(a.t)).join(' ')).filter(x => x.length > 3))]);
    }
    if (maior > 6) av(`${maior} questões com a correta bem mais longa que as demais`);
    const g = [0, 0, 0, 0]; c.questoes.forEach(q => g[q.g]++); if (Math.max(...g) - Math.min(...g) > 1) er('gabarito desbalanceado ' + g);
    const bruto = JSON.stringify(c); if (/lorem ipsum|TODO|FIXME|X{4,}|: a definir|em breve\.|placeholder/.test(bruto)) er('marcador de preenchimento'); if (/\*\*|__/.test(bruto)) er('formatação não convertida: ' + bruto.match(/.{30}(\*\*|__).{20}/)?.[0]);
    linhas.push(`| ${d.data} | ${d.tipo} | produzido e auditado | ${palavras} | ${c.questoes.length} | ${c.cartoes.length} |`);
  }
  for (let i = 0; i < todas.length; i++) for (let j = i + 1; j < todas.length; j++) { // duplicidade por semelhança de vocabulário
    const [a, A] = todas[i], [b, B] = todas[j], mn = Math.min(A.size, B.size), mx = Math.max(A.size, B.size); if (mn / mx < .7) continue;
    let k = 0; for (const x of A) if (B.has(x)) k++; if (k / (A.size + B.size - k) > .7) erros.push(`possível duplicata: ${a} e ${b}`);
  }
  const prontos = ind.dias.filter(d => d.pronto);
  if (ind.dias.length !== 62) erros.push('número de datas diferente de 62');
  if (final && todas.length !== 1240) erros.push(`${todas.length} questões (esperadas 1.240)`);
  const cob = Object.entries(ind.unidades).filter(([, u]) => u.datas.every(x => ind.dias.find(d => d.data === x)?.pronto)).length;
  writeFileSync(join(R, 'docs/ACOMPANHAMENTO.md'), `# Acompanhamento da produção\n\nGerado por \`npm run auditoria\`. Dias produzidos: **${prontos.length}/62**. Questões: **${todas.length}/1.240**. Cartões: **${prontos.reduce((s, d) => s + d.c.length, 0)}**. Unidades do edital com todo o conteúdo escrito: **${cob}/93**.\n\n“Auditado” aqui significa: passou pela checagem automática de estrutura. A conferência jurídica está em AUDITORIA-CONTEUDO.md.\n\n| Data | Tipo | Situação | Palavras de teoria | Questões | Cartões |\n|---|---|---|---|---|---|\n${linhas.join('\n')}\n`);
  return { ind, erros, avisos, n: todas.length, prontos: prontos.length };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const r = auditar(); r.avisos.forEach(a => console.log('aviso ', a)); r.erros.forEach(a => console.log('ERRO  ', a)); console.log(`${r.prontos}/62 dias, ${r.n} questões, ${r.erros.length} erros, ${r.avisos.length} avisos`); process.exitCode = r.erros.length ? 1 : 0; }
