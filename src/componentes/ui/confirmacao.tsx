"use client";

import { useState, useTransition } from "react";
import { AlertDialog } from "radix-ui";
import { toast } from "sonner";

import { Button } from "./button";
import { Alca, ANIMACAO_FUNDO, ANIMACAO_JANELA, FOLHA_MOVEL } from "./dialogo";

/** Redirecionamento do Next (ex.: depois de excluir) não é erro. */
const ehRedirecionamento = (e: unknown) =>
  typeof e === "object" &&
  e !== null &&
  String((e as { digest?: unknown }).digest ?? "").startsWith("NEXT_REDIRECT");

/**
 * Pede confirmação antes de uma ação irreversível ou perigosa (ex.: excluir).
 * `acao` é uma ação de servidor; o botão mostra "carregando" enquanto ela roda.
 */
export function BotaoComConfirmacao({
  rotulo,
  titulo,
  descricao,
  confirmar,
  acao,
  variante = "destructive",
  className,
  perigosa = true,
}: {
  rotulo: React.ReactNode;
  titulo: string;
  descricao: string;
  confirmar: string;
  acao: () => Promise<unknown>;
  variante?: "destructive" | "outline" | "ghost";
  /** Classes extras do botão (ex.: só ícone no celular). */
  className?: string;
  /** Vermelho no botão de confirmar só quando a ação é perigosa (excluir). */
  perigosa?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();

  return (
    <AlertDialog.Root open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
      <AlertDialog.Trigger asChild>
        <Button variant={variante} className={className}>
          {rotulo}
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={`fixed inset-0 z-50 bg-foreground/40 ${ANIMACAO_FUNDO}`} />
        <AlertDialog.Content
          className={`fixed top-1/2 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-cartao outline-none ${ANIMACAO_JANELA} ${FOLHA_MOVEL}`}
        >
          <Alca />
          <AlertDialog.Title className="font-titulo text-lg font-bold">{titulo}</AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-muted-foreground">
            {descricao}
          </AlertDialog.Description>
          <div className="mt-2 flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>button]:h-11 max-md:[&>button]:w-full">
            <AlertDialog.Cancel asChild>
              <Button variant="ghost" disabled={pendente}>
                Cancelar
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant={perigosa ? "destructive" : "default"}
              carregando={pendente}
              onClick={() =>
                iniciar(async () => {
                  try {
                    await acao();
                    setAberto(false);
                  } catch (e) {
                    if (ehRedirecionamento(e)) throw e;
                    toast.error("Não foi possível concluir. Tente de novo.");
                  }
                })
              }
            >
              {confirmar}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
