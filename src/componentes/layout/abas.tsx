"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "cn";

import { SeletorMovel } from "@/componentes/ui/seletor-movel";

/**
 * Barra do topo das opções com abas (ex.: Financeiro → Visão geral, A receber…): as abas à
 * esquerda e os botões da tela à direita (Parte 29: sem a faixa com o nome repetido do menu).
 * No celular: até 3 abas dividem a largura; mais que isso viram um seletor único (nada sai da tela).
 */
export function Abas({
  abas,
  acoes,
}: {
  abas: readonly { titulo: string; endereco: string }[];
  acoes?: React.ReactNode;
}) {
  const atual = usePathname();
  const router = useRouter();
  const ehAtiva = (endereco: string) => atual === endereco || atual.startsWith(`${endereco}/`);
  const comSeletor = abas.length > 3;

  return (
    <div className="flex min-h-14 shrink-0 items-end justify-between gap-4 border-b border-border bg-card px-6 max-md:flex-col max-md:items-stretch max-md:gap-0 max-md:px-0">
      {comSeletor ? (
        <div className="px-4 py-3 md:hidden">
          <SeletorMovel
            rotulo="Seção"
            valor={abas.find((a) => ehAtiva(a.endereco))?.endereco ?? ""}
            aoEscolher={(v) => router.push(v)}
            opcoes={abas.map((a) => ({ valor: a.endereco, texto: a.titulo }))}
          />
        </div>
      ) : null}
      <nav
        aria-label="Seções"
        className={cn("flex gap-1 max-md:px-2", comSeletor && "max-md:hidden")}
      >
        {abas.map((aba) => {
          const ativa = ehAtiva(aba.endereco);
          return (
            <Link
              key={aba.endereco}
              href={aba.endereco}
              aria-current={ativa ? "page" : undefined}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-center text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 max-md:flex-1",
                ativa
                  ? "border-primary text-accent-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {aba.titulo}
            </Link>
          );
        })}
      </nav>
      {acoes ? (
        <div
          className={cn(
            "flex shrink-0 items-center gap-3 self-center max-md:flex-wrap max-md:justify-end max-md:self-stretch max-md:px-4",
            comSeletor ? "max-md:pb-3 max-md:[&>*]:flex-1" : "max-md:order-first max-md:pt-3",
          )}
        >
          {acoes}
        </div>
      ) : null}
    </div>
  );
}
