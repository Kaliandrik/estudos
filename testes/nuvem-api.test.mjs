import test from 'node:test'; import assert from 'node:assert/strict';
import { criarServico } from '../nuvem/servico.mjs'; import { banco, SENHA } from './apoio/nuvem.mjs';
const b = await banco(), s = criarServico({ lote: b.lote, senha: SENHA }), H = 'gcm.exemplo.app';
const pedir = (f, corpo, h = {}) => f(new Request(`https://${H}/api/x`, { method: 'POST', headers: { host: H, origin: `https://${H}`, 'content-type': 'application/json', ...h }, body: JSON.stringify(corpo) }));
let cookie; const sinc = async (corpo, st = 200) => { const r = await pedir(s.sincronizar, { desde: 0, mudancas: [], ...corpo }, { cookie }); assert.equal(r.status, st); return r.json(); };
const nota = (valor, ts, id = 'b1', campo = 'notas') => ({ loja: 'blocos', id, campo, valor, ts });
test.after(() => b.pg.close());
test('só entra com a senha certa e pela própria página', async () => {
  assert.equal((await pedir(s.sincronizar, { desde: 0, mudancas: [] })).status, 401);
  assert.equal((await pedir(s.entrar, { senha: 'errada' })).status, 401);
  assert.equal((await pedir(s.entrar, { senha: SENHA }, { origin: 'https://mal.example' })).status, 403);
  const r = await pedir(s.entrar, { senha: SENHA }), c = r.headers.get('set-cookie'); assert.equal(r.status, 200); assert.match(c, /HttpOnly; SameSite=Strict;.*Secure/); cookie = c.split(';')[0];
  assert.equal((await pedir(s.sincronizar, { desde: 0, mudancas: [] }, { cookie: cookie.replace(/.$/, x => x === 'A' ? 'B' : 'A') })).status, 401, 'cookie adulterado');
  const venc = `gcm=${Date.now() - 1000}.${cookie.split('.')[1]}`; assert.equal((await pedir(s.sincronizar, { desde: 0, mudancas: [] }, { cookie: venc })).status, 401, 'cookie com data trocada');
});
test('senha ausente ou curta bloqueia o acesso', async () => { for (const senha of [undefined, '', 'curta']) { const x = criarServico({ lote: b.lote, senha }); assert.equal((await pedir(x.entrar, { senha: senha ?? '' })).status, 503); assert.equal((await pedir(x.sincronizar, { desde: 0, mudancas: [] }, { cookie })).status, 401); } });
test('dez erros bloqueiam o endereço, sem afetar outros', async () => {
  const ip = { 'x-real-ip': '9.9.9.9' }; for (let i = 0; i < 10; i++) assert.equal((await pedir(s.entrar, { senha: 'x' }, ip)).status, 401);
  assert.equal((await pedir(s.entrar, { senha: SENHA }, ip)).status, 429); assert.equal((await pedir(s.entrar, { senha: SENHA }, { 'x-real-ip': '8.8.8.8' })).status, 200);
});
test('vale a mudança mais recente de cada campo, em qualquer ordem de chegada', async () => {
  await sinc({ mudancas: [nota('nova', 200), nota('2026-12-26', 150, 'b1', 'lido')] }); await sinc({ mudancas: [nota('velha', 100)] });
  const r = await sinc({}); assert.equal(r.registros.find(x => x.campo === 'notas').valor, 'nova'); assert.equal(r.registros.find(x => x.campo === 'lido').valor, '2026-12-26');
  assert.equal((await sinc({ desde: r.desde })).registros.length, 0, 'só o que mudou desde a última leitura');
});
test('reenviar não duplica; pedidos simultâneos não se perdem', async () => {
  const m = Array.from({ length: 40 }, (_, i) => ({ loja: 'respostas', id: 'r' + i, campo: '', ts: 300, valor: { id: 'r' + i, ok: true } }));
  await Promise.all([...m.map(x => sinc({ mudancas: [x] })), sinc({ mudancas: m })]); assert.equal((await sinc({})).registros.filter(x => x.loja === 'respostas').length, 40);
});
test('mais de 3.000 registros chegam em páginas', async () => {
  for (let k = 0; k < 2; k++) await sinc({ mudancas: Array.from({ length: 2000 }, (_, i) => ({ loja: 'respostas', id: `p${k}-${i}`, campo: '', ts: 400, valor: { id: `p${k}-${i}` } })) });
  let desde = 0, n = 0, r; do { r = await sinc({ desde }); desde = r.desde; n += r.registros.length; } while (r.mais); assert.equal(n, 4042);
});
test('corte apaga o antigo e recusa envio atrasado', async () => {
  await sinc({ corte: 1000, mudancas: [nota('restaurada', 1001)] }); const r = await sinc({ mudancas: [nota('atrasada', 900, 'b9')] });
  assert.equal(r.corte, 1000); assert.deepEqual(r.registros.map(x => x.valor), ['restaurada']);
});
test('recusa dados malformados', async () => { for (const x of [{ mudancas: [{ ...nota('a', 1), loja: 'outra' }] }, { mudancas: [nota('a', -1)] }, { desde: 'x' }, { mudancas: 'x' }, { mudancas: Array(2001).fill(nota('a', 1)) }]) await sinc(x, 400); });
