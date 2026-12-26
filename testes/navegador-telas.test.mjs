import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync } from 'node:fs';
import { NAV, BK, ate, pausa, comSite } from './apoio/navegador.mjs';
const D = '2026-12-21', op = { skip: !NAV && 'nenhum navegador encontrado', timeout: 60000 };
test('telas, segurança e celular', op, async t => comSite(4220, async x => {
    const { U } = x; let N = await x.abrir(); const js = s => N.js(s), ir = h => N.ir(h);
    await t.test('servidor recusa origem alheia e caminho fora do site', async () => { assert.equal((await fetch(U + 'api/backup', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://mal.example' }, body: '{}' })).status, 403); assert.notEqual((await fetch(U + '..%2fpackage.json')).status, 200); assert.equal((await fetch(U + 'api/sync', { signal: AbortSignal.timeout(2000) })).status, 404); });
    await t.test('todas as telas abrem', async () => { for (const r of ['calendario', 'revisoes', 'cartoes', 'erros', 'marcados', 'simulados', 'painel', 'edital', 'ajustes']) { await ir('#/' + r); assert.ok(!/Não foi possível/.test(await js(`return document.querySelector('h1').textContent`)), r); await N.foto(r); } });
    await t.test('trocar de tela antes de o conteúdo chegar não mostra erro', async () => {
      await js(`window.fetchReal=fetch;window.fetch=async(...a)=>{await new Promise(r=>setTimeout(r,400));return fetchReal(...a)};location.hash='#/dia/2027-01-15/questoes';await new Promise(r=>setTimeout(r,100));location.hash='#/painel';await new Promise(r=>setTimeout(r,900));window.fetch=fetchReal`);
      assert.match(await js(`return document.querySelector('h1').textContent`), /esempenho/);
    });
    await t.test('celular: sem rolagem lateral', async () => {
      await N.cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 760, deviceScaleFactor: 2, mobile: true });
      for (const r of ['/', '/calendario', '/painel', '/edital', '/erros', `/dia/${D}`, `/dia/${D}/esp`, `/dia/${D}/questoes`]) { await N.ir('#' + r); await pausa(200); assert.ok(await N.js(`return document.documentElement.scrollWidth<=innerWidth`), 'rolagem em ' + r); await N.foto('cel' + r.replaceAll('/', '-')); }
      await N.js(`document.querySelector('#menu').click()`); assert.ok(await N.js(`return document.querySelector('#nav a').offsetHeight>0`)); await N.js(`document.querySelector('#tema').click()`); await N.foto('cel-escuro');
    });
}));
