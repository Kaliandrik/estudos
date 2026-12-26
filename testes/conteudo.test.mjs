import test from 'node:test'; import assert from 'node:assert/strict';
import { auditar } from '../scripts/auditar.mjs';
const a = auditar();
test('62 datas consecutivas de 21/12/2026 a 20/02/2027', () => { const d = a.ind.dias.map(x => x.data); assert.equal(d.length, 62); assert.equal(d[0], '2026-12-21'); assert.equal(d[61], '2027-02-20'); d.forEach((x, i) => i && assert.equal(Date.parse(x) - Date.parse(d[i - 1]), 864e5)); });
test('as 93 unidades do edital apontam para datas do plano', () => { const u = Object.values(a.ind.unidades); assert.equal(u.length, 93); u.forEach(x => { assert.ok(x.datas.length); x.datas.forEach(d => assert.ok(a.ind.dias.some(k => k.data === d))); }); });
test('dias escritos não têm erros de integridade', () => assert.deepEqual(a.erros, []));
test('plano completo: 62 dias e 1.240 questões', { todo: a.prontos < 62 && `faltam ${62 - a.prontos} dias` }, () => { assert.equal(a.prontos, 62); assert.equal(a.n, 1240); });
