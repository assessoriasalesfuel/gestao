"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "cn";

import { formatarData } from "@/lib/formatacao";

import { marcarItem } from "./acoes";
import type { Tarefa } from "./consultas";
import { INFO_FASE } from "./opcoes";

/** Grupos da lista de tarefas, pelo prazo. */
const GRUPOS = [
  { chave: "atrasadas", titulo: "Atrasadas", cor: "text-negativo-texto" },
  { chave: "hoje", titulo: "Hoje", cor: "text-accent-foreground" },
  { chave: "semana", titulo: "Próximos 7 dias", cor: "text-texto-3" },
  { chave: "depois", titulo: "Depois", cor: "text-texto-3" },
] as const;

/**
 * Todas as tarefas pendentes dos clientes em onboarding e implantação, numa lista só, separadas
 * por prazo. Marcar a caixa conclui na hora (com data de hoje) e a tarefa sai da lista.
 */
export function ListaTarefas({
  tarefas,
  hoje,
  fimSemana,
  podeGravar,
}: {
  tarefas: Tarefa[];
  hoje: string;
  /** Último dia de "Próximos 7 dias". */
  fimSemana: string;
  podeGravar: boolean;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [visiveis, tirar] = useOptimistic(tarefas, (atual, id: string) =>
    atual.filter((t) => t.id !== id),
  );

  const concluir = (t: Tarefa) =>
    iniciar(async () => {
      tirar(t.id);
      const r = await marcarItem(t.id, true);
      if (r.erro) toast.error(r.erro);
      else
        toast.success("Tarefa concluída.", {
          action: {
            label: "Desfazer",
            onClick: async () => {
              await marcarItem(t.id, false);
              router.refresh();
            },
          },
        });
      router.refresh();
    });

  const grupo = (t: Tarefa) =>
    t.prazo < hoje
      ? "atrasadas"
      : t.prazo === hoje
        ? "hoje"
        : t.prazo <= fimSemana
          ? "semana"
          : "depois";

  return (
    <div className="flex flex-col gap-6 max-md:gap-4">
      {GRUPOS.map((g) => {
        const doGrupo = visiveis.filter((t) => grupo(t) === g.chave);
        if (!doGrupo.length) return null;
        return (
          <section key={g.chave} className="flex flex-col gap-2">
            <h2 className={cn("flex items-center gap-2 text-sm font-semibold", g.cor)}>
              {g.titulo}
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                {doGrupo.length}
              </span>
            </h2>
            <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card shadow-cartao max-md:rounded-xl">
              {doGrupo.map((t) => {
                const info = INFO_FASE[t.fase];
                const id = `tarefa-${t.id}`;
                return (
                  <li
                    key={t.id}
                    className="flex items-center gap-4 px-5 py-3 max-md:items-start max-md:gap-3 max-md:px-4"
                  >
                    <input
                      id={id}
                      type="checkbox"
                      disabled={!podeGravar || pendente}
                      onChange={() => concluir(t)}
                      aria-label={`Concluir: ${t.titulo} (${t.empresa})`}
                      className="size-5 shrink-0 cursor-pointer accent-primary disabled:cursor-default max-md:mt-0.5"
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <label htmlFor={id} className="cursor-pointer text-sm font-medium">
                        {t.titulo}
                      </label>
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <Link
                          href={`${info.endereco}/${t.checklistId}`}
                          className="truncate font-medium text-foreground hover:underline"
                        >
                          {t.empresa}
                        </Link>
                        <span aria-hidden>·</span>
                        <span>{info.rotulo}</span>
                        {t.observacao ? (
                          <>
                            <span aria-hidden>·</span>
                            <span className="truncate">{t.observacao}</span>
                          </>
                        ) : null}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-sm whitespace-nowrap tabular-nums max-md:text-xs",
                        t.prazo < hoje
                          ? "font-semibold text-negativo-texto"
                          : "text-muted-foreground",
                      )}
                    >
                      {t.prazo === hoje ? "Hoje" : formatarData(t.prazo).slice(0, 5)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
