import { sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import { exigirUsuario } from "@/lib/dono";
import { podeFinanceiro, ROTULO_FORMA } from "@/modulos/financeiro/opcoes";

/**
 * Planilha (.csv que abre no Excel) do mês: /financeiro/exportar?tipo=receber|pagar&mes=2026-12
 * (Parte 19). Separador ";", vírgula nos centavos e BOM para o Excel ler os acentos.
 */

type Linha = Record<string, unknown>;

const forma = (v: unknown) =>
  v ? (ROTULO_FORMA[v as keyof typeof ROTULO_FORMA] ?? String(v)) : "";

const reais = (centavos: unknown) =>
  centavos === null || centavos === undefined
    ? ""
    : (Number(centavos) / 100).toFixed(2).replace(".", ",");
const data = (iso: unknown) => {
  if (!iso) return "";
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
const celula = (v: unknown) => {
  const texto = String(v ?? "");
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};
const situacao = (l: Linha, hoje: string) =>
  l.cancelada_em
    ? "Cancelada"
    : l.pago_em
      ? "Paga"
      : String(l.vencimento) < hoje
        ? "Atrasada"
        : "A vencer";

export async function GET(request: Request) {
  const usuario = await exigirUsuario();
  if (!podeFinanceiro(usuario.papel)) return new Response("Sem permissão.", { status: 403 });

  const url = new URL(request.url);
  const tipo = url.searchParams.get("tipo") === "pagar" ? "pagar" : "receber";
  // Período (Parte 29): "2027" (ano todo) ou "2027-03" (um mês).
  const pedido = url.searchParams.get("mes") ?? "";
  const mes = /^\d{4}(-\d{2})?$/.test(pedido) ? pedido : new Date().toISOString().slice(0, 7);
  const inicio = mes.length === 4 ? `${mes}-01-01` : `${mes}-01`;
  const duracao = mes.length === 4 ? "1 year" : "1 month";
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );

  const linhas = await comUsuario(usuario.id, async (tx) => {
    const consulta =
      tipo === "receber"
        ? sql`select c.empresa as quem, b.descricao, b.vencimento::text, b.valor_centavos,
                b.pago_em::text, b.valor_pago_centavos, b.forma_recebimento::text as forma,
                b.cancelada_em, b.motivo_cancelamento
                from cobrancas b join clientes c on c.id = b.cliente_id
               where b.vencimento >= ${inicio}::date
                 and b.vencimento < ${inicio}::date + ${duracao}::interval
               order by b.vencimento, c.empresa`
        : sql`select coalesce(d.fornecedor, '') as quem, d.descricao, k.nome as categoria,
                d.vencimento::text, d.valor_centavos, d.pago_em::text, d.valor_pago_centavos,
                d.forma_pagamento::text as forma, d.cancelada_em, d.motivo_cancelamento
                from despesas d join categorias_despesa k on k.id = d.categoria_id
               where d.vencimento >= ${inicio}::date
                 and d.vencimento < ${inicio}::date + ${duracao}::interval
               order by d.vencimento, d.descricao`;
    return (await tx.execute(consulta)).rows as Linha[];
  });

  const cabecalho =
    tipo === "receber"
      ? [
          "Cliente",
          "Descrição",
          "Vencimento",
          "Valor (R$)",
          "Situação",
          "Pago em",
          "Valor pago (R$)",
          "Forma",
          "Motivo do cancelamento",
        ]
      : [
          "Fornecedor",
          "Descrição",
          "Categoria",
          "Vencimento",
          "Valor (R$)",
          "Situação",
          "Pago em",
          "Valor pago (R$)",
          "Forma",
          "Motivo do cancelamento",
        ];
  const corpo = linhas.map((l) =>
    (tipo === "receber"
      ? [
          l.quem,
          l.descricao,
          data(l.vencimento),
          reais(l.valor_centavos),
          situacao(l, hoje),
          data(l.pago_em),
          reais(l.valor_pago_centavos),
          forma(l.forma),
          l.motivo_cancelamento,
        ]
      : [
          l.quem,
          l.descricao,
          l.categoria,
          data(l.vencimento),
          reais(l.valor_centavos),
          situacao(l, hoje),
          data(l.pago_em),
          reais(l.valor_pago_centavos),
          forma(l.forma),
          l.motivo_cancelamento,
        ]
    )
      .map(celula)
      .join(";"),
  );
  const texto = "﻿" + [cabecalho.join(";"), ...corpo].join("\r\n");
  const nome = `${tipo === "receber" ? "a-receber" : "a-pagar"}-${mes}.csv`;
  return new Response(texto, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}"`,
    },
  });
}
