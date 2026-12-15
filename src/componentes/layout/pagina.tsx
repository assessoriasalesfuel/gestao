import Link from "next/link";
import { ChevronLeftIcon, type LucideIcon } from "lucide-react";

import { Dica } from "@/componentes/ui/dica";

import { Abas } from "./abas";

/**
 * Moldura de toda página: sem faixa com o nome da opção (já está no menu lateral). Os botões
 * da tela ficam na barra das abas ou no alto do conteúdo, à direita.
 */
export async function Pagina({
  titulo,
  voltar,
  aposTitulo,
  acoes,
  abas,
  children,
}: {
  /** Abas abaixo do cabeçalho (seções da mesma opção do menu). */
  abas?: readonly { titulo: string; endereco: string }[];
  titulo: string;
  /** Link "voltar" antes do título (ex.: da ficha para a lista). */
  voltar?: { href: string; rotulo: string };
  /** Algo ao lado do título (ex.: etiqueta de status). */
  aposTitulo?: React.ReactNode;
  acoes?: React.ReactNode;
  children: React.ReactNode;
}) {
  // Com "voltar" (ficha de cliente, checklist…) o título é o próprio conteúdo (ex.: nome do
  // cliente): fica o cabeçalho. Nas opções do menu, o nome já está no menu lateral: sem faixa
  // repetida (Parte 29); o título fica só para leitores de tela.
  if (voltar) {
    return (
      <>
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-8 max-md:h-auto max-md:flex-wrap max-md:justify-start max-md:gap-x-2 max-md:gap-y-2 max-md:px-4 max-md:py-3 max-md:[&_button]:px-2.5">
          <div className="flex min-w-0 items-center gap-3 max-md:contents">
            <Dica texto={voltar.rotulo}>
              <Link
                href={voltar.href}
                aria-label={voltar.rotulo}
                className="-ml-2 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                <ChevronLeftIcon className="size-5" aria-hidden />
              </Link>
            </Dica>
            <h1 className="truncate font-titulo text-2xl font-bold max-md:min-w-0 max-md:flex-1 max-md:basis-[calc(100%-3rem)] max-md:text-xl">
              {titulo}
            </h1>
            {aposTitulo}
          </div>
          <div className="flex shrink-0 items-center gap-3 max-md:ml-auto max-md:gap-2">
            {acoes}
          </div>
        </header>
        {abas ? <Abas abas={abas} /> : null}
        <div className="flex flex-1 flex-col px-8 py-6 max-md:px-4 max-md:py-4">{children}</div>
      </>
    );
  }

  return (
    <>
      <h1 className="sr-only">{titulo}</h1>
      {abas ? <Abas abas={abas} acoes={acoes} /> : null}
      <div className="flex flex-1 flex-col px-8 py-6 max-md:px-4 max-md:py-4">
        {!abas && (acoes || aposTitulo) ? (
          <div className="mb-5 flex items-center justify-end gap-3 max-md:mb-4 max-md:flex-wrap max-md:gap-2">
            {aposTitulo}
            {acoes}
          </div>
        ) : null}
        {children}
      </div>
    </>
  );
}

/** Conteúdo vazio: um ícone e uma linha (página em construção, lista sem resultados…). */
export function ConteudoVazio({
  Icone,
  texto,
  children,
}: {
  Icone: LucideIcon;
  texto: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-secondary">
        <Icone className="size-6 text-texto-3" aria-hidden />
      </span>
      <p className="text-sm text-muted-foreground">{texto}</p>
      {children}
    </div>
  );
}
