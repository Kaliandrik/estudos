// Só aparência: completa a altura das caixas até a próxima linha da pauta (variável CSS --aj). Não lê nem grava progresso.
const IRREG = '.cx,.nota,.perg,.acoes,.abas,.nq,.cal,.nums,.rolavel,.anki,.baralhos,table,textarea', PAUTA = 32;
const tela = document.querySelector('#tela');
const alinhar = el => { const r = el.getBoundingClientRect().height % PAUTA; el.style.setProperty('--aj', (r < .05 ? 0 : PAUTA - r).toFixed(2) + 'px'); };
const obs = new ResizeObserver(l => l.forEach(x => x.target.isConnected ? alinhar(x.target) : obs.unobserve(x.target)));
/** Alinha o que está na tela agora. A leitura chama antes de voltar ao ponto salvo. */
export function pautar() { for (const el of tela.querySelectorAll(IRREG)) if (!el.parentElement.closest(IRREG)) { alinhar(el); obs.observe(el); } }
new MutationObserver(pautar).observe(tela, { childList: true, subtree: true });
