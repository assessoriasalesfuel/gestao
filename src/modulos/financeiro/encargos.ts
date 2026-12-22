/**
 * Multa e juros por atraso (22/12/2026). Percentuais em Minha empresa (padrão de mercado: 2% de
 * multa, uma vez só, e 1% de juros ao mês, proporcional aos dias de atraso: 1% ÷ 30 por dia).
 * Calculado na hora, sobre o valor da cobrança; nada é gravado até o pagamento.
 */

export type ConfigEncargos = { multa: number; jurosMes: number };

export type Encargos = {
  dias: number;
  multaCentavos: number;
  jurosCentavos: number;
  /** Valor da cobrança + multa + juros. */
  totalCentavos: number;
};

const DIA_MS = 86_400_000;

/** Multa e juros só valem para cobranças que vencem a partir desta data (dono, 22/12/2026). */
export const ENCARGOS_DESDE = "2027-01-01";

/** Encargos de uma cobrança em aberto vencida em `vencimento`, calculados para `hoje`. */
export function calcularEncargos(
  valorCentavos: number,
  vencimento: string,
  hoje: string,
  cfg: ConfigEncargos,
): Encargos | null {
  const dias = Math.round((Date.parse(hoje) - Date.parse(vencimento)) / DIA_MS);
  if (dias <= 0 || valorCentavos <= 0 || vencimento < ENCARGOS_DESDE) return null;
  const multaCentavos = Math.round((valorCentavos * cfg.multa) / 100);
  const jurosCentavos = Math.round((valorCentavos * cfg.jurosMes * dias) / 100 / 30);
  if (!multaCentavos && !jurosCentavos) return null;
  return {
    dias,
    multaCentavos,
    jurosCentavos,
    totalCentavos: valorCentavos + multaCentavos + jurosCentavos,
  };
}

/** "2" → "2", 1.5 → "1,5" (para mostrar percentuais). */
export const percentual = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
