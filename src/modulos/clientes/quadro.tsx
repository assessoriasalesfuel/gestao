"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronsLeftRightIcon, ChevronsRightLeftIcon, ClockIcon } from "lucide-react";
import { cn } from "cn";

import { Dica, IconeDica } from "@/componentes/ui/dica";
import { SeletorMovel } from "@/componentes/ui/seletor-movel";

import { INFO_STATUS_CLIENTE, type StatusCliente } from "@/lib/status-cliente";

import { DialogoStatus, type ClienteDoDialogo } from "./dialogo-status";

export type CartaoDoQuadro = {
  id: string;
  empresa: string;
  responsavel: string;
  segmento: string | null;
  status: StatusCliente;
  /** "há 12 dias" no status atual. */
  diasNoStatus: number | null;
  /** "Performance · R$ 1.500/mês" (só quem vê o financeiro). */
  plano?: string;
  /** Checklist da fase (onboarding/implantação). */
  checklist?: { feitos: number; total: number };
  /** Saúde do pós-venda (ativo, pausado, aviso prévio). */
  /** Texto do aviso prévio (ex.: "faltam 8 dias"). */
  aviso?: string;
  avisoVencido?: boolean;
};

const CHAVE_RECOLHIDAS = "sf-kanban-recolhidas";
const PADRAO_RECOLHIDAS: StatusCliente[] = [];
/** Perto da borda (px), a área rola sozinha enquanto se arrasta um cartão. */
const BORDA_ROLAGEM = 80;

const textoDias = (d: number) => (d <= 0 ? "hoje" : d === 1 ? "há 1 dia" : `há ${d} dias`);

/**
 * Jornada dos clientes (quadro): uma coluna por etapa, de "Prestes a começar" a "Aviso prévio", largura fixa e rolagem para os lados. Arrastar um
 * cartão para outra coluna abre a janelinha de mudança de status (data e motivo). Colunas podem
 * ser recolhidas (lembrado neste computador). Clicar no cartão abre a ficha.
 *
 * No celular: seletor único das etapas no topo (com a contagem) e só a etapa escolhida embaixo, na
 * largura toda, como uma lista. Para mudar a etapa, abre-se a ficha (arrastar não existe no toque).
 */
export function Quadro({
  colunas,
  cartoes,
  podeMover,
}: {
  colunas: readonly StatusCliente[];
  cartoes: CartaoDoQuadro[];
  podeMover: boolean;
}) {
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<StatusCliente | null>(null);
  const [recolhidas, setRecolhidas] = useState<StatusCliente[]>(PADRAO_RECOLHIDAS);
  const [alvo, setAlvo] = useState<{ cliente: ClienteDoDialogo; status: StatusCliente } | null>(
    null,
  );
  const area = useRef<HTMLDivElement>(null);
  // Etapa mostrada no celular: a primeira que tem clientes.
  const [etapaMovel, setEtapaMovel] = useState<StatusCliente | undefined>(
    () => colunas.find((s) => cartoes.some((c) => c.status === s)) ?? colunas[0],
  );

  useEffect(() => {
    // No celular as colunas nunca ficam recolhidas (cada uma ocupa quase a tela toda).
    if (window.matchMedia("(max-width: 767px)").matches) return;
    const salvo = localStorage.getItem(CHAVE_RECOLHIDAS);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência lida após montar
    if (salvo) setRecolhidas(JSON.parse(salvo) as StatusCliente[]);
  }, []);

  function alternar(status: StatusCliente) {
    setRecolhidas((atual) => {
      const nova = atual.includes(status) ? atual.filter((s) => s !== status) : [...atual, status];
      localStorage.setItem(CHAVE_RECOLHIDAS, JSON.stringify(nova));
      return nova;
    });
  }

  function soltar(status: StatusCliente) {
    const cartao = cartoes.find((c) => c.id === arrastando);
    setArrastando(null);
    setSobre(null);
    if (!cartao || cartao.status === status) return;
    setAlvo({ cliente: { id: cartao.id, empresa: cartao.empresa, status: cartao.status }, status });
  }

  function rolarPertoDaBorda(x: number) {
    const el = area.current;
    if (!el) return;
    const { left, right } = el.getBoundingClientRect();
    if (x < left + BORDA_ROLAGEM) el.scrollBy({ left: -24 });
    else if (x > right - BORDA_ROLAGEM) el.scrollBy({ left: 24 });
  }

  return (
    <>
      <SeletorMovel
        rotulo="Etapa da jornada"
        valor={etapaMovel ?? ""}
        aoEscolher={(v) => setEtapaMovel(v as StatusCliente)}
        opcoes={colunas.map((status) => {
          const info = INFO_STATUS_CLIENTE[status];
          const qtd = cartoes.filter((c) => c.status === status).length;
          return {
            valor: status,
            texto: info.rotulo,
            extra: (
              <span
                className="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: `var(--status-${info.cor}-fundo)`,
                  color: `var(--status-${info.cor}-texto)`,
                }}
              >
                {qtd}
              </span>
            ),
          };
        })}
      />
      <div
        ref={area}
        onDragOver={(e) => arrastando && rolarPertoDaBorda(e.clientX)}
        className="flex min-h-0 flex-1 items-stretch gap-3 overflow-x-auto pb-3 max-md:block max-md:overflow-visible max-md:pb-0"
      >
        {colunas.map((status) => {
          const info = INFO_STATUS_CLIENTE[status];
          const daColuna = cartoes.filter((c) => c.status === status);
          const recolhida = recolhidas.includes(status);
          const eventos = {
            onDragOver: (e: React.DragEvent) => {
              if (!arrastando) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setSobre(status);
            },
            onDragLeave: (e: React.DragEvent) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setSobre((s) => (s === status ? null : s));
              }
            },
            onDrop: (e: React.DragEvent) => {
              e.preventDefault();
              soltar(status);
            },
          };

          if (recolhida) {
            return (
              <section
                key={status}
                aria-label={`${info.rotulo}: ${daColuna.length} (recolhida)`}
                {...eventos}
                className={cn(
                  "flex w-12 shrink-0 flex-col items-center gap-3 rounded-2xl border border-border bg-muted/70 py-3 transition-colors",
                  sobre === status && "border-primary bg-accent",
                )}
              >
                <Dica texto="Abrir a coluna">
                  <button
                    type="button"
                    onClick={() => alternar(status)}
                    aria-label={`Abrir a coluna ${info.rotulo}`}
                    className="flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
                  >
                    <ChevronsLeftRightIcon className="size-4" aria-hidden />
                  </button>
                </Dica>
                <span className="text-xs font-semibold text-texto-3 tabular-nums">
                  {daColuna.length}
                </span>
                <span className="text-sm font-semibold whitespace-nowrap [writing-mode:vertical-rl]">
                  {info.rotulo}
                </span>
              </section>
            );
          }

          return (
            <section
              key={status}
              aria-label={`${info.rotulo}: ${daColuna.length}`}
              {...eventos}
              className={cn(
                "flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-muted/70 transition-colors max-md:w-full max-md:overflow-visible max-md:rounded-none max-md:border-0 max-md:bg-transparent",
                sobre === status && "border-primary bg-accent ring-2 ring-primary/30",
                status !== etapaMovel && "max-md:hidden",
              )}
            >
              <header
                className="flex items-center gap-2 border-t-4 bg-card/60 px-3 py-2.5 max-md:hidden"
                style={{ borderTopColor: `var(--status-${info.cor}-ponto)` }}
              >
                <h2 className="truncate text-sm font-semibold">{info.rotulo}</h2>
                <IconeDica texto={info.descricao} rotulo={info.rotulo} />
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
                  style={{
                    backgroundColor: `var(--status-${info.cor}-fundo)`,
                    color: `var(--status-${info.cor}-texto)`,
                  }}
                >
                  {daColuna.length}
                </span>
                <Dica texto="Recolher a coluna">
                  <button
                    type="button"
                    onClick={() => alternar(status)}
                    aria-label={`Recolher a coluna ${info.rotulo}`}
                    className="ml-auto flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 max-md:hidden"
                  >
                    <ChevronsRightLeftIcon className="size-4" aria-hidden />
                  </button>
                </Dica>
              </header>
              <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 max-md:overflow-visible max-md:p-0">
                {daColuna.length === 0 ? (
                  <li className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-texto-3">
                    <span className="max-md:hidden">
                      {podeMover ? "Arraste um cliente para cá" : "Nenhum cliente"}
                    </span>
                    <span className="md:hidden">Nenhum cliente nesta etapa</span>
                  </li>
                ) : null}
                {daColuna.map((c) => (
                  <li
                    key={c.id}
                    draggable={podeMover}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", c.id);
                      setArrastando(c.id);
                    }}
                    onDragEnd={() => {
                      setArrastando(null);
                      setSobre(null);
                    }}
                    className={cn(
                      "rounded-xl border border-border bg-card shadow-sm transition hover:border-primary/40 hover:shadow-md",
                      podeMover && "cursor-grab active:cursor-grabbing",
                      arrastando === c.id && "rotate-1 opacity-40",
                    )}
                  >
                    <Cartao c={c} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {alvo ? (
        <DialogoStatus
          cliente={alvo.cliente}
          aberto
          aoMudarAberto={(aberto) => !aberto && setAlvo(null)}
          preenchimento={{ statusNovo: alvo.status }}
        />
      ) : null}
    </>
  );
}

function Cartao({ c }: { c: CartaoDoQuadro }) {
  const p = c.checklist?.total ? Math.round((c.checklist.feitos / c.checklist.total) * 100) : 0;
  return (
    <Link
      href={`/clientes/${c.id}`}
      draggable={false}
      className="flex flex-col gap-2 rounded-xl p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <div className="flex items-start gap-2">
        <span className="line-clamp-2 flex-1 text-sm leading-snug font-semibold">{c.empresa}</span>
      </div>
      <span className="-mt-1 truncate text-xs text-muted-foreground">
        {c.responsavel}
        {c.segmento ? ` · ${c.segmento}` : ""}
      </span>
      {c.plano ? <span className="truncate text-xs font-medium">{c.plano}</span> : null}
      {c.checklist && c.checklist.total > 0 ? (
        <span className="flex items-center gap-2">
          <span
            role="progressbar"
            aria-valuenow={p}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Checklist ${p}% concluído`}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"
          >
            <span className="block h-full rounded-full bg-primary" style={{ width: `${p}%` }} />
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {c.checklist.feitos}/{c.checklist.total}
          </span>
        </span>
      ) : null}
      <span className="flex items-center justify-between gap-2 border-t border-border pt-2 text-xs text-texto-3">
        <span className="flex items-center gap-1">
          <ClockIcon className="size-3.5" aria-hidden />
          {c.diasNoStatus === null ? "—" : textoDias(c.diasNoStatus)}
        </span>
        {c.aviso ? (
          <span
            className={cn(
              "font-semibold",
              c.avisoVencido ? "text-negativo-texto" : "text-[var(--status-aviso-texto)]",
            )}
          >
            {c.aviso}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
