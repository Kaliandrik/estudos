import { iniciar, E, hoje, vazio } from './estado.js';
import { difDias } from './logica.js';
import { $, ligarAcoes, tela } from './ui.js';
import { telaDia, telaHoje, ligarMarcador, ligarPosicao, lembrar, limparAtual, atualizarNotas } from './telas/dia.js';
import { S, iniciarSinc } from './sinc.js';
import { telaSimulados } from './telas/simulados.js';
import * as T from './telas/outras.js';
const MENU = [['', 'Hoje'], ['calendario', 'Calendário'], ['revisoes', 'Revisões'], ['cartoes', 'Cartões'], ['erros', 'Erros'], ['marcados', 'Marcados'], ['simulados', 'Simulados'], ['painel', 'Desempenho'], ['edital', 'Edital'], ['ajustes', 'Backup']];
const ROTAS = { '': telaHoje, dia: telaDia, calendario: T.telaCalendario, revisoes: T.telaRevisoes, cartoes: T.telaCartoes, erros: T.telaErros, marcados: T.telaMarcados, simulados: telaSimulados, painel: T.telaPainel, edital: T.telaEdital, ajustes: T.telaAjustes };
const avisar = t => { const a = $('#aviso'); a.textContent = t; a.hidden = false; };
async function rota() {
  const h = location.hash || '#/', [, r = '', a = '', b = ''] = h.split('/'); limparAtual(); $('#marcador').hidden = true;
  $('#nav').innerHTML = MENU.map(([k, n]) => `<a href="#/${k}" ${k === r ? 'aria-current="page"' : ''}>${n}</a>`).join(''); $('#nav').classList.remove('aberto'); $('#menu').setAttribute('aria-expanded', false);
  scrollTo(0, 0);
  try { await (ROTAS[r] ?? telaHoje)(a, b); if ((location.hash || '#/') !== h) return; if (r === 'dia') lembrar(h); $('#aviso').hidden = true; } catch (e) { if ((location.hash || '#/') !== h) return; console.error(e); tela().innerHTML = `<h1>Não foi possível abrir esta tela</h1><p>${S.modo === 'local' ? 'Verifique se a janela do INICIAR-SITE continua aberta' : 'Verifique a sua internet'} e recarregue a página. Seu progresso está salvo.</p>`; }
}
const NUVEM = { sair: 'Entrar', ok: 'Sincronizado', enviando: 'Sincronizando…', offline: 'Sem conexão', erro: 'Falha ao sincronizar' };
function mostrarNuvem() { const a = $('#nuvem'); a.hidden = S.modo === 'local'; a.textContent = NUVEM[S.modo] ?? ''; a.className = S.modo; if (location.hash === '#/ajustes') T.situacaoNuvem(); }
addEventListener('sinc', mostrarNuvem);
// chegou progresso de outro aparelho: atualiza as telas de consulta, sem interromper leitura, questões ou prova
addEventListener('progresso-remoto', () => { atualizarNotas(); if (/^#?\/?(calendario|revisoes|painel)?$/.test(location.hash)) rota(); });
addEventListener('falha-gravacao', () => avisar('Não foi possível salvar o progresso. Exporte um backup em “Backup” e verifique o espaço em disco.'));
$('#menu').onclick = () => { const o = $('#nav').classList.toggle('aberto'); $('#menu').setAttribute('aria-expanded', o); };
$('#tema').onclick = () => { const r = document.documentElement, escuro = r.dataset.tema ? r.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme:dark)').matches; r.dataset.tema = localStorage.tema = escuro ? 'claro' : 'escuro'; };
try {
  await iniciar(); ligarAcoes(); ligarMarcador(); ligarPosicao();
  const f = difDias(hoje(), E.indice.prova); $('#contagem').textContent = f > 0 ? `${f} dias para a prova` : '';
  await iniciarSinc(); mostrarNuvem(); if (S.modo === 'sair' && !sessionStorage.semEntrar) { sessionStorage.semEntrar = '1'; history.replaceState(null, '', '#/ajustes'); }
  if (S.modo === 'local' && vazio()) { const r = await fetch('/api/backup').catch(() => null); if (r?.status === 200) { const b = await r.json(); if (b.dados?.respostas?.length || b.dados?.blocos?.length) await T.aplicar(b).catch(() => {}); } }
  addEventListener('hashchange', rota); await rota();
  // vira o dia automaticamente se a página ficar aberta
  let dia = hoje(); document.addEventListener('visibilitychange', () => { if (!document.hidden && dia !== hoje()) location.reload(); });
} catch (e) { console.error(e); tela().innerHTML = '<h1>O site não carregou</h1><p>No computador, abra pelo arquivo INICIAR-SITE.bat. Na internet, verifique a conexão. Use Edge, Chrome ou Firefox atualizados, fora da janela anônima.</p>'; }
