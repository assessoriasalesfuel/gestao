"use client";

import { useActionState, useState } from "react";
import { PencilIcon, PlusIcon } from "lucide-react";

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
import { centavosParaCampo } from "@/lib/dinheiro";

import { salvarServico } from "../acoes";
import { OPCOES_TIPO_SERVICO, ROTULO_TIPO_SERVICO, type TipoServico } from "../opcoes";

export type ServicoEditavel = {
  id: string;
  nome: string;
  tipo: TipoServico;
  precoCentavos: number | null;
  aPartirDe: boolean;
  ativo: boolean;
};

const classeMarcar = "size-4 accent-[var(--primary)]";

function FormularioServico({
  servico,
  aoConcluir,
}: {
  servico?: ServicoEditavel;
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(salvarServico, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const v = estado.valores;
  const e = estado.campos ?? {};
  const [tipo, setTipo] = useState<string>(v?.tipo ?? servico?.tipo ?? "avulso");

  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="id" value={servico?.id ?? ""} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="nome" rotulo="Nome" erro={e.nome} obrigatorio>
        <Input
          name="nome"
          maxLength={80}
          defaultValue={v?.nome ?? servico?.nome}
          autoFocus
          {...ariaDoCampo("nome", e.nome)}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <Campo id="tipo" rotulo="Tipo" erro={e.tipo} obrigatorio>
          <Select name="tipo" value={tipo} onValueChange={setTipo}>
            <SelectTrigger className="w-full" {...ariaDoCampo("tipo", e.tipo)}>
              <SelectValue>{ROTULO_TIPO_SERVICO[tipo as TipoServico]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {OPCOES_TIPO_SERVICO.map((o) => (
                <SelectItem key={o.valor} value={o.valor}>
                  {o.rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo id="preco" rotulo="Preço" erro={e.preco} ajuda="Vazio = sob orçamento">
          <InputReais
            name="preco"
            defaultValue={v?.preco ?? centavosParaCampo(servico?.precoCentavos)}
            {...ariaDoCampo("preco", e.preco, "Vazio = sob orçamento")}
          />
        </Campo>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            name="aPartirDe"
            defaultChecked={v ? v.aPartirDe === "on" : (servico?.aPartirDe ?? false)}
            className={classeMarcar}
          />
          O preço é &quot;a partir de&quot; (o valor final é ajustado na venda)
        </label>
        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            name="ativo"
            defaultChecked={v ? v.ativo === "on" : (servico?.ativo ?? true)}
            className={classeMarcar}
          />
          Ativo (aparece nas opções de contrato e venda)
        </label>
      </div>
      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost" disabled={pendente}>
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

/** "Novo serviço" (sem `servico`) ou o lápis de editar (com `servico`). */
export function BotaoServico({ servico }: { servico?: ServicoEditavel }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      {servico ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setAberto(true)}
          aria-label={`Editar ${servico.nome}`}
        >
          <PencilIcon aria-hidden />
          Editar
        </Button>
      ) : (
        <Button onClick={() => setAberto(true)}>
          <PlusIcon aria-hidden />
          Novo serviço
        </Button>
      )}
      <Dialogo
        aberto={aberto}
        aoMudarAberto={setAberto}
        titulo={servico ? `Editar ${servico.nome}` : "Novo serviço"}
      >
        <FormularioServico servico={servico} aoConcluir={() => setAberto(false)} />
      </Dialogo>
    </>
  );
}
