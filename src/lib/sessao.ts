import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { and, asc, eq, gt, lt } from "drizzle-orm";

import { banco } from "@/banco/conexao";
import { senhas, sessoes, tentativasEntrada, usuarios } from "@/banco/esquema";

/**
 * Entrada com senha (Parte 28). Só no servidor.
 * - Senha: scrypt (N=2^15, r=8, p=1) com sal aleatório; conferência em tempo constante.
 * - Sessão: código aleatório de 32 bytes no cookie (HttpOnly, SameSite=Lax); o banco guarda
 *   só o SHA-256 dele. Termina com 12 h sem uso, ou em 30 dias com "manter conectado".
 * - Limite: 5 senhas erradas em 1 minuto bloqueiam novas tentativas até passar 1 minuto.
 */

export const COOKIE_SESSAO = "sf_sessao";
export const TAMANHO_MINIMO_SENHA = 8;
const SEM_USO_MS = 12 * 60 * 60 * 1000;
const MANTER_MS = 30 * 24 * 60 * 60 * 1000;
const RENOVAR_USO_MS = 5 * 60 * 1000;
const LIMITE_ERROS = 5;
const JANELA_ERROS_MS = 60 * 1000;

const scryptAsync = promisify(scrypt) as (
  senha: string,
  sal: Buffer,
  tamanho: number,
  opcoes: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;
const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** "scrypt$N$r$p$sal$hash" (base64). */
export async function embaralharSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await scryptAsync(senha.normalize("NFKC"), sal, 64, PARAMS);
  return [
    "scrypt",
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    sal.toString("base64"),
    hash.toString("base64"),
  ].join("$");
}

export async function conferirSenha(senha: string, guardada: string): Promise<boolean> {
  const [tipo, n, r, p, sal64, hash64] = guardada.split("$");
  if (tipo !== "scrypt" || !sal64 || !hash64) return false;
  const esperado = Buffer.from(hash64, "base64");
  const obtido = await scryptAsync(
    senha.normalize("NFKC"),
    Buffer.from(sal64, "base64"),
    esperado.length,
    {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: PARAMS.maxmem,
    },
  );
  return obtido.length === esperado.length && timingSafeEqual(obtido, esperado);
}

const resumo = (codigo: string) => createHash("sha256").update(codigo).digest("hex");

/** O dono: o primeiro usuário do banco (o sistema tem um usuário só). */
export async function obterDono() {
  const [dono] = await banco
    .select({ id: usuarios.id, email: usuarios.email })
    .from(usuarios)
    .orderBy(asc(usuarios.createdAt))
    .limit(1);
  return dono ?? null;
}

export async function temSenha(usuarioId: string): Promise<boolean> {
  const [linha] = await banco
    .select({ usuarioId: senhas.usuarioId })
    .from(senhas)
    .where(eq(senhas.usuarioId, usuarioId));
  return !!linha;
}

export async function hashDaSenha(usuarioId: string): Promise<string | null> {
  const [linha] = await banco
    .select({ hash: senhas.hash })
    .from(senhas)
    .where(eq(senhas.usuarioId, usuarioId));
  return linha?.hash ?? null;
}

/** E-mail de acesso do dono (fica em minúsculas). */
export async function gravarEmail(usuarioId: string, email: string) {
  await banco
    .update(usuarios)
    .set({ email: email.trim().toLowerCase(), updatedAt: new Date() })
    .where(eq(usuarios.id, usuarioId));
}

export async function gravarSenha(usuarioId: string, senha: string) {
  const hash = await embaralharSenha(senha);
  await banco
    .insert(senhas)
    .values({ usuarioId, hash })
    .onConflictDoUpdate({ target: senhas.usuarioId, set: { hash, atualizadoEm: new Date() } });
}

/** Segundos que ainda faltam de bloqueio (0 = pode tentar). */
export async function segundosBloqueado(): Promise<number> {
  const desde = new Date(Date.now() - JANELA_ERROS_MS);
  const erros = await banco
    .select({ criadoEm: tentativasEntrada.criadoEm })
    .from(tentativasEntrada)
    .where(and(eq(tentativasEntrada.sucesso, false), gt(tentativasEntrada.criadoEm, desde)))
    .orderBy(asc(tentativasEntrada.criadoEm));
  if (erros.length < LIMITE_ERROS) return 0;
  const libera = erros[erros.length - LIMITE_ERROS]!.criadoEm.getTime() + JANELA_ERROS_MS;
  return Math.max(1, Math.ceil((libera - Date.now()) / 1000));
}

export async function registrarTentativa(sucesso: boolean) {
  await banco.insert(tentativasEntrada).values({ sucesso });
  // Limpeza: tentativas com mais de 1 dia não servem para nada.
  await banco
    .delete(tentativasEntrada)
    .where(lt(tentativasEntrada.criadoEm, new Date(Date.now() - 24 * 60 * 60 * 1000)));
}

/** Cria a sessão e grava o cookie (só em ações do servidor). */
export async function iniciarSessao(usuarioId: string, manterConectado: boolean) {
  const codigo = randomBytes(32).toString("base64url");
  const expiraEm = new Date(Date.now() + (manterConectado ? MANTER_MS : SEM_USO_MS));
  await banco.insert(sessoes).values({ id: resumo(codigo), usuarioId, expiraEm, manterConectado });
  // Limpeza das sessões vencidas.
  await banco.delete(sessoes).where(lt(sessoes.expiraEm, new Date()));
  (await cookies()).set(COOKIE_SESSAO, codigo, {
    httpOnly: true,
    // "lax": abrir o sistema pelo atalho ou por favorito mantém a sessão (com "strict" o Chrome
    // não mandava o cookie e pedia login de novo). Outros sites continuam sem poder usar.
    sameSite: "lax",
    path: "/",
    // No servidor (HTTPS) o cookie só viaja criptografado; no computador roda em http://127.0.0.1.
    secure: process.env.SF_HTTPS === "1",
    ...(manterConectado ? { maxAge: MANTER_MS / 1000 } : {}),
  });
}

/** Encerra a sessão atual e apaga o cookie (só em ações do servidor). */
export async function encerrarSessao() {
  const armazem = await cookies();
  const codigo = armazem.get(COOKIE_SESSAO)?.value;
  if (codigo) await banco.delete(sessoes).where(eq(sessoes.id, resumo(codigo)));
  armazem.delete(COOKIE_SESSAO);
}

/**
 * Usuário da sessão válida, ou null. Sem "manter conectado", cada uso empurra o fim para 12 h
 * depois (no máximo a cada 5 minutos, para não gravar no banco a cada clique).
 */
export async function usuarioDaSessao(): Promise<string | null> {
  const codigo = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!codigo || codigo.length > 100) return null;
  const id = resumo(codigo);
  const [s] = await banco.select().from(sessoes).where(eq(sessoes.id, id));
  const agora = Date.now();
  if (!s || s.expiraEm.getTime() <= agora) return null;
  if (agora - s.usadoEm.getTime() > RENOVAR_USO_MS) {
    await banco
      .update(sessoes)
      .set({
        usadoEm: new Date(agora),
        ...(s.manterConectado ? {} : { expiraEm: new Date(agora + SEM_USO_MS) }),
      })
      .where(eq(sessoes.id, id));
  }
  return s.usuarioId;
}
