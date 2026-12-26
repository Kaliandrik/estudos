// Compila conteudo/dias/*.txt -> app/dados/*.json. Uso: node scripts/compilar.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { lerDia } from './formato.mjs';
const R = join(dirname(fileURLToPath(import.meta.url)), '..');
const json = p => JSON.parse(readFileSync(join(R, p), 'utf8'));

// Embaralhamento determinístico: o mesmo conteúdo gera sempre a mesma ordem.
const semente = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };
const embaralhar = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function compilar({ gravar = true } = {}) {
  const cron = json('conteudo/cronograma.json'), fontes = json('conteudo/fontes.json');
  const indice = { prova: cron.prova, unidades: cron.unidades, dias: [] };
  if (gravar) mkdirSync(join(R, 'app/dados'), { recursive: true });
  for (const c of cron.dias) {
    const arq = join(R, 'conteudo/dias', c.data + '.txt');
    const meta = { ...c, pronto: false, q: [], c: [] };
    if (existsSync(arq)) {
      const d = lerDia(readFileSync(arq, 'utf8'), c.data);
      const r = semente(c.data);
      const gab = embaralhar(d.questoes.map((_, i) => i % 4), r); // distribui A-D por igual
      d.questoes = d.questoes.map((q, i) => {
        const certa = q.alts.filter(a => a.ok), erradas = embaralhar(q.alts.filter(a => !a.ok), r);
        if (certa.length !== 1 || erradas.length !== 3) throw Error(`${c.data} questão ${i + 1}: precisa de 1 correta e 3 incorretas`);
        erradas.splice(gab[i], 0, certa[0]);
        return { id: `${c.data}-q${String(i + 1).padStart(2, '0')}`, ...q, alts: erradas.map(({ t, j }) => ({ t, j })), g: gab[i] };
      });
      d.cartoes = d.cartoes.map((k, i) => ({ id: `${c.data}-c${String(i + 1).padStart(2, '0')}`, ...k }));
      d.blocos = d.blocos.map(b => {
        const cb = c.blocos.find(x => x.disc === b.disc);
        if (c.blocos.length && !cb) throw Error(`${c.data}: bloco ${b.disc} não existe no cronograma`);
        return { id: `${c.data}-${b.disc}`, min: cb?.min ?? 60, atividade: cb?.atividade ?? '', ...b, fontes: b.fontes.map(f => ({ nome: f.nome, url: fontes[f.url] ?? f.url })) };
      });
      meta.pronto = true;
      meta.blocos = d.blocos.map(({ id, disc, titulo, min, pontos }) => ({ id, disc, titulo, min, pontos }));
      meta.q = d.questoes.map(q => [q.id, q.disc, q.assunto]);
      meta.c = d.cartoes.map(k => [k.id, k.disc]);
      if (gravar) writeFileSync(join(R, 'app/dados', c.data + '.json'), JSON.stringify({ data: c.data, ...d }));
    } else meta.blocos = c.blocos.map(b => ({ id: `${c.data}-${b.disc}`, disc: b.disc, titulo: b.titulo, min: b.min, pontos: [b.desc] }));
    indice.dias.push(meta);
  }
  if (gravar) writeFileSync(join(R, 'app/dados/indice.json'), JSON.stringify(indice));
  return indice;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const x = compilar(); const p = x.dias.filter(d => d.pronto);
  console.log(`${p.length}/62 dias prontos, ${p.reduce((s, d) => s + d.q.length, 0)} questões, ${p.reduce((s, d) => s + d.c.length, 0)} cartões`);
}
