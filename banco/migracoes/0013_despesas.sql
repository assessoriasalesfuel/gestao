CREATE TABLE "categorias_despesa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categorias_despesa_nome_preenchido" CHECK (length(trim("categorias_despesa"."nome")) > 0)
);
--> statement-breakpoint
ALTER TABLE "categorias_despesa" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "despesas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recorrente_id" uuid,
	"categoria_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"fornecedor" text,
	"competencia" date,
	"vencimento" date NOT NULL,
	"valor_centavos" integer NOT NULL,
	"pago_em" date,
	"valor_pago_centavos" integer,
	"forma_pagamento" "forma_recebimento",
	"observacao" text,
	"cancelada_em" timestamp with time zone,
	"motivo_cancelamento" text,
	"texto_busca" text DEFAULT '' NOT NULL,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "despesas_valores_validos" CHECK ("despesas"."valor_centavos" >= 0 and ("despesas"."valor_pago_centavos" is null or "despesas"."valor_pago_centavos" >= 0)),
	CONSTRAINT "despesas_pagamento_completo" CHECK (("despesas"."pago_em" is null) = ("despesas"."forma_pagamento" is null) and ("despesas"."pago_em" is null) = ("despesas"."valor_pago_centavos" is null)),
	CONSTRAINT "despesas_paga_ou_cancelada" CHECK (not ("despesas"."pago_em" is not null and "despesas"."cancelada_em" is not null)),
	CONSTRAINT "despesas_recorrente_coerente" CHECK (("despesas"."recorrente_id" is null) = ("despesas"."competencia" is null)),
	CONSTRAINT "despesas_descricao_preenchida" CHECK (length(trim("despesas"."descricao")) > 0)
);
--> statement-breakpoint
ALTER TABLE "despesas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "despesas_recorrentes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"descricao" text NOT NULL,
	"categoria_id" uuid NOT NULL,
	"fornecedor" text,
	"valor_centavos" integer NOT NULL,
	"dia_vencimento" smallint NOT NULL,
	"inicio" date NOT NULL,
	"ultimo_mes" date,
	"observacao" text,
	"texto_busca" text DEFAULT '' NOT NULL,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "despesas_recorrentes_valor_valido" CHECK ("despesas_recorrentes"."valor_centavos" >= 0),
	CONSTRAINT "despesas_recorrentes_dia_valido" CHECK ("despesas_recorrentes"."dia_vencimento" between 1 and 28),
	CONSTRAINT "despesas_recorrentes_meses_validos" CHECK (extract(day from "despesas_recorrentes"."inicio") = 1 and ("despesas_recorrentes"."ultimo_mes" is null or (extract(day from "despesas_recorrentes"."ultimo_mes") = 1 and "despesas_recorrentes"."ultimo_mes" >= "despesas_recorrentes"."inicio"))),
	CONSTRAINT "despesas_recorrentes_descricao_preenchida" CHECK (length(trim("despesas_recorrentes"."descricao")) > 0)
);
--> statement-breakpoint
ALTER TABLE "despesas_recorrentes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_recorrente_id_despesas_recorrentes_id_fk" FOREIGN KEY ("recorrente_id") REFERENCES "public"."despesas_recorrentes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_categoria_id_categorias_despesa_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias_despesa"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "despesas_recorrentes" ADD CONSTRAINT "despesas_recorrentes_categoria_id_categorias_despesa_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias_despesa"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "despesas_recorrentes" ADD CONSTRAINT "despesas_recorrentes_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "despesas_recorrentes" ADD CONSTRAINT "despesas_recorrentes_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "categorias_despesa_nome_unico" ON "categorias_despesa" USING btree (lower("nome"));--> statement-breakpoint
CREATE UNIQUE INDEX "despesas_recorrente_mes_unico" ON "despesas" USING btree ("recorrente_id","competencia") WHERE "despesas"."recorrente_id" is not null;--> statement-breakpoint
CREATE INDEX "despesas_vencimento_idx" ON "despesas" USING btree ("vencimento");--> statement-breakpoint
CREATE INDEX "despesas_busca_idx" ON "despesas" USING gin ("texto_busca" gin_trgm_ops);--> statement-breakpoint
CREATE POLICY "categorias_despesa_ler" ON "categorias_despesa" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "categorias_despesa_cadastrar" ON "categorias_despesa" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "categorias_despesa_alterar" ON "categorias_despesa" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "despesas_ler" ON "despesas" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "despesas_cadastrar" ON "despesas" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "despesas_alterar" ON "despesas" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "despesas_recorrentes_ler" ON "despesas_recorrentes" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "despesas_recorrentes_cadastrar" ON "despesas_recorrentes" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "despesas_recorrentes_alterar" ON "despesas_recorrentes" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');