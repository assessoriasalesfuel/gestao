import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgPolicy,
  pgSchema,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import { STATUS_CLIENTE } from "@/lib/status-cliente";
import { MOTIVOS_SAIDA, ORIGENS_CLIENTE } from "@/modulos/clientes/opcoes";
import { UFS } from "@/lib/validacao-br";
import { FASES_CHECKLIST } from "@/modulos/acompanhamento/opcoes";
import { FORMAS_RECEBIMENTO, ORIGENS_COBRANCA, TIPOS_SERVICO } from "@/modulos/financeiro/opcoes";

/**
 * Descrição das tabelas do banco. Toda mudança aqui vira um arquivo em `banco/migracoes/`
 * com `npm run banco:gerar` (nunca altere o banco "na mão").
 */

// ---------------------------------------------------------------------------------------------
// Login (Better Auth). Ficam num espaço separado do banco: "autenticacao".
// Os nomes das propriedades (ex.: emailVerified) são os que o Better Auth espera;
// os nomes das colunas no banco ficam em português.
// ---------------------------------------------------------------------------------------------

export const autenticacao = pgSchema("autenticacao");

const datas = {
  createdAt: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
};

export const usuarios = autenticacao.table("usuarios", {
  id: text("id").primaryKey(),
  name: text("nome").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verificado").notNull().default(false),
  image: text("imagem"),
  ...datas,
});

/**
 * Entrada com senha (Parte 28). Só o dono usa: uma senha por usuário (scrypt), sessões guardadas
 * só pelo resumo (SHA-256) do código do cookie, e as tentativas para o limite de 5 por minuto.
 * Ficam no espaço "autenticacao", que o sistema lê antes de saber quem é o usuário.
 */
export const senhas = autenticacao.table("senhas", {
  usuarioId: text("usuario_id")
    .primaryKey()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  hash: text("hash").notNull(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const sessoes = autenticacao.table(
  "sessoes",
  {
    /** SHA-256 (hex) do código guardado no cookie. */
    id: text("id").primaryKey(),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    usadoEm: timestamp("usado_em", { withTimezone: true }).notNull().defaultNow(),
    /** Fim absoluto (12 h renováveis ou 30 dias com "manter conectado"). */
    expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
    manterConectado: boolean("manter_conectado").notNull().default(false),
  },
  (t) => [index("sessoes_usuario").on(t.usuarioId)],
);

export const tentativasEntrada = autenticacao.table(
  "tentativas_entrada",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    sucesso: boolean("sucesso").notNull(),
  },
  (t) => [index("tentativas_entrada_criado_em").on(t.criadoEm)],
);

// ---------------------------------------------------------------------------------------------
// Tabelas do sistema (espaço "public"), sempre com permissões no banco (RLS).
// "app.usuario_id" é informado pelo sistema a cada pedido (ver src/banco/conexao.ts).
// ---------------------------------------------------------------------------------------------

const usuarioAtual = sql`current_setting('app.usuario_id', true)`;

export const papelUsuario = pgEnum("papel_usuario", ["administrador", "gestor", "leitura"]);

export const perfis = pgTable(
  "perfis",
  {
    usuarioId: text("usuario_id")
      .primaryKey()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    nome: text("nome").notNull(),
    papel: papelUsuario("papel").notNull().default("leitura"),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    pgPolicy("perfis_ler", {
      for: "select",
      to: "sf_app",
      using: sql`${t.usuarioId} = ${usuarioAtual} or public.e_administrador()`,
    }),
  ],
).enableRLS();

// ---------------------------------------------------------------------------------------------
// Clientes (Parte 4)
// ---------------------------------------------------------------------------------------------

export const statusCliente = pgEnum("status_cliente", STATUS_CLIENTE);
export const origemCliente = pgEnum("origem_cliente", ORIGENS_CLIENTE);

/** Quem pode gravar clientes: administrador e gestor ativos. */
const podeGravar = sql`public.papel_atual() in ('administrador', 'gestor')`;

export const clientes = pgTable(
  "clientes",
  {
    /** Código aleatório: os endereços não deixam "adivinhar" outros clientes. */
    id: uuid("id").primaryKey().defaultRandom(),
    empresa: text("empresa").notNull(),
    /** CPF (11) ou CNPJ (14), só números. */
    documento: text("documento"),
    responsavel: text("responsavel").notNull(),
    /** DDD + número, só números. */
    whatsapp: text("whatsapp").notNull(),
    email: text("email"),
    cidade: text("cidade"),
    uf: text("uf"),
    segmento: text("segmento"),
    /** Só o nome do perfil, sem @. */
    instagram: text("instagram"),
    origem: origemCliente("origem").notNull().default("outro"),
    dataEntrada: date("data_entrada", { mode: "string" }).notNull().defaultNow(),
    status: statusCliente("status").notNull().default("prospecto"),
    observacoes: text("observacoes"),
    /** Tudo que a busca olha, sem acentos e em minúsculas (montado pelo sistema). */
    textoBusca: text("texto_busca").notNull().default(""),
    criadoPor: text("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    atualizadoPor: text("atualizado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
    /** Preenchido quando o cadastro é excluído (fica guardado, some das telas). */
    excluidoEm: timestamp("excluido_em", { withTimezone: true }),
    /** Último dia do aviso prévio (só enquanto o status é "aviso_previo"). */
    avisoPrevioFim: date("aviso_previo_fim", { mode: "string" }),
  },
  (t) => [
    uniqueIndex("clientes_documento_unico")
      .on(t.documento)
      .where(sql`${t.documento} is not null and ${t.excluidoEm} is null`),
    index("clientes_busca_idx").using("gin", sql`${t.textoBusca} gin_trgm_ops`),
    index("clientes_status_idx").on(t.status),
    check("clientes_documento_formato", sql`${t.documento} ~ '^([0-9]{11}|[0-9]{14})$'`),
    check("clientes_whatsapp_formato", sql`${t.whatsapp} ~ '^[1-9][0-9]{9,10}$'`),
    check(
      "clientes_uf_valida",
      sql.raw(`uf is null or uf in (${UFS.map((u) => `'${u}'`).join(", ")})`),
    ),
    check("clientes_empresa_preenchida", sql`length(trim(${t.empresa})) > 0`),
    pgPolicy("clientes_ler", {
      for: "select",
      to: "sf_app",
      using: sql`public.papel_atual() is not null`,
    }),
    pgPolicy("clientes_cadastrar", { for: "insert", to: "sf_app", withCheck: podeGravar }),
    pgPolicy("clientes_alterar", {
      for: "update",
      to: "sf_app",
      using: podeGravar,
      withCheck: podeGravar,
    }),
  ],
).enableRLS();

// ---------------------------------------------------------------------------------------------
// Histórico de status (Parte 5). Só se acrescenta: ninguém altera nem apaga (trigger no banco).
// ---------------------------------------------------------------------------------------------

export const motivoSaida = pgEnum("motivo_saida", MOTIVOS_SAIDA);

export const historicoStatus = pgTable(
  "historico_status",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    /** Vazio na primeira linha (cadastro). */
    statusAnterior: statusCliente("status_anterior"),
    statusNovo: statusCliente("status_novo").notNull(),
    /** Dia em que a mudança aconteceu (pode ser anterior ao registro). */
    data: date("data", { mode: "string" }).notNull(),
    motivoTipo: motivoSaida("motivo_tipo"),
    motivo: text("motivo"),
    criadoPor: text("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("historico_cliente_idx").on(t.clienteId, t.data, t.criadoEm),
    pgPolicy("historico_ler", {
      for: "select",
      to: "sf_app",
      using: sql`public.papel_atual() is not null`,
    }),
    pgPolicy("historico_registrar", { for: "insert", to: "sf_app", withCheck: podeGravar }),
  ],
).enableRLS();

// ---------------------------------------------------------------------------------------------
// Financeiro: serviços, contratos e vendas avulsas (Parte 6). Só o administrador (RLS).
// Valores em CENTAVOS (inteiros), para não haver erro de arredondamento.
// ---------------------------------------------------------------------------------------------

const ehAdministrador = sql`public.papel_atual() = 'administrador'`;

/** Regras de leitura e gravação do financeiro: só administrador. */
const regrasFinanceiro = (tabela: string) => [
  pgPolicy(`${tabela}_ler`, { for: "select", to: "sf_app", using: ehAdministrador }),
  pgPolicy(`${tabela}_cadastrar`, { for: "insert", to: "sf_app", withCheck: ehAdministrador }),
  pgPolicy(`${tabela}_alterar`, {
    for: "update",
    to: "sf_app",
    using: ehAdministrador,
    withCheck: ehAdministrador,
  }),
];

export const tipoServico = pgEnum("tipo_servico", TIPOS_SERVICO);

export const servicos = pgTable(
  "servicos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    tipo: tipoServico("tipo").notNull(),
    /** Vazio = sob orçamento / sob consulta. */
    precoCentavos: integer("preco_centavos"),
    /** Preço é o mínimo ("a partir de"): na venda/contrato o valor é ajustado. */
    aPartirDe: boolean("a_partir_de").notNull().default(false),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("servicos_nome_unico").on(sql`lower(${t.nome})`),
    check("servicos_preco_valido", sql`${t.precoCentavos} is null or ${t.precoCentavos} >= 0`),
    check("servicos_nome_preenchido", sql`length(trim(${t.nome})) > 0`),
    ...regrasFinanceiro("servicos"),
  ],
).enableRLS();

export const contratos = pgTable(
  "contratos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    planoId: uuid("plano_id")
      .notNull()
      .references(() => servicos.id, { onDelete: "restrict" }),
    /** Valor combinado do plano (pode ter desconto). */
    valorCentavos: integer("valor_centavos").notNull(),
    diaVencimento: smallint("dia_vencimento").notNull(),
    inicio: date("inicio", { mode: "string" }).notNull(),
    /** Vazio = contrato ativo. */
    fim: date("fim", { mode: "string" }),
    usuariosExtras: integer("usuarios_extras").notNull().default(0),
    valorUsuarioExtraCentavos: integer("valor_usuario_extra_centavos").notNull().default(0),
    /** Quanto o cliente investe em anúncios por mês (pago direto à Meta; só referência). */
    investimentoAnunciosCentavos: integer("investimento_anuncios_centavos"),
    observacoes: text("observacoes"),
    criadoPor: text("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Só um contrato ativo por cliente.
    uniqueIndex("contratos_um_ativo_por_cliente")
      .on(t.clienteId)
      .where(sql`${t.fim} is null`),
    index("contratos_cliente_idx").on(t.clienteId, t.inicio),
    check(
      "contratos_valores_validos",
      sql`${t.valorCentavos} >= 0 and ${t.usuariosExtras} >= 0 and ${t.valorUsuarioExtraCentavos} >= 0 and (${t.investimentoAnunciosCentavos} is null or ${t.investimentoAnunciosCentavos} >= 0)`,
    ),
    check("contratos_vencimento_valido", sql`${t.diaVencimento} between 1 and 28`),
    check("contratos_fim_depois_inicio", sql`${t.fim} is null or ${t.fim} >= ${t.inicio}`),
    ...regrasFinanceiro("contratos"),
  ],
).enableRLS();

export const vendasAvulsas = pgTable(
  "vendas_avulsas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    servicoId: uuid("servico_id")
      .notNull()
      .references(() => servicos.id, { onDelete: "restrict" }),
    /** Valor total da venda (somando as parcelas). */
    valorCentavos: integer("valor_centavos").notNull(),
    /** Data da venda = vencimento da 1ª parcela; as outras vencem nos meses seguintes. */
    data: date("data", { mode: "string" }).notNull(),
    /** 1 = à vista. */
    parcelas: smallint("parcelas").notNull().default(1),
    observacao: text("observacao"),
    /** Venda registrada por engano: fica guardada, marcada como cancelada. */
    canceladaEm: timestamp("cancelada_em", { withTimezone: true }),
    motivoCancelamento: text("motivo_cancelamento"),
    criadoPor: text("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("vendas_cliente_idx").on(t.clienteId, t.data),
    check("vendas_valor_valido", sql`${t.valorCentavos} >= 0`),
    check("vendas_parcelas_validas", sql`${t.parcelas} between 1 and 24`),
    ...regrasFinanceiro("vendas_avulsas"),
  ],
).enableRLS();

// ---------------------------------------------------------------------------------------------
// Cobranças (Parte 7): nascem dos contratos e das vendas avulsas, ou são lançadas à mão.
// A situação (a vencer, atrasada, paga, cancelada) é calculada pelas datas.
// ---------------------------------------------------------------------------------------------

export const origemCobranca = pgEnum("origem_cobranca", ORIGENS_COBRANCA);
export const formaRecebimento = pgEnum("forma_recebimento", FORMAS_RECEBIMENTO);

export const cobrancas = pgTable(
  "cobrancas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    origem: origemCobranca("origem").notNull(),
    contratoId: uuid("contrato_id").references(() => contratos.id, { onDelete: "restrict" }),
    vendaId: uuid("venda_id").references(() => vendasAvulsas.id, { onDelete: "restrict" }),
    /** Número da parcela, nas cobranças de venda (1 = à vista ou 1ª parcela). */
    parcela: smallint("parcela"),
    /** Saldo de um pagamento parcial: a cobrança que foi paga em parte (Parte 19). */
    saldoDe: uuid("saldo_de").references((): AnyPgColumn => cobrancas.id, {
      onDelete: "restrict",
    }),
    descricao: text("descricao").notNull(),
    /** Mês de referência (dia 1), para as cobranças de contrato. */
    competencia: date("competencia", { mode: "string" }),
    vencimento: date("vencimento", { mode: "string" }).notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    pagoEm: date("pago_em", { mode: "string" }),
    valorPagoCentavos: integer("valor_pago_centavos"),
    formaRecebimento: formaRecebimento("forma_recebimento"),
    canceladaEm: timestamp("cancelada_em", { withTimezone: true }),
    motivoCancelamento: text("motivo_cancelamento"),
    criadoPor: text("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    atualizadoPor: text("atualizado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Nunca duas cobranças do mesmo contrato no mesmo mês, nem duas da mesma parcela de venda.
    uniqueIndex("cobrancas_contrato_mes_unico")
      .on(t.contratoId, t.competencia)
      .where(sql`${t.contratoId} is not null`),
    uniqueIndex("cobrancas_venda_parcela_unica")
      .on(t.vendaId, t.parcela)
      .where(sql`${t.vendaId} is not null`),
    index("cobrancas_vencimento_idx").on(t.vencimento),
    index("cobrancas_cliente_idx").on(t.clienteId, t.vencimento),
    check(
      "cobrancas_valores_validos",
      sql`${t.valorCentavos} >= 0 and (${t.valorPagoCentavos} is null or ${t.valorPagoCentavos} >= 0)`,
    ),
    check(
      "cobrancas_pagamento_completo",
      sql`(${t.pagoEm} is null) = (${t.formaRecebimento} is null) and (${t.pagoEm} is null) = (${t.valorPagoCentavos} is null)`,
    ),
    check(
      "cobrancas_paga_ou_cancelada",
      sql`not (${t.pagoEm} is not null and ${t.canceladaEm} is not null)`,
    ),
    check(
      "cobrancas_origem_coerente",
      sql`(${t.origem} = 'contrato' and ${t.contratoId} is not null and ${t.competencia} is not null) or (${t.origem} = 'venda' and ${t.vendaId} is not null) or (${t.origem} = 'manual' and ${t.contratoId} is null and ${t.vendaId} is null)`,
    ),
    ...regrasFinanceiro("cobrancas"),
    // Desfazer um pagamento em partes apaga o "Restante" que ainda não foi pago (05/12: antes
    // ficava uma linha "cancelada" sobrando). Só esse caso pode ser apagado.
    pgPolicy("cobrancas_apagar_restante", {
      for: "delete",
      to: "sf_app",
      using: sql`${ehAdministrador} and ${t.saldoDe} is not null and ${t.pagoEm} is null`,
    }),
  ],
).enableRLS();

// ---------------------------------------------------------------------------------------------
// Configuração da assessoria (Parte 24): uma linha só (id = 1). Alíquota de impostos usada para
// estimar o imposto do mês sobre as entradas. Só o administrador (RLS).
// ---------------------------------------------------------------------------------------------

export const configuracao = pgTable(
  "configuracao",
  {
    id: smallint("id").primaryKey().default(1),
    /** Percentual sobre as entradas (ex.: 6.00 = 6%). */
    aliquotaImpostos: numeric("aliquota_impostos", { precision: 5, scale: 2, mode: "number" })
      .notNull()
      .default(6),
    /** Regime de impostos (Parte 25): "mei" (DAS fixo) ou "simples" (alíquota). */
    regimeImpostos: text("regime_impostos").notNull().default("mei"),
    /** Valor mensal do DAS do MEI (2026, serviços: R$ 86,05). */
    dasMeiCentavos: integer("das_mei_centavos").notNull().default(8605),
    /** Limite de faturamento do MEI por ano (R$ 81.000). */
    limiteMeiCentavos: integer("limite_mei_centavos").notNull().default(8100000),
    /** Parte 26: CNPJ da assessoria (só números) e a última consulta pública (BrasilAPI). */
    cnpj: text("cnpj"),
    dadosCnpj: jsonb("dados_cnpj"),
    cnpjConsultadoEm: timestamp("cnpj_consultado_em", { withTimezone: true }),
    /** Despesa fixa "DAS do MEI" criada pelo sistema (A pagar). */
    dasRecorrenteId: uuid("das_recorrente_id"),
    /** Cobrança atrasada (22/12/2026): multa única e juros ao mês, proporcionais aos dias. */
    multaAtraso: numeric("multa_atraso", { precision: 5, scale: 2, mode: "number" })
      .notNull()
      .default(2),
    jurosMes: numeric("juros_mes", { precision: 5, scale: 2, mode: "number" }).notNull().default(1),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("configuracao_linha_unica", sql`${t.id} = 1`),
    check("configuracao_regime_valido", sql`${t.regimeImpostos} in ('mei', 'simples')`),
    check(
      "configuracao_valores_validos",
      sql`${t.dasMeiCentavos} >= 0 and ${t.limiteMeiCentavos} > 0`,
    ),
    check(
      "configuracao_aliquota_valida",
      sql`${t.aliquotaImpostos} >= 0 and ${t.aliquotaImpostos} <= 50`,
    ),
    check(
      "configuracao_encargos_validos",
      sql`${t.multaAtraso} between 0 and 20 and ${t.jurosMes} between 0 and 20`,
    ),
    ...regrasFinanceiro("configuracao"),
  ],
).enableRLS();

// ---------------------------------------------------------------------------------------------
// Despesas (Parte 8): contas a pagar da assessoria. As recorrentes geram a conta de cada mês;
// as únicas são lançadas à mão. Mesmo molde das cobranças. Só o administrador (RLS).
// ---------------------------------------------------------------------------------------------

export const categoriasDespesa = pgTable(
  "categorias_despesa",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    /** Desativada: some das listas de escolha, mas continua nas despesas antigas. */
    ativa: boolean("ativa").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("categorias_despesa_nome_unico").on(sql`lower(${t.nome})`),
    check("categorias_despesa_nome_preenchido", sql`length(trim(${t.nome})) > 0`),
    ...regrasFinanceiro("categorias_despesa"),
  ],
).enableRLS();

export const despesasRecorrentes = pgTable(
  "despesas_recorrentes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    descricao: text("descricao").notNull(),
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categoriasDespesa.id, { onDelete: "restrict" }),
    fornecedor: text("fornecedor"),
    valorCentavos: integer("valor_centavos").notNull(),
    diaVencimento: smallint("dia_vencimento").notNull(),
    /** Primeiro mês (dia 1). */
    inicio: date("inicio", { mode: "string" }).notNull(),
    /** Último mês com conta (dia 1). Vazio = continua. */
    ultimoMes: date("ultimo_mes", { mode: "string" }),
    observacao: text("observacao"),
    textoBusca: text("texto_busca").notNull().default(""),
    criadoPor: text("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    atualizadoPor: text("atualizado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("despesas_recorrentes_valor_valido", sql`${t.valorCentavos} >= 0`),
    check("despesas_recorrentes_dia_valido", sql`${t.diaVencimento} between 1 and 28`),
    check(
      "despesas_recorrentes_meses_validos",
      sql`extract(day from ${t.inicio}) = 1 and (${t.ultimoMes} is null or (extract(day from ${t.ultimoMes}) = 1 and ${t.ultimoMes} >= ${t.inicio}))`,
    ),
    check("despesas_recorrentes_descricao_preenchida", sql`length(trim(${t.descricao})) > 0`),
    ...regrasFinanceiro("despesas_recorrentes"),
  ],
).enableRLS();

export const despesas = pgTable(
  "despesas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Vazio = despesa única. */
    recorrenteId: uuid("recorrente_id").references(() => despesasRecorrentes.id, {
      onDelete: "restrict",
    }),
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categoriasDespesa.id, { onDelete: "restrict" }),
    descricao: text("descricao").notNull(),
    fornecedor: text("fornecedor"),
    /** Mês de referência (dia 1), para as recorrentes. */
    competencia: date("competencia", { mode: "string" }),
    vencimento: date("vencimento", { mode: "string" }).notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    pagoEm: date("pago_em", { mode: "string" }),
    valorPagoCentavos: integer("valor_pago_centavos"),
    formaPagamento: formaRecebimento("forma_pagamento"),
    observacao: text("observacao"),
    canceladaEm: timestamp("cancelada_em", { withTimezone: true }),
    motivoCancelamento: text("motivo_cancelamento"),
    textoBusca: text("texto_busca").notNull().default(""),
    criadoPor: text("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    atualizadoPor: text("atualizado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Nunca duas contas da mesma recorrente no mesmo mês (nem depois de cancelar uma).
    uniqueIndex("despesas_recorrente_mes_unico")
      .on(t.recorrenteId, t.competencia)
      .where(sql`${t.recorrenteId} is not null`),
    index("despesas_vencimento_idx").on(t.vencimento),
    index("despesas_busca_idx").using("gin", sql`${t.textoBusca} gin_trgm_ops`),
    check(
      "despesas_valores_validos",
      sql`${t.valorCentavos} >= 0 and (${t.valorPagoCentavos} is null or ${t.valorPagoCentavos} >= 0)`,
    ),
    check(
      "despesas_pagamento_completo",
      sql`(${t.pagoEm} is null) = (${t.formaPagamento} is null) and (${t.pagoEm} is null) = (${t.valorPagoCentavos} is null)`,
    ),
    check(
      "despesas_paga_ou_cancelada",
      sql`not (${t.pagoEm} is not null and ${t.canceladaEm} is not null)`,
    ),
    check(
      "despesas_recorrente_coerente",
      sql`(${t.recorrenteId} is null) = (${t.competencia} is null)`,
    ),
    check("despesas_descricao_preenchida", sql`length(trim(${t.descricao})) > 0`),
    ...regrasFinanceiro("despesas"),
  ],
).enableRLS();

// ---------------------------------------------------------------------------------------------
// Acompanhamento: checklists de onboarding e implantação (Parte 10).
// Um modelo por fase (itens_modelo). Ao entrar na fase, o banco copia os itens para o cliente
// (gatilho no histórico de status). Mudar o modelo não mexe nos checklists já criados.
// ---------------------------------------------------------------------------------------------

export const faseChecklist = pgEnum("fase_checklist", FASES_CHECKLIST);

/** Regras do acompanhamento: todos leem; administrador e gestor gravam. */
const regrasAcompanhamento = (tabela: string) => [
  pgPolicy(`${tabela}_ler`, {
    for: "select",
    to: "sf_app",
    using: sql`public.papel_atual() is not null`,
  }),
  pgPolicy(`${tabela}_cadastrar`, { for: "insert", to: "sf_app", withCheck: podeGravar }),
  pgPolicy(`${tabela}_alterar`, {
    for: "update",
    to: "sf_app",
    using: podeGravar,
    withCheck: podeGravar,
  }),
];

export const itensModelo = pgTable(
  "itens_modelo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fase: faseChecklist("fase").notNull(),
    titulo: text("titulo").notNull(),
    /** Fazer até X dias depois do início da fase. */
    prazoDias: smallint("prazo_dias").notNull(),
    ordem: integer("ordem").notNull(),
    /** Desativado: os próximos clientes não recebem (os checklists antigos continuam). */
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("itens_modelo_fase_idx").on(t.fase, t.ordem),
    check("itens_modelo_prazo_valido", sql`${t.prazoDias} between 0 and 365`),
    check("itens_modelo_titulo_preenchido", sql`length(trim(${t.titulo})) > 0`),
    ...regrasAcompanhamento("itens_modelo"),
    // Excluir item do modelo (14/12): os checklists já criados guardam cópia, nada se perde.
    pgPolicy("itens_modelo_apagar", { for: "delete", to: "sf_app", using: podeGravar }),
  ],
).enableRLS();

export const checklists = pgTable(
  "checklists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    fase: faseChecklist("fase").notNull(),
    /** Dia em que o cliente entrou na fase (da mudança de status). */
    inicio: date("inicio", { mode: "string" }).notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Um por cliente e fase: se voltar para a fase, continua o mesmo checklist.
    uniqueIndex("checklists_cliente_fase_unico").on(t.clienteId, t.fase),
    ...regrasAcompanhamento("checklists"),
  ],
).enableRLS();

export const itensChecklist = pgTable(
  "itens_checklist",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    checklistId: uuid("checklist_id")
      .notNull()
      .references(() => checklists.id, { onDelete: "restrict" }),
    titulo: text("titulo").notNull(),
    ordem: integer("ordem").notNull(),
    prazo: date("prazo", { mode: "string" }).notNull(),
    feitoEm: date("feito_em", { mode: "string" }),
    observacao: text("observacao"),
    atualizadoPor: text("atualizado_por").references(() => usuarios.id, { onDelete: "set null" }),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("itens_checklist_checklist_idx").on(t.checklistId, t.ordem),
    check("itens_checklist_titulo_preenchido", sql`length(trim(${t.titulo})) > 0`),
    ...regrasAcompanhamento("itens_checklist"),
  ],
).enableRLS();
