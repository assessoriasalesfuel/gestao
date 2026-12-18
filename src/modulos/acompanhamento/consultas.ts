import { cache } from "react";
import { sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import type { UsuarioLogado } from "@/lib/dono";
import type { StatusCliente } from "@/lib/status-cliente";

import type { FaseChecklist } from "./opcoes";

/** Consultas de Acompanhamento → Onboarding e Implantação (Parte 10). */

export type ResumoChecklist = {
  id: string;
  clienteId: string;
  empresa: string;
  fase: FaseChecklist;
  inicio: string;
  total: number;
  feitos: number;
  atrasados: number;
  proximoTitulo: string | null;
  proximoPrazo: string | null;
};

/** Uma linha por checklist, com a contagem dos itens e o próximo passo (o 1º não feito). */
const resumo = (hoje: string) => sql`
  select k.id, k.cliente_id as "clienteId", c.empresa, k.fase::text as fase,
         k.inicio::text as inicio,
         count(i.id)::int as total,
         count(i.feito_em)::int as feitos,
         count(*) filter (where i.feito_em is null and i.prazo < ${hoje}::date)::int as atrasados,
         (array_agg(i.titulo order by i.ordem) filter (where i.feito_em is null))[1] as "proximoTitulo",
         (array_agg(i.prazo::text order by i.ordem) filter (where i.feito_em is null))[1] as "proximoPrazo"
    from checklists k
    join clientes c on c.id = k.cliente_id and c.excluido_em is null
    left join itens_checklist i on i.checklist_id = k.id`;

/** Clientes que estão hoje em onboarding ou implantação (pelo status), com o checklist da fase. */
export async function listarEmAndamento(usuario: UsuarioLogado, hoje: string) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      ${resumo(hoje)}
     where c.status::text = k.fase::text
     group by k.id, c.empresa
     order by count(*) filter (where i.feito_em is null and i.prazo < ${hoje}::date) desc,
              k.inicio, c.empresa`);
    return rows as ResumoChecklist[];
  });
}

/** Checklists do cliente (para a ficha), da fase mais recente para a mais antiga. */
export async function checklistsDoCliente(usuario: UsuarioLogado, clienteId: string, hoje: string) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      ${resumo(hoje)}
     where k.cliente_id = ${clienteId}
     group by k.id, c.empresa
     order by k.fase desc`);
    return rows as ResumoChecklist[];
  });
}

export type ItemChecklist = {
  id: string;
  titulo: string;
  prazo: string;
  feitoEm: string | null;
  observacao: string | null;
};

/** Um checklist com o cliente e os itens. */
export const obterChecklist = cache(async (usuario: UsuarioLogado, id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select k.id, k.fase::text as fase, k.inicio::text as inicio, c.id as "clienteId",
             c.empresa, c.status::text as status
        from checklists k join clientes c on c.id = k.cliente_id and c.excluido_em is null
       where k.id = ${id}`);
    const checklist = rows[0] as
      | {
          id: string;
          fase: FaseChecklist;
          inicio: string;
          clienteId: string;
          empresa: string;
          status: StatusCliente;
        }
      | undefined;
    if (!checklist) return null;
    const itens = await tx.execute(sql`
      select id, titulo, prazo::text as prazo, feito_em::text as "feitoEm", observacao
        from itens_checklist where checklist_id = ${id} order by ordem`);
    return { ...checklist, itens: itens.rows as ItemChecklist[] };
  });
});

export type ItemModelo = { id: string; titulo: string; prazoDias: number; ativo: boolean };

/** Itens do modelo da fase (ativos primeiro, na ordem). */
export async function listarModelo(usuario: UsuarioLogado, fase: FaseChecklist) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select id, titulo, prazo_dias as "prazoDias", ativo from itens_modelo
       where fase = ${fase}::fase_checklist order by ativo desc, ordem, criado_em`);
    return rows as ItemModelo[];
  });
}

export type Tarefa = {
  id: string;
  titulo: string;
  prazo: string;
  observacao: string | null;
  checklistId: string;
  fase: FaseChecklist;
  empresa: string;
};

/** Itens ainda não feitos dos clientes que estão na fase, do prazo mais antigo ao mais novo. */
export async function listarTarefas(usuario: UsuarioLogado) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      select i.id, i.titulo, i.prazo::text as prazo, i.observacao, k.id as "checklistId",
             k.fase::text as fase, c.empresa
        from itens_checklist i
        join checklists k on k.id = i.checklist_id
        join clientes c on c.id = k.cliente_id and c.excluido_em is null and c.status::text = k.fase::text
       where i.feito_em is null
       order by i.prazo, c.empresa, i.ordem`);
    return rows as Tarefa[];
  });
}
