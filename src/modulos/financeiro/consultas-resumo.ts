import { sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import type { UsuarioLogado } from "@/lib/dono";

/**
 * Números do Financeiro → Visão geral (Partes 14, 16 e 23). Tudo somado no banco.
 * Caixa = o que entrou e saiu, pelo dia do pagamento. Receita recorrente = pelos contratos de
 * quem paga (sem pausados e prospectos).
 */

type Linha = Record<string, unknown>;
const n = (v: unknown) => Number(v ?? 0);

/** Valor mensal de um contrato (plano + usuários extras). */
const VALOR_CONTRATO = sql.raw(
  "(ct.valor_centavos + ct.usuarios_extras * ct.valor_usuario_extra_centavos)",
);

/** 12 meses terminando no mês escolhido (dia 1 de cada). */
/** Os `quantos` meses que terminam em `inicio` (o 1º dia do último mês). */
const MESES = (inicio: string, quantos = 12) => sql`
  select generate_series(${inicio}::date - ${`${quantos - 1} months`}::interval, ${inicio}::date, interval '1 month')::date as m`;

// ---------------------------------------------------------------------------------------------
// Entradas e saídas mês a mês: o que já foi pago e o que está previsto (Parte 23)
// ---------------------------------------------------------------------------------------------

/**
 * Para cada mês de `de` até `ate` (AAAA-MM):
 * - recebido / pago: o que entrou e saiu de fato, pelo dia do pagamento;
 * - aReceber / aPagar (só do mês de hoje em diante): cobranças e despesas em aberto que vencem no
 *   mês; nos meses seguintes, também os contratos ativos e as despesas fixas que ainda não viraram
 *   cobrança/despesa (o sistema só lança até o mês seguinte).
 */
export async function fluxoPrevisto(usuario: UsuarioLogado, de: string, ate: string, hoje: string) {
  return comUsuario(usuario.id, async (tx) => {
    const { rows } = await tx.execute(sql`
      with meses as (
        select generate_series(${`${de}-01`}::date, ${`${ate}-01`}::date, interval '1 month')::date as m
      ),
      ref as (select date_trunc('month', ${hoje}::date)::date as atual)
      select to_char(meses.m, 'YYYY-MM') as mes,
        (select coalesce(sum(b.valor_pago_centavos), 0) from cobrancas b
          where b.cancelada_em is null and b.pago_em >= meses.m
            and b.pago_em < meses.m + interval '1 month') as recebido,
        (select coalesce(sum(d.valor_pago_centavos), 0) from despesas d
          where d.cancelada_em is null and d.pago_em >= meses.m
            and d.pago_em < meses.m + interval '1 month') as pago,
        case when meses.m < ref.atual then 0 else
          (select coalesce(sum(b.valor_centavos), 0) from cobrancas b
            join clientes c on c.id = b.cliente_id and c.excluido_em is null
            where b.cancelada_em is null and b.pago_em is null
              and b.vencimento >= meses.m and b.vencimento < meses.m + interval '1 month')
          + case when meses.m = ref.atual then 0 else
            (select coalesce(sum(${VALOR_CONTRATO}), 0) from contratos ct
              join clientes c on c.id = ct.cliente_id and c.excluido_em is null
              where date_trunc('month', ct.inicio) <= meses.m
                and (ct.fim is null or ct.fim > meses.m)
                and (c.aviso_previo_fim is null or c.aviso_previo_fim >= meses.m)
                and public.paga_em(c.id, ${hoje}::date)
                and not exists (select 1 from cobrancas b
                  where b.contrato_id = ct.id and b.competencia = meses.m)) end
        end as a_receber,
        case when meses.m < ref.atual then 0 else
          (select coalesce(sum(d.valor_centavos), 0) from despesas d
            where d.cancelada_em is null and d.pago_em is null
              and d.vencimento >= meses.m and d.vencimento < meses.m + interval '1 month')
          + case when meses.m = ref.atual then 0 else
            (select coalesce(sum(r.valor_centavos), 0) from despesas_recorrentes r
              where r.inicio <= meses.m and (r.ultimo_mes is null or r.ultimo_mes >= meses.m)
                and not exists (select 1 from despesas d
                  where d.recorrente_id = r.id and d.competencia = meses.m)) end
        end as a_pagar
      from meses, ref order by meses.m`);
    return (rows as Linha[]).map((l) => ({
      mes: String(l.mes),
      recebido: n(l.recebido),
      aReceber: n(l.a_receber),
      pago: n(l.pago),
      aPagar: n(l.a_pagar),
    }));
  });
}

// ---------------------------------------------------------------------------------------------
// Números do mês escolhido (Parte 24): atraso (hoje), alíquota, custos por categoria e o que
// alimenta permanência média e CAC
// ---------------------------------------------------------------------------------------------

/** Categoria cujas despesas contam como custo de aquisição de clientes (CAC). */
export const CATEGORIA_AQUISICAO = "Anúncios da assessoria";

/**
 * `ref`: o dia usado para "até quando" o cliente ficou (hoje, fim de um mês passado ou dia 1 de um
 * mês futuro). `cacDe`/`cacAte` (AAAA-MM): meses somados no gasto com aquisição.
 */
export async function resumoDoMes(
  usuario: UsuarioLogado,
  /** Período (Parte 29): primeiro e último mês ("AAAA-MM"); um mês só = de igual a ate. */
  periodo: { de: string; ate: string },
  hoje: string,
  ref: string,
  cacDe: string,
  cacAte: string,
) {
  // Despesas fixas: as do último mês do período.
  const inicio = `${periodo.ate}-01`;
  return comUsuario(usuario.id, async (tx) => {
    const consultar = async (q: ReturnType<typeof sql>) => (await tx.execute(q)).rows as Linha[];

    const [b] = await consultar(sql`
      select
        (select coalesce(sum(b.valor_centavos), 0) from cobrancas b
          join clientes c on c.id = b.cliente_id and c.excluido_em is null
          where b.cancelada_em is null and b.pago_em is null and b.vencimento < ${hoje}::date) as atrasado_total,
        (select count(distinct b.cliente_id) from cobrancas b
          join clientes c on c.id = b.cliente_id and c.excluido_em is null
          where b.cancelada_em is null and b.pago_em is null and b.vencimento < ${hoje}::date) as clientes_atraso,
        (select coalesce(sum(r.valor_centavos), 0) from despesas_recorrentes r
          where r.inicio <= ${inicio}::date
            and (r.ultimo_mes is null or r.ultimo_mes >= ${inicio}::date)) as custo_fixo,
        (select aliquota_impostos from configuracao where id = 1) as aliquota,
        (select regime_impostos from configuracao where id = 1) as regime,
        (select das_mei_centavos from configuracao where id = 1) as das,
        (select limite_mei_centavos from configuracao where id = 1) as limite,
        (select coalesce(sum(d.valor_centavos), 0) from despesas d
          join categorias_despesa k on k.id = d.categoria_id and k.nome = ${CATEGORIA_AQUISICAO}
          where d.cancelada_em is null and d.vencimento >= ${`${cacDe}-01`}::date
            and d.vencimento < ${`${cacAte}-01`}::date + interval '1 month') as gasto_aquisicao,
        -- Permanência média (meses) de quem já teve contrato: da entrada até a saída ou até ref.
        (select avg(((coalesce(saida.data, ${ref}::date) - c.data_entrada) / 30.4375)::numeric)
          from clientes c
          left join lateral (select max(h.data) as data from historico_status h
            where h.cliente_id = c.id and h.status_novo = 'cancelado') saida
            on c.status = 'cancelado'
          where c.excluido_em is null and c.data_entrada <= ${ref}::date
            and exists (select 1 from contratos ct where ct.cliente_id = c.id)) as permanencia`);

    // Custos por categoria, do mesmo jeito que as saídas do mês: o que foi pago no mês; do mês
    // de hoje em diante, também o que vence no mês; nos meses seguintes, as fixas não lançadas.
    const categorias = await consultar(sql`
      with meses as (
        select generate_series(${`${periodo.de}-01`}::date, ${`${periodo.ate}-01`}::date,
                               interval '1 month')::date as m
      ),
      ref as (select date_trunc('month', ${hoje}::date)::date as atual)
      select k.nome, sum(x.valor) as total from (
        select d.categoria_id, d.valor_pago_centavos as valor from despesas d, meses
          where d.cancelada_em is null and d.pago_em >= meses.m
            and d.pago_em < meses.m + interval '1 month'
        union all
        select d.categoria_id, d.valor_centavos from despesas d, meses, ref
          where meses.m >= ref.atual and d.cancelada_em is null and d.pago_em is null
            and d.vencimento >= meses.m and d.vencimento < meses.m + interval '1 month'
        union all
        select r.categoria_id, r.valor_centavos from despesas_recorrentes r, meses, ref
          where meses.m > ref.atual and r.inicio <= meses.m
            and (r.ultimo_mes is null or r.ultimo_mes >= meses.m)
            and not exists (select 1 from despesas d
              where d.recorrente_id = r.id and d.competencia = meses.m)
      ) x join categorias_despesa k on k.id = x.categoria_id
      group by k.nome order by total desc, k.nome`);

    return {
      atrasadoTotal: n(b!.atrasado_total),
      clientesAtraso: n(b!.clientes_atraso),
      custoFixo: n(b!.custo_fixo),
      /** Percentual (ex.: 6 = 6%). */
      aliquota: b!.aliquota === null ? 6 : n(b!.aliquota),
      /** Parte 25: MEI (DAS fixo) é o padrão. */
      regime: (b!.regime === "simples" ? "simples" : "mei") as "mei" | "simples",
      dasCentavos: b!.das === null ? 8605 : n(b!.das),
      limiteCentavos: b!.limite === null ? 8100000 : n(b!.limite),
      gastoAquisicao: n(b!.gasto_aquisicao),
      /** Meses, ou null se ninguém teve contrato ainda. */
      permanencia: b!.permanencia === null ? null : n(b!.permanencia),
      categorias: categorias.map((l) => ({ nome: String(l.nome), total: n(l.total) })),
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Receita recorrente (12 meses)
// ---------------------------------------------------------------------------------------------

/**
 * Receita recorrente dos 12 meses até `mes` (ou menos: `quantos`, ex.: 2 no Painel, que só compara
 * com o mês anterior; os meses que faltam voltam zerados).
 */
export async function receitaRecorrente(
  usuario: UsuarioLogado,
  mes: string,
  hoje: string,
  quantos = 12,
) {
  const inicio = `${mes}-01`;
  return comUsuario(usuario.id, async (tx) => {
    // Para cada mês: receita de cada cliente no fim do mês anterior (antes) e no fim do mês
    // (depois; no mês corrente, hoje). Pausar/voltar de pausa não conta como saída/entrada.
    const { rows } = await tx.execute(sql`
      with meses as (${MESES(inicio, quantos)}),
      datas as (
        select m, (m - 1) as d0,
          least((m + interval '1 month - 1 day')::date, ${hoje}::date) as d1 from meses
      ),
      por_cliente as (
        select datas.m, c.id,
          coalesce(public.status_em(c.id, datas.d0) = 'pausado', false) as p0,
          coalesce(public.status_em(c.id, datas.d1) = 'pausado', false) as p1,
          case when public.paga_em(c.id, datas.d0)
            and (c.aviso_previo_fim is null or c.aviso_previo_fim >= datas.d0) then
            coalesce((select sum(${VALOR_CONTRATO}) from contratos ct where ct.cliente_id = c.id
              and ct.inicio <= datas.d0 and (ct.fim is null or ct.fim > datas.d0)), 0) else 0 end as antes,
          case when public.paga_em(c.id, datas.d1)
            and (c.aviso_previo_fim is null or c.aviso_previo_fim >= datas.d1) then
            coalesce((select sum(${VALOR_CONTRATO}) from contratos ct where ct.cliente_id = c.id
              and ct.inicio <= datas.d1 and (ct.fim is null or ct.fim > datas.d1)), 0) else 0 end as depois
        from datas cross join clientes c where c.excluido_em is null
      )
      select to_char(m, 'YYYY-MM') as mes,
        sum(depois) as mrr,
        count(*) filter (where depois > 0) as clientes,
        count(*) filter (where antes > 0) as clientes_inicio,
        count(*) filter (where antes = 0 and depois > 0 and not p0) as novos,
        count(*) filter (where antes > 0 and depois = 0 and not p1) as perdidos
      from por_cliente group by m order by m`);

    // Sem nenhum cliente a consulta não devolve linhas: os 12 meses aparecem zerados.
    const porMes = new Map((rows as Linha[]).map((l) => [String(l.mes), l]));
    const meses = Array.from({ length: 12 }, (_, k) => {
      const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 12 + k, 1));
      const chave = d.toISOString().slice(0, 7);
      const l = porMes.get(chave);
      return {
        mes: chave,
        mrr: n(l?.mrr),
        clientes: n(l?.clientes),
        clientesInicio: n(l?.clientes_inicio),
        novos: n(l?.novos),
        perdidos: n(l?.perdidos),
      };
    });
    const atual = meses[11]!;
    return {
      meses,
      mrr: atual.mrr,
      clientes: atual.clientes,
      ticket: atual.clientes ? atual.mrr / atual.clientes : 0,
      novos: atual.novos,
      perdidos: atual.perdidos,
      /** Clientes perdidos no mês ÷ clientes pagando no começo do mês. */
      churn: atual.clientesInicio ? atual.perdidos / atual.clientesInicio : 0,
    };
  });
}
