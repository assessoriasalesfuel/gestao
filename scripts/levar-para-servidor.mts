/**
 * Leva os dados do sistema (banco real deste computador) para o banco do servidor (Easypanel).
 * Uso: npm run servidor:levar-dados
 *
 * 1. Pede a senha do usuário "postgres" do serviço "banco" no Easypanel (não é guardada).
 * 2. Cria no servidor os usuários sf_dono e sf_app (senhas do .env.servidor.local) e o banco.
 * 3. Copia o banco real daqui (pg_dump) e restaura lá (pg_restore). Depois confere.
 * Só roda com o banco do servidor vazio: não apaga nada que já esteja lá.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import pg from "pg";

function lerAmbiente(arquivo: string): Record<string, string> {
  if (!existsSync(arquivo)) throw new Error(`Falta o arquivo ${arquivo}`);
  const saida: Record<string, string> = {};
  for (const linha of readFileSync(arquivo, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z_]+)=(.*)$/.exec(linha.trim());
    if (m?.[1]) saida[m[1]] = m[2] ?? "";
  }
  return saida;
}

function programa(nome: string) {
  const padrao = `C:\\Program Files\\PostgreSQL\\18\\bin\\${nome}.exe`;
  return existsSync(padrao) ? padrao : nome;
}

// Uma única leitura do teclado para todas as perguntas; a senha não aparece na tela.
const leitor = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let escondendo = false;
const escreverOriginal = (leitor as unknown as { _writeToOutput: (s: string) => void })
  ._writeToOutput;
(leitor as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = function (
  this: unknown,
  s: string,
) {
  if (!escondendo) escreverOriginal.call(leitor, s);
};

const fila: string[] = [];
let esperando: ((linha: string) => void) | null = null;
leitor.on("line", (linha) => {
  if (esperando) {
    const r = esperando;
    esperando = null;
    r(linha);
  } else fila.push(linha);
});

function perguntar(texto: string, esconder = false): Promise<string> {
  escondendo = false;
  process.stdout.write(texto);
  escondendo = esconder;
  return new Promise((resolve) => {
    const terminar = (linha: string) => {
      if (esconder) process.stdout.write("\n");
      escondendo = false;
      resolve(linha.trim());
    };
    const pronta = fila.shift();
    if (pronta !== undefined) terminar(pronta);
    else esperando = terminar;
  });
}

const local = lerAmbiente(".env.production.local").BANCO_URL_DONO;
const servidor = lerAmbiente(".env.servidor.local");
if (!local) throw new Error("Falta BANCO_URL_DONO no .env.production.local");
const senhaDono = new URL(servidor.BANCO_URL_DONO ?? "").password;
const senhaApp = new URL(servidor.BANCO_URL_APP ?? "").password;
if (!senhaDono || !senhaApp) throw new Error("Faltam as senhas no .env.servidor.local");

console.log("\nLevar os dados para o servidor\n");
const padrao = servidor.SERVIDOR_BANCO ?? "";
const endereco = (await perguntar(`Endereço do banco [${padrao}]: `)) || padrao;
const senhaAdmin = await perguntar("Senha do postgres (Easypanel → banco → Credenciais): ", true);
/** Nome do banco no servidor (outro nome só para ensaio neste computador). */
const destino = process.env.SF_BANCO_DESTINO ?? "sf_gestao";
leitor.close();
const base = `postgres://postgres:${encodeURIComponent(senhaAdmin)}@${endereco}`;

// 1. Usuários e banco no servidor.
const admin = new pg.Client({ connectionString: `${base}/postgres` });
await admin.connect();
const existe = await admin.query("select 1 from pg_database where datname = $1", [destino]);
if (existe.rowCount) {
  await admin.end();
  throw new Error(
    `O banco ${destino} já existe no servidor. Nada foi feito (para não apagar dados).`,
  );
}
for (const [papel, senha] of [
  ["sf_dono", senhaDono],
  ["sf_app", senhaApp],
] as const) {
  const tem = await admin.query("select 1 from pg_roles where rolname = $1", [papel]);
  if (!tem.rowCount) {
    await admin.query(`CREATE ROLE ${papel} LOGIN PASSWORD '${senha.replace(/'/g, "''")}'`);
  }
}
await admin.query(`CREATE DATABASE ${destino} OWNER sf_dono`);
await admin.end();
console.log("✓ Usuários e banco criados no servidor.");

// 2. Cópia daqui → servidor.
const arquivo = join(tmpdir(), `sf-gestao-servidor-${Date.now()}.dump`);
try {
  execFileSync(programa("pg_dump"), ["--format=custom", `--file=${arquivo}`, `--dbname=${local}`], {
    stdio: "inherit",
  });
  console.log("✓ Cópia do banco deste computador feita.");
  execFileSync(
    programa("pg_restore"),
    ["--no-owner", "--role=sf_dono", "--exit-on-error", `--dbname=${base}/${destino}`, arquivo],
    { stdio: "inherit" },
  );
  console.log("✓ Dados restaurados no servidor.");
} finally {
  rmSync(arquivo, { force: true });
}

// 3. Conferência.
const conferir = new pg.Client({ connectionString: `${base}/${destino}` });
await conferir.connect();
const { rows } = await conferir.query(
  "select (select count(*) from clientes) as clientes, (select count(*) from cobrancas) as cobrancas",
);
await conferir.end();
console.log(`✓ No servidor: ${rows[0].clientes} clientes e ${rows[0].cobrancas} cobranças.\n`);
console.log("Pronto. Agora feche a porta do banco no Easypanel (apague a porta exposta).");
