import { E, cartao, cartaoMud, hoje } from './estado.js';
import { agendarCartao, DISC, br } from './logica.js';
/** Fila de cartões com recuperação ativa. */
export function fila(el, ids, aoFim) {
  const total = ids.length, f = [...ids]; let feitos = 0, virado = false;
  const desenhar = async () => {
    if (!f.length) { el.innerHTML = `<div class="cx"><p>${total ? `Fila concluída: ${total} cartões.` : 'Nenhum cartão nesta fila.'}</p></div>`; return aoFim?.(); }
    const id = f[0], c = await cartao(id), h = hoje(), ant = E.cartoes[id];
    const quando = n => { const p = agendarCartao(ant, n, h).prox; return p === h ? 'hoje' : br(p); };
    el.innerHTML = `<p class="fraco">${feitos} de ${total} concluídos · ${DISC[c.disc]}</p><div class="cx cart"><p>${c.f}</p>${virado ? `<hr><p>${c.v}</p>` : ''}</div><div class="acoes">${virado ? ['Não aprendi', 'Difícil', 'Médio', 'Fácil'].map((n, k) => `<button data-c="${k}">${n} <span class="fraco">(${quando(k)})</span></button>`).join('') : '<button class="pri" data-c="v">Mostrar resposta</button>'}</div>${virado ? '' : '<p class="fraco">Responda em voz alta ou por escrito antes de mostrar.</p>'}`;
    el.querySelector('[data-c]')?.focus({ preventScroll: true });
  };
  el.onclick = async e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    if (b.dataset.c === 'v') { virado = true; return desenhar(); }
    const n = +b.dataset.c, id = f.shift(); virado = false; await cartaoMud(id, agendarCartao(E.cartoes[id], n, hoje()));
    if (n === 0) f.splice(Math.min(4, f.length), 0, id); else feitos++; // "Não aprendi" volta na mesma sessão
    desenhar();
  };
  return desenhar();
}
