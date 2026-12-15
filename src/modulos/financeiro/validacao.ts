import { z } from "zod";

import { lerReais } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/formatacao";

import { FORMAS_RECEBIMENTO, TIPOS_SERVICO } from "./opcoes";

/** Regras dos formulários do financeiro, conferidas no servidor. Valores saem em centavos. */

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

/** Campo em reais ("1.200,50") → centavos; vazio vira null. */
const reaisOpcional = z
  .string()
  .max(20)
  .transform((v) => lerReais(v));

const reaisObrigatorio = (mensagem: string) =>
  reaisOpcional.refine((v) => v !== null, mensagem).transform((v) => v as number);

const marcado = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "sim");

export const esquemaServico = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  nome: z.string().trim().min(1, "Informe o nome.").max(80, "Use no máximo 80 caracteres."),
  tipo: z.enum(TIPOS_SERVICO, "Escolha o tipo."),
  preco: reaisOpcional,
  aPartirDe: marcado,
  ativo: marcado,
});

export const esquemaContrato = z.object({
  clienteId: z.uuid("Cliente inválido."),
  planoId: z.uuid("Escolha o plano."),
  valor: reaisObrigatorio("Informe o valor do plano."),
  diaVencimento: z.coerce
    .number("Informe o dia.")
    .int("Use um dia de 1 a 28.")
    .min(1, "Use um dia de 1 a 28.")
    .max(28, "Use um dia de 1 a 28."),
  inicio: z.iso.date("Data inválida."),
  usuariosExtras: z.coerce
    .number("Informe a quantidade.")
    .int("Use um número inteiro.")
    .min(0, "Não pode ser negativo.")
    .max(999, "Quantidade alta demais."),
  valorUsuarioExtra: reaisOpcional.transform((v) => v ?? 0),
  investimentoAnuncios: reaisOpcional,
  observacoes: textoOpcional(1000),
});

export const esquemaVenda = z.object({
  clienteId: z.uuid("Cliente inválido."),
  servicoId: z.uuid("Escolha o serviço."),
  valor: reaisObrigatorio("Informe o valor da venda."),
  parcelas: z.coerce
    .number("Informe as parcelas.")
    .int("Use um número inteiro.")
    .min(1, "Mínimo 1 (à vista).")
    .max(24, "Máximo 24 parcelas."),
  data: z.iso
    .date("Data inválida.")
    .refine((d) => d <= hojeIso(), "A data não pode ser no futuro."),
  observacao: textoOpcional(500),
});

export const esquemaCancelarVenda = z.object({
  vendaId: z.uuid("Venda inválida."),
  motivo: z.string().trim().min(1, "Escreva o motivo.").max(300, "Use no máximo 300 caracteres."),
});

const dataValida = z.iso.date("Data inválida.");

export const esquemaReceber = z.object({
  cobrancaId: z.uuid("Cobrança inválida."),
  pagoEm: dataValida.refine((d) => d <= hojeIso(), "A data não pode ser no futuro."),
  valorPago: reaisObrigatorio("Informe o valor recebido."),
  forma: z.enum(FORMAS_RECEBIMENTO, "Escolha a forma de recebimento."),
  /** Pagamento em partes: quando vence o restante (vazio = mesmo vencimento). */
  restanteVence: z.union([z.literal(""), dataValida]).optional(),
});

export const esquemaEditarCobranca = z.object({
  cobrancaId: z.uuid("Cobrança inválida."),
  descricao: z
    .string()
    .trim()
    .min(1, "Informe a descrição.")
    .max(200, "Use no máximo 200 caracteres."),
  vencimento: dataValida,
  valor: reaisObrigatorio("Informe o valor."),
});

export const esquemaCobrancaManual = z.object({
  clienteId: z.uuid("Escolha o cliente."),
  descricao: z
    .string()
    .trim()
    .min(1, "Informe a descrição.")
    .max(200, "Use no máximo 200 caracteres."),
  vencimento: dataValida,
  valor: reaisObrigatorio("Informe o valor."),
});

export const esquemaCancelarCobranca = z.object({
  cobrancaId: z.uuid("Cobrança inválida."),
  motivo: z.string().trim().min(1, "Escreva o motivo.").max(300, "Use no máximo 300 caracteres."),
});

// ---------------------------------------------------------------------------------------------
// Despesas (Parte 8)
// ---------------------------------------------------------------------------------------------

const descricaoDespesa = z
  .string()
  .trim()
  .min(1, "Informe a descrição.")
  .max(200, "Use no máximo 200 caracteres.");

const nomeCategoria = z
  .string()
  .trim()
  .min(1, "Informe o nome.")
  .max(60, "Use no máximo 60 caracteres.");

const mesValido = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês inválido.");

const diaDoMes = z.coerce
  .number("Informe o dia.")
  .int("Use um dia de 1 a 28.")
  .min(1, "Use um dia de 1 a 28.")
  .max(28, "Use um dia de 1 a 28.");

const camposDespesa = {
  descricao: descricaoDespesa,
  categoriaId: z.uuid("Escolha a categoria."),
  fornecedor: textoOpcional(120),
  valor: reaisObrigatorio("Informe o valor."),
  observacao: textoOpcional(500),
};

export const esquemaNovaDespesa = z
  .object({ ...camposDespesa, vencimento: dataValida, repete: marcado })
  .refine((d) => !d.repete || Number(d.vencimento.slice(8, 10)) <= 28, {
    path: ["vencimento"],
    message: "Para despesa fixa, use um vencimento entre os dias 1 e 28.",
  });

export const esquemaEditarDespesa = z.object({
  ...camposDespesa,
  despesaId: z.uuid("Despesa inválida."),
  vencimento: dataValida,
});

export const esquemaPagar = z.object({
  despesaId: z.uuid("Despesa inválida."),
  pagoEm: dataValida.refine((d) => d <= hojeIso(), "A data não pode ser no futuro."),
  valorPago: reaisObrigatorio("Informe o valor pago."),
  forma: z.enum(FORMAS_RECEBIMENTO, "Escolha a forma de pagamento."),
});

export const esquemaCancelarDespesa = z.object({
  despesaId: z.uuid("Despesa inválida."),
  motivo: z.string().trim().min(1, "Escreva o motivo.").max(300, "Use no máximo 300 caracteres."),
});

export const esquemaEditarRecorrente = z.object({
  ...camposDespesa,
  recorrenteId: z.uuid("Despesa fixa inválida."),
  diaVencimento: diaDoMes,
});

export const esquemaEncerrarRecorrente = z.object({
  recorrenteId: z.uuid("Despesa fixa inválida."),
  ultimoMes: mesValido,
});

export const esquemaCategoria = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  nome: nomeCategoria,
});
