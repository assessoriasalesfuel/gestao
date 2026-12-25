"use client";

import { useState } from "react";
import { MoreHorizontalIcon, PlusIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { Dica } from "@/componentes/ui/dica";
import { ariaDoCampo, Campo, InputReais } from "@/componentes/ui/campo";
import { Dialogo } from "@/componentes/ui/dialogo";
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
import { formatarData, hojeIso } from "@/lib/formatacao";

import { Botoes, classeItem, useFormulario } from "@/componentes/ui/formulario-janela";
import {
  cancelarDespesa,
  criarDespesa,
  desfazerPagamentoDespesa,
  editarDespesa,
  pagarDespesa,
} from "./acoes-despesas";
import {
  FORMAS_RECEBIMENTO,
  ROTULO_FORMA,
  type FormaRecebimento,
  type SituacaoCobranca,
} from "../opcoes";
import type { EncargosDas } from "../encargos";

export type Categoria = { id: string; nome: string };

export type DespesaDaLinha = {
  id: string;
  descricao: string;
  categoriaId: string;
  categoria: string;
  fornecedor: string | null;
  observacao: string | null;
  vencimento: string;
  valorCentavos: number;
  fixa: boolean;
  situacao: SituacaoCobranca;
  /** DAS do MEI atrasado: multa e juros da Receita, calculados para hoje. */
  encargos?: EncargosDas;
};

/** Lista de categorias para escolher (a atual entra mesmo se estiver desativada). */
export function SeletorCategoria({
  categorias,
  inicial,
  erro,
}: {
  categorias: Categoria[];
  inicial?: Categoria;
  erro?: string;
}) {
  const opcoes =
    inicial && !categorias.some((c) => c.id === inicial.id) ? [inicial, ...categorias] : categorias;
  const [valor, setValor] = useState(inicial?.id ?? "");
  return (
    <Campo id="categoriaId" rotulo="Categoria" erro={erro} obrigatorio>
      <Select name="categoriaId" value={valor} onValueChange={setValor}>
        <SelectTrigger className="w-full" {...ariaDoCampo("categoriaId", erro)}>
          <SelectValue placeholder="Escolha a categoria">
            {opcoes.find((c) => c.id === valor)?.nome}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {opcoes.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Campo>
  );
}

/** Descrição, categoria, fornecedor, valor e observação (iguais na conta e na despesa fixa). */
export function CamposDespesa({
  categorias,
  e,
  v,
  atual,
  meio,
}: {
  categorias: Categoria[];
  e: Partial<Record<string, string>>;
  v?: Record<string, string>;
  atual?: Omit<DespesaDaLinha, "vencimento" | "situacao" | "fixa">;
  /** Campo de data/dia, ao lado do valor. */
  meio: React.ReactNode;
}) {
  const categoriaInicial = v?.categoriaId
    ? (categorias.find((c) => c.id === v.categoriaId) ?? undefined)
    : atual
      ? { id: atual.categoriaId, nome: atual.categoria }
      : undefined;
  return (
    <>
      <Campo id="descricao" rotulo="Descrição" erro={e.descricao} obrigatorio>
        <Input
          name="descricao"
          maxLength={200}
          defaultValue={v?.descricao ?? atual?.descricao ?? ""}
          placeholder="Ex.: CRM, contador, imposto"
          {...ariaDoCampo("descricao", e.descricao)}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <SeletorCategoria categorias={categorias} inicial={categoriaInicial} erro={e.categoriaId} />
        <Campo id="fornecedor" rotulo="Fornecedor" erro={e.fornecedor}>
          <Input
            name="fornecedor"
            maxLength={120}
            defaultValue={v?.fornecedor ?? atual?.fornecedor ?? ""}
            {...ariaDoCampo("fornecedor", e.fornecedor)}
          />
        </Campo>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {meio}
        <Campo id="valor" rotulo="Valor" erro={e.valor} obrigatorio>
          <InputReais
            name="valor"
            defaultValue={v?.valor ?? (atual ? centavosParaCampo(atual.valorCentavos) : "")}
            {...ariaDoCampo("valor", e.valor)}
          />
        </Campo>
      </div>
      <Campo id="observacao" rotulo="Observação" erro={e.observacao}>
        <Textarea
          name="observacao"
          rows={2}
          maxLength={500}
          defaultValue={v?.observacao ?? atual?.observacao ?? ""}
          className="min-h-16 resize-y"
          {...ariaDoCampo("observacao", e.observacao)}
        />
      </Campo>
    </>
  );
}

function FormNova({ categorias, aoConcluir }: { categorias: Categoria[]; aoConcluir: () => void }) {
  const { estado, enviar, pendente, e, v } = useFormulario(criarDespesa, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <CamposDespesa
        categorias={categorias}
        e={e}
        v={v}
        meio={
          <Campo id="vencimento" rotulo="Vencimento" erro={e.vencimento} obrigatorio>
            <Input
              name="vencimento"
              type="date"
              defaultValue={v?.vencimento ?? hojeIso()}
              {...ariaDoCampo("vencimento", e.vencimento)}
            />
          </Campo>
        }
      />
      <label className="flex items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          name="repete"
          defaultChecked={v?.repete === "on"}
          className="size-4 accent-[var(--primary)]"
        />
        Repete todo mês (no mesmo dia)
      </label>
      <Botoes pendente={pendente} texto="Lançar despesa" />
    </form>
  );
}

/** "Nova despesa": única ou fixa. */
export function BotaoNovaDespesa({ categorias }: { categorias: Categoria[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button onClick={() => setAberto(true)}>
        <PlusIcon aria-hidden />
        Nova despesa
      </Button>
      <Dialogo aberto={aberto} aoMudarAberto={setAberto} titulo="Nova despesa">
        <FormNova categorias={categorias} aoConcluir={() => setAberto(false)} />
      </Dialogo>
    </>
  );
}

type Props = { d: DespesaDaLinha; categorias: Categoria[]; aoConcluir: () => void };

function FormPagar({ d, aoConcluir }: Props) {
  const { estado, enviar, pendente, e, v } = useFormulario(pagarDespesa, aoConcluir);
  const [forma, setForma] = useState<string>(v?.forma ?? "pix");
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="despesaId" value={d.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      {d.encargos ? (
        <AvisoFormulario tipo="info">
          DAS com {d.encargos.dias === 1 ? "1 dia" : `${d.encargos.dias} dias`} de atraso:{" "}
          {formatarReais(d.valorCentavos)} + multa {formatarReais(d.encargos.multaCentavos)} + juros{" "}
          {formatarReais(d.encargos.jurosCentavos)} ={" "}
          <strong>{formatarReais(d.encargos.totalCentavos)}</strong> (pagando hoje).
          {d.encargos.selicEstimada
            ? " A Selic de algum mês não saiu ainda: os juros são estimados."
            : " Confira com o valor do PGMEI."}
        </AvisoFormulario>
      ) : null}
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
        <Campo id="valorPago" rotulo="Valor pago" erro={e.valorPago} obrigatorio>
          <InputReais
            name="valorPago"
            defaultValue={
              v?.valorPago ?? centavosParaCampo(d.encargos?.totalCentavos ?? d.valorCentavos)
            }
            {...ariaDoCampo("valorPago", e.valorPago)}
          />
        </Campo>
      </div>
      <Campo id="forma" rotulo="Forma de pagamento" erro={e.forma} obrigatorio>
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
      <Botoes pendente={pendente} texto="Confirmar pagamento" />
    </form>
  );
}

function FormEditar({ d, categorias, aoConcluir }: Props) {
  const { estado, enviar, pendente, e, v } = useFormulario(editarDespesa, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="despesaId" value={d.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      {d.fixa ? (
        <p className="text-sm text-muted-foreground">
          Muda só esta conta. Para mudar todos os meses, use Despesas fixas.
        </p>
      ) : null}
      <CamposDespesa
        categorias={categorias}
        e={e}
        v={v}
        atual={d}
        meio={
          <Campo id="vencimento" rotulo="Vencimento" erro={e.vencimento} obrigatorio>
            <Input
              name="vencimento"
              type="date"
              defaultValue={v?.vencimento ?? d.vencimento}
              {...ariaDoCampo("vencimento", e.vencimento)}
            />
          </Campo>
        }
      />
      <Botoes pendente={pendente} texto="Salvar" />
    </form>
  );
}

function FormCancelar({ d, aoConcluir }: Props) {
  const { estado, enviar, pendente, e, v } = useFormulario(cancelarDespesa, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="despesaId" value={d.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="motivo" rotulo="Motivo" erro={e.motivo} obrigatorio>
        <Textarea
          name="motivo"
          rows={2}
          maxLength={300}
          autoFocus
          defaultValue={v?.motivo ?? ""}
          placeholder="Ex.: lançada por engano, ferramenta cancelada"
          className="min-h-16 resize-y"
          {...ariaDoCampo("motivo", e.motivo)}
        />
      </Campo>
      <Botoes pendente={pendente} texto="Cancelar despesa" perigo />
    </form>
  );
}

function FormDesfazer({ d, aoConcluir }: Props) {
  const { estado, enviar, pendente } = useFormulario(desfazerPagamentoDespesa, aoConcluir);
  return (
    <form action={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="despesaId" value={d.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <p className="text-sm text-muted-foreground">
        A despesa volta a ficar em aberto. Use se o pagamento foi registrado por engano.
      </p>
      <Botoes pendente={pendente} texto="Desfazer pagamento" perigo />
    </form>
  );
}

type Janela = "pagar" | "editar" | "cancelar" | "desfazer" | null;

const TITULOS: Record<Exclude<Janela, null>, string> = {
  pagar: "Registrar pagamento",
  editar: "Editar despesa",
  cancelar: "Cancelar despesa",
  desfazer: "Desfazer pagamento",
};

/** Botões da linha da despesa, conforme a situação. */
export function AcoesLinhaDespesa({
  d,
  categorias,
}: {
  d: DespesaDaLinha;
  categorias: Categoria[];
}) {
  const [janela, setJanela] = useState<Janela>(null);
  const aberta = d.situacao === "a_vencer" || d.situacao === "atrasada";
  const fechar = () => setJanela(null);

  if (d.situacao === "cancelada") return null;
  const props = { d, categorias, aoConcluir: fechar };

  return (
    <div className="flex items-center justify-end gap-1">
      {aberta ? (
        <Button size="sm" onClick={() => setJanela("pagar")}>
          Pagar
        </Button>
      ) : null}
      <DropdownMenu.Root>
        <Dica texto="Mais opções">
          <DropdownMenu.Trigger asChild>
            <Button size="sm" variant="ghost" aria-label={`Mais opções: ${d.descricao}`}>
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
                  Cancelar despesa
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
        descricao={`${d.descricao} · ${formatarReais(d.valorCentavos)} · vence ${formatarData(d.vencimento)}`}
      >
        {janela === "pagar" ? <FormPagar {...props} /> : null}
        {janela === "editar" ? <FormEditar {...props} /> : null}
        {janela === "cancelar" ? <FormCancelar {...props} /> : null}
        {janela === "desfazer" ? <FormDesfazer {...props} /> : null}
      </Dialogo>
    </div>
  );
}
