import { cn } from "cn";

/**
 * Esqueletos de carregamento: o formato da tela aparece na hora, em cinza pulsando, enquanto os
 * dados chegam (cada pasta de rota tem um `loading.tsx` que usa um destes).
 */

/** Um retângulo cinza pulsando. */
export function Osso({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-muted", className)} />;
}

/** Envelope com o aviso para leitores de tela. */
function Carregando({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-1 flex-col">
      <span className="sr-only">Carregando…</span>
      {children}
    </div>
  );
}

/** Barra das abas (Financeiro, Acompanhamento). */
function BarraAbas({ abas }: { abas: number }) {
  return (
    <div className="flex min-h-14 shrink-0 items-end gap-4 border-b border-border bg-card px-6 pb-3">
      {Array.from({ length: abas }, (_, i) => (
        <Osso key={i} className="h-5 w-24" />
      ))}
      <Osso className="ml-auto h-9 w-36" />
    </div>
  );
}

/** Cabeçalho com "voltar" (ficha do cliente, checklist). */
function BarraVoltar() {
  return (
    <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card px-8">
      <Osso className="size-8" />
      <Osso className="h-7 w-64" />
      <Osso className="h-7 w-24 rounded-full" />
      <Osso className="ml-auto h-9 w-28" />
    </div>
  );
}

const Cartao = ({ className, children }: { className?: string; children?: React.ReactNode }) => (
  <div
    className={cn(
      "flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-cartao",
      className,
    )}
  >
    {children}
  </div>
);

/** Quatro números no topo. */
function Numeros() {
  return (
    <div className="grid grid-cols-4 gap-5 max-md:grid-cols-2 max-md:gap-3">
      {Array.from({ length: 4 }, (_, i) => (
        <Cartao key={i}>
          <Osso className="h-4 w-28" />
          <Osso className="h-8 w-36" />
        </Cartao>
      ))}
    </div>
  );
}

/** Filtros + tabela. */
function Tabela({ linhas = 8 }: { linhas?: number }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <Osso className="h-10 flex-1" />
        <Osso className="h-10 w-40" />
        <Osso className="h-10 w-40" />
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-cartao">
        <div className="flex gap-6 border-b border-border px-5 py-3.5">
          {["w-48", "w-24", "w-24", "w-16", "w-20"].map((w, i) => (
            <Osso key={i} className={`h-4 ${w}`} />
          ))}
        </div>
        {Array.from({ length: linhas }, (_, i) => (
          <div
            key={i}
            className="flex items-center gap-6 border-b border-border px-5 py-4 last:border-0"
          >
            <Osso className="h-4 w-48" />
            <Osso className="h-6 w-24 rounded-full" />
            <Osso className="h-4 w-24" />
            <Osso className="h-4 w-16" />
            <Osso className="ml-auto h-8 w-20" />
          </div>
        ))}
      </div>
    </>
  );
}

/** Painel e Visão geral: números, gráfico grande e blocos. */
export function EsqueletoPainel({ abas = 0 }: { abas?: number }) {
  return (
    <Carregando>
      {abas ? <BarraAbas abas={abas} /> : null}
      <div className="flex flex-1 flex-col gap-5 px-8 py-6">
        <div className="flex justify-end">
          <Osso className="h-9 w-72 rounded-full" />
        </div>
        <Numeros />
        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <Cartao className="col-span-2 max-md:col-span-1">
            <Osso className="h-5 w-48" />
            <Osso className="h-64 w-full rounded-xl" />
          </Cartao>
          <Cartao>
            <Osso className="h-5 w-40" />
            {Array.from({ length: 6 }, (_, i) => (
              <Osso key={i} className="h-6 w-full" />
            ))}
          </Cartao>
        </div>
        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Cartao key={i}>
              <Osso className="h-5 w-40" />
              <Osso className="h-32 w-full rounded-xl" />
            </Cartao>
          ))}
        </div>
      </div>
    </Carregando>
  );
}

/** Listas (Clientes, A receber, A pagar, Serviços…). */
export function EsqueletoLista({
  abas = 0,
  numeros = false,
}: {
  abas?: number;
  numeros?: boolean;
}) {
  return (
    <Carregando>
      {abas ? <BarraAbas abas={abas} /> : null}
      <div className="flex flex-1 flex-col gap-4 px-8 py-6">
        {!abas ? (
          <div className="flex justify-end gap-3">
            <Osso className="h-9 w-44" />
            <Osso className="h-9 w-36" />
          </div>
        ) : null}
        {numeros ? <Numeros /> : null}
        <Tabela />
      </div>
    </Carregando>
  );
}

/** Jornada (quadro de colunas). */
export function EsqueletoQuadro() {
  return (
    <Carregando>
      <div className="flex flex-1 flex-col gap-4 px-8 py-6">
        <div className="flex justify-end gap-3">
          <Osso className="h-9 w-44" />
          <Osso className="h-9 w-36" />
        </div>
        <div className="flex items-center gap-3">
          <Osso className="h-10 flex-1" />
          <Osso className="h-10 w-40" />
          <Osso className="h-10 w-40" />
        </div>
        <div className="flex gap-4 overflow-hidden">
          {[3, 2, 4, 5, 1, 2].map((cartoes, i) => (
            <div key={i} className="flex w-72 shrink-0 flex-col gap-3 rounded-2xl bg-muted/50 p-3">
              <Osso className="h-5 w-32" />
              {Array.from({ length: cartoes }, (_, j) => (
                <div
                  key={j}
                  className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5"
                >
                  <Osso className="h-4 w-40" />
                  <Osso className="h-3 w-32" />
                  <Osso className="h-3 w-24" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Carregando>
  );
}

/** Ficha do cliente e checklist: cabeçalho com voltar, números e blocos. */
export function EsqueletoFicha({ numeros = true }: { numeros?: boolean }) {
  return (
    <Carregando>
      <BarraVoltar />
      <div className="flex flex-1 flex-col gap-5 px-8 py-6">
        {numeros ? <Numeros /> : null}
        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <div className="col-span-2 flex flex-col gap-5 max-md:col-span-1">
            {[5, 4].map((n, i) => (
              <Cartao key={i}>
                <Osso className="h-5 w-40" />
                {Array.from({ length: n }, (_, j) => (
                  <Osso key={j} className="h-5 w-full" />
                ))}
              </Cartao>
            ))}
          </div>
          <div className="flex flex-col gap-5">
            {[4, 3].map((n, i) => (
              <Cartao key={i}>
                <Osso className="h-5 w-32" />
                {Array.from({ length: n }, (_, j) => (
                  <Osso key={j} className="h-4 w-full" />
                ))}
              </Cartao>
            ))}
          </div>
        </div>
      </div>
    </Carregando>
  );
}
