"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "lucide-react";
import { Dialog } from "radix-ui";
import { toast } from "sonner";

import type { EstadoFormulario } from "@/lib/formulario";

/** Animação de abrir/fechar das janelas (usada também em confirmacao.tsx). */
export const ANIMACAO_FUNDO =
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0";
export const ANIMACAO_JANELA =
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 max-md:data-[state=open]:zoom-in-100 max-md:data-[state=open]:slide-in-from-bottom max-md:data-[state=closed]:zoom-out-100 max-md:data-[state=closed]:slide-out-to-bottom";

/** No celular a janela vira "bottom sheet": presa embaixo, largura toda, cantos de cima redondos. */
export const FOLHA_MOVEL =
  "max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:max-h-[92dvh] max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-t-3xl max-md:rounded-b-none max-md:border-x-0 max-md:border-b-0 max-md:px-5 max-md:pt-3 max-md:pb-[calc(1.25rem+env(safe-area-inset-bottom))]";

/** Alça cinza no topo da janela, só no celular. */
export function Alca() {
  return (
    <div
      aria-hidden
      className="mx-auto -mb-2 h-1.5 w-10 shrink-0 rounded-full bg-border md:hidden"
    />
  );
}

/**
 * Janelinha padrão (cadastros rápidos, confirmações com campos). Fecha pelo X, por "Cancelar" ou
 * Esc; clique fora NÃO fecha, para não perder o que foi digitado.
 */
export function Dialogo({
  aberto,
  aoMudarAberto,
  titulo,
  descricao,
  largura = "max-w-lg",
  children,
}: {
  aberto: boolean;
  aoMudarAberto: (aberto: boolean) => void;
  titulo: string;
  descricao?: string;
  largura?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={aberto} onOpenChange={aoMudarAberto}>
      <Dialog.Portal>
        <Dialog.Overlay className={`fixed inset-0 z-50 bg-foreground/40 ${ANIMACAO_FUNDO}`} />
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className={`fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-full ${largura} -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-cartao outline-none ${ANIMACAO_JANELA} ${FOLHA_MOVEL}`}
        >
          <Alca />
          <Dialog.Close
            aria-label="Fechar"
            className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 max-md:top-5 max-md:size-10"
          >
            <XIcon className="size-4" aria-hidden />
          </Dialog.Close>
          <div className="pr-8">
            <Dialog.Title className="font-titulo text-xl font-bold">{titulo}</Dialog.Title>
            {descricao ? (
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {descricao}
              </Dialog.Description>
            ) : (
              <Dialog.Description className="sr-only">{titulo}</Dialog.Description>
            )}
          </div>
          {aberto ? children : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Botão "Cancelar" que fecha a janelinha. */
export const FecharDialogo = Dialog.Close;

/** Depois de salvar com sucesso: aviso rápido, fecha a janelinha e atualiza a tela. */
export function useConcluirAoSalvar(estado: EstadoFormulario, aoConcluir: () => void) {
  const router = useRouter();
  useEffect(() => {
    if (!estado.sucesso) return;
    toast.success(estado.sucesso);
    aoConcluir();
    router.refresh();
  }, [estado.sucesso, aoConcluir, router]);
}
