/**
 * "Esqueci a senha" (Parte 28): apaga a senha e encerra todas as sessões. No próximo acesso, a
 * tela Entrar pede para criar uma senha nova. Só roda neste computador (quem tem acesso aos
 * arquivos e ao banco).
 *
 *   Trocar senha do SF Gestão.cmd   (dois cliques)  → banco REAL (.env.production.local)
 *   node scripts/local/trocar-senha.mts --teste            → banco de TESTE (.env.local)
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";

import pg from "pg";

const raiz = path.resolve(import.meta.dirname, "../..");
const teste = process.argv.includes("--teste");
const arquivos = teste ? [".env.local"] : [".env.local", ".env.production.local"];
const ambiente: Record<string, string> = {};
for (const a of arquivos) {
  const caminho = path.join(raiz, a);
  if (existsSync(caminho)) Object.assign(ambiente, parseEnv(readFileSync(caminho, "utf8")));
}
const url = ambiente.BANCO_URL_DONO;
if (!url) throw new Error("Falta BANCO_URL_DONO nos arquivos .env.");
const nomeBanco = new URL(url).pathname.slice(1);

const pergunta = createInterface({ input: process.stdin, output: process.stdout });
const resposta = await pergunta.question(
  `\nIsto apaga a senha do SF Gestão (banco "${nomeBanco}") e desconecta todos.\n` +
    "No próximo acesso, o sistema vai pedir uma senha nova.\n\nDigite SIM para continuar: ",
);
pergunta.close();
if (resposta.trim().toUpperCase() !== "SIM") {
  console.log("\nNada foi alterado.");
  process.exit(0);
}

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  await cliente.query("BEGIN");
  await cliente.query("DELETE FROM autenticacao.senhas");
  await cliente.query("DELETE FROM autenticacao.sessoes");
  await cliente.query("DELETE FROM autenticacao.tentativas_entrada");
  await cliente.query("COMMIT");
  console.log("\nPronto. Abra o SF Gestão e crie a senha nova.");
} catch (erro) {
  await cliente.query("ROLLBACK");
  throw erro;
} finally {
  await cliente.end();
}
