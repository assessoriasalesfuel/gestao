/**
 * Abre o SF Gestão no MODO DE USO (rápido): http://localhost:3456
 *
 * - Prepara a versão final (build) só quando o código mudou desde a última vez (~1 minuto).
 * - Faz a cópia de segurança do dia (scripts/banco/copia-seguranca.mts).
 * - Liga o sistema e abre o navegador. Fechar a janela desliga o sistema.
 *
 * Uso: dois cliques em "Abrir SF Gestão.cmd" (ou `npm run usar`).
 * O modo de construção (`npm run dev`, porta 3000) continua separado.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { parseEnv } from "node:util";

// Porta própria (a 3001 é usada por outros programas, ex.: Dolphin Anty).
const PORTA = 3456;
const ENDERECO = `http://localhost:${PORTA}`;
const raiz = path.resolve(import.meta.dirname, "../..");
const next = path.join(raiz, "node_modules", "next", "dist", "bin", "next");
const marca = path.join(raiz, ".next", "sf-versao.txt");

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

function versaoDoCodigo(): string {
  try {
    return createHash("sha256")
      .update(git("rev-parse", "HEAD"))
      .update(git("status", "--porcelain"))
      .update(git("diff", "HEAD"))
      .digest("hex");
  } catch {
    return String(Date.now()); // sem Git: prepara sempre
  }
}

function portaOcupada(porta: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect(porta, "127.0.0.1");
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("error", () => resolve(false));
  });
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A porta está ocupada pelo próprio SF Gestão (e não por outro programa)? */
async function ehOSfGestao(): Promise<boolean> {
  try {
    const r = await fetch(`http://127.0.0.1:${PORTA}/`, {
      signal: AbortSignal.timeout(3000),
    });
    return (await r.text()).includes("<title>Sales Fuel</title>");
  } catch {
    return false;
  }
}

// 1. Versão final atualizada
const versao = versaoDoCodigo();
const pronta = existsSync(path.join(raiz, ".next", "BUILD_ID")) && existsSync(marca);
if (!pronta || readFileSync(marca, "utf8") !== versao) {
  console.log("Preparando a versão rápida (só depois de mudanças; leva cerca de 1 minuto)...");
  execFileSync(process.execPath, [next, "build"], { cwd: raiz, stdio: "inherit" });
  writeFileSync(marca, versao);
}

// 2. Banco real (se já houver a virada para dados reais) atualizado + cópia de segurança do dia
const envReal = path.join(raiz, ".env.production.local");
if (existsSync(envReal)) {
  const ambiente = { ...process.env };
  for (const arquivo of [".env.local", ".env.production.local"]) {
    Object.assign(ambiente, parseEnv(readFileSync(path.join(raiz, arquivo), "utf8")));
  }
  const drizzle = path.join(raiz, "node_modules", "drizzle-kit", "bin.cjs");
  execFileSync(process.execPath, [drizzle, "migrate"], {
    cwd: raiz,
    env: ambiente,
    stdio: "ignore",
  });
}
try {
  execFileSync(process.execPath, [path.join(raiz, "scripts", "banco", "copia-seguranca.mts")], {
    cwd: raiz,
    stdio: "inherit",
  });
} catch {
  console.log("ATENÇÃO: a cópia de segurança de hoje falhou. Avise o Claude.");
}

// 3. Sistema
if (await portaOcupada(PORTA)) {
  if (!(await ehOSfGestao())) {
    console.log(`A porta ${PORTA} está sendo usada por outro programa. Feche-o e tente de novo.`);
    process.exit(1);
  }
  console.log(`O SF Gestão já está aberto em ${ENDERECO}`);
} else {
  const sistema = spawn(process.execPath, [next, "start", "-H", "127.0.0.1", "-p", String(PORTA)], {
    cwd: raiz,
    stdio: ["ignore", "inherit", "inherit"],
  });
  for (let i = 0; i < 60 && !(await portaOcupada(PORTA)); i++) await esperar(500);
  console.log(`\nSF Gestão aberto em ${ENDERECO}. Para desligar, feche esta janela.\n`);
  sistema.on("exit", (codigo) => process.exit(codigo ?? 0));
}
if (!process.env.SF_SEM_NAVEGADOR) {
  spawn("cmd", ["/c", "start", "", ENDERECO], { stdio: "ignore", detached: true }).unref();
}
