import { notFound } from "next/navigation";
import { ExternalLinkIcon } from "lucide-react";

import { Bloco, rotuloMes } from "@/componentes/graficos/blocos";
import { Pagina } from "@/componentes/layout/pagina";
import { Etiqueta } from "@/componentes/marca/etiqueta-status";
import { exigirUsuario } from "@/lib/dono";
import { formatarReais } from "@/lib/dinheiro";
import { formatarData, hojeIso } from "@/lib/formatacao";
import { itemDoMenu } from "@/lib/navegacao";
import { formatarDocumento } from "@/lib/validacao-br";
import { garantirCobrancas } from "@/modulos/financeiro/consultas";
import { garantirDespesas } from "@/modulos/financeiro/pagar/consultas-despesas";
import { fluxoPrevisto } from "@/modulos/financeiro/consultas-resumo";
import { BotaoEncargos } from "@/modulos/financeiro/empresa/dialogo-encargos";
import { BotaoImpostos } from "@/modulos/financeiro/empresa/dialogo-impostos";
import { percentual } from "@/modulos/financeiro/encargos";
import { dasDoAno, obterEmpresa, recebidoNoAno } from "@/modulos/financeiro/empresa/empresa";
import { INICIO_DOS_DADOS, podeFinanceiro } from "@/modulos/financeiro/opcoes";
import { BotaoAtualizarCnpj, FormularioCnpj } from "@/modulos/financeiro/empresa/pecas-empresa";

/**
 * Financeiro → Minha empresa (Parte 26): dados públicos do CNPJ (grátis), limite do MEI no ano,
 * DAS mês a mês (vem de A pagar) e as obrigações do MEI com atalhos para os sites oficiais.
 */

const ATALHOS = [
  {
    texto: "Gerar o boleto do DAS (PGMEI)",
    href: "https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao",
  },
  {
    texto: "Declaração anual do MEI (DASN-SIMEI)",
    href: "https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/dasnsimei.app/Identificacao",
  },
  {
    texto: "Emitir nota fiscal (Emissor Nacional)",
    href: "https://www.nfse.gov.br/EmissorNacional",
  },
  {
    texto: "Comprovante do CNPJ na Receita",
    href: "https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp",
  },
] as const;

const porcento = (v: number) =>
  `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const iniciais = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

function Item({
  rotulo,
  children,
  className,
}: {
  rotulo: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 ${className ?? ""}`}>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm font-medium break-words">{children || "—"}</dd>
    </div>
  );
}

export default async function PaginaMinhaEmpresa() {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) notFound();
  const hoje = hojeIso();
  await Promise.all([garantirCobrancas(usuario, hoje), garantirDespesas(usuario, hoje)]);

  const atual = hoje.slice(0, 7);
  const ano = (atual > INICIO_DOS_DADOS ? atual : INICIO_DOS_DADOS).slice(0, 4);
  const anoAnterior = String(Number(ano) - 1);
  const empresa = await obterEmpresa(usuario);
  const mei = empresa.regime === "mei";

  const [fluxo, das, recebidoAnterior] = await Promise.all([
    fluxoPrevisto(usuario, `${ano}-01`, `${ano}-12`, hoje),
    empresa.dasRecorrenteId ? dasDoAno(usuario, empresa.dasRecorrenteId, ano) : [],
    recebidoNoAno(usuario, anoAnterior),
  ]);

  // Limite do MEI no ano
  const recebidoAno = fluxo.reduce((a, f) => a + f.recebido, 0);
  const previstoAno = fluxo.reduce((a, f) => a + f.recebido + f.aReceber, 0);
  const uso = previstoAno / empresa.limiteCentavos;
  const cabe = empresa.limiteCentavos - previstoAno;
  const primeiroMesRestante = atual > `${ano}-01` ? Number(atual.slice(5, 7)) : 1;
  const mesesRestantes = 13 - primeiroMesRestante;
  const mediaPermitida = Math.max(0, (empresa.limiteCentavos - recebidoAno) / mesesRestantes);
  const corBarra =
    uso > 1 ? "var(--negativo)" : uso > 0.8 ? "var(--status-aviso-ponto)" : "var(--grafico-entrou)";

  // DAS mês a mês: a conta de A pagar, ou "previsto" se ainda não foi lançada.
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
  const situacaoDas = (mes: string) => {
    const conta = das.find((d) => d.vencimento.startsWith(mes));
    if (conta?.canceladaEm) return { cor: "prospecto", rotulo: "Cancelado", valor: conta.valor };
    if (conta?.pagoEm) return { cor: "ativo", rotulo: "Pago", valor: conta.valor };
    if (conta && conta.vencimento < hoje)
      return { cor: "cancelado", rotulo: "Atrasado", valor: conta.valor };
    if (conta) return { cor: "onboarding", rotulo: "Em aberto", valor: conta.valor };
    if (mes < atual) return null;
    return { cor: "prospecto", rotulo: "Previsto", valor: empresa.dasCentavos };
  };
  const totalDas = meses.reduce((a, m) => a + (situacaoDas(m)?.valor ?? 0), 0);
  const pagos = das.filter((d) => d.pagoEm).length;

  const d = empresa.dados;
  const config = {
    regime: empresa.regime,
    aliquota: empresa.aliquota,
    dasCentavos: empresa.dasCentavos,
    limiteCentavos: empresa.limiteCentavos,
  };

  return (
    <Pagina titulo="Financeiro" abas={itemDoMenu("/financeiro/empresa").abas}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <Bloco
            titulo="Dados do CNPJ"
            subtitulo={
              empresa.consultadoEm
                ? `Dados públicos da Receita Federal · consultados em ${empresa.consultadoEm.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })}${empresa.falhou ? " · sem resposta agora, mostrando a última consulta" : ""}`
                : "Dados públicos da Receita Federal (consulta grátis)"
            }
            className="col-span-2 max-md:col-span-1"
          >
            {!empresa.cnpj ? (
              <FormularioCnpj />
            ) : !d ? (
              <p className="text-sm text-muted-foreground">
                CNPJ {formatarDocumento(empresa.cnpj)} salvo. A consulta ainda não respondeu.
              </p>
            ) : (
              <dl className="grid flex-1 grid-cols-3 content-between gap-x-6 gap-y-4 max-md:grid-cols-1">
                <Item rotulo="Razão social" className="col-span-2 max-md:col-span-1">
                  {d.razaoSocial}
                </Item>
                <Item rotulo="CNPJ">{formatarDocumento(empresa.cnpj)}</Item>
                <Item rotulo="Situação">
                  <Etiqueta
                    cor={d.situacao === "ATIVA" ? "ativo" : "cancelado"}
                    rotulo={iniciais(d.situacao)}
                    complemento={
                      d.dataSituacao ? `desde ${formatarData(d.dataSituacao)}` : undefined
                    }
                  />
                </Item>
                <Item rotulo="Regime">
                  {d.mei && !d.meiExcluidoEm
                    ? `MEI desde ${formatarData(d.meiDesde)}`
                    : d.simples
                      ? `Simples Nacional desde ${formatarData(d.simplesDesde)}`
                      : "Fora do MEI e do Simples"}
                </Item>
                <Item rotulo="Abertura">{formatarData(d.abertura)}</Item>
                <Item rotulo="Atividade principal" className="col-span-2 max-md:col-span-1">
                  {d.codigoAtividade} · {d.atividade}
                </Item>
                <Item rotulo="Cidade">
                  {d.municipio ? `${iniciais(d.municipio)}/${d.uf}` : null}
                </Item>
                <Item rotulo="Natureza jurídica">{d.natureza}</Item>
                <Item rotulo="Porte">{iniciais(d.porte)}</Item>
                <div className="flex items-end justify-end">
                  <dt className="sr-only">Atualizar os dados</dt>
                  <dd>
                    <BotaoAtualizarCnpj cnpj={empresa.cnpj} />
                  </dd>
                </div>
              </dl>
            )}
          </Bloco>

          <Bloco
            titulo={mei ? `Limite do MEI em ${ano}` : `Faturamento em ${ano}`}
            destaque={{
              valor: porcento(uso),
              detalhe: `previsto de ${formatarReais(empresa.limiteCentavos)}`,
              tom: uso > 1 ? "negativo" : undefined,
            }}
          >
            <div className="flex flex-1 flex-col justify-between gap-4 text-sm">
              <span className="h-2.5 overflow-hidden rounded-full bg-[var(--grafico-trilho)]">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.min(100, uso * 100)}%`, backgroundColor: corBarra }}
                />
              </span>
              <dl className="flex flex-col">
                {[
                  ["Já recebido no ano", formatarReais(recebidoAno)],
                  ["Previsto até dezembro", formatarReais(previstoAno)],
                  [
                    cabe >= 0 ? "Ainda cabe no limite" : "Passa do limite em",
                    formatarReais(Math.abs(cabe)),
                  ],
                  ["Pode faturar por mês", `até ${formatarReais(mediaPermitida)}`],
                ].map(([rotulo, valor]) => (
                  <div
                    key={rotulo}
                    className="flex items-baseline justify-between gap-3 border-b border-border py-2 last:border-b-0"
                  >
                    <dt className="text-muted-foreground">{rotulo}</dt>
                    <dd
                      className={`font-medium tabular-nums ${rotulo === "Passa do limite em" ? "text-negativo-texto" : ""}`}
                    >
                      {valor}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Bloco>
        </div>

        <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-3">
          <Bloco
            titulo={mei ? `DAS de ${ano}` : "Impostos"}
            subtitulo={
              mei
                ? `Vence todo dia 20 · ${formatarReais(empresa.dasCentavos)} por mês · marque como pago em A pagar`
                : `Simples Nacional: ${empresa.aliquota.toLocaleString("pt-BR")}% sobre o que entra`
            }
            destaque={
              mei
                ? {
                    valor: formatarReais(totalDas),
                    detalhe: `no ano · ${pagos} pago${pagos === 1 ? "" : "s"}`,
                  }
                : undefined
            }
            link={{ href: "/financeiro/pagar", texto: "A pagar" }}
            className="col-span-2 max-md:col-span-1"
          >
            {mei ? (
              <ul className="grid flex-1 grid-cols-6 gap-3 max-md:grid-cols-2">
                {meses.map((m) => {
                  const s = situacaoDas(m);
                  return (
                    <li
                      key={m}
                      className="flex flex-col justify-between gap-2 rounded-xl bg-muted/60 px-3 py-3"
                    >
                      <span className="text-sm font-semibold">{rotuloMes(m, true)}</span>
                      {s ? (
                        <>
                          <span className="text-sm tabular-nums">{formatarReais(s.valor)}</span>
                          <Etiqueta
                            cor={s.cor}
                            rotulo={s.rotulo}
                            className="h-6 self-start px-2 text-xs"
                          />
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Antes do sistema</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No Simples Nacional o imposto muda com o faturamento; a Visão geral estima o valor
                de cada mês.
              </p>
            )}
          </Bloco>

          <Bloco titulo="Obrigações e atalhos">
            <div className="flex flex-1 flex-col justify-between gap-4 text-sm">
              <dl className="flex flex-col">
                <div className="flex items-baseline justify-between gap-3 border-b border-border py-2">
                  <dt className="text-muted-foreground">Regime e impostos</dt>
                  <dd className="-my-1.5 flex items-center gap-1 font-medium">
                    {mei ? "MEI" : "Simples Nacional"}
                    <BotaoImpostos config={config} />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-border py-2">
                  <dt className="text-muted-foreground">Multa e juros por atraso</dt>
                  <dd className="-my-1.5 flex items-center gap-1 font-medium tabular-nums">
                    {percentual(empresa.encargos.multa)}% + {percentual(empresa.encargos.jurosMes)}%
                    ao mês
                    <BotaoEncargos cfg={empresa.encargos} />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-border py-2">
                  <dt className="text-muted-foreground">Declaração de {anoAnterior}</dt>
                  <dd className="font-medium">até 31/05/{ano}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-2">
                  <dt className="text-muted-foreground">Recebido em {anoAnterior}</dt>
                  <dd className="font-medium tabular-nums">{formatarReais(recebidoAnterior)}</dd>
                </div>
              </dl>
              <ul className="flex flex-col gap-1">
                {ATALHOS.map((a) => (
                  <li key={a.href}>
                    <a
                      href={a.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 font-medium text-accent-foreground hover:bg-muted/60"
                    >
                      <ExternalLinkIcon className="size-4 shrink-0" aria-hidden />
                      {a.texto}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </Bloco>
        </div>
      </div>
    </Pagina>
  );
}
