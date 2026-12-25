import { cn } from "cn";
import { obterEncargos } from "@/modulos/financeiro/empresa/empresa";
import { calcularEncargosDas } from "@/modulos/financeiro/encargos";
import { selicMensal } from "@/modulos/financeiro/empresa/selic";
import { notFound } from "next/navigation";
import { ReceiptIcon, SearchXIcon } from "lucide-react";

import { ConteudoVazio, Pagina } from "@/componentes/layout/pagina";
import { Etiqueta } from "@/componentes/marca/etiqueta-status";
import { CampoBusca, FiltroLista, SeletorPeriodo } from "@/componentes/ui/filtros";
import {
  Tabela,
  TabelaCabecalho,
  TabelaCelula,
  TabelaCorpo,
  TabelaLinha,
  TabelaTitulo,
  NO_CELULAR,
  SoCelular,
} from "@/componentes/ui/tabela";
import { exigirUsuario } from "@/lib/dono";
import { formatarReais } from "@/lib/dinheiro";
import { diasEntre, formatarData, hojeIso } from "@/lib/formatacao";
import { itemDoMenu } from "@/lib/navegacao";
import { lerOpcao, lerParametro } from "@/lib/parametros-url";
import { anosDisponiveis, limitesDeMes, lerPeriodo } from "@/lib/periodo";
import { BotaoExportar } from "@/modulos/financeiro/botao-exportar";
import {
  AcoesLinhaDespesa,
  BotaoNovaDespesa,
} from "@/modulos/financeiro/pagar/acoes-linha-despesa";
import {
  garantirDespesas,
  listarCategorias,
  listarDespesas,
  totaisDespesasDoMes,
} from "@/modulos/financeiro/pagar/consultas-despesas";
import {
  INFO_SITUACAO,
  podeFinanceiro,
  ROTULO_FORMA,
  situacaoDaCobranca,
  SITUACOES_COBRANCA,
} from "@/modulos/financeiro/opcoes";
import { GRADE_NUMEROS, Numero } from "@/modulos/financeiro/pecas";
import { VisaoPagar } from "@/modulos/financeiro/pagar/visao-pagar";

export default async function PaginaAPagar({ searchParams }: PageProps<"/financeiro/pagar">) {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) notFound();
  const hoje = hojeIso();
  const [, encargosCfg] = await Promise.all([
    garantirDespesas(usuario, hoje),
    obterEncargos(usuario),
  ]);

  const p = await searchParams;
  // Período (Parte 29): um mês (padrão: o atual) ou o ano todo.
  const per = lerPeriodo(lerParametro(p, "mes"), hoje, "mes");
  const mes = per.valor;
  const limites = limitesDeMes(hoje);
  const categorias = await listarCategorias(usuario);
  const categoriaParam = lerParametro(p, "categoria");
  const filtros = {
    mes,
    situacao: lerOpcao(p, "situacao", SITUACOES_COBRANCA),
    categoriaId: categorias.some((c) => c.id === categoriaParam) ? categoriaParam : undefined,
    busca: lerParametro(p, "busca"),
    hoje,
  };

  const [linhas, totais] = await Promise.all([
    listarDespesas(usuario, filtros),
    totaisDespesasDoMes(usuario, mes, hoje),
  ]);
  // DAS do MEI atrasado: multa e juros da Receita (a Selic só é buscada se houver algum).
  const ehDasAtrasado = (d: (typeof linhas)[number]) =>
    Boolean(encargosCfg.dasRecorrenteId) &&
    d.recorrenteId === encargosCfg.dasRecorrenteId &&
    situacaoDaCobranca(d, hoje) === "atrasada";
  const dasAtrasados = linhas.filter(ehDasAtrasado);
  const selic = dasAtrasados.length
    ? await selicMensal(
        dasAtrasados.reduce((m, d) => (d.vencimento < m ? d.vencimento : m), hoje).slice(0, 7),
      )
    : null;
  const ativas = categorias.filter((c) => c.ativa).map(({ id, nome }) => ({ id, nome }));
  const filtrando = filtros.situacao || filtros.busca || filtros.categoriaId;

  return (
    <Pagina
      titulo="Financeiro"
      abas={itemDoMenu("/financeiro/pagar").abas}
      acoes={
        <>
          <VisaoPagar atual="contas" />
          <BotaoExportar tipo="pagar" mes={mes} />
          <BotaoNovaDespesa categorias={ativas} />
        </>
      }
    >
      <div className="flex flex-1 flex-col gap-4">
        <div className={GRADE_NUMEROS}>
          <Numero
            rotulo={`A pagar ${per.tipo === "ano" ? "no ano (já lançado)" : "no mês"}`}
            valor={formatarReais(totais.aPagar)}
          />
          <Numero rotulo="Pago" valor={formatarReais(totais.pago)} />
          <Numero
            rotulo={`Em atraso${totais.atrasadas ? ` (${totais.atrasadas})` : ""}`}
            valor={formatarReais(totais.atraso)}
            destaque={totais.atraso ? "text-negativo-texto" : undefined}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SeletorPeriodo
            anos={anosDisponiveis(hoje)}
            atual={mes}
            min={limites.min}
            max={limites.max}
          />
          <FiltroLista
            nome="situacao"
            rotulo="Situação"
            opcoes={SITUACOES_COBRANCA.map((s) => ({ valor: s, rotulo: INFO_SITUACAO[s].rotulo }))}
          />
          <FiltroLista
            nome="categoria"
            rotulo="Categoria"
            opcoes={categorias.map((c) => ({ valor: c.id, rotulo: c.nome }))}
          />
          <CampoBusca rotulo="Buscar despesa ou fornecedor" className="min-w-64 flex-1" />
        </div>

        {linhas.length === 0 ? (
          <ConteudoVazio
            Icone={filtrando ? SearchXIcon : ReceiptIcon}
            texto={filtrando ? "Nenhuma despesa com esses filtros." : "Nenhuma despesa neste mês."}
          />
        ) : (
          <Tabela>
            <TabelaCabecalho>
              <tr>
                <TabelaTitulo>Vence</TabelaTitulo>
                <TabelaTitulo>Descrição</TabelaTitulo>
                <TabelaTitulo>Categoria</TabelaTitulo>
                <TabelaTitulo className="text-right">Valor</TabelaTitulo>
                <TabelaTitulo>Situação</TabelaTitulo>
                <TabelaTitulo className="w-0">
                  <span className="sr-only">Ações</span>
                </TabelaTitulo>
              </tr>
            </TabelaCabecalho>
            <TabelaCorpo>
              {linhas.map((d) => {
                const situacao = situacaoDaCobranca(d, hoje);
                const info = INFO_SITUACAO[situacao];
                const complemento =
                  situacao === "atrasada"
                    ? `${diasEntre(d.vencimento, hoje)} d`
                    : situacao === "paga" && d.pagoEm
                      ? `${formatarData(d.pagoEm).slice(0, 5)}${d.formaPagamento ? ` · ${ROTULO_FORMA[d.formaPagamento]}` : ""}`
                      : undefined;
                const encargos = ehDasAtrasado(d)
                  ? calcularEncargosDas(d.valorCentavos, d.vencimento, hoje, selic)
                  : null;
                return (
                  <TabelaLinha key={d.id}>
                    <TabelaCelula
                      className={cn(
                        "whitespace-nowrap text-muted-foreground tabular-nums",
                        NO_CELULAR.oculta,
                      )}
                    >
                      {formatarData(d.vencimento)}
                    </TabelaCelula>
                    <TabelaCelula
                      title={d.motivoCancelamento ?? d.observacao ?? undefined}
                      className={NO_CELULAR.titulo}
                    >
                      <span className="font-medium">{d.descricao}</span>
                      {d.recorrenteId ? (
                        <span className="ml-2 text-xs text-texto-3">fixa</span>
                      ) : null}
                      {d.fornecedor ? (
                        <span className="block text-sm text-muted-foreground max-md:hidden">
                          {d.fornecedor}
                        </span>
                      ) : null}
                    </TabelaCelula>
                    <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.linha2Larga)}>
                      <SoCelular>{formatarData(d.vencimento)} · </SoCelular>
                      {d.categoria}
                    </TabelaCelula>
                    <TabelaCelula
                      className={cn(
                        "text-right font-medium whitespace-nowrap tabular-nums",
                        NO_CELULAR.valor,
                      )}
                    >
                      {encargos ? (
                        <span className="flex flex-col items-end">
                          <span className="text-negativo-texto">
                            {formatarReais(encargos.totalCentavos)}
                          </span>
                          <span className="text-xs font-normal text-muted-foreground">
                            {formatarReais(d.valorCentavos)} + multa e juros
                          </span>
                        </span>
                      ) : (
                        formatarReais(d.valorCentavos)
                      )}
                    </TabelaCelula>
                    <TabelaCelula className={NO_CELULAR.etiquetaBaixo}>
                      <Etiqueta cor={info.cor} rotulo={info.rotulo} complemento={complemento} />
                    </TabelaCelula>
                    <TabelaCelula className={cn("text-right", NO_CELULAR.acoesBaixo)}>
                      <AcoesLinhaDespesa
                        categorias={ativas}
                        d={{
                          id: d.id,
                          descricao: d.descricao,
                          categoriaId: d.categoriaId,
                          categoria: d.categoria,
                          fornecedor: d.fornecedor,
                          observacao: d.observacao,
                          vencimento: d.vencimento,
                          valorCentavos: d.valorCentavos,
                          fixa: Boolean(d.recorrenteId),
                          situacao,
                          encargos: encargos ?? undefined,
                        }}
                      />
                    </TabelaCelula>
                  </TabelaLinha>
                );
              })}
            </TabelaCorpo>
          </Tabela>
        )}
      </div>
    </Pagina>
  );
}
