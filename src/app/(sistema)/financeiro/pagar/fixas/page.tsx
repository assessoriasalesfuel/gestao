import { cn } from "cn";
import { notFound } from "next/navigation";
import { RepeatIcon, SearchXIcon } from "lucide-react";

import { ConteudoVazio, Pagina } from "@/componentes/layout/pagina";
import { Etiqueta } from "@/componentes/marca/etiqueta-status";
import { CampoBusca } from "@/componentes/ui/filtros";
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
import { hojeIso } from "@/lib/formatacao";
import { itemDoMenu } from "@/lib/navegacao";
import { lerParametro } from "@/lib/parametros-url";
import { AcoesFixa } from "@/modulos/financeiro/pagar/acoes-fixas";
import { BotaoNovaDespesa } from "@/modulos/financeiro/pagar/acoes-linha-despesa";
import { listarCategorias, listarRecorrentes } from "@/modulos/financeiro/pagar/consultas-despesas";
import { podeFinanceiro } from "@/modulos/financeiro/opcoes";
import { Numero } from "@/modulos/financeiro/pecas";
import { VisaoPagar } from "@/modulos/financeiro/pagar/visao-pagar";

/** "2026-11-01" → "11/2026". */
const mesAno = (d: string) => `${d.slice(5, 7)}/${d.slice(0, 4)}`;

export default async function PaginaDespesasFixas({
  searchParams,
}: PageProps<"/financeiro/pagar/fixas">) {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) notFound();
  const busca = lerParametro(await searchParams, "busca");
  const [fixas, categorias] = await Promise.all([
    listarRecorrentes(usuario, busca),
    listarCategorias(usuario, true),
  ]);
  const ativas = categorias.map(({ id, nome }) => ({ id, nome }));
  const mesAtual = `${hojeIso().slice(0, 7)}-01`;
  const valendo = fixas.filter((f) => !f.ultimoMes || f.ultimoMes >= mesAtual);
  const totalMensal = valendo.reduce((s, f) => s + f.valorCentavos, 0);

  return (
    <Pagina
      titulo="Financeiro"
      abas={itemDoMenu("/financeiro/pagar").abas}
      acoes={
        <>
          <VisaoPagar atual="fixas" />
          <BotaoNovaDespesa categorias={ativas} />
        </>
      }
    >
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <Numero
            rotulo={`Total por mês (${valendo.length} ${valendo.length === 1 ? "fixa" : "fixas"})`}
            valor={formatarReais(totalMensal)}
          />
          <CampoBusca rotulo="Buscar despesa ou fornecedor" className="min-w-64 flex-1" />
        </div>

        {fixas.length === 0 ? (
          <ConteudoVazio
            Icone={busca ? SearchXIcon : RepeatIcon}
            texto={
              busca
                ? "Nenhuma despesa fixa com essa busca."
                : 'Nenhuma despesa fixa. Use "Nova despesa" e marque "Repete todo mês".'
            }
          />
        ) : (
          <Tabela>
            <TabelaCabecalho>
              <tr>
                <TabelaTitulo>Dia</TabelaTitulo>
                <TabelaTitulo>Descrição</TabelaTitulo>
                <TabelaTitulo>Categoria</TabelaTitulo>
                <TabelaTitulo className="text-right">Valor por mês</TabelaTitulo>
                <TabelaTitulo>Situação</TabelaTitulo>
                <TabelaTitulo className="w-0">
                  <span className="sr-only">Ações</span>
                </TabelaTitulo>
              </tr>
            </TabelaCabecalho>
            <TabelaCorpo>
              {fixas.map((f) => (
                <TabelaLinha key={f.id}>
                  <TabelaCelula
                    className={cn("text-muted-foreground tabular-nums", NO_CELULAR.oculta)}
                  >
                    {f.diaVencimento}
                  </TabelaCelula>
                  <TabelaCelula title={f.observacao ?? undefined} className={NO_CELULAR.titulo}>
                    <span className="font-medium">{f.descricao}</span>
                    {f.fornecedor ? (
                      <span className="block text-sm text-muted-foreground max-md:hidden">
                        {f.fornecedor}
                      </span>
                    ) : null}
                  </TabelaCelula>
                  <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.linha2Larga)}>
                    <SoCelular>Dia {f.diaVencimento} · </SoCelular>
                    {f.categoria}
                  </TabelaCelula>
                  <TabelaCelula className="text-right font-medium whitespace-nowrap tabular-nums max-md:col-span-2 max-md:col-start-2 max-md:row-start-1 max-md:pl-3">
                    {formatarReais(f.valorCentavos)}
                  </TabelaCelula>
                  <TabelaCelula className={NO_CELULAR.etiquetaBaixo}>
                    {f.ultimoMes ? (
                      <Etiqueta
                        cor="prospecto"
                        rotulo="Encerrada"
                        complemento={`última ${mesAno(f.ultimoMes)}`}
                      />
                    ) : (
                      <Etiqueta
                        cor="ativo"
                        rotulo="Valendo"
                        complemento={`desde ${mesAno(f.inicio)}`}
                      />
                    )}
                  </TabelaCelula>
                  <TabelaCelula className={cn("text-right", NO_CELULAR.acoesBaixo)}>
                    <AcoesFixa
                      categorias={ativas}
                      f={{
                        id: f.id,
                        descricao: f.descricao,
                        categoriaId: f.categoriaId,
                        categoria: f.categoria,
                        fornecedor: f.fornecedor,
                        observacao: f.observacao,
                        valorCentavos: f.valorCentavos,
                        diaVencimento: f.diaVencimento,
                        inicio: f.inicio,
                        encerrada: Boolean(f.ultimoMes),
                      }}
                    />
                  </TabelaCelula>
                </TabelaLinha>
              ))}
            </TabelaCorpo>
          </Tabela>
        )}
      </div>
    </Pagina>
  );
}
