import { notFound } from "next/navigation";

import { IconeDica } from "@/componentes/ui/dica";
import { Pagina } from "@/componentes/layout/pagina";
import { Bloco, Indicador, rotuloMes } from "@/componentes/graficos/blocos";
import { GraficoMensal } from "@/componentes/graficos/graficos";
import { SeletorPeriodo } from "@/componentes/ui/filtros";
import { exigirUsuario } from "@/lib/dono";
import { formatarReais } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/formatacao";
import { itemDoMenu } from "@/lib/navegacao";
import { lerParametro } from "@/lib/parametros-url";
import { anosDisponiveis, limitesDeMes, lerPeriodo, nomeCurto } from "@/lib/periodo";
import { garantirCobrancas } from "@/modulos/financeiro/consultas";
import { garantirDespesas } from "@/modulos/financeiro/consultas-despesas";
import {
  CATEGORIA_AQUISICAO,
  fluxoPrevisto,
  receitaRecorrente,
  resumoDoMes,
} from "@/modulos/financeiro/consultas-resumo";
import { BotaoImpostos } from "@/modulos/financeiro/dialogo-impostos";
import { INICIO_DOS_DADOS, podeFinanceiro, somarMeses } from "@/modulos/financeiro/opcoes";

/**
 * Financeiro → Visão geral (Partes 23 e 24): o mês escolhido em 4 números, o gráfico dos
 * últimos e próximos 6 meses (pago + previsto, já com os impostos estimados), a tabela do que
 * entra nos próximos 6 meses, as métricas da assessoria (MRR, ticket, churn, permanência, LTV,
 * CAC) e os custos com impostos, de um ano ou de um mês (Parte 29). Nada antes de
 * `INICIO_DOS_DADOS`.
 */

const porcento = (v: number) =>
  `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const decimal = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const maior = (a: string, b: string) => (a > b ? a : b);
const ultimoDia = (mes: string) =>
  new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);

/** Quadro de uma métrica: rótulo, número e uma linha de contexto. Cresce para ocupar o espaço. */
function Metrica({
  rotulo,
  valor,
  detalhe,
  dica,
}: {
  rotulo: string;
  valor: string;
  detalhe: string;
  dica: string;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-1 rounded-xl bg-muted/60 px-5 py-4 max-md:flex-row max-md:items-center max-md:justify-between max-md:gap-3 max-md:rounded-none max-md:bg-transparent max-md:px-0 max-md:py-2.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase max-md:text-sm max-md:font-normal max-md:tracking-normal max-md:normal-case">
        {rotulo}
        <IconeDica texto={dica} rotulo={rotulo} />
      </span>
      <span className="font-titulo text-xl font-bold whitespace-nowrap tabular-nums max-md:font-sans max-md:text-sm max-md:font-semibold">
        {valor}
      </span>
      <span className="text-xs text-muted-foreground max-md:hidden">{detalhe}</span>
    </div>
  );
}

export default async function PaginaVisaoGeral({
  searchParams,
}: PageProps<"/financeiro/visao-geral">) {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) notFound();
  const hoje = hojeIso();
  await Promise.all([garantirCobrancas(usuario, hoje), garantirDespesas(usuario, hoje)]);

  // Período (Parte 29): o ano inteiro (padrão) ou um mês. Nada antes do início dos dados.
  const atual = hoje.slice(0, 7);
  const p = await searchParams;
  const per = lerPeriodo(lerParametro(p, "mes"), hoje, "ano");
  const limites = limitesDeMes(hoje);
  const curto = nomeCurto(per);

  // Gráfico: o ano (jan–dez) ou, num mês, até 6 meses antes e 6 depois. Tabela: os 6 meses
  // depois de hoje.
  const janelaDe = per.tipo === "ano" ? per.de : maior(somarMeses(per.de, -6), INICIO_DOS_DADOS);
  const janelaAte = per.tipo === "ano" ? per.ate : somarMeses(per.ate, 6);
  const proxDe = maior(somarMeses(atual, 1), INICIO_DOS_DADOS);
  const proxAte = somarMeses(proxDe, 5);
  // Métricas (churn, CAC): o ano, ou os últimos 6 meses até o mês escolhido.
  const metricasDe = per.tipo === "ano" ? per.de : maior(somarMeses(per.ate, -5), INICIO_DOS_DADOS);
  // Limite do MEI: o ano do período.
  const ano = per.ano;
  const anoDe = maior(`${ano}-01`, INICIO_DOS_DADOS);
  const anoAte = `${ano}-12`;
  // Mês de referência de "quem está pagando": o último do período. Dia: hoje (mês atual) ou o
  // último dia do mês (quem começa no dia 10 já conta naquele mês — Parte 27).
  const mesRef = per.ate;
  const ref = mesRef === atual ? hoje : ultimoDia(mesRef);

  const [fluxo, resumo, rr] = await Promise.all([
    fluxoPrevisto(
      usuario,
      [janelaDe, proxDe, anoDe].sort()[0]!,
      maior(maior(janelaAte, proxAte), anoAte),
      hoje,
    ),
    resumoDoMes(usuario, { de: per.de, ate: per.ate }, hoje, ref, metricasDe, mesRef),
    receitaRecorrente(usuario, mesRef, mesRef > atual ? ref : hoje),
  ]);

  // MEI: o DAS já é uma despesa fixa em A pagar (Parte 26), nada a somar. Simples Nacional:
  // alíquota estimada sobre o que entra (Parte 24).
  const mei = resumo.regime === "mei";
  const imposto = (entradas: number) => (mei ? 0 : Math.round((entradas * resumo.aliquota) / 100));
  const porMes = fluxo.map((f) => {
    const entra = f.recebido + f.aReceber;
    const sai = f.pago + f.aPagar;
    return { ...f, entra, sai, impostos: imposto(entra), lucro: entra - sai - imposto(entra) };
  });
  const janela = porMes.filter((f) => f.mes >= janelaDe && f.mes <= janelaAte);
  const proximos = porMes.filter((f) => f.mes >= proxDe && f.mes <= proxAte);
  // Soma do período (um mês ou o ano todo).
  const doMes = porMes
    .filter((f) => f.mes >= per.de && f.mes <= per.ate)
    .reduce(
      (a, f) => ({
        recebido: a.recebido + f.recebido,
        aReceber: a.aReceber + f.aReceber,
        pago: a.pago + f.pago,
        aPagar: a.aPagar + f.aPagar,
        entra: a.entra + f.entra,
        sai: a.sai + f.sai,
        impostos: a.impostos + f.impostos,
        lucro: a.lucro + f.lucro,
      }),
      { recebido: 0, aReceber: 0, pago: 0, aPagar: 0, entra: 0, sai: 0, impostos: 0, lucro: 0 },
    );
  const passado = per.ate < atual;
  const primeiroPrevisto = janela.findIndex((f) => f.mes > atual);
  const totalProximos = proximos.reduce((a, f) => a + f.entra, 0);

  // Métricas da assessoria
  const mesesMetricas = rr.meses.filter((m) => m.mes >= metricasDe && m.mes <= mesRef);
  const baseChurn = mesesMetricas.reduce((a, m) => a + m.clientesInicio, 0);
  const perdidos = mesesMetricas.reduce((a, m) => a + m.perdidos, 0);
  const novos = mesesMetricas.reduce((a, m) => a + m.novos, 0);
  const churn = baseChurn ? perdidos / baseChurn : null;
  const ltv = resumo.permanencia !== null && rr.ticket ? rr.ticket * resumo.permanencia : null;
  const cac = novos ? resumo.gastoAquisicao / novos : null;
  const periodo =
    metricasDe === mesRef
      ? rotuloMes(mesRef, true)
      : `${rotuloMes(metricasDe)}–${rotuloMes(mesRef, true)}`;

  // Limite do MEI no ano: recebido até agora + previsto até dezembro.
  const doAno = porMes.filter((f) => f.mes >= anoDe && f.mes <= anoAte);
  const recebidoAno = doAno.reduce((a, f) => a + f.recebido, 0);
  const previstoAno = doAno.reduce((a, f) => a + f.entra, 0);
  const usoLimite = previstoAno / resumo.limiteCentavos;
  const corLimite =
    usoLimite > 1
      ? "var(--negativo)"
      : usoLimite > 0.8
        ? "var(--status-aviso-ponto)"
        : "var(--grafico-entrou)";

  // Custos do mês
  const custoTotal = doMes.sai + doMes.impostos;
  const categorias = resumo.categorias.slice(0, 5);
  const outras = resumo.categorias.slice(5).reduce((a, c) => a + c.total, 0);

  /** "Tudo a receber", "Tudo recebido" ou "R$ 600,00 já recebido". */
  const parcial = (feito: number, falta: number, rotuloFeito: string, rotuloFalta: string) =>
    falta === 0
      ? feito
        ? `Tudo ${rotuloFeito}`
        : "Nada no período"
      : feito === 0
        ? `Tudo ${rotuloFalta}`
        : `${formatarReais(feito)} já ${rotuloFeito}`;
  const comSinal = (c: number) => `${c > 0 ? "+" : c < 0 ? "−" : ""}${formatarReais(Math.abs(c))}`;
  const linhaCusto = (rotulo: string, valor: number, parte: number) => (
    <div
      key={rotulo}
      className="flex items-center justify-between gap-3 border-b border-border py-2.5"
    >
      <dt className="min-w-0 truncate text-muted-foreground">{rotulo}</dt>
      <dd className="flex shrink-0 items-baseline gap-2 tabular-nums">
        <span className="font-medium">{formatarReais(valor)}</span>
        <span className="w-9 text-right text-xs text-muted-foreground">
          {custoTotal ? `${Math.round(parte * 100)}%` : "—"}
        </span>
      </dd>
    </div>
  );

  return (
    <Pagina
      titulo="Financeiro"
      abas={itemDoMenu("/financeiro/visao-geral").abas}
      acoes={
        <SeletorPeriodo
          anos={anosDisponiveis(hoje)}
          atual={per.valor}
          min={limites.min}
          max={limites.max}
        />
      }
    >
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-4 gap-5 max-md:grid-cols-2 max-md:gap-3">
          <Indicador
            rotulo={`Entradas de ${curto}`}
            valor={formatarReais(doMes.entra)}
            detalhe={parcial(doMes.recebido, doMes.aReceber, "recebido", "a receber")}
            href={`/financeiro/receber?mes=${per.valor}`}
          />
          <Indicador
            rotulo={`Saídas de ${curto}`}
            valor={formatarReais(doMes.sai)}
            detalhe={parcial(doMes.pago, doMes.aPagar, "pago", "a pagar")}
            href={`/financeiro/pagar?mes=${per.valor}`}
          />
          <Indicador
            rotulo={passado ? `Lucro de ${curto}` : `Lucro previsto de ${curto}`}
            valor={formatarReais(doMes.lucro)}
            tom={doMes.lucro < 0 ? "negativo" : doMes.lucro > 0 ? "positivo" : undefined}
            detalhe={
              mei
                ? "Entradas menos saídas (DAS incluso)"
                : doMes.impostos
                  ? `Já sem ${formatarReais(doMes.impostos)} de impostos`
                  : "Entradas menos saídas"
            }
            dica={
              mei
                ? "Entradas menos saídas; o DAS do MEI está nas saídas (A pagar)"
                : "Entradas menos saídas e menos os impostos estimados"
            }
          />
          <Indicador
            rotulo="Em atraso hoje"
            valor={formatarReais(resumo.atrasadoTotal)}
            tom={resumo.atrasadoTotal > 0 ? "negativo" : undefined}
            detalhe={
              resumo.clientesAtraso
                ? `${resumo.clientesAtraso} cliente${resumo.clientesAtraso > 1 ? "s" : ""}`
                : "Ninguém em atraso"
            }
            href="/financeiro/receber?situacao=atrasada"
          />
        </div>

        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <Bloco
            titulo={per.tipo === "ano" ? `Mês a mês em ${per.ano}` : "Últimos e próximos 6 meses"}
            subtitulo={`O que já entrou e saiu, e o que está previsto (contratos, vendas e despesas${mei ? ", com o DAS" : " e impostos"})`}
            className="col-span-2 max-md:col-span-1"
          >
            <GraficoMensal
              titulo="Entradas (acima do zero), saídas e impostos (abaixo) e lucro por mês, com a previsão dos próximos meses"
              categorias={janela.map((f) => rotuloMes(f.mes, true))}
              series={[
                {
                  nome: "Recebido",
                  cor: "var(--grafico-entrou)",
                  tipo: "barra",
                  empilhar: true,
                  valores: janela.map((f) => f.recebido),
                },
                {
                  nome: "A receber",
                  cor: "var(--grafico-entrou-previsto)",
                  tipo: "barra",
                  empilhar: true,
                  valores: janela.map((f) => f.aReceber),
                },
                {
                  nome: "Pago",
                  cor: "var(--grafico-saiu)",
                  tipo: "barra",
                  empilhar: true,
                  valores: janela.map((f) => -f.pago),
                },
                {
                  nome: "A pagar",
                  cor: "var(--grafico-saiu-previsto)",
                  tipo: "barra",
                  empilhar: true,
                  valores: janela.map((f) => -f.aPagar),
                },
                ...(mei
                  ? []
                  : [
                      {
                        nome: "Impostos",
                        cor: "var(--grafico-impostos)",
                        tipo: "barra" as const,
                        empilhar: true,
                        valores: janela.map((f) => -f.impostos),
                      },
                    ]),
                {
                  nome: "Lucro",
                  cor: "var(--grafico-lucro)",
                  tipo: "linha",
                  valores: janela.map((f) => f.lucro),
                },
              ]}
              inicioPrevisao={primeiroPrevisto === -1 ? undefined : primeiroPrevisto}
              altura={280}
            />
          </Bloco>

          <Bloco
            titulo="Próximos 6 meses"
            destaque={{ valor: formatarReais(totalProximos), detalhe: "a receber" }}
          >
            <table className="h-full w-full text-sm">
              <caption className="sr-only">
                O que entra e o que sobra (depois de saídas e impostos) nos próximos 6 meses
              </caption>
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className="pb-2 text-left font-normal">
                    Mês
                  </th>
                  <th scope="col" className="pb-2 text-right font-normal">
                    Entra
                  </th>
                  <th scope="col" className="pb-2 text-right font-normal">
                    Sobra
                  </th>
                </tr>
              </thead>
              <tbody className="whitespace-nowrap tabular-nums">
                {proximos.map((f) => (
                  <tr key={f.mes} className="border-t border-border">
                    <th scope="row" className="py-2 text-left font-medium">
                      {rotuloMes(f.mes, true)}
                    </th>
                    <td className="py-2 text-right">{formatarReais(f.entra)}</td>
                    <td
                      className={`py-2 text-right font-semibold ${f.lucro < 0 ? "text-negativo-texto" : "text-positivo-texto"}`}
                    >
                      {comSinal(f.lucro)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Bloco>
        </div>

        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <Bloco
            titulo="Métricas da assessoria"
            subtitulo={`Churn e CAC: ${periodo}`}
            className="col-span-2 max-md:col-span-1"
          >
            <div className="grid flex-1 grid-cols-3 grid-rows-2 gap-3 max-md:flex max-md:flex-col max-md:gap-0 max-md:divide-y max-md:divide-border">
              <Metrica
                rotulo="MRR"
                valor={formatarReais(rr.mrr)}
                detalhe={`${rr.clientes} cliente${rr.clientes === 1 ? "" : "s"} · +${novos} / −${perdidos} ${per.tipo === "ano" ? "no ano" : "no período"}`}
                dica="Receita recorrente mensal: soma dos contratos de quem está pagando"
              />
              <Metrica
                rotulo="Ticket médio"
                valor={formatarReais(rr.ticket)}
                detalhe="por cliente, por mês"
                dica="MRR ÷ clientes pagando"
              />
              <Metrica
                rotulo="Churn mensal"
                valor={churn === null ? "—" : porcento(churn)}
                detalhe={`${perdidos} cliente${perdidos === 1 ? "" : "s"} perdido${perdidos === 1 ? "" : "s"} no período`}
                dica="Clientes perdidos ÷ clientes pagando no começo de cada mês (média do período)"
              />
              <Metrica
                rotulo="Permanência média"
                valor={resumo.permanencia === null ? "—" : `${decimal(resumo.permanencia)} meses`}
                detalhe="da entrada até a saída (ou hoje)"
                dica="Média de tempo de casa de todos os clientes que já tiveram contrato"
              />
              <Metrica
                rotulo="LTV"
                valor={ltv === null ? "—" : formatarReais(ltv)}
                detalhe="quanto um cliente deixa, em média"
                dica="Ticket médio × permanência média"
              />
              <Metrica
                rotulo="CAC"
                valor={cac === null ? "—" : formatarReais(cac)}
                detalhe={
                  cac === null
                    ? `${novos} cliente novo no período`
                    : ltv !== null && cac > 0
                      ? `LTV/CAC: ${decimal(ltv / cac)}x`
                      : `${novos} clientes novos no período`
                }
                dica={`Despesas da categoria "${CATEGORIA_AQUISICAO}" no período ÷ clientes novos no período`}
              />
            </div>
          </Bloco>

          <Bloco
            titulo={`Custos de ${curto}`}
            destaque={{
              valor: formatarReais(custoTotal),
              detalhe: doMes.entra
                ? `${porcento(custoTotal / doMes.entra)} das entradas`
                : "sem entradas no período",
            }}
            link={{ href: `/financeiro/pagar?mes=${per.valor}`, texto: "A pagar" }}
          >
            <dl className="flex flex-1 flex-col text-sm">
              {mei ? null : (
                <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="-my-1.5 flex items-center gap-0.5 whitespace-nowrap text-muted-foreground">
                    Impostos {decimal(resumo.aliquota)}%
                    <BotaoImpostos
                      config={{
                        regime: resumo.regime,
                        aliquota: resumo.aliquota,
                        dasCentavos: resumo.dasCentavos,
                        limiteCentavos: resumo.limiteCentavos,
                      }}
                    />
                  </dt>
                  <dd className="flex shrink-0 items-baseline gap-2 tabular-nums">
                    <span className="font-medium">{formatarReais(doMes.impostos)}</span>
                    <span className="w-9 text-right text-xs text-muted-foreground">
                      {custoTotal ? `${Math.round((doMes.impostos / custoTotal) * 100)}%` : "—"}
                    </span>
                  </dd>
                </div>
              )}
              {categorias.map((c) => linhaCusto(c.nome, c.total, c.total / (custoTotal || 1)))}
              {outras ? linhaCusto("Outras", outras, outras / (custoTotal || 1)) : null}
              {categorias.length === 0 ? (
                <div className="py-2.5 text-muted-foreground">Nenhuma despesa no período.</div>
              ) : null}
              {mei ? (
                <div className="mt-auto flex flex-col gap-1.5 pt-3">
                  <dt className="flex items-baseline justify-between gap-3">
                    <a href="/financeiro/empresa" className="font-semibold hover:underline">
                      Limite do MEI em {ano}
                    </a>
                    <span
                      className={`text-xs font-semibold tabular-nums ${usoLimite > 1 ? "text-negativo-texto" : "text-muted-foreground"}`}
                    >
                      {porcento(usoLimite)}
                    </span>
                  </dt>
                  <dd className="flex flex-col gap-1.5">
                    <span
                      className="h-2 overflow-hidden rounded-full bg-[var(--grafico-trilho)]"
                      aria-hidden
                    >
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.min(100, usoLimite * 100)}%`,
                          backgroundColor: corLimite,
                        }}
                      />
                    </span>
                    <span
                      className={`text-xs ${usoLimite > 1 ? "font-medium text-negativo-texto" : "text-muted-foreground"}`}
                    >
                      {formatarReais(previstoAno)} previstos de{" "}
                      {formatarReais(resumo.limiteCentavos)}
                      {usoLimite > 1
                        ? " · passa do limite do MEI"
                        : usoLimite > 0.8
                          ? " · perto do limite"
                          : ""}{" "}
                      · {formatarReais(recebidoAno)} já recebidos
                    </span>
                  </dd>
                </div>
              ) : null}
              <div
                className={`flex items-baseline justify-between gap-3 border-t border-border pt-3 ${mei ? "" : "mt-auto"}`}
              >
                <dt className="font-semibold">Margem líquida</dt>
                <dd
                  className={`font-titulo text-lg font-bold tabular-nums ${doMes.lucro < 0 ? "text-negativo-texto" : "text-positivo-texto"}`}
                >
                  {doMes.entra ? porcento(doMes.lucro / doMes.entra) : "—"}
                </dd>
              </div>
            </dl>
          </Bloco>
        </div>
      </div>
    </Pagina>
  );
}
