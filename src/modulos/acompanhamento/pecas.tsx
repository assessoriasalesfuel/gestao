/** Peças pequenas do acompanhamento (servem no servidor e no navegador). */

export const porcentagem = (feitos: number, total: number) =>
  total ? Math.round((feitos / total) * 100) : 0;

/** Barra da % concluída, com o número ao lado. */
export function BarraProgresso({
  feitos,
  total,
  largura = "w-28",
}: {
  feitos: number;
  total: number;
  largura?: string;
}) {
  const p = porcentagem(feitos, total);
  return (
    <span className="flex items-center gap-2">
      <span
        role="progressbar"
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${p}% concluído`}
        className={`h-2 ${largura} overflow-hidden rounded-full bg-secondary`}
      >
        <span className="block h-full rounded-full bg-primary" style={{ width: `${p}%` }} />
      </span>
      <span className="w-10 text-sm font-medium tabular-nums">{p}%</span>
    </span>
  );
}
