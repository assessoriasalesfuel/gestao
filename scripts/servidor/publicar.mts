/**
 * Envia a versão atual (último commit) para o GitHub, que é PÚBLICO.
 * Uso: npm run publicar -- "o que mudou"   (com --conferir no fim: só confere, não envia)
 *
 * Nunca envie a branch "main" direto: o histórico e as anotações citam clientes reais. Aqui vai só
 * uma foto dos arquivos, sem docs/ESTADO.md e docs/notas/, e o envio para se achar senha ou dado de cliente.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const REPOSITORIO = "https://github.com/assessoriasalesfuel/gestao.git";
const FORA = ["docs/ESTADO.md", "docs/notas", "docs/planos"];
/** Trava: se uma anotação interna mudar de pasta e escapar da lista acima, o envio para. */
const INTERNO = /(^|\/)(ESTADO\.md|notas\/|planos\/|copias\/|\.env(?!\.example$))|\.dump/;
const AUTOR = "Assessoria Sales Fuel";
const EMAIL = "assessoriasalesfuel@users.noreply.github.com";

const args = process.argv.slice(2);
const soConferir = args.includes("--conferir");
const mensagem = args.find((a) => !a.startsWith("--")) ?? "Atualização do sistema";
const indice = join(tmpdir(), `sf-publicar-${process.pid}`);
const env = {
  ...process.env,
  GIT_INDEX_FILE: indice,
  GIT_AUTHOR_NAME: AUTOR,
  GIT_AUTHOR_EMAIL: EMAIL,
  GIT_COMMITTER_NAME: AUTOR,
  GIT_COMMITTER_EMAIL: EMAIL,
};
const git = (...a: string[]) =>
  execFileSync("git", a, { env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();

/** Senhas dos arquivos .env e dados dos clientes reais: nada disso pode sair do computador. */
async function proibidos() {
  const lista: { tipo: string; texto: string }[] = [];
  let urlReal = "";
  for (const arquivo of [".env.local", ".env.production.local", ".env.servidor.local"]) {
    if (!existsSync(arquivo)) continue;
    for (const linha of readFileSync(arquivo, "utf8").split(/\r?\n/)) {
      const m = /^([A-Z_]+)=(.+)$/.exec(linha.trim());
      if (!m?.[2]) continue;
      const texto = m[2].startsWith("postgres") ? new URL(m[2]).password : m[2];
      if (texto.length >= 8) lista.push({ tipo: `${arquivo} ${m[1]}`, texto });
      if (arquivo === ".env.production.local" && m[1] === "BANCO_URL_DONO") urlReal = m[2];
    }
  }
  if (!urlReal) throw new Error("Falta o banco real: sem ele não dá para conferir os clientes.");
  const banco = new pg.Client({ connectionString: urlReal });
  await banco.connect();
  const { rows } = await banco.query<{ t: string | null }>(
    `select unnest(array[empresa, responsavel, documento, whatsapp, email]) as t from clientes`,
  );
  await banco.end();
  for (const { t } of rows)
    if (t && t.trim().length > 5) lista.push({ tipo: "dado de cliente", texto: t.trim() });
  return lista;
}

try {
  git("read-tree", "HEAD");
  git("rm", "-r", "-q", "--cached", "--ignore-unmatch", "--", ...FORA);
  const arvore = git("write-tree");

  const achados: string[] = git("-c", "core.quotepath=off", "ls-files")
    .split("\n")
    .filter((arquivo) => INTERNO.test(arquivo))
    .map((arquivo) => `anotação interna: ${arquivo}`);
  for (const { tipo, texto } of await proibidos()) {
    try {
      const onde = git("grep", "-l", "-i", "-F", "-e", texto, arvore);
      achados.push(`${tipo}: ${onde.replaceAll(`${arvore}:`, "").replaceAll("\n", ", ")}`);
    } catch (erro) {
      // git grep sai com 1 quando não acha nada; qualquer outro código é falha de verdade.
      if ((erro as { status?: number }).status !== 1) throw new Error("Falha ao conferir.");
    }
  }
  if (achados.length) {
    console.error(`Envio parado. Encontrado:\n- ${achados.join("\n- ")}`);
    process.exitCode = 1;
  } else {
    const total = git("ls-files").split("\n").length;
    console.log(`Conferido: ${total} arquivos, sem senhas nem dados de clientes.`);
    if (!soConferir) {
      const remoto = git("ls-remote", REPOSITORIO, "refs/heads/main").split("\t")[0];
      if (remoto) git("fetch", "-q", REPOSITORIO, "main");
      const pais = remoto ? ["-p", remoto] : [];
      const commit = git("commit-tree", arvore, ...pais, "-m", mensagem);
      git("push", REPOSITORIO, `${commit}:refs/heads/main`);
      console.log(`Enviado: ${commit.slice(0, 7)}`);
    }
  }
} finally {
  rmSync(indice, { force: true });
}
