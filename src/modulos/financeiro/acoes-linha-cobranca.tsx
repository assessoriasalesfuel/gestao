"use client";

import { useActionState, useState } from "react";
import { MoreHorizontalIcon, PlusIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";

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
import { Textarea } from "@/componentes/ui/textarea";
import type { EstadoFormulario } from "@/lib/formulario";
import { centavosParaCampo, formatarReais, lerReais } from "@/lib/dinheiro";

import type { Encargos } from "./encargos";
import { formatarData, hojeIso } from "@/lib/formatacao";

import {
  cancelarCobranca,
  criarCobrancaManual,
  desfazerPagamento,
  editarCobranca,
  receberCobranca,
} from "./acoes-cobrancas";
import {
  FORMAS_RECEBIMENTO,
  ROTULO_FORMA,
  type FormaRecebimento,
  type SituacaoCobranca,
} from "./opcoes";

export type CobrancaDaLinha = {
  id: string;
  empresa: string;
  descricao: string;
  vencimento: string;
  valorCentavos: number;
  situacao: SituacaoCobranca;
  /** Atrasada: multa e juros calculados para hoje (Minha empresa). */
  encargos?: Encargos;
};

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

function FormReceber({ c, aoConcluir }: { c: CobrancaDaLinha; aoConcluir: () => void }) {
  const { estado, enviar, pendente, e, v } = useFormulario(receberCobranca, aoConcluir);
  const [forma, setForma] = useState<string>(v?.forma ?? "pix");
  // Recebeu menos que o total? Aparece a data em que o cliente vai pagar o restante.
  // Atrasada: o valor sugerido já vem com multa e juros (dá para mudar, ex.: perdoar os juros).
  const sugerido = c.encargos?.totalCentavos ?? c.valorCentavos;
  const [recebido, setRecebido] = useState<number | null>(
    lerReais(v?.valorPago ?? centavosParaCampo(sugerido)),
  );
  const falta = recebido !== null && recebido > 0 ? c.valorCentavos - recebido : 0;
  return (
    <form
      key={JSON.stringify(estado)}
      action={enviar}
      noValidate
      className="flex flex-col gap-4"
      onInput={(ev) => {
        const alvo = ev.target as HTMLInputElement;
        if (alvo.name === "valorPago") setRecebido(lerReais(alvo.value));
      }}
    >
      <input type="hidden" name="cobrancaId" value={c.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <div className="grid grid-cols-2 gap-4">
        <Campo id="pagoEm" rotulo="Data do pagamento" erro={e.pagoEm} obrigatorio>
          <Input
            name="pagoEm"
            type="date"
            max={hojeIso()}
            defaultValue={v?.pagoEm ?? hojeIso()}
            {...ariaDoCampo("pagoEm", e.pagoEm)}
          />
        </Campo>
        <Campo
          id="valorPago"
          rotulo="Valor recebido"
          erro={e.valorPago}
          ajuda="Recebeu só uma parte? Digite quanto recebeu: o restante fica em aberto para outro dia."
          obrigatorio
        >
          <InputReais
            name="valorPago"
            defaultValue={v?.valorPago ?? centavosParaCampo(sugerido)}
            {...ariaDoCampo("valorPago", e.valorPago)}
          />
        </Campo>
      </div>
      {c.encargos ? (
        <AvisoFormulario tipo="info">
          {c.encargos.dias === 1 ? "1 dia" : `${c.encargos.dias} dias`} de atraso:{" "}
          {formatarReais(c.valorCentavos)} + multa {formatarReais(c.encargos.multaCentavos)} + juros{" "}
          {formatarReais(c.encargos.jurosCentavos)} ={" "}
          <strong>{formatarReais(c.encargos.totalCentavos)}</strong>. Para perdoar, digite só{" "}
          {formatarReais(c.valorCentavos)}.
        </AvisoFormulario>
      ) : null}
      {falta > 0 ? (
        <Campo
          id="restanteVence"
          rotulo="Restante vence em"
          erro={e.restanteVence}
          ajuda={`Faltam ${formatarReais(falta)}. Combine a data com o cliente.`}
        >
          <Input
            name="restanteVence"
            type="date"
            defaultValue={v?.restanteVence ?? c.vencimento}
            {...ariaDoCampo("restanteVence", e.restanteVence)}
          />
        </Campo>
      ) : null}
      <Campo id="forma" rotulo="Forma de recebimento" erro={e.forma} obrigatorio>
        <Select name="forma" value={forma} onValueChange={setForma}>
          <SelectTrigger className="w-full" {...ariaDoCampo("forma", e.forma)}>
            <SelectValue>{ROTULO_FORMA[forma as FormaRecebimento]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {FORMAS_RECEBIMENTO.map((f) => (
              <SelectItem key={f} value={f}>
                {ROTULO_FORMA[f]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Campo>
      <Botoes pendente={pendente} texto="Confirmar recebimento" />
    </form>
  );
}

function FormEditar({ c, aoConcluir }: { c: CobrancaDaLinha; aoConcluir: () => void }) {
  const { estado, enviar, pendente, e, v } = useFormulario(editarCobranca, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="cobrancaId" value={c.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="descricao" rotulo="Descrição" erro={e.descricao} obrigatorio>
        <Input
          name="descricao"
          maxLength={200}
          defaultValue={v?.descricao ?? c.descricao}
          {...ariaDoCampo("descricao", e.descricao)}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <Campo id="vencimento" rotulo="Vencimento" erro={e.vencimento} obrigatorio>
          <Input
            name="vencimento"
            type="date"
            defaultValue={v?.vencimento ?? c.vencimento}
            {...ariaDoCampo("vencimento", e.vencimento)}
          />
        </Campo>
        <Campo id="valor" rotulo="Valor" erro={e.valor} obrigatorio>
          <InputReais
            name="valor"
            defaultValue={v?.valor ?? centavosParaCampo(c.valorCentavos)}
            {...ariaDoCampo("valor", e.valor)}
          />
        </Campo>
      </div>
      <Botoes pendente={pendente} texto="Salvar" />
    </form>
  );
}

function FormCancelar({ c, aoConcluir }: { c: CobrancaDaLinha; aoConcluir: () => void }) {
  const { estado, enviar, pendente, e, v } = useFormulario(cancelarCobranca, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="cobrancaId" value={c.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="motivo" rotulo="Motivo" erro={e.motivo} obrigatorio>
        <Textarea
          name="motivo"
          rows={2}
          maxLength={300}
          autoFocus
          defaultValue={v?.motivo ?? ""}
          placeholder="Ex.: cobrança lançada por engano"
          className="min-h-16 resize-y"
          {...ariaDoCampo("motivo", e.motivo)}
        />
      </Campo>
      <Botoes pendente={pendente} texto="Cancelar cobrança" perigo />
    </form>
  );
}

function FormDesfazer({ c, aoConcluir }: { c: CobrancaDaLinha; aoConcluir: () => void }) {
  const { estado, enviar, pendente } = useFormulario(desfazerPagamento, aoConcluir);
  return (
    <form action={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="cobrancaId" value={c.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <p className="text-sm text-muted-foreground">
        A cobrança volta a ficar em aberto. Use se o pagamento foi registrado por engano.
      </p>
      <Botoes pendente={pendente} texto="Desfazer pagamento" perigo />
    </form>
  );
}

type Janela = "receber" | "editar" | "cancelar" | "desfazer" | null;

const TITULOS: Record<Exclude<Janela, null>, string> = {
  receber: "Registrar recebimento",
  editar: "Editar cobrança",
  cancelar: "Cancelar cobrança",
  desfazer: "Desfazer pagamento",
};

export const classeItem =
  "flex h-9 cursor-pointer items-center rounded-md px-3 text-sm outline-none select-none data-[highlighted]:bg-muted";

/** Botões da linha da cobrança, conforme a situação. */
export function AcoesLinhaCobranca({ c }: { c: CobrancaDaLinha }) {
  const [janela, setJanela] = useState<Janela>(null);
  const aberta = c.situacao === "a_vencer" || c.situacao === "atrasada";
  const fechar = () => setJanela(null);

  if (c.situacao === "cancelada") return null;

  return (
    <div className="flex items-center justify-end gap-1">
      {aberta ? (
        <Button size="sm" onClick={() => setJanela("receber")}>
          Receber
        </Button>
      ) : null}
      <DropdownMenu.Root>
        <Dica texto="Mais opções">
          <DropdownMenu.Trigger asChild>
            <Button size="sm" variant="ghost" aria-label={`Mais opções: ${c.descricao}`}>
              <MoreHorizontalIcon aria-hidden />
            </Button>
          </DropdownMenu.Trigger>
        </Dica>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            className="z-50 min-w-44 rounded-xl border border-border bg-card p-1 shadow-cartao"
          >
            {aberta ? (
              <>
                <DropdownMenu.Item className={classeItem} onSelect={() => setJanela("editar")}>
                  Editar
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className={`${classeItem} text-negativo-texto`}
                  onSelect={() => setJanela("cancelar")}
                >
                  Cancelar cobrança
                </DropdownMenu.Item>
              </>
            ) : (
              <DropdownMenu.Item className={classeItem} onSelect={() => setJanela("desfazer")}>
                Desfazer pagamento
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Dialogo
        aberto={janela !== null}
        aoMudarAberto={(v) => !v && fechar()}
        titulo={janela ? TITULOS[janela] : ""}
        descricao={`${c.empresa} · ${c.descricao} · ${formatarReais(c.valorCentavos)} · vence ${formatarData(c.vencimento)}`}
      >
        {janela === "receber" ? <FormReceber c={c} aoConcluir={fechar} /> : null}
        {janela === "editar" ? <FormEditar c={c} aoConcluir={fechar} /> : null}
        {janela === "cancelar" ? <FormCancelar c={c} aoConcluir={fechar} /> : null}
        {janela === "desfazer" ? <FormDesfazer c={c} aoConcluir={fechar} /> : null}
      </Dialogo>
    </div>
  );
}

function FormManual({
  clientes,
  aoConcluir,
}: {
  clientes: { id: string; empresa: string }[];
  aoConcluir: () => void;
}) {
  const { estado, enviar, pendente, e, v } = useFormulario(criarCobrancaManual, aoConcluir);
  const [clienteId, setClienteId] = useState<string>(v?.clienteId ?? "");
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="clienteId" rotulo="Cliente" erro={e.clienteId} obrigatorio>
        <Select name="clienteId" value={clienteId} onValueChange={setClienteId}>
          <SelectTrigger className="w-full" {...ariaDoCampo("clienteId", e.clienteId)}>
            <SelectValue placeholder="Escolha o cliente">
              {clientes.find((c) => c.id === clienteId)?.empresa}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {clientes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.empresa}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Campo>
      <Campo id="descricao" rotulo="Descrição" erro={e.descricao} obrigatorio>
        <Input
          name="descricao"
          maxLength={200}
          defaultValue={v?.descricao ?? ""}
          placeholder="Ex.: ajuste de valor de outubro"
          {...ariaDoCampo("descricao", e.descricao)}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <Campo id="vencimento" rotulo="Vencimento" erro={e.vencimento} obrigatorio>
          <Input
            name="vencimento"
            type="date"
            defaultValue={v?.vencimento ?? hojeIso()}
            {...ariaDoCampo("vencimento", e.vencimento)}
          />
        </Campo>
        <Campo id="valor" rotulo="Valor" erro={e.valor} obrigatorio>
          <InputReais
            name="valor"
            defaultValue={v?.valor ?? ""}
            {...ariaDoCampo("valor", e.valor)}
          />
        </Campo>
      </div>
      <Botoes pendente={pendente} texto="Lançar cobrança" />
    </form>
  );
}

/** "Nova cobrança" avulsa (fora dos contratos e vendas). */
export function BotaoNovaCobranca({ clientes }: { clientes: { id: string; empresa: string }[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button onClick={() => setAberto(true)}>
        <PlusIcon aria-hidden />
        Nova cobrança
      </Button>
      <Dialogo aberto={aberto} aoMudarAberto={setAberto} titulo="Nova cobrança avulsa">
        <FormManual clientes={clientes} aoConcluir={() => setAberto(false)} />
      </Dialogo>
    </>
  );
}
