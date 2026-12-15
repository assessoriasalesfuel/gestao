import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

/** Botões lado a lado para trocar de visão (ex.: "Lista | Quadro", "Contratos | Serviços"). */
export function Alternador({
  rotulo,
  opcoes,
}: {
  rotulo: string;
  opcoes: { texto: string; href: string; Icone: LucideIcon; atual: boolean }[];
}) {
  const muitas = opcoes.length > 2;
  return (
    <nav
      aria-label={rotulo}
      className={cn(
        "flex rounded-lg border border-border bg-muted p-0.5",
        // 3 ou mais opções: no celular ocupam a largura toda, sem ícone, sem quebrar linha.
        muitas && "max-md:w-full",
      )}
    >
      {opcoes.map(({ texto, href, Icone, atual }) => (
        <Link
          key={href}
          href={href}
          aria-current={atual ? "page" : undefined}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 max-md:px-2.5",
            muitas && "max-md:flex-1 max-md:justify-center",
            atual ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icone className={cn("size-4", muitas && "max-md:hidden")} aria-hidden />
          {texto}
        </Link>
      ))}
    </nav>
  );
}
