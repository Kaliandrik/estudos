// Sincronização com a nuvem. No servidor local (INICIAR-SITE) não existe /api/sync, e nada disto é ativado.
import * as DB from './db.js';
import { aplicarRemoto, recarregar } from './estado.js';
export const S = { modo: 'local', falta: 0 }; // local | sair (falta senha) | ok | enviando | offline | erro
const mudou = (modo, falta = S.falta) => { S.modo = modo; S.falta = falta; dispatchEvent(new Event('sinc')); };
const LOTE = 1000; let rodando = null, denovo = false, timer, espera = 2000;
const limite = ms => AbortSignal.timeout(ms), pedir = (u, corpo, extra) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: limite(20000), ...extra });
export async function iniciarSinc() {
  try {
    const r = await fetch('/api/sync', { signal: limite(6000), cache: 'no-store' });
    if (r.status === 404) { if (!localStorage.nuvem) return; throw 0; }
    const b = await r.json(); if (!b.nuvem) throw 0; localStorage.nuvem = '1'; mudou(b.logado ? 'enviando' : 'sair');
  } catch { if (!localStorage.nuvem) return; mudou('offline'); }
  addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => document.hidden ? despachar() : sincronizar());
  addEventListener('progresso', () => { if (S.modo === 'local') return; clearTimeout(timer); timer = setTimeout(sincronizar, 1500); });
  setInterval(() => { if (!document.hidden) sincronizar(); }, 60000);
  if (S.modo === 'enviando') await Promise.race([sincronizar(), new Promise(r => setTimeout(r, 6000))]);
}
/** Envia o que falta e busca o que mudou em outros aparelhos. Uma execução por vez. */
export function sincronizar() {
  if (S.modo === 'local' || S.modo === 'sair') return Promise.resolve();
  if (rodando) { denovo = true; return rodando; }
  clearTimeout(timer);
  return rodando = (async () => {
    try {
      do {
        denovo = false; const { meta, mudancas } = await DB.pendentes(LOTE); mudou('enviando', mudancas.length);
        const r = await pedir('/api/sync', { desde: meta.desde, mudancas, ...(meta.corteEnviar ? { corte: meta.corte } : {}) });
        if (r.status === 401) { mudou('sair'); return; }
        if (!r.ok) throw Error('nuvem ' + r.status);
        const b = await r.json(), x = await DB.receber(mudancas, b, meta.corteEnviar ? meta.corte : undefined);
        if (x.cortou) await recarregar(); else if (x.aceitas.length) aplicarRemoto(x.aceitas);
        if (x.cortou || x.aceitas.length) dispatchEvent(new Event('progresso-remoto'));
        if (b.mais || mudancas.length === LOTE || x.repetir) denovo = true;
      } while (denovo);
      espera = 2000; mudou('ok', 0);
    } catch (e) {
      const { mudancas } = await DB.pendentes(LOTE).catch(() => ({ mudancas: [] })); mudou(navigator.onLine === false || e instanceof TypeError || e?.name === 'TimeoutError' ? 'offline' : 'erro', mudancas.length);
      clearTimeout(timer); timer = setTimeout(sincronizar, espera = Math.min(espera * 2, 60000));
    } finally { rodando = null; }
  })();
}
/** Ao sair da página: envio curto que o navegador conclui em segundo plano. A confirmação vem na próxima sincronização. */
async function despachar() {
  if (S.modo === 'local' || S.modo === 'sair') return;
  const { meta, mudancas } = await DB.pendentes(200).catch(() => ({ mudancas: [] })); if (!mudancas.length || meta.corteEnviar) return;
  const corpo = JSON.stringify({ desde: meta.desde, mudancas }); if (corpo.length < 30000) fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: corpo, keepalive: true }).catch(() => {});
}
export async function entrar(senha) {
  const r = await pedir('/api/entrar', { senha }).catch(() => null); if (!r) return 'Sem conexão com o site.';
  const b = await r.json().catch(() => ({})); if (!r.ok) return b.erro ?? 'Não foi possível entrar.';
  mudou('enviando'); await sincronizar(); return '';
}
export async function sair() { await sincronizar(); const r = await pedir('/api/entrar', { sair: true }).catch(() => null); if (r?.ok) mudou('sair'); return !!r?.ok; }
