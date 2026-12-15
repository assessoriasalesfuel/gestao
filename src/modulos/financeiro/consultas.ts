import {
  and,
  asc,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  sql,
  type AnyColumn,
  type SQL,
} from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import { clientes, cobrancas, contratos, servicos, vendasAvulsas } from "@/banco/esquema";
import type { UsuarioLogado } from "@/lib/dono";
import { textoDeBusca } from "@/lib/validacao-br";

import type { SituacaoCobranca, TipoServico } from "./opcoes";

/**
 * Data dentro do período (Parte 29): "2027" = o ano inteiro, "2027-03" = um mês.
 */
export function noPeriodo(coluna: AnyColumn, periodo: string): SQL {
  return periodo.length === 4
    ? sql`to_char(${coluna}, 'YYYY') = ${periodo}`
    : sql`to_char(${coluna}, 'YYYY-MM') = ${periodo}`;
}

/** Consultas do financeiro. Sempre em nome da pessoa logada: o banco só mostra ao administrador. */

/** Total mensal do contrato em centavos: plano + usuários extras. */
export const totalMensalCentavos = (c: {
  valorCentavos: number;
  usuariosExtras: number;
  valorUsuarioExtraCentavos: number;
}) => c.valorCentavos + c.usuariosExtras * c.valorUsuarioExtraCentavos;

const ORDEM_TIPO = sql`case ${servicos.tipo} when 'plano' then 1 when 'adicional' then 2 else 3 end`;

export async function listarServicos(
  usuario: UsuarioLogado,
  filtro: { tipo?: TipoServico; apenasAtivos?: boolean } = {},
) {
  const condicoes: SQL[] = [];
  if (filtro.tipo) condicoes.push(eq(servicos.tipo, filtro.tipo));
  if (filtro.apenasAtivos) condicoes.push(eq(servicos.ativo, true));
  return comUsuario(usuario.id, (tx) =>
    tx
      .select()
      .from(servicos)
      .where(condicoes.length ? and(...condicoes) : undefined)
      .orderBy(ORDEM_TIPO, desc(servicos.ativo), asc(servicos.precoCentavos), asc(servicos.nome)),
  );
}

/** Contratos do cliente (o ativo primeiro, depois os antigos). */
export async function contratosDoCliente(usuario: UsuarioLogado, clienteId: string) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: contratos.id,
        planoId: contratos.planoId,
        plano: servicos.nome,
        valorCentavos: contratos.valorCentavos,
        diaVencimento: contratos.diaVencimento,
        inicio: contratos.inicio,
        fim: contratos.fim,
        usuariosExtras: contratos.usuariosExtras,
        valorUsuarioExtraCentavos: contratos.valorUsuarioExtraCentavos,
        investimentoAnunciosCentavos: contratos.investimentoAnunciosCentavos,
        observacoes: contratos.observacoes,
      })
      .from(contratos)
      .innerJoin(servicos, eq(servicos.id, contratos.planoId))
      .where(eq(contratos.clienteId, clienteId))
      .orderBy(sql`${contratos.fim} is not null`, desc(contratos.inicio)),
  );
}

export async function vendasDoCliente(usuario: UsuarioLogado, clienteId: string) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: vendasAvulsas.id,
        servico: servicos.nome,
        valorCentavos: vendasAvulsas.valorCentavos,
        parcelas: vendasAvulsas.parcelas,
        data: vendasAvulsas.data,
        observacao: vendasAvulsas.observacao,
        canceladaEm: vendasAvulsas.canceladaEm,
        motivoCancelamento: vendasAvulsas.motivoCancelamento,
      })
      .from(vendasAvulsas)
      .innerJoin(servicos, eq(servicos.id, vendasAvulsas.servicoId))
      .where(eq(vendasAvulsas.clienteId, clienteId))
      .orderBy(desc(vendasAvulsas.data), desc(vendasAvulsas.criadoEm)),
  );
}

// ---------------------------------------------------------------------------------------------
// Cobranças (Parte 7)
// ---------------------------------------------------------------------------------------------

/** Cria o que faltar (mês atual e próximo, vendas) e cancela o que não vale mais. */
export async function garantirCobrancas(usuario: UsuarioLogado, hoje: string) {
  await comUsuario(usuario.id, (tx) =>
    tx.execute(sql`select public.gerar_cobrancas(${hoje}::date)`),
  );
}

export type FiltrosCobrancas = {
  /** "2026-11" (mês do vencimento). Ignorado quando há `clienteId`. */
  mes: string;
  situacao?: SituacaoCobranca;
  busca?: string;
  clienteId?: string;
  hoje: string;
};

function condicaoSituacao(situacao: SituacaoCobranca, hoje: string): SQL {
  switch (situacao) {
    case "cancelada":
      return sql`${cobrancas.canceladaEm} is not null`;
    case "paga":
      return sql`${cobrancas.pagoEm} is not null`;
    case "atrasada":
      return sql`${cobrancas.canceladaEm} is null and ${cobrancas.pagoEm} is null and ${cobrancas.vencimento} < ${hoje}`;
    case "a_vencer":
      return sql`${cobrancas.canceladaEm} is null and ${cobrancas.pagoEm} is null and ${cobrancas.vencimento} >= ${hoje}`;
  }
}

export async function listarCobrancas(usuario: UsuarioLogado, f: FiltrosCobrancas) {
  const condicoes: SQL[] = [isNull(clientes.excluidoEm)];
  if (f.clienteId) {
    condicoes.push(eq(cobrancas.clienteId, f.clienteId));
  } else {
    condicoes.push(noPeriodo(cobrancas.vencimento, f.mes));
  }
  if (f.situacao) condicoes.push(condicaoSituacao(f.situacao, f.hoje));
  if (f.busca) {
    for (const pedaco of textoDeBusca(f.busca).split(" ").filter(Boolean).slice(0, 6)) {
      condicoes.push(ilike(clientes.textoBusca, `%${pedaco.replace(/[%_\\]/g, "\\$&")}%`));
    }
  }
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: cobrancas.id,
        clienteId: clientes.id,
        empresa: clientes.empresa,
        origem: cobrancas.origem,
        descricao: cobrancas.descricao,
        vencimento: cobrancas.vencimento,
        valorCentavos: cobrancas.valorCentavos,
        pagoEm: cobrancas.pagoEm,
        valorPagoCentavos: cobrancas.valorPagoCentavos,
        formaRecebimento: cobrancas.formaRecebimento,
        canceladaEm: cobrancas.canceladaEm,
        motivoCancelamento: cobrancas.motivoCancelamento,
        // Pagamento em partes: esta paga deixou um restante em aberto?
        temRestante: sql<boolean>`exists (select 1 from cobrancas r where r.saldo_de = ${cobrancas.id} and r.cancelada_em is null)`,
        // Num "Restante de…": quanto já foi recebido antes e o valor total original.
        jaRecebido: sql<number | null>`(with recursive cadeia as (
            select a.id, a.saldo_de, a.valor_pago_centavos, a.valor_centavos from cobrancas a where a.id = ${cobrancas.saldoDe}
            union all
            select b.id, b.saldo_de, b.valor_pago_centavos, b.valor_centavos from cobrancas b join cadeia on b.id = cadeia.saldo_de
          ) select sum(valor_pago_centavos)::int from cadeia)`,
        totalOriginal: sql<number | null>`(with recursive cadeia as (
            select a.id, a.saldo_de, a.valor_centavos from cobrancas a where a.id = ${cobrancas.saldoDe}
            union all
            select b.id, b.saldo_de, b.valor_centavos from cobrancas b join cadeia on b.id = cadeia.saldo_de
          ) select valor_centavos from cadeia where saldo_de is null)`,
      })
      .from(cobrancas)
      .innerJoin(clientes, eq(clientes.id, cobrancas.clienteId))
      .where(and(...condicoes))
      .orderBy(asc(cobrancas.vencimento), asc(clientes.empresa))
      .limit(500),
  );
}

/** Totais do mês (pelo vencimento): a receber, recebido e em atraso. */
export async function totaisDoMes(usuario: UsuarioLogado, mes: string, hoje: string) {
  const [linha] = await comUsuario(usuario.id, (tx) =>
    tx
      .select({
        // Pago em partes: a cobrança paga conta o que foi pago; o restante está em outra linha.
        aReceber: sql<number>`coalesce(sum(case when ${cobrancas.pagoEm} is not null then ${cobrancas.valorPagoCentavos} else ${cobrancas.valorCentavos} end) filter (where ${cobrancas.canceladaEm} is null), 0)::int`,
        recebido: sql<number>`coalesce(sum(${cobrancas.valorPagoCentavos}) filter (where ${cobrancas.pagoEm} is not null), 0)::int`,
        atraso: sql<number>`coalesce(sum(${cobrancas.valorCentavos}) filter (where ${cobrancas.canceladaEm} is null and ${cobrancas.pagoEm} is null and ${cobrancas.vencimento} < ${hoje}), 0)::int`,
        atrasadas: sql<number>`count(*) filter (where ${cobrancas.canceladaEm} is null and ${cobrancas.pagoEm} is null and ${cobrancas.vencimento} < ${hoje})::int`,
      })
      .from(cobrancas)
      .innerJoin(clientes, eq(clientes.id, cobrancas.clienteId))
      .where(and(isNull(clientes.excluidoEm), noPeriodo(cobrancas.vencimento, mes))),
  );
  return linha!;
}

/** Em aberto do cliente (todas as datas): total e quantas atrasadas. */
export async function emAbertoDoCliente(usuario: UsuarioLogado, clienteId: string, hoje: string) {
  const [linha] = await comUsuario(usuario.id, (tx) =>
    tx
      .select({
        total: sql<number>`coalesce(sum(${cobrancas.valorCentavos}) filter (where ${cobrancas.pagoEm} is null), 0)::int`,
        quantidade: sql<number>`count(*) filter (where ${cobrancas.pagoEm} is null)::int`,
        atrasadas: sql<number>`count(*) filter (where ${cobrancas.pagoEm} is null and ${cobrancas.vencimento} < ${hoje})::int`,
        /** Tudo o que o cliente já pagou (Parte 22). */
        recebido: sql<number>`coalesce(sum(${cobrancas.valorPagoCentavos}) filter (where ${cobrancas.pagoEm} is not null), 0)::int`,
      })
      .from(cobrancas)
      .where(and(eq(cobrancas.clienteId, clienteId), isNull(cobrancas.canceladaEm))),
  );
  return linha!;
}

/** Clientes para a lista da cobrança manual. */
export async function clientesParaCobranca(usuario: UsuarioLogado) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({ id: clientes.id, empresa: clientes.empresa })
      .from(clientes)
      .where(isNull(clientes.excluidoEm))
      .orderBy(asc(clientes.empresa)),
  );
}

/** O contrato já tem alguma cobrança paga? (Parte 27: decide se dá para corrigir a data.) */
export async function contratoTemPagamento(usuario: UsuarioLogado, contratoId: string) {
  const [linha] = await comUsuario(usuario.id, (tx) =>
    tx
      .select({ total: sql<number>`count(*)::int` })
      .from(cobrancas)
      .where(and(eq(cobrancas.contratoId, contratoId), isNotNull(cobrancas.pagoEm))),
  );
  return (linha?.total ?? 0) > 0;
}

/**
 * Parte 30: a próxima mensalidade do contrato (primeira ainda não paga e que não venceu, ou que
 * ainda não foi lançada) e as 6 seguintes, para escolher o início de um reajuste.
 */
export async function mesesParaReajuste(
  usuario: UsuarioLogado,
  contrato: { id: string; inicio: string; diaVencimento: number },
  hoje: string,
) {
  const lancadas = await comUsuario(usuario.id, (tx) =>
    tx
      .select({
        competencia: cobrancas.competencia,
        vencimento: cobrancas.vencimento,
        pagoEm: cobrancas.pagoEm,
        canceladaEm: cobrancas.canceladaEm,
      })
      .from(cobrancas)
      .where(eq(cobrancas.contratoId, contrato.id)),
  );
  const somar = (mes: string, k: number) => {
    const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + k, 1));
    return d.toISOString().slice(0, 7);
  };
  let mes = [hoje.slice(0, 7), contrato.inicio.slice(0, 7)].sort().at(-1)!;
  for (let i = 0; i < 24; i++) {
    const c = lancadas.find((l) => l.competencia?.startsWith(mes) && !l.canceladaEm);
    if (c && (c.pagoEm || c.vencimento < hoje)) mes = somar(mes, 1);
    else break;
  }
  return Array.from({ length: 7 }, (_, k) => {
    const m = somar(mes, k);
    const c = lancadas.find((l) => l.competencia?.startsWith(m) && !l.canceladaEm);
    const dia = String(contrato.diaVencimento).padStart(2, "0");
    const vence = c?.vencimento ?? `${m}-${dia}`;
    return { mes: m, vence };
  });
}
