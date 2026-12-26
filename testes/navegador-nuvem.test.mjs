import test from 'node:test'; import assert from 'node:assert/strict';
import { NAV, abrirNav, ate } from './apoio/navegador.mjs'; import { nuvem, SENHA } from './apoio/nuvem.mjs';
const D = '2026-12-21';
test('PC e celular com o mesmo progresso', { skip: !NAV && 'nenhum navegador encontrado', timeout: 80000 }, async t => {
  const n = await nuvem(4250), abertos = [];
  const abrir = async (porta, perfil) => { const N = await abrirNav(porta, perfil); abertos.push(N); await N.cmd('Page.navigate', { url: n.U }); await ate(() => N.js(`return !!document.querySelector('h1')`), 'tela inicial'); return N; };
  const entrar = async (N, senha) => { await ate(() => N.js(`return !!document.querySelector('#senha')`), 'pedido de senha'); await N.js(`document.querySelector('#senha').value='${senha}';document.querySelector('#fentrar button').click()`); };
  const pronto = N => ate(() => N.js(`return document.querySelector('#nuvem').className==='ok'`), 'sincronizado');
  const voltar = N => N.js(`document.dispatchEvent(new Event('visibilitychange'))`), est = (N, s) => N.js(`const {E}=await import('/js/estado.js');return ${s}`);
  const responder = N => N.js(`document.querySelectorAll('.alt')[0].click();await new Promise(r=>setTimeout(r,50));document.querySelector('[data-q=conf]').click()`);
  try {
    const [pc, cel] = await Promise.all([abrir(4350, 'pc'), abrir(4351, 'cel')]);
    await cel.cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 760, deviceScaleFactor: 2, mobile: true });
    await t.test('pede a senha e recusa a errada', async () => { await entrar(pc, 'senha-errada'); await ate(async () => /incorreta/.test(await pc.js(`return document.querySelector('#sit-nuvem').textContent`)), 'aviso'); await cel.foto('nuvem-entrar'); assert.ok(await cel.js(`return document.documentElement.scrollWidth<=innerWidth`)); });
    await t.test('o que foi feito no PC aparece no celular', async () => {
      await entrar(pc, SENHA); await pronto(pc); await pc.ir(`#/dia/${D}/esp`);
      await pc.js(`const t=document.querySelector('#notas');t.value='nota do PC';t.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-a=ler]').click()`);
      await pc.ir(`#/dia/${D}/questoes`); await ate(() => pc.js(`return !!document.querySelector('.alt')`), 'questão'); await responder(pc);
      await ate(async () => (await n.pg.query(`select count(*)::int as n from registros where loja='respostas' or campo in ('notas','lido')`)).rows[0].n === 3, 'chegou ao banco');
      await entrar(cel, SENHA); await pronto(cel); await cel.ir(`#/dia/${D}/esp`);
      assert.equal(await cel.js(`return document.querySelector('#notas').value`), 'nota do PC'); assert.match(await cel.js(`return document.querySelector('#fimleitura').textContent`), /Lido em/); assert.equal(await est(cel, 'E.respostas.length'), 1);
    });
    await t.test('sem conexão nada se perde, e os dois lados se juntam', async () => {
      n.fora = true; await cel.js(`const t=document.querySelector('#notas');t.focus();t.value='nota do celular';t.dispatchEvent(new Event('input',{bubbles:true}));t.blur()`);
      await ate(() => cel.js(`return document.querySelector('#nuvem').className==='offline'`), 'aviso de sem conexão');
      await cel.ir(`#/dia/${D}/questoes`); await cel.js(`document.querySelectorAll('.nq button')[1].click()`); await responder(cel);
      await pc.js(`document.querySelectorAll('.nq button')[2].click()`); await responder(pc); await ate(() => est(pc, 'E.respostas.length===2'), 'resposta no PC');
      n.fora = false; await voltar(cel); await pronto(cel); await voltar(pc); await pronto(pc); await voltar(cel); await ate(() => est(cel, 'E.respostas.length===3'), 'celular completo');
      assert.equal(await est(pc, 'E.respostas.length'), 3); assert.equal(await est(pc, `E.blocos['${D}-esp'].notas`), 'nota do celular'); assert.ok(await est(pc, `E.blocos['${D}-esp'].lido`));
    });
    await t.test('continua conectado ao recarregar e mostra o mesmo número', async () => { await cel.js(`window.antes=1;setTimeout(()=>location.reload(),50)`); await ate(() => cel.js(`return !window.antes&&document.querySelector('#nuvem').className==='ok'`), 'recarregou'); assert.equal(await est(cel, 'E.respostas.length'), 3); });
    await t.test('importar backup substitui nos dois aparelhos', async () => {
      await pc.js(`const {instantaneo,restaurar}=await import('/js/estado.js');const d=instantaneo();d.respostas=d.respostas.slice(0,1);await restaurar(d)`);
      await ate(async () => (await n.pg.query(`select count(*)::int as n from registros where loja='respostas'`)).rows[0].n === 1, 'banco substituído'); await voltar(cel); await ate(() => est(cel, 'E.respostas.length===1'), 'celular substituído');
    });
    for (const N of [pc, cel]) assert.deepEqual(N.erros, []);
  } finally { await Promise.all(abertos.map(N => N.fechar())); await n.fechar(); }
});
