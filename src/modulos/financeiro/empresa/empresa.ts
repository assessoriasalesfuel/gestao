import { and, eq, gte, lt, sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import { configuracao, despesas } from "@/banco/esquema";
import type { UsuarioLogado } from "@/lib/dono";

/**
 * Minha empresa (Parte 26): dados públicos do CNPJ (BrasilAPI, grátis, sem certificado), guardados
 * no banco e consultados de novo no máximo 1 vez por dia. É a única ida à internet do sistema.
 */

const VALIDADE_MS = 20 * 60 * 60 * 1000;

/** Só os campos usados na tela (a resposta da BrasilAPI tem muitos outros). */
export type DadosCnpj = {
  razaoSocial: string;
  nomeFantasia: string;
  situacao: string;
  dataSituacao: string | null;
  abertura: string | null;
  porte: string;
  natureza: string;
  atividade: string;
  codigoAtividade: string;
  municipio: string;
  uf: string;
  mei: boolean;
  meiDesde: string | null;
  meiExcluidoEm: string | null;
  simples: boolean;
  simplesDesde: string | null;
};

const texto = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const data = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 10) : null);

/** 7319002 → "73.19-0-02". */
function formatarCnae(codigo: unknown): string {
  const d = texto(codigo).replace(/\D/g, "").padStart(7, "0");
  return `${d.slice(0, 2)}.${d.slice(2, 4)}-${d.slice(4, 5)}-${d.slice(5, 7)}`;
}

function lerResposta(j: Record<string, unknown>): DadosCnpj {
  return {
    razaoSocial: texto(j.razao_social),
    nomeFantasia: texto(j.nome_fantasia),
    situacao: texto(j.descricao_situacao_cadastral),
    dataSituacao: data(j.data_situacao_cadastral),
    abertura: data(j.data_inicio_atividade),
    porte: texto(j.porte),
    natureza: texto(j.natureza_juridica),
    atividade: texto(j.cnae_fiscal_descricao),
    codigoAtividade: formatarCnae(j.cnae_fiscal),
    municipio: texto(j.municipio),
    uf: texto(j.uf),
    mei: j.opcao_pelo_mei === true,
    meiDesde: data(j.data_opcao_pelo_mei),
    meiExcluidoEm: data(j.data_exclusao_do_mei),
    simples: j.opcao_pelo_simples === true,
    simplesDesde: data(j.data_opcao_pelo_simples),
  };
}

/** Consulta a BrasilAPI. Devolve null se não houver internet ou o CNPJ não existir. */
export async function consultarCnpj(cnpj: string): Promise<DadosCnpj | null> {
  try {
    const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
      // Sem um "User-Agent" a BrasilAPI responde 403 (Forbidden).
      headers: { Accept: "application/json", "User-Agent": "SF-Gestao/1.0" },
    });
    if (!r.ok) return null;
    return lerResposta((await r.json()) as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Grava o CNPJ e o resultado da consulta (quando houver). */
export async function guardarConsulta(
  usuario: UsuarioLogado,
  cnpj: string,
  dados: DadosCnpj | null,
) {
  await comUsuario(usuario.id, (tx) =>
    tx
      .insert(configuracao)
      .values({ id: 1, cnpj, dadosCnpj: dados, cnpjConsultadoEm: dados ? new Date() : null })
      .onConflictDoUpdate({
        target: configuracao.id,
        set: dados
          ? { cnpj, dadosCnpj: dados, cnpjConsultadoEm: new Date() }
          : { cnpj, atualizadoEm: new Date() },
      }),
  );
}

/** Configuração + dados do CNPJ (consulta de novo se a última tiver mais de 20 horas). */
export async function obterEmpresa(usuario: UsuarioLogado) {
  const [config] = await comUsuario(usuario.id, (tx) =>
    tx.select().from(configuracao).where(eq(configuracao.id, 1)),
  );
  let dados = (config?.dadosCnpj ?? null) as DadosCnpj | null;
  let consultadoEm = config?.cnpjConsultadoEm ?? null;
  let falhou = false;
  const vencida = !consultadoEm || Date.now() - consultadoEm.getTime() > VALIDADE_MS;
  if (config?.cnpj && vencida) {
    const novos = await consultarCnpj(config.cnpj);
    if (novos) {
      await guardarConsulta(usuario, config.cnpj, novos);
      dados = novos;
      consultadoEm = new Date();
    } else falhou = true;
  }
  return {
    cnpj: config?.cnpj ?? null,
    dados,
    consultadoEm,
    /** A última tentativa de atualizar não funcionou (sem internet?). */
    falhou,
    regime: (config?.regimeImpostos === "simples" ? "simples" : "mei") as "mei" | "simples",
    aliquota: config ? Number(config.aliquotaImpostos) : 6,
    dasCentavos: config?.dasMeiCentavos ?? 8605,
    limiteCentavos: config?.limiteMeiCentavos ?? 8100000,
    dasRecorrenteId: config?.dasRecorrenteId ?? null,
    encargos: {
      multa: config ? Number(config.multaAtraso) : 5,
      jurosMes: config ? Number(config.jurosMes) : 1,
    },
  };
}

/** Percentuais de multa e juros e a despesa do DAS (sem consultar o CNPJ), para A receber e A pagar. */
export async function obterEncargos(usuario: UsuarioLogado) {
  const [config] = await comUsuario(usuario.id, (tx) =>
    tx
      .select({
        multa: configuracao.multaAtraso,
        juros: configuracao.jurosMes,
        das: configuracao.dasRecorrenteId,
      })
      .from(configuracao)
      .where(eq(configuracao.id, 1)),
  );
  return {
    multa: config ? Number(config.multa) : 5,
    jurosMes: config ? Number(config.juros) : 1,
    /** Despesa fixa "DAS do MEI" (para os encargos da Receita em A pagar). */
    dasRecorrenteId: config?.das ?? null,
  };
}

/** Contas do DAS do MEI no ano (A pagar), por mês de vencimento. */
export async function dasDoAno(usuario: UsuarioLogado, recorrenteId: string, ano: string) {
  return comUsuario(usuario.id, (tx) =>
    tx
      .select({
        id: despesas.id,
        vencimento: despesas.vencimento,
        valor: despesas.valorCentavos,
        pagoEm: despesas.pagoEm,
        canceladaEm: despesas.canceladaEm,
      })
      .from(despesas)
      .where(
        and(
          eq(despesas.recorrenteId, recorrenteId),
          gte(despesas.vencimento, `${ano}-01-01`),
          lt(despesas.vencimento, `${Number(ano) + 1}-01-01`),
        ),
      )
      .orderBy(despesas.vencimento),
  );
}

/** O que entrou (pago pelos clientes) num ano: base da declaração anual do MEI. */
export async function recebidoNoAno(usuario: UsuarioLogado, ano: string) {
  const { rows } = await comUsuario(usuario.id, (tx) =>
    tx.execute(sql`
      select coalesce(sum(valor_pago_centavos), 0)::int as total from cobrancas
      where cancelada_em is null and pago_em >= ${`${ano}-01-01`}::date
        and pago_em < ${`${Number(ano) + 1}-01-01`}::date`),
  );
  return Number((rows[0] as { total: number } | undefined)?.total ?? 0);
}
