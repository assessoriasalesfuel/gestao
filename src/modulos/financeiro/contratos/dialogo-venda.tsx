"use client";

import { useActionState, useState } from "react";
import { PlusIcon } from "lucide-react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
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
import { Textarea } from "@/componentes/ui/textarea";
import { centavosParaCampo, formatarReais } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/formatacao";

import { cancelarVenda, registrarVenda } from "../acoes";

export type AvulsoDaLista = {
  id: string;
  nome: string;
  precoCentavos: number | null;
  aPartirDe: boolean;
};

const textoPreco = (s: AvulsoDaLista) =>
  s.precoCentavos === null
    ? "sob orçamento"
    : `${s.aPartirDe ? "a partir de " : ""}${formatarReais(s.precoCentavos)}`;

function FormularioVenda({
  clienteId,
  avulsos,
  aoConcluir,
}: {
  clienteId: string;
  avulsos: AvulsoDaLista[];
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(registrarVenda, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const v = estado.valores;
  const e = estado.campos ?? {};
  const [servicoId, setServicoId] = useState<string>(v?.servicoId ?? "");
  const servico = avulsos.find((s) => s.id === servicoId);

  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="clienteId" value={clienteId} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="servicoId" rotulo="Serviço" erro={e.servicoId} obrigatorio>
        <Select name="servicoId" value={servicoId} onValueChange={setServicoId}>
          <SelectTrigger className="w-full" {...ariaDoCampo("servicoId", e.servicoId)}>
            <SelectValue placeholder="Escolha o serviço">{servico?.nome}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {avulsos.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.nome} · {textoPreco(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Campo>
      <div className="grid grid-cols-3 gap-4 max-md:grid-cols-1">
        <Campo
          id="valor"
          rotulo="Valor total"
          erro={e.valor}
          ajuda={servico ? `Tabela: ${textoPreco(servico)}` : undefined}
          obrigatorio
        >
          <InputReais
            key={servicoId}
            name="valor"
            defaultValue={v?.valor ?? centavosParaCampo(servico?.precoCentavos)}
            {...ariaDoCampo("valor", e.valor)}
          />
        </Campo>
        <Campo
          id="parcelas"
          rotulo="Parcelas"
          erro={e.parcelas}
          ajuda="1 = à vista; as demais vencem uma por mês"
          obrigatorio
        >
          <Input
            name="parcelas"
            type="number"
            min={1}
            max={24}
            defaultValue={v?.parcelas ?? "1"}
            {...ariaDoCampo("parcelas", e.parcelas)}
          />
        </Campo>
        <Campo id="data" rotulo="1º vencimento" erro={e.data} obrigatorio>
          <Input
            name="data"
            type="date"
            max={hojeIso()}
            defaultValue={v?.data ?? hojeIso()}
            {...ariaDoCampo("data", e.data)}
          />
        </Campo>
      </div>
      <Campo id="observacao" rotulo="Observação" erro={e.observacao}>
        <Textarea
          name="observacao"
          rows={2}
          maxLength={500}
          defaultValue={v?.observacao ?? ""}
          placeholder="Ex.: site institucional com 5 páginas"
          className="min-h-16 resize-y"
          {...ariaDoCampo("observacao", e.observacao)}
        />
      </Campo>
      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost" disabled={pendente}>
            Cancelar
          </Button>
        </FecharDialogo>
        <Button type="submit" carregando={pendente}>
          {pendente ? "Salvando…" : "Registrar venda"}
        </Button>
      </div>
    </form>
  );
}

export function BotaoRegistrarVenda({
  cliente,
  avulsos,
}: {
  cliente: { id: string; empresa: string };
  avulsos: AvulsoDaLista[];
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        <PlusIcon aria-hidden />
        Registrar venda
      </Button>
      <Dialogo
        aberto={aberto}
        aoMudarAberto={setAberto}
        titulo="Registrar venda avulsa"
        descricao={cliente.empresa}
      >
        <FormularioVenda
          clienteId={cliente.id}
          avulsos={avulsos}
          aoConcluir={() => setAberto(false)}
        />
      </Dialogo>
    </>
  );
}

function FormularioCancelarVenda({
  vendaId,
  aoConcluir,
}: {
  vendaId: string;
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(cancelarVenda, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const e = estado.campos ?? {};
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="vendaId" value={vendaId} />
      <Campo id="motivo" rotulo="Motivo" erro={e.motivo} obrigatorio>
        <Textarea
          name="motivo"
          rows={2}
          maxLength={300}
          defaultValue={estado.valores?.motivo ?? ""}
          placeholder="Ex.: registrada por engano"
          className="min-h-16 resize-y"
          autoFocus
          {...ariaDoCampo("motivo", e.motivo)}
        />
      </Campo>
      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost" disabled={pendente}>
            Voltar
          </Button>
        </FecharDialogo>
        <Button type="submit" variant="destructive" carregando={pendente}>
          Cancelar venda
        </Button>
      </div>
    </form>
  );
}

export function BotaoCancelarVenda({ vendaId, servico }: { vendaId: string; servico: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setAberto(true)}>
        Cancelar
      </Button>
      <Dialogo
        aberto={aberto}
        aoMudarAberto={setAberto}
        titulo={`Cancelar venda: ${servico}`}
        descricao="A venda fica guardada, marcada como cancelada, com o motivo."
      >
        <FormularioCancelarVenda vendaId={vendaId} aoConcluir={() => setAberto(false)} />
      </Dialogo>
    </>
  );
}
