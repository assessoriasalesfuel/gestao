/** Peças repetidas de A receber e A pagar. */

/** Grade dos números do topo. No celular vira um cartão só, com uma linha por número. */
export const GRADE_NUMEROS =
  "grid grid-cols-3 gap-4 max-md:flex max-md:flex-col max-md:gap-0 max-md:overflow-hidden max-md:rounded-xl max-md:border max-md:border-border max-md:bg-card max-md:shadow-cartao max-md:[&>*]:rounded-none max-md:[&>*]:border-x-0 max-md:[&>*]:border-t-0 max-md:[&>*:last-child]:border-b-0 max-md:[&>*]:shadow-none";

export function Numero({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  valor: string;
  destaque?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl border border-border bg-card px-5 py-3 shadow-cartao max-md:flex-row max-md:items-center max-md:justify-between max-md:gap-3 max-md:rounded-xl max-md:px-4 max-md:py-3">
      <span className="text-xs font-semibold tracking-wide text-texto-3 uppercase">{rotulo}</span>
      <span
        className={`font-titulo text-2xl font-bold tabular-nums max-md:text-lg ${destaque ?? ""}`}
      >
        {valor}
      </span>
    </div>
  );
}
