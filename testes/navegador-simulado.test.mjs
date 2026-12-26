import test from 'node:test'; import assert from 'node:assert/strict';
import { NAV, ate, comSite } from './apoio/navegador.mjs';
test('simulado completo com relógio', { skip: !NAV && 'nenhum navegador encontrado', timeout: 60000 }, async t => comSite(4230, async x => {
  const N = await x.abrir(), js = s => N.js(s), texto = () => js(`return document.querySelector('main').textContent`);
  await t.test('monta 40 questões, 3 horas, sem mostrar gabarito', async () => {
    await N.ir('#/simulados'); await js(`document.querySelector('[data-a=novo]').click()`);
    await ate(() => js(`return !!document.querySelector('#rel')?.textContent`), 'prova');
    assert.equal(await js(`return document.querySelectorAll('.nq button').length`), 40);
    assert.match(await js(`return document.querySelector('#rel').textContent`), /^(3h00|2h59)/);
    assert.equal(await js(`return document.querySelectorAll('.alt').length`), 4); assert.equal(await js(`return document.querySelectorAll('.certa,.errada,.nota').length`), 0);
  });
  await t.test('guarda a marcação ao recarregar e corrige ao entregar', async () => {
    await js(`document.querySelectorAll('.alt')[1].click()`); await ate(async () => /1\/40 marcadas/.test(await texto()), 'marcação');
    await js(`window.antes=1;setTimeout(()=>location.reload(),50)`); await ate(async () => !await js(`return window.antes`) && /1\/40 marcadas/.test(await texto()), 'retomada');
    await js(`document.querySelector('[data-a=fim]').click()`); await ate(async () => /Pontuação/.test(await texto()), 'resultado');
    assert.match(await texto(), /Não atinge o mínimo/); assert.equal(await js(`return document.querySelectorAll('details').length`), 40);
  });
}));
