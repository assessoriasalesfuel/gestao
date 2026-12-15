import type { UsuarioLogado } from "@/lib/dono";

/**
 * Listas e rótulos do financeiro (servem na tela e no servidor).
 * Não importar nada do banco aqui: este arquivo também vai para o navegador.
 */

export const TIPOS_SERVICO = ["plano", "adicional", "avulso"] as const;
export type TipoServico = (typeof TIPOS_SERVICO)[number];

export const ROTULO_TIPO_SERVICO: Record<TipoServico, string> = {
  plano: "Plano mensal",
  adicional: "Adicional mensal",
  avulso: "Pagamento único",
};

export const OPCOES_TIPO_SERVICO = TIPOS_SERVICO.map((valor) => ({
  valor,
  rotulo: ROTULO_TIPO_SERVICO[valor],
}));

/** Nome do adicional usado como "usuário extra no CRM" no contrato. */
/**
 * Primeiro mês com dados de verdade (dezembro de 2026, pedido do dono na Parte 29). As telas não
 * mostram nada antes dele (Parte 23).
 */
export const INICIO_DOS_DADOS = "2026-12";

/** "2027-01" + 3 → "2027-04" (aceita negativo). */
export function somarMeses(mes: string, k: number): string {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + k, 1));
  return d.toISOString().slice(0, 7);
}

export const NOME_USUARIO_EXTRA = "Usuário extra no CRM";

/** Só o administrador mexe no financeiro (a regra de verdade está no banco, RLS). */
export const podeFinanceiro = (papel: UsuarioLogado["papel"]) => papel === "administrador";

/** Formas de recebimento (aprovadas em 27/11/2026). */
export const FORMAS_RECEBIMENTO = ["pix", "boleto", "cartao", "transferencia", "dinheiro"] as const;
export type FormaRecebimento = (typeof FORMAS_RECEBIMENTO)[number];

export const ROTULO_FORMA: Record<FormaRecebimento, string> = {
  pix: "Pix",
  boleto: "Boleto",
  cartao: "Cartão",
  transferencia: "Transferência",
  dinheiro: "Dinheiro",
};

export const ORIGENS_COBRANCA = ["contrato", "venda", "manual"] as const;
export type OrigemCobranca = (typeof ORIGENS_COBRANCA)[number];

/** Situação calculada da cobrança (não fica gravada: depende da data de hoje). */
export const SITUACOES_COBRANCA = ["a_vencer", "atrasada", "paga", "cancelada"] as const;
export type SituacaoCobranca = (typeof SITUACOES_COBRANCA)[number];

export const INFO_SITUACAO: Record<SituacaoCobranca, { rotulo: string; cor: string }> = {
  a_vencer: { rotulo: "A vencer", cor: "onboarding" },
  atrasada: { rotulo: "Atrasada", cor: "cancelado" },
  paga: { rotulo: "Paga", cor: "ativo" },
  cancelada: { rotulo: "Cancelada", cor: "prospecto" },
};

export function situacaoDaCobranca(
  c: { pagoEm: string | null; canceladaEm: Date | string | null; vencimento: string },
  hoje: string,
): SituacaoCobranca {
  if (c.canceladaEm) return "cancelada";
  if (c.pagoEm) return "paga";
  return c.vencimento < hoje ? "atrasada" : "a_vencer";
}
