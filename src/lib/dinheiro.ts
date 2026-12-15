/**
 * Valores em reais. No banco tudo é guardado em CENTAVOS (número inteiro): R$ 1.200,50 = 120050.
 */

const formatoReais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatoNumero = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 120050 → "R$ 1.200,50". */
export function formatarReais(centavos: number | null | undefined): string {
  if (centavos === null || centavos === undefined) return "—";
  // Troca o espaço especial (sem quebra) do formato padrão por um espaço comum.
  return formatoReais.format(centavos / 100).replace(/\s/g, " ");
}

/** Enquanto digita: "120050" → "1.200,50" (os dois últimos números são os centavos). */
export function digitarReais(texto: string): string {
  const digitos = texto
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 11);
  if (!digitos) return "";
  return formatoNumero.format(Number(digitos) / 100);
}

/** "1.200,50" → 120050. Vazio → null. */
export function lerReais(texto: string | null | undefined): number | null {
  const digitos = (texto ?? "").replace(/\D/g, "");
  return digitos ? Number(digitos.slice(0, 11)) : null;
}

/** 120050 → "1.200,50" (para preencher um campo). */
export const centavosParaCampo = (centavos: number | null | undefined) =>
  centavos === null || centavos === undefined ? "" : formatoNumero.format(centavos / 100);
