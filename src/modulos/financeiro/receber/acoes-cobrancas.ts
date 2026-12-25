"use server";

import { and, eq, isNotNull, isNull } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import { clientes, cobrancas } from "@/banco/esquema";
import { formatarReais } from "@/lib/dinheiro";
import { formatarData } from "@/lib/formatacao";
import { exigirUsuario } from "@/lib/dono";
import { errosDosCampos, type EstadoFormulario } from "@/lib/formulario";

import { podeFinanceiro } from "../opcoes";
import {
  esquemaCancelarCobranca,
  esquemaCobrancaManual,
  esquemaEditarCobranca,
  esquemaReceber,
} from "../validacao";

/**
 * Ações das cobranças (Financeiro → A receber). Devolvem `{ sucesso }` ou os erros.
 * Só o administrador (conferido aqui e no banco, RLS). Nada é apagado.
 */

const SEM_PERMISSAO = "Só o administrador pode alterar o financeiro.";
const NAO_ENCONTRADA = "Cobrança não encontrada ou já alterada. Atualize a página.";

const lerCampos = (dados: FormData, nomes: string[]) =>
  Object.fromEntries(nomes.map((n) => [n, String(dados.get(n) ?? "")]));

async function inicio(dados: FormData, nomes: string[]) {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, nomes);
  return { usuario, valores, permitido: podeFinanceiro(usuario.papel) };
}

/** Dar baixa: a cobrança precisa estar em aberto (não paga, não cancelada). */
export async function receberCobranca(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, [
    "cobrancaId",
    "pagoEm",
    "valorPago",
    "forma",
    "restanteVence",
  ]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaReceber.safeParse(valores);
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const d = lido.data;
  const resultado = await comUsuario(usuario.id, async (tx) => {
    const [atual] = await tx
      .select({
        clienteId: cobrancas.clienteId,
        descricao: cobrancas.descricao,
        vencimento: cobrancas.vencimento,
        valor: cobrancas.valorCentavos,
      })
      .from(cobrancas)
      .where(
        and(
          eq(cobrancas.id, d.cobrancaId),
          isNull(cobrancas.pagoEm),
          isNull(cobrancas.canceladaEm),
        ),
      )
      .for("update");
    if (!atual) return null;
    await tx
      .update(cobrancas)
      .set({
        pagoEm: d.pagoEm,
        valorPagoCentavos: d.valorPago,
        formaRecebimento: d.forma,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(eq(cobrancas.id, d.cobrancaId));
    // Pagamento em partes: o que falta vira "Restante de…", em aberto, na data combinada com o
    // cliente (ou no mesmo vencimento, se não informada).
    const saldo = atual.valor - d.valorPago;
    if (saldo > 0) {
      await tx.insert(cobrancas).values({
        clienteId: atual.clienteId,
        origem: "manual",
        descricao: `Restante de ${atual.descricao.replace(/^Restante de /, "")}`.slice(0, 200),
        vencimento: d.restanteVence || atual.vencimento,
        valorCentavos: saldo,
        saldoDe: d.cobrancaId,
        criadoPor: usuario.id,
        atualizadoPor: usuario.id,
      });
    }
    return { saldo, vence: d.restanteVence || atual.vencimento };
  });
  if (!resultado) return { erro: NAO_ENCONTRADA, valores };
  return {
    sucesso:
      resultado.saldo > 0
        ? `Recebido em parte. Faltam ${formatarReais(resultado.saldo)}, para ${formatarData(resultado.vence)}.`
        : "Pagamento registrado.",
  };
}

/** Desfaz o pagamento (volta a ficar em aberto). */
export async function desfazerPagamento(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["cobrancaId"]);
  if (!permitido) return { erro: SEM_PERMISSAO };
  const id = valores.cobrancaId ?? "";
  const resultado = await comUsuario(usuario.id, async (tx) => {
    // Pagamento em partes: se o restante já foi pago, desfaça ele antes; se não, é apagado.
    const saldos = await tx
      .select({ id: cobrancas.id, pagoEm: cobrancas.pagoEm })
      .from(cobrancas)
      .where(and(eq(cobrancas.saldoDe, id), isNull(cobrancas.canceladaEm)));
    if (saldos.some((x) => x.pagoEm)) return "saldo-pago" as const;
    const alteradas = await tx
      .update(cobrancas)
      .set({
        pagoEm: null,
        valorPagoCentavos: null,
        formaRecebimento: null,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(and(eq(cobrancas.id, id), isNotNull(cobrancas.pagoEm)))
      .returning({ id: cobrancas.id });
    if (!alteradas.length) return "nao-encontrada" as const;
    // O "Restante" que ainda não foi pago é apagado (some da lista, sem linha cancelada).
    if (saldos.length) {
      await tx.delete(cobrancas).where(and(eq(cobrancas.saldoDe, id), isNull(cobrancas.pagoEm)));
    }
    return "ok" as const;
  }).catch(() => "nao-encontrada" as const);
  if (resultado === "saldo-pago") {
    return { erro: "O restante já foi recebido. Desfaça primeiro o pagamento do restante." };
  }
  if (resultado !== "ok") return { erro: NAO_ENCONTRADA };
  return { sucesso: "Pagamento desfeito: a cobrança voltou a ficar em aberto." };
}

/** Editar descrição, vencimento ou valor (só em aberto). */
export async function editarCobranca(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, [
    "cobrancaId",
    "descricao",
    "vencimento",
    "valor",
  ]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaEditarCobranca.safeParse(valores);
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const d = lido.data;
  const alteradas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(cobrancas)
      .set({
        descricao: d.descricao,
        vencimento: d.vencimento,
        valorCentavos: d.valor,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(
        and(
          eq(cobrancas.id, d.cobrancaId),
          isNull(cobrancas.pagoEm),
          isNull(cobrancas.canceladaEm),
        ),
      )
      .returning({ id: cobrancas.id }),
  );
  if (!alteradas.length) return { erro: NAO_ENCONTRADA, valores };
  return { sucesso: "Cobrança atualizada." };
}

/** Cancelar com motivo (só em aberto). */
export async function cancelarCobranca(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["cobrancaId", "motivo"]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaCancelarCobranca.safeParse(valores);
  if (!lido.success) return { campos: errosDosCampos(lido.error), valores };
  const alteradas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(cobrancas)
      .set({
        canceladaEm: new Date(),
        motivoCancelamento: lido.data.motivo,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(
        and(
          eq(cobrancas.id, lido.data.cobrancaId),
          isNull(cobrancas.pagoEm),
          isNull(cobrancas.canceladaEm),
        ),
      )
      .returning({ id: cobrancas.id }),
  );
  if (!alteradas.length) return { erro: NAO_ENCONTRADA, valores };
  return { sucesso: "Cobrança cancelada." };
}

/** Cobrança avulsa lançada à mão (fora dos contratos e vendas). */
export async function criarCobrancaManual(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, [
    "clienteId",
    "descricao",
    "vencimento",
    "valor",
  ]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaCobrancaManual.safeParse(valores);
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const d = lido.data;
  const criada = await comUsuario(usuario.id, async (tx) => {
    const [cliente] = await tx
      .select({ id: clientes.id })
      .from(clientes)
      .where(and(eq(clientes.id, d.clienteId), isNull(clientes.excluidoEm)));
    if (!cliente) return false;
    await tx.insert(cobrancas).values({
      clienteId: d.clienteId,
      origem: "manual",
      descricao: d.descricao,
      vencimento: d.vencimento,
      valorCentavos: d.valor,
      criadoPor: usuario.id,
      atualizadoPor: usuario.id,
    });
    return true;
  });
  if (!criada) return { erro: "Cliente não encontrado.", valores };
  return { sucesso: "Cobrança lançada." };
}
