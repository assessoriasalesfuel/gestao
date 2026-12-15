"use client";

import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCwIcon } from "lucide-react";
import { toast } from "sonner";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { ariaDoCampo, Campo, InputComMascara } from "@/componentes/ui/campo";
import { formatarDocumento } from "@/lib/validacao-br";

import { atualizarCnpjAgora, salvarCnpj } from "./acoes-empresa";

/** Campo para informar o CNPJ da assessoria (aparece só enquanto não houver um). */
export function FormularioCnpj() {
  const [estado, enviar, pendente] = useActionState(salvarCnpj, {});
  const erro = estado.campos?.cnpj;
  return (
    <form action={enviar} noValidate className="flex items-end gap-3">
      <Campo id="cnpj" rotulo="CNPJ da assessoria" erro={erro} className="w-64">
        <InputComMascara
          name="cnpj"
          defaultValue={estado.valores?.cnpj}
          formatar={formatarDocumento}
          inputMode="numeric"
          maxLength={18}
          placeholder="00.000.000/0000-00"
          {...ariaDoCampo("cnpj", erro)}
        />
      </Campo>
      <Button type="submit" carregando={pendente}>
        {pendente ? "Consultando…" : "Salvar e consultar"}
      </Button>
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
    </form>
  );
}

/** "Atualizar agora": consulta de novo os dados públicos do CNPJ. */
export function BotaoAtualizarCnpj({ cnpj }: { cnpj: string }) {
  const [pendente, iniciar] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      size="sm"
      carregando={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await atualizarCnpjAgora(cnpj);
          if (r.ok) {
            toast.success("Dados do CNPJ atualizados.");
            router.refresh();
          } else toast.error("A consulta não respondeu. Confira a internet e tente de novo.");
        })
      }
    >
      <RefreshCwIcon aria-hidden />
      Atualizar agora
    </Button>
  );
}
