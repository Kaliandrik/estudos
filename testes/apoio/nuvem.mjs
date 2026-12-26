// Imita a Vercel (arquivos de app/ + /api) com um Postgres de verdade em memória (PGlite).
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname } from 'node:path';
import { PGlite } from '@electric-sql/pglite'; import { criarServico } from '../../nuvem/servico.mjs';
export const SENHA = 'senha-de-teste-123';
export async function banco() {
  const pg = new PGlite();
  return { pg, lote: q => pg.transaction(async tx => { const r = []; for (const x of q) r.push((await tx.query(x.text, x.params ?? [])).rows); return r; }) };
}
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
export async function nuvem(porta) {
  const b = await banco(), s = criarServico({ lote: b.lote, senha: SENHA }), x = { ...b, U: `http://localhost:${porta}/`, fora: false };
  const srv = createServer(async (req, res) => {
    const u = new URL(req.url, x.U).pathname, f = { '/api/sync': s.sincronizar, '/api/entrar': s.entrar }[u];
    if (f) {
      if (x.fora) return req.socket.destroy();
      const p = []; for await (const c of req) p.push(c);
      const r = await f(new Request(new URL(req.url, x.U), { method: req.method, headers: req.headers, ...(p.length ? { body: Buffer.concat(p) } : {}) }));
      res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(await r.text());
    }
    try { const a = u === '/' ? '/index.html' : u, d = await readFile(new URL('../../app' + a, import.meta.url)); res.writeHead(200, { 'content-type': (TIPO[extname(a)] ?? 'application/octet-stream') + '; charset=utf-8' }); res.end(d); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => srv.listen(porta, r)); x.fechar = async () => { srv.closeAllConnections(); srv.close(); await b.pg.close(); }; return x;
}
