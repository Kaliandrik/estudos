import { E, hoje, sit, nivel, revisoes, cartoesDevidos, des, bloco, config, questao, carregarDia, questaoMud, instantaneo, restaurar, errosAssunto } from '../estado.js';
import { DISC, br, pct, recuperada, sequencia, difDias } from '../logica.js';
import { $, esc, mostrar, barra, SIT, plural } from '../ui.js';
import { empacotar, validarBackup } from '../db.js';
import { S, entrar, sair, sincronizar } from '../sinc.js';
import { quiz } from '../quiz.js';
import { fila } from '../cartoes.js';

export function telaCalendario() {
  const h = hoje(), sem = [...new Set(E.indice.dias.map(d => d.semana))];
  mostrar(`<h1>Calendário de preparação</h1><p><span class="tag concluido">concluído</span> <span class="tag parcial">parcial</span> <span class="tag atraso">atrasado</span> <span class="fraco">Todas as datas ficam sempre abertas.</span></p>${sem.map(s => `<h3>Semana ${s}</h3><div class="cal">${E.indice.dias.filter(d => d.semana === s).map(d => { const st = sit(d); return `<a href="#/dia/${d.data}" class="${st} ${d.data < h && st === 'pendente' ? 'atraso' : ''} ${d.data === h ? 'hj' : ''}" aria-label="${br(d.data)} ${d.diaSemana}, ${SIT[st]}"><b>${br(d.data)}</b><span>${d.blocos.map(b => esc(b.titulo)).join(' + ') || d.diaSemana}</span></a>`; }).join('')}</div>`).join('')}`);
}

export async function telaRevisoes(id) {
  if (id) return sessao(id);
  const R = revisoes(), li = r => `<li><strong><a href="#/revisoes/${r.bloco.id}">${esc(r.bloco.titulo)}</a></strong> <span class="tag">${r.tipo}</span> <span class="fraco">${r.devida === hoje() ? 'para hoje' : r.atraso > 0 ? `venceu em ${br(r.devida)}` : `em ${br(r.devida)}`} · estudado em ${br(E.blocos[r.bloco.id].lido)}</span><br>${r.bloco.pontos.map(esc).join('; ')}</li>`;
  mostrar(`<h1>Revisões</h1><p class="fraco">Calculadas pela data em que você concluiu cada leitura: 1, 7 e 30 dias depois. Etapas vencidas juntas viram uma única revisão.</p>
  <h2>Pendentes (${R.pend.length})</h2>${R.pend.length ? `<ul class="lista">${R.pend.map(li).join('')}</ul>` : '<p>Nenhuma revisão pendente. Elas aparecem depois que você conclui uma leitura.</p>'}
  <h2>Reforço por dificuldade (${R.extra.length})</h2>${R.extra.length ? `<ul class="lista">${R.extra.map(a => `<li><strong>${a.assunto}</strong> <span class="tag reforco">${a.p}% nas últimas ${a.recentes.length}</span><br><span class="fraco">${DISC[a.disc]} · ${a.vencida ? 'praticar agora' : `voltar em ${br(a.devida)}`}</span><div class="acoes"><button data-a="ref" data-k="${esc(a.disc + '|' + a.assunto)}">Praticar questões</button></div></li>`).join('')}</ul>` : '<p>Aparecem aqui os assuntos com menos de 70% nas últimas respostas.</p>'}
  <h2>Próximas</h2>${R.fut.length ? `<ul class="lista">${R.fut.slice(0, 20).map(li).join('')}</ul>` : '<p>Sem revisões agendadas.</p>'}<div id="quiz"></div>`,
  { ref: b => { const [d, a] = b.dataset.k.split('|'), ids = [...E.qmeta].filter(([, m]) => m.disc === d && m.assunto === a).map(x => x[0]); mostrar(`<p><a href="#/revisoes" data-a="v">← Revisões</a></p><h1>${a}</h1><div id="quiz"></div>`, { v: () => telaRevisoes() }); quiz($('#quiz'), ids, { ctx: 'reforco' }); } });
}
async function sessao(id) {
  const b = E.bmeta.get(id); if (!b) return telaRevisoes(); const d = E.dmeta.get(b.data);
  const c = await carregarDia(b.data), x = c.blocos.find(k => k.id === id), cs = c.cartoes.filter(k => b.disc === 'misto' || k.disc === b.disc).map(k => k.id), todas = d.q.filter(q => b.disc === 'misto' || q[1] === b.disc).map(q => q[0]);
  const peso = q => { const r = E.resumo.get(q); return !r ? 1 : r.ok ? 2 + r.seguidos : 0; }, qs = [...todas].sort((p, q) => peso(p) - peso(q)).slice(0, 5);
  const marc = (E.blocos[id]?.marcas ?? []).map(m => `<li>${esc(m.resumo)}</li>`).join(''), ri = x.licao.findIndex(l => l.t === 'h3' && /^Resumo/.test(l.h));
  mostrar(`<p><a href="#/revisoes">← Revisões</a></p><h1>Revisão: ${esc(b.titulo)}</h1><h2>1. Explique cada ponto sem consultar</h2><ul>${b.pontos.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
  <details class="cx"><summary>Conferir o resumo</summary>${ri < 0 ? '' : x.licao.slice(ri + 1).map(l => l.t === 'p' ? `<p>${l.h}</p>` : l.t === 'perg' ? '' : l.h).join('')}<p><a href="#/dia/${b.data}/${b.disc}">Abrir a leitura completa</a></p></details>
  ${marc ? `<h3>Trechos que você marcou</h3><ul>${marc}</ul>` : ''}<h2>2. Questões, começando pelos seus erros</h2><div id="quiz"></div><h2>3. Cartões</h2><div id="fila"></div><h2>4. Concluir</h2><button class="pri" data-a="ok">Registrar revisão de hoje</button>`,
  { ok: async () => { const v = E.blocos[id]?.revisoes ?? []; await bloco(id, { revisoes: v.includes(hoje()) ? v : [...v, hoje()] }); location.hash = '#/revisoes'; } });
  await quiz($('#quiz'), qs, { ctx: 'revisao' }); fila($('#fila'), cs);
}

export function telaCartoes() {
  const ids = cartoesDevidos();
  mostrar(`<h1>Cartões</h1><p class="fraco">Entram na fila os cartões dos conteúdos que você já leu. Os mais difíceis vêm primeiro.</p><div class="acoes"><label>Disciplina <select data-a="d"><option value="">Todas</option>${Object.entries(DISC).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label></div><div id="fila"></div>`,
  { d: s => fila($('#fila'), ids.filter(i => !s.value || E.cmeta.get(i).disc === s.value)) }); fila($('#fila'), ids);
}

export async function telaErros() {
  const todos = [...E.resumo].filter(([, r]) => r.erros), ab = todos.filter(([, r]) => !recuperada(r)), rec = todos.filter(([, r]) => recuperada(r));
  let disc = '', ver = 'ab';
  const lista = async () => {
    const f = (ver === 'ab' ? ab : rec).filter(([q]) => E.qmeta.has(q) && (!disc || E.qmeta.get(q).disc === disc)).sort((a, b) => b[1].ultErro.ts - a[1].ultErro.ts);
    const qs = await Promise.all(f.map(([q]) => questao(q)));
    $('#lista').innerHTML = `<p>${plural(f.length, 'questão', 'questões')}</p>${f.length ? '<button class="pri" data-a="refazer">Refazer estas</button>' : ''}${f.map(([id, r], i) => { const q = qs[i], u = r.ultErro; return `<details class="cx"><summary>${br(u.dia)} · ${DISC[q.disc]} · ${q.assunto} <span class="tag ${recuperada(r) ? 'concluido' : 'reforco'}">${recuperada(r) ? 'recuperada' : `${r.seguidos}/2 acertos seguidos`}</span></summary>${q.enun.map(p => `<p>${p}</p>`).join('')}
      <p><strong>Você marcou:</strong> ${'ABCD'[u.m]}) ${q.alts[u.m].t}<br><span class="fraco">${q.alts[u.m].j}</span></p><p><strong>Correta:</strong> ${'ABCD'[q.g]}) ${q.alts[q.g].t}</p><p>${q.exp}</p><p class="fraco">${q.ref ? esc(q.ref) + ' · ' : ''}Errou esta ${r.erros}x · ${plural(errosAssunto(q.disc, q.assunto), 'erro', 'erros')} neste assunto</p><label>Minha observação<textarea data-a="obs" data-id="${id}">${esc(E.questoes[id]?.obs)}</textarea></label></details>`; }).join('')}`;
    ids = f.map(x => x[0]);
  };
  let ids = [];
  mostrar(`<h1>Caderno de erros</h1><p class="fraco">Uma questão é considerada recuperada após dois acertos seguidos.</p><div class="acoes"><select data-a="ver" aria-label="Situação"><option value="ab">Em aberto (${ab.length})</option><option value="rec">Recuperadas (${rec.length})</option></select><select data-a="disc" aria-label="Disciplina"><option value="">Todas as disciplinas</option>${Object.entries(DISC).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div><div id="lista"></div>`,
  { ver: s => { ver = s.value; lista(); }, disc: s => { disc = s.value; lista(); }, obs: t => questaoMud(t.dataset.id, { obs: t.value }), refazer: () => { const v = [...ids]; mostrar('<h1>Refazendo erros</h1><p><a href="#/erros" data-a="v">← Caderno de erros</a></p><div id="quiz"></div>', { v: () => telaErros() }); quiz($('#quiz'), v, { ctx: 'erros' }); } });
  lista();
}

export function telaMarcados() {
  const L = Object.values(E.questoes), fav = L.filter(q => q.fav && E.qmeta.has(q.id)), sin = L.filter(q => q.sinal && E.qmeta.has(q.id)), B = Object.values(E.blocos).filter(b => E.bmeta.has(b.id) && (b.marcas?.length || b.notas));
  const abrir = v => { mostrar('<h1>Questões marcadas</h1><p><a href="#/marcados" data-a="v">← Marcados</a></p><div id="quiz"></div>', { v: () => telaMarcados() }); quiz($('#quiz'), v.map(q => q.id), { ctx: 'marcadas' }); };
  mostrar(`<h1>Marcados e anotações</h1><div class="acoes"><button data-a="fav" ${fav.length ? '' : 'disabled'}>Favoritas (${fav.length})</button><button data-a="sin" ${sin.length ? '' : 'disabled'}>Para revisar (${sin.length})</button></div>
  ${B.length ? B.map(b => { const m = E.bmeta.get(b.id); return `<div class="cx"><h3><a href="#/dia/${m.data}/${m.disc}">${esc(m.titulo)}</a></h3>${b.marcas.length ? `<ul>${b.marcas.map((k, i) => `<li>${esc(k.resumo)} <button data-a="tira" data-b="${b.id}" data-i="${i}">Remover</button></li>`).join('')}</ul>` : ''}${b.notas ? `<p><strong>Anotações</strong><br>${esc(b.notas).replace(/\n/g, '<br>')}</p>` : ''}</div>`; }).join('') : '<p>Na leitura, use a estrela ao lado de um parágrafo ou selecione um trecho para marcá-lo.</p>'}`,
  { fav: () => abrir(fav), sin: () => abrir(sin), tira: async b => { await bloco(b.dataset.b, { marcas: E.blocos[b.dataset.b].marcas.filter((_, i) => i !== +b.dataset.i) }); telaMarcados(); } });
}

export function telaPainel() {
  const D = des(), dias = E.indice.dias, S = dias.map(sit), conc = S.filter(x => x === 'concluido').length, parc = S.filter(x => x === 'parcial').length, B = [...E.bmeta.values()].filter(b => b.disc !== 'misto').map(b => ({ b, v: nivel(b) })), R = revisoes();
  const est = E.respostas.map(r => r.dia).concat(Object.values(E.blocos).map(b => b.lido).filter(Boolean)), un = unidades(), cob = pct(un.filter(u => u.lida).length, un.length), dom = pct(un.filter(u => u.dom).length, un.length);
  const card = (n, t) => `<div class="cx"><strong>${n}</strong>${t}</div>`, li = (f, vz) => { const v = B.filter(x => f(x.v)); return v.length ? `<ul>${v.map(x => `<li><a href="#/dia/${x.b.data}/${x.b.disc}">${esc(x.b.titulo)}</a> ${x.v.pct ?? '–'}% em ${x.v.resp} questões</li>`).join('')}</ul>` : `<p>${vz}</p>`; };
  mostrar(`<h1>Desempenho</h1><div class="nums">${card(`${conc}/62`, 'dias concluídos')}${card(62 - conc, `dias pendentes, ${parc} em andamento`)}${card((cob ?? 0) + '%', 'do edital lido')}${card((dom ?? 0) + '%', 'do edital dominado')}${card(D.geral.n, `questões respondidas: ${D.geral.ok} certas, ${D.geral.n - D.geral.ok} erradas`)}${card(D.geral.n ? pct(D.geral.ok, D.geral.n) + '%' : '–', 'de acerto geral')}${card(R.pend.length, 'revisões pendentes')}${card(sequencia(est, hoje()), 'dias seguidos de estudo')}</div>
  <h2>Por disciplina</h2><table><thead><tr><th>Disciplina</th><th>Respostas</th><th>Acerto</th></tr></thead><tbody>${Object.entries(DISC).map(([k, n]) => { const x = D.disc[k], p = x ? pct(x.ok, x.n) : null; return `<tr><td>${n}</td><td>${x?.n ?? 0}</td><td>${p === null ? '–' : p + '% ' + barra(p)}</td></tr>`; }).join('')}</tbody></table>
  <h2>Evolução semanal</h2>${Object.keys(D.semana).length ? `<table><thead><tr><th>Semana de</th><th>Respostas</th><th>Acerto</th></tr></thead><tbody>${Object.entries(D.semana).sort().map(([s, x]) => `<tr><td>${br(s)}</td><td>${x.n}</td><td>${pct(x.ok, x.n)}% ${barra(pct(x.ok, x.n))}</td></tr>`).join('')}</tbody></table>` : '<p>Responda questões para ver a evolução.</p>'}
  <h2>Assuntos dominados</h2><p class="fraco">Exige leitura concluída, 80% ou mais nas questões do bloco e ao menos uma revisão feita. Só ler não conta.</p>${li(v => v.nivel === 'dominado', 'Nenhum ainda.')}
  <h2>Precisam de reforço</h2>${li(v => v.nivel === 'precisa de reforço', 'Nenhum no momento.')}
  <h2>Por assunto</h2>${Object.keys(D.assunto).length ? `<div class="rolavel"><table><thead><tr><th>Assunto</th><th>Disciplina</th><th>Respostas</th><th>Acerto</th></tr></thead><tbody>${Object.values(D.assunto).sort((a, b) => a.ok / a.n - b.ok / b.n).map(a => `<tr><td>${a.assunto}</td><td>${DISC[a.disc]}</td><td>${a.n}</td><td>${pct(a.ok, a.n)}%</td></tr>`).join('')}</tbody></table></div>` : '<p>Sem respostas ainda.</p>'}
  <h2>Simulados</h2><p><a href="#/simulados">${plural(E.simulados.filter(s => s.fim).length, 'simulado concluído', 'simulados concluídos')}</a></p>`);
}
/** Unidade do edital: blocos nas datas mapeadas pelo cronograma, da mesma disciplina. */
function unidades() {
  const D = { P: 'port', M: 'mat', D: 'dir', I: 'info', E: 'esp' };
  return Object.entries(E.indice.unidades).map(([k, u]) => { const bs = u.datas.map(x => E.bmeta.get(`${x}-${D[k[0]]}`)).filter(Boolean), base = bs.filter(b => !/consolidação/.test(b.titulo)), ns = base.map(nivel); return { k, disc: D[k[0]], bs, lida: base.length > 0 && base.every(b => E.blocos[b.id]?.lido), dom: ns.length > 0 && ns.every(n => n.nivel === 'dominado'), nivel: ns }; });
}
export function telaEdital() {
  const U = unidades();
  mostrar(`<h1>Cobertura do edital</h1><p>${plural(U.length, 'unidade', 'unidades')} do Anexo III, com as datas em que aparecem no plano. ${U.filter(u => u.lida).length} lidas, ${U.filter(u => u.dom).length} dominadas.</p>
  <div class="nota atualizacao"><b class="r">O que mudou depois do seu cronograma</b><p>Em 23/12/2026 saíram o edital retificado e o 1º aditivo. O conteúdo programático não mudou. O edital cobra a legislação em vigor antes de 07/12/2026. Por isso a EC 142/2026 (segurança pública, em vigor desde 03/12/2026) entra no estudo, e a EC 143/2026 (de 11/12/2026) fica fora.</p></div>
  ${Object.entries(DISC).map(([d, n]) => `<h2>${n}</h2><ul class="lista">${U.filter(u => u.disc === d).map(u => `<li>${u.bs.map(b => `<a href="#/dia/${b.data}/${b.disc}">${esc(b.titulo)}</a> <span class="fraco">${br(b.data)}</span>`).join(' · ')} <span class="tag ${u.dom ? 'dominado' : ''}">${u.dom ? 'dominada' : u.lida ? 'lida' : 'a estudar'}</span></li>`).join('')}</ul>`).join('')}`);
}

const TXT = { ok: 'Tudo sincronizado com a nuvem.', enviando: 'Sincronizando…', offline: 'Sem conexão com a nuvem. O progresso está salvo neste aparelho e será enviado quando a conexão voltar.', erro: 'A nuvem não respondeu como esperado. O progresso está salvo neste aparelho, e o site vai tentar de novo.' };
export function situacaoNuvem() { const el = $('#sit-nuvem'); if (!el) return; if ((S.modo === 'sair') !== !!$('#senha')) return telaAjustes(); if (S.modo !== 'sair') el.textContent = TXT[S.modo] + (S.falta && S.modo !== 'ok' ? ` Faltam enviar: ${S.falta >= 1000 ? '1.000 ou mais' : S.falta}.` : ''); }
const cxNuvem = () => S.modo === 'local' ? '' : S.modo === 'sair' ? `<div class="cx"><h2>Entrar</h2><p id="sit-nuvem">Digite a sua senha para ter o mesmo progresso em todos os aparelhos.</p><form id="fentrar"><p><label for="senha">Senha</label><br><input id="senha" type="password" autocomplete="current-password" required></p><button class="pri">Entrar</button> <a class="bt" href="#/">Continuar sem entrar</a></form></div>` : `<div class="cx"><h2>Progresso na nuvem</h2><p id="sit-nuvem" role="status"></p><div class="acoes"><button data-a="sinc">Sincronizar agora</button><button data-a="sair">Sair neste aparelho</button></div></div>`;
export function telaAjustes() {
  mostrar(`<h1>Backup e ajustes</h1><p>O progresso é salvo neste navegador a cada ação. ${S.modo === 'local' ? 'Quando o site está aberto pelo INICIAR-SITE, uma cópia diária também vai para a pasta <code>backups/progresso</code> do projeto.' : ''}</p>${cxNuvem()}<div class="cx"><h2>Exportar</h2><p>Gera um arquivo com todo o progresso, para guardar ou levar a outro aparelho.</p><button class="pri" data-a="exp">Baixar backup</button></div>
  <div class="cx"><h2>Importar</h2><p>Substitui o progresso ${S.modo === 'local' ? 'deste navegador' : '<strong>de todos os aparelhos</strong>'} pelo conteúdo do arquivo.</p><label class="bt">Escolher arquivo<input type="file" accept=".json,application/json" data-a="imp" hidden></label></div>${S.modo === 'local' ? '<div class="cx"><h2>Restaurar a cópia automática</h2><button data-a="auto">Buscar a cópia mais recente</button></div>' : ''}
  <div class="cx"><h2>TAF: índices masculinos do cronograma</h2><ul><li>Abdominal remador: 30 repetições em 60 s</li><li>Corrida: 1.800 m em 12 min</li><li>Shuttle run: até 12,30 s</li></ul><p class="fraco">Uma tentativa em cada teste. Previsto para 02/05/2027. Confira a convocação no portal da banca.</p></div><p id="msg" role="status"></p>`,
  { exp: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(empacotar(instantaneo()))], { type: 'application/json' })); a.download = `gcm-mucambo-progresso-${hoje()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
    imp: async i => { try { await aplicar(JSON.parse(await i.files[0].text())); } catch (e) { $('#msg').textContent = 'Este arquivo não é um backup válido. Nada foi alterado.'; } i.value = ''; },
    auto: async () => { const r = await fetch('/api/backup').catch(() => null); if (r?.status !== 200) { $('#msg').textContent = 'Nenhuma cópia automática encontrada.'; return; } aplicar(await r.json()).catch(() => { $('#msg').textContent = 'A cópia encontrada está danificada.'; }); },
    sinc: () => sincronizar(), sair: async () => { if (!await sair()) $('#msg').textContent = 'Não foi possível sair agora. Verifique a conexão.'; } });
  situacaoNuvem();
  $('#fentrar')?.addEventListener('submit', async e => { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; const erro = await entrar($('#senha').value); if (!erro) { location.hash = '#/'; return; } b.disabled = false; $('#sit-nuvem').textContent = erro; });
}
export async function aplicar(b) {
  if (!validarBackup(b)) throw Error('inválido');
  if (!confirm(`Backup de ${new Date(b.em).toLocaleString('pt-BR')}, com ${b.dados.respostas.length} respostas. Substituir o progresso atual?`)) return false;
  await restaurar(b.dados); if ($('#msg')) $('#msg').textContent = 'Progresso restaurado.'; return true;
}
