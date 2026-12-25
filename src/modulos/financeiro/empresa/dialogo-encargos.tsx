"use client";

import { useActionState, useState } from "react";
import { PencilIcon } from "lucide-react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { Dica } from "@/componentes/ui/dica";
import { ariaDoCampo, Campo } from "@/componentes/ui/campo";
import { Dialogo, FecharDialogo, useConcluirAoSalvar } from "@/componentes/ui/dialogo";
import { Input } from "@/componentes/ui/input";

import { salvarEncargos } from "../acoes";
import { percentual, type ConfigEncargos } from "../encargos";

const AJUDA_MULTA = "Cobrada uma vez, assim que a cobrança atrasa (o comum é 2%).";
const AJUDA_JUROS = "Por mês de atraso, proporcional aos dias (o comum é 1% ao mês).";

function FormularioEncargos({ cfg, aoConcluir }: { cfg: ConfigEncargos; aoConcluir: () => void }) {
  const [estado, enviar, pendente] = useActionState(salvarEncargos, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const e = estado.campos ?? {};
  const v = estado.valores;
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-5">
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
        <Campo id="multa" rotulo="Multa (%)" erro={e.multa} ajuda={AJUDA_MULTA} obrigatorio>
          <Input
            name="multa"
            inputMode="decimal"
            defaultValue={v?.multa ?? percentual(cfg.multa)}
            {...ariaDoCampo("multa", e.multa, AJUDA_MULTA)}
          />
        </Campo>
        <Campo id="juros" rotulo="Juros ao mês (%)" erro={e.juros} ajuda={AJUDA_JUROS} obrigatorio>
          <Input
            name="juros"
            inputMode="decimal"
            defaultValue={v?.juros ?? percentual(cfg.jurosMes)}
            {...ariaDoCampo("juros", e.juros, AJUDA_JUROS)}
          />
        </Campo>
      </div>
      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost">
            Cancelar
          </Button>
        </FecharDialogo>
        <Button type="submit" carregando={pendente}>
          {pendente ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

/** Lápis ao lado de "Multa e juros por atraso" (Minha empresa). */
export function BotaoEncargos({ cfg }: { cfg: ConfigEncargos }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Dica texto="Alterar multa e juros">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setAberto(true)}
          aria-label="Alterar multa e juros por atraso"
        >
          <PencilIcon aria-hidden />
        </Button>
      </Dica>
      <Dialogo
        aberto={aberto}
        aoMudarAberto={setAberto}
        titulo="Multa e juros por atraso"
        descricao="Somados às cobranças atrasadas em A receber (as que vencem a partir de janeiro de 2027)."
      >
        <FormularioEncargos cfg={cfg} aoConcluir={() => setAberto(false)} />
      </Dialogo>
    </>
  );
}
