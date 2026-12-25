"use client";

import { useActionState } from "react";

import { Button } from "@/componentes/ui/button";
import { FecharDialogo, useConcluirAoSalvar } from "@/componentes/ui/dialogo";
import type { EstadoFormulario } from "@/lib/formulario";

/** Peças comuns dos formulários que abrem em janela (financeiro e acompanhamento). */

export type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

export function Botoes({
  pendente,
  texto,
  perigo,
}: {
  pendente: boolean;
  texto: string;
  perigo?: boolean;
}) {
  return (
    <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
      <FecharDialogo asChild>
        <Button type="button" variant="ghost" disabled={pendente}>
          Voltar
        </Button>
      </FecharDialogo>
      <Button type="submit" variant={perigo ? "destructive" : "default"} carregando={pendente}>
        {texto}
      </Button>
    </div>
  );
}

export function useFormulario(acao: Acao, aoConcluir: () => void) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  useConcluirAoSalvar(estado, aoConcluir);
  return { estado, enviar, pendente, e: estado.campos ?? {}, v: estado.valores };
}

export const classeItem =
  "flex h-9 cursor-pointer items-center rounded-md px-3 text-sm outline-none select-none data-[highlighted]:bg-muted";
