// Componente único de questões: usado no dia, no caderno de erros, nas revisões e nos simulados.
import { E, questao, questaoMud, responder, errosAssunto } from './estado.js';
import { DISC } from './logica.js';
import { $, esc } from './ui.js';
const LET = 'ABCD';
/** opts: ctx, inicial (retoma respostas já dadas), aoTerminar, aoResponder */
export function quiz(el, ids, opts = {}) {
  const feito = {}; // id -> alternativa marcada nesta rodada
  if (opts.retomar) for (const r of E.respostas) if (r.ctx === opts.ctx && ids.includes(r.q)) feito[r.q] = r.m;
  let i = Math.max(0, ids.findIndex(id => feito[id] === undefined)), sel = null, vez = 0;
  const desenhar = async foco => {
    const meu = ++vez, id = ids[i], q = await questao(id); if (meu !== vez) return;
    const m = feito[id], resp = m !== undefined, st = E.questoes[id] ?? {}, n = Object.keys(feito).length;
    el.innerHTML = `<div class="nq" aria-label="Questões">${ids.map((x, k) => { const f = feito[x]; const ok = f !== undefined && E.resumo.get(x) && acerto(x, f); return `<button data-q="ir" data-i="${k}" class="${f === undefined ? '' : ok ? 'ok' : 'no'}" ${k === i ? 'aria-current="true"' : ''} aria-label="Questão ${k + 1}${f === undefined ? '' : ok ? ', certa' : ', errada'}">${k + 1}</button>`; }).join('')}</div>
    <article class="cx"><p class="fraco">Questão ${i + 1} de ${ids.length} · ${DISC[q.disc]} · ${q.assunto} · dificuldade ${q.dif}</p>
    ${q.enun.map(p => `<p>${p}</p>`).join('')}
    ${q.alts.map((a, k) => `<button class="alt ${resp ? (k === q.g ? 'certa' : k === m ? 'errada' : '') : k === sel ? 'sel' : ''}" data-q="alt" data-i="${k}" ${resp ? 'disabled' : ''} aria-pressed="${k === (resp ? m : sel)}"><b>${LET[k]})</b><span>${a.t}</span></button>${resp ? `<p class="just">${k === q.g ? '<strong>Correta.</strong>' : k === m ? '<strong>Sua resposta, incorreta.</strong>' : 'Incorreta.'} ${a.j}</p>` : ''}`).join('')}
    ${resp ? `<div class="nota" role="status"><b class="r">${m === q.g ? 'Você acertou' : `Você marcou ${LET[m]}; a correta é ${LET[q.g]}`}</b><p>${q.exp}</p>${q.ref ? `<p class="fraco">Referência: ${esc(q.ref)}</p>` : ''}${m !== q.g ? `<p class="fraco">Erros seus em “${q.assunto}”: ${errosAssunto(q.disc, q.assunto)}. A questão foi para o caderno de erros.</p>` : ''}</div>` : ''}
    <div class="acoes">${resp ? '' : `<button class="pri" data-q="conf" ${sel === null ? 'disabled' : ''}>Responder</button>`}
    ${i > 0 ? '<button data-q="ant">Anterior</button>' : ''}${i < ids.length - 1 ? `<button data-q="prox" class="${resp ? 'pri' : ''}">Próxima</button>` : ''}
    <button data-q="fav" aria-pressed="${!!st.fav}">${st.fav ? '★ Favorita' : '☆ Favoritar'}</button><button data-q="sin" aria-pressed="${!!st.sinal}">${st.sinal ? '⚑ Para revisar' : '⚐ Marcar para revisar'}</button></div></article>
    ${n === ids.length ? fim() : ''}`;
    if (foco) $('article', el)?.scrollIntoView({ block: 'start' });
  };
  const gab = {}; const acerto = (id, m) => gab[id] === m;
  const fim = () => { const ok = ids.filter(x => acerto(x, feito[x])).length; return `<div class="cx"><h3>Bateria concluída: ${ok} de ${ids.length} (${Math.round(100 * ok / ids.length)}%)</h3><div class="acoes"><button data-q="denovo">Refazer todas</button>${ok < ids.length ? '<button data-q="soerros">Refazer só as erradas</button>' : ''}${opts.extraFim ?? ''}</div></div>`; };
  el.onclick = async e => {
    const b = e.target.closest('[data-q]'); if (!b) return; const id = ids[i];
    switch (b.dataset.q) {
      case 'ir': i = +b.dataset.i; sel = null; return desenhar();
      case 'ant': i--; sel = null; return desenhar(true);
      case 'prox': i++; sel = null; return desenhar(true);
      case 'alt': sel = +b.dataset.i; await desenhar(); return el.querySelectorAll('.alt')[sel]?.focus({ preventScroll: true });
      case 'conf': { if (sel === null || feito[id] !== undefined) return; const m = sel; sel = null; feito[id] = m; await responder(id, m, m === gab[id], opts.ctx ?? 'treino'); await desenhar(); opts.aoResponder?.(); if (Object.keys(feito).length === ids.length) opts.aoTerminar?.(ids.filter(x => acerto(x, feito[x])).length); return; }
      case 'fav': await questaoMud(id, { fav: !E.questoes[id]?.fav }); return desenhar();
      case 'sin': await questaoMud(id, { sinal: !E.questoes[id]?.sinal }); return desenhar();
      case 'denovo': for (const k in feito) delete feito[k]; i = 0; opts = { ...opts, ctx: 'refazer' }; return desenhar(true);
      case 'soerros': return quiz(el, ids.filter(x => !acerto(x, feito[x])), { ...opts, ctx: 'refazer', retomar: false });
    }
  };
  return Promise.all(ids.map(async id => { gab[id] = (await questao(id)).g; })).then(() => desenhar());
}
