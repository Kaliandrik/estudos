import { E, hoje, carregarDia, bloco, config, sit, nivel, revisoes, cartoesDevidos, atrasados } from '../estado.js';
import { DISC, br, difDias, sequencia } from '../logica.js';
import { $, esc, mostrar, SIT, tela, texto, plural } from '../ui.js';
import { quiz } from '../quiz.js';
import { fila } from '../cartoes.js';
import { pautar } from '../caderno.js';
import { criarSimulado } from './simulados.js';
const nomeBloco = b => b.disc === 'misto' ? 'Revisão' : DISC[b.disc];

export async function telaDia(data, aba) {
  const d = E.dmeta.get(data); if (!d) return mostrar('<p>Data fora do plano (21/12/2026 a 20/02/2027).</p>');
  const i = E.indice.dias.indexOf(d), ant = E.indice.dias[i - 1], prox = E.indice.dias[i + 1], s = sit(d);
  const abas = [['', 'Programação'], ...d.blocos.map(b => [b.disc, `Leitura: ${b.titulo}`]), ['questoes', 'Questões'], ['cartoes', 'Cartões']];
  if (d.pronto && !abas.some(a => a[0] === aba)) aba = '';
  mostrar(`<div class="acoes">${ant ? `<a class="bt" href="#/dia/${ant.data}">← ${br(ant.data)}</a>` : ''}<select data-a="ir" aria-label="Escolher data">${E.indice.dias.map(x => `<option value="${x.data}" ${x === d ? 'selected' : ''}>${br(x.data)} ${x.diaSemana}</option>`).join('')}</select>${prox ? `<a class="bt" href="#/dia/${prox.data}">${br(prox.data)} →</a>` : ''}${data !== hoje() && E.dmeta.has(hoje()) ? '<a class="bt" href="#/">Ir para hoje</a>' : ''}</div>
  <h1>${d.diaSemana}, ${br(data)}</h1><p><span class="tag ${s}">${SIT[s]}</span> <span class="fraco">Semana ${d.semana} de 9${data < hoje() && s !== 'concluido' ? ' · dia atrasado, pode ser recuperado a qualquer momento' : ''}</span></p>
  ${d.aviso ? `<div class="nota atualizacao"><p>${esc(d.aviso)}</p></div>` : ''}
  <nav class="abas" aria-label="Partes do dia">${abas.map(([k, n]) => `<a href="#/dia/${data}${k ? '/' + k : ''}" ${k === aba ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div id="parte"></div>`,
  { ir: b => { location.hash = '#/dia/' + b.value; }, ...acoesLicao, ...acoesDia(d) });
  const el = $('#parte');
  if (!d.pronto) { el.innerHTML = `<div class="cx"><h2>Conteúdo em produção</h2><p>O material desta data ainda não foi escrito e auditado. O que o cronograma prevê:</p>${d.blocos.map(b => `<p><strong>${esc(b.titulo)}</strong><br>${esc(b.pontos[0])}</p>`).join('')}</div>`; return; }
  if (!aba) return resumoDia(el, d);
  const c = await carregarDia(data); if (!el.isConnected) return; // a pessoa já foi para outra tela
  if (aba === 'questoes') {
    const n = c.questoes.length;
    el.innerHTML = `<p class="fraco">${d.tipo === 'descanso' ? 'Dia de descanso: estas questões são opcionais. ' : ''}${n} questões autorais, no estilo da banca. Não são questões oficiais da Consulpam.</p>${d.simulado?.tipo === 'parcial' ? `<div class="cx"><p>Hoje é dia de <strong>simulado parcial</strong>: meta de ${d.simulado.meta}%, 75 min de prova. Você pode resolver aqui, com correção imediata, ou cronometrado, com gabarito só no fim.</p><button class="pri" data-a="parcial">Fazer cronometrado (75 min)</button></div>` : ''}<div id="quiz"></div>`;
    return quiz($('#quiz'), c.questoes.map(q => q.id), { ctx: 'dia:' + data, retomar: true, extraFim: `<a class="bt" href="#/dia/${data}/cartoes">Ir para os cartões</a>` });
  }
  if (aba === 'cartoes') return fila(el, c.cartoes.map(k => k.id));
  return leitura(el, c.blocos.find(b => b.disc === aba), d);
}

function resumoDia(el, d) {
  const resp = d.q.filter(q => E.resumo.has(q[0])).length, ok = d.q.filter(q => E.resumo.get(q[0])?.ok).length;
  const vistos = d.c.filter(c => E.cartoes[c[0]]).length;
  const R = d.revisoes.map(r => { const x = E.dmeta.get(r.de); return `<li>${r.tipo} de ${br(r.de)}: ${x.blocos.map(b => esc(b.titulo)).join(' + ')}</li>`; }).join('');
  el.innerHTML = `<ol class="lista">${d.blocos.map(b => { const v = nivel({ ...b, data: d.data }); return `<li><strong><a href="#/dia/${d.data}/${b.disc}">${esc(b.titulo)}</a></strong> <span class="tag ${v.nivel === 'dominado' ? 'dominado' : v.nivel === 'precisa de reforço' ? 'reforco' : ''}">${v.nivel}</span><br><span class="fraco">${nomeBloco(b)} · ${b.min} min</span><br>${b.pontos.map(esc).join('; ')}</li>`; }).join('')}
  <li><strong><a href="#/dia/${d.data}/questoes">${plural(d.q.length, 'questão', 'questões')}</a></strong> <span class="fraco">${resp} respondidas${resp ? `, ${ok} certas` : ''}${d.tipo === 'descanso' ? ' · opcionais hoje' : ' · cerca de 45 min com correção'}</span></li>
  <li><strong><a href="#/dia/${d.data}/cartoes">${plural(d.c.length, 'cartão', 'cartões')}</a></strong> <span class="fraco">${vistos} já praticados</span></li></ol>
  ${d.simulado?.tipo === 'completo' ? `<div class="cx"><h3>Simulado completo previsto para hoje</h3><p>40 questões em 3 horas, na estrutura do edital. Meta: ${d.simulado.meta}%. As 20 questões do dia são um treino à parte.</p><a class="bt pri" href="#/simulados">Abrir simulados</a></div>` : ''}
  ${R ? `<h2>Revisões previstas no cronograma</h2><ul>${R}</ul><p class="fraco">A aba <a href="#/revisoes">Revisões</a> usa a data em que você realmente estudou cada conteúdo.</p>` : ''}
  ${d.taf ? `<p class="fraco">TAF, se estiver recuperado: ${esc(d.taf)}</p>` : ''}`;
}

let atual = null; // {b, d} da leitura aberta
function leitura(el, b, d) {
  atual = { b, d }; const st = E.blocos[b.id] ?? { notas: '', marcas: [] };
  if (!st.aberto) bloco(b.id, { aberto: hoje() });
  el.innerHTML = `<p class="fraco">${nomeBloco(b)} · ${b.min} min previstos</p><h1>${b.titulo}</h1>${b.atividade ? `<p class="fraco"><strong>Atividade do cronograma:</strong> ${esc(b.atividade)}</p>` : ''}
  <div class="licao">${b.licao.map((x, i) => htmlBloco(x, i, st.marcas)).join('')}</div>
  <h2>Consulta à fonte</h2><ul>${b.fontes.map(f => `<li><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a></li>`).join('')}</ul>
  <h2>Pesquisas sugeridas no YouTube</h2><ul>${b.youtube.map(y => `<li><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(y)}" target="_blank" rel="noopener noreferrer">${esc(y)}</a></li>`).join('')}</ul>
  <h2><label for="notas">Minhas anotações</label></h2><textarea id="notas" data-a="notas">${esc(st.notas)}</textarea>
  <div class="acoes" id="fimleitura">${botaoLido(st)}</div>`;
  for (const m of st.marcas) if (m.txt) destacar(m);
  pautar(); if (st.pos) { const p = $(`[data-bl="${st.pos}"]`); if (p) p.scrollIntoView({ block: 'start' }); }
}
const botaoLido = st => st.lido ? `<span class="tag concluido">Lido em ${br(st.lido)}</span><button data-a="desler">Desfazer</button><a class="bt pri" href="#/dia/${atual.d.data}/questoes">Ir para as questões</a>` : '<button class="pri" data-a="ler">Concluir leitura e agendar revisões</button>';
function htmlBloco(x, i, marcas) {
  const m = marcas.some(k => k.i === i && !k.txt), T = { h3: 'h3', h4: 'h4', p: 'p' }[x.t];
  const c = T ? `<${T}>${x.h}</${T}>` : x.t === 'caixa' ? `<div class="nota ${x.c}"><b class="r">${x.r}</b>${x.h}</div>` : x.t === 'perg' ? `<div class="perg"><p><strong>Responda sem olhar:</strong> ${x.h}</p><button data-a="rev" aria-expanded="false">Mostrar resposta</button><p hidden>${x.r}</p></div>` : x.h;
  return `<div class="bl ${m ? 'marcado' : ''}" data-bl="${i}"><button class="est" data-a="marcar" data-i="${i}" title="Marcar para revisão" aria-label="Marcar para revisão" aria-pressed="${m}">★</button>${c}</div>`;
}
/** Realça o trecho salvo percorrendo os nós de texto do bloco. */
function destacar(m) {
  const el = $(`[data-bl="${m.i}"]`); if (!el) return;
  const nos = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('button') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); let t = '';
  while (w.nextNode()) { nos.push([w.currentNode, t.length]); t += w.currentNode.data; }
  const a = t.indexOf(m.txt); if (a < 0) return; const z = a + m.txt.length;
  for (const [n, ini] of nos) { const s = Math.max(a, ini), e = Math.min(z, ini + n.data.length); if (s >= e) continue; const r = document.createRange(); r.setStart(n, s - ini); r.setEnd(n, e - ini); r.surroundContents(document.createElement('mark')); }
}
const marcarLido = async lido => { const a = atual, st = await mud({ lido }); if (atual === a && $('#fimleitura')) $('#fimleitura').innerHTML = botaoLido(st); }; // a pessoa pode já ter saído da leitura
let tNota; const mud = m => bloco(atual.b.id, m), marcas = () => E.blocos[atual.b.id]?.marcas ?? [];
const acoesLicao = {
  rev: b => { const p = b.nextElementSibling; p.hidden = !p.hidden; b.textContent = p.hidden ? 'Mostrar resposta' : 'Ocultar resposta'; b.setAttribute('aria-expanded', !p.hidden); },
  marcar: async b => { const i = +b.dataset.i, tem = marcas().some(m => m.i === i && !m.txt); await mud({ marcas: tem ? marcas().filter(m => m.i !== i || m.txt) : [...marcas(), { i, resumo: texto(atual.b.licao[i].h).slice(0, 180) }] }); b.parentElement.classList.toggle('marcado', !tem); b.setAttribute('aria-pressed', !tem); },
  notas: t => { const id = atual.b.id, v = t.value; clearTimeout(tNota); tNota = setTimeout(() => bloco(id, { notas: v }), 400); },
  ler: () => marcarLido(hoje()),
  desler: () => marcarLido(null),
};
const acoesDia = d => ({ parcial: async () => { const s = await criarSimulado(d.q.map(q => q[0]), `Parcial de ${br(d.data)}`, 75, d.simulado.meta); location.hash = '#/simulados/' + s.id; } });

/** Seleção de texto na leitura -> botão "Marcar trecho" */
export function ligarMarcador() {
  const bt = $('#marcador'); let alvo = null;
  document.addEventListener('selectionchange', () => {
    const s = getSelection(), n = s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null, p = x => (x.nodeType === 1 ? x : x.parentElement)?.closest?.('.licao .bl');
    const a = n && p(n.startContainer), z = n && p(n.endContainer); alvo = null; bt.hidden = true;
    if (!a || a !== z || s.toString().trim().length < 3) return;
    alvo = { i: +a.dataset.bl, txt: n.cloneContents().textContent.trim() }; const r = n.getBoundingClientRect();
    bt.style.left = Math.min(innerWidth - 150, Math.max(8, r.left)) + 'px'; bt.style.top = Math.min(innerHeight - 50, r.bottom + 10) + 'px'; bt.hidden = false;
  });
  bt.onpointerdown = async e => { e.preventDefault(); if (!alvo || !atual) return; const m = alvo; await mud({ marcas: [...marcas(), { ...m, resumo: m.txt }] }); getSelection().removeAllRanges(); destacar(m); };
}
/** Guarda o ponto exato da leitura para retomar depois. */
let tPos;
export function ligarPosicao() {
  addEventListener('scroll', () => { clearTimeout(tPos); tPos = setTimeout(() => {
    if (!atual || !$('.licao')) return; const p = [...document.querySelectorAll('.licao .bl')].find(x => x.getBoundingClientRect().bottom > 90);
    if (p && +p.dataset.bl !== (E.blocos[atual.b.id]?.pos ?? 0)) { const pos = +p.dataset.bl; bloco(atual.b.id, { pos }); }
  }, 700); }, { passive: true });
}

/** Anotação vinda de outro aparelho entra na caixa aberta, se a pessoa não estiver escrevendo nela. */
export function atualizarNotas() { const t = $('#notas'); if (t && atual && document.activeElement !== t) t.value = E.blocos[atual.b.id]?.notas ?? ''; }
export function telaHoje() {
  const h = hoje(), falta = difDias(h, E.indice.prova), R = revisoes(), C = cartoesDevidos().length, A = atrasados(), u = E.config.ultimo;
  const alvo = E.dmeta.get(h) ?? (h < E.indice.dias[0].data ? E.indice.dias[0] : E.indice.dias.at(-1));
  const estudados = E.respostas.map(r => r.dia).concat(Object.values(E.blocos).map(b => b.lido).filter(Boolean)), seq = sequencia(estudados, h);
  mostrar(`<h1>${falta > 0 ? `Faltam ${plural(falta, 'dia', 'dias')} para a prova` : falta === 0 ? 'A prova é hoje' : 'Prova realizada em 21/02/2027'}</h1><p class="fraco">Prova prevista: 21/02/2027. ${seq ? `Sequência de estudo: ${plural(seq, 'dia', 'dias')}.` : ''}</p>
  ${u ? `<div class="cx"><h2>Continuar de onde parei</h2><p>${esc(u.nome)}</p><a class="bt pri" href="${esc(u.rota)}">Continuar</a></div>` : ''}
  <div class="cx"><h2>${alvo.data === h ? 'Hoje' : 'Programação'}: ${alvo.diaSemana}, ${br(alvo.data)}</h2><div id="parte"></div><a class="bt pri" href="#/dia/${alvo.data}">Abrir o dia</a></div>
  <div class="cx"><h2>Revisões e cartões de hoje</h2><p>${plural(R.pend.length, 'revisão pendente', 'revisões pendentes')}, ${plural(R.extra.filter(x => x.vencida).length, 'reforço', 'reforços')} e ${plural(C, 'cartão', 'cartões')} na fila.</p><div class="acoes"><a class="bt" href="#/revisoes">Abrir revisões</a><a class="bt" href="#/cartoes">Praticar cartões</a></div></div>
  <div class="cx"><h2>Conteúdos atrasados</h2>${A.length ? `<ul class="lista">${A.map(d => `<li><a href="#/dia/${d.data}">${br(d.data)} ${d.diaSemana}</a> <span class="tag ${sit(d)}">${SIT[sit(d)]}</span><br><span class="fraco">${d.blocos.map(b => esc(b.titulo)).join(' + ')}</span></li>`).join('')}</ul>` : '<p>Nenhum dia atrasado.</p>'}</div>`);
  if (alvo.pronto) resumoDia($('#parte'), alvo); else $('#parte').innerHTML = `<p>${alvo.blocos.map(b => esc(b.titulo)).join(' + ')}</p>`;
}
export function lembrar(rota) {
  const [, , data, aba] = rota.split('/'); const d = E.dmeta.get(data); if (!d?.pronto || !aba) return;
  const b = d.blocos.find(x => x.disc === aba); config('ultimo', { rota, nome: `${br(data)} · ${b ? 'Leitura: ' + b.titulo : aba === 'questoes' ? 'Questões do dia' : 'Cartões do dia'}` });
}
export const limparAtual = () => { atual = null; };
