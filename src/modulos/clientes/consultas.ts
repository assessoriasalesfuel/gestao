import { cache } from "react";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  sql,
  type SQL,
} from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import { clientes, historicoStatus } from "@/banco/esquema";
import type { UsuarioLogado } from "@/lib/dono";
import { STATUS_DA_JORNADA, type StatusCliente } from "@/lib/status-cliente";
import { textoDeBusca } from "@/lib/validacao-br";

import { CLIENTES_POR_PAGINA, type OrigemCliente, type Ordem } from "./opcoes";

/**
 * Consultas do módulo de clientes. Sempre em nome da pessoa logada (`comUsuario`): o banco só
 * devolve o que ela pode ver (RLS).
 */

export type FiltrosClientes = {
  busca?: string;
  status?: StatusCliente;
  origem?: OrigemCliente;
  segmento?: string;
  ordem?: Ordem;
  pagina: number;
};

/**
 * "(81) 99999-1234 ana" → ["81", "999991234", "ana"]: cada pedaço precisa aparecer.
 * Pedaço só de números e pontuação (CNPJ, CPF, telefone) vira só números.
 */
function pedacosDaBusca(busca: string): string[] {
  return textoDeBusca(busca)
    .split(" ")
    .map((p) => (/^[\d.\-/()+]+$/.test(p) ? p.replace(/\D/g, "") : p.replace(/[^a-z0-9@._-]/g, "")))
    .filter((p) => p.length > 0)
    .slice(0, 6);
}

const ORDENACAO: Record<Ordem, SQL[]> = {
  empresa: [asc(clientes.empresa)],
  "-empresa": [desc(clientes.empresa)],
  status: [asc(clientes.status), asc(clientes.empresa)],
  "-status": [desc(clientes.status), asc(clientes.empresa)],
  entrada: [asc(clientes.dataEntrada), asc(clientes.empresa)],
  "-entrada": [desc(clientes.dataEntrada), asc(clientes.empresa)],
};

/** Condições da busca e dos filtros (valem para a lista e para o quadro). */
function condicoesDosFiltros(filtros: Omit<FiltrosClientes, "pagina" | "ordem">): SQL[] {
  const condicoes: SQL[] = [isNull(clientes.excluidoEm)];
  if (filtros.busca) {
    for (const pedaco of pedacosDaBusca(filtros.busca)) {
      condicoes.push(ilike(clientes.textoBusca, `%${pedaco.replace(/[%_\\]/g, "\\$&")}%`));
    }
  }
  // Sem filtro: só a jornada (quem fechou e segue cliente). Ex-clientes só pelo filtro.
  condicoes.push(
    filtros.status
      ? eq(clientes.status, filtros.status)
      : inArray(clientes.status, [...STATUS_DA_JORNADA]),
  );
  if (filtros.origem) condicoes.push(eq(clientes.origem, filtros.origem));
  if (filtros.segmento) condicoes.push(eq(clientes.segmento, filtros.segmento));
  return condicoes;
}

export async function listarClientes(usuario: UsuarioLogado, filtros: FiltrosClientes) {
  const onde = and(...condicoesDosFiltros(filtros));

  return comUsuario(usuario.id, async (tx) => {
    const [linhas, [{ total }]] = await Promise.all([
      tx
        .select({
          id: clientes.id,
          empresa: clientes.empresa,
          responsavel: clientes.responsavel,
          status: clientes.status,
          cidade: clientes.cidade,
          uf: clientes.uf,
          segmento: clientes.segmento,
          dataEntrada: clientes.dataEntrada,
          avisoPrevioFim: clientes.avisoPrevioFim,
        })
        .from(clientes)
        .where(onde)
        .orderBy(...ORDENACAO[filtros.ordem ?? "empresa"])
        .limit(CLIENTES_POR_PAGINA)
        .offset((filtros.pagina - 1) * CLIENTES_POR_PAGINA),
      tx.select({ total: count() }).from(clientes).where(onde),
    ]);
    return { linhas, total };
  });
}

/** Um cliente (não excluído). `cache`: a aba e a página pedem o mesmo cliente uma vez só. */
export const obterCliente = cache(async (usuario: UsuarioLogado, id: string) =>
  comUsuario(usuario.id, (tx) =>
    tx.query.clientes.findFirst({
      where: and(eq(clientes.id, id), isNull(clientes.excluidoEm)),
    }),
  ),
);

/** Segmentos já usados (para o filtro e as sugestões do formulário). */
/** Cidades já usadas nos clientes (para sugerir ao digitar). */
export async function listarCidades(usuario: UsuarioLogado): Promise<string[]> {
  const linhas = await comUsuario(usuario.id, (tx) =>
    tx
      .selectDistinct({ cidade: clientes.cidade })
      .from(clientes)
      .where(and(isNull(clientes.excluidoEm), isNotNull(clientes.cidade)))
      .orderBy(asc(clientes.cidade)),
  );
  return linhas.map((l) => l.cidade!).filter(Boolean);
}

/** Clientes excluídos (mais recentes primeiro), para restaurar. */
export async function listarExcluidos(usuario: UsuarioLogado) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: clientes.id,
        empresa: clientes.empresa,
        responsavel: clientes.responsavel,
        status: clientes.status,
        excluidoEm: clientes.excluidoEm,
      })
      .from(clientes)
      .where(isNotNull(clientes.excluidoEm))
      .orderBy(desc(clientes.excluidoEm)),
  );
}

export async function listarSegmentos(usuario: UsuarioLogado): Promise<string[]> {
  const linhas = await comUsuario(usuario.id, (tx) =>
    tx
      .selectDistinct({ segmento: clientes.segmento })
      .from(clientes)
      .where(and(isNull(clientes.excluidoEm), isNotNull(clientes.segmento)))
      .orderBy(asc(clientes.segmento)),
  );
  return linhas.map((l) => l.segmento!).filter(Boolean);
}

export const ehCodigoDeCliente = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** Clientes do quadro (sem cancelados), com a mesma busca e filtros da lista. */
export async function listarQuadro(
  usuario: UsuarioLogado,
  filtros: Omit<FiltrosClientes, "pagina" | "ordem" | "status">,
) {
  const onde = and(...condicoesDosFiltros(filtros));
  // Subconsultas com nomes por extenso (o Drizzle escreve só "id" dentro de sql``).
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: clientes.id,
        empresa: clientes.empresa,
        responsavel: clientes.responsavel,
        segmento: clientes.segmento,
        status: clientes.status,
        avisoPrevioFim: clientes.avisoPrevioFim,
        /** Dia da última mudança de status. */
        desde: sql<string | null>`(select max(h.data)::text from historico_status h
          where h.cliente_id = clientes.id)`,
        /** Plano e valor mensal do contrato ativo (só o administrador vê: RLS). */
        plano: sql<
          string | null
        >`(select s.nome from contratos ct join servicos s on s.id = ct.plano_id
          where ct.cliente_id = clientes.id and ct.fim is null)`,
        valorMensal: sql<
          number | null
        >`(select ct.valor_centavos + ct.usuarios_extras * ct.valor_usuario_extra_centavos
          from contratos ct where ct.cliente_id = clientes.id and ct.fim is null)`,
        /** Checklist da fase atual (onboarding/implantação). */
        checklistTotal: sql<number>`(select count(*)::int from itens_checklist i
          join checklists k on k.id = i.checklist_id
          where k.cliente_id = clientes.id and k.fase::text = clientes.status::text)`,
        checklistFeitos: sql<number>`(select count(i.feito_em)::int from itens_checklist i
          join checklists k on k.id = i.checklist_id
          where k.cliente_id = clientes.id and k.fase::text = clientes.status::text)`,
      })
      .from(clientes)
      .where(onde)
      .orderBy(asc(clientes.empresa))
      .limit(1000),
  );
}

/** Histórico de status do cliente, do mais novo para o mais antigo. */
export async function listarHistorico(usuario: UsuarioLogado, clienteId: string) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: historicoStatus.id,
        statusAnterior: historicoStatus.statusAnterior,
        statusNovo: historicoStatus.statusNovo,
        data: historicoStatus.data,
        motivoTipo: historicoStatus.motivoTipo,
        motivo: historicoStatus.motivo,
      })
      .from(historicoStatus)
      .where(eq(historicoStatus.clienteId, clienteId))
      .orderBy(desc(historicoStatus.data), desc(historicoStatus.criadoEm)),
  );
}
