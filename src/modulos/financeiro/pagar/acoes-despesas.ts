"use server";

import { and, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";

import { comUsuario, type Transacao } from "@/banco/conexao";
import { categoriasDespesa, despesas, despesasRecorrentes } from "@/banco/esquema";
import { exigirUsuario } from "@/lib/dono";
import { errosDosCampos, type EstadoFormulario } from "@/lib/formulario";
import { hojeIso } from "@/lib/formatacao";
import { textoDeBusca } from "@/lib/validacao-br";

import { podeFinanceiro } from "../opcoes";
import {
  esquemaCancelarDespesa,
  esquemaCategoria,
  esquemaEditarDespesa,
  esquemaEditarRecorrente,
  esquemaEncerrarRecorrente,
  esquemaNovaDespesa,
  esquemaPagar,
} from "../validacao";

/**
 * Ações de Financeiro → A pagar (Parte 8). Devolvem `{ sucesso }` ou os erros.
 * Só o administrador (conferido aqui e no banco, RLS). Nada é apagado.
 */

const SEM_PERMISSAO = "Só o administrador pode alterar o financeiro.";
const NAO_ENCONTRADA = "Despesa não encontrada ou já alterada. Atualize a página.";
const CONFIRA = "Confira os campos marcados.";
const MOTIVO_ENCERRADA = "Despesa fixa encerrada";

const lerCampos = (dados: FormData, nomes: string[]) =>
  Object.fromEntries(nomes.map((n) => [n, String(dados.get(n) ?? "")]));

async function inicio(dados: FormData, nomes: string[]) {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, nomes);
  return { usuario, valores, permitido: podeFinanceiro(usuario.papel) };
}

const erroUnico = (erro: unknown, indice: string) => {
  const causa = ((erro as { cause?: unknown })?.cause ?? erro) as {
    code?: string;
    constraint?: string;
  };
  return causa.code === "23505" && causa.constraint === indice;
};

const emAberto = (id: string) =>
  and(eq(despesas.id, id), isNull(despesas.pagoEm), isNull(despesas.canceladaEm));

async function categoriaAtiva(tx: Transacao, id: string) {
  const [c] = await tx
    .select({ id: categoriasDespesa.id })
    .from(categoriasDespesa)
    .where(and(eq(categoriasDespesa.id, id), eq(categoriasDespesa.ativa, true)));
  return Boolean(c);
}

const gerar = (tx: Transacao) => tx.execute(sql`select public.gerar_despesas(${hojeIso()}::date)`);

const CAMPOS_DESPESA = ["descricao", "categoriaId", "fornecedor", "valor", "observacao"];

/** Nova despesa: única ou fixa (repete todo mês no mesmo dia). */
export async function criarDespesa(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, [
    ...CAMPOS_DESPESA,
    "vencimento",
    "repete",
  ]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaNovaDespesa.safeParse(valores);
  if (!lido.success) return { erro: CONFIRA, campos: errosDosCampos(lido.error), valores };
  const d = lido.data;
  const busca = textoDeBusca(d.descricao, d.fornecedor);
  const comuns = {
    categoriaId: d.categoriaId,
    descricao: d.descricao,
    fornecedor: d.fornecedor,
    valorCentavos: d.valor,
    observacao: d.observacao,
    textoBusca: busca,
    criadoPor: usuario.id,
    atualizadoPor: usuario.id,
  };
  const ok = await comUsuario(usuario.id, async (tx) => {
    if (!(await categoriaAtiva(tx, d.categoriaId))) return false;
    if (!d.repete) {
      await tx.insert(despesas).values({ ...comuns, vencimento: d.vencimento });
      return true;
    }
    const mes = `${d.vencimento.slice(0, 7)}-01`;
    const [r] = await tx
      .insert(despesasRecorrentes)
      .values({ ...comuns, diaVencimento: Number(d.vencimento.slice(8, 10)), inicio: mes })
      .returning({ id: despesasRecorrentes.id });
    // A primeira conta é a da data escolhida (mesmo se for de um mês que já passou).
    await tx
      .insert(despesas)
      .values({ ...comuns, recorrenteId: r!.id, competencia: mes, vencimento: d.vencimento })
      .onConflictDoNothing();
    await gerar(tx);
    return true;
  });
  if (!ok) return { erro: "Categoria não encontrada ou desativada.", valores };
  return { sucesso: d.repete ? "Despesa fixa criada." : "Despesa lançada." };
}

/** Editar uma conta em aberto. */
export async function editarDespesa(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, [
    ...CAMPOS_DESPESA,
    "despesaId",
    "vencimento",
  ]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaEditarDespesa.safeParse(valores);
  if (!lido.success) return { erro: CONFIRA, campos: errosDosCampos(lido.error), valores };
  const d = lido.data;
  const alteradas = await comUsuario(usuario.id, async (tx) => {
    const [atual] = await tx
      .select({ categoriaId: despesas.categoriaId })
      .from(despesas)
      .where(emAberto(d.despesaId));
    // Pode manter uma categoria já desativada; trocar, só para uma ativa.
    if (
      !atual ||
      (atual.categoriaId !== d.categoriaId && !(await categoriaAtiva(tx, d.categoriaId)))
    )
      return [];
    return tx
      .update(despesas)
      .set({
        categoriaId: d.categoriaId,
        descricao: d.descricao,
        fornecedor: d.fornecedor,
        valorCentavos: d.valor,
        vencimento: d.vencimento,
        observacao: d.observacao,
        textoBusca: textoDeBusca(d.descricao, d.fornecedor),
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(emAberto(d.despesaId))
      .returning({ id: despesas.id });
  });
  if (!alteradas.length) return { erro: NAO_ENCONTRADA, valores };
  return { sucesso: "Despesa atualizada." };
}

/** Dar baixa: a conta precisa estar em aberto. */
export async function pagarDespesa(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, [
    "despesaId",
    "pagoEm",
    "valorPago",
    "forma",
  ]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaPagar.safeParse(valores);
  if (!lido.success) return { erro: CONFIRA, campos: errosDosCampos(lido.error), valores };
  const d = lido.data;
  const alteradas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(despesas)
      .set({
        pagoEm: d.pagoEm,
        valorPagoCentavos: d.valorPago,
        formaPagamento: d.forma,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(emAberto(d.despesaId))
      .returning({ id: despesas.id }),
  );
  if (!alteradas.length) return { erro: NAO_ENCONTRADA, valores };
  return { sucesso: "Pagamento registrado." };
}

/** Desfaz o pagamento (volta a ficar em aberto). */
export async function desfazerPagamentoDespesa(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["despesaId"]);
  if (!permitido) return { erro: SEM_PERMISSAO };
  const alteradas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(despesas)
      .set({
        pagoEm: null,
        valorPagoCentavos: null,
        formaPagamento: null,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(and(eq(despesas.id, valores.despesaId ?? ""), isNotNull(despesas.pagoEm)))
      .returning({ id: despesas.id }),
  ).catch(() => []);
  if (!alteradas.length) return { erro: NAO_ENCONTRADA };
  return { sucesso: "Pagamento desfeito: a despesa voltou a ficar em aberto." };
}

/** Cancelar com motivo (só em aberto). */
export async function cancelarDespesa(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["despesaId", "motivo"]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaCancelarDespesa.safeParse(valores);
  if (!lido.success) return { campos: errosDosCampos(lido.error), valores };
  const alteradas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(despesas)
      .set({
        canceladaEm: new Date(),
        motivoCancelamento: lido.data.motivo,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(emAberto(lido.data.despesaId))
      .returning({ id: despesas.id }),
  );
  if (!alteradas.length) return { erro: NAO_ENCONTRADA, valores };
  return { sucesso: "Despesa cancelada." };
}

// ---------------------------------------------------------------------------------------------
// Despesas fixas
// ---------------------------------------------------------------------------------------------

/** Mudar a despesa fixa. Vale para as contas em aberto deste mês em diante. */
export async function editarRecorrente(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, [
    ...CAMPOS_DESPESA,
    "recorrenteId",
    "diaVencimento",
  ]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaEditarRecorrente.safeParse(valores);
  if (!lido.success) return { erro: CONFIRA, campos: errosDosCampos(lido.error), valores };
  const d = lido.data;
  const busca = textoDeBusca(d.descricao, d.fornecedor);
  const mesAtual = `${hojeIso().slice(0, 7)}-01`;
  const ok = await comUsuario(usuario.id, async (tx) => {
    const [atual] = await tx
      .select({ categoriaId: despesasRecorrentes.categoriaId })
      .from(despesasRecorrentes)
      .where(eq(despesasRecorrentes.id, d.recorrenteId))
      .for("update");
    if (!atual) return NAO_ENCONTRADA;
    if (atual.categoriaId !== d.categoriaId && !(await categoriaAtiva(tx, d.categoriaId)))
      return "Categoria não encontrada ou desativada.";
    const campos = {
      categoriaId: d.categoriaId,
      descricao: d.descricao,
      fornecedor: d.fornecedor,
      valorCentavos: d.valor,
      observacao: d.observacao,
      textoBusca: busca,
      atualizadoPor: usuario.id,
      atualizadoEm: new Date(),
    };
    await tx
      .update(despesasRecorrentes)
      .set({ ...campos, diaVencimento: d.diaVencimento })
      .where(eq(despesasRecorrentes.id, d.recorrenteId));
    await tx
      .update(despesas)
      .set({
        ...campos,
        vencimento: sql`make_date(extract(year from ${despesas.competencia})::int, extract(month from ${despesas.competencia})::int, ${d.diaVencimento}::int)`,
      })
      .where(
        and(
          eq(despesas.recorrenteId, d.recorrenteId),
          gte(despesas.competencia, mesAtual),
          isNull(despesas.pagoEm),
          isNull(despesas.canceladaEm),
        ),
      );
    return null;
  });
  if (ok) return { erro: ok, valores };
  return { sucesso: "Despesa fixa atualizada (vale deste mês em diante)." };
}

/** Encerrar: a última conta é a do mês escolhido; as seguintes em aberto são canceladas. */
export async function encerrarRecorrente(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["recorrenteId", "ultimoMes"]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaEncerrarRecorrente.safeParse(valores);
  if (!lido.success) return { erro: CONFIRA, campos: errosDosCampos(lido.error), valores };
  const ultimoMes = `${lido.data.ultimoMes}-01`;
  const erro = await comUsuario(usuario.id, async (tx) => {
    const [r] = await tx
      .select({ inicio: despesasRecorrentes.inicio })
      .from(despesasRecorrentes)
      .where(
        and(
          eq(despesasRecorrentes.id, lido.data.recorrenteId),
          isNull(despesasRecorrentes.ultimoMes),
        ),
      )
      .for("update");
    if (!r) return NAO_ENCONTRADA;
    if (ultimoMes < r.inicio) return "O último mês não pode ser antes do início.";
    await tx
      .update(despesasRecorrentes)
      .set({ ultimoMes, atualizadoPor: usuario.id, atualizadoEm: new Date() })
      .where(eq(despesasRecorrentes.id, lido.data.recorrenteId));
    await gerar(tx);
    return null;
  });
  if (erro) return { erro, campos: { ultimoMes: erro }, valores };
  return { sucesso: "Despesa fixa encerrada." };
}

/** Voltar a gerar as contas (as canceladas pelo encerramento voltam a ficar em aberto). */
export async function reativarRecorrente(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["recorrenteId"]);
  if (!permitido) return { erro: SEM_PERMISSAO };
  const id = valores.recorrenteId ?? "";
  const ok = await comUsuario(usuario.id, async (tx) => {
    const alteradas = await tx
      .update(despesasRecorrentes)
      .set({ ultimoMes: null, atualizadoPor: usuario.id, atualizadoEm: new Date() })
      .where(and(eq(despesasRecorrentes.id, id), isNotNull(despesasRecorrentes.ultimoMes)))
      .returning({ id: despesasRecorrentes.id });
    if (!alteradas.length) return false;
    await tx
      .update(despesas)
      .set({ canceladaEm: null, motivoCancelamento: null, atualizadoEm: new Date() })
      .where(
        and(
          eq(despesas.recorrenteId, id),
          isNull(despesas.pagoEm),
          eq(despesas.motivoCancelamento, MOTIVO_ENCERRADA),
        ),
      );
    await gerar(tx);
    return true;
  }).catch(() => false);
  if (!ok) return { erro: "Despesa fixa não encontrada ou já reativada. Atualize a página." };
  return { sucesso: "Despesa fixa reativada." };
}

// ---------------------------------------------------------------------------------------------
// Categorias
// ---------------------------------------------------------------------------------------------

/** Criar (sem id) ou renomear (com id). */
export async function salvarCategoria(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["id", "nome"]);
  if (!permitido) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaCategoria.safeParse(valores);
  if (!lido.success) return { campos: errosDosCampos(lido.error), valores };
  const { id, nome } = lido.data;
  try {
    const feitas = await comUsuario(usuario.id, (tx) =>
      id
        ? tx
            .update(categoriasDespesa)
            .set({ nome, atualizadoEm: new Date() })
            .where(eq(categoriasDespesa.id, id))
            .returning({ id: categoriasDespesa.id })
        : tx.insert(categoriasDespesa).values({ nome }).returning({ id: categoriasDespesa.id }),
    );
    if (!feitas.length) return { erro: "Categoria não encontrada.", valores };
  } catch (erro) {
    if (erroUnico(erro, "categorias_despesa_nome_unico")) {
      return { campos: { nome: "Já existe uma categoria com esse nome." }, valores };
    }
    throw erro;
  }
  return { sucesso: id ? "Categoria renomeada." : "Categoria criada." };
}

/** Ativar ou desativar (desativada some das listas de escolha). */
export async function alternarCategoria(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const { usuario, valores, permitido } = await inicio(dados, ["id"]);
  if (!permitido) return { erro: SEM_PERMISSAO };
  const feitas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(categoriasDespesa)
      .set({ ativa: sql`not ${categoriasDespesa.ativa}`, atualizadoEm: new Date() })
      .where(eq(categoriasDespesa.id, valores.id ?? ""))
      .returning({ ativa: categoriasDespesa.ativa }),
  ).catch(() => []);
  if (!feitas.length) return { erro: "Categoria não encontrada." };
  return { sucesso: feitas[0]!.ativa ? "Categoria ativada." : "Categoria desativada." };
}
