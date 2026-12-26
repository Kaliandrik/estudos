// Persistência: IndexedDB (principal) + cópia em disco pelo servidor local ou banco na nuvem (sinc.js).
// A loja `sinc` guarda, por registro ou campo, quando mudou (ts) e se falta enviar (pend).
const NOME = 'gcm-mucambo', LOJAS = ['blocos', 'respostas', 'questoes', 'cartoes', 'simulados', 'config'], TODAS = [...LOJAS, 'sinc'];
const POR_CAMPO = new Set(['blocos', 'questoes']), META = '@'; // nessas lojas cada campo sincroniza sozinho: anotar no celular não desfaz a leitura do PC
let db;
const pedido = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const fimDe = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
const chave = (loja, id, campo = '') => JSON.stringify([loja, id, campo]);
const sincroniza = (loja, id) => !(loja === 'config' && id === 'dispositivo');
/** [campo, valor] de cada parte sincronizável de um registro. */
const partes = (loja, o) => !sincroniza(loja, o.id) ? [] : POR_CAMPO.has(loja) ? Object.keys(o).filter(k => k !== 'id') : [''];
export async function abrir() {
  const r = indexedDB.open(NOME, 2);
  r.onupgradeneeded = e => {
    const b = r.result, tx = r.transaction;
    if (e.oldVersion < 1) LOJAS.forEach(l => b.createObjectStore(l, { keyPath: 'id' }));
    const s = b.createObjectStore('sinc', { keyPath: 'id' }); s.createIndex('pend', 'pend');
    // progresso anterior à sincronização: marca para enviar, com a menor prioridade
    if (e.oldVersion) for (const l of LOJAS) tx.objectStore(l).getAll().onsuccess = x => { for (const o of x.target.result) for (const c of partes(l, o)) s.put({ id: chave(l, o.id, c), ts: 1, pend: 1 }); };
  };
  r.onblocked = () => alert('Feche as outras abas deste site para concluir a atualização.');
  db = await pedido(r); db.onversionchange = () => db.close(); navigator.storage?.persist?.();
}
export async function lerTudo() {
  const tx = db.transaction(LOJAS), o = {};
  await Promise.all(LOJAS.map(async l => { o[l] = await pedido(tx.objectStore(l).getAll()); }));
  return o;
}
/** Grava `mud` no registro. Nas lojas por campo, altera só os campos recebidos. */
export function gravar(loja, mud) {
  const tx = db.transaction([loja, 'sinc'], 'readwrite'), s = tx.objectStore(loja), z = tx.objectStore('sinc'), agora = Date.now();
  if (POR_CAMPO.has(loja)) s.get(mud.id).onsuccess = e => s.put({ ...e.target.result, ...mud }); else s.put(mud);
  for (const c of partes(loja, mud)) { const id = chave(loja, mud.id, c); z.get(id).onsuccess = e => z.put({ id, ts: Math.max(agora, (e.target.result?.ts ?? 0) + 1), pend: 1 }); }
  return fimDe(tx);
}
/** Troca todo o progresso. Na nuvem, vale como corte: o que for mais antigo que este momento é descartado. */
export async function substituirTudo(dados) {
  const tx = db.transaction(TODAS, 'readwrite'), z = tx.objectStore('sinc');
  z.getAll().onsuccess = e => {
    const corte = Math.max(Date.now(), ...e.target.result.map(x => x.ts ?? 0)); z.clear(); z.put({ id: META, desde: 0, corte, corteEnviar: true });
    for (const l of LOJAS) { const s = tx.objectStore(l); s.clear(); for (const x of dados[l] ?? []) { s.put(x); for (const c of partes(l, x)) z.put({ id: chave(l, x.id, c), ts: corte + 1, pend: 1 }); } }
  };
  await fimDe(tx);
}
/** O que falta enviar (até `max` itens) e o ponto da última leitura. */
export async function pendentes(max) {
  const tx = db.transaction(TODAS), z = tx.objectStore('sinc'), meta = await pedido(z.get(META)) ?? { desde: 0, corte: 0 };
  const l = await pedido(z.index('pend').getAll(1, max)), mudancas = await Promise.all(l.map(async x => {
    const [loja, id, campo] = JSON.parse(x.id), o = await pedido(tx.objectStore(loja).get(id)); return { loja, id, campo, ts: x.ts, valor: (campo ? o?.[campo] : o) ?? null };
  }));
  return { meta, mudancas };
}
/** Confirma o envio e aplica o que veio de outros aparelhos. Devolve as mudanças aceitas e se houve corte. */
export async function receber(enviadas, r, corteEnviado) {
  const tx = db.transaction(TODAS, 'readwrite'), z = tx.objectStore('sinc'), aceitas = []; let cortou = false;
  const fim = fimDe(tx), meta = await pedido(z.get(META)) ?? { corte: 0 };
  // outro "substituir tudo" aconteceu aqui durante o envio: descarta esta resposta e recomeça
  if (meta.corteEnviar && meta.corte !== corteEnviado) { await fim; return { aceitas, cortou, repetir: true }; }
  if (r.corte > meta.corte) {
    for (const x of await pedido(z.getAll())) {
      if (x.id === META || x.ts > r.corte) continue; cortou = true; z.delete(x.id);
      const [loja, id, campo] = JSON.parse(x.id), s = tx.objectStore(loja); if (!campo) { s.delete(id); continue; }
      const o = await pedido(s.get(id)); if (o) { delete o[campo]; if (Object.keys(o).length > 1) s.put(o); else s.delete(id); }
    }
  }
  for (const m of enviadas) { const id = chave(m.loja, m.id, m.campo), x = await pedido(z.get(id)); if (x?.ts === m.ts) z.put({ id, ts: x.ts }); }
  for (const m of r.registros) {
    if (!LOJAS.includes(m.loja) || !sincroniza(m.loja, m.id)) continue;
    const id = chave(m.loja, m.id, m.campo), x = await pedido(z.get(id)); if (x && (x.ts > m.ts || (x.ts === m.ts && !(x.ts === 1)))) continue;
    const s = tx.objectStore(m.loja); if (m.campo) s.put({ id: m.id, ...await pedido(s.get(m.id)), [m.campo]: m.valor }); else if (m.valor) s.put(m.valor); else continue;
    z.put({ id, ts: m.ts }); aceitas.push(m);
  }
  z.put({ id: META, desde: r.desde, corte: Math.max(meta.corte ?? 0, r.corte) }); await fim; return { aceitas, cortou };
}
export const validarBackup = b => b?.app === NOME && b.dados && LOJAS.every(l => Array.isArray(b.dados[l]) && b.dados[l].every(x => x && x.id !== undefined));
export const empacotar = dados => ({ app: NOME, versao: 1, em: new Date().toISOString(), dados });
