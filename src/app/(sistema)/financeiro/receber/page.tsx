import { cn } from "cn";
import { obterEncargos } from "@/modulos/financeiro/empresa/empresa";
import { calcularEncargos } from "@/modulos/financeiro/encargos";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HandCoinsIcon, SearchXIcon, XIcon } from "lucide-react";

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
import { enderecoCom, lerOpcao, lerParametro } from "@/lib/parametros-url";
import { anosDisponiveis, limitesDeMes, lerPeriodo } from "@/lib/periodo";
import { BotaoExportar } from "@/modulos/financeiro/botao-exportar";
import {
  AcoesLinhaCobranca,
  BotaoNovaCobranca,
} from "@/modulos/financeiro/receber/acoes-linha-cobranca";
import {
  clientesParaCobranca,
  garantirCobrancas,
  listarCobrancas,
  totaisDoMes,
} from "@/modulos/financeiro/consultas";
import { GRADE_NUMEROS, Numero } from "@/modulos/financeiro/pecas";
import {
  INFO_SITUACAO,
  podeFinanceiro,
  ROTULO_FORMA,
  situacaoDaCobranca,
  SITUACOES_COBRANCA,
} from "@/modulos/financeiro/opcoes";

export default async function PaginaAReceber({ searchParams }: PageProps<"/financeiro/receber">) {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) notFound();
  const hoje = hojeIso();
  const [, cfgEncargos] = await Promise.all([
    garantirCobrancas(usuario, hoje),
    obterEncargos(usuario),
  ]);

  const p = await searchParams;
  // Período (Parte 29): um mês (padrão: o atual) ou o ano todo.
  const per = lerPeriodo(lerParametro(p, "mes"), hoje, "mes");
  const mes = per.valor;
  const limites = limitesDeMes(hoje);
  const clienteParam = lerParametro(p, "cliente");
  const clienteId =
    clienteParam && /^[0-9a-f-]{36}$/i.test(clienteParam) ? clienteParam : undefined;
  const filtros = {
    mes,
    situacao: lerOpcao(p, "situacao", SITUACOES_COBRANCA),
    busca: lerParametro(p, "busca"),
    clienteId,
    hoje,
  };

  const [linhas, totais, listaClientes] = await Promise.all([
    listarCobrancas(usuario, filtros),
    totaisDoMes(usuario, mes, hoje),
    clientesParaCobranca(usuario),
  ]);
  const nomeCliente = clienteId ? (linhas[0]?.empresa ?? "cliente") : null;

  return (
    <Pagina
      titulo="Financeiro"
      abas={itemDoMenu("/financeiro/receber").abas}
      acoes={
        <>
          <BotaoExportar tipo="receber" mes={mes} />
          <BotaoNovaCobranca clientes={listaClientes} />
        </>
      }
    >
      <div className="flex flex-1 flex-col gap-4">
        {clienteId ? (
          <div className="flex items-center gap-3">
            <p className="text-sm">
              Cobranças de <strong>{nomeCliente}</strong> (todos os meses)
            </p>
            <Link
              href={enderecoCom("/financeiro/receber", { situacao: filtros.situacao }, {})}
              className="inline-flex items-center gap-1 text-sm font-medium text-accent-foreground hover:underline"
            >
              <XIcon className="size-4" aria-hidden />
              Ver todos os clientes
            </Link>
          </div>
        ) : (
          <div className={GRADE_NUMEROS}>
            <Numero
              rotulo={`A receber ${per.tipo === "ano" ? "no ano (já lançado)" : "no mês"}`}
              valor={formatarReais(totais.aReceber)}
            />
            <Numero
              rotulo="Recebido"
              valor={formatarReais(totais.recebido)}
              destaque="text-positivo-texto"
            />
            <Numero
              rotulo={`Em atraso${totais.atrasadas ? ` (${totais.atrasadas})` : ""}`}
              valor={formatarReais(totais.atraso)}
              destaque={totais.atraso ? "text-negativo-texto" : undefined}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {clienteId ? null : (
            <SeletorPeriodo
              anos={anosDisponiveis(hoje)}
              atual={mes}
              min={limites.min}
              max={limites.max}
            />
          )}
          <FiltroLista
            nome="situacao"
            rotulo="Situação"
            opcoes={SITUACOES_COBRANCA.map((s) => ({ valor: s, rotulo: INFO_SITUACAO[s].rotulo }))}
          />
          {clienteId ? null : <CampoBusca rotulo="Buscar cliente" className="min-w-64 flex-1" />}
        </div>

        {linhas.length === 0 ? (
          <ConteudoVazio
            Icone={filtros.situacao || filtros.busca ? SearchXIcon : HandCoinsIcon}
            texto={
              filtros.situacao || filtros.busca
                ? "Nenhuma cobrança com esses filtros."
                : "Nenhuma cobrança neste mês."
            }
          />
        ) : (
          <Tabela>
            <TabelaCabecalho>
              <tr>
                <TabelaTitulo>Vence</TabelaTitulo>
                <TabelaTitulo>Cliente</TabelaTitulo>
                <TabelaTitulo>Descrição</TabelaTitulo>
                <TabelaTitulo className="text-right">Valor</TabelaTitulo>
                <TabelaTitulo>Situação</TabelaTitulo>
                <TabelaTitulo className="w-0">
                  <span className="sr-only">Ações</span>
                </TabelaTitulo>
              </tr>
            </TabelaCabecalho>
            <TabelaCorpo>
              {linhas.map((c) => {
                const situacao = situacaoDaCobranca(c, hoje);
                const info = INFO_SITUACAO[situacao];
                // Atrasada: multa e juros do contrato somados na hora (Minha empresa).
                const encargos =
                  situacao === "atrasada"
                    ? calcularEncargos(c.valorCentavos, c.vencimento, hoje, cfgEncargos)
                    : null;
                // Pago em partes (dono, 22/12): o que foi pago fica verde ("Paga") e mostra quanto entrou; o
                // restante é outra linha, com a sua própria situação.
                const emParte = situacao === "paga" && c.temRestante;
                const complemento =
                  situacao === "atrasada"
                    ? `${diasEntre(c.vencimento, hoje)} d`
                    : situacao === "paga" && c.pagoEm
                      ? `${emParte && c.valorPagoCentavos !== null ? `${formatarReais(c.valorPagoCentavos)} · ` : ""}${formatarData(c.pagoEm).slice(0, 5)}${c.formaRecebimento ? ` · ${ROTULO_FORMA[c.formaRecebimento]}` : ""}`
                      : undefined;
                return (
                  <TabelaLinha key={c.id}>
                    <TabelaCelula
                      className={cn(
                        "whitespace-nowrap text-muted-foreground tabular-nums",
                        NO_CELULAR.oculta,
                      )}
                    >
                      {formatarData(c.vencimento)}
                    </TabelaCelula>
                    <TabelaCelula className={NO_CELULAR.titulo}>
                      <Link
                        href={`/clientes/${c.clienteId}`}
                        className="font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
                      >
                        {c.empresa}
                      </Link>
                    </TabelaCelula>
                    <TabelaCelula
                      className={cn(
                        "text-muted-foreground",
                        NO_CELULAR.linha2Larga,
                        "max-md:whitespace-normal",
                      )}
                      title={c.motivoCancelamento ?? undefined}
                    >
                      <SoCelular>{formatarData(c.vencimento)} · </SoCelular>
                      {c.descricao}
                      {c.jaRecebido && c.totalOriginal ? (
                        <span className="block text-xs">
                          Já recebido {formatarReais(c.jaRecebido)} de{" "}
                          {formatarReais(c.totalOriginal)}
                        </span>
                      ) : null}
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
                            {formatarReais(c.valorCentavos)} + multa e juros
                          </span>
                        </span>
                      ) : (
                        formatarReais(c.valorCentavos)
                      )}
                    </TabelaCelula>
                    <TabelaCelula className={NO_CELULAR.etiquetaBaixo}>
                      <Etiqueta cor={info.cor} rotulo={info.rotulo} complemento={complemento} />
                    </TabelaCelula>
                    <TabelaCelula className={cn("text-right", NO_CELULAR.acoesBaixo)}>
                      <AcoesLinhaCobranca
                        c={{
                          id: c.id,
                          empresa: c.empresa,
                          descricao: c.descricao,
                          vencimento: c.vencimento,
                          valorCentavos: c.valorCentavos,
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
