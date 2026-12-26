import { neon } from '@neondatabase/serverless';
import { criarServico } from './servico.mjs';
let sql;
const lote = q => { sql ??= neon(process.env.DATABASE_URL); return sql.transaction(q.map(x => sql.query(x.text, x.params ?? []))); };
export const servico = criarServico({ lote, senha: process.env.SENHA_ACESSO, banco: !!process.env.DATABASE_URL });
