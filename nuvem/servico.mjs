// Sincronização do progresso. Independe do banco: recebe `lote(consultas)`, que executa tudo em UMA transação
// e devolve a lista de linhas de cada consulta. Em produção é o Neon (nuvem/neon.mjs); nos testes, um Postgres local.
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
const LOJAS = new Set(['blocos', 'respostas', 'questoes', 'cartoes', 'simulados', 'config']);
const DIAS = 180, PAGINA = 3000, MAX = 2000;
const json = (c, o, h = {}) => new Response(JSON.stringify(o), { status: c, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const ESQUEMA = [
  'select pg_advisory_xact_lock(4127)',
  'create table if not exists registros (loja text not null, id text not null, campo text not null, valor jsonb, ts bigint not null, seq bigint not null, primary key (loja, id, campo))',
  'create index if not exists registros_seq on registros (seq)',
  'create sequence if not exists registros_ordem',
  'create table if not exists ajustes (chave text primary key, valor bigint not null)',
  'create table if not exists tentativas (ip text not null, em timestamptz not null default now())',
].map(text => ({ text }));

export function criarServico({ lote, senha, banco = true }) {
  const semBanco = () => json(503, { erro: 'O banco Neon ainda não está conectado ao projeto da Vercel (falta DATABASE_URL).' });
  let pronto; const esquema = () => pronto ??= lote(ESQUEMA).catch(e => { pronto = null; throw e; });
  let chave; const assinar = t => createHmac('sha256', chave ??= scryptSync(senha, 'gcm-mucambo', 32)).update(t).digest('base64url');
  const igual = (a, b) => { const x = createHmac('sha256', 'c').update(a).digest(), y = createHmac('sha256', 'c').update(b).digest(); return timingSafeEqual(x, y); };
  const semSenha = () => !senha || senha.length < 10;
  const logado = req => { const m = /(?:^|;\s*)gcm=(\d+)\.([\w-]+)/.exec(req.headers.get('cookie') ?? ''); return !semSenha() && !!m && +m[1] > Date.now() && igual(m[2], assinar(m[1])); };
  // POST só da própria página: cookie SameSite=Strict + JSON + mesma origem
  const daPagina = req => { const o = req.headers.get('origin'), h = req.headers.get('host') ?? new URL(req.url).host; try { return new URL(o).host === h && /^application\/json/.test(req.headers.get('content-type') ?? ''); } catch { return false; } };
  const cookie = (req, v, s) => `gcm=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${s}${/^(localhost|127\.0\.0\.1)(:|$)/.test(req.headers.get('host') ?? '') ? '' : '; Secure'}`;
  const protegido = f => async req => { try { return await f(req); } catch (e) { console.error(e); return json(500, { erro: 'Falha no servidor. O progresso continua salvo no aparelho.' }); } };

  const entrar = protegido(async req => {
    if (req.method !== 'POST') return json(405, {});
    if (!daPagina(req)) return json(403, {});
    if (semSenha()) return json(503, { erro: 'Defina SENHA_ACESSO na Vercel, com 10 caracteres ou mais, e publique de novo.' });
    const b = await req.json().catch(() => ({}));
    if (b.sair) return json(200, { logado: false }, { 'set-cookie': cookie(req, '', 0) });
    if (!banco) return semBanco();
    await esquema(); const ip = (req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? '').trim().slice(0, 60);
    const [, [n]] = await lote([{ text: `delete from tentativas where em < now() - interval '15 minutes'` }, { text: 'select count(*) filter (where ip = $1)::int as meu, count(*)::int as todos from tentativas', params: [ip] }]);
    if (n.meu >= 10 || n.todos >= 200) return json(429, { erro: 'Muitas tentativas. Espere 15 minutos.' });
    if (typeof b.senha !== 'string' || !igual(b.senha, senha)) { await lote([{ text: 'insert into tentativas (ip) values ($1)', params: [ip] }]); return json(401, { erro: 'Senha incorreta.' }); }
    const ate = String(Date.now() + DIAS * 864e5); return json(200, { logado: true }, { 'set-cookie': cookie(req, `${ate}.${assinar(ate)}`, DIAS * 86400) });
  });

  const sincronizar = protegido(async req => {
    if (req.method === 'GET') return json(200, { nuvem: true, logado: logado(req) });
    if (req.method !== 'POST') return json(405, {});
    if (!daPagina(req)) return json(403, {});
    if (!logado(req)) return json(401, { erro: 'Entre com a senha.' });
    const b = await req.json().catch(() => null), nat = x => Number.isSafeInteger(x) && x >= 0;
    if (!b || !nat(b.desde) || !Array.isArray(b.mudancas) || b.mudancas.length > MAX || (b.corte !== undefined && (!nat(b.corte) || b.corte > Date.now() + 864e5))) return json(400, { erro: 'Pedido inválido.' });
    if (!b.mudancas.every(m => m && LOJAS.has(m.loja) && typeof m.id === 'string' && m.id && m.id.length <= 200 && typeof m.campo === 'string' && m.campo.length <= 40 && nat(m.ts))) return json(400, { erro: 'Registro inválido.' });
    if (!banco) return semBanco();
    await esquema(); const q = [{ text: 'select pg_advisory_xact_lock(4127)' }]; // uma sincronização por vez: a ordem de `seq` nunca tem buracos
    if (b.corte) q.push({ text: `insert into ajustes values ('corte', $1) on conflict (chave) do update set valor = greatest(ajustes.valor, excluded.valor)`, params: [b.corte] }, { text: 'delete from registros where ts <= $1', params: [b.corte] });
    if (b.mudancas.length) q.push({ text: `insert into registros (loja, id, campo, valor, ts, seq)
      select loja, id, campo, valor, least(ts, $2::bigint), nextval('registros_ordem') from jsonb_to_recordset($1::jsonb) as x(loja text, id text, campo text, valor jsonb, ts bigint)
      where ts > coalesce((select valor from ajustes where chave = 'corte'), 0)
      on conflict (loja, id, campo) do update set valor = excluded.valor, ts = excluded.ts, seq = excluded.seq where excluded.ts > registros.ts`, params: [JSON.stringify(b.mudancas), Date.now() + 3e5] });
    q.push({ text: 'select loja, id, campo, valor, ts::float8 as ts, seq::float8 as seq from registros where seq > $1 order by seq limit $2', params: [b.desde, PAGINA] }, { text: `select valor::float8 as v from ajustes where chave = 'corte'` });
    const r = await lote(q), linhas = r.at(-2);
    return json(200, { registros: linhas.map(({ seq, ...x }) => x), desde: linhas.at(-1)?.seq ?? b.desde, mais: linhas.length === PAGINA, corte: r.at(-1)[0]?.v ?? 0 });
  });
  return { entrar, sincronizar };
}
