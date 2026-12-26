// Estado em memória, espelhado no IndexedDB a cada alteração.
import * as DB from './db.js';
import { isoDe, resumoQuestoes, revisoesDoBloco, situacaoDia, nivelBloco, desempenho, reforcos, difDias } from './logica.js';
export const E = { indice: null, blocos: {}, respostas: [], questoes: {}, cartoes: {}, simulados: [], config: {}, qmeta: new Map(), cmeta: new Map(), bmeta: new Map(), dmeta: new Map(), resumo: new Map() };
export const hoje = () => isoDe(new Date());
const cache = new Map();
export async function carregarDia(data) {
  if (!cache.has(data)) cache.set(data, fetch(`dados/${data}.json`).then(r => { if (!r.ok) throw Error('Conteúdo não encontrado: ' + data); return r.json(); }));
  try { return await cache.get(data); } catch (e) { cache.delete(data); throw e; }
}
export async function questao(id) { return (await carregarDia(id.slice(0, 10))).questoes.find(q => q.id === id); }
export async function cartao(id) { return (await carregarDia(id.slice(0, 10))).cartoes.find(q => q.id === id); }
const BLOCO = { revisoes: [], notas: '', marcas: [] }, porTs = (a, b) => a.ts - b.ts;
function espelhar(d) {
  E.blocos = Object.fromEntries(d.blocos.map(x => [x.id, { ...BLOCO, ...x }])); E.questoes = Object.fromEntries(d.questoes.map(x => [x.id, x]));
  E.cartoes = Object.fromEntries(d.cartoes.map(x => [x.id, x])); E.config = Object.fromEntries(d.config.map(x => [x.id, x.v]));
  E.respostas = d.respostas.sort(porTs); E.simulados = d.simulados.sort(porTs); E.resumo = resumoQuestoes(E.respostas);
}
export const recarregar = async () => espelhar(await DB.lerTudo());
/** Reflete em memória o que chegou de outros aparelhos (já gravado no IndexedDB). */
export function aplicarRemoto(mudancas) {
  const novas = new Map();
  for (const { loja, id, campo, valor } of mudancas) {
    if (loja === 'blocos') E.blocos[id] = { ...BLOCO, id, ...E.blocos[id], [campo]: valor };
    else if (loja === 'questoes') E.questoes[id] = { id, ...E.questoes[id], [campo]: valor };
    else if (loja === 'cartoes') E.cartoes[id] = valor;
    else if (loja === 'config') E.config[id] = valor.v;
    else if (loja === 'simulados') { const i = E.simulados.findIndex(x => x.id === id); if (i < 0) E.simulados.push(valor); else E.simulados[i] = valor; }
    else novas.set(id, valor);
  }
  E.simulados.sort(porTs);
  if (novas.size) { E.respostas = [...E.respostas.filter(r => !novas.has(r.id)), ...novas.values()].sort(porTs); E.resumo = resumoQuestoes(E.respostas); }
}
export const instantaneo = () => ({ blocos: Object.values(E.blocos), questoes: Object.values(E.questoes), cartoes: Object.values(E.cartoes), respostas: E.respostas, simulados: E.simulados, config: Object.entries(E.config).map(([id, v]) => ({ id, v })) });
export async function iniciar() {
  E.indice = await (await fetch('dados/indice.json')).json();
  for (const d of E.indice.dias) {
    E.dmeta.set(d.data, d);
    for (const b of d.blocos) E.bmeta.set(b.id, { ...b, data: d.data });
    for (const [id, disc, assunto] of d.q) E.qmeta.set(id, { disc, assunto, data: d.data });
    for (const [id, disc] of d.c) E.cmeta.set(id, { disc, data: d.data });
  }
  await DB.abrir(); espelhar(await DB.lerTudo());
  if (!E.config.dispositivo) await config('dispositivo', 'pc-' + Date.now().toString(36));
}
const erroGravar = e => { console.error(e); dispatchEvent(new CustomEvent('falha-gravacao', { detail: String(e) })); };
let timer;
function salvarDisco() { clearTimeout(timer); timer = setTimeout(async () => {
  if (vazio()) return; // nunca grava uma cópia vazia por cima da busca pela última cópia boa
  try { await fetch('/api/backup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...DB.empacotar(instantaneo()), dispositivo: E.config.dispositivo }) }); } catch { /* servidor fechado: IndexedDB já guardou */ }
}, 4000); }
const por = async (loja, obj) => { try { await DB.gravar(loja, obj); dispatchEvent(new Event('progresso')); if (!localStorage.nuvem) salvarDisco(); } catch (e) { erroGravar(e); } };
export async function config(id, v) { E.config[id] = v; await por('config', { id, v }); }
export async function bloco(id, mud) { const b = E.blocos[id] = { ...BLOCO, id, ...E.blocos[id], ...mud }; await por('blocos', { id, ...mud }); return b; }
export async function questaoMud(id, mud) { E.questoes[id] = { id, ...E.questoes[id], ...mud }; await por('questoes', { id, ...mud }); }
export async function cartaoMud(id, v) { E.cartoes[id] = { id, ...v }; await por('cartoes', E.cartoes[id]); }
export async function simuladoMud(s) { const i = E.simulados.findIndex(x => x.id === s.id); if (i < 0) E.simulados.push(s); else E.simulados[i] = s; await por('simulados', s); }
let ultTs = 0;
export async function responder(q, marcada, ok, ctx) {
  ultTs = Math.max(Date.now(), ultTs + 1); const r = { id: ultTs + '-' + q, ts: ultTs, dia: hoje(), q, m: marcada, ok, ctx };
  E.respostas.push(r); E.resumo = resumoQuestoes(E.respostas); await por('respostas', r);
}
export async function restaurar(dados) { await DB.substituirTudo(dados); await recarregar(); dispatchEvent(new Event('progresso')); if (!localStorage.nuvem) salvarDisco(); }
export const vazio = () => !E.respostas.length && !Object.keys(E.blocos).length && !Object.keys(E.cartoes).length;

// ---- consultas derivadas ----
export const sit = d => situacaoDia(d, E.blocos, E.resumo);
export const revsFeitas = () => Object.fromEntries(Object.values(E.blocos).map(b => [b.id, b.revisoes]));
export const nivel = b => nivelBloco(b, E.dmeta.get(b.data), E.blocos, E.resumo, revsFeitas());
export const des = () => desempenho(E.respostas, E.qmeta);
export function revisoes() {
  const h = hoje(), pend = [], fut = [];
  for (const b of Object.values(E.blocos)) {
    const m = E.bmeta.get(b.id); if (!m || !b.lido) continue;
    for (const r of revisoesDoBloco(b.lido, b.revisoes, h, E.indice.prova)) if (!r.feita) (r.devida <= h ? pend : fut).push({ ...r, bloco: m, atraso: difDias(r.devida, h) });
  }
  const ord = (a, b) => a.devida.localeCompare(b.devida);
  return { pend: pend.sort(ord), fut: fut.sort(ord), extra: reforcos(des(), h) };
}
export function cartoesDevidos() {
  const h = hoje(); // cartões entram na fila quando o conteúdo foi estudado
  return [...E.cmeta].filter(([id, m]) => { const c = E.cartoes[id]; return c ? c.prox <= h : E.blocos[`${m.data}-${m.disc}`]?.lido || E.dmeta.get(m.data).blocos.some(b => b.disc === 'misto' && E.blocos[b.id]?.lido); })
    .map(([id]) => id).sort((a, b) => (E.cartoes[a]?.nota ?? 1.5) - (E.cartoes[b]?.nota ?? 1.5) || a.localeCompare(b));
}
export const errosAssunto = (disc, assunto) => E.respostas.filter(r => !r.ok && E.qmeta.get(r.q)?.disc === disc && E.qmeta.get(r.q)?.assunto === assunto).length;
export const atrasados = () => E.indice.dias.filter(d => d.data < hoje() && !['concluido'].includes(sit(d)) && d.tipo !== 'descanso');
