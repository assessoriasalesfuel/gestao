import { Pagina } from "@/componentes/layout/pagina";
import { CampoBusca, FiltroLista } from "@/componentes/ui/filtros";
import { exigirUsuario } from "@/lib/dono";
import { formatarReais } from "@/lib/dinheiro";
import { diasEntre, hojeIso, textoPrazo } from "@/lib/formatacao";
import { enderecoCom, lerOpcao, lerParametro } from "@/lib/parametros-url";
import { AlternarVisao } from "@/modulos/clientes/alternar-visao";
import { listarCidades, listarQuadro, listarSegmentos } from "@/modulos/clientes/consultas";
import { BotaoNovoCliente } from "@/modulos/clientes/formulario";
import {
  OPCOES_ORIGEM,
  ORIGENS_CLIENTE,
  podeGravarClientes,
  STATUS_DO_QUADRO,
} from "@/modulos/clientes/opcoes";
import { Quadro } from "@/modulos/clientes/quadro";

export default async function PaginaQuadro({ searchParams }: PageProps<"/clientes/quadro">) {
  const usuario = await exigirUsuario();
  const p = await searchParams;
  const filtros = {
    busca: lerParametro(p, "busca"),
    origem: lerOpcao(p, "origem", ORIGENS_CLIENTE),
    segmento: lerParametro(p, "segmento"),
  };
  const hoje = hojeIso();
  const [linhas, segmentos, cidades] = await Promise.all([
    listarQuadro(usuario, filtros),
    listarSegmentos(usuario),
    listarCidades(usuario),
  ]);

  const cartoes = linhas.map((c) => {
    return {
      id: c.id,
      empresa: c.empresa,
      responsavel: c.responsavel,
      segmento: c.segmento,
      status: c.status,
      diasNoStatus: c.desde ? diasEntre(c.desde, hoje) : null,
      plano:
        c.plano && c.valorMensal !== null
          ? `${c.plano} · ${formatarReais(Number(c.valorMensal))}/mês`
          : undefined,
      checklist: c.checklistTotal
        ? { feitos: c.checklistFeitos, total: c.checklistTotal }
        : undefined,
      aviso: c.avisoPrevioFim ? textoPrazo(c.avisoPrevioFim, hoje) : undefined,
      avisoVencido: c.avisoPrevioFim ? diasEntre(hoje, c.avisoPrevioFim) < 0 : false,
    };
  });
  const podeGravar = podeGravarClientes(usuario.papel);

  return (
    <Pagina
      titulo="Clientes"
      acoes={
        <>
          <AlternarVisao
            atual="quadro"
            hrefLista={enderecoCom("/clientes", filtros, {})}
            hrefQuadro={enderecoCom("/clientes/quadro", filtros, {})}
          />
          {podeGravar ? <BotaoNovoCliente listas={{ segmentos, cidades }} /> : null}
        </>
      }
    >
      {/* Altura fixa: cada coluna rola sozinha se tiver muitos cartões. */}
      <div className="flex h-[calc(100dvh-8.5rem)] min-h-80 flex-col gap-4 max-md:h-auto max-md:min-h-0 max-md:gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <CampoBusca
            rotulo="Buscar por nome, responsável, CNPJ, e-mail ou WhatsApp"
            className="min-w-72 flex-1"
          />
          <FiltroLista nome="origem" rotulo="Origem" opcoes={OPCOES_ORIGEM} />
          <FiltroLista
            nome="segmento"
            rotulo="Segmento"
            opcoes={segmentos.map((s) => ({ valor: s, rotulo: s }))}
          />
        </div>
        <Quadro colunas={STATUS_DO_QUADRO} cartoes={cartoes} podeMover={podeGravar} />
      </div>
    </Pagina>
  );
}
