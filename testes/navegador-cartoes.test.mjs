import test from 'node:test'; import assert from 'node:assert/strict';
import { NAV, ate, pausa, comSite } from './apoio/navegador.mjs';
const D = '2026-12-21', op = { skip: !NAV && 'nenhum navegador encontrado', timeout: 60000 };
test('cartões no navegador', op, async t => comSite(4270, async x => {
    const N = await x.abrir(), js = s => N.js(s), txt = s => js(`return document.querySelector('${s}')?.textContent??''`), E = s => js(`const {E}=await import('/js/estado.js');return ${s}`);
    const tam = (width, height, mobile) => N.cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    const tecla = async k => { const p = { key: k, code: k === ' ' ? 'Space' : k, text: k, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0) }; await N.cmd('Input.dispatchKeyEvent', { type: 'keyDown', ...p }); await N.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...p, text: undefined }); await pausa(250); };
    await tam(1366, 900, false); await js(`const s=await import('/js/estado.js');for(const b of s.E.dmeta.get('${D}').blocos)await s.bloco(b.id,{lido:'${D}'})`); await N.ir('#/cartoes'); await ate(() => js(`return !!document.querySelector('.ficha')`), 'ficha');
    const total = await E(`(await import('/js/estado.js')).cartoesDevidos().length`);
    await t.test('resposta só aparece ao virar; prazos nos botões', async () => {
      assert.equal(await txt('.verso'), ''); await N.foto('cartao-frente'); await tecla(' '); await pausa(600); assert.ok((await txt('.verso')).length > 20);
      assert.deepEqual(await js(`return [...document.querySelectorAll('.nota-bt small')].map(x=>x.textContent)`), ['já já', '1 dia', '3 dias', '7 dias']); assert.ok(await js(`const r=document.querySelector('.resp').getBoundingClientRect();return r.bottom<=innerHeight&&r.top>0`), 'botões à vista'); await N.foto('cartao-verso');
    });
    await t.test('teclado classifica, voltar corrige sem contar duas vezes', async () => {
      await tecla('4'); assert.match(await txt('.anki'), /1 de/); let c = await E('Object.values(E.cartoes)'); assert.equal(c.length, 1); assert.equal(c[0].iv, 7);
      assert.deepEqual(Object.keys(c[0]).sort(), ['id', 'iv', 'nota', 'prox', 'ult', 'vezes'], 'formato salvo não mudou');
      await tecla('z'); assert.match(await txt('.anki'), /0 de/); assert.ok(await js(`return !!document.querySelector('.ficha.virada')`)); await tecla('2'); c = await E('Object.values(E.cartoes)'); assert.equal(c.length, 1); assert.equal(c[0].iv, 1); assert.equal(c[0].vezes, 1);
    });
    await t.test('errado volta na mesma sessão e contadores acompanham', async () => {
      await tecla(' '); await tecla('1'); assert.match(await txt('.anki'), /1 de/); assert.match(await txt('.anki .conta .apr'), /1/); assert.match(await txt('.baralhos .conta .apr'), /1/);
      await js(`for(let i=0;i<8&&!document.querySelector('.selo.apr');i++){document.querySelector('[data-c=v]').click();await new Promise(r=>setTimeout(r,60));document.querySelector('[data-c="2"]').click();await new Promise(r=>setTimeout(r,60))}`); assert.ok(await js(`return !!document.querySelector('.selo.apr')`));
    });
    await t.test('clique duplo classifica um cartão só', async () => { const a = await E('Object.values(E.cartoes).reduce((s,c)=>s+c.vezes,0)'); await js(`document.querySelector('[data-c=v]').click();await new Promise(r=>setTimeout(r,80));const b=document.querySelector('[data-c="2"]');b.click();b.click()`); await pausa(200); assert.equal(await E('Object.values(E.cartoes).reduce((s,c)=>s+c.vezes,0)'), a + 1); });
    await t.test('fila termina com resumo e nada fica vencido', async () => {
      await js(`for(let i=0;i<${total * 2}&&document.querySelector('.anki');i++){document.querySelector('[data-c=v]').click();await new Promise(r=>setTimeout(r,40));document.querySelector('[data-c="3"]').click();await new Promise(r=>setTimeout(r,40))}`);
      assert.match(await txt('#fila'), /concluído/); await N.foto('cartao-fim'); assert.equal(await E(`(await import('/js/estado.js')).cartoesDevidos().length`), 0);
    });
    await t.test('celular: sem rolagem lateral, inclusive na resposta longa', async () => { await tam(375, 760, true); await N.ir('#/dia/2026-12-23/cartoes'); await ate(() => js(`return !!document.querySelector('.ficha')`), 'ficha'); await js(`for(let i=0;i<4;i++){document.querySelector('[data-c=v]').click();await new Promise(r=>setTimeout(r,60));document.querySelector('[data-c="2"]').click();await new Promise(r=>setTimeout(r,60))}document.querySelector('[data-c=v]').click();scrollTo(0,420)`); await pausa(700); assert.ok(await js(`return document.documentElement.scrollWidth<=innerWidth`)); await N.foto('cartao-cel'); });
}));
