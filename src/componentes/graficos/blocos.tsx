import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "cn";

import { IconeDica } from "@/componentes/ui/dica";

/** Moldura padrão dos painéis com números e gráficos (Painel, Visão geral). */
export function Bloco({
  titulo,
  subtitulo,
  destaque,
  link,
  className,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  /** O resumo do gráfico, em número grande logo abaixo do título (ex.: "+R$ 2.300"). */
  destaque?: { valor: string; detalhe?: string; tom?: "positivo" | "negativo" };
  link?: { href: string; texto: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-cartao max-md:gap-4 max-md:rounded-xl max-md:p-4",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-titulo text-base font-bold">{titulo}</h2>
          {subtitulo ? <p className="text-xs text-texto-3 max-md:hidden">{subtitulo}</p> : null}
          {destaque ? (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span
                className={cn(
                  "font-titulo text-[1.375rem] leading-tight font-bold",
                  destaque.tom === "positivo" && "text-positivo-texto",
                  destaque.tom === "negativo" && "text-negativo-texto",
                )}
              >
                {destaque.valor}
              </span>
              {destaque.detalhe ? (
                <span className="text-xs text-texto-3">{destaque.detalhe}</span>
              ) : null}
            </p>
          ) : null}
        </div>
        {link ? (
          <Link
            href={link.href}
            className="flex shrink-0 items-center gap-1 text-sm font-medium text-accent-foreground hover:underline"
          >
            {link.texto} <ArrowRightIcon className="size-4" aria-hidden />
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

/** Indicador (KPI): rótulo, número e uma linha de contexto. Com `href`, vira link. */
export function Indicador({
  rotulo,
  valor,
  detalhe,
  href,
  tom,
  dica,
}: {
  rotulo: string;
  valor: string;
  detalhe?: React.ReactNode;
  href?: string;
  /** Cor do número: positivo/negativo (texto com contraste). */
  tom?: "positivo" | "negativo";
  /** Explicação curta do cálculo (aparece ao passar o mouse). */
  dica?: string;
}) {
  const classe =
    "flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-card px-6 py-5 shadow-cartao max-md:rounded-xl max-md:px-4 max-md:py-3.5";
  const conteudo = (
    <>
      <span
        className="flex items-center gap-1.5 text-xs leading-tight font-semibold tracking-wide text-texto-3 uppercase max-md:min-h-[2lh] max-md:items-start max-md:text-[0.6875rem] max-md:tracking-normal"
        title={href ? dica : undefined}
      >
        {rotulo}
        {dica && !href ? <IconeDica texto={dica} rotulo={rotulo} /> : null}
      </span>
      <span
        className={cn(
          "font-titulo text-2xl leading-tight font-bold whitespace-nowrap tabular-nums max-md:text-lg max-md:whitespace-normal",
          tom === "positivo" && "text-positivo-texto",
          tom === "negativo" && "text-negativo-texto",
        )}
      >
        {valor}
      </span>
      {detalhe ? (
        <span className="line-clamp-2 text-xs text-muted-foreground">{detalhe}</span>
      ) : null}
    </>
  );
  return href ? (
    <Link
      href={href}
      className={cn(
        classe,
        "transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/40",
      )}
    >
      {conteudo}
    </Link>
  ) : (
    <div className={classe}>{conteudo}</div>
  );
}

const MESES_CURTOS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

/** "2026-11" → "nov" (ou "nov/25" quando `comAno`). */
export function rotuloMes(mes: string, comAno = false): string {
  const [ano, m] = mes.split("-");
  const nome = MESES_CURTOS[Number(m) - 1] ?? mes;
  return comAno ? `${nome}/${ano!.slice(2)}` : nome;
}
