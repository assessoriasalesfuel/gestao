"use client";

import { TriangleAlertIcon } from "lucide-react";

import { Button } from "@/componentes/ui/button";

/** Erro inesperado numa página do painel. O menu continua disponível. */
export default function ErroNoPainel({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 py-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-negativo/10">
        <TriangleAlertIcon className="size-6 text-negativo-texto" aria-hidden />
      </span>
      <div role="alert">
        <h1 className="font-titulo text-xl font-bold">Algo deu errado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Nada foi perdido. Tente de novo; se continuar, me avise.
        </p>
      </div>
      <Button onClick={reset}>Tentar de novo</Button>
    </div>
  );
}
