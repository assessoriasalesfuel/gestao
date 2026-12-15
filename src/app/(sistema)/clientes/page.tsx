import { cn } from "cn";
import Link from "next/link";
import { SearchXIcon, UsersIcon } from "lucide-react";

import { Pagina, ConteudoVazio } from "@/componentes/layout/pagina";
import { EtiquetaStatus } from "@/componentes/marca/etiqueta-status";
import { AvisoDaPagina } from "@/componentes/ui/aviso-da-pagina";
import { Button } from "@/componentes/ui/button";
import { CampoBusca, FiltroLista } from "@/componentes/ui/filtros";
import { Paginacao } from "@/componentes/ui/paginacao";
import {
  Tabela,
  TabelaCabecalho,
  TabelaCelula,
  TabelaCorpo,
  TabelaLinha,
  TabelaLinkDaLinha,
  TabelaTitulo,
  TabelaTituloOrdenavel,
  NO_CELULAR,
  SoCelular,
} from "@/componentes/ui/tabela";
import { exigirUsuario } from "@/lib/dono";
import { formatarData, hojeIso } from "@/lib/formatacao";
import { enderecoCom, lerOpcao, lerPagina, lerParametro } from "@/lib/parametros-url";
import { STATUS_EM_USO } from "@/lib/status-cliente";
import { AlternarVisao, complementoAviso } from "@/modulos/clientes/alternar-visao";
import {
  listarCidades,
  listarClientes,
  listarExcluidos,
  listarSegmentos,
} from "@/modulos/clientes/consultas";
import { BotaoNovoCliente } from "@/modulos/clientes/formulario";
import {
  CLIENTES_POR_PAGINA,
  OPCOES_ORIGEM,
  OPCOES_STATUS,
  ORDENS,
  ORIGENS_CLIENTE,
  podeGravarClientes,
  type Ordem,
} from "@/modulos/clientes/opcoes";

const MENSAGENS = { excluido: "Cliente excluído." };

export default async function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  const usuario = await exigirUsuario();
  const p = await searchParams;

  const filtros = {
    busca: lerParametro(p, "busca"),
    status: lerOpcao(p, "status", STATUS_EM_USO),
    origem: lerOpcao(p, "origem", ORIGENS_CLIENTE),
    segmento: lerParametro(p, "segmento"),
    ordem: lerOpcao(p, "ordem", ORDENS) ?? "empresa",
    pagina: lerPagina(p),
  };
  const [{ linhas, total }, segmentos, excluidos, cidades] = await Promise.all([
    listarClientes(usuario, filtros),
    listarSegmentos(usuario),
    listarExcluidos(usuario),
    listarCidades(usuario),
  ]);
  const listas = { segmentos, cidades };

  const atuais = {
    busca: filtros.busca,
    status: filtros.status,
    origem: filtros.origem,
    segmento: filtros.segmento,
    ordem: filtros.ordem === "empresa" ? undefined : filtros.ordem,
    pagina: filtros.pagina > 1 ? String(filtros.pagina) : undefined,
  };
  /** Clicar numa coluna: ordena por ela; clicar de novo: inverte. */
  const ordenarPor = (coluna: "empresa" | "status" | "entrada") => {
    const nova: Ordem = filtros.ordem === coluna ? (`-${coluna}` as Ordem) : coluna;
    return enderecoCom("/clientes", atuais, {
      ordem: nova === "empresa" ? null : nova,
      pagina: null,
    });
  };
  const direcao = (coluna: string) =>
    filtros.ordem === coluna ? "asc" : filtros.ordem === `-${coluna}` ? "desc" : undefined;

  const podeGravar = podeGravarClientes(usuario.papel);
  const hoje = hojeIso();
  const temFiltro = Boolean(filtros.busca || filtros.status || filtros.origem || filtros.segmento);

  return (
    <Pagina
      titulo="Clientes"
      acoes={
        <>
          <AlternarVisao
            atual="lista"
            hrefLista={enderecoCom("/clientes", atuais, {})}
            hrefQuadro={enderecoCom("/clientes/quadro", atuais, {
              status: null,
              ordem: null,
              pagina: null,
            })}
          />
          {podeGravar ? <BotaoNovoCliente listas={listas} /> : null}
        </>
      }
    >
      <AvisoDaPagina mensagens={MENSAGENS} />
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <CampoBusca
            rotulo="Buscar por nome, responsável, CNPJ, e-mail ou WhatsApp"
            className="min-w-72 flex-1"
          />
          <FiltroLista nome="status" rotulo="Status" opcoes={OPCOES_STATUS} />
          <FiltroLista nome="origem" rotulo="Origem" opcoes={OPCOES_ORIGEM} />
          <FiltroLista
            nome="segmento"
            rotulo="Segmento"
            opcoes={segmentos.map((s) => ({ valor: s, rotulo: s }))}
          />
          <Link
            href="/clientes?status=cancelado"
            className="ml-auto text-sm text-texto-3 hover:text-foreground hover:underline max-md:inline-flex max-md:h-9 max-md:items-center"
          >
            Ex-clientes
          </Link>
          {excluidos.length ? (
            <Link
              href="/clientes/excluidos"
              className="text-sm text-texto-3 hover:text-foreground hover:underline max-md:inline-flex max-md:h-9 max-md:items-center"
            >
              Excluídos ({excluidos.length})
            </Link>
          ) : null}
        </div>

        {linhas.length === 0 ? (
          temFiltro ? (
            <ConteudoVazio Icone={SearchXIcon} texto="Nenhum cliente encontrado com esses filtros.">
              <Button asChild variant="outline">
                <Link href="/clientes">Limpar filtros</Link>
              </Button>
            </ConteudoVazio>
          ) : (
            <ConteudoVazio Icone={UsersIcon} texto="Nenhum cliente cadastrado ainda.">
              {podeGravar ? (
                <BotaoNovoCliente listas={listas} rotulo="Cadastrar o primeiro cliente" />
              ) : null}
            </ConteudoVazio>
          )
        ) : (
          <>
            <Tabela>
              <TabelaCabecalho>
                <tr>
                  <TabelaTituloOrdenavel href={ordenarPor("empresa")} direcao={direcao("empresa")}>
                    Empresa
                  </TabelaTituloOrdenavel>
                  <TabelaTitulo>Responsável</TabelaTitulo>
                  <TabelaTituloOrdenavel href={ordenarPor("status")} direcao={direcao("status")}>
                    Status
                  </TabelaTituloOrdenavel>
                  <TabelaTitulo>Segmento</TabelaTitulo>
                  <TabelaTitulo>Cidade</TabelaTitulo>
                  <TabelaTituloOrdenavel href={ordenarPor("entrada")} direcao={direcao("entrada")}>
                    Entrada
                  </TabelaTituloOrdenavel>
                </tr>
              </TabelaCabecalho>
              <TabelaCorpo>
                {linhas.map((c) => (
                  <TabelaLinha key={c.id}>
                    <TabelaCelula className={NO_CELULAR.titulo}>
                      <TabelaLinkDaLinha href={`/clientes/${c.id}`}>{c.empresa}</TabelaLinkDaLinha>
                    </TabelaCelula>
                    <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.linha2)}>
                      {c.responsavel}
                      {c.cidade ? <SoCelular> · {c.cidade}</SoCelular> : null}
                    </TabelaCelula>
                    <TabelaCelula className={NO_CELULAR.direita1}>
                      <EtiquetaStatus
                        status={c.status}
                        complemento={complementoAviso(c.avisoPrevioFim, hoje)}
                      />
                    </TabelaCelula>
                    <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.oculta)}>
                      {c.segmento ?? "—"}
                    </TabelaCelula>
                    <TabelaCelula className={cn("text-muted-foreground", NO_CELULAR.oculta)}>
                      {c.cidade ? `${c.cidade}${c.uf ? `/${c.uf}` : ""}` : "—"}
                    </TabelaCelula>
                    <TabelaCelula
                      className={cn("text-muted-foreground tabular-nums", NO_CELULAR.direita2)}
                    >
                      {formatarData(c.dataEntrada)}
                    </TabelaCelula>
                  </TabelaLinha>
                ))}
              </TabelaCorpo>
            </Tabela>
            <div className="flex justify-end">
              <Paginacao
                pagina={filtros.pagina}
                porPagina={CLIENTES_POR_PAGINA}
                total={total}
                enderecoDaPagina={(n) =>
                  enderecoCom("/clientes", atuais, { pagina: n > 1 ? n : null })
                }
              />
            </div>
          </>
        )}
      </div>
    </Pagina>
  );
}
