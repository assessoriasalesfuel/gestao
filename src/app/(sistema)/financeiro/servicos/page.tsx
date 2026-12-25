import { notFound } from "next/navigation";
import { cn } from "cn";

import { Pagina } from "@/componentes/layout/pagina";
import {
  Tabela,
  TabelaCabecalho,
  TabelaCelula,
  TabelaCorpo,
  TabelaLinha,
  TabelaTitulo,
  NO_CELULAR,
} from "@/componentes/ui/tabela";
import { exigirUsuario } from "@/lib/dono";
import { formatarReais } from "@/lib/dinheiro";
import { itemDoMenu } from "@/lib/navegacao";
import { listarServicos } from "@/modulos/financeiro/consultas";
import { BotaoServico } from "@/modulos/financeiro/contratos/dialogo-servico";
import { podeFinanceiro, ROTULO_TIPO_SERVICO } from "@/modulos/financeiro/opcoes";

/**
 * Financeiro → Serviços: catálogo de planos mensais, adicionais e serviços de pagamento único.
 * (Os contratos de cada cliente ficam na ficha do cliente.)
 */
export default async function PaginaServicos() {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) notFound();
  const servicos = await listarServicos(usuario);

  return (
    <Pagina
      titulo="Financeiro"
      abas={itemDoMenu("/financeiro/servicos").abas}
      acoes={<BotaoServico />}
    >
      <Tabela>
        <TabelaCabecalho>
          <tr>
            <TabelaTitulo>Serviço</TabelaTitulo>
            <TabelaTitulo>Tipo</TabelaTitulo>
            <TabelaTitulo className="text-right">Preço</TabelaTitulo>
            <TabelaTitulo>Situação</TabelaTitulo>
            <TabelaTitulo className="w-0">
              <span className="sr-only">Ações</span>
            </TabelaTitulo>
          </tr>
        </TabelaCabecalho>
        <TabelaCorpo>
          {servicos.map((s) => (
            <TabelaLinha key={s.id} className={cn(!s.ativo && "text-muted-foreground")}>
              <TabelaCelula className={cn("font-medium", NO_CELULAR.titulo)}>{s.nome}</TabelaCelula>
              <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.linha2Larga)}>
                {ROTULO_TIPO_SERVICO[s.tipo]}
              </TabelaCelula>
              <TabelaCelula className={cn("text-right tabular-nums", NO_CELULAR.valor)}>
                {s.precoCentavos === null
                  ? "Sob orçamento"
                  : `${s.aPartirDe ? "a partir de " : ""}${formatarReais(s.precoCentavos)}`}
                {s.tipo !== "avulso" && s.precoCentavos !== null ? (
                  <span className="text-muted-foreground">/mês</span>
                ) : null}
              </TabelaCelula>
              <TabelaCelula
                className={cn(
                  "max-md:text-muted-foreground",
                  NO_CELULAR.etiquetaBaixo,
                  "max-md:text-xs",
                )}
              >
                {s.ativo ? "Ativo" : "Desativado"}
              </TabelaCelula>
              <TabelaCelula className={cn("text-right", NO_CELULAR.acoesBaixo)}>
                <BotaoServico servico={s} />
              </TabelaCelula>
            </TabelaLinha>
          ))}
        </TabelaCorpo>
      </Tabela>
    </Pagina>
  );
}
