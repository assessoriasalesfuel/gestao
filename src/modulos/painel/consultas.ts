import { sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import type { UsuarioLogado } from "@/lib/dono";
import type { StatusCliente } from "@/lib/status-cliente";
import type { OrigemCliente } from "@/modulos/clientes/opcoes";

/** Consultas do Painel inicial (Parte 13): só lê o que os outros módulos já guardam. */

/** Status que contam como "carteira" (cliente com serviço em andamento). */
const NA_CARTEIRA = sql.raw("('onboarding', 'implantacao', 'ativo', 'pausado', 'aviso_previo')");

/**
 * Fotografia de hoje: clientes por etapa, por segmento, receita recorrente por plano e a receita
 * recorrente prevista no dia 1º de `proximoMes` ("AAAA-MM-01": contratos que começam depois de
 * hoje e reajustes já entram), a mesma conta que o Financeiro usa para os próximos meses.
 */
/**
 * Mensalidades (cobranças de contrato) por mês, de `de` até `ate` ("AAAA-MM"): total e quantos
 * clientes. É a "receita recorrente" do Painel, a mesma conta do Financeiro.
 */
export async function mensalidadesPorMes(usuario: UsuarioLogado, de: string, ate: string) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select to_char(b.vencimento, 'YYYY-MM') as mes,
             sum(b.valor_centavos)::bigint as centavos,
             count(distinct b.cliente_id)::int as clientes
        from cobrancas b join clientes c on c.id = b.cliente_id and c.excluido_em is null
       where b.origem = 'contrato' and b.cancelada_em is null
         and b.vencimento >= ${`${de}-01`}::date
         and b.vencimento < ${`${ate}-01`}::date + interval '1 month'
       group by 1`);
    const porMes = new Map(
      (rows as { mes: string; centavos: string; clientes: number }[]).map((l) => [
        l.mes,
        { centavos: Number(l.centavos), clientes: l.clientes },
      ]),
    );
    return (mes: string) => porMes.get(mes) ?? { centavos: 0, clientes: 0 };
  });
}

export async function composicaoDaCarteira(
  usuario: UsuarioLogado,
  hoje: string,
  proximoMes: string,
) {
  return comUsuario(usuario.id, async (tx) => {
    const etapas = await tx.execute(sql`
      select status::text as status, count(*)::int as total from clientes
       where excluido_em is null and status::text <> 'prospecto' and status::text <> 'cancelado'
       group by status`);
    const segmentos = await tx.execute(sql`
      select coalesce(segmento, 'Sem segmento') as segmento, count(*)::int as total from clientes
       where excluido_em is null and status in ${NA_CARTEIRA}
       group by 1 order by 2 desc, 1`);
    // Mensalidades do mês = cobranças geradas pelos contratos com vencimento no mês (a mesma conta
    // do Financeiro). O "Restante de…" de um pagamento em partes não entra: a original já conta.
    const planos = await tx.execute(sql`
      select coalesce(s.nome, 'Sem plano') as plano, count(distinct b.cliente_id)::int as clientes,
             sum(b.valor_centavos)::bigint as centavos
        from cobrancas b
        join clientes c on c.id = b.cliente_id and c.excluido_em is null
        left join contratos ct on ct.id = b.contrato_id
        left join servicos s on s.id = ct.plano_id
       where b.origem = 'contrato' and b.cancelada_em is null
         and b.vencimento >= date_trunc('month', ${hoje}::date)
         and b.vencimento < date_trunc('month', ${hoje}::date) + interval '1 month'
       group by 1 order by 3 desc`);
    const proximo = await tx.execute(sql`
      select coalesce(sum(ct.valor_centavos + ct.usuarios_extras * ct.valor_usuario_extra_centavos), 0)::bigint as centavos
        from contratos ct
        join clientes c on c.id = ct.cliente_id and c.excluido_em is null
       where ct.inicio <= ${proximoMes}::date and (ct.fim is null or ct.fim > ${proximoMes}::date)
         and public.paga_em(c.id, ${proximoMes}::date)
         and (c.aviso_previo_fim is null or c.aviso_previo_fim >= ${proximoMes}::date)`);
    return {
      proximoMes: Number((proximo.rows[0] as { centavos: string } | undefined)?.centavos ?? 0),
      etapas: Object.fromEntries(
        (etapas.rows as { status: StatusCliente; total: number }[]).map((l) => [l.status, l.total]),
      ) as Partial<Record<StatusCliente, number>>,
      segmentos: segmentos.rows as { segmento: string; total: number }[],
      planos: (planos.rows as { plano: string; clientes: number; centavos: string }[]).map((l) => ({
        ...l,
        centavos: Number(l.centavos),
      })),
    };
  });
}

/** Clientes na fase com item de checklist atrasado. */
export async function checklistsAtrasados(usuario: UsuarioLogado, hoje: string) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select k.id, k.fase::text as fase, c.empresa, count(*)::int as atrasados
        from itens_checklist i
        join checklists k on k.id = i.checklist_id
        join clientes c on c.id = k.cliente_id and c.excluido_em is null and c.status::text = k.fase::text
       where i.feito_em is null and i.prazo < ${hoje}::date
       group by k.id, c.empresa order by count(*) desc, c.empresa`);
    return rows as {
      id: string;
      fase: "onboarding" | "implantacao";
      empresa: string;
      atrasados: number;
    }[];
  });
}

/** Status que contam como "carteira" (cliente com serviço em andamento). */
const CARTEIRA = sql.raw("('onboarding', 'implantacao', 'ativo', 'pausado', 'aviso_previo')");
const FECHOU = sql.raw(
  "('prestes_a_comecar', 'onboarding', 'implantacao', 'ativo', 'pausado', 'aviso_previo')",
);

/**
 * Meses de `de` até `ate` ("AAAA-MM", Parte 29): tamanho da carteira no fim de cada mês (pelo
 * histórico de status), novos clientes (primeira vez que fecharam) e saídas (cancelados).
 */
export async function evolucaoCarteira(
  usuario: UsuarioLogado,
  de: string,
  ate: string,
  hoje: string,
) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      with meses as (
        select generate_series(${`${de}-01`}::date, ${`${ate}-01`}::date,
                               interval '1 month')::date as m
      ),
      primeiro as (
        select h.cliente_id, min(h.data) as data from historico_status h
          join clientes c on c.id = h.cliente_id and c.excluido_em is null
         where h.status_novo in ${FECHOU} group by h.cliente_id
      )
      select to_char(meses.m, 'YYYY-MM') as mes,
        (select count(*) from clientes c
          where c.excluido_em is null and (
            select h.status_novo from historico_status h
             where h.cliente_id = c.id
               and h.data <= least((meses.m + interval '1 month - 1 day')::date, ${hoje}::date)
             order by h.data desc, h.criado_em desc limit 1) in ${CARTEIRA})::int as carteira,
        (select count(*) from primeiro p
          where p.data >= meses.m and p.data < meses.m + interval '1 month')::int as novos,
        (select count(distinct h.cliente_id) from historico_status h
          join clientes c on c.id = h.cliente_id and c.excluido_em is null
          where h.status_novo = 'cancelado'
            and h.data >= meses.m and h.data < meses.m + interval '1 month')::int as saidas
      from meses order by meses.m`);
    return rows as { mes: string; carteira: number; novos: number; saidas: number }[];
  });
}

/** Origem dos clientes que fecharam de `de` até `ate` ("AAAA-MM", Parte 29). */
export async function origemDosNovos(usuario: UsuarioLogado, de: string, ate: string) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select c.origem::text as origem, count(*)::int as total
        from clientes c
       where c.excluido_em is null
         and (select min(h.data) from historico_status h
               where h.cliente_id = c.id and h.status_novo in ${FECHOU})
             between ${`${de}-01`}::date
                 and (${`${ate}-01`}::date + interval '1 month - 1 day')::date
       group by c.origem order by total desc`);
    return rows as { origem: OrigemCliente; total: number }[];
  });
}

// ---------------------------------------------------------------------------------------------
// Painel "o que precisa de mim" (18/12/2026): atrasos e o que vem nos próximos dias
// ---------------------------------------------------------------------------------------------

/** Dias parado na mesma etapa a partir dos quais o cliente aparece em "Precisa de atenção". */
export const LIMITE_PARADO = { prestes_a_comecar: 14, pausado: 30 } as const;

export type ItemAtencao =
  | { tipo: "cobranca"; id: string; empresa: string; qtd: number; centavos: number; desde: string }
  | { tipo: "despesa"; qtd: number; centavos: number; desde: string }
  | {
      tipo: "checklist";
      id: string;
      fase: "onboarding" | "implantacao";
      empresa: string;
      qtd: number;
    }
  | { tipo: "aviso"; id: string; empresa: string; fim: string }
  | { tipo: "parado"; id: string; empresa: string; status: StatusCliente; dias: number };

/** Tudo o que já passou do prazo (ou parou demais) e pede uma ação. */
export async function precisaDeAtencao(usuario: UsuarioLogado, hoje: string) {
  // Cada consulta em sua própria conexão, todas ao mesmo tempo (o Painel abre mais rápido).
  const ler = (consulta: ReturnType<typeof sql>) =>
    comUsuario(usuario.id, async (tx) => (await tx.execute(consulta)).rows);
  const [cobrancas, despesas, checklists, avisos, parados] = await Promise.all([
    ler(sql`
      select c.id, c.empresa, count(*)::int as qtd, sum(b.valor_centavos)::bigint as centavos,
             min(b.vencimento)::text as desde
        from cobrancas b join clientes c on c.id = b.cliente_id and c.excluido_em is null
       where b.pago_em is null and b.cancelada_em is null and b.vencimento < ${hoje}::date
       group by c.id, c.empresa order by min(b.vencimento), c.empresa`),
    ler(sql`
      select count(*)::int as qtd, coalesce(sum(valor_centavos), 0)::bigint as centavos,
             min(vencimento)::text as desde
        from despesas where pago_em is null and cancelada_em is null and vencimento < ${hoje}::date`),
    checklistsAtrasados(usuario, hoje),
    ler(sql`
      select id, empresa, aviso_previo_fim::text as fim from clientes
       where excluido_em is null and status = 'aviso_previo' and aviso_previo_fim < ${hoje}::date
       order by aviso_previo_fim`),
    ler(sql`
      select c.id, c.empresa, c.status::text as status,
             (${hoje}::date - (select max(h.data) from historico_status h where h.cliente_id = c.id))::int as dias
        from clientes c
       where c.excluido_em is null and c.status in ('prestes_a_comecar', 'pausado')`),
  ]);

  const itens: ItemAtencao[] = [];
  for (const l of cobrancas as {
    id: string;
    empresa: string;
    qtd: number;
    centavos: string;
    desde: string;
  }[])
    itens.push({ tipo: "cobranca", ...l, centavos: Number(l.centavos) });
  const d = (despesas as { qtd: number; centavos: string; desde: string | null }[])[0];
  if (d?.qtd && d.desde)
    itens.push({ tipo: "despesa", qtd: d.qtd, centavos: Number(d.centavos), desde: d.desde });
  for (const l of checklists)
    itens.push({
      tipo: "checklist",
      id: l.id,
      fase: l.fase,
      empresa: l.empresa,
      qtd: l.atrasados,
    });
  for (const l of avisos as { id: string; empresa: string; fim: string }[])
    itens.push({ tipo: "aviso", ...l });
  for (const l of parados as {
    id: string;
    empresa: string;
    status: keyof typeof LIMITE_PARADO;
    dias: number | null;
  }[])
    if (l.dias !== null && l.dias > LIMITE_PARADO[l.status])
      itens.push({
        tipo: "parado",
        id: l.id,
        empresa: l.empresa,
        status: l.status,
        dias: l.dias,
      });
  return itens;
}

export type ItemAgenda =
  | {
      tipo: "receber";
      data: string;
      empresa: string;
      descricao: string;
      centavos: number;
      clienteId: string;
    }
  | { tipo: "pagar"; data: string; descricao: string; centavos: number }
  | {
      tipo: "tarefa";
      data: string;
      empresa: string;
      titulo: string;
      checklistId: string;
      fase: "onboarding" | "implantacao";
    }
  | { tipo: "aviso"; data: string; empresa: string; clienteId: string };

/** O que vence de hoje até `ate` (inclusive), em ordem de data. */
export async function agendaDosProximosDias(usuario: UsuarioLogado, hoje: string, ate: string) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select 'receber' as tipo, b.vencimento::text as data, c.empresa, b.descricao,
             b.valor_centavos::bigint as centavos, c.id::text as cliente_id, null as checklist_id, null as fase
        from cobrancas b join clientes c on c.id = b.cliente_id and c.excluido_em is null
       where b.pago_em is null and b.cancelada_em is null
         and b.vencimento between ${hoje}::date and ${ate}::date
      union all
      select 'pagar', d.vencimento::text, null, d.descricao, d.valor_centavos::bigint, null, null, null
        from despesas d
       where d.pago_em is null and d.cancelada_em is null
         and d.vencimento between ${hoje}::date and ${ate}::date
      union all
      select 'tarefa', i.prazo::text, c.empresa, i.titulo, null, c.id::text, k.id::text, k.fase::text
        from itens_checklist i
        join checklists k on k.id = i.checklist_id
        join clientes c on c.id = k.cliente_id and c.excluido_em is null and c.status::text = k.fase::text
       where i.feito_em is null and i.prazo between ${hoje}::date and ${ate}::date
      union all
      select 'aviso', c.aviso_previo_fim::text, c.empresa, null, null, c.id::text, null, null
        from clientes c
       where c.excluido_em is null and c.status = 'aviso_previo'
         and c.aviso_previo_fim between ${hoje}::date and ${ate}::date
      order by 2, 1, 3`);
    return (
      rows as {
        tipo: ItemAgenda["tipo"];
        data: string;
        empresa: string | null;
        descricao: string | null;
        centavos: string | null;
        cliente_id: string | null;
        checklist_id: string | null;
        fase: "onboarding" | "implantacao" | null;
      }[]
    ).map((l): ItemAgenda => {
      if (l.tipo === "receber")
        return {
          tipo: "receber",
          data: l.data,
          empresa: l.empresa ?? "",
          descricao: l.descricao ?? "",
          centavos: Number(l.centavos),
          clienteId: l.cliente_id ?? "",
        };
      if (l.tipo === "pagar")
        return {
          tipo: "pagar",
          data: l.data,
          descricao: l.descricao ?? "",
          centavos: Number(l.centavos),
        };
      if (l.tipo === "tarefa")
        return {
          tipo: "tarefa",
          data: l.data,
          empresa: l.empresa ?? "",
          titulo: l.descricao ?? "",
          checklistId: l.checklist_id ?? "",
          fase: l.fase ?? "onboarding",
        };
      return {
        tipo: "aviso",
        data: l.data,
        empresa: l.empresa ?? "",
        clienteId: l.cliente_id ?? "",
      };
    });
  });
}
