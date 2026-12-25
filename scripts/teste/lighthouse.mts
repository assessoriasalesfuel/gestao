/**
 * Lighthouse (fechamento de parte). Uso:
 *   node --env-file=.env.local scripts/teste/lighthouse.mts <pasta-saida> <url> [url...]
 *
 * Com login (Parte 28): cria uma sessão TEMPORÁRIA no banco de TESTE (sf_gestao), passa o cookie
 * para o Lighthouse e apaga a sessão no fim. Meça numa versão final ligada ao banco de teste
 * (ex.: `next start -p 3999` com BANCO_URL_* do .env.local), nunca no banco real.
 */
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

import pg from "pg";

import { exigirBancoDeTeste } from "../banco/banco-de-teste.mts";

const [pasta, ...urls] = process.argv.slice(2);
if (!pasta || urls.length === 0) throw new Error("Uso: lighthouse.mts <pasta> <url> [url...]");

const url = process.env.BANCO_URL_DONO;
if (!url) throw new Error("Falta BANCO_URL_DONO (use --env-file=.env.local).");
exigirBancoDeTeste(url);

const codigo = randomBytes(32).toString("base64url");
const id = createHash("sha256").update(codigo).digest("hex");
const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
await cliente.query(
  `INSERT INTO autenticacao.sessoes (id, usuario_id, expira_em)
   SELECT $1, id, now() + interval '1 hour' FROM autenticacao.usuarios ORDER BY criado_em LIMIT 1`,
  [id],
);

try {
  const cabecalhos = JSON.stringify({ Cookie: `sf_sessao=${codigo}` }).replace(/"/g, '\\"');
  for (const [i, endereco] of urls.entries()) {
    const saida = `${pasta}/lh${i}.json`;
    try {
      execFileSync(
        `npx --yes lighthouse@latest ${endereco} ${process.env.SF_LH_CELULAR ? "--form-factor=mobile" : "--preset=desktop"} --only-categories=performance,accessibility,best-practices --output=json --output-path=${saida} --chrome-flags=--headless=new --quiet --extra-headers="${cabecalhos}"`,
        { stdio: "ignore", shell: true },
      );
    } catch {
      // O Lighthouse às vezes sai com erro ao fechar o Chrome, mas o relatório fica salvo.
    }
    const r = JSON.parse(readFileSync(saida, "utf8"));
    const nota = (c: string) => Math.round(r.categories[c].score * 100);
    const desvio = r.finalDisplayedUrl === endereco ? "" : ` (foi para ${r.finalDisplayedUrl})`;
    console.log(
      `${endereco}${desvio}: ${nota("performance")} / ${nota("accessibility")} / ${nota("best-practices")}`,
    );
  }
} finally {
  await cliente.query("DELETE FROM autenticacao.sessoes WHERE id = $1", [id]);
  await cliente.end();
}
