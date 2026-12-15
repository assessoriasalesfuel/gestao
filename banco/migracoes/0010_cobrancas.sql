CREATE TYPE "public"."forma_recebimento" AS ENUM('pix', 'boleto', 'cartao', 'transferencia', 'dinheiro');--> statement-breakpoint
CREATE TYPE "public"."origem_cobranca" AS ENUM('contrato', 'venda', 'manual');--> statement-breakpoint
CREATE TABLE "cobrancas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"origem" "origem_cobranca" NOT NULL,
	"contrato_id" uuid,
	"venda_id" uuid,
	"descricao" text NOT NULL,
	"competencia" date,
	"vencimento" date NOT NULL,
	"valor_centavos" integer NOT NULL,
	"pago_em" date,
	"valor_pago_centavos" integer,
	"forma_recebimento" "forma_recebimento",
	"cancelada_em" timestamp with time zone,
	"motivo_cancelamento" text,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cobrancas_valores_validos" CHECK ("cobrancas"."valor_centavos" >= 0 and ("cobrancas"."valor_pago_centavos" is null or "cobrancas"."valor_pago_centavos" >= 0)),
	CONSTRAINT "cobrancas_pagamento_completo" CHECK (("cobrancas"."pago_em" is null) = ("cobrancas"."forma_recebimento" is null) and ("cobrancas"."pago_em" is null) = ("cobrancas"."valor_pago_centavos" is null)),
	CONSTRAINT "cobrancas_paga_ou_cancelada" CHECK (not ("cobrancas"."pago_em" is not null and "cobrancas"."cancelada_em" is not null)),
	CONSTRAINT "cobrancas_origem_coerente" CHECK (("cobrancas"."origem" = 'contrato' and "cobrancas"."contrato_id" is not null and "cobrancas"."competencia" is not null) or ("cobrancas"."origem" = 'venda' and "cobrancas"."venda_id" is not null) or ("cobrancas"."origem" = 'manual' and "cobrancas"."contrato_id" is null and "cobrancas"."venda_id" is null))
);
--> statement-breakpoint
ALTER TABLE "cobrancas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_contrato_id_contratos_id_fk" FOREIGN KEY ("contrato_id") REFERENCES "public"."contratos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_venda_id_vendas_avulsas_id_fk" FOREIGN KEY ("venda_id") REFERENCES "public"."vendas_avulsas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cobrancas_contrato_mes_unico" ON "cobrancas" USING btree ("contrato_id","competencia") WHERE "cobrancas"."contrato_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "cobrancas_venda_unica" ON "cobrancas" USING btree ("venda_id") WHERE "cobrancas"."venda_id" is not null;--> statement-breakpoint
CREATE INDEX "cobrancas_vencimento_idx" ON "cobrancas" USING btree ("vencimento");--> statement-breakpoint
CREATE INDEX "cobrancas_cliente_idx" ON "cobrancas" USING btree ("cliente_id","vencimento");--> statement-breakpoint
CREATE POLICY "cobrancas_ler" ON "cobrancas" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "cobrancas_cadastrar" ON "cobrancas" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "cobrancas_alterar" ON "cobrancas" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');