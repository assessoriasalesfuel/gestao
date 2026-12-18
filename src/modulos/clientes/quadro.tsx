"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ClockIcon } from "lucide-react";
import { cn } from "cn";

import { IconeDica } from "@/componentes/ui/dica";
import { SeletorMovel } from "@/componentes/ui/seletor-movel";

import { formatarReais } from "@/lib/dinheiro";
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
  /** Nome do plano (ex.: "Scale"); só quem vê o financeiro. */
  plano?: string;
  /** Mensalidade em centavos (soma no topo da coluna). */
  valorMensal?: number;
  /** Checklist da fase (onboarding/implantação). */
  checklist?: { feitos: number; total: number };
  /** Texto do aviso prévio (ex.: "faltam 8 dias"). */
  aviso?: string;
  avisoVencido?: boolean;
};

/** Perto da borda (px), a área rola sozinha enquanto se arrasta um cartão. */
const BORDA_ROLAGEM = 80;

const textoDias = (d: number) => (d <= 0 ? "hoje" : d === 1 ? "há 1 dia" : `há ${d} dias`);

/** Duas letras para o selo do cartão (ex.: "Padaria Pão Bom" → "PP"). */
function iniciais(nome: string) {
  const palavras = nome
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((p) => p.length > 1 || /\p{N}/u.test(p));
  const letras = (palavras.length > 1 ? [palavras[0], palavras[1]] : [palavras[0] ?? "?"])
    .map((p) => p?.[0] ?? "")
    .join("");
  return (palavras.length === 1 ? (palavras[0] ?? "?").slice(0, 2) : letras).toUpperCase();
}

/**
 * Jornada dos clientes (quadro, estilo CRM): uma coluna por etapa, de "Prestes a começar" a
 * "Aviso prévio". As colunas dividem a largura da tela (rolam para o lado só em tela estreita).
 * Cada coluna mostra quantos clientes tem e quanto somam por mês. Arrastar um cartão para outra
 * coluna abre a janelinha de mudança de status (data e motivo). Clicar no cartão abre a ficha.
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
  const [alvo, setAlvo] = useState<{ cliente: ClienteDoDialogo; status: StatusCliente } | null>(
    null,
  );
  const area = useRef<HTMLDivElement>(null);
  // Etapa mostrada no celular: a primeira que tem clientes.
  const [etapaMovel, setEtapaMovel] = useState<StatusCliente | undefined>(
    () => colunas.find((s) => cartoes.some((c) => c.status === s)) ?? colunas[0],
  );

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
        className="flex min-h-0 flex-1 items-stretch gap-3 overflow-x-auto pb-2 max-md:block max-md:overflow-visible max-md:pb-0"
      >
        {colunas.map((status) => {
          const info = INFO_STATUS_CLIENTE[status];
          const daColuna = cartoes.filter((c) => c.status === status);
          const soma = daColuna.reduce((t, c) => t + (c.valorMensal ?? 0), 0);
          const temValores = daColuna.some((c) => c.valorMensal !== undefined);

          return (
            <section
              key={status}
              aria-label={`${info.rotulo}: ${daColuna.length}`}
              onDragOver={(e) => {
                if (!arrastando) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setSobre(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setSobre((s) => (s === status ? null : s));
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                soltar(status);
              }}
              className={cn(
                "flex min-w-64 flex-1 basis-0 flex-col overflow-hidden rounded-2xl bg-muted/60 ring-1 ring-border transition-colors max-md:w-full max-md:min-w-0 max-md:overflow-visible max-md:rounded-none max-md:bg-transparent max-md:ring-0",
                sobre === status && "bg-accent ring-2 ring-primary/50",
                status !== etapaMovel && "max-md:hidden",
              )}
            >
              <header className="flex flex-col gap-1 px-3.5 pt-3 pb-2.5 max-md:hidden">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: `var(--status-${info.cor}-ponto)` }}
                  />
                  <h2 className="truncate text-sm font-semibold">{info.rotulo}</h2>
                  <span
                    className="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
                    style={{
                      backgroundColor: `var(--status-${info.cor}-fundo)`,
                      color: `var(--status-${info.cor}-texto)`,
                    }}
                  >
                    {daColuna.length}
                  </span>
                  <span className="ml-auto">
                    <IconeDica texto={info.descricao} rotulo={info.rotulo} />
                  </span>
                </div>
                {temValores ? (
                  <p className="pl-4.5 text-xs text-muted-foreground tabular-nums">
                    {soma ? `${formatarReais(soma)}/mês` : "Sem mensalidade"}
                  </p>
                ) : null}
              </header>
              <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 max-md:overflow-visible max-md:p-0">
                {daColuna.length === 0 ? (
                  <li className="flex flex-1 items-start justify-center rounded-xl border border-dashed border-border px-3 py-8 text-center text-xs text-texto-3 max-md:py-6">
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
                      "rounded-xl border border-border bg-card shadow-sm transition hover:-translate-y-px hover:border-primary/40 hover:shadow-md",
                      podeMover && "cursor-grab active:cursor-grabbing",
                      arrastando === c.id && "rotate-1 opacity-40",
                    )}
                  >
                    <Cartao c={c} cor={info.cor} />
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

function Cartao({ c, cor }: { c: CartaoDoQuadro; cor: string }) {
  const p = c.checklist?.total ? Math.round((c.checklist.feitos / c.checklist.total) * 100) : 0;
  return (
    <Link
      href={`/clientes/${c.id}`}
      draggable={false}
      className="flex flex-col gap-2.5 rounded-xl p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
          style={{
            backgroundColor: `var(--status-${cor}-fundo)`,
            color: `var(--status-${cor}-texto)`,
          }}
        >
          {iniciais(c.empresa)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="line-clamp-2 text-sm leading-snug font-semibold">{c.empresa}</span>
          <span className="truncate text-xs text-muted-foreground">
            {c.responsavel}
            {c.segmento ? ` · ${c.segmento}` : ""}
          </span>
        </span>
      </div>
      {c.plano || c.valorMensal !== undefined ? (
        <span className="flex items-center justify-between gap-2">
          {c.plano ? (
            <span className="truncate rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
              {c.plano}
            </span>
          ) : (
            <span />
          )}
          {c.valorMensal !== undefined ? (
            <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
              {formatarReais(c.valorMensal)}
              <span className="text-xs font-normal text-muted-foreground">/mês</span>
            </span>
          ) : null}
        </span>
      ) : null}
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
          {c.diasNoStatus === null ? "—" : `${textoDias(c.diasNoStatus)} nesta etapa`}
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
