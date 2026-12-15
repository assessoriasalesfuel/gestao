import Link from "next/link";
import { ArrowDownIcon, ArrowUpIcon, ArrowUpDownIcon } from "lucide-react";
import { cn } from "cn";

/**
 * Tabela padrão do sistema (listas de clientes, cobranças, despesas…). No celular (< 768 px) cada
 * linha vira um cartão com o mesmo desenho em todas as listas:
 *
 *   título ................ direita1 | ações
 *   linha2 (cinza, menor) . direita2 |
 *
 * Listas com botões grandes usam `valor`, `linha2Larga`, `etiquetaBaixo` e `acoesBaixo`.
 *
 * Cada célula diz seu lugar com `NO_CELULAR`; as que sobram ficam ocultas (`oculta`) e, se
 * preciso, aparecem resumidas na linha2 com `<SoCelular>`.
 */

export const NO_CELULAR = {
  titulo: "max-md:col-start-1 max-md:row-start-1 max-md:break-words",
  linha2:
    "max-md:col-start-1 max-md:row-start-2 max-md:truncate max-md:text-xs max-md:text-muted-foreground",
  /** Linha extra, de ponta a ponta (ex.: próximo passo do checklist). */
  linha3:
    "max-md:col-span-3 max-md:row-start-3 max-md:truncate max-md:text-xs max-md:text-muted-foreground",
  direita1: "max-md:col-start-2 max-md:row-start-1 max-md:pl-3 max-md:text-right",
  direita2:
    "max-md:col-start-2 max-md:row-start-2 max-md:justify-self-end max-md:pl-3 max-md:text-right max-md:text-xs",
  acoes: "max-md:col-start-3 max-md:row-span-2 max-md:row-start-1 max-md:pl-1",
  oculta: "max-md:hidden",
  /** Listas com botões (A receber, A pagar): valor no alto, etiqueta e botões na última linha. */
  valor: "max-md:col-span-2 max-md:col-start-2 max-md:row-start-1 max-md:pl-3 max-md:text-right",
  linha2Larga:
    "max-md:col-span-3 max-md:row-start-2 max-md:truncate max-md:text-xs max-md:text-muted-foreground",
  etiquetaBaixo: "max-md:col-start-1 max-md:row-start-3 max-md:mt-1 max-md:justify-self-start",
  acoesBaixo:
    "max-md:col-span-2 max-md:col-start-2 max-md:row-start-3 max-md:mt-1 max-md:justify-self-end",
} as const;

/** Trecho que só aparece no cartão do celular (ex.: data ou cidade resumida na linha2). */
export function SoCelular({ children }: { children: React.ReactNode }) {
  return <span className="md:hidden">{children}</span>;
}

export function Tabela({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-cartao max-md:rounded-xl">
      <table className={cn("w-full border-collapse text-sm max-md:block", className)} {...props} />
    </div>
  );
}

export function TabelaCabecalho(props: React.ComponentProps<"thead">) {
  return <thead className="border-b border-border bg-muted/50 max-md:hidden" {...props} />;
}

export function TabelaCorpo(props: React.ComponentProps<"tbody">) {
  return (
    <tbody
      className="max-md:block [&>tr]:border-border [&>tr:not(:last-child)]:border-b"
      {...props}
    />
  );
}

export function TabelaTitulo({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "h-10 px-4 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-texto-3 uppercase",
        className,
      )}
      {...props}
    />
  );
}

/** Título de coluna que ordena a lista ao ser clicado. */
export function TabelaTituloOrdenavel({
  children,
  href,
  direcao,
  className,
}: {
  children: React.ReactNode;
  href: string;
  /** Ordem atual desta coluna (vazio se a lista não está ordenada por ela). */
  direcao?: "asc" | "desc";
  className?: string;
}) {
  const Icone =
    direcao === "asc" ? ArrowUpIcon : direcao === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
  return (
    <TabelaTitulo
      className={className}
      aria-sort={direcao === "asc" ? "ascending" : direcao === "desc" ? "descending" : undefined}
    >
      <Link
        href={href}
        replace
        scroll={false}
        className="inline-flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        {children}
        <Icone className={cn("size-3.5", !direcao && "opacity-40")} aria-hidden />
      </Link>
    </TabelaTitulo>
  );
}

/** Linha inteira clicável: o link fica na primeira célula e "estica" sobre a linha. */
export function TabelaLinha({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      className={cn(
        "relative transition-colors focus-within:bg-muted/60 hover:bg-muted/60 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:items-center max-md:gap-y-1 max-md:px-4 max-md:py-3",
        className,
      )}
      {...props}
    />
  );
}

export function TabelaCelula({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      className={cn(
        "h-11 px-4 align-middle max-md:h-auto max-md:min-w-0 max-md:px-0 max-md:empty:hidden",
        className,
      )}
      {...props}
    />
  );
}

/** Link principal da linha (abre o item). Ocupa a linha toda para o clique. */
export function TabelaLinkDaLinha({ className, ...props }: React.ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        "font-medium outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline",
        className,
      )}
      {...props}
    />
  );
}
