"use client";

import { useActionState, useState } from "react";
import { TrendingUpIcon } from "lucide-react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { ariaDoCampo, Campo, InputReais } from "@/componentes/ui/campo";
import { Dialogo, FecharDialogo, useConcluirAoSalvar } from "@/componentes/ui/dialogo";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/componentes/ui/select";
import { centavosParaCampo, formatarReais } from "@/lib/dinheiro";

import { reajustarContrato } from "../acoes";

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2027-01" + "2027-01-09" → "Janeiro de 2027 · vence 09/01/2027". */
const rotulo = (o: { mes: string; vence: string }) => {
  const nome = MESES[Number(o.mes.slice(5, 7)) - 1]!;
  const vence = o.vence.split("-").reverse().join("/");
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${o.mes.slice(0, 4)} · vence ${vence}`;
};

export type OpcaoReajuste = { mes: string; vence: string };

function FormularioReajuste({
  clienteId,
  valorAtual,
  extrasCentavos,
  opcoes,
  aoConcluir,
}: {
  clienteId: string;
  valorAtual: number;
  extrasCentavos: number;
  opcoes: OpcaoReajuste[];
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(reajustarContrato, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const e = estado.campos ?? {};
  const [mes, setMes] = useState(estado.valores?.aPartirDe ?? opcoes[0]?.mes ?? "");
  const escolhida = opcoes.find((o) => o.mes === mes);
  const ajudaMes = "Já vem marcada a próxima mensalidade. As anteriores ficam com o valor antigo.";

  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-5">
      <input type="hidden" name="clienteId" value={clienteId} />
      <input type="hidden" name="aPartirDe" value={mes} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <p className="text-sm text-muted-foreground">
        Valor atual do plano:{" "}
        <strong className="text-foreground">{formatarReais(valorAtual)}</strong>
        {extrasCentavos ? ` (+ ${formatarReais(extrasCentavos)} de usuários extras)` : ""}
      </p>
      <Campo id="valor" rotulo="Novo valor do plano (mês)" erro={e.valor} obrigatorio>
        <InputReais
          name="valor"
          defaultValue={estado.valores?.valor ?? centavosParaCampo(valorAtual)}
          autoFocus
          {...ariaDoCampo("valor", e.valor)}
        />
      </Campo>
      <Campo
        id="aPartirDe"
        rotulo="Vale a partir da mensalidade de"
        erro={e.aPartirDe}
        ajuda={ajudaMes}
        obrigatorio
      >
        <Select value={mes} onValueChange={setMes}>
          <SelectTrigger className="w-full" {...ariaDoCampo("aPartirDe", e.aPartirDe, ajudaMes)}>
            <SelectValue>{escolhida ? rotulo(escolhida) : "Escolha"}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {opcoes.map((o, i) => (
              <SelectItem key={o.mes} value={o.mes}>
                {rotulo(o)}
                {i === 0 ? " (próxima)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Campo>
      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost">
            Cancelar
          </Button>
        </FecharDialogo>
        <Button type="submit" carregando={pendente}>
          {pendente ? "Salvando…" : "Salvar reajuste"}
        </Button>
      </div>
    </form>
  );
}

/** Botão "Reajustar" do bloco Contrato (Parte 30). */
export function BotaoReajuste({
  cliente,
  valorAtual,
  extrasCentavos,
  opcoes,
}: {
  cliente: { id: string; empresa: string };
  valorAtual: number;
  extrasCentavos: number;
  opcoes: OpcaoReajuste[];
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        <TrendingUpIcon aria-hidden />
        Reajustar
      </Button>
      <Dialogo
        aberto={aberto}
        aoMudarAberto={setAberto}
        titulo="Reajustar contrato"
        descricao={cliente.empresa}
      >
        <FormularioReajuste
          clienteId={cliente.id}
          valorAtual={valorAtual}
          extrasCentavos={extrasCentavos}
          opcoes={opcoes}
          aoConcluir={() => setAberto(false)}
        />
      </Dialogo>
    </>
  );
}
