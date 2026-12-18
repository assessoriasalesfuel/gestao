import { cn } from "cn";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2Icon, ClipboardCheckIcon, RocketIcon, WrenchIcon } from "lucide-react";

import { ConteudoVazio, Pagina } from "@/componentes/layout/pagina";
import { Etiqueta, EtiquetaStatus } from "@/componentes/marca/etiqueta-status";
import { Alternador } from "@/componentes/ui/alternador";
import { exigirUsuario, type UsuarioLogado } from "@/lib/dono";
import { diasEntre, formatarData, hojeIso, somarDias } from "@/lib/formatacao";
import { itemDoMenu } from "@/lib/navegacao";
import { INFO_STATUS_CLIENTE } from "@/lib/status-cliente";
import { BotaoMudarStatus, type ClienteDoDialogo } from "@/modulos/clientes/dialogo-status";
import { podeGravarClientes } from "@/modulos/clientes/opcoes";

import {
  checklistsDoCliente,
  listarEmAndamento,
  listarModelo,
  listarTarefas,
  obterChecklist,
  type ResumoChecklist,
} from "./consultas";
import { BotaoNovoItem, EditorModelo } from "./editor-modelo";
import { ItensChecklist } from "./itens-checklist";
import { FASES_CHECKLIST, INFO_FASE, type FaseChecklist } from "./opcoes";
import { BarraProgresso, porcentagem } from "./pecas";
import { ListaTarefas } from "./tarefas";

/**
 * Acompanhamento (18/12/2026), em três abas:
 * - Tarefas: tudo o que falta fazer, de todos os clientes, separado por prazo (marca ali mesmo).
 * - Clientes: um cartão por cliente em onboarding ou implantação, com progresso e próximo passo.
 * - Modelos: os itens que cada fase cria (fora do caminho do dia a dia).
 * O checklist de cada cliente continua em /acompanhamento/<fase>/<id>.
 */

const abas = () => itemDoMenu("/acompanhamento").abas;
const dias = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

/** Filtro de fase ("Todas · Onboarding · Implantação") em pílulas, com a contagem. */
function FiltroFase({
  endereco,
  atual,
  contagem,
}: {
  endereco: string;
  atual?: FaseChecklist;
  contagem: Record<"todas" | FaseChecklist, number>;
}) {
  const opcoes = [
    { valor: undefined, texto: "Todas", qtd: contagem.todas },
    ...FASES_CHECKLIST.map((f) => ({ valor: f, texto: INFO_FASE[f].rotulo, qtd: contagem[f] })),
  ];
  return (
    <nav aria-label="Fase" className="flex gap-1 rounded-xl bg-muted p-1 max-md:w-full">
      {opcoes.map((o) => {
        const ativa = o.valor === atual;
        return (
          <Link
            key={o.texto}
            href={o.valor ? `${endereco}?fase=${o.valor}` : endereco}
            replace
            scroll={false}
            aria-current={ativa ? "page" : undefined}
            className={cn(
              "flex h-8 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/40 max-md:flex-1 max-md:px-2",
              ativa ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.texto}
            <span className="text-xs text-texto-3 tabular-nums">{o.qtd}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Aba Tarefas. */
export async function PaginaTarefas({ fase }: { fase?: FaseChecklist }) {
  const usuario = await exigirUsuario();
  const hoje = hojeIso();
  const todas = await listarTarefas(usuario);
  const tarefas = fase ? todas.filter((t) => t.fase === fase) : todas;
  const atrasadas = tarefas.filter((t) => t.prazo < hoje).length;
  const contagem = {
    todas: todas.length,
    onboarding: todas.filter((t) => t.fase === "onboarding").length,
    implantacao: todas.filter((t) => t.fase === "implantacao").length,
  };

  return (
    <Pagina
      titulo="Acompanhamento"
      abas={abas()}
      acoes={<FiltroFase endereco="/acompanhamento/tarefas" atual={fase} contagem={contagem} />}
    >
      {tarefas.length === 0 ? (
        <ConteudoVazio
          Icone={CheckCircle2Icon}
          texto="Nenhuma tarefa pendente. As tarefas aparecem sozinhas quando um cliente entra em onboarding ou implantação."
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {tarefas.length === 1 ? "1 tarefa pendente" : `${tarefas.length} tarefas pendentes`}
            {atrasadas ? (
              <span className="font-semibold text-negativo-texto">
                {" "}
                · {atrasadas === 1 ? "1 atrasada" : `${atrasadas} atrasadas`}
              </span>
            ) : null}
            . Marque a caixa para concluir.
          </p>
          <ListaTarefas
            tarefas={tarefas}
            hoje={hoje}
            fimSemana={somarDias(hoje, 7)}
            podeGravar={podeGravarClientes(usuario.papel)}
          />
        </>
      )}
    </Pagina>
  );
}

/** Aba Clientes: um cartão por cliente em onboarding ou implantação. */
export async function PaginaClientes({ fase }: { fase?: FaseChecklist }) {
  const usuario = await exigirUsuario();
  const hoje = hojeIso();
  const todos = await listarEmAndamento(usuario, hoje);
  const lista = fase ? todos.filter((l) => l.fase === fase) : todos;
  const contagem = {
    todas: todos.length,
    onboarding: todos.filter((l) => l.fase === "onboarding").length,
    implantacao: todos.filter((l) => l.fase === "implantacao").length,
  };

  return (
    <Pagina
      titulo="Acompanhamento"
      abas={abas()}
      acoes={<FiltroFase endereco="/acompanhamento/clientes" atual={fase} contagem={contagem} />}
    >
      {lista.length === 0 ? (
        <ConteudoVazio
          Icone={ClipboardCheckIcon}
          texto="Nenhum cliente em onboarding ou implantação agora. O checklist aparece sozinho quando o status muda."
        />
      ) : (
        <ul className="grid grid-cols-3 gap-4 max-xl:grid-cols-2 max-md:grid-cols-1 max-md:gap-3">
          {lista.map((l) => (
            <CartaoCliente key={l.id} l={l} hoje={hoje} />
          ))}
        </ul>
      )}
    </Pagina>
  );
}

function CartaoCliente({ l, hoje }: { l: ResumoChecklist; hoje: string }) {
  const info = INFO_FASE[l.fase];
  const pronto = l.total > 0 && l.feitos === l.total;
  const p = porcentagem(l.feitos, l.total);
  return (
    <li>
      <Link
        href={`${info.endereco}/${l.id}`}
        className={cn(
          "flex h-full flex-col gap-4 rounded-2xl border bg-card p-5 shadow-cartao transition outline-none hover:-translate-y-px hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/40 max-md:rounded-xl max-md:p-4",
          l.atrasados ? "border-[var(--status-cancelado-ponto)]/40" : "border-border",
        )}
      >
        <span className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col gap-1">
            <span className="line-clamp-2 font-semibold">{l.empresa}</span>
            <span className="text-xs text-muted-foreground">
              {info.rotulo} · {dias(diasEntre(l.inicio, hoje))} na fase
            </span>
          </span>
          {l.atrasados ? (
            <Etiqueta
              cor="cancelado"
              rotulo={l.atrasados === 1 ? "1 atrasada" : `${l.atrasados} atrasadas`}
            />
          ) : pronto ? (
            <Etiqueta cor="ativo" rotulo="Pronto para avançar" />
          ) : (
            <EtiquetaStatus status={l.fase} />
          )}
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="flex items-baseline justify-between text-sm">
            <span className="font-titulo text-2xl font-bold tabular-nums">{p}%</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {l.feitos} de {l.total} feitas
            </span>
          </span>
          <span
            role="progressbar"
            aria-valuenow={p}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${p}% concluído`}
            className="h-2 overflow-hidden rounded-full bg-secondary"
          >
            <span
              className={cn(
                "block h-full rounded-full",
                pronto ? "bg-positivo-texto" : "bg-primary",
              )}
              style={{ width: `${p}%` }}
            />
          </span>
        </span>
        <span className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <span className="min-w-0">
            <span className="block text-xs text-texto-3">Próximo passo</span>
            <span className="block truncate font-medium">{l.proximoTitulo ?? "Tudo feito"}</span>
          </span>
          {l.proximoPrazo ? (
            <span
              className={cn(
                "shrink-0 text-xs whitespace-nowrap tabular-nums",
                l.proximoPrazo < hoje
                  ? "font-semibold text-negativo-texto"
                  : "text-muted-foreground",
              )}
            >
              {l.proximoPrazo === hoje ? "Hoje" : `até ${formatarData(l.proximoPrazo).slice(0, 5)}`}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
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

  const p = porcentagem(feitos, total);
  const prazoFinal = checklist.itens.reduce((m, i) => (i.prazo > m ? i.prazo : m), "");
  const atrasados = checklist.itens.filter((i) => !i.feitoEm && i.prazo < hoje).length;

  return (
    <Pagina
      titulo="Acompanhamento"
      abas={abas()}
      voltar={{ href: "/acompanhamento/clientes", rotulo: "Voltar para os clientes" }}
    >
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-4 rounded-2xl border border-border bg-card p-6 shadow-cartao max-md:mb-3 max-md:grid-cols-1 max-md:rounded-xl max-md:p-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href={`/clientes/${checklist.clienteId}`}
              className="truncate font-titulo text-xl font-bold hover:underline max-md:text-lg"
            >
              {checklist.empresa}
            </Link>
            <EtiquetaStatus status={checklist.status} />
          </div>
          <span className="text-sm text-muted-foreground">
            {info.rotulo} desde {formatarData(checklist.inicio)}
            {naFase ? ` · ${dias(diasEntre(checklist.inicio, hoje))} na fase` : ""}
            {prazoFinal ? ` · prazo final ${formatarData(prazoFinal)}` : ""}
          </span>
          <span className="mt-2 flex items-center gap-3">
            <span
              role="progressbar"
              aria-valuenow={p}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${p}% concluído`}
              className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary"
            >
              <span
                className={cn(
                  "block h-full rounded-full",
                  p === 100 ? "bg-positivo-texto" : "bg-primary",
                )}
                style={{ width: `${p}%` }}
              />
            </span>
            <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
              {feitos} de {total}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-6 max-md:justify-between">
          <span className="flex flex-col items-end max-md:items-start">
            <span className="font-titulo text-3xl font-bold tabular-nums">{p}%</span>
            <span
              className={cn(
                "text-xs",
                atrasados ? "font-semibold text-negativo-texto" : "text-muted-foreground",
              )}
            >
              {atrasados
                ? `${atrasados === 1 ? "1 atrasada" : `${atrasados} atrasadas`}`
                : feitos === total
                  ? "Tudo feito"
                  : "Em dia"}
            </span>
          </span>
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
export async function PaginaModelo({ fase = "onboarding" }: { fase?: FaseChecklist }) {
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
      acoes={
        <>
          <Alternador
            rotulo="Fase do modelo"
            opcoes={FASES_CHECKLIST.map((f) => ({
              texto: INFO_FASE[f].rotulo,
              href: `/acompanhamento/modelos?fase=${f}`,
              Icone: f === "onboarding" ? RocketIcon : WrenchIcon,
              atual: f === fase,
            }))}
          />
          <BotaoNovoItem fase={fase} />
        </>
      }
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
