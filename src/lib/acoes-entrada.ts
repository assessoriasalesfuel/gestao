"use server";

import { redirect } from "next/navigation";

import type { EstadoFormulario } from "@/lib/formulario";
import {
  conferirSenha,
  encerrarSessao,
  gravarEmail,
  gravarSenha,
  hashDaSenha,
  iniciarSessao,
  obterDono,
  registrarTentativa,
  segundosBloqueado,
  TAMANHO_MINIMO_SENHA,
} from "@/lib/sessao";

/** Só caminhos internos do sistema (nunca outro site nem a própria tela Entrar). */
function destinoSeguro(voltar: FormDataEntryValue | null): string {
  const d = typeof voltar === "string" ? voltar : "";
  return d.startsWith("/") &&
    !d.startsWith("//") &&
    !d.startsWith("/\\") &&
    !d.startsWith("/entrar")
    ? d
    : "/";
}

const SEM_USUARIO =
  'O sistema ainda não tem usuário. Rode no computador: npm run usuario:criar -- --nome "Seu Nome"';

/** Entrar com a senha (Parte 28). */
export async function entrar(_: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const email = String(dados.get("email") ?? "")
    .trim()
    .toLowerCase();
  const senha = String(dados.get("senha") ?? "");
  const manter = dados.get("manter") === "on";
  const valores = { email };
  const espera = await segundosBloqueado();
  if (espera > 0) {
    return {
      erro: `Muitas tentativas erradas. Espere ${espera} segundos e tente de novo.`,
      valores,
    };
  }
  const dono = await obterDono();
  if (!dono) return { erro: SEM_USUARIO };
  const hash = await hashDaSenha(dono.id);
  if (!hash) redirect("/entrar");
  if (!email || !senha) return { erro: "Digite o e-mail e a senha.", valores };

  // Confere a senha mesmo com e-mail errado (mesmo tempo de resposta) e não diz qual errou.
  const senhaCerta = await conferirSenha(senha, hash);
  const certa = senhaCerta && email === dono.email.toLowerCase();
  await registrarTentativa(certa);
  if (!certa) return { erro: "E-mail ou senha incorretos.", valores };

  await iniciarSessao(dono.id, manter);
  redirect(destinoSeguro(dados.get("voltar")));
}

/** Primeiro acesso (ou depois de "Trocar senha"): cria a senha e já entra. */
export async function criarSenha(_: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const email = String(dados.get("email") ?? "")
    .trim()
    .toLowerCase();
  const senha = String(dados.get("senha") ?? "");
  const repetir = String(dados.get("repetir") ?? "");
  const dono = await obterDono();
  if (!dono) return { erro: SEM_USUARIO };
  // Só cria se ainda não existe senha: quem já tem senha precisa entrar com ela.
  if (await hashDaSenha(dono.id)) redirect("/entrar");

  const campos: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) {
    campos.email = "Digite um e-mail válido.";
  }
  if (senha.length < TAMANHO_MINIMO_SENHA) {
    campos.senha = `Use pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
  } else if (senha.length > 200) campos.senha = "Senha longa demais.";
  if (!campos.senha && senha !== repetir) campos.repetir = "As duas senhas não são iguais.";
  if (Object.keys(campos).length) return { campos, valores: { email } };

  await gravarEmail(dono.id, email);
  await gravarSenha(dono.id, senha);
  await iniciarSessao(dono.id, dados.get("manter") === "on");
  redirect("/");
}

/** Botão "Sair" do menu. */
export async function sair() {
  await encerrarSessao();
  redirect("/entrar?motivo=saiu");
}
