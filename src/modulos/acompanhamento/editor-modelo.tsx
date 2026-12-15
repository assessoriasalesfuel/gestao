"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Etiqueta } from "@/componentes/marca/etiqueta-status";
import { Button } from "@/componentes/ui/button";
import { BotaoComConfirmacao } from "@/componentes/ui/confirmacao";
import { Dica } from "@/componentes/ui/dica";
import { ariaDoCampo, Campo } from "@/componentes/ui/campo";
import { Dialogo } from "@/componentes/ui/dialogo";
import { Input } from "@/componentes/ui/input";
import { Botoes, useFormulario } from "@/modulos/financeiro/acoes-linha-cobranca";

import { alternarItemModelo, excluirItemModelo, moverItemModelo, salvarItemModelo } from "./acoes";
import type { ItemModelo } from "./consultas";
import type { FaseChecklist } from "./opcoes";

type Edicao = { item: ItemModelo | null } | null;

/** Botão "Novo item" (no cabeçalho). */
export function BotaoNovoItem({ fase }: { fase: FaseChecklist }) {
  const [edicao, setEdicao] = useState<Edicao>(null);
  return (
    <>
      <Button size="sm" onClick={() => setEdicao({ item: null })}>
        <PlusIcon aria-hidden /> Novo item
      </Button>
      <JanelaItem fase={fase} edicao={edicao} aoFechar={() => setEdicao(null)} />
    </>
  );
}

/** Itens do modelo: mudar ordem, editar, excluir (e reativar os desativados antigos). */
export function EditorModelo({ fase, itens }: { fase: FaseChecklist; itens: ItemModelo[] }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [edicao, setEdicao] = useState<Edicao>(null);
  const ativos = itens.filter((i) => i.ativo);

  const executar = (tarefa: () => Promise<{ erro?: string }>, sucesso?: string) =>
    iniciar(async () => {
      const r = await tarefa();
      if (r.erro) toast.error(r.erro);
      else if (sucesso) toast.success(sucesso);
      router.refresh();
    });

  return (
    <>
      <ol className="flex flex-col rounded-2xl border border-border bg-card shadow-cartao">
        {itens.map((item) => {
          const posicao = ativos.indexOf(item);
          return (
            <li
              key={item.id}
              className="grid grid-cols-[2rem_1fr_auto_auto] items-center gap-4 border-b border-border px-5 py-2 last:border-b-0 max-md:grid-cols-[1.5rem_1fr_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:px-4 max-md:py-3"
            >
              <span className="text-sm text-texto-3 tabular-nums">
                {item.ativo ? posicao + 1 : ""}
              </span>
              <span
                className={`min-w-0 truncate text-sm font-medium max-md:whitespace-normal ${item.ativo ? "" : "text-muted-foreground"}`}
              >
                {item.titulo}
              </span>
              <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums max-md:text-xs">
                {item.ativo ? (
                  `até o ${item.prazoDias}º dia`
                ) : (
                  <Etiqueta cor="prospecto" rotulo="Desativado" />
                )}
              </span>
              <span className="flex items-center gap-1 max-md:col-span-2 max-md:col-start-2 max-md:justify-end">
                {item.ativo ? (
                  <>
                    <Dica texto="Subir">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Subir: ${item.titulo}`}
                        disabled={pendente || posicao === 0}
                        onClick={() => executar(() => moverItemModelo(fase, item.id, "subir"))}
                      >
                        <ArrowUpIcon aria-hidden />
                      </Button>
                    </Dica>
                    <Dica texto="Descer">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Descer: ${item.titulo}`}
                        disabled={pendente || posicao === ativos.length - 1}
                        onClick={() => executar(() => moverItemModelo(fase, item.id, "descer"))}
                      >
                        <ArrowDownIcon aria-hidden />
                      </Button>
                    </Dica>
                  </>
                ) : null}
                <Dica texto="Editar">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Editar: ${item.titulo}`}
                    onClick={() => setEdicao({ item })}
                  >
                    <PencilIcon aria-hidden />
                  </Button>
                </Dica>
                {item.ativo ? null : (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pendente}
                    onClick={() =>
                      executar(() => alternarItemModelo(item.id, true), "Item reativado.")
                    }
                  >
                    Reativar
                  </Button>
                )}
                <BotaoComConfirmacao
                  variante="ghost"
                  className="size-8 px-0 text-muted-foreground hover:text-negativo-texto"
                  rotulo={
                    <>
                      <Trash2Icon aria-hidden />
                      <span className="sr-only">Excluir: {item.titulo}</span>
                    </>
                  }
                  titulo="Excluir este item?"
                  descricao={`"${item.titulo}" sai do modelo. Os checklists dos clientes que já começaram não mudam.`}
                  confirmar="Excluir item"
                  acao={async () => {
                    const r = await excluirItemModelo(item.id);
                    if (r.erro) toast.error(r.erro);
                    else toast.success("Item excluído.");
                    router.refresh();
                  }}
                />
              </span>
            </li>
          );
        })}
      </ol>
      <JanelaItem fase={fase} edicao={edicao} aoFechar={() => setEdicao(null)} />
    </>
  );
}

function JanelaItem({
  fase,
  edicao,
  aoFechar,
}: {
  fase: FaseChecklist;
  edicao: Edicao;
  aoFechar: () => void;
}) {
  return (
    <Dialogo
      aberto={edicao !== null}
      aoMudarAberto={(a) => !a && aoFechar()}
      titulo={edicao?.item ? "Editar item do modelo" : "Novo item do modelo"}
      descricao="Vale para os próximos clientes. Os checklists já criados não mudam."
    >
      {edicao ? <FormItemModelo fase={fase} item={edicao.item} aoConcluir={aoFechar} /> : null}
    </Dialogo>
  );
}

function FormItemModelo({
  fase,
  item,
  aoConcluir,
}: {
  fase: FaseChecklist;
  item: ItemModelo | null;
  aoConcluir: () => void;
}) {
  const { estado, enviar, pendente, e, v } = useFormulario(salvarItemModelo, aoConcluir);
  const ajuda = "Contados a partir do dia em que o cliente entra na fase.";
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <input type="hidden" name="fase" value={fase} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="titulo" rotulo="Item" erro={e.titulo} obrigatorio>
        <Input
          name="titulo"
          maxLength={120}
          defaultValue={v?.titulo ?? item?.titulo ?? ""}
          {...ariaDoCampo("titulo", e.titulo)}
        />
      </Campo>
      <Campo id="prazoDias" rotulo="Prazo (dias)" erro={e.prazoDias} ajuda={ajuda} obrigatorio>
        <Input
          name="prazoDias"
          type="number"
          min={0}
          max={365}
          className="w-28"
          defaultValue={v?.prazoDias ?? item?.prazoDias ?? 7}
          {...ariaDoCampo("prazoDias", e.prazoDias, ajuda)}
        />
      </Campo>
      <Botoes pendente={pendente} texto="Salvar" />
    </form>
  );
}
