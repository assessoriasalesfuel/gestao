CREATE TYPE "public"."tipo_servico" AS ENUM('plano', 'adicional', 'avulso');--> statement-breakpoint
CREATE TABLE "contratos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"plano_id" uuid NOT NULL,
	"valor_centavos" integer NOT NULL,
	"dia_vencimento" smallint NOT NULL,
	"inicio" date NOT NULL,
	"fim" date,
	"usuarios_extras" integer DEFAULT 0 NOT NULL,
	"valor_usuario_extra_centavos" integer DEFAULT 0 NOT NULL,
	"investimento_anuncios_centavos" integer,
	"observacoes" text,
	"criado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contratos_valores_validos" CHECK ("contratos"."valor_centavos" >= 0 and "contratos"."usuarios_extras" >= 0 and "contratos"."valor_usuario_extra_centavos" >= 0 and ("contratos"."investimento_anuncios_centavos" is null or "contratos"."investimento_anuncios_centavos" >= 0)),
	CONSTRAINT "contratos_vencimento_valido" CHECK ("contratos"."dia_vencimento" between 1 and 28),
	CONSTRAINT "contratos_fim_depois_inicio" CHECK ("contratos"."fim" is null or "contratos"."fim" >= "contratos"."inicio")
);
--> statement-breakpoint
ALTER TABLE "contratos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "servicos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"tipo" "tipo_servico" NOT NULL,
	"preco_centavos" integer,
	"a_partir_de" boolean DEFAULT false NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "servicos_preco_valido" CHECK ("servicos"."preco_centavos" is null or "servicos"."preco_centavos" >= 0),
	CONSTRAINT "servicos_nome_preenchido" CHECK (length(trim("servicos"."nome")) > 0)
);
--> statement-breakpoint
ALTER TABLE "servicos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "vendas_avulsas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"servico_id" uuid NOT NULL,
	"valor_centavos" integer NOT NULL,
	"data" date NOT NULL,
	"observacao" text,
	"cancelada_em" timestamp with time zone,
	"motivo_cancelamento" text,
	"criado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendas_valor_valido" CHECK ("vendas_avulsas"."valor_centavos" >= 0)
);
--> statement-breakpoint
ALTER TABLE "vendas_avulsas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_plano_id_servicos_id_fk" FOREIGN KEY ("plano_id") REFERENCES "public"."servicos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendas_avulsas" ADD CONSTRAINT "vendas_avulsas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendas_avulsas" ADD CONSTRAINT "vendas_avulsas_servico_id_servicos_id_fk" FOREIGN KEY ("servico_id") REFERENCES "public"."servicos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendas_avulsas" ADD CONSTRAINT "vendas_avulsas_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contratos_um_ativo_por_cliente" ON "contratos" USING btree ("cliente_id") WHERE "contratos"."fim" is null;--> statement-breakpoint
CREATE INDEX "contratos_cliente_idx" ON "contratos" USING btree ("cliente_id","inicio");--> statement-breakpoint
CREATE UNIQUE INDEX "servicos_nome_unico" ON "servicos" USING btree (lower("nome"));--> statement-breakpoint
CREATE INDEX "vendas_cliente_idx" ON "vendas_avulsas" USING btree ("cliente_id","data");--> statement-breakpoint
CREATE POLICY "contratos_ler" ON "contratos" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "contratos_cadastrar" ON "contratos" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "contratos_alterar" ON "contratos" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "servicos_ler" ON "servicos" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "servicos_cadastrar" ON "servicos" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "servicos_alterar" ON "servicos" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "vendas_avulsas_ler" ON "vendas_avulsas" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "vendas_avulsas_cadastrar" ON "vendas_avulsas" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "vendas_avulsas_alterar" ON "vendas_avulsas" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');