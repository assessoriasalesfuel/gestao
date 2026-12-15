import { Bloco, Indicador, rotuloMes } from "@/componentes/graficos/blocos";
import { BarrasHorizontais, GraficoMensal } from "@/componentes/graficos/graficos";
import { Pagina } from "@/componentes/layout/pagina";
import { AtalhosPeriodo } from "@/componentes/ui/atalhos-periodo";
import { exigirUsuario } from "@/lib/dono";
import { hojeIso } from "@/lib/formatacao";
import { INFO_STATUS_CLIENTE, STATUS_DA_JORNADA } from "@/lib/status-cliente";
import { ROTULO_ORIGEM } from "@/modulos/clientes/opcoes";
import { INICIO_DOS_DADOS, somarMeses } from "@/modulos/financeiro/opcoes";

import {
  checklistsAtrasados,
  clientesPorStatus,
  evolucaoCarteira,
  origemDosNovos,
} from "./consultas";

const maiorMes = (a: string, b: string) => (a > b ? a : b);

/**
 * Painel inicial (Partes 14 e 18): a empresa pelos CLIENTES e pela OPERAÇÃO (dinheiro fica no
 * Financeiro). Poucos blocos e gráficos grandes: cada gráfico de mês ocupa 2/3 da largura.
 */

const ALTURA_GRAFICO = 260;

/** Atalhos de período do Painel (Parte 31): olhar a carteira por janelas, não por calendário. */
const JANELAS = [
  { valor: "mes", rotulo: "Este mês", meses: 1 },
  { valor: "3m", rotulo: "3 meses", meses: 3 },
  { valor: "6m", rotulo: "6 meses", meses: 6 },
  { valor: "12m", rotulo: "12 meses", meses: 12 },
  { valor: "tudo", rotulo: "Tudo", meses: 0 },
] as const;

export async function PaginaPainel({ janela }: { janela?: string }) {
  const usuario = await exigirUsuario();
  const hoje = hojeIso();

  // Janela (Parte 31): os últimos N meses até o mês atual (ou desde o início dos dados). Em
  // "Este mês", os números são do mês e o gráfico mostra os últimos 6 meses para comparar.
  const escolhida = JANELAS.find((j) => j.valor === janela) ?? JANELAS[3];
  const ate = maiorMes(hoje.slice(0, 7), INICIO_DOS_DADOS);
  const desde = (n: number) => maiorMes(somarMeses(ate, -(n - 1)), INICIO_DOS_DADOS);
  const dePeriodo = escolhida.meses ? desde(escolhida.meses) : INICIO_DOS_DADOS;
  const deGrafico = escolhida.valor === "mes" ? desde(6) : dePeriodo;
  const per = { de: dePeriodo, ate };

  const [status, atrasados, evolucao, origens] = await Promise.all([
    clientesPorStatus(usuario),
    checklistsAtrasados(usuario, hoje),
    evolucaoCarteira(usuario, deGrafico, ate, hoje),
    origemDosNovos(usuario, per.de, per.ate),
  ]);

  const atual = evolucao.at(-1) ?? { mes: ate, carteira: 0, novos: 0, saidas: 0 };
  const anterior = evolucao.at(-2);
  const primeiro = evolucao[0];
  // Novos e saídas do período escolhido (um mês ou o ano todo).
  const doPeriodo = evolucao.filter((m) => m.mes >= per.de && m.mes <= per.ate);
  const novosPeriodo = doPeriodo.reduce((a, m) => a + m.novos, 0);
  const saidasPeriodo = doPeriodo.reduce((a, m) => a + m.saidas, 0);
  const noPeriodo =
    escolhida.valor === "mes"
      ? `em ${rotuloMes(ate)}`
      : escolhida.valor === "tudo"
        ? `desde ${rotuloMes(INICIO_DOS_DADOS, true)}`
        : per.de === ate
          ? `em ${rotuloMes(ate)}`
          : `de ${rotuloMes(per.de, true)} a ${rotuloMes(ate, true)}`;
  const sinal = (v: number) => (v > 0 ? `+${v}` : String(v));
  const tom = (v: number) => (v > 0 ? "positivo" : v < 0 ? "negativo" : undefined);

  const variacao = anterior ? atual.carteira - anterior.carteira : 0;
  const emImplantacao = (status.onboarding ?? 0) + (status.implantacao ?? 0);
  const totalNovos12 = evolucao.reduce((a, m) => a + m.novos, 0);
  const totalSaidas12 = evolucao.reduce((a, m) => a + m.saidas, 0);
  const totalOrigens = origens.reduce((a, o) => a + o.total, 0);
  const mudanca12 = primeiro ? atual.carteira - primeiro.carteira : 0;
  const saldo12 = totalNovos12 - totalSaidas12;
  const meses = evolucao.map((m) => rotuloMes(m.mes, true));
  const textoJanela =
    evolucao.length === 1
      ? `em ${rotuloMes(evolucao[0]!.mes, true)}`
      : `de ${rotuloMes(evolucao[0]?.mes ?? ate, true)} a ${rotuloMes(ate, true)}`;

  return (
    <Pagina
      titulo="Painel"
      acoes={<AtalhosPeriodo opcoes={JANELAS} atual={escolhida.valor} endereco="/" />}
    >
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-4 gap-5 max-md:grid-cols-2 max-md:gap-3">
          <Indicador
            rotulo="Clientes na carteira"
            valor={String(atual.carteira)}
            detalhe={anterior ? `${sinal(variacao)} desde ${rotuloMes(anterior.mes)}` : undefined}
            dica="Clientes em onboarding, implantação, ativos, pausados ou em aviso prévio"
            href="/clientes/quadro"
          />
          <Indicador
            rotulo={escolhida.valor === "mes" ? "Novos no mês" : "Novos no período"}
            valor={String(novosPeriodo)}
            tom={novosPeriodo ? "positivo" : undefined}
            detalhe={noPeriodo}
          />
          <Indicador
            rotulo={escolhida.valor === "mes" ? "Saídas no mês" : "Saídas no período"}
            valor={String(saidasPeriodo)}
            tom={saidasPeriodo ? "negativo" : undefined}
            detalhe={noPeriodo}
            href="/clientes?status=cancelado"
          />
          <Indicador
            rotulo="Em onboarding e implantação"
            valor={String(emImplantacao)}
            detalhe={atrasados.length ? `${atrasados.length} com item atrasado` : "Tudo em dia"}
            href="/acompanhamento/onboarding"
          />
        </div>

        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <Bloco
            titulo="Evolução da carteira"
            destaque={{
              valor: `${sinal(mudanca12)} cliente${Math.abs(mudanca12) === 1 ? "" : "s"}`,
              detalhe: primeiro
                ? `${textoJanela} · de ${primeiro.carteira} para ${atual.carteira}`
                : undefined,
              tom: tom(mudanca12),
            }}
            className="col-span-2 max-md:col-span-1"
          >
            <GraficoMensal
              titulo="Clientes na carteira no fim de cada mês do período"
              categorias={meses}
              series={[
                {
                  nome: "Clientes na carteira",
                  cor: "var(--grafico-entrou)",
                  tipo: "area",
                  valores: evolucao.map((m) => m.carteira),
                },
              ]}
              formato="numero"
              altura={ALTURA_GRAFICO}
            />
          </Bloco>
          <Bloco titulo="Clientes por status" link={{ href: "/clientes/quadro", texto: "Jornada" }}>
            <BarrasHorizontais
              titulo="Clientes por status"
              itens={STATUS_DA_JORNADA.map((s) => ({
                rotulo: INFO_STATUS_CLIENTE[s].rotulo,
                valor: status[s] ?? 0,
                cor: `var(--status-${INFO_STATUS_CLIENTE[s].cor}-ponto)`,
                href: `/clientes?status=${s}`,
              }))}
            />
          </Bloco>
        </div>

        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <Bloco
            titulo="Entradas e saídas de clientes"
            destaque={{
              valor: `${sinal(saldo12)} de saldo`,
              detalhe: `${textoJanela} · ${totalNovos12} entraram, ${totalSaidas12} saíram`,
              tom: tom(saldo12),
            }}
            className="col-span-2 max-md:col-span-1"
          >
            <GraficoMensal
              titulo="Clientes que fecharam (acima do zero) e que cancelaram (abaixo), por mês"
              categorias={meses}
              series={[
                {
                  nome: "Entraram",
                  cor: "var(--grafico-entrou)",
                  tipo: "barra",
                  empilhar: true,
                  valores: evolucao.map((m) => m.novos),
                },
                {
                  nome: "Saíram",
                  cor: "var(--grafico-saiu)",
                  tipo: "barra",
                  empilhar: true,
                  valores: evolucao.map((m) => -m.saidas),
                },
              ]}
              rodapeDica={evolucao.map((m) => `Saldo: ${sinal(m.novos - m.saidas)}`)}
              formato="numero"
              altura={ALTURA_GRAFICO - 20}
            />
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
    </Pagina>
  );
}
