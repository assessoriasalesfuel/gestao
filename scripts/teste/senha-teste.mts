/**
 * Senha fixa do BANCO DE TESTE (nunca o real), para os testes com cliques não precisarem criar e
 * apagar senha a cada vez. E-mail `teste@sfgestao.local`; senha em `SF_TESTE_SENHA` no
 * `.env.local` (fora do Git).
 *
 *   npm run teste:senha
 */
import { randomBytes, scryptSync } from "node:crypto";

import pg from "pg";

import { exigirBancoDeTeste } from "../banco/banco-de-teste.mts";

const EMAIL = "teste@sfgestao.local";
const url = process.env.BANCO_URL_DONO;
exigirBancoDeTeste(url);
const senha = process.env.SF_TESTE_SENHA ?? "";
if (senha.length < 8) throw new Error("Falta SF_TESTE_SENHA (8+ caracteres) no .env.local.");

// Mesmo formato de src/lib/sessao.ts: "scrypt$N$r$p$sal$hash".
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const sal = randomBytes(16);
const hash = scryptSync(senha.normalize("NFKC"), sal, 64, PARAMS);
const guardada = [
  "scrypt",
  PARAMS.N,
  PARAMS.r,
  PARAMS.p,
  sal.toString("base64"),
  hash.toString("base64"),
].join("$");

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  const { rows } = await cliente.query(
    "SELECT id FROM autenticacao.usuarios ORDER BY criado_em LIMIT 1",
  );
  const id = rows[0]?.id as string | undefined;
  if (!id) throw new Error("Banco de teste sem usuário: rode npm run banco:dados-teste.");
  await cliente.query("UPDATE autenticacao.usuarios SET email = $1 WHERE id = $2", [EMAIL, id]);
  await cliente.query(
    `INSERT INTO autenticacao.senhas (usuario_id, hash) VALUES ($1, $2)
     ON CONFLICT (usuario_id) DO UPDATE SET hash = excluded.hash, atualizado_em = now()`,
    [id, guardada],
  );
  console.log(`Senha de teste pronta para ${EMAIL} (banco de teste).`);
} finally {
  await cliente.end();
}
