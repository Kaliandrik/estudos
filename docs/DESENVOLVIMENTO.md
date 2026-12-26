# Como retomar o desenvolvimento
1. Veja `docs/ACOMPANHAMENTO.md` (gerado) para saber quais datas já têm conteúdo.
2. Para alterar ou criar uma data, siga `docs/FORMATO-CONTEUDO.md`. Todo dispositivo legal deve ser conferido em `fontes/lei-seca/*.txt`; atenção ao corte de 07/12/2026 (`docs/AUDITORIA-CONTEUDO.md`).
3. `npm run auditoria` (rápido) a cada dia; `npm test` ao fim de cada lote.
4. Quando os 62 dias estiverem prontos: `node scripts/auditar.mjs --final`.

Padrão por dia: 2 leituras (específicos mais longa), 20 questões (12 específicas + 8 da matéria), 16+ cartões. Domingos: bloco `misto` com síntese da semana e questões na proporção 10 específicas, 5 de português e 5 das demais.
Arquitetura: `conteudo/` (dados) → `scripts/compilar.mjs` → `app/dados/*.json`; `app/js/logica.js` (regras puras), `estado.js` + `db.js` (IndexedDB), `quiz.js` e `cartoes.js` (componentes), `telas/` (interface).

Situação em 26/12/2026: 62 dias e 1.240 questões prontos; auditoria final e testes aprovados. Se surgir edital retificado, comece por `docs/AUDITORIA-CONTEUDO.md`.

Nuvem: `api/*.js` (funções da Vercel) → `nuvem/servico.mjs` (regras, senha, SQL) → `nuvem/neon.mjs` (driver). No site, `app/js/sinc.js` envia e busca; `db.js` marca o que falta enviar. Unidade de sincronização: um campo (leituras e questões) ou um registro inteiro (respostas, cartões, simulados). Publicação: `docs/HOSPEDAGEM.md`.
