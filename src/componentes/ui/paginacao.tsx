import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";

/** "1–25 de 48" e botões de página anterior/próxima. */
export function Paginacao({
  pagina,
  porPagina,
  total,
  enderecoDaPagina,
}: {
  pagina: number;
  porPagina: number;
  total: number;
  enderecoDaPagina: (pagina: number) => string;
}) {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina) {
    return <p className="text-sm text-muted-foreground">{rotuloTotal(total)}</p>;
  }
  const inicio = (pagina - 1) * porPagina + 1;
  const fim = Math.min(pagina * porPagina, total);

  return (
    <nav aria-label="Páginas" className="flex items-center gap-3">
      <p className="text-sm text-muted-foreground">
        {inicio}–{fim} de {total}
      </p>
      <BotaoPagina href={pagina > 1 ? enderecoDaPagina(pagina - 1) : null} rotulo="Página anterior">
        <ChevronLeftIcon className="size-4" aria-hidden />
      </BotaoPagina>
      <BotaoPagina
        href={pagina < ultima ? enderecoDaPagina(pagina + 1) : null}
        rotulo="Próxima página"
      >
        <ChevronRightIcon className="size-4" aria-hidden />
      </BotaoPagina>
    </nav>
  );
}

const rotuloTotal = (total: number) =>
  total === 1 ? "1 resultado" : `${total.toLocaleString("pt-BR")} resultados`;

function BotaoPagina({
  href,
  rotulo,
  children,
}: {
  href: string | null;
  rotulo: string;
  children: React.ReactNode;
}) {
  const classes =
    "flex size-8 items-center justify-center rounded-md border border-border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/40";
  if (!href) {
    return (
      <span aria-disabled className={cn(classes, "text-muted-foreground opacity-50")}>
        {children}
        <span className="sr-only">{rotulo}</span>
      </span>
    );
  }
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-label={rotulo}
      className={cn(classes, "hover:bg-muted")}
    >
      {children}
    </Link>
  );
}
