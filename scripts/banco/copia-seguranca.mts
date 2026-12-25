/**
 * Cópia de segurança do banco (uma por dia; guarda as 30 últimas).
 *
 * - Roda sozinha ao abrir o sistema ("Abrir SF Gestão.cmd"); à mão: `npm run banco:copia`
 *   (`-- --agora` faz outra cópia mesmo que a de hoje já exista).
 * - Banco: o do `.env.production.local` (dados reais), se existir; senão o do `.env.local`.
 * - Pasta: `COPIAS_PASTA` no `.env.local` (ex.: pen drive); padrão `%USERPROFILE%\SF Gestão - cópias`.
 * - Restaurar: ver `docs/notas/banco-e-login.md` ("Cópia de segurança").
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";

const MANTER = 30;
const raiz = path.resolve(import.meta.dirname, "../..");

function lerAmbiente(): Record<string, string | undefined> {
  const ambiente: Record<string, string | undefined> = { ...process.env };
  for (const arquivo of [".env.local", ".env.production.local"]) {
    const caminho = path.join(raiz, arquivo);
    if (existsSync(caminho)) Object.assign(ambiente, parseEnv(readFileSync(caminho, "utf8")));
  }
  return ambiente;
}

function acharPgDump(): string {
  const padrao = "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe";
  return existsSync(padrao) ? padrao : "pg_dump";
}

const ambiente = lerAmbiente();
const url = ambiente.BANCO_URL_DONO;
if (!url) throw new Error("Falta BANCO_URL_DONO no .env.local");
const banco = decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));

const pasta = ambiente.COPIAS_PASTA || path.join(os.homedir(), "SF Gestão - cópias");
mkdirSync(pasta, { recursive: true });

const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const agora = process.argv.includes("--agora");
const hora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  hour: "2-digit",
  minute: "2-digit",
})
  .format(new Date())
  .replace(":", "h");
const nome = `${banco}-${hoje}${agora ? `-${hora}` : ""}.dump`;
const destino = path.join(pasta, nome);

if (existsSync(destino)) {
  console.log(`Cópia de hoje já existe: ${destino}`);
} else {
  const temporario = `${destino}.parcial`;
  execFileSync(acharPgDump(), ["--format=custom", `--file=${temporario}`, `--dbname=${url}`], {
    stdio: ["ignore", "ignore", "inherit"],
  });
  renameSync(temporario, destino);
  console.log(`Cópia de segurança feita: ${destino}`);
}

// Guarda só as mais recentes deste banco.
const copias = readdirSync(pasta)
  .filter((a) => a.startsWith(`${banco}-`) && a.endsWith(".dump"))
  .sort()
  .reverse();
for (const velha of copias.slice(MANTER)) rmSync(path.join(pasta, velha));
