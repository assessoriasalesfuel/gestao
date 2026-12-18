import Link from "next/link";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  HandCoinsIcon,
  HourglassIcon,
  ListChecksIcon,
  ReceiptIcon,
  type LucideIcon,
} from "lucide-react";

import { Bloco, Indicador, rotuloMes } from "@/componentes/graficos/blocos";
import { BarrasHorizontais } from "@/componentes/graficos/graficos";
import { Pagina } from "@/componentes/layout/pagina";
import { AtalhosPeriodo } from "@/componentes/ui/atalhos-periodo";
import { formatarReais } from "@/lib/dinheiro";
import { exigirUsuario } from "@/lib/dono";
import { diasEntre, formatarData, hojeIso, somarDias } from "@/lib/formatacao";
import { INFO_STATUS_CLIENTE } from "@/lib/status-cliente";
import { INFO_FASE } from "@/modulos/acompanhamento/opcoes";
import { ROTULO_ORIGEM } from "@/modulos/clientes/opcoes";
import { garantirCobrancas } from "@/modulos/financeiro/consultas";
import { garantirDespesas } from "@/modulos/financeiro/consultas-despesas";
import { receitaRecorrente } from "@/modulos/financeiro/consultas-resumo";
import { INICIO_DOS_DADOS, somarMeses } from "@/modulos/financeiro/opcoes";

import {
  agendaDosProximosDias,
  evolucaoCarteira,
  origemDosNovos,
  precisaDeAtencao,
  type ItemAgenda,
  type ItemAtencao,
} from "./consultas";

const maiorMes = (a: string, b: string) => (a > b ? a : b);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Painel (18/12/2026): o que precisa de mim agora e a saúde da assessoria. Não repete o
 * Financeiro (dinheiro em detalhe) nem a Jornada (clientes por etapa):
 * - Saúde: carteira, receita recorrente (MRR), entradas e saídas, comparadas ao mês anterior.
 * - Precisa de atenção: cobranças e contas atrasadas, checklists atrasados, aviso prévio vencido e
 *   clientes parados demais na mesma etapa (sempre "agora", não depende do período).
 * - Próximos 7 dias: o que vence para receber, pagar e fazer.
 * - De onde vêm os clientes (do período).
 */

/** Atalhos de período do Painel: valem para a saúde e a origem; o resto é sempre "agora". */
const JANELAS = [
  { valor: "mes", rotulo: "Este mês", meses: 1 },
  { valor: "3m", rotulo: "3 meses", meses: 3 },
  { valor: "6m", rotulo: "6 meses", meses: 6 },
  { valor: "12m", rotulo: "12 meses", meses: 12 },
  { valor: "tudo", rotulo: "Tudo", meses: 0 },
] as const;

const DIAS_AGENDA = 7;

export async function PaginaPainel({ janela }: { janela?: string }) {
  const usuario = await exigirUsuario();
  const hoje = hojeIso();
  // Cobranças e despesas fixas do mês são criadas na primeira visita (como no Financeiro).
  await Promise.all([garantirCobrancas(usuario, hoje), garantirDespesas(usuario, hoje)]);

  // Sem escolha no endereço (ao entrar ou voltar ao Painel), mostra sempre o mês atual.
  const escolhida = JANELAS.find((j) => j.valor === janela) ?? JANELAS[0];
  const ate = maiorMes(hoje.slice(0, 7), INICIO_DOS_DADOS);
  const de = escolhida.meses
    ? maiorMes(somarMeses(ate, -(escolhida.meses - 1)), INICIO_DOS_DADOS)
    : INICIO_DOS_DADOS;
  // Um mês antes do período, para comparar ("+2 desde novembro").
  const base = maiorMes(somarMeses(de, -1), INICIO_DOS_DADOS);
  const fimAgenda = somarDias(hoje, DIAS_AGENDA - 1);

  const [evolucao, rr, atencao, agenda, origens] = await Promise.all([
    evolucaoCarteira(usuario, base, ate, hoje),
    // Só o mês atual e o anterior ao período (para comparar): bem mais rápido que 12 meses.
    receitaRecorrente(usuario, ate, hoje, Math.min(12, (escolhida.meses || 12) + 1)),
    precisaDeAtencao(usuario, hoje),
    agendaDosProximosDias(usuario, hoje, fimAgenda),
    origemDosNovos(usuario, de, ate),
  ]);

  const atual = evolucao.at(-1) ?? { mes: ate, carteira: 0, novos: 0, saidas: 0 };
  const antes = base < de ? evolucao.find((m) => m.mes === base) : undefined;
  const doPeriodo = evolucao.filter((m) => m.mes >= de);
  const novos = doPeriodo.reduce((a, m) => a + m.novos, 0);
  const saidas = doPeriodo.reduce((a, m) => a + m.saidas, 0);
  const mrrAntes = antes ? rr.meses.find((m) => m.mes === base)?.mrr : undefined;

  const noPeriodo =
    escolhida.valor === "mes"
      ? `em ${rotuloMes(ate)}`
      : escolhida.valor === "tudo"
        ? `desde ${rotuloMes(INICIO_DOS_DADOS, true)}`
        : `de ${rotuloMes(de, true)} a ${rotuloMes(ate, true)}`;
  const desdeBase = antes ? ` desde ${rotuloMes(base)}` : "";
  const sinal = (v: number) => (v > 0 ? `+${v}` : String(v));
  const sinalReais = (v: number) => `${v >= 0 ? "+" : "−"}${formatarReais(Math.abs(v))}`;
  const totalOrigens = origens.reduce((a, o) => a + o.total, 0);

  return (
    <Pagina
      titulo="Painel"
      acoes={<AtalhosPeriodo opcoes={JANELAS} atual={escolhida.valor} endereco="/" />}
    >
      <div className="flex flex-col gap-6 max-md:gap-3">
        <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-md:gap-3">
          <Indicador
            rotulo="Clientes na carteira"
            valor={String(atual.carteira)}
            detalhe={antes ? `${sinal(atual.carteira - antes.carteira)}${desdeBase}` : undefined}
            dica="Clientes em onboarding, implantação, ativos, pausados ou em aviso prévio"
            href="/clientes/quadro"
          />
          <Indicador
            rotulo="Receita recorrente"
            valor={formatarReais(rr.mrr)}
            detalhe={
              mrrAntes !== undefined
                ? `${sinalReais(rr.mrr - mrrAntes)}${desdeBase}`
                : `${plural(rr.clientes, "cliente pagando", "clientes pagando")}`
            }
            dica="MRR: soma das mensalidades de quem está pagando hoje"
          />
          <Indicador
            rotulo={escolhida.valor === "mes" ? "Entraram no mês" : "Entraram"}
            valor={String(novos)}
            tom={novos ? "positivo" : undefined}
            detalhe={noPeriodo}
            dica="Clientes que fecharam contrato no período"
          />
          <Indicador
            rotulo={escolhida.valor === "mes" ? "Saíram no mês" : "Saíram"}
            valor={String(saidas)}
            tom={saidas ? "negativo" : undefined}
            detalhe={
              escolhida.valor === "mes" && rr.churn
                ? `churn de ${(rr.churn * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`
                : noPeriodo
            }
            dica="Clientes cancelados no período (churn: perdidos ÷ pagantes no começo do mês)"
            href="/clientes?status=cancelado"
          />
        </div>

        <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-5 max-lg:grid-cols-1 max-md:gap-3">
          <Bloco titulo="Precisa de atenção" subtitulo="O que passou do prazo ou parou demais">
            <ListaAtencao itens={atencao} hoje={hoje} ano={ate.slice(0, 4)} />
          </Bloco>
          <div className="flex flex-col gap-5 max-md:gap-3">
            <Bloco titulo="Próximos 7 dias" subtitulo="O que vence para receber, pagar e fazer">
              <Agenda itens={agenda} hoje={hoje} />
            </Bloco>
            <Bloco titulo="De onde vêm os clientes" subtitulo={`Quem fechou ${noPeriodo}`}>
              <BarrasHorizontais
                titulo="Origem dos novos clientes"
                vazio={`Nenhum cliente novo ${noPeriodo}.`}
                itens={origens.map((o) => ({
                  rotulo: ROTULO_ORIGEM[o.origem],
                  valor: o.total,
                  parte: totalOrigens ? o.total / totalOrigens : 0,
                }))}
              />
            </Bloco>
          </div>
        </div>
      </div>
    </Pagina>
  );
}

/** Ícone redondo na cor de um status (ex.: vermelho para atraso). */
function Selo({ Icone, cor }: { Icone: LucideIcon; cor: string }) {
  return (
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-lg"
      style={{ backgroundColor: `var(--status-${cor}-fundo)`, color: `var(--status-${cor}-texto)` }}
    >
      <Icone className="size-4" />
    </span>
  );
}

function Linha({
  href,
  Icone,
  cor,
  titulo,
  detalhe,
  valor,
}: {
  href: string;
  Icone: LucideIcon;
  cor: string;
  titulo: string;
  detalhe: string;
  valor?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 outline-none hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <Selo Icone={Icone} cor={cor} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold max-md:line-clamp-2 max-md:whitespace-normal">
            {titulo}
          </span>
          <span className="truncate text-xs text-muted-foreground max-md:whitespace-normal">
            {detalhe}
          </span>
        </span>
        {valor ? (
          <span className="text-sm font-semibold whitespace-nowrap text-negativo-texto tabular-nums">
            {valor}
          </span>
        ) : null}
        <ChevronRightIcon className="size-4 shrink-0 text-texto-3 max-md:hidden" aria-hidden />
      </Link>
    </li>
  );
}

/** Até quantos clientes com cobrança atrasada aparecem um a um (o resto vira uma linha só). */
const MAX_COBRANCAS = 5;

function ListaAtencao({ itens, hoje, ano }: { itens: ItemAtencao[]; hoje: string; ano: string }) {
  if (!itens.length) {
    return (
      <p className="flex items-center gap-3 rounded-xl bg-muted/60 px-4 py-6 text-sm text-muted-foreground">
        <CheckCircle2Icon className="size-5 text-positivo-texto" aria-hidden />
        Tudo em dia: nada atrasado nem parado.
      </p>
    );
  }
  const atraso = (desde: string) => {
    const d = diasEntre(desde, hoje);
    return d === 1 ? "há 1 dia" : `há ${d} dias`;
  };
  const cobrancas = itens.filter((i) => i.tipo === "cobranca");
  const resto: ItemAtencao[] = cobrancas.slice(MAX_COBRANCAS);
  const visiveis = itens.filter((i) => !resto.includes(i));
  const linhaMais = cobrancas.length - resto.length; // posição da linha "Mais N clientes"
  return (
    <ul className="flex flex-col divide-y divide-border">
      {visiveis.slice(0, linhaMais).map((i) => desenharAtencao(i, atraso))}
      {resto.length ? (
        <Linha
          href={`/financeiro/receber?mes=${ano}&situacao=atrasada`}
          Icone={HandCoinsIcon}
          cor="cancelado"
          titulo={`Mais ${plural(resto.length, "cliente", "clientes")} com cobrança atrasada`}
          detalhe="Ver todas em A receber"
          valor={formatarReais(
            resto.reduce((t, i) => t + (i.tipo === "cobranca" ? i.centavos : 0), 0),
          )}
        />
      ) : null}
      {visiveis.slice(linhaMais).map((i) => desenharAtencao(i, atraso))}
    </ul>
  );
}

function desenharAtencao(i: ItemAtencao, atraso: (desde: string) => string) {
  {
    switch (i.tipo) {
      case "cobranca":
        return (
          <Linha
            key={`c-${i.id}`}
            href={`/clientes/${i.id}`}
            Icone={HandCoinsIcon}
            cor="cancelado"
            titulo={i.empresa}
            detalhe={`${plural(i.qtd, "cobrança atrasada", "cobranças atrasadas")} · vencida ${atraso(i.desde)}`}
            valor={formatarReais(i.centavos)}
          />
        );
      case "despesa":
        return (
          <Linha
            key="despesas"
            href="/financeiro/pagar?situacao=atrasada"
            Icone={ReceiptIcon}
            cor="cancelado"
            titulo="Contas a pagar atrasadas"
            detalhe={`${plural(i.qtd, "conta", "contas")} · a mais antiga venceu ${atraso(i.desde)}`}
            valor={formatarReais(i.centavos)}
          />
        );
      case "checklist":
        return (
          <Linha
            key={`k-${i.id}`}
            href={`${INFO_FASE[i.fase].endereco}/${i.id}`}
            Icone={ListChecksIcon}
            cor="aviso"
            titulo={i.empresa}
            detalhe={`${plural(i.qtd, "tarefa atrasada", "tarefas atrasadas")} ${i.fase === "onboarding" ? "no onboarding" : "na implantação"}`}
          />
        );
      case "aviso":
        return (
          <Linha
            key={`a-${i.id}`}
            href={`/clientes/${i.id}`}
            Icone={CalendarClockIcon}
            cor="aviso"
            titulo={i.empresa}
            detalhe={`Aviso prévio terminou em ${formatarData(i.fim)}: confirme o cancelamento`}
          />
        );
      case "parado":
        return (
          <Linha
            key={`p-${i.id}`}
            href={`/clientes/${i.id}`}
            Icone={HourglassIcon}
            cor="pausado"
            titulo={i.empresa}
            detalhe={`Há ${i.dias} dias em "${INFO_STATUS_CLIENTE[i.status].rotulo}"`}
          />
        );
    }
  }
}

const DIA_SEMANA = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });

function nomeDoDia(data: string, hoje: string) {
  const d = diasEntre(hoje, data);
  if (d === 0) return "Hoje";
  if (d === 1) return "Amanhã";
  const semana = DIA_SEMANA.format(new Date(`${data}T12:00:00Z`)).replace(".", "");
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${formatarData(data).slice(0, 5)}`;
}

function Agenda({ itens, hoje }: { itens: ItemAgenda[]; hoje: string }) {
  if (!itens.length) {
    return <p className="text-sm text-muted-foreground">Nada vence nos próximos 7 dias.</p>;
  }
  const dias = [...new Set(itens.map((i) => i.data))];
  return (
    <div className="flex flex-col gap-4">
      {dias.map((dia) => (
        <section key={dia} className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold tracking-wide text-texto-3 uppercase">
            {nomeDoDia(dia, hoje)}
          </h3>
          <ul className="flex flex-col gap-1">
            {agrupar(itens.filter((i) => i.data === dia)).map((i, n) => (
              <ItemDaAgenda key={`${dia}-${n}`} i={i} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

type Grupo = {
  tipo: "grupo";
  sentido: "receber" | "pagar";
  qtd: number;
  centavos: number;
  nomes: string;
};

/** Mais de 2 recebimentos (ou contas) no mesmo dia viram uma linha com o total. */
function agrupar(doDia: ItemAgenda[]): (ItemAgenda | Grupo)[] {
  const saida: (ItemAgenda | Grupo)[] = [];
  for (const sentido of ["receber", "pagar"] as const) {
    const deste = doDia.filter((i) => i.tipo === sentido);
    if (deste.length > 2) {
      saida.push({
        tipo: "grupo",
        sentido,
        qtd: deste.length,
        centavos: deste.reduce((t, i) => t + (i.tipo === sentido ? i.centavos : 0), 0),
        nomes: deste
          .map((i) => (i.tipo === "receber" ? i.empresa : i.tipo === "pagar" ? i.descricao : ""))
          .join(", "),
      });
    } else saida.push(...deste);
  }
  return [...saida, ...doDia.filter((i) => i.tipo === "tarefa" || i.tipo === "aviso")];
}

function ItemDaAgenda({ i }: { i: ItemAgenda | Grupo }) {
  const base =
    "flex items-center gap-2.5 rounded-lg px-2 py-1.5 -mx-2 text-sm outline-none hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/40";
  const icone = (Icone: LucideIcon, classe: string) => (
    <Icone className={`size-4 shrink-0 ${classe}`} aria-hidden />
  );
  const texto = (titulo: string, detalhe: string) => (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate font-medium">{titulo}</span>
      <span className="truncate text-xs text-muted-foreground">{detalhe}</span>
    </span>
  );
  switch (i.tipo) {
    case "grupo": {
      const receber = i.sentido === "receber";
      return (
        <li>
          <Link href={receber ? "/financeiro/receber" : "/financeiro/pagar"} className={base}>
            {icone(
              receber ? ArrowDownLeftIcon : ArrowUpRightIcon,
              receber ? "text-positivo-texto" : "text-negativo-texto",
            )}
            {texto(receber ? `Receber de ${i.qtd} clientes` : `${i.qtd} contas a pagar`, i.nomes)}
            <span
              className={`font-semibold whitespace-nowrap tabular-nums ${receber ? "text-positivo-texto" : "text-negativo-texto"}`}
            >
              {receber ? "+" : "−"}
              {formatarReais(i.centavos)}
            </span>
          </Link>
        </li>
      );
    }
    case "receber":
      return (
        <li>
          <Link href={`/clientes/${i.clienteId}`} className={base}>
            {icone(ArrowDownLeftIcon, "text-positivo-texto")}
            {texto(i.empresa, i.descricao)}
            <span className="font-semibold whitespace-nowrap text-positivo-texto tabular-nums">
              +{formatarReais(i.centavos)}
            </span>
          </Link>
        </li>
      );
    case "pagar":
      return (
        <li>
          <Link href="/financeiro/pagar" className={base}>
            {icone(ArrowUpRightIcon, "text-negativo-texto")}
            {texto(i.descricao, "Conta a pagar")}
            <span className="font-semibold whitespace-nowrap text-negativo-texto tabular-nums">
              −{formatarReais(i.centavos)}
            </span>
          </Link>
        </li>
      );
    case "tarefa":
      return (
        <li>
          <Link href={`${INFO_FASE[i.fase].endereco}/${i.checklistId}`} className={base}>
            {icone(ListChecksIcon, "text-accent-foreground")}
            {texto(i.titulo, i.empresa)}
          </Link>
        </li>
      );
    case "aviso":
      return (
        <li>
          <Link href={`/clientes/${i.clienteId}`} className={base}>
            {icone(CalendarClockIcon, "text-[var(--status-aviso-texto)]")}
            {texto(i.empresa, "Último dia do aviso prévio")}
          </Link>
        </li>
      );
  }
}
