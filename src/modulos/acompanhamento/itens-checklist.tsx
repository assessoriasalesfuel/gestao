"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PencilIcon } from "lucide-react";
import { toast } from "sonner";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Etiqueta } from "@/componentes/marca/etiqueta-status";
import { Button } from "@/componentes/ui/button";
import { Dica } from "@/componentes/ui/dica";
import { ariaDoCampo, Campo } from "@/componentes/ui/campo";
import { Dialogo } from "@/componentes/ui/dialogo";
import { Input } from "@/componentes/ui/input";
import { Textarea } from "@/componentes/ui/textarea";
import { formatarData, hojeIso } from "@/lib/formatacao";
import { Botoes, useFormulario } from "@/modulos/financeiro/acoes-linha-cobranca";

import { marcarItem, salvarItem } from "./acoes";
import type { ItemChecklist } from "./consultas";

/** Itens do checklist: marcar/desmarcar na hora e editar data e observação. */
export function ItensChecklist({
  itens,
  hoje,
  podeGravar,
}: {
  itens: ItemChecklist[];
  hoje: string;
  podeGravar: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [editando, setEditando] = useState<ItemChecklist | null>(null);

  const marcar = (item: ItemChecklist, feito: boolean) =>
    iniciar(async () => {
      const r = await marcarItem(item.id, feito);
      if (r.erro) toast.error(r.erro);
      router.refresh();
    });

  const grupos = [
    { titulo: "A fazer", lista: itens.filter((i) => !i.feitoEm) },
    { titulo: "Feitas", lista: itens.filter((i) => i.feitoEm) },
  ].filter((g) => g.lista.length);

  return (
    <>
      <div className="flex flex-col gap-6 max-md:gap-4">
        {grupos.map((g) => (
          <section key={g.titulo} className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-texto-3">
              {g.titulo}
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                {g.lista.length}
              </span>
            </h2>
            <ol className="flex flex-col rounded-2xl border border-border bg-card shadow-cartao max-md:rounded-xl">
              {g.lista.map((item) => {
                const atrasado = !item.feitoEm && item.prazo < hoje;
                const id = `item-${item.id}`;
                return (
                  <li
                    key={item.id}
                    className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-4 border-b border-border px-5 py-3 last:border-b-0 max-md:grid-cols-[auto_1fr_auto] max-md:gap-x-3 max-md:gap-y-1 max-md:px-4 max-md:py-3"
                  >
                    <input
                      id={id}
                      type="checkbox"
                      checked={!!item.feitoEm}
                      disabled={!podeGravar || pendente}
                      onChange={(e) => marcar(item, e.target.checked)}
                      className="size-5 cursor-pointer accent-primary disabled:cursor-default"
                    />
                    <span className="min-w-0">
                      <label
                        htmlFor={id}
                        className={`cursor-pointer text-sm font-medium ${item.feitoEm ? "text-muted-foreground line-through" : ""}`}
                      >
                        {item.titulo}
                      </label>
                      {item.observacao ? (
                        <span className="block truncate text-sm text-muted-foreground">
                          {item.observacao}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-sm text-muted-foreground tabular-nums max-md:col-start-2 max-md:row-start-2 max-md:text-xs">
                      {item.feitoEm ? (
                        `Feito em ${formatarData(item.feitoEm)}`
                      ) : atrasado ? (
                        <Etiqueta
                          cor="cancelado"
                          rotulo="Atrasado"
                          complemento={formatarData(item.prazo).slice(0, 5)}
                        />
                      ) : (
                        `Até ${formatarData(item.prazo)}`
                      )}
                    </span>
                    {podeGravar ? (
                      <Dica texto="Editar item">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Editar: ${item.titulo}`}
                          onClick={() => setEditando(item)}
                        >
                          <PencilIcon aria-hidden />
                        </Button>
                      </Dica>
                    ) : (
                      <span />
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
      <Dialogo
        aberto={editando !== null}
        aoMudarAberto={(a) => !a && setEditando(null)}
        titulo="Editar item"
        descricao={editando?.titulo}
      >
        {editando ? <FormItem item={editando} aoConcluir={() => setEditando(null)} /> : null}
      </Dialogo>
    </>
  );
}

function FormItem({ item, aoConcluir }: { item: ItemChecklist; aoConcluir: () => void }) {
  const { estado, enviar, pendente, e, v } = useFormulario(salvarItem, aoConcluir);
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="itemId" value={item.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="feitoEm" rotulo="Feito em" erro={e.feitoEm} ajuda="Vazio = ainda não feito.">
        <Input
          name="feitoEm"
          type="date"
          max={hojeIso()}
          defaultValue={v?.feitoEm ?? item.feitoEm ?? ""}
          {...ariaDoCampo("feitoEm", e.feitoEm, "Vazio = ainda não feito.")}
        />
      </Campo>
      <Campo id="observacao" rotulo="Observação" erro={e.observacao}>
        <Textarea
          name="observacao"
          rows={3}
          maxLength={300}
          defaultValue={v?.observacao ?? item.observacao ?? ""}
          {...ariaDoCampo("observacao", e.observacao)}
        />
      </Campo>
      <Botoes pendente={pendente} texto="Salvar" />
    </form>
  );
}
