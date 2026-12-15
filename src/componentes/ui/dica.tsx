"use client";

import { InfoIcon } from "lucide-react";
import { Tooltip } from "radix-ui";

/** Liga as dicas no sistema todo (em src/app/layout.tsx). */
export function ProvedorDicas({ children }: { children: React.ReactNode }) {
  return <Tooltip.Provider delayDuration={250}>{children}</Tooltip.Provider>;
}

/**
 * Dica (tooltip): texto curto que aparece ao passar o mouse ou focar pelo teclado. Use só onde
 * ajuda de verdade: botões só com ícone e números técnicos (MRR, LTV, CAC…).
 * `children` precisa ser um elemento que recebe foco (botão, link).
 */
export function Dica({
  texto,
  lado = "top",
  children,
}: {
  texto: React.ReactNode;
  lado?: "top" | "bottom" | "left" | "right";
  children: React.ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={lado}
          sideOffset={6}
          collisionPadding={8}
          className="z-50 max-w-72 rounded-lg bg-foreground px-3 py-2 text-xs leading-snug text-background shadow-cartao data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95"
        >
          {texto}
          <Tooltip.Arrow className="fill-foreground" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** Ícone ⓘ com dica, ao lado de um rótulo (ex.: "LTV ⓘ"). */
export function IconeDica({ texto, rotulo }: { texto: React.ReactNode; rotulo: string }) {
  return (
    <Dica texto={texto}>
      <button
        type="button"
        aria-label={`O que é ${rotulo}`}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <InfoIcon className="size-3.5" aria-hidden />
      </button>
    </Dica>
  );
}
