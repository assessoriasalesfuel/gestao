import type { UsuarioLogado } from "@/lib/dono";
import { formatarReais } from "@/lib/dinheiro";
import { formatarData, hojeIso } from "@/lib/formatacao";
import type { StatusCliente } from "@/lib/status-cliente";

import {
  contratosDoCliente,
  contratoTemPagamento,
  mesesParaReajuste,
  emAbertoDoCliente,
  garantirCobrancas,
  listarServicos,
  totalMensalCentavos,
  vendasDoCliente,
} from "../consultas";
import { BotaoContrato } from "./dialogo-contrato";
import { BotaoReajuste } from "./dialogo-reajuste";
import { BotaoCancelarVenda, BotaoRegistrarVenda } from "./dialogo-venda";
import { NOME_USUARIO_EXTRA } from "../opcoes";

type ClienteFicha = { id: string; empresa: string; status: StatusCliente };

/** Moldura dos blocos da ficha do cliente (Parte 22). */
export function SecaoFicha({
  titulo,
  acao,
  className,
  children,
}: {
  titulo: string;
  acao?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-cartao max-md:rounded-xl max-md:p-4 ${className ?? ""}`}
    >
      <header className="flex min-h-8 items-center justify-between gap-3 max-md:flex-wrap max-md:gap-2">
        <h2 className="font-titulo text-base font-bold">{titulo}</h2>
        {acao}
      </header>
      {children}
    </section>
  );
}

/** Dados financeiros da ficha, buscados uma vez só para o topo e para os blocos. */
export async function financeiroDoCliente(usuario: UsuarioLogado, clienteId: string) {
  const hoje = hojeIso();
  await garantirCobrancas(usuario, hoje);
  const [contratos, servicos, aberto, vendas] = await Promise.all([
    contratosDoCliente(usuario, clienteId),
    listarServicos(usuario, { apenasAtivos: true, tipo: undefined }),
    emAbertoDoCliente(usuario, clienteId, hoje),
    vendasDoCliente(usuario, clienteId),
  ]);
  const ativo = contratos.find((c) => c.fim === null);
  // Contrato sem nenhuma cobrança paga pode ser corrigido por inteiro, até a data (Parte 27).
  const [temPagamento, opcoesReajuste] = ativo
    ? await Promise.all([
        contratoTemPagamento(usuario, ativo.id),
        mesesParaReajuste(usuario, ativo, hoje),
      ])
    : [false, []];
  return {
    ativo: ativo ? { ...ativo, temPagamento } : undefined,
    /** Parte 30: próxima mensalidade e as 6 seguintes (início do reajuste). */
    opcoesReajuste,
    antigos: contratos.filter((c) => c.fim !== null),
    servicos,
    aberto,
    vendas,
  };
}

export type FinanceiroDoCliente = Awaited<ReturnType<typeof financeiroDoCliente>>;

function Dado({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-muted/60 px-4 py-3">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="truncate text-sm font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

/** Bloco "Contrato": os dados do contrato ativo em quadrinhos e os contratos anteriores. */
export function BlocoContrato({
  cliente,
  dados,
}: {
  cliente: ClienteFicha;
  dados: FinanceiroDoCliente;
}) {
  const { ativo, antigos, servicos } = dados;
  // Parte 30: contrato novo que ainda não começou (reajuste programado) e o que vale até lá.
  const programado =
    ativo && ativo.inicio > hojeIso()
      ? antigos.find((c) => c.fim && c.fim >= hojeIso())
      : undefined;
  const planos = servicos.filter((s) => s.tipo === "plano");
  const valorExtraPadrao = servicos.find((s) => s.nome === NOME_USUARIO_EXTRA)?.precoCentavos ?? 0;
  const podeTerContrato = cliente.status !== "cancelado";

  return (
    <SecaoFicha
      titulo="Contrato"
      acao={
        podeTerContrato ? (
          <div className="flex items-center gap-2">
            {ativo && dados.opcoesReajuste.length ? (
              <BotaoReajuste
                cliente={cliente}
                valorAtual={ativo.valorCentavos}
                extrasCentavos={ativo.usuariosExtras * ativo.valorUsuarioExtraCentavos}
                opcoes={dados.opcoesReajuste}
              />
            ) : null}
            <BotaoContrato
              cliente={cliente}
              planos={planos}
              valorExtraPadrao={valorExtraPadrao}
              atual={ativo}
            />
          </div>
        ) : null
      }
    >
      {ativo ? (
        <>
          <dl className="grid grid-cols-3 gap-3 max-md:grid-cols-1">
            <Dado rotulo="Plano">{ativo.plano}</Dado>
            <Dado rotulo="Valor do plano">{formatarReais(ativo.valorCentavos)}/mês</Dado>
            <Dado rotulo="Vencimento">Todo dia {ativo.diaVencimento}</Dado>
            <Dado rotulo="Início do contrato">{formatarData(ativo.inicio)}</Dado>
            <Dado rotulo="Usuários extras">
              {ativo.usuariosExtras > 0
                ? `${ativo.usuariosExtras} (+ ${formatarReais(ativo.usuariosExtras * ativo.valorUsuarioExtraCentavos)})`
                : "Nenhum"}
            </Dado>
            <Dado rotulo="Anúncios na Meta">
              {ativo.investimentoAnunciosCentavos !== null
                ? `${formatarReais(ativo.investimentoAnunciosCentavos)}/mês`
                : "—"}
            </Dado>
          </dl>
          {programado ? (
            <p className="rounded-xl bg-accent px-4 py-2.5 text-sm text-accent-foreground">
              Reajuste programado: <strong>{formatarReais(totalMensalCentavos(ativo))}/mês</strong>{" "}
              a partir de {formatarData(ativo.inicio)}. Até lá,{" "}
              {formatarReais(totalMensalCentavos(programado))}/mês.
            </p>
          ) : null}
          {ativo.observacoes ? (
            <p className="text-sm whitespace-pre-line text-muted-foreground">{ativo.observacoes}</p>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {podeTerContrato ? "Sem contrato ativo." : "Cliente cancelado: sem contrato ativo."}
        </p>
      )}
      {antigos.length ? (
        <div className="flex flex-col gap-1 border-t border-border pt-3">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Contratos anteriores
          </h3>
          <ul className="flex flex-col text-sm text-muted-foreground">
            {antigos.map((c) => (
              <li key={c.id} className="py-0.5 tabular-nums">
                {formatarData(c.inicio)} → {formatarData(c.fim)} · {c.plano} ·{" "}
                {formatarReais(totalMensalCentavos(c))}/mês
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </SecaoFicha>
  );
}

/** Bloco "Serviços avulsos": vendas registradas e botão de registrar. */
export async function BlocoVendas({
  usuario,
  cliente,
  dados,
}: {
  usuario: UsuarioLogado;
  cliente: ClienteFicha;
  dados: FinanceiroDoCliente;
}) {
  const avulsos = await listarServicos(usuario, { apenasAtivos: true, tipo: "avulso" });
  const { vendas } = dados;
  return (
    <SecaoFicha
      titulo="Serviços avulsos"
      acao={<BotaoRegistrarVenda cliente={cliente} avulsos={avulsos} />}
    >
      {vendas.length ? (
        <ul className="flex flex-col">
          {vendas.map((v) => (
            <li
              key={v.id}
              className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-sm last:border-b-0"
            >
              <div className={v.canceladaEm ? "text-muted-foreground line-through" : undefined}>
                <span className="font-medium">{v.servico}</span> ·{" "}
                <span className="tabular-nums">{formatarReais(v.valorCentavos)}</span>
                {v.parcelas > 1 ? ` em ${v.parcelas}x` : " à vista"} · {formatarData(v.data)}
                {v.observacao ? (
                  <span className="block text-xs text-muted-foreground">{v.observacao}</span>
                ) : null}
              </div>
              {v.canceladaEm ? (
                <span
                  className="text-xs text-muted-foreground"
                  title={v.motivoCancelamento ?? undefined}
                >
                  Cancelada
                </span>
              ) : (
                <BotaoCancelarVenda vendaId={v.id} servico={v.servico} />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhuma venda avulsa.</p>
      )}
    </SecaoFicha>
  );
}
