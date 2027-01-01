import { E, cartao, cartaoMud, cartoesDevidos, hoje } from './estado.js';
import { agendarCartao, DISC } from './logica.js';
import { plural } from './ui.js';
const NOTAS = [['Errei', 'ruim'], ['Difícil', 'dif'], ['Bom', 'bom'], ['Fácil', 'facil']];
const TIPO = { nova: 'Novo', apr: 'Errado, de novo', rev: 'Revisão' };
const tipo = id => { const c = E.cartoes[id]; return !c ? 'nova' : c.nota === 0 ? 'apr' : 'rev'; };
/** Três contadores, como no Anki: novos, errados e a revisar. */
export function contagem(ids, atual) {
  const n = { nova: 0, apr: 0, rev: 0 }; for (const i of ids) n[tipo(i)]++;
  return `<span class="conta" role="img" aria-label="${plural(n.nova, 'novo', 'novos')}, ${plural(n.apr, 'errado', 'errados')}, ${n.rev} a revisar">${Object.entries(n).map(([k, v]) => `<b class="${k}${k === atual ? ' atual' : ''}">${v}</b>`).join('')}</span>`;
}
let ativa = null; // fila que recebe os atalhos de teclado
document.addEventListener('keydown', e => {
  if (!ativa?.el.isConnected || e.ctrlKey || e.metaKey || e.altKey) return;
  const fora = e.target !== document.body && !ativa.el.contains(e.target) && e.target.id !== 'tela', ficha = ativa.el.querySelector('.ficha'); if (fora || !ficha) return;
  const r = ficha.getBoundingClientRect(); if (r.bottom < 60 || r.top > innerHeight) return;
  const avanca = e.key === ' ' || e.key === 'Enter';
  if (e.repeat) { if (avanca) e.preventDefault(); return; } // tecla segurada não classifica vários cartões
  if (avanca && e.target.closest?.('button,a')) return; // o próprio botão em foco responde
  if (avanca) { e.preventDefault(); ativa.tecla('espaco'); } else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); ativa.tecla(+e.key - 1); } else if (e.key.toLowerCase() === 'z') ativa.tecla('volta');
});
/** Fila de cartões com recuperação ativa. aoMudar: chamada depois de cada classificação. */
export function fila(el, ids, aoMudar) {
  const total = ids.length, f = [...ids], placar = [0, 0, 0, 0]; let feitos = 0, virado = false, ocupado = false, ult = null, antes; // antes: situação do cartão a usar se ele for reclassificado
  const $ = s => el.querySelector(s), foco = s => $(s)?.focus({ preventScroll: true });
  const base = id => antes?.id === id ? antes.v : E.cartoes[id];
  const fim = () => {
    const n = placar.reduce((a, b) => a + b, 0), ok = n - placar[0];
    el.innerHTML = total ? `<div class="cx fim"><h3>Baralho concluído!</h3><p>${plural(total, 'cartão estudado', 'cartões estudados')}. Você lembrou em ${Math.round(100 * ok / n)}% das tentativas.</p><div class="placar">${NOTAS.map(([t, c], k) => `<div class="${c}"><strong>${placar[k]}</strong>${t}</div>`).join('')}</div><div class="acoes"><button data-c="volta">↶ Voltar ao último</button></div></div>` : '<div class="cx"><p>Nenhum cartão nesta fila.</p></div>';
  };
  const desenhar = async () => {
    virado = false; if (!f.length) return fim();
    const id = f[0], c = await cartao(id), t = tipo(id); if (f[0] !== id) return;
    const topo = `<div class="topo"><span>${DISC[c.disc]}</span><span class="selo ${t}">${TIPO[t]}</span></div>`;
    el.innerHTML = `<section class="anki"><div class="linha"><span class="fraco">${feitos} de ${total} concluídos</span>${contagem(f, t)}</div><div class="barra" role="img" aria-label="${Math.round(100 * feitos / total)}% da fila"><i style="width:${100 * feitos / total}%"></i></div>
    <div class="pilha${f.length > 1 ? ' mais' : ''}"><div class="ficha"><div class="face frente">${topo}<div class="meio"><p>${c.f}</p></div><p class="dica">Responda em voz alta ou por escrito antes de virar.</p></div><div class="face verso" aria-hidden="true"></div></div></div>
    <div class="resp"><button class="pri mostrar" data-c="v">Mostrar resposta</button></div>
    <div class="linha rodape"><button data-c="volta" ${ult ? '' : 'disabled'}>↶ Voltar</button><span class="fraco teclas">Espaço vira · 1 a 4 classificam · Z volta</span></div></section>`;
    el.querySelector('.verso').dataset.topo = topo; foco('[data-c=v]');
  };
  const virar = async () => {
    if (virado || !f.length) return; const id = f[0], c = await cartao(id); if (virado || f[0] !== id || !$('.verso')) return; virado = true;
    const h = hoje(), prazo = n => { const { iv } = agendarCartao(base(id), n, h); return iv ? plural(iv, 'dia', 'dias') : 'já já'; }, v = $('.verso');
    v.innerHTML = `${v.dataset.topo}<div class="meio" role="status"><p class="perg-min">${c.f}</p><hr><p>${c.v}</p></div>`; v.removeAttribute('aria-hidden'); $('.frente').setAttribute('aria-hidden', 'true'); $('.ficha').classList.add('virada');
    $('.resp').innerHTML = NOTAS.map(([t, k], i) => `<button class="nota-bt ${k}" data-c="${i}"><small>${prazo(i)}</small>${t}</button>`).join(''); foco('[data-c="2"]');
  };
  const classificar = async n => {
    const id = f.shift(), ant = base(id); antes = undefined; ult = { id, ant, n };
    await cartaoMud(id, agendarCartao(ant, n, hoje())); placar[n]++;
    if (n === 0) f.splice(Math.min(4, f.length), 0, id); else feitos++; // "Errei" volta na mesma sessão
    aoMudar?.(); await desenhar();
  };
  /** Reabre o último cartão. A nota dada continua salva até ser trocada por outra, calculada sobre a situação anterior. */
  const voltar = async () => {
    if (!ult) return; const { id, ant, n } = ult; ult = null; placar[n]--;
    if (n === 0) f.splice(f.indexOf(id), 1); else feitos--;
    f.unshift(id); antes = { id, v: ant }; await desenhar(); await virar();
  };
  const agir = async a => {
    if (ocupado) return; ocupado = true;
    try { if (a === 'volta') await voltar(); else if (a === 'v') await virar(); else if (a === 'espaco') await (virado ? classificar(2) : virar()); else if (virado && f.length) await classificar(a); } finally { ocupado = false; }
  };
  el.onclick = e => { const b = e.target.closest('[data-c]'); if (b) return agir(/^\d$/.test(b.dataset.c) ? +b.dataset.c : b.dataset.c); if (e.target.closest('.ficha') && !virado && getSelection().isCollapsed) agir('v'); };
  ativa = { el, tecla: agir };
  return desenhar();
}
/** Tela Cartões: escolha do baralho, com a contagem de cada disciplina. */
export function baralhos(lista, el) {
  let disc = ''; const ids = d => cartoesDevidos().filter(i => !d || E.cmeta.get(i).disc === d);
  const listar = () => { lista.innerHTML = [['', 'Todos os baralhos'], ...Object.entries(DISC)].map(([k, n]) => { const x = ids(k); return `<button data-d="${k}" aria-pressed="${k === disc}" ${x.length || k === disc ? '' : 'disabled'}><span>${n}</span>${contagem(x)}</button>`; }).join(''); };
  lista.onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; disc = b.dataset.d; listar(); fila(el, ids(disc), listar); };
  listar(); return fila(el, ids(''), listar);
}
