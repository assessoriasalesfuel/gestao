import Link from "next/link";
import { cn } from "cn";

/**
 * Atalhos de período em pílulas (Parte 31, Painel): "Este mês · 3 meses · 6 meses · 12 meses ·
 * Tudo". Cada um é um link com `?janela=`.
 */
export function AtalhosPeriodo({
  opcoes,
  atual,
  endereco,
}: {
  opcoes: readonly { valor: string; rotulo: string }[];
  atual: string;
  endereco: string;
}) {
  return (
    <nav
      aria-label="Período"
      className="flex items-center gap-1 rounded-xl bg-muted p-1 max-md:w-full"
    >
      {opcoes.map((o) => {
        const ativo = o.valor === atual;
        return (
          <Link
            key={o.valor}
            href={`${endereco}?janela=${o.valor}`}
            aria-current={ativo ? "page" : undefined}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 max-md:flex-1 max-md:px-1 max-md:text-center max-md:text-[0.8125rem]",
              ativo
                ? "bg-card text-foreground shadow-cartao"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
