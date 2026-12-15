import { cn } from "cn";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardCheckIcon, ListChecksIcon } from "lucide-react";

import { ConteudoVazio, Pagina } from "@/componentes/layout/pagina";
import { Etiqueta, EtiquetaStatus } from "@/componentes/marca/etiqueta-status";
import { buttonVariants } from "@/componentes/ui/button";
import {
  Tabela,
  TabelaCabecalho,
  TabelaCelula,
  TabelaCorpo,
  TabelaLinha,
  TabelaLinkDaLinha,
  TabelaTitulo,
  NO_CELULAR,
  SoCelular,
} from "@/componentes/ui/tabela";
import { exigirUsuario, type UsuarioLogado } from "@/lib/dono";
import { diasEntre, formatarData, hojeIso } from "@/lib/formatacao";
import { itemDoMenu } from "@/lib/navegacao";
import { INFO_STATUS_CLIENTE } from "@/lib/status-cliente";
import { BotaoMudarStatus, type ClienteDoDialogo } from "@/modulos/clientes/dialogo-status";
import { podeGravarClientes } from "@/modulos/clientes/opcoes";
import { Numero } from "@/modulos/financeiro/pecas";

import { checklistsDoCliente, listarFase, listarModelo, obterChecklist } from "./consultas";
import { BotaoNovoItem, EditorModelo } from "./editor-modelo";
import { ItensChecklist } from "./itens-checklist";
import { INFO_FASE, type FaseChecklist } from "./opcoes";
import { BarraProgresso } from "./pecas";

/** Telas de Acompanhamento → Onboarding e Implantação (Parte 10), iguais para as duas fases. */

const abas = () => itemDoMenu("/acompanhamento/onboarding").abas;
const dias = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

/** Lista dos clientes na fase. */
export async function PaginaFase({ fase }: { fase: FaseChecklist }) {
  const usuario = await exigirUsuario();
  const hoje = hojeIso();
  const info = INFO_FASE[fase];
  const linhas = await listarFase(usuario, fase, hoje);
  const comAtraso = linhas.filter((l) => l.atrasados > 0).length;
  const prontos = linhas.filter((l) => l.total > 0 && l.feitos === l.total).length;

  return (
    <Pagina
      titulo="Acompanhamento"
      abas={abas()}
      acoes={
        podeGravarClientes(usuario.papel) ? (
          <Link
            href={`${info.endereco}/modelo`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ListChecksIcon aria-hidden /> Editar modelo
          </Link>
        ) : null
      }
    >
      <div className="mb-5 grid grid-cols-3 gap-4 max-md:grid-cols-1">
        <Numero rotulo={info.emFase} valor={String(linhas.length)} />
        <Numero
          rotulo="Com item atrasado"
          valor={String(comAtraso)}
          destaque={comAtraso ? "text-negativo-texto" : undefined}
        />
        <Numero rotulo="Prontos para avançar" valor={String(prontos)} />
      </div>
      {linhas.length === 0 ? (
        <ConteudoVazio
          Icone={ClipboardCheckIcon}
          texto={`Nenhum cliente em ${info.rotulo.toLowerCase()} agora. O checklist aparece sozinho quando o status muda.`}
        />
      ) : (
        <Tabela>
          <TabelaCabecalho>
            <tr>
              <TabelaTitulo>Cliente</TabelaTitulo>
              <TabelaTitulo>Começou</TabelaTitulo>
              <TabelaTitulo className="text-right">Dias</TabelaTitulo>
              <TabelaTitulo>Concluído</TabelaTitulo>
              <TabelaTitulo>Próximo passo</TabelaTitulo>
              <TabelaTitulo>Prazo</TabelaTitulo>
            </tr>
          </TabelaCabecalho>
          <TabelaCorpo>
            {linhas.map((l) => (
              <TabelaLinha key={l.id}>
                <TabelaCelula className={NO_CELULAR.titulo}>
                  <TabelaLinkDaLinha href={`${info.endereco}/${l.id}`}>
                    {l.empresa}
                  </TabelaLinkDaLinha>
                </TabelaCelula>
                <TabelaCelula
                  className={cn("text-muted-foreground tabular-nums", NO_CELULAR.oculta)}
                >
                  {formatarData(l.inicio)}
                </TabelaCelula>
                <TabelaCelula className={cn("text-right tabular-nums", NO_CELULAR.oculta)}>
                  {diasEntre(l.inicio, hoje)}
                </TabelaCelula>
                <TabelaCelula className="max-md:col-start-1 max-md:row-start-2">
                  <BarraProgresso feitos={l.feitos} total={l.total} />
                </TabelaCelula>
                <TabelaCelula
                  className={cn(
                    "max-w-80 truncate text-muted-foreground max-md:max-w-none",
                    NO_CELULAR.linha3,
                  )}
                >
                  {l.proximoTitulo ? <SoCelular>Próximo: </SoCelular> : null}
                  {l.proximoTitulo ?? "Tudo feito"}
                </TabelaCelula>
                <TabelaCelula
                  className={cn("tabular-nums", NO_CELULAR.direita1, "max-md:row-span-2")}
                >
                  {l.atrasados ? (
                    <Etiqueta
                      cor="cancelado"
                      rotulo={l.atrasados === 1 ? "1 atrasado" : `${l.atrasados} atrasados`}
                    />
                  ) : l.proximoPrazo ? (
                    formatarData(l.proximoPrazo)
                  ) : (
                    <Etiqueta cor="ativo" rotulo="Pronto" />
                  )}
                </TabelaCelula>
              </TabelaLinha>
            ))}
          </TabelaCorpo>
        </Tabela>
      )}
    </Pagina>
  );
}

/** Checklist de um cliente. */
export async function PaginaChecklist({ fase, id }: { fase: FaseChecklist; id: string }) {
  const usuario = await exigirUsuario();
  const checklist = await obterChecklist(usuario, id);
  if (!checklist || checklist.fase !== fase) notFound();
  const hoje = hojeIso();
  const info = INFO_FASE[fase];
  const feitos = checklist.itens.filter((i) => i.feitoEm).length;
  const total = checklist.itens.length;
  const naFase = checklist.status === fase;
  const podeGravar = podeGravarClientes(usuario.papel);
  const cliente: ClienteDoDialogo = {
    id: checklist.clienteId,
    empresa: checklist.empresa,
    status: checklist.status,
  };
  const proximo = INFO_STATUS_CLIENTE[info.proximo].rotulo;

  return (
    <Pagina
      titulo="Acompanhamento"
      abas={abas()}
      voltar={{ href: info.endereco, rotulo: `Voltar para ${info.rotulo}` }}
    >
      <div className="mb-4 flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-3 shadow-cartao max-md:flex-col max-md:items-stretch max-md:gap-3 max-md:rounded-xl max-md:px-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-3">
            <Link
              href={`/clientes/${checklist.clienteId}`}
              className="truncate font-titulo text-lg font-bold hover:underline"
            >
              {checklist.empresa}
            </Link>
            <EtiquetaStatus status={checklist.status} />
          </div>
          <span className="text-sm text-muted-foreground">
            {info.rotulo} desde {formatarData(checklist.inicio)}
            {naFase ? ` · ${dias(diasEntre(checklist.inicio, hoje))} na fase` : ""} · {feitos} de{" "}
            {total} feitos
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-4 max-md:flex-wrap max-md:justify-between">
          <BarraProgresso feitos={feitos} total={total} largura="w-40" />
          {naFase && podeGravar && total > 0 && feitos === total ? (
            <BotaoMudarStatus
              cliente={cliente}
              rotulo={`Passar para ${proximo}`}
              titulo={`Passar para ${proximo}`}
              preenchimento={{ statusNovo: info.proximo, data: hoje }}
              variante="default"
            />
          ) : null}
        </div>
      </div>
      <ItensChecklist itens={checklist.itens} hoje={hoje} podeGravar={podeGravar} />
    </Pagina>
  );
}

/** Modelo do checklist da fase. */
export async function PaginaModelo({ fase }: { fase: FaseChecklist }) {
  const usuario = await exigirUsuario();
  if (!podeGravarClientes(usuario.papel)) notFound();
  const info = INFO_FASE[fase];
  const itens = await listarModelo(usuario, fase);
  const ativos = itens.filter((i) => i.ativo);
  const prazo = Math.max(0, ...ativos.map((i) => i.prazoDias));

  return (
    <Pagina
      titulo="Acompanhamento"
      abas={abas()}
      voltar={{ href: info.endereco, rotulo: `Voltar para ${info.rotulo}` }}
      acoes={<BotaoNovoItem fase={fase} />}
    >
      <p className="mb-4 text-sm text-muted-foreground">
        Modelo de {info.rotulo.toLowerCase()}: {ativos.length} itens, em até {dias(prazo)}. Vale
        para os próximos clientes; os checklists já criados não mudam.
      </p>
      <EditorModelo fase={fase} itens={itens} />
    </Pagina>
  );
}

/** Bloco na ficha do cliente: cada fase com % e próximo passo. */
export async function BlocoChecklists({
  usuario,
  clienteId,
}: {
  usuario: UsuarioLogado;
  clienteId: string;
}) {
  const lista = await checklistsDoCliente(usuario, clienteId, hojeIso());
  if (lista.length === 0) return null;
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-cartao">
      <h2 className="font-titulo text-base font-bold">Onboarding e implantação</h2>
      <ul className="flex flex-col gap-3">
        {lista.map((k) => (
          <li key={k.id} className="flex flex-col gap-1 text-sm">
            <span className="flex items-center justify-between gap-3">
              <Link
                href={`${INFO_FASE[k.fase].endereco}/${k.id}`}
                className="font-medium text-accent-foreground hover:underline"
              >
                {INFO_FASE[k.fase].rotulo}
              </Link>
              <BarraProgresso feitos={k.feitos} total={k.total} />
            </span>
            <span className="truncate text-muted-foreground">
              {k.proximoTitulo
                ? `Próximo: ${k.proximoTitulo}${k.atrasados ? ` · ${k.atrasados} atrasado(s)` : ""}`
                : "Tudo feito"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
