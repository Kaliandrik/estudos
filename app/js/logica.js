// Regras puras (sem DOM nem banco): revisões, cartões, situação dos dias, desempenho.
export const DISC = { esp: 'Conhecimentos específicos', port: 'Português', mat: 'Matemática e Raciocínio Lógico', dir: 'Direito Adm. e Constitucional', info: 'Informática' };
export const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const somar = (iso, n) => { const [a, m, d] = iso.split('-').map(Number); return isoDe(new Date(a, m - 1, d + n)); };
export const difDias = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = s => { const [a, m, d] = s.split('-').map(Number); return [a, m - 1, d]; };
export const br = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';

const ETAPAS = [['R1', 1], ['R7', 7], ['R30', 30]];
/** Revisões de um bloco a partir da data REAL em que foi estudado.
 *  feitas: datas (ISO) das revisões já realizadas. Etapas vencidas juntas viram uma só pendência. */
export function revisoesDoBloco(lidoEm, feitas, hoje, prova) {
  if (!lidoEm) return [];
  const datas = [...feitas].sort(); let k = 0; const out = [];
  let acumulada = null;
  for (const [tipo, n] of ETAPAS) {
    const devida = somar(lidoEm, n);
    if (devida >= prova) continue; // não cabe antes da prova
    // a revisão que cumpre esta etapa é a primeira feita na data devida ou depois
    const f = datas.find(d => d >= devida);
    if (f) { out.push({ tipo, devida, feita: f }); continue; }
    if (devida <= hoje) { if (acumulada) { acumulada.tipo += '+' + tipo; continue; } acumulada = { tipo, devida }; out.push(acumulada); }
    else out.push({ tipo, devida });
  }
  return out;
}

/** Cartões: 0 não aprendi, 1 difícil, 2 médio, 3 fácil */
export function agendarCartao(ant, nota, hoje) {
  const iv = ant?.iv ?? 0;
  const novo = nota === 0 ? 0 : nota === 1 ? Math.max(1, Math.round(iv * 1.2)) : nota === 2 ? Math.max(3, Math.round(iv * 2)) : Math.max(7, Math.round(iv * 2.5));
  return { iv: Math.min(novo, 30), prox: somar(hoje, Math.min(novo, 30)), nota, vezes: (ant?.vezes ?? 0) + 1, ult: hoje };
}

/** respostas: [{q, ok, dia, ts}] em ordem cronológica -> Map q -> resumo */
export function resumoQuestoes(respostas) {
  const m = new Map();
  for (const r of respostas) {
    const x = m.get(r.q) ?? { n: 0, erros: 0, seguidos: 0 };
    x.n++; if (r.ok) x.seguidos++; else { x.erros++; x.seguidos = 0; x.ultErro = r; }
    x.ok = r.ok; x.dia = r.dia; m.set(r.q, x);
  }
  return m;
}
export const recuperada = x => x.erros > 0 && x.seguidos >= 2;

export function situacaoDia(d, blocos, resumo) {
  if (!d.pronto) return 'sem-conteudo';
  const lidos = d.blocos.filter(b => blocos[b.id]?.lido).length, resp = d.q.filter(q => resumo.has(q[0])).length;
  const precisa = d.tipo === 'descanso' ? 0 : d.q.length;
  if (lidos === d.blocos.length && resp >= precisa) return 'concluido';
  return lidos || resp || d.blocos.some(b => blocos[b.id]?.aberto) ? 'parcial' : 'pendente';
}

const pct = (a, n) => n ? Math.round(100 * a / n) : null;
/** Situação de aprendizagem do bloco: lido não é dominado. */
export function nivelBloco(b, d, blocos, resumo, revs) {
  const qs = d.q.filter(q => q[1] === b.disc && resumo.has(q[0]));
  const acertos = qs.filter(q => resumo.get(q[0]).ok).length, total = d.q.filter(q => q[1] === b.disc).length;
  const p = pct(acertos, qs.length), lido = !!blocos[b.id]?.lido;
  const suficiente = total > 0 && qs.length >= Math.min(6, total);
  let nivel = 'não estudado';
  if (lido) nivel = 'lido';
  if (lido && suficiente) nivel = p < 70 ? 'precisa de reforço' : p >= 80 && (revs[b.id]?.length ?? 0) > 0 ? 'dominado' : 'em consolidação';
  return { nivel, pct: p, resp: qs.length, total };
}

export function desempenho(respostas, qmeta) {
  const novo = () => ({ n: 0, ok: 0 }); const r = { geral: novo(), disc: {}, assunto: {}, semana: {} };
  const add = (o, ok) => { o.n++; if (ok) o.ok++; };
  for (const x of respostas) {
    const m = qmeta.get(x.q); if (!m) continue;
    add(r.geral, x.ok); add(r.disc[m.disc] ??= novo(), x.ok);
    const a = r.assunto[m.disc + '|' + m.assunto] ??= { ...novo(), disc: m.disc, assunto: m.assunto, ult: '', recentes: [] };
    add(a, x.ok); a.ult = x.dia; a.recentes.push(x.ok); if (a.recentes.length > 8) a.recentes.shift();
    const [y, mo, d] = x.dia.split('-').map(Number), dow = (new Date(y, mo - 1, d).getDay() + 6) % 7;
    add(r.semana[somar(x.dia, -dow)] ??= novo(), x.ok);
  }
  return r;
}
/** Assuntos difíceis: menos de 70% nas últimas 8 respostas (mínimo 3) -> revisão extra 3 dias após a última prática */
export function reforcos(des, hoje) {
  return Object.values(des.assunto).filter(a => a.recentes.length >= 3)
    .map(a => ({ ...a, p: pct(a.recentes.filter(Boolean).length, a.recentes.length), devida: somar(a.ult, 3) }))
    .filter(a => a.p < 70).sort((x, y) => x.p - y.p).map(a => ({ ...a, vencida: a.devida <= hoje }));
}
export function sequencia(dias, hoje) {
  const s = new Set(dias); let d = s.has(hoje) ? hoje : somar(hoje, -1), n = 0;
  while (s.has(d)) { n++; d = somar(d, -1); } return n;
}
/** Monta simulado na estrutura oficial: 20 específicos, 10 português, 10 demais (4/3/3 alternado) */
export function montarSimulado(qmeta, resumo, num, rnd = Math.random) {
  const alt = [[4, 3, 3], [3, 4, 3], [3, 3, 4]][num % 3], cota = { port: 10, info: alt[0], mat: alt[1], dir: alt[2], esp: 20 }, out = [];
  for (const [disc, n] of Object.entries(cota)) {
    const c = [...qmeta.entries()].filter(([, m]) => m.disc === disc).map(([id]) => ({ id, k: (resumo.get(id)?.n ?? 0) + rnd() * .9 })).sort((a, b) => a.k - b.k);
    out.push(...c.slice(0, n).map(x => x.id));
  }
  return out;
}
export { pct };
