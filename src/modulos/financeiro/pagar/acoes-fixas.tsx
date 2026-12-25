"use client";

import { useState } from "react";
import { MoreHorizontalIcon, PlusIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { Dica } from "@/componentes/ui/dica";
import { ariaDoCampo, Campo } from "@/componentes/ui/campo";
import { Dialogo } from "@/componentes/ui/dialogo";
import { Input } from "@/componentes/ui/input";
import { formatarReais } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/formatacao";

import { Botoes, classeItem, useFormulario } from "@/componentes/ui/formulario-janela";
import {
  alternarCategoria,
  editarRecorrente,
  encerrarRecorrente,
  reativarRecorrente,
  salvarCategoria,
} from "./acoes-despesas";
import { CamposDespesa, type Categoria } from "./acoes-linha-despesa";

export type FixaDaLinha = {
  id: string;
  descricao: string;
  categoriaId: string;
  categoria: string;
  fornecedor: string | null;
  observacao: string | null;
  valorCentavos: number;
  diaVencimento: number;
  inicio: string;
  encerrada: boolean;
};

type Props = { f: FixaDaLinha; categorias: Categoria[]; aoConcluir: () => void };

function FormEditar({ f, categorias, aoConcluir }: Props) {
  const { estado, enviar, pendente, e, v } = useFormulario(editarRecorrente, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="recorrenteId" value={f.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <p className="text-sm text-muted-foreground">
        Vale para as contas em aberto deste mês em diante. As pagas não mudam.
      </p>
      <CamposDespesa
        categorias={categorias}
        e={e}
        v={v}
        atual={f}
        meio={
          <Campo id="diaVencimento" rotulo="Dia do vencimento" erro={e.diaVencimento} obrigatorio>
            <Input
              name="diaVencimento"
              type="number"
              min={1}
              max={28}
              defaultValue={v?.diaVencimento ?? f.diaVencimento}
              {...ariaDoCampo("diaVencimento", e.diaVencimento)}
            />
          </Campo>
        }
      />
      <Botoes pendente={pendente} texto="Salvar" />
    </form>
  );
}

function FormEncerrar({ f, aoConcluir }: Props) {
  const { estado, enviar, pendente, e, v } = useFormulario(encerrarRecorrente, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="recorrenteId" value={f.id} />
      {estado.erro && !e.ultimoMes ? (
        <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario>
      ) : null}
      <Campo id="ultimoMes" rotulo="Última conta em" erro={e.ultimoMes} obrigatorio>
        <Input
          name="ultimoMes"
          type="month"
          min={f.inicio.slice(0, 7)}
          defaultValue={v?.ultimoMes ?? hojeIso().slice(0, 7)}
          {...ariaDoCampo("ultimoMes", e.ultimoMes)}
        />
      </Campo>
      <p className="text-sm text-muted-foreground">
        Depois desse mês não são criadas novas contas; as que já existiam e não foram pagas são
        canceladas. Dá para reativar depois.
      </p>
      <Botoes pendente={pendente} texto="Encerrar" perigo />
    </form>
  );
}

function FormReativar({ f, aoConcluir }: Props) {
  const { estado, enviar, pendente } = useFormulario(reativarRecorrente, aoConcluir);
  return (
    <form action={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="recorrenteId" value={f.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <p className="text-sm text-muted-foreground">
        As contas voltam a ser criadas todo mês. As canceladas pelo encerramento voltam a ficar em
        aberto.
      </p>
      <Botoes pendente={pendente} texto="Reativar" />
    </form>
  );
}

type Janela = "editar" | "encerrar" | "reativar" | null;

const TITULOS: Record<Exclude<Janela, null>, string> = {
  editar: "Editar despesa fixa",
  encerrar: "Encerrar despesa fixa",
  reativar: "Reativar despesa fixa",
};

/** Menu da linha da despesa fixa. */
export function AcoesFixa({ f, categorias }: { f: FixaDaLinha; categorias: Categoria[] }) {
  const [janela, setJanela] = useState<Janela>(null);
  const fechar = () => setJanela(null);
  const props = { f, categorias, aoConcluir: fechar };
  return (
    <div className="flex justify-end">
      <DropdownMenu.Root>
        <Dica texto="Mais opções">
          <DropdownMenu.Trigger asChild>
            <Button size="sm" variant="ghost" aria-label={`Mais opções: ${f.descricao}`}>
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
            {f.encerrada ? (
              <DropdownMenu.Item className={classeItem} onSelect={() => setJanela("reativar")}>
                Reativar
              </DropdownMenu.Item>
            ) : (
              <>
                <DropdownMenu.Item className={classeItem} onSelect={() => setJanela("editar")}>
                  Editar
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className={`${classeItem} text-negativo-texto`}
                  onSelect={() => setJanela("encerrar")}
                >
                  Encerrar
                </DropdownMenu.Item>
              </>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Dialogo
        aberto={janela !== null}
        aoMudarAberto={(v) => !v && fechar()}
        titulo={janela ? TITULOS[janela] : ""}
        descricao={`${f.descricao} · ${formatarReais(f.valorCentavos)} · todo dia ${f.diaVencimento}`}
      >
        {janela === "editar" ? <FormEditar {...props} /> : null}
        {janela === "encerrar" ? <FormEncerrar {...props} /> : null}
        {janela === "reativar" ? <FormReativar {...props} /> : null}
      </Dialogo>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Categorias
// ---------------------------------------------------------------------------------------------

function FormCategoria({ c, aoConcluir }: { c?: Categoria; aoConcluir: () => void }) {
  const { estado, enviar, pendente, e, v } = useFormulario(salvarCategoria, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="nome" rotulo="Nome" erro={e.nome} obrigatorio>
        <Input
          name="nome"
          maxLength={60}
          autoFocus
          defaultValue={v?.nome ?? c?.nome ?? ""}
          {...ariaDoCampo("nome", e.nome)}
        />
      </Campo>
      <Botoes pendente={pendente} texto={c ? "Salvar" : "Criar categoria"} />
    </form>
  );
}

/** Fica montado na linha: precisa de uma função fixa (senão o aviso se repetiria a cada tela). */
const nada = () => {};

function BotaoAlternar({ id, ativa }: { id: string; ativa: boolean }) {
  const { estado, enviar, pendente } = useFormulario(alternarCategoria, nada);
  return (
    <form action={enviar} title={estado.erro}>
      <input type="hidden" name="id" value={id} />
      <Button size="sm" variant="ghost" type="submit" carregando={pendente}>
        {ativa ? "Desativar" : "Ativar"}
      </Button>
    </form>
  );
}

/** "Nova categoria" (sem `c`) ou o menu da linha (renomear, ativar/desativar). */
export function AcoesCategoria({ c, ativa }: { c?: Categoria; ativa?: boolean }) {
  const [janela, setJanela] = useState<"nome" | "alternar" | null>(null);
  const fechar = () => setJanela(null);

  const dialogo = (
    <Dialogo
      aberto={janela === "nome"}
      aoMudarAberto={(v) => !v && fechar()}
      titulo={c ? "Renomear categoria" : "Nova categoria"}
    >
      <FormCategoria c={c} aoConcluir={fechar} />
    </Dialogo>
  );

  if (!c) {
    return (
      <>
        <Button onClick={() => setJanela("nome")}>
          <PlusIcon aria-hidden />
          Nova categoria
        </Button>
        {dialogo}
      </>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Button size="sm" variant="ghost" onClick={() => setJanela("nome")}>
        Renomear
      </Button>
      <BotaoAlternar id={c.id} ativa={Boolean(ativa)} />
      {dialogo}
    </div>
  );
}
