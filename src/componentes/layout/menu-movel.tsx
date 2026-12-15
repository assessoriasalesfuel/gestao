"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOutIcon, RotateCwIcon } from "lucide-react";
import { cn } from "cn";

import { Logo } from "@/componentes/marca/logo";
import { sair } from "@/lib/acoes-entrada";
import { itemAtivo, MENU_PRINCIPAL, podeVer } from "@/lib/navegacao";
import type { UsuarioLogado } from "@/lib/dono";

/**
 * Celular (só abaixo de 768 px): barra do topo com a logo e "Sair", e menu fixo embaixo com as
 * opções principais (no computador continua o menu lateral).
 */
export function BarraTopoMovel() {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur md:hidden">
      <Link
        href="/"
        aria-label="Painel"
        className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <Logo altura={30} />
      </Link>
      <form action={sair}>
        <button
          type="submit"
          aria-label="Sair"
          className="flex size-10 items-center justify-center rounded-xl text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/40 active:bg-muted"
        >
          <LogOutIcon className="size-5" aria-hidden />
        </button>
      </form>
    </header>
  );
}

export function MenuInferior({ papel }: { papel: UsuarioLogado["papel"] }) {
  const atual = usePathname();
  const itens = MENU_PRINCIPAL.flatMap((g) => g.itens).filter((i) => podeVer(i, papel));
  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4">
        {itens.map((item) => {
          const ativo = itemAtivo(item.endereco, atual);
          const { Icone } = item;
          return (
            <li key={item.endereco}>
              <Link
                href={item.endereco}
                aria-current={ativo ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none focus-visible:bg-muted",
                  ativo ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    ativo && "bg-accent",
                  )}
                >
                  <Icone className="size-5" aria-hidden />
                </span>
                <span className="max-w-full truncate px-1">{item.curto ?? item.titulo}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Puxar para atualizar (só no toque): com a tela no topo, arrastar para baixo mais de 70 px e
 * soltar atualiza os dados da página. `alvo` é a área que rola (o <main>).
 */
export function PuxarParaAtualizar({ alvo }: { alvo: string }) {
  const router = useRouter();
  const [puxado, setPuxado] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const inicio = useRef<number | null>(null);
  const LIMITE = 70;

  useEffect(() => {
    const area = document.getElementById(alvo);
    if (!area) return;
    const comecar = (e: TouchEvent) => {
      // Não puxa de dentro de janelas abertas nem com a tela rolada.
      if (area.scrollTop > 0 || document.querySelector("[role=dialog]")) return;
      inicio.current = e.touches[0]?.clientY ?? null;
    };
    const mover = (e: TouchEvent) => {
      if (inicio.current === null) return;
      const d = (e.touches[0]?.clientY ?? 0) - inicio.current;
      if (d <= 0 || area.scrollTop > 0) return setPuxado(0);
      setPuxado(Math.min(d * 0.5, 110));
    };
    const soltar = () => {
      if (inicio.current === null) return;
      inicio.current = null;
      setPuxado((p) => {
        if (p >= LIMITE) {
          setAtualizando(true);
          router.refresh();
          setTimeout(() => setAtualizando(false), 900);
        }
        return 0;
      });
    };
    area.addEventListener("touchstart", comecar, { passive: true });
    area.addEventListener("touchmove", mover, { passive: true });
    area.addEventListener("touchend", soltar);
    return () => {
      area.removeEventListener("touchstart", comecar);
      area.removeEventListener("touchmove", mover);
      area.removeEventListener("touchend", soltar);
    };
  }, [alvo, router]);

  const visivel = atualizando || puxado > 8;
  return (
    <div
      aria-hidden={!atualizando}
      role={atualizando ? "status" : undefined}
      className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center md:hidden"
      style={{
        transform: `translateY(${atualizando ? 12 : puxado - 40}px)`,
        opacity: visivel ? 1 : 0,
        transition: puxado ? "none" : "transform 200ms, opacity 200ms",
      }}
    >
      <span className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-primary shadow-cartao">
        <RotateCwIcon
          className={cn("size-5", atualizando && "animate-spin")}
          style={atualizando ? undefined : { transform: `rotate(${puxado * 3}deg)` }}
          aria-hidden
        />
        {atualizando ? <span className="sr-only">Atualizando…</span> : null}
      </span>
    </div>
  );
}
