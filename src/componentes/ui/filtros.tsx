"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2Icon, SearchIcon, XIcon } from "lucide-react";
import { cn } from "cn";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

/** Peças de busca e filtro que gravam o que foi escolhido no endereço da página. */

const TODOS = "__todos__";

function useMudarParametro() {
  const router = useRouter();
  const pathname = usePathname();
  const parametros = useSearchParams();
  const [pendente, iniciar] = useTransition();

  function mudar(nome: string, valor: string | null) {
    const p = new URLSearchParams(parametros.toString());
    if (valor) p.set(nome, valor);
    else p.delete(nome);
    p.delete("pagina"); // mudou a busca ou o filtro: volta para a primeira página
    const texto = p.toString();
    iniciar(() => router.replace(texto ? `${pathname}?${texto}` : pathname, { scroll: false }));
  }

  return { mudar, pendente, valorAtual: (nome: string) => parametros.get(nome) ?? "" };
}

/** Campo de busca: procura sozinho quando a pessoa para de digitar. */
export function CampoBusca({ rotulo, className }: { rotulo: string; className?: string }) {
  const { mudar, pendente, valorAtual } = useMudarParametro();
  const [texto, setTexto] = useState(valorAtual("busca"));
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(espera.current), []);

  function aoDigitar(valor: string) {
    setTexto(valor);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => mudar("busca", valor.trim() || null), 300);
  }

  return (
    <div className={cn("relative", className, "max-md:w-full max-md:min-w-0 max-md:basis-full")}>
      {pendente ? (
        <Loader2Icon
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
          aria-hidden
        />
      ) : (
        <SearchIcon
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
      )}
      <input
        type="search"
        value={texto}
        onChange={(e) => aoDigitar(e.target.value)}
        placeholder={rotulo}
        aria-label={rotulo}
        maxLength={100}
        className="h-10 w-full rounded-lg border border-input bg-card pr-9 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-search-cancel-button]:hidden"
      />
      {texto ? (
        <button
          type="button"
          onClick={() => aoDigitar("")}
          aria-label="Limpar busca"
          className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <XIcon className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/** Lista suspensa de filtro ("Status: todos", "Status: Ativo"…). */
export function FiltroLista({
  nome,
  rotulo,
  opcoes,
  className,
}: {
  /** Nome do parâmetro no endereço (ex.: "status"). */
  nome: string;
  rotulo: string;
  opcoes: readonly { valor: string; rotulo: string }[];
  className?: string;
}) {
  const { mudar, valorAtual } = useMudarParametro();
  const atual = valorAtual(nome);
  const valor = opcoes.some((o) => o.valor === atual) ? atual : TODOS;
  // Texto mostrado já na primeira exibição (sem esperar a lista carregar no navegador).
  const texto = opcoes.find((o) => o.valor === valor)?.rotulo ?? `${rotulo}: todos`;

  return (
    <Select value={valor} onValueChange={(v) => mudar(nome, v === TODOS ? null : v)}>
      <SelectTrigger
        aria-label={rotulo}
        className={cn(
          "w-44 max-md:w-auto max-md:min-w-0 max-md:flex-1 max-md:basis-[calc(50%-0.375rem)]",
          valor !== TODOS && "border-primary/40 bg-accent text-accent-foreground",
          className,
        )}
      >
        <SelectValue>{texto}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODOS}>{rotulo}: todos</SelectItem>
        {opcoes.map((o) => (
          <SelectItem key={o.valor} value={o.valor}>
            {o.rotulo}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const NOMES_MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
const ANO_TODO = "todo";

/**
 * Período (Parte 29): escolhe o ano e, se quiser, um mês dele ("Ano todo" = o ano inteiro).
 * Grava no endereço `?mes=2027` ou `?mes=2027-03`. Meses fora de [min, max] ficam desligados.
 */
export function SeletorPeriodo({
  anos,
  atual,
  min,
  max,
}: {
  anos: string[];
  /** "2027" ou "2027-03". */
  atual: string;
  min: string;
  max: string;
}) {
  const { mudar } = useMudarParametro();
  const ano = atual.slice(0, 4);
  const mes = atual.length === 7 ? atual.slice(5, 7) : ANO_TODO;
  const permitido = (a: string, m: string) => `${a}-${m}` >= min && `${a}-${m}` <= max;

  const trocarAno = (novo: string) => {
    // Mantém o mês escolhido se ele existir no outro ano; senão mostra o ano todo.
    mudar("mes", mes !== ANO_TODO && permitido(novo, mes) ? `${novo}-${mes}` : novo);
  };
  const trocarMes = (novo: string) => mudar("mes", novo === ANO_TODO ? ano : `${ano}-${novo}`);

  return (
    <div className="flex items-center gap-2 max-md:w-full">
      <Select value={ano} onValueChange={trocarAno}>
        <SelectTrigger aria-label="Ano" className="w-28 max-md:w-24">
          <SelectValue>{ano}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {anos.map((a) => (
            <SelectItem key={a} value={a}>
              {a}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={mes} onValueChange={trocarMes}>
        <SelectTrigger aria-label="Mês" className="w-40 max-md:flex-1">
          <SelectValue>{mes === ANO_TODO ? "Ano todo" : NOMES_MESES[Number(mes) - 1]}</SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-80">
          <SelectItem value={ANO_TODO}>Ano todo</SelectItem>
          {NOMES_MESES.map((nome, i) => {
            const m = String(i + 1).padStart(2, "0");
            return (
              <SelectItem key={m} value={m} disabled={!permitido(ano, m)}>
                {nome}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
