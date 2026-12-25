"use server";

import { exigirUsuario } from "@/lib/dono";
import type { EstadoFormulario } from "@/lib/formulario";
import { cnpjValido } from "@/lib/validacao-br";

import { consultarCnpj, guardarConsulta } from "./empresa";
import { podeFinanceiro } from "../opcoes";

/** Minha empresa (Parte 26): grava o CNPJ e já consulta os dados públicos. */
export async function salvarCnpj(_: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const texto = String(dados.get("cnpj") ?? "");
  const valores = { cnpj: texto };
  if (!podeFinanceiro(usuario.papel)) return { erro: "Só o administrador.", valores };
  const cnpj = texto.replace(/\D/g, "");
  if (!cnpjValido(cnpj)) return { campos: { cnpj: "CNPJ inválido. Confira os números." }, valores };
  const consulta = await consultarCnpj(cnpj);
  await guardarConsulta(usuario, cnpj, consulta);
  return consulta
    ? { sucesso: "CNPJ salvo e consultado." }
    : { sucesso: "CNPJ salvo. A consulta não respondeu agora; o sistema tenta de novo depois." };
}

/** Botão "Atualizar agora": consulta o CNPJ já salvo, mesmo que a última consulta seja recente. */
export async function atualizarCnpjAgora(cnpj: string): Promise<{ ok: boolean }> {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) return { ok: false };
  const consulta = await consultarCnpj(cnpj.replace(/\D/g, ""));
  if (consulta) await guardarConsulta(usuario, cnpj.replace(/\D/g, ""), consulta);
  return { ok: consulta !== null };
}
