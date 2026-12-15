"use server";

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";

import { comUsuario } from "@/banco/conexao";
import { clientes, contratos, historicoStatus } from "@/banco/esquema";
import { exigirUsuario } from "@/lib/dono";
import { errosDosCampos, type EstadoFormulario } from "@/lib/formulario";
import { hojeIso, somarDias } from "@/lib/formatacao";
import { INFO_STATUS_CLIENTE } from "@/lib/status-cliente";
import { textoDeBusca } from "@/lib/validacao-br";

import { ehCodigoDeCliente } from "./consultas";
import { DIAS_AVISO_PREVIO, podeGravarClientes } from "./opcoes";
import { esquemaCliente, esquemaMudarStatus } from "./validacao";

/** Ações de servidor do módulo de clientes. O banco confere de novo quem pode gravar (RLS). */

const CAMPOS = [
  "empresa", "documento", "responsavel", "whatsapp", "email", "cidade", "uf", "segmento",
  "instagram", "origem", "dataEntrada", "status", "observacoes",
] as const; // prettier-ignore

const SEM_PERMISSAO = "Seu perfil não pode alterar clientes.";

function documentoRepetido(erro: unknown): boolean {
  const causa = (erro as { cause?: { code?: string; constraint?: string } })?.cause ?? erro;
  const { code, constraint } = causa as { code?: string; constraint?: string };
  return code === "23505" && constraint === "clientes_documento_unico";
}

export async function salvarCliente(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = Object.fromEntries(CAMPOS.map((c) => [c, String(dados.get(c) ?? "")]));
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO, valores };

  const idBruto = String(dados.get("id") ?? "");
  const id = idBruto && ehCodigoDeCliente(idBruto) ? idBruto : null;
  if (idBruto && !id) return { erro: "Cliente não encontrado.", valores };

  const lido = esquemaCliente.safeParse({
    ...valores,
    status: id ? undefined : valores.status || undefined,
  });
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const { status, ...campos } = lido.data;
  const busca = textoDeBusca(
    campos.empresa, campos.responsavel, campos.documento, campos.whatsapp, campos.email,
    campos.instagram, campos.cidade, campos.segmento,
  ); // prettier-ignore

  let salvoId: string;
  try {
    salvoId = await comUsuario(usuario.id, async (tx) => {
      if (id) {
        const [linha] = await tx
          .update(clientes)
          .set({
            ...campos,
            textoBusca: busca,
            atualizadoPor: usuario.id,
            atualizadoEm: new Date(),
          })
          .where(and(eq(clientes.id, id), isNull(clientes.excluidoEm)))
          .returning({ id: clientes.id });
        if (!linha) throw new Error("NAO_ENCONTRADO");
        return linha.id;
      }
      const statusInicial = status ?? "onboarding";
      const [linha] = await tx
        .insert(clientes)
        .values({
          ...campos,
          status: statusInicial,
          avisoPrevioFim:
            statusInicial === "aviso_previo"
              ? somarDias(campos.dataEntrada, DIAS_AVISO_PREVIO)
              : null,
          textoBusca: busca,
          criadoPor: usuario.id,
          atualizadoPor: usuario.id,
        })
        .returning({ id: clientes.id });
      // Primeira linha do histórico: "cadastrado como …".
      await tx.insert(historicoStatus).values({
        clienteId: linha!.id,
        statusNovo: statusInicial,
        data: campos.dataEntrada,
        criadoPor: usuario.id,
      });
      return linha!.id;
    });
  } catch (erro) {
    if (documentoRepetido(erro)) {
      return {
        erro: "Confira os campos marcados.",
        campos: { documento: "Já existe um cliente com este CNPJ/CPF." },
        valores,
      };
    }
    if (erro instanceof Error && erro.message === "NAO_ENCONTRADO") {
      return { erro: "Cliente não encontrado (pode ter sido excluído).", valores };
    }
    throw erro;
  }

  // Editar (janela na ficha): só avisa; a janela fecha e a ficha atualiza.
  // Cadastrar: abre a ficha do cliente novo.
  if (idBruto) return { sucesso: "Cliente salvo." };
  redirect(`/clientes/${salvoId}?aviso=salvo`);
}

export async function excluirCliente(id: string) {
  const usuario = await exigirUsuario();
  if (!ehCodigoDeCliente(id) || !podeGravarClientes(usuario.papel)) {
    throw new Error(SEM_PERMISSAO);
  }
  await comUsuario(usuario.id, (tx) =>
    tx
      .update(clientes)
      .set({ excluidoEm: new Date(), atualizadoPor: usuario.id, atualizadoEm: new Date() })
      .where(and(eq(clientes.id, id), isNull(clientes.excluidoEm))),
  );
  redirect("/clientes?aviso=excluido");
}

/** Traz de volta um cliente excluído (com contrato, cobranças e histórico, que nunca saíram). */
export async function restaurarCliente(id: string) {
  const usuario = await exigirUsuario();
  if (!ehCodigoDeCliente(id) || !podeGravarClientes(usuario.papel)) {
    throw new Error(SEM_PERMISSAO);
  }
  await comUsuario(usuario.id, (tx) =>
    tx
      .update(clientes)
      .set({ excluidoEm: null, atualizadoPor: usuario.id, atualizadoEm: new Date() })
      .where(and(eq(clientes.id, id), isNotNull(clientes.excluidoEm))),
  );
  redirect(`/clientes/${id}?aviso=restaurado`);
}

/**
 * Muda o status do cliente e acrescenta a linha no histórico, juntos (ou tudo, ou nada).
 * Em "aviso_previo" calcula o fim do aviso; ao sair dele, limpa.
 */
export async function mudarStatus(_: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = Object.fromEntries(
    ["clienteId", "statusNovo", "data", "motivoTipo", "motivo"].map((c) => [
      c,
      String(dados.get(c) ?? ""),
    ]),
  );
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO, valores };

  const lido = esquemaMudarStatus.safeParse(valores);
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const { clienteId, statusNovo, data, motivoTipo, motivo } = lido.data;

  const resultado = await comUsuario(usuario.id, async (tx) => {
    const [atual] = await tx
      .select({ status: clientes.status, dataEntrada: clientes.dataEntrada })
      .from(clientes)
      .where(and(eq(clientes.id, clienteId), isNull(clientes.excluidoEm)))
      .for("update");
    if (!atual) return { erro: "Cliente não encontrado (pode ter sido excluído)." };
    if (atual.status === statusNovo) {
      return { campos: { statusNovo: "O cliente já está neste status." } };
    }
    if (data < atual.dataEntrada) {
      return { campos: { data: "A data não pode ser anterior à entrada do cliente." } };
    }
    await tx
      .update(clientes)
      .set({
        status: statusNovo,
        avisoPrevioFim: statusNovo === "aviso_previo" ? somarDias(data, DIAS_AVISO_PREVIO) : null,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(eq(clientes.id, clienteId));
    if (statusNovo === "cancelado") {
      // Cliente cancelado: o contrato ativo termina na data do cancelamento.
      await tx
        .update(contratos)
        .set({ fim: sql`greatest(${data}::date, ${contratos.inicio})`, atualizadoEm: new Date() })
        .where(and(eq(contratos.clienteId, clienteId), isNull(contratos.fim)));
    }
    await tx.insert(historicoStatus).values({
      clienteId,
      statusAnterior: atual.status,
      statusNovo,
      data,
      motivoTipo,
      motivo,
      criadoPor: usuario.id,
    });
    // Pausar/voltar/cancelar muda o que deve ser cobrado: ajusta as cobranças na hora.
    await tx.execute(sql`select public.gerar_cobrancas(${hojeIso()}::date)`);
    return null;
  });

  if (resultado)
    return { erro: resultado.erro ?? "Confira os campos marcados.", ...resultado, valores };
  return { sucesso: `Status alterado para ${INFO_STATUS_CLIENTE[statusNovo].rotulo}.` };
}
