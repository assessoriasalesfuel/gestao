"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { cn } from "cn";

import { formatarReais } from "@/lib/dinheiro";

/**
 * Gráficos do sistema (Partes 14 e 17), feitos em SVG, sem pacote. Regras (skill dataviz): um eixo só,
 * marcas finas, grade discreta, legenda com 2+ séries, dica ao passar o mouse, tabela escondida
 * para leitores de tela, cores de `marca.css` (--grafico-*), conferidas para daltonismo.
 */

export type Formato = "reais" | "numero" | "porcento";

const numero = new Intl.NumberFormat("pt-BR");

export function formatar(valor: number, formato: Formato): string {
  if (formato === "reais") return formatarReais(valor);
  if (formato === "porcento")
    return `${(valor * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  return numero.format(valor);
}

/** Rótulo curto do eixo: "R$ 12 mil", "R$ 1,2 mi", "40". */
function formatarCurto(valor: number, formato: Formato): string {
  if (formato === "porcento") return formatar(valor, formato);
  const v = formato === "reais" ? valor / 100 : valor;
  const abs = Math.abs(v);
  const prefixo = formato === "reais" ? "R$ " : "";
  if (abs >= 1_000_000)
    return `${prefixo}${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1_000)
    return `${prefixo}${(v / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `${prefixo}${numero.format(Math.round(v))}`;
}

/** Escala "redonda" do eixo (0, 5 mil, 10 mil…). */
function escala(min: number, max: number, divisoes = 4) {
  const amplitude = max - min || 1;
  const bruto = amplitude / divisoes;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto) ?? bruto;
  const inicio = Math.floor(min / passo) * passo;
  const fim = Math.ceil(max / passo) * passo;
  const marcas: number[] = [];
  for (let v = inicio; v <= fim + passo / 2; v += passo) marcas.push(Math.round(v * 1000) / 1000);
  return { inicio, fim: fim === inicio ? inicio + passo : fim, marcas };
}

/** Largura real do elemento (o SVG desenha no tamanho certo, sem encolher o texto). */
function useLargura() {
  const ref = useRef<HTMLElement>(null);
  /** Vazio até medir: o gráfico só aparece já no tamanho certo (sem "piscar" miúdo). */
  const [largura, setLargura] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observador = new ResizeObserver(([e]) => {
      if (e) setLargura(Math.max(Math.round(e.contentRect.width), 200));
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  return { ref, largura };
}

export type Serie = {
  nome: string;
  /** Variável CSS, ex.: "var(--grafico-entrou)". */
  cor: string;
  valores: number[];
  tipo: "barra" | "linha" | "area";
  /** Barras empilhadas (positivas para cima, negativas para baixo). */
  empilhar?: boolean;
};

function Legenda({ series }: { series: Serie[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {series.map((s) => (
        <li key={s.nome} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn(
              "inline-block",
              s.tipo === "barra" ? "size-2.5 rounded-[3px]" : "h-[3px] w-3.5 rounded-full",
            )}
            style={{ backgroundColor: s.cor }}
          />
          {s.nome}
        </li>
      ))}
    </ul>
  );
}

const MESES_LONGOS: Record<string, string> = {
  jan: "janeiro",
  fev: "fevereiro",
  mar: "março",
  abr: "abril",
  mai: "maio",
  jun: "junho",
  jul: "julho",
  ago: "agosto",
  set: "setembro",
  out: "outubro",
  nov: "novembro",
  dez: "dezembro",
};

/** "dez/26" → { mes: "dez", ano: "2026" }; outros rótulos ficam como estão. */
function lerRotulo(rotulo: string) {
  const m = /^([a-zç]{3})\/(\d{2})$/.exec(rotulo);
  return m ? { mes: m[1]!, ano: `20${m[2]}` } : { mes: rotulo, ano: null };
}

/** Linha suave que não "passa do ponto" (curva monotônica), para séries por mês. */
function caminhoSuave(pontos: [number, number][]): string {
  const n = pontos.length;
  if (n === 0) return "";
  if (n < 3) return pontos.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  const dx = pontos.slice(1).map(([x], i) => x - pontos[i]![0]);
  const inc = pontos.slice(1).map(([, y], i) => (y - pontos[i]![1]) / dx[i]!);
  const tang = pontos.map((_, i) => {
    if (i === 0) return inc[0]!;
    if (i === n - 1) return inc[n - 2]!;
    const a = inc[i - 1]!;
    const b = inc[i]!;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let d = `M${pontos[0]![0]},${pontos[0]![1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pontos[i]!;
    const [x1, y1] = pontos[i + 1]!;
    const h = (x1 - x0) / 3;
    d += ` C${x0 + h},${y0 + tang[i]! * h} ${x1 - h},${y1 - tang[i + 1]! * h} ${x1},${y1}`;
  }
  return d;
}

/** Barra com a ponta arredondada (4 px) e a base reta, crescendo a partir de `base`. */
function caminhoBarra(x: number, largura: number, base: number, ponta: number): string {
  const altura = Math.abs(base - ponta);
  if (altura < 0.5) return "";
  const r = Math.min(4, largura / 2, altura);
  const s = ponta < base ? 1 : -1; // para cima (positivo) ou para baixo (negativo)
  return [
    `M${x},${base}`,
    `V${ponta + s * r}`,
    `Q${x},${ponta} ${x + r},${ponta}`,
    `H${x + largura - r}`,
    `Q${x + largura},${ponta} ${x + largura},${ponta + s * r}`,
    `V${base}`,
    "Z",
  ].join(" ");
}

/** Barras empilhadas para baixo (ex.: saídas) mostram o número sem o sinal de menos. */
const valorMostrado = (s: Serie, i: number) =>
  s.empilhar ? Math.abs(s.valores[i] ?? 0) : (s.valores[i] ?? 0);

/**
 * Gráfico por mês: barras (lado a lado ou empilhadas, inclusive para baixo do zero), linhas e
 * áreas no mesmo eixo. Passar o mouse (ou as setas, com o gráfico em foco) mostra todos os
 * valores daquele mês; os outros meses ficam mais claros.
 */
export function GraficoMensal({
  titulo,
  categorias,
  series,
  formato = "reais",
  altura = 200,
  rodapeDica,
  rotuloFinal,
  inicioPrevisao,
}: {
  titulo: string;
  categorias: string[];
  series: Serie[];
  formato?: Formato;
  altura?: number;
  /** Linha extra na dica, calculada por categoria (ex.: "Saldo: R$ 1.200"). */
  rodapeDica?: string[];
  /** Escreve o último valor das linhas ao lado do ponto final (padrão: quando há uma série só). */
  rotuloFinal?: boolean;
  /** Índice do primeiro mês previsto: dele em diante o fundo fica marcado "Previsão". */
  inicioPrevisao?: number;
}) {
  const [foco, setFoco] = useState<number | null>(null);
  const idBase = useId().replace(/:/g, "");
  const { ref, largura: medida } = useLargura();
  const largura = medida ?? 640;
  const n = categorias.length;
  /** Celular: gráfico mais baixo e a dica de valores ocupa a largura toda. */
  const estreito = largura < 520;
  const vazio = series.every((s) => s.valores.every((v) => !v));

  const barras = series.filter((s) => s.tipo === "barra" && !s.empilhar);
  const empilhadas = series.filter((s) => s.tipo === "barra" && s.empilhar);
  const linhas = series.filter((s) => s.tipo !== "barra");
  const escreverFinal = rotuloFinal ?? series.length === 1;

  const extremos: number[] = [0];
  for (let i = 0; i < n; i++) {
    for (const s of [...barras, ...linhas]) extremos.push(s.valores[i] ?? 0);
    extremos.push(empilhadas.reduce((a, s) => a + Math.max(0, s.valores[i] ?? 0), 0));
    extremos.push(empilhadas.reduce((a, s) => a + Math.min(0, s.valores[i] ?? 0), 0));
  }
  const { inicio, fim, marcas } = escala(Math.min(...extremos), Math.max(...extremos), 3);
  // Com barras para baixo do zero (ex.: saídas), o eixo mostra quantidades sem o sinal.
  const temNegativoEmpilhado = empilhadas.some((s) => s.valores.some((v) => v < 0));
  const rotulosEixo = marcas.map((m) =>
    formatarCurto(temNegativoEmpilhado ? Math.abs(m) : m, formato),
  );

  const L = Math.max(...rotulosEixo.map((r) => r.length)) * 6.3 + 14;
  const R = 10;
  const T = (escreverFinal && linhas.length) || inicioPrevisao !== undefined ? 24 : 10;
  const B = 36;
  const W = largura;
  const H = estreito ? (vazio ? 110 : Math.round(altura * 0.8)) : altura;
  const larguraPlot = W - L - R;
  const alturaPlot = H - T - B;
  const banda = larguraPlot / Math.max(n, 1);
  /** Em gráficos estreitos, mostra um mês sim, outro não (sempre o último). */
  const passoRotulo = Math.max(1, Math.ceil(34 / banda));

  const y = (v: number) => T + alturaPlot - ((v - inicio) / (fim - inicio)) * alturaPlot;
  const xCentro = (i: number) => L + banda * i + banda / 2;
  const zero = y(Math.max(inicio, Math.min(0, fim)));

  const grupos = barras.length + (empilhadas.length ? 1 : 0);
  const larguraBarra = grupos
    ? Math.max(4, Math.min(24, (banda * 0.62 - 2 * (grupos - 1)) / grupos))
    : 0;
  const larguraGrupo = grupos * larguraBarra + 2 * (grupos - 1);
  const xBarra = (i: number, g: number) => xCentro(i) - larguraGrupo / 2 + g * (larguraBarra + 2);
  const apagado = (i: number) => (foco !== null && foco !== i ? 0.35 : 1);

  const mover = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const atual = foco ?? n - 1;
    setFoco(Math.min(n - 1, Math.max(0, atual + (e.key === "ArrowRight" ? 1 : -1))));
  };

  const rotuloFoco = foco !== null ? lerRotulo(categorias[foco] ?? "") : null;

  return (
    <figure
      ref={ref as React.RefObject<HTMLElement & HTMLDivElement>}
      className="relative flex w-full min-w-0 flex-col gap-2"
      aria-label={titulo}
    >
      {series.length > 1 && !(estreito && vazio) ? <Legenda series={series} /> : null}
      {medida === null && !(estreito && vazio) ? <div aria-hidden style={{ height: H }} /> : null}
      {estreito && vazio ? null : (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ height: H }}
            className={cn(
              "w-full overflow-visible rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
              medida === null ? "hidden" : "block",
            )}
            role="img"
            aria-label={`${titulo}. Use as setas para ver cada mês.`}
            tabIndex={0}
            onKeyDown={mover}
            onFocus={() => setFoco((f) => f ?? n - 1)}
            onBlur={() => setFoco(null)}
            onMouseLeave={() => setFoco(null)}
          >
            <defs>
              {linhas
                .filter((s) => s.tipo === "area")
                .map((s, k) => (
                  <linearGradient key={s.nome} id={`${idBase}-g${k}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={s.cor} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={s.cor} stopOpacity={0.02} />
                  </linearGradient>
                ))}
            </defs>

            {/* Meses previstos: fundo levemente marcado, com o rótulo "Previsão". */}
            {inicioPrevisao !== undefined && inicioPrevisao < n ? (
              <g aria-hidden>
                <rect
                  x={L + banda * Math.max(0, inicioPrevisao)}
                  y={T - 22}
                  width={banda * (n - Math.max(0, inicioPrevisao))}
                  height={alturaPlot + 22}
                  fill="var(--grafico-previsao)"
                  rx={6}
                />
                <text
                  x={L + banda * Math.max(0, inicioPrevisao) + 8}
                  y={T - 8}
                  className="fill-texto-3 text-[11px] font-medium"
                >
                  Previsão
                </text>
              </g>
            ) : null}

            {/* Grade: linhas finas e discretas; a do zero um pouco mais forte. */}
            {marcas.map((m, k) => (
              <g key={m}>
                <line
                  x1={L}
                  x2={W - R}
                  y1={y(m)}
                  y2={y(m)}
                  stroke={m === 0 ? "var(--grafico-base)" : "var(--grafico-grade)"}
                  strokeWidth={1}
                  shapeRendering="crispEdges"
                />
                <text
                  x={L - 10}
                  y={y(m)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-texto-3 text-[11px] tabular-nums"
                >
                  {rotulosEixo[k]}
                </text>
              </g>
            ))}

            {/* Linha que acompanha o mês sob o mouse. */}
            {foco !== null ? (
              <line
                x1={xCentro(foco)}
                x2={xCentro(foco)}
                y1={T}
                y2={T + alturaPlot}
                stroke="var(--grafico-base)"
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
            ) : null}

            {categorias.map((c, i) => {
              if (i % passoRotulo !== (n - 1) % passoRotulo) return null;
              const { mes, ano } = lerRotulo(c);
              const mostrarAno = ano && (i === 0 || mes === "jan");
              return (
                <text
                  key={c + i}
                  x={xCentro(i)}
                  y={H - 20}
                  textAnchor="middle"
                  className={cn(
                    "text-[11px]",
                    foco === i ? "fill-foreground font-semibold" : "fill-texto-3",
                  )}
                >
                  {mes}
                  {mostrarAno ? (
                    <tspan x={xCentro(i)} dy="1.25em" className="fill-texto-3 text-[10px]">
                      {ano}
                    </tspan>
                  ) : null}
                </text>
              );
            })}

            {categorias.map((_, i) => {
              let acimaBase = 0;
              let abaixoBase = 0;
              return (
                <g key={i} style={{ opacity: apagado(i), transition: "opacity 150ms" }} aria-hidden>
                  {barras.map((s, g) => {
                    const v = s.valores[i] ?? 0;
                    return (
                      <path
                        key={s.nome}
                        d={caminhoBarra(xBarra(i, g), larguraBarra, zero, y(v))}
                        fill={s.cor}
                      />
                    );
                  })}
                  {empilhadas.map((s) => {
                    const v = s.valores[i] ?? 0;
                    if (!v) return null;
                    const de = v > 0 ? acimaBase : abaixoBase;
                    const ate = de + v;
                    if (v > 0) acimaBase = ate;
                    else abaixoBase = ate;
                    // 2 px de espaço entre partes empilhadas; 1 px de folga da linha do zero.
                    const base = y(de) + (v > 0 ? -1 : 1) * (de === 0 ? 1 : 2);
                    return (
                      <path
                        key={s.nome}
                        d={caminhoBarra(xBarra(i, barras.length), larguraBarra, base, y(ate))}
                        fill={s.cor}
                      />
                    );
                  })}
                </g>
              );
            })}

            {linhas.map((s, k) => {
              const pontos = s.valores.map((v, i) => [xCentro(i), y(v)] as [number, number]);
              const linha = caminhoSuave(pontos);
              const ultimo = pontos.at(-1);
              const ultimoValor = s.valores.at(-1) ?? 0;
              const gradiente = linhas.filter((l) => l.tipo === "area").indexOf(s);
              return (
                <g key={s.nome} aria-hidden>
                  {s.tipo === "area" && n > 1 ? (
                    <path
                      d={`${linha} L${xCentro(n - 1)},${zero} L${xCentro(0)},${zero} Z`}
                      fill={`url(#${idBase}-g${gradiente})`}
                    />
                  ) : null}
                  <path
                    d={linha}
                    fill="none"
                    stroke={s.cor}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {s.valores.map((v, i) =>
                    foco === i ? (
                      <circle
                        key={i}
                        cx={xCentro(i)}
                        cy={y(v)}
                        r={4.5}
                        fill={s.cor}
                        stroke="var(--color-card)"
                        strokeWidth={2}
                      />
                    ) : null,
                  )}
                  {ultimo && foco === null ? (
                    <>
                      <circle
                        cx={ultimo[0]}
                        cy={ultimo[1]}
                        r={4}
                        fill={s.cor}
                        stroke="var(--color-card)"
                        strokeWidth={2}
                      />
                      {escreverFinal && k === 0 ? (
                        <text
                          x={ultimo[0]}
                          y={ultimo[1] - 10}
                          textAnchor="end"
                          className="fill-foreground text-xs font-semibold tabular-nums"
                          stroke="var(--color-card)"
                          strokeWidth={4}
                          paintOrder="stroke"
                        >
                          {formatar(ultimoValor, formato)}
                        </text>
                      ) : null}
                    </>
                  ) : null}
                </g>
              );
            })}

            {categorias.map((c, i) => (
              <rect
                key={`alvo-${c}-${i}`}
                x={L + banda * i}
                y={0}
                width={banda}
                height={H}
                fill="transparent"
                onMouseEnter={() => setFoco(i)}
                // No toque (celular), tocar no mês mostra os valores; tocar de novo esconde.
                onClick={() => setFoco((f) => (f === i ? null : i))}
              />
            ))}
          </svg>
        </>
      )}

      {vazio ? (
        <p
          className={cn(
            "pointer-events-none text-center text-sm text-texto-3",
            estreito
              ? "rounded-xl bg-muted/60 py-6"
              : "absolute inset-x-0 top-1/2 -translate-y-1/2",
          )}
        >
          Ainda sem movimento neste período.
        </p>
      ) : null}

      {foco !== null && rotuloFoco ? (
        <div
          role="tooltip"
          className="pointer-events-none absolute top-0 z-10 w-max min-w-44 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs shadow-cartao"
          style={
            estreito
              ? { left: 0, right: 0, width: "auto" }
              : {
                  left: `${(xCentro(foco) / W) * 100}%`,
                  transform: `translateX(${foco >= n / 2 ? "calc(-100% - 14px)" : "14px"})`,
                }
          }
        >
          <p className="mb-1.5 font-medium text-texto-3">
            {rotuloFoco.ano
              ? `${MESES_LONGOS[rotuloFoco.mes] ?? rotuloFoco.mes} de ${rotuloFoco.ano}`
              : rotuloFoco.mes}
          </p>
          <div className="flex flex-col gap-1">
            {series.map((s) => (
              <p key={s.nome} className="flex items-center justify-between gap-5">
                <span className="flex items-center gap-2 whitespace-nowrap text-muted-foreground">
                  <span
                    aria-hidden
                    className="h-[3px] w-3 rounded-full"
                    style={{ backgroundColor: s.cor }}
                  />
                  {s.nome}
                </span>
                <span className="text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                  {formatar(valorMostrado(s, foco), formato)}
                </span>
              </p>
            ))}
          </div>
          {rodapeDica?.[foco] ? (
            <p className="mt-2 border-t border-border pt-1.5 font-semibold whitespace-nowrap text-foreground">
              {rodapeDica[foco]}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Dentro de uma div: tabela não respeita a largura de 1 px do sr-only (rolava para o lado). */}
      <div className="sr-only">
        <table>
          <caption>{titulo}</caption>
          <thead>
            <tr>
              <th scope="col">Período</th>
              {series.map((s) => (
                <th key={s.nome} scope="col">
                  {s.nome}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {categorias.map((c, i) => (
              <tr key={c + i}>
                <th scope="row">{c}</th>
                {series.map((s) => (
                  <td key={s.nome}>{formatar(valorMostrado(s, i), formato)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export type ItemBarra = {
  rotulo: string;
  valor: number;
  /** Parte do total (0 a 1), mostrada em cinza ao lado do valor. */
  parte?: number;
  cor?: string;
  href?: string;
};

/** Barras deitadas (comparar itens: categorias, origens, status). Uma série só. */
export function BarrasHorizontais({
  titulo,
  itens,
  formato = "numero",
  vazio = "Sem dados no período.",
  maximo,
}: {
  titulo: string;
  itens: ItemBarra[];
  formato?: Formato;
  vazio?: string;
  /** Valor da barra cheia (para duas listas lado a lado usarem a mesma escala). */
  maximo?: number;
}) {
  const maior = maximo ?? Math.max(...itens.map((i) => i.valor), 0);
  if (itens.length === 0 || maior === 0)
    return <p className="text-sm text-muted-foreground">{vazio}</p>;
  return (
    <ul aria-label={titulo} className="flex flex-col gap-2">
      {itens.map((item) => {
        const cor = item.cor ?? "var(--grafico-entrou)";
        const conteudo = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: cor }}
                />
                <span className="truncate">{item.rotulo}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold">{formatar(item.valor, formato)}</span>
                {item.parte !== undefined ? (
                  <span className="ml-1.5 text-xs text-texto-3">
                    {Math.round(item.parte * 100)}%
                  </span>
                ) : null}
              </span>
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-[var(--grafico-trilho)]">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${Math.max((item.valor / maior) * 100, item.valor ? 2 : 0)}%`,
                  backgroundColor: cor,
                }}
              />
            </span>
          </>
        );
        return (
          <li key={item.rotulo}>
            {item.href ? (
              <Link
                href={item.href}
                className="-mx-1.5 flex flex-col gap-1 rounded-md px-1.5 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                {conteudo}
              </Link>
            ) : (
              <span className="flex flex-col gap-1">{conteudo}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
