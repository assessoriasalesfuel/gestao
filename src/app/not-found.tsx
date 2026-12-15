import type { Metadata } from "next";
import Link from "next/link";
import { SearchXIcon } from "lucide-react";

import { Logo } from "@/componentes/marca/logo";
import { Button } from "@/componentes/ui/button";

export const metadata: Metadata = { title: "Página não encontrada" };

/** Endereço que não existe no sistema. */
export default function PaginaNaoEncontrada() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-6 text-center">
      <Logo tipo="simbolo" altura={40} />
      <span className="flex size-12 items-center justify-center rounded-full bg-secondary">
        <SearchXIcon className="size-6 text-texto-3" aria-hidden />
      </span>
      <div>
        <h1 className="font-titulo text-2xl font-bold">Página não encontrada</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O endereço pode estar errado ou a página mudou de lugar.
        </p>
      </div>
      <Button asChild>
        <Link href="/">Ir para o Painel</Link>
      </Button>
    </main>
  );
}
