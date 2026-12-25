import { and, asc, eq, ilike, sql, type SQL } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import { categoriasDespesa, despesas, despesasRecorrentes } from "@/banco/esquema";
import type { UsuarioLogado } from "@/lib/dono";
import { textoDeBusca } from "@/lib/validacao-br";

import { noPeriodo } from "../consultas";
import type { SituacaoCobranca } from "../opcoes";

/** Consultas de Financeiro → A pagar (Parte 8). Só o administrador vê (RLS). */

/** Cria as contas das despesas fixas que faltam (mês atual e próximo). */
export async function garantirDespesas(usuario: UsuarioLogado, hoje: string) {
  await comUsuario(usuario.id, (tx) =>
    tx.execute(sql`select public.gerar_despesas(${hoje}::date)`),
  );
}

function condicaoSituacao(situacao: SituacaoCobranca, hoje: string): SQL {
  switch (situacao) {
    case "cancelada":
      return sql`${despesas.canceladaEm} is not null`;
    case "paga":
      return sql`${despesas.pagoEm} is not null`;
    case "atrasada":
      return sql`${despesas.canceladaEm} is null and ${despesas.pagoEm} is null and ${despesas.vencimento} < ${hoje}`;
    case "a_vencer":
      return sql`${despesas.canceladaEm} is null and ${despesas.pagoEm} is null and ${despesas.vencimento} >= ${hoje}`;
  }
}

const doMes = (periodo: string) => noPeriodo(despesas.vencimento, periodo);

/** Condições de busca: cada palavra precisa aparecer (sem diferença de acento). */
function condicoesBusca(coluna: Parameters<typeof ilike>[0], busca?: string): SQL[] {
  if (!busca) return [];
  return textoDeBusca(busca)
    .split(" ")
    .filter(Boolean)
    .slice(0, 6)
    .map((p) => ilike(coluna, `%${p.replace(/[%_\\]/g, "\\$&")}%`));
}

export type FiltrosDespesas = {
  mes: string;
  situacao?: SituacaoCobranca;
  categoriaId?: string;
  busca?: string;
  hoje: string;
};

export async function listarDespesas(usuario: UsuarioLogado, f: FiltrosDespesas) {
  const condicoes: SQL[] = [doMes(f.mes), ...condicoesBusca(despesas.textoBusca, f.busca)];
  if (f.situacao) condicoes.push(condicaoSituacao(f.situacao, f.hoje));
  if (f.categoriaId) condicoes.push(eq(despesas.categoriaId, f.categoriaId));
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: despesas.id,
        recorrenteId: despesas.recorrenteId,
        categoriaId: despesas.categoriaId,
        categoria: categoriasDespesa.nome,
        descricao: despesas.descricao,
        fornecedor: despesas.fornecedor,
        observacao: despesas.observacao,
        vencimento: despesas.vencimento,
        valorCentavos: despesas.valorCentavos,
        pagoEm: despesas.pagoEm,
        valorPagoCentavos: despesas.valorPagoCentavos,
        formaPagamento: despesas.formaPagamento,
        canceladaEm: despesas.canceladaEm,
        motivoCancelamento: despesas.motivoCancelamento,
      })
      .from(despesas)
      .innerJoin(categoriasDespesa, eq(categoriasDespesa.id, despesas.categoriaId))
      .where(and(...condicoes))
      .orderBy(asc(despesas.vencimento), asc(despesas.descricao))
      .limit(500),
  );
}

/** Totais do mês (pelo vencimento): a pagar, pago e em atraso. */
export async function totaisDespesasDoMes(usuario: UsuarioLogado, mes: string, hoje: string) {
  const aberta = sql`${despesas.canceladaEm} is null and ${despesas.pagoEm} is null and ${despesas.vencimento} < ${hoje}`;
  const [linha] = await comUsuario(usuario.id, (tx) =>
    tx
      .select({
        aPagar: sql<number>`coalesce(sum(${despesas.valorCentavos}) filter (where ${despesas.canceladaEm} is null), 0)::int`,
        pago: sql<number>`coalesce(sum(${despesas.valorPagoCentavos}) filter (where ${despesas.pagoEm} is not null), 0)::int`,
        atraso: sql<number>`coalesce(sum(${despesas.valorCentavos}) filter (where ${aberta}), 0)::int`,
        atrasadas: sql<number>`count(*) filter (where ${aberta})::int`,
      })
      .from(despesas)
      .where(doMes(mes)),
  );
  return linha!;
}

/** Despesas fixas: as que continuam primeiro, depois as encerradas. */
export async function listarRecorrentes(usuario: UsuarioLogado, busca?: string) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: despesasRecorrentes.id,
        descricao: despesasRecorrentes.descricao,
        categoriaId: despesasRecorrentes.categoriaId,
        categoria: categoriasDespesa.nome,
        fornecedor: despesasRecorrentes.fornecedor,
        valorCentavos: despesasRecorrentes.valorCentavos,
        diaVencimento: despesasRecorrentes.diaVencimento,
        inicio: despesasRecorrentes.inicio,
        ultimoMes: despesasRecorrentes.ultimoMes,
        observacao: despesasRecorrentes.observacao,
      })
      .from(despesasRecorrentes)
      .innerJoin(categoriasDespesa, eq(categoriasDespesa.id, despesasRecorrentes.categoriaId))
      .where(and(...condicoesBusca(despesasRecorrentes.textoBusca, busca)))
      .orderBy(
        sql`${despesasRecorrentes.ultimoMes} is not null`,
        asc(despesasRecorrentes.diaVencimento),
        asc(despesasRecorrentes.descricao),
      ),
  );
}

/** Categorias com quantas despesas usam cada uma. */
export async function listarCategorias(usuario: UsuarioLogado, apenasAtivas = false) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: categoriasDespesa.id,
        nome: categoriasDespesa.nome,
        ativa: categoriasDespesa.ativa,
        // Nomes escritos por extenso: dentro da subconsulta o Drizzle não põe o nome da tabela.
        usos: sql<number>`(select count(*) from despesas d where d.categoria_id = categorias_despesa.id)::int`,
      })
      .from(categoriasDespesa)
      .where(apenasAtivas ? eq(categoriasDespesa.ativa, true) : undefined)
      .orderBy(sql`${categoriasDespesa.ativa} desc`, asc(categoriasDespesa.nome)),
  );
}
