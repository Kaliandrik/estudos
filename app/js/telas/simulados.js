import { E, questao, responder, simuladoMud } from '../estado.js';
import { montarSimulado, DISC, br, isoDe } from '../logica.js';
import { $, esc, mostrar } from '../ui.js';
let relogio;
export async function criarSimulado(ids, nome, min, meta) { const s = { id: 's' + Date.now(), ts: Date.now(), nome, min, meta, ids, resp: {}, fim: null }; await simuladoMud(s); return s; }
const nota = s => s.ids.filter(q => s.certas?.includes(q)).length;
export function telaSimulados(id) {
  clearInterval(relogio); const s = E.simulados.find(x => x.id === id);
  if (s) return s.fim ? resultado(s) : prova(s);
  const n = { port: 10, esp: 20, mat: 4, dir: 4, info: 4 }, tem = k => [...E.qmeta.values()].filter(m => m.disc === k).length, pode = Object.entries(n).every(([k, v]) => tem(k) >= v);
  mostrar(`<h1>Simulados</h1><p>Estrutura do edital (item 13.3.1): 10 de Português, 10 divididas entre Informática, Matemática/RL e Direito Adm./Const., e 20 específicas. São 40 questões, quatro alternativas, 3 horas e 2,5 pontos por questão. Para aprovação: 50% dos pontos, com ao menos um acerto em cada área.</p>
  <p class="fraco">O edital não informa como as 10 questões gerais se dividem; aqui a divisão 4/3/3 é alternada. As questões vêm do banco autoral, com prioridade para as que você ainda não respondeu. Datas previstas: 31/01 (meta 70%), 07/02 (80%) e 14/02 (85%).</p>
  <div class="acoes"><button class="pri" data-a="novo" ${pode ? '' : 'disabled'}>Iniciar simulado completo</button></div>${pode ? '' : '<p>Faltam questões no banco para montar a estrutura completa.</p>'}
  <h2>Histórico</h2>${E.simulados.length ? `<div class="rolavel"><table><thead><tr><th>Data</th><th>Simulado</th><th>Resultado</th><th></th></tr></thead><tbody>${[...E.simulados].reverse().map(x => `<tr><td>${br(isoDe(new Date(x.ts)))}</td><td>${esc(x.nome)}</td><td>${x.fim ? `${nota(x)}/${x.ids.length} (${Math.round(100 * nota(x) / x.ids.length)}%), meta ${x.meta}%` : 'em andamento'}</td><td><a href="#/simulados/${x.id}">${x.fim ? 'Ver correção' : 'Continuar'}</a></td></tr>`).join('')}</tbody></table></div>` : '<p>Nenhum simulado feito ainda.</p>'}`,
  { novo: async () => { const k = E.simulados.filter(x => x.ids.length === 40).length, m = [70, 80, 85][Math.min(k, 2)]; const s = await criarSimulado(montarSimulado(E.qmeta, E.resumo, k), `Completo ${k + 1}`, 180, m); location.hash = '#/simulados/' + s.id; } });
}
async function prova(s) {
  let i = s.pos ?? 0; const fim = s.ts + s.min * 6e4;
  const des = async () => {
    const q = await questao(s.ids[i]);
    mostrar(`<div class="acoes"><strong id="rel" role="timer"></strong><span class="fraco">${esc(s.nome)} · ${Object.keys(s.resp).length}/${s.ids.length} marcadas</span></div>
    <div class="nq">${s.ids.map((x, k) => `<button data-a="ir" data-i="${k}" style="${s.resp[x] !== undefined ? 'background:var(--corf)' : ''}" ${k === i ? 'aria-current="true"' : ''} aria-label="Questão ${k + 1}${s.resp[x] !== undefined ? ', marcada' : ''}">${k + 1}</button>`).join('')}</div>
    <article class="cx"><p class="fraco">Questão ${i + 1} · ${DISC[q.disc]}</p>${q.enun.map(p => `<p>${p}</p>`).join('')}${q.alts.map((a, k) => `<button class="alt ${s.resp[q.id] === k ? 'sel' : ''}" aria-pressed="${s.resp[q.id] === k}" data-a="alt" data-i="${k}"><b>${'ABCD'[k]})</b><span>${a.t}</span></button>`).join('')}
    <div class="acoes">${i ? '<button data-a="ant">Anterior</button>' : ''}${i < s.ids.length - 1 ? '<button class="pri" data-a="prox">Próxima</button>' : ''}<button data-a="fim">Entregar prova</button></div></article>`,
    { ir: b => ir(+b.dataset.i), ant: () => ir(i - 1), prox: () => ir(i + 1), alt: async b => { s.resp[q.id] = +b.dataset.i; await simuladoMud(s); des(); }, fim: () => { const f = s.ids.length - Object.keys(s.resp).length; if (confirm(f ? `Há ${f} em branco, que contam como erro. Entregar assim mesmo?` : 'Entregar a prova?')) entregar(); } }); tic();
  };
  const ir = async k => { i = s.pos = k; await simuladoMud(s); des(); };
  const tic = () => { const r = $('#rel'); if (!r) return clearInterval(relogio); const t = Math.max(0, fim - Date.now()), m = Math.floor(t / 6e4); r.textContent = `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')} ${String(Math.floor(t / 1e3) % 60).padStart(2, '0')}s`; if (!t) entregar(true); };
  let entregue = false;
  const entregar = async tempo => {
    if (entregue) return; entregue = true; clearInterval(relogio); s.certas = [];
    for (const id of s.ids) { const m = s.resp[id]; if (m === undefined) continue; const ok = (await questao(id)).g === m; if (ok) s.certas.push(id); await responder(id, m, ok, 'simulado:' + s.id); }
    s.fim = Date.now(); s.tempo = !!tempo; await simuladoMud(s); resultado(s);
  };
  await des(); relogio = setInterval(tic, 1000);
}
async function resultado(s) {
  const ok = nota(s), porDisc = {}; for (const id of s.ids) { const d = E.qmeta.get(id).disc, o = porDisc[d] ??= [0, 0]; o[1]++; if (s.certas.includes(id)) o[0]++; }
  const esp = porDisc.esp?.[0] ?? 0, apr = ok / s.ids.length >= .5 && esp > 0 && ok - esp > 0;
  const qs = await Promise.all(s.ids.map(questao));
  mostrar(`<p><a href="#/simulados">← Simulados</a></p><h1>${esc(s.nome)}: ${ok} de ${s.ids.length}</h1><p>${Math.round(100 * ok / s.ids.length)}% de acerto, meta de ${s.meta}%. ${s.ids.length === 40 ? `Pontuação: ${(ok * 2.5).toFixed(1).replace('.', ',')} de 100. ${apr ? 'Atinge o mínimo do item 13.4.' : 'Não atinge o mínimo do item 13.4.'}` : ''}${s.tempo ? ' O tempo acabou antes da entrega.' : ''}</p>
  <p class="fraco">O resultado mede este banco autoral. Não é previsão da sua nota na prova.</p>
  <table><tbody>${Object.entries(porDisc).map(([d, [a, n]]) => `<tr><td>${DISC[d]}</td><td>${a}/${n}</td></tr>`).join('')}</tbody></table>
  <h2>Correção</h2>${qs.map((q, i) => { const m = s.resp[q.id]; return `<details class="cx"><summary>${i + 1}. ${m === undefined ? 'Em branco' : m === q.g ? 'Certa' : 'Errada'} · ${q.assunto}</summary>${q.enun.map(p => `<p>${p}</p>`).join('')}${q.alts.map((a, k) => `<p class="alt ${k === q.g ? 'certa' : k === m ? 'errada' : ''}"><b>${'ABCD'[k]})</b><span>${a.t}<br><span class="fraco">${a.j}</span></span></p>`).join('')}<div class="nota"><p>${q.exp}</p>${q.ref ? `<p class="fraco">${esc(q.ref)}</p>` : ''}</div></details>`; }).join('')}`);
}
