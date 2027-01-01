// Servidor local, sem dependências. Uso: node scripts/servidor.mjs [--rede] [--abrir] [--porta N]
import { createServer } from 'node:http';
import { readFile, writeFile, readdir, mkdir, rename, unlink } from 'node:fs/promises';
import { join, normalize, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import { networkInterfaces } from 'node:os';
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), APP = join(R, 'app');
const arg = process.argv, rede = arg.includes('--rede'), PORTA = +(arg[arg.indexOf('--porta') + 1] || 0) || 4127;
const BK = process.env.GCM_BACKUPS || join(R, 'backups', 'progresso');
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const fim = (res, c, t = '', tipo = 'text/plain') => { res.writeHead(c, { 'content-type': tipo + '; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(t); };
let fila = Promise.resolve();

async function guardar(req, res) {
  // só aceita a própria página (evita que outro site grave aqui)
  if (req.headers.origin !== 'http://' + req.headers.host || !/^application\/json/.test(req.headers['content-type'] ?? '')) return fim(res, 403);
  const p = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > 30e6) return fim(res, 413); p.push(c); }
  let b; try { b = JSON.parse(Buffer.concat(p)); } catch { return fim(res, 400); }
  if (b?.app !== 'gcm-mucambo' || !b.dados) return fim(res, 400);
  const disp = String(b.dispositivo ?? 'pc').replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'pc';
  fila = fila.catch(() => {}).then(async () => {
    await mkdir(BK, { recursive: true });
    const d = new Date(), dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, arq = join(BK, `auto_${dia}_${disp}.json`);
    await writeFile(arq + '.tmp', JSON.stringify(b)); await rename(arq + '.tmp', arq);
    const v = (await readdir(BK)).filter(f => /^auto_.*\.json$/.test(f) && f.endsWith(`_${disp}.json`)).sort();
    for (const f of v.slice(0, -20)) await unlink(join(BK, f)); // mantém os 20 dias mais recentes por aparelho
  });
  await fila; fim(res, 204);
}
async function ultimo(res) {
  const l = []; for (const f of await readdir(BK).catch(() => [])) if (/^auto_.*\.json$/.test(f)) try { l.push(JSON.parse(await readFile(join(BK, f), 'utf8'))); } catch { /* ignora arquivo danificado */ }
  const cheio = b => ['blocos', 'respostas', 'cartoes'].some(k => b.dados?.[k]?.length);
  l.splice(0, l.length, ...l.filter(cheio)); l.sort((a, b) => a.em.localeCompare(b.em)); return l.length ? fim(res, 200, JSON.stringify(l.at(-1)), 'application/json') : fim(res, 204);
}
const srv = createServer(async (req, res) => {
  try {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u === '/api/backup') return req.method === 'POST' ? await guardar(req, res) : await ultimo(res);
    if (u === '/api/ping') return fim(res, 200, 'gcm-mucambo');
    const arq = normalize(join(APP, u === '/' ? 'index.html' : u));
    if (!arq.startsWith(APP + sep)) return fim(res, 403);
    const corpo = await readFile(arq); // lê antes de responder: se não existir, o erro vira 404
    res.writeHead(200, { 'content-type': (TIPO[extname(arq)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-cache' }).end(corpo);
  } catch (e) { if (!res.headersSent) fim(res, e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 500, 'Erro: ' + e.code); }
});
const url = `http://localhost:${PORTA}/`, abrir = () => arg.includes('--abrir') && exec(`start "" "${url}"`);
srv.on('error', async e => {
  if (e.code === 'EADDRINUSE') {
    const t = await fetch(url + 'api/ping').then(r => r.text()).catch(() => '');
    if (t === 'gcm-mucambo') { console.log('O site já estava aberto em outra janela. Abrindo o navegador...'); abrir(); return; }
    console.error(`A porta ${PORTA} está ocupada por outro programa. Feche-o e tente de novo.`);
  } else console.error(e.message);
  process.exitCode = 1;
});
srv.listen(PORTA, rede ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`\n  GCM Mucambo 2027 - site no ar: ${url}`);
  if (rede) for (const i of Object.values(networkInterfaces()).flat()) if (i.family === 'IPv4' && !i.internal) console.log(`  No celular (mesmo Wi-Fi): http://${i.address}:${PORTA}/`);
  console.log('\n  Deixe esta janela aberta enquanto estuda. Para encerrar, feche-a.\n'); abrir();
});
