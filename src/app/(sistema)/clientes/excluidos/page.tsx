import { cn } from "cn";
import { notFound } from "next/navigation";
import { ArchiveRestoreIcon, UsersIcon } from "lucide-react";

import { ConteudoVazio, Pagina } from "@/componentes/layout/pagina";
import { EtiquetaStatus } from "@/componentes/marca/etiqueta-status";
import { BotaoComConfirmacao } from "@/componentes/ui/confirmacao";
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
import { formatarData } from "@/lib/formatacao";
import { restaurarCliente } from "@/modulos/clientes/acoes";
import { listarExcluidos } from "@/modulos/clientes/consultas";
import { podeGravarClientes } from "@/modulos/clientes/opcoes";

/** Clientes excluídos (Parte 19): nada é apagado de verdade; daqui eles voltam com tudo. */
export default async function PaginaExcluidos() {
  const usuario = await exigirUsuario();
  if (!podeGravarClientes(usuario.papel)) notFound();
  const linhas = await listarExcluidos(usuario);

  return (
    <Pagina
      titulo="Clientes excluídos"
      voltar={{ href: "/clientes", rotulo: "Voltar para Clientes" }}
    >
      {linhas.length === 0 ? (
        <ConteudoVazio Icone={UsersIcon} texto="Nenhum cliente excluído." />
      ) : (
        <Tabela>
          <TabelaCabecalho>
            <TabelaLinha>
              <TabelaTitulo>Empresa</TabelaTitulo>
              <TabelaTitulo>Responsável</TabelaTitulo>
              <TabelaTitulo>Status</TabelaTitulo>
              <TabelaTitulo>Excluído em</TabelaTitulo>
              <TabelaTitulo>
                <span className="sr-only">Ações</span>
              </TabelaTitulo>
            </TabelaLinha>
          </TabelaCabecalho>
          <TabelaCorpo>
            {linhas.map((c) => (
              <TabelaLinha key={c.id}>
                <TabelaCelula className={cn("font-medium", NO_CELULAR.titulo)}>
                  {c.empresa}
                </TabelaCelula>
                <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.linha2Larga)}>
                  {c.responsavel}
                  {c.excluidoEm ? (
                    <SoCelular>
                      {" "}
                      · excluído em {formatarData(c.excluidoEm.toISOString().slice(0, 10))}
                    </SoCelular>
                  ) : null}
                </TabelaCelula>
                <TabelaCelula className={NO_CELULAR.etiquetaBaixo}>
                  <EtiquetaStatus status={c.status} />
                </TabelaCelula>
                <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.oculta)}>
                  {c.excluidoEm ? formatarData(c.excluidoEm.toISOString().slice(0, 10)) : "—"}
                </TabelaCelula>
                <TabelaCelula className={cn("text-right", NO_CELULAR.acoesBaixo)}>
                  <BotaoComConfirmacao
                    rotulo={
                      <>
                        <ArchiveRestoreIcon aria-hidden />
                        Restaurar
                      </>
                    }
                    titulo={`Restaurar ${c.empresa}?`}
                    descricao="O cliente volta para a lista com contrato, cobranças e histórico."
                    confirmar="Restaurar"
                    variante="outline"
                    perigosa={false}
                    acao={restaurarCliente.bind(null, c.id)}
                  />
                </TabelaCelula>
              </TabelaLinha>
            ))}
          </TabelaCorpo>
        </Tabela>
      )}
    </Pagina>
  );
}
