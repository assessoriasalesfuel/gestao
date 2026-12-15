"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { LogOutIcon } from "lucide-react";

import { Logo } from "@/componentes/marca/logo";
import { sair } from "@/lib/acoes-entrada";
import { itemAtivo, MENU_PRINCIPAL, podeVer } from "@/lib/navegacao";
import type { UsuarioLogado } from "@/lib/dono";

/**
 * Menu lateral: sempre visível (sem recolher), logo centralizado no topo e opções grandes.
 */
export function MenuLateral({ papel }: { papel: UsuarioLogado["papel"] }) {
  const atual = usePathname();
  const itens = MENU_PRINCIPAL.flatMap((g) => g.itens).filter((i) => podeVer(i, papel));

  return (
    <aside className="sticky top-0 flex h-dvh w-64 shrink-0 flex-col border-r border-border bg-card max-md:hidden">
      <div className="flex h-24 shrink-0 items-center justify-center">
        <Link
          href="/"
          aria-label="Painel"
          className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <Logo altura={52} />
        </Link>
      </div>

      <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="flex flex-col gap-1.5">
          {itens.map((item) => {
            const ativo = itemAtivo(item.endereco, atual);
            const { Icone } = item;
            return (
              <li key={item.endereco}>
                <Link
                  href={item.endereco}
                  aria-current={ativo ? "page" : undefined}
                  className={cn(
                    "flex h-12 items-center gap-3.5 rounded-xl px-4 text-base font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                    ativo
                      ? "bg-accent font-semibold text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icone className="size-[22px] shrink-0" aria-hidden />
                  <span className="truncate">{item.titulo}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <form action={sair} className="shrink-0 border-t border-border px-3 py-3">
        <button
          type="submit"
          className="flex h-11 w-full items-center gap-3.5 rounded-xl px-4 text-base font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <LogOutIcon className="size-[22px] shrink-0" aria-hidden />
          Sair
        </button>
      </form>
    </aside>
  );
}
