/** Formatos brasileiros para exibir dados. */

/** "2026-11-22" → "22/11/2026". */
export function formatarData(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : "—";
}

/** Data de hoje no fuso de Brasília, no formato "2026-11-22". */
export function hojeIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

const DIA_MS = 86_400_000;
const paraUtc = (iso: string) =>
  Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

/** "2026-11-22" + 30 → "2026-12-22". */
export function somarDias(iso: string, dias: number): string {
  return new Date(paraUtc(iso) + dias * DIA_MS).toISOString().slice(0, 10);
}

/** Dias de `de` até `ate` (negativo se `ate` já passou). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((paraUtc(ate) - paraUtc(de)) / DIA_MS);
}

/** "faltam 8 dias", "falta 1 dia", "termina hoje", "terminou há 3 dias". */
export function textoPrazo(fim: string, hoje = hojeIso()): string {
  const d = diasEntre(hoje, fim);
  if (d > 1) return `faltam ${d} dias`;
  if (d === 1) return "falta 1 dia";
  if (d === 0) return "termina hoje";
  return d === -1 ? "terminou há 1 dia" : `terminou há ${-d} dias`;
}
