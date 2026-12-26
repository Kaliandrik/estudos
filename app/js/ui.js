export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const tela = () => $('#tela');
let acoes = {};
/** Mostra uma tela; `mapa` liga data-a="nome" a funções (elemento, evento). */
export function mostrar(html, mapa = {}) { tela().innerHTML = html; acoes = mapa; }
export function ligarAcoes() {
  tela().addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.matches('textarea,select,input')) acoes[b.dataset.a]?.(b, e); });
  tela().addEventListener('change', e => { const b = e.target.closest('select[data-a],input[data-a]'); if (b) acoes[b.dataset.a]?.(b, e); });
  tela().addEventListener('input', e => { const b = e.target.closest('textarea[data-a]'); if (b) acoes[b.dataset.a]?.(b, e); });
}
export const barra = p => `<div class="barra" role="img" aria-label="${p ?? 0}%"><i style="width:${p ?? 0}%"></i></div>`;
export const SIT = { concluido: 'concluído', parcial: 'parcial', pendente: 'pendente', 'sem-conteudo': 'conteúdo em produção' };
export const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
export const texto = html => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; };
