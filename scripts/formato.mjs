// Leitor do formato de conteúdo (conteudo/dias/*.txt). Descrição em docs/FORMATO-CONTEUDO.md
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const inline = s => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*])\*([^* ][^*]*?)\*(?!\*)/g, '$1<em>$2</em>')
  .replace(/__(.+?)__/g, '<em>$1</em>')
  .replace(/\^\{(.+?)\}/g, '<sup>$1</sup>');

const CAIXAS = { pegadinha: 'Pegadinha', importante: 'Importante', exemplo: 'Exemplo', lei: 'Texto da lei', caso: 'Situação prática', compare: 'Compare', atualizacao: 'Atualização legislativa', passo: 'Passo a passo', texto: 'Texto' };

/** Markdown reduzido -> lista de blocos {t, h}. Cada bloco pode ser marcado para revisão. */
export function licao(txt) {
  const out = [], L = txt.replace(/\r/g, '').split('\n');
  let i = 0;
  const lista = () => {
    const ord = /^\d+\. /.test(L[i]), it = [];
    while (i < L.length && (ord ? /^\d+\. / : /^- /).test(L[i])) it.push(`<li>${inline(L[i++].replace(/^(- |\d+\. )/, ''))}</li>`);
    return ord ? `<ol>${it.join('')}</ol>` : `<ul>${it.join('')}</ul>`;
  };
  const tabela = () => {
    const r = [];
    while (i < L.length && L[i].startsWith('|')) r.push(L[i++].replace(/^\||\|\s*$/g, '').split('|').map(c => inline(c.trim())));
    const [h, ...b] = r;
    b.forEach(x => { if (x.length !== h.length) throw Error(`Tabela com ${x.length} colunas, esperadas ${h.length}: ${x.join(' | ').slice(0, 80)}`); });
    return `<div class="rolavel"><table><thead><tr>${h.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${b.map(l => `<tr>${l.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('### ')) { out.push({ t: 'h4', h: inline(l.slice(4)) }); i++; }
    else if (l.startsWith('## ')) { out.push({ t: 'h3', h: inline(l.slice(3)) }); i++; }
    else if (l.startsWith('? ')) {
      if (!L[i + 1]?.startsWith('! ')) throw Error('Pergunta de recuperação sem resposta: ' + l);
      out.push({ t: 'perg', h: inline(l.slice(2)), r: inline(L[i + 1].slice(2)) }); i += 2;
    } else if (l.startsWith('> ')) {
      const m = l.match(/^> \[(\w+)\]\s*(.*)$/);
      if (!m || !CAIXAS[m[1]]) throw Error('Caixa desconhecida: ' + l);
      const p = m[2] ? [m[2]] : []; i++;
      while (i < L.length && L[i].startsWith('> ')) p.push(L[i++].slice(2));
      out.push({ t: 'caixa', c: m[1], r: CAIXAS[m[1]], h: p.map(x => `<p>${inline(x)}</p>`).join('') });
    } else if (l.startsWith('|')) out.push({ t: 'tab', h: tabela() });
    else if (/^(- |\d+\. )/.test(l)) out.push({ t: 'lista', h: lista() });
    else { out.push({ t: 'p', h: inline(l) }); i++; }
  }
  return out;
}

const DISCS = new Set(['esp', 'port', 'mat', 'dir', 'info']);
const DIF = { M: 'média', A: 'alta', F: 'básica' };

export function lerDia(txt, nome) {
  const dia = { blocos: [], questoes: [], cartoes: [] };
  const partes = txt.replace(/\r/g, '').split(/^== /m).slice(1);
  for (const parte of partes) {
    const nl = parte.indexOf('\n'), cab = parte.slice(0, nl).trim(), corpo = parte.slice(nl + 1);
    if (cab.startsWith('BLOCO ')) {
      const [disc, titulo] = cab.slice(6).split('|').map(s => s.trim());
      const [meta, ...resto] = corpo.split(/^---\s*$/m);
      const b = { disc, titulo, fontes: [], pontos: [], youtube: [] };
      for (const l of meta.split('\n').filter(x => x.trim())) {
        const [, k, v] = l.match(/^(\w+):\s*(.+)$/) || [];
        if (k === 'fonte') { const [u, ...n] = v.split('|'); b.fontes.push({ url: u.trim(), nome: n.join('|').trim() }); }
        else if (k === 'pontos' || k === 'youtube') b[k] = v.split(';').map(s => s.trim()).filter(Boolean);
        else throw Error(`${nome}: metadado inválido: ${l}`);
      }
      try { b.licao = licao(resto.join('---')); } catch (e) { throw Error(`${nome} [${titulo}]: ${e.message}`); }
      dia.blocos.push(b);
    } else if (cab === 'QUESTOES') {
      for (const q of corpo.split(/^Q /m).slice(1)) {
        const L = q.split('\n'), [disc, assunto, dif, ref = ''] = L[0].split('|').map(s => s.trim());
        const o = { disc, assunto, dif: DIF[dif], ref, enun: [], alts: [], exp: '' };
        if (!DISCS.has(disc) || !o.dif) throw Error(`${nome}: cabeçalho de questão inválido: ${L[0]}`);
        for (const l of L.slice(1)) {
          if (!l.trim()) continue;
          if (/^[+-] /.test(l) && l.includes(' :: ')) { const p = l.indexOf(' :: '); o.alts.push({ ok: l[0] === '+', t: inline(l.slice(2, p).trim()), j: inline(l.slice(p + 4).trim()) }); }
          else if (l.startsWith('= ')) o.exp = inline(l.slice(2));
          else if (o.alts.length) throw Error(`${nome}: linha inesperada: ${l}`);
          else o.enun.push(inline(l));
        }
        dia.questoes.push(o);
      }
    } else if (cab === 'CARDS') {
      for (const l of corpo.split('\n').filter(x => x.trim())) {
        const m = l.match(/^(\w+) \| (.+?) => (.+)$/);
        if (!m || !DISCS.has(m[1])) throw Error(`${nome}: cartão inválido: ${l}`);
        dia.cartoes.push({ disc: m[1], f: inline(m[2]), v: inline(m[3]) });
      }
    } else throw Error(`${nome}: seção desconhecida: ${cab}`);
  }
  return dia;
}
