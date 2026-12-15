import { sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import type { UsuarioLogado } from "@/lib/dono";
import type { StatusCliente } from "@/lib/status-cliente";
import type { OrigemCliente } from "@/modulos/clientes/opcoes";

/** Consultas do Painel inicial (Parte 13): só lê o que os outros módulos já guardam. */

/** Quantos clientes em cada status (sem os excluídos). */
export async function clientesPorStatus(usuario: UsuarioLogado) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select status::text as status, count(*)::int as total from clientes
       where excluido_em is null group by status`);
    return Object.fromEntries(
      (rows as { status: StatusCliente; total: number }[]).map((l) => [l.status, l.total]),
    ) as Partial<Record<StatusCliente, number>>;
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
