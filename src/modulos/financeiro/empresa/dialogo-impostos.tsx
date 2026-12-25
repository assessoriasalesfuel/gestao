"use client";

import { useActionState, useState } from "react";
import { PencilIcon } from "lucide-react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { Dica } from "@/componentes/ui/dica";
import { ariaDoCampo, Campo, InputReais } from "@/componentes/ui/campo";
import { Dialogo, FecharDialogo, useConcluirAoSalvar } from "@/componentes/ui/dialogo";
import { Input } from "@/componentes/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/componentes/ui/select";
import { centavosParaCampo } from "@/lib/dinheiro";

import { salvarImpostos } from "../acoes";

export type ConfigImpostos = {
  regime: "mei" | "simples";
  aliquota: number;
  dasCentavos: number;
  limiteCentavos: number;
};

const ROTULO_REGIME = { mei: "MEI", simples: "Simples Nacional" } as const;
const AJUDA_DAS = "Valor do boleto mensal. Muda todo janeiro com o salário mínimo.";
const AJUDA_LIMITE = "Faturamento máximo do MEI no ano.";
const AJUDA_ALIQUOTA =
  "Percentual sobre o que entra no mês (Anexo III, 1ª faixa: 6%). Se você lança o DAS em A pagar, use 0.";

function FormularioImpostos({
  config,
  aoConcluir,
}: {
  config: ConfigImpostos;
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(salvarImpostos, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const e = estado.campos ?? {};
  const v = estado.valores;
  const [regime, setRegime] = useState<string>(v?.regime || config.regime);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-5">
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="regime" rotulo="Regime da empresa" obrigatorio>
        <Select name="regime" value={regime} onValueChange={setRegime}>
          <SelectTrigger className="w-full" {...ariaDoCampo("regime")}>
            <SelectValue>{ROTULO_REGIME[regime as "mei" | "simples"]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="mei">MEI</SelectItem>
            <SelectItem value="simples">Simples Nacional</SelectItem>
          </SelectContent>
        </Select>
      </Campo>
      {regime === "mei" ? (
        <div className="grid grid-cols-2 gap-4">
          <Campo id="das" rotulo="DAS por mês" erro={e.das} ajuda={AJUDA_DAS} obrigatorio>
            <InputReais
              name="das"
              defaultValue={v?.das ?? centavosParaCampo(config.dasCentavos)}
              {...ariaDoCampo("das", e.das, AJUDA_DAS)}
            />
          </Campo>
          <Campo
            id="limite"
            rotulo="Limite por ano"
            erro={e.limite}
            ajuda={AJUDA_LIMITE}
            obrigatorio
          >
            <InputReais
              name="limite"
              defaultValue={v?.limite ?? centavosParaCampo(config.limiteCentavos)}
              {...ariaDoCampo("limite", e.limite, AJUDA_LIMITE)}
            />
          </Campo>
        </div>
      ) : (
        <Campo
          id="aliquota"
          rotulo="Alíquota de impostos (%)"
          erro={e.aliquota}
          ajuda={AJUDA_ALIQUOTA}
          obrigatorio
        >
          <Input
            name="aliquota"
            inputMode="decimal"
            defaultValue={v?.aliquota ?? String(config.aliquota).replace(".", ",")}
            {...ariaDoCampo("aliquota", e.aliquota, AJUDA_ALIQUOTA)}
          />
        </Campo>
      )}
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

/** Lápis ao lado dos impostos (Visão geral): regime, DAS e limite do MEI ou alíquota. */
export function BotaoImpostos({ config }: { config: ConfigImpostos }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Dica texto="Alterar os impostos">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setAberto(true)}
          aria-label="Alterar os impostos"
        >
          <PencilIcon aria-hidden />
        </Button>
      </Dica>
      <Dialogo aberto={aberto} aoMudarAberto={setAberto} titulo="Impostos">
        <FormularioImpostos config={config} aoConcluir={() => setAberto(false)} />
      </Dialogo>
    </>
  );
}
