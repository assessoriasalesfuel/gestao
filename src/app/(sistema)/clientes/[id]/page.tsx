import { notFound } from "next/navigation";
import { AtSignIcon, MailIcon, MessageCircleIcon, Trash2Icon } from "lucide-react";

import { Indicador } from "@/componentes/graficos/blocos";
import { Pagina } from "@/componentes/layout/pagina";
import { EtiquetaStatus } from "@/componentes/marca/etiqueta-status";
import { AvisoDaPagina } from "@/componentes/ui/aviso-da-pagina";
import { BotaoComConfirmacao } from "@/componentes/ui/confirmacao";
import { formatarReais } from "@/lib/dinheiro";
import { exigirUsuario } from "@/lib/dono";
import { diasEntre, formatarData, hojeIso, textoPrazo } from "@/lib/formatacao";
import { INFO_STATUS_CLIENTE } from "@/lib/status-cliente";
import {
  formatarDocumento,
  formatarWhatsapp,
  linkInstagram,
  linkWhatsapp,
} from "@/lib/validacao-br";
import { excluirCliente } from "@/modulos/clientes/acoes";
import {
  ehCodigoDeCliente,
  listarCidades,
  listarHistorico,
  listarSegmentos,
  obterCliente,
} from "@/modulos/clientes/consultas";
import { BotaoEditarCliente } from "@/modulos/clientes/formulario";
import { BotaoMudarStatus } from "@/modulos/clientes/dialogo-status";
import { BlocoChecklists } from "@/modulos/acompanhamento/paginas";
import {
  BlocoContrato,
  BlocoVendas,
  financeiroDoCliente,
  SecaoFicha,
} from "@/modulos/financeiro/contratos/blocos-ficha";
import { totalMensalCentavos } from "@/modulos/financeiro/consultas";
import { podeFinanceiro } from "@/modulos/financeiro/opcoes";
import { podeGravarClientes, ROTULO_MOTIVO_SAIDA, ROTULO_ORIGEM } from "@/modulos/clientes/opcoes";

const MENSAGENS = { salvo: "Cliente salvo.", restaurado: "Cliente restaurado." };

/** Linha da ficha: rótulo em cima, valor embaixo (Parte 22). */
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
      <dd className="text-sm break-words">{children || "—"}</dd>
    </div>
  );
}

/** Atalho de contato: ícone redondo + texto clicável. */
function Contato({
  icone: Icone,
  rotulo,
  href,
  externo,
  children,
}: {
  icone: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  rotulo: string;
  href?: string;
  externo?: boolean;
  children: React.ReactNode;
}) {
  const conteudo = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-accent-foreground">
        <Icone className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-xs text-muted-foreground">{rotulo}</span>
        <span
          className="truncate text-sm font-medium max-md:break-all max-md:whitespace-normal"
          title={typeof children === "string" ? children : undefined}
        >
          {children}
        </span>
      </span>
    </>
  );
  const classe = "flex items-center gap-3 rounded-xl px-2 py-1.5 -mx-2";
  return href ? (
    <a
      href={href}
      {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`${classe} transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/40`}
    >
      {conteudo}
    </a>
  ) : (
    <div className={`${classe} text-muted-foreground`}>{conteudo}</div>
  );
}

const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

/** "há 7 meses", "há 1 ano e 2 meses", "há 12 dias". */
function tempoDeCliente(desde: string, hoje: string): { valor: string } {
  const [a1, m1, d1] = desde.split("-").map(Number) as [number, number, number];
  const [a2, m2, d2] = hoje.split("-").map(Number) as [number, number, number];
  let meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (meses < 1) {
    const dias = Math.max(0, diasEntre(desde, hoje));
    return { valor: dias === 1 ? "1 dia" : `${dias} dias` };
  }
  const anos = Math.floor(meses / 12);
  meses %= 12;
  const txtM = meses ? `${meses} ${meses === 1 ? "mês" : "meses"}` : "";
  const txtA = anos ? `${anos} ${anos === 1 ? "ano" : "anos"}` : "";
  return { valor: [txtA, txtM].filter(Boolean).join(" e ") };
}

export default async function PaginaCliente({ params }: PageProps<"/clientes/[id]">) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  if (!ehCodigoDeCliente(id)) notFound();
  const [c, historico, segmentos, cidades] = await Promise.all([
    obterCliente(usuario, id),
    listarHistorico(usuario, id),
    listarSegmentos(usuario),
    listarCidades(usuario),
  ]);
  if (!c) notFound();

  const podeGravar = podeGravarClientes(usuario.papel);
  const financeiro = podeFinanceiro(usuario.papel);
  const clienteDialogo = { id: c.id, empresa: c.empresa, status: c.status };
  const hoje = hojeIso();
  const fin = financeiro ? await financeiroDoCliente(usuario, c.id) : null;
  // Parte 30: com reajuste programado, o valor que vale hoje é o do contrato que ainda não acabou.
  const vigente =
    fin?.ativo && fin.ativo.inicio > hoje
      ? (fin.antigos.find((k) => k.fim && k.fim >= hoje) ?? fin.ativo)
      : fin?.ativo;
  const aviso = c.status === "aviso_previo" && c.avisoPrevioFim ? c.avisoPrevioFim : null;
  const avisoTerminou = aviso ? diasEntre(hoje, aviso) < 0 : false;
  // Motivo do aviso, para já vir preenchido ao confirmar o cancelamento.
  const entradaDoAviso = historico.find((h) => h.statusNovo === "aviso_previo");

  return (
    <Pagina
      titulo={c.empresa}
      voltar={{ href: "/clientes", rotulo: "Voltar para a lista de clientes" }}
      aposTitulo={
        <>
          <EtiquetaStatus status={c.status} />
          {podeGravar ? <BotaoMudarStatus cliente={clienteDialogo} /> : null}
        </>
      }
      acoes={
        podeGravar ? (
          <>
            <BotaoComConfirmacao
              variante="ghost"
              className="max-md:size-9 max-md:px-0"
              rotulo={
                <>
                  <Trash2Icon aria-hidden />
                  <span className="max-md:sr-only">Excluir</span>
                </>
              }
              titulo={`Excluir ${c.empresa}?`}
              descricao="Use só para cadastro feito por engano. O cliente some das telas, mas fica guardado no banco. Se o cliente saiu, o certo é mudar o status para Cancelado."
              confirmar="Excluir cadastro"
              acao={excluirCliente.bind(null, c.id)}
            />
            <BotaoEditarCliente
              id={c.id}
              empresa={c.empresa}
              listas={{ segmentos, cidades }}
              iniciais={{
                empresa: c.empresa,
                documento: c.documento ?? "",
                responsavel: c.responsavel,
                whatsapp: c.whatsapp,
                email: c.email ?? "",
                cidade: c.cidade ?? "",
                uf: c.uf ?? "",
                segmento: c.segmento ?? "",
                instagram: c.instagram ?? "",
                origem: c.origem,
                dataEntrada: c.dataEntrada,
                observacoes: c.observacoes ?? "",
              }}
            />
          </>
        ) : null
      }
    >
      <AvisoDaPagina mensagens={MENSAGENS} />
      {aviso ? (
        <div
          role={avisoTerminou ? "alert" : "status"}
          className="mb-4 flex items-center justify-between gap-4 rounded-2xl border px-5 py-2 text-sm"
          style={{
            backgroundColor: "var(--status-aviso-fundo)",
            borderColor: "var(--status-aviso-ponto)",
            color: "var(--status-aviso-texto)",
          }}
        >
          <p>
            {avisoTerminou ? (
              <>
                <strong>Aviso prévio terminou</strong> em {formatarData(aviso)} (
                {textoPrazo(aviso, hoje)}).
              </>
            ) : (
              <>
                Aviso prévio até <strong>{formatarData(aviso)}</strong> · {textoPrazo(aviso, hoje)}
              </>
            )}
          </p>
          {avisoTerminou && podeGravar ? (
            <BotaoMudarStatus
              cliente={clienteDialogo}
              rotulo="Confirmar cancelamento"
              titulo="Confirmar cancelamento"
              variante="destructive"
              preenchimento={{
                statusNovo: "cancelado",
                data: aviso,
                motivoTipo: entradaDoAviso?.motivoTipo ?? null,
                motivo: entradaDoAviso?.motivo ?? null,
              }}
            />
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-4 gap-5 max-md:grid-cols-2 max-md:gap-3">
          {fin ? (
            <>
              <Indicador
                rotulo="Total mensal"
                valor={vigente ? formatarReais(totalMensalCentavos(vigente)) : "—"}
                detalhe={
                  vigente && fin.ativo && vigente !== fin.ativo
                    ? `${formatarReais(totalMensalCentavos(fin.ativo))} a partir de ${formatarData(fin.ativo.inicio)}`
                    : vigente
                      ? `${vigente.plano} · vence dia ${vigente.diaVencimento}`
                      : "Sem contrato ativo"
                }
              />
              <Indicador
                rotulo="Em aberto"
                valor={formatarReais(fin.aberto.total)}
                tom={fin.aberto.atrasadas ? "negativo" : undefined}
                detalhe={
                  fin.aberto.atrasadas
                    ? `${fin.aberto.atrasadas} atrasada${fin.aberto.atrasadas > 1 ? "s" : ""}`
                    : fin.aberto.quantidade
                      ? `${fin.aberto.quantidade} cobrança${fin.aberto.quantidade > 1 ? "s" : ""} a vencer`
                      : "Nada em aberto"
                }
                href={fin.aberto.quantidade ? `/financeiro/receber?cliente=${c.id}` : undefined}
              />
              <Indicador
                rotulo="Já recebido"
                valor={formatarReais(fin.aberto.recebido)}
                detalhe="Tudo o que o cliente já pagou"
              />
            </>
          ) : null}
          <Indicador
            rotulo="Cliente há"
            valor={tempoDeCliente(c.dataEntrada, hoje).valor}
            detalhe={`Desde ${formatarData(c.dataEntrada)}`}
          />
        </div>

        <div className="grid grid-cols-3 items-start gap-5 max-md:grid-cols-1 max-md:gap-3">
          <div className="col-span-2 flex min-w-0 flex-col gap-5 max-md:col-span-1">
            {fin ? <BlocoContrato cliente={clienteDialogo} dados={fin} /> : null}
            {fin ? <BlocoVendas usuario={usuario} cliente={clienteDialogo} dados={fin} /> : null}
            <SecaoFicha titulo="Histórico">
              <ol className="flex flex-col">
                {historico.map((h, i) => (
                  <li key={h.id} className="relative flex gap-4 pb-4 pl-6 last:pb-0">
                    <span
                      aria-hidden
                      className="absolute top-1.5 left-0 size-2.5 rounded-full"
                      style={{
                        backgroundColor: `var(--status-${INFO_STATUS_CLIENTE[h.statusNovo].cor}-ponto)`,
                      }}
                    />
                    {i < historico.length - 1 ? (
                      <span
                        aria-hidden
                        className="absolute top-5 bottom-0 left-[0.28rem] w-px bg-border"
                      />
                    ) : null}
                    <span className="w-24 shrink-0 text-sm text-muted-foreground tabular-nums">
                      {formatarData(h.data)}
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5 text-sm">
                      <span className="font-medium">
                        {INFO_STATUS_CLIENTE[h.statusNovo].rotulo}
                      </span>
                      <span className="text-muted-foreground">
                        {h.statusAnterior
                          ? `Antes: ${INFO_STATUS_CLIENTE[h.statusAnterior].rotulo}`
                          : "Cadastrado"}
                        {h.motivoTipo ? ` · ${ROTULO_MOTIVO_SAIDA[h.motivoTipo]}` : ""}
                        {h.motivo ? ` · “${h.motivo}”` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </SecaoFicha>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <SecaoFicha titulo="Contato">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary font-titulo text-sm font-bold text-primary-foreground"
                >
                  {iniciais(c.responsavel)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{c.responsavel}</span>
                  <span className="text-xs text-muted-foreground">Responsável</span>
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <Contato
                  icone={MessageCircleIcon}
                  rotulo="WhatsApp"
                  href={linkWhatsapp(c.whatsapp)}
                  externo
                >
                  {formatarWhatsapp(c.whatsapp)}
                </Contato>
                <Contato
                  icone={MailIcon}
                  rotulo="E-mail"
                  href={c.email ? `mailto:${c.email}` : undefined}
                >
                  {c.email || "Não informado"}
                </Contato>
                <Contato
                  icone={AtSignIcon}
                  rotulo="Instagram"
                  href={c.instagram ? linkInstagram(c.instagram) : undefined}
                  externo
                >
                  {c.instagram ? `@${c.instagram}` : "Não informado"}
                </Contato>
              </div>
            </SecaoFicha>

            <SecaoFicha titulo="Empresa">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 max-md:grid-cols-1">
                <Item rotulo="CNPJ / CPF" className="col-span-2 max-md:col-span-1">
                  {c.documento ? formatarDocumento(c.documento) : null}
                </Item>
                <Item rotulo="Segmento">{c.segmento}</Item>
                <Item rotulo="Cidade">
                  {c.cidade ? `${c.cidade}${c.uf ? `/${c.uf}` : ""}` : null}
                </Item>
                <Item rotulo="Origem">{ROTULO_ORIGEM[c.origem]}</Item>
                {c.observacoes ? (
                  <Item rotulo="Observações" className="col-span-2 max-md:col-span-1">
                    <span className="whitespace-pre-line text-muted-foreground">
                      {c.observacoes}
                    </span>
                  </Item>
                ) : null}
              </dl>
            </SecaoFicha>

            <BlocoChecklists usuario={usuario} clienteId={c.id} />
          </div>
        </div>
      </div>
    </Pagina>
  );
}
