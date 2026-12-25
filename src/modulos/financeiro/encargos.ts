/**
 * Multa e juros por atraso (22/12/2026). Percentuais em Minha empresa. Contrato, cláusula 10.3: 5% de
 * multa, uma vez só, e 1% de juros ao mês, proporcional aos dias de atraso (1% ÷ 30 por dia). A
 * correção pelo IPCA, também prevista, não é somada (em até 30 dias de atraso, algo como 0,4% do valor).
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

// ---------------------------------------------------------------------------------------------
// DAS do MEI em atraso (22/12/2026), pelas regras da Receita (conferido com o PGMEI):
// - vencimento no fim de semana passa para a segunda-feira;
// - multa de 0,33% por dia de atraso, no máximo 20%;
// - juros: Selic de cada mês entre o vencimento e o pagamento (sem contar os dois) + 1% no mês do
//   pagamento; pago no mesmo mês do vencimento, sem juros.
// ---------------------------------------------------------------------------------------------

/** Selic estimada (% ao mês) quando o Banco Central não responde ou o mês ainda não saiu. */
const SELIC_ESTIMADA = 1;

const mesSeguinte = (mes: string) => {
  const d = new Date(`${mes}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 7);
};

/** Vencimento real: sábado e domingo passam para a segunda-feira. */
function diaUtil(data: string) {
  const d = new Date(`${data}T12:00:00Z`);
  const semana = d.getUTCDay();
  if (semana === 6) d.setUTCDate(d.getUTCDate() + 2);
  if (semana === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export type EncargosDas = Encargos & { selicEstimada: boolean };

export function calcularEncargosDas(
  valorCentavos: number,
  vencimento: string,
  pagamento: string,
  selic: Map<string, number> | null,
): EncargosDas | null {
  const venc = diaUtil(vencimento);
  const dias = Math.round((Date.parse(pagamento) - Date.parse(venc)) / DIA_MS);
  if (dias <= 0 || valorCentavos <= 0) return null;
  const multaCentavos = Math.ceil((valorCentavos * Math.min(20, 0.33 * dias)) / 100);
  let taxa = 0;
  let selicEstimada = false;
  const mesPagamento = pagamento.slice(0, 7);
  if (mesPagamento > venc.slice(0, 7)) {
    for (let m = mesSeguinte(venc.slice(0, 7)); m < mesPagamento; m = mesSeguinte(m)) {
      const s = selic?.get(m);
      if (s === undefined) selicEstimada = true;
      taxa += s ?? SELIC_ESTIMADA;
    }
    taxa += 1;
  }
  const jurosCentavos = Math.round((valorCentavos * taxa) / 100);
  return {
    dias,
    multaCentavos,
    jurosCentavos,
    totalCentavos: valorCentavos + multaCentavos + jurosCentavos,
    selicEstimada,
  };
}
