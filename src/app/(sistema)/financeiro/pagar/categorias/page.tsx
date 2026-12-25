import { cn } from "cn";
import { notFound } from "next/navigation";

import { Pagina } from "@/componentes/layout/pagina";
import { Etiqueta } from "@/componentes/marca/etiqueta-status";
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
import { itemDoMenu } from "@/lib/navegacao";
import { AcoesCategoria } from "@/modulos/financeiro/pagar/acoes-fixas";
import { listarCategorias } from "@/modulos/financeiro/pagar/consultas-despesas";
import { podeFinanceiro } from "@/modulos/financeiro/opcoes";
import { VisaoPagar } from "@/modulos/financeiro/pagar/visao-pagar";

export default async function PaginaCategorias() {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) notFound();
  const categorias = await listarCategorias(usuario);

  return (
    <Pagina
      titulo="Financeiro"
      abas={itemDoMenu("/financeiro/pagar").abas}
      acoes={
        <>
          <VisaoPagar atual="categorias" />
          <AcoesCategoria />
        </>
      }
    >
      <Tabela>
        <TabelaCabecalho>
          <tr>
            <TabelaTitulo>Categoria</TabelaTitulo>
            <TabelaTitulo className="text-right">Despesas</TabelaTitulo>
            <TabelaTitulo>Situação</TabelaTitulo>
            <TabelaTitulo className="w-0">
              <span className="sr-only">Ações</span>
            </TabelaTitulo>
          </tr>
        </TabelaCabecalho>
        <TabelaCorpo>
          {categorias.map((c) => (
            <TabelaLinha key={c.id}>
              <TabelaCelula className={cn("font-medium", NO_CELULAR.titulo)}>{c.nome}</TabelaCelula>
              <TabelaCelula
                className={cn(
                  "text-right text-muted-foreground tabular-nums",
                  NO_CELULAR.linha2Larga,
                  "max-md:text-left",
                )}
              >
                {c.usos}
                <SoCelular> {c.usos === 1 ? "despesa" : "despesas"}</SoCelular>
              </TabelaCelula>
              <TabelaCelula className={NO_CELULAR.etiquetaBaixo}>
                {c.ativa ? (
                  <Etiqueta cor="ativo" rotulo="Ativa" />
                ) : (
                  <Etiqueta cor="prospecto" rotulo="Desativada" />
                )}
              </TabelaCelula>
              <TabelaCelula className={cn("text-right", NO_CELULAR.acoesBaixo)}>
                <AcoesCategoria c={{ id: c.id, nome: c.nome }} ativa={c.ativa} />
              </TabelaCelula>
            </TabelaLinha>
          ))}
        </TabelaCorpo>
      </Tabela>
    </Pagina>
  );
}
