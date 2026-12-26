import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync } from 'node:fs';
import { NAV, BK, ate, pausa, comSite } from './apoio/navegador.mjs';
const D = '2026-12-21', op = { skip: !NAV && 'nenhum navegador encontrado', timeout: 60000 };
test('estudo de um dia no navegador', op, async t => comSite(4210, async x => {
    const { U } = x; let N = await x.abrir(); const js = s => N.js(s), ir = h => N.ir(h);
    await t.test('leitura: pergunta, marca, anotação e conclusão', async () => {
      await ir(`#/dia/${D}/esp`); await N.foto('leitura'); assert.ok(await js(`return document.querySelectorAll('.licao .bl').length>20`));
      await js(`document.querySelector('[data-a=rev]').click();document.querySelector('.est').click();const t=document.querySelector('#notas');t.value='minha nota';t.dispatchEvent(new Event('input',{bubbles:true}))`); await pausa(600);
      await js(`const b=[...document.querySelectorAll('.licao .bl p')][0],r=document.createRange(),x=b.firstChild;r.setStart(x,0);r.setEnd(x,20);getSelection().removeAllRanges();getSelection().addRange(r)`); await pausa(200);
      await js(`document.querySelector('#marcador').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`); await pausa(200); assert.ok(await js(`return !!document.querySelector('.licao mark')`), 'trecho realçado');
      await js(`document.querySelector('[data-a=ler]').click()`); await ate(async () => /Lido em/.test(await js(`return document.querySelector('#fimleitura').textContent`)), 'leitura concluída');
    });
    await t.test('questões: gabarito oculto, erro vai ao caderno', async () => {
      await ir(`#/dia/${D}/questoes`); await ate(() => js(`return !!document.querySelector('.alt')`), 'questão'); assert.equal(await js(`return document.querySelectorAll('.just,.certa').length`), 0); await N.foto('questao');
      const g = await js(`return (await (await fetch('dados/${D}.json')).json()).questoes.map(q=>q.g)`);
      for (let i = 0; i < 20; i++) { const m = i < 2 ? (g[i] + 1) % 4 : g[i]; await js(`document.querySelectorAll('.nq button')[${i}].click();await new Promise(r=>setTimeout(r,30));document.querySelectorAll('.alt')[${m}].click();await new Promise(r=>setTimeout(r,30));document.querySelector('[data-q=conf]').click();await new Promise(r=>setTimeout(r,60))`); if (i === 0) { assert.equal(await js(`return document.querySelectorAll('.just').length`), 4); await N.foto('corrigida'); } }
      assert.match(await js(`return document.querySelector('#quiz').textContent`), /18 de 20/); await ir('#/erros'); await pausa(300); assert.equal(await js(`return document.querySelectorAll('#lista details').length`), 2); await js(`document.querySelector('#lista details').open=true`); await N.foto('erros');
    });
    await t.test('dia conclui, cartões classificam, revisão é agendada', async () => {
      await ir(`#/dia/${D}/port`); await js(`document.querySelector('[data-a=ler]').click()`); await ate(() => js(`return !!document.querySelector('[data-a=desler]')`), 'leitura concluída'); await ir(`#/dia/${D}`); assert.match(await js(`return document.querySelector('.tag').textContent`), /conclu/);
      await ir('#/cartoes'); await js(`document.querySelector('[data-c=v]').click()`); await pausa(150); await js(`document.querySelector('[data-c="3"]').click()`); await pausa(150); assert.match(await js(`return document.querySelector('#fila').textContent`), /1 de/); await ir('#/revisoes'); assert.match(await js(`return document.querySelector('main').textContent`), /Administrativo: fundamentos/);
    });
    await t.test('progresso persiste ao fechar o navegador', async () => {
      await pausa(4500); assert.ok(readdirSync(BK).some(f => f.startsWith('auto_')), 'cópia em disco'); const e = N.erros; await N.fechar(); assert.deepEqual(e, []);
      N = await x.abrir(); await ate(() => N.js(`return /Continuar/.test(document.querySelector('main').textContent)`), 'retomar'); await N.ir(`#/dia/${D}`); assert.match(await N.js(`return document.querySelector('.tag').textContent`), /conclu/); await N.ir(`#/dia/${D}/esp`); assert.equal(await N.js(`return document.querySelector('#notas').value`), 'minha nota'); assert.ok(await N.js(`return !!document.querySelector('.licao mark')`));
    });
    await t.test('cópia vazia mais nova não esconde a boa', async () => {
      const dados = { blocos: [], respostas: [], questoes: [], cartoes: [], simulados: [], config: [] };
      assert.equal((await fetch(U + 'api/backup', { method: 'POST', headers: { 'content-type': 'application/json', origin: U.slice(0, -1) }, body: JSON.stringify({ app: 'gcm-mucambo', em: '2099-01-01T00:00:00Z', dispositivo: 'vazio', dados }) })).status, 204);
      assert.ok((await (await fetch(U + 'api/backup')).json()).dados.respostas.length > 0);
    });
    await t.test('backup: apagar tudo e restaurar', async () => {
      await N.js(`const d=await import('/js/db.js');await d.abrir();await d.substituirTudo({})`); await N.cmd('Page.reload'); await pausa(1500); // aceita o diálogo de restauração
      await N.ir(`#/dia/${D}`); assert.match(await N.js(`return document.querySelector('.tag').textContent`), /conclu/); assert.equal(await N.js(`const d=await import('/js/db.js');return d.validarBackup({app:'x'})||d.validarBackup({app:'gcm-mucambo',dados:{}})`), false);
    });
}));
