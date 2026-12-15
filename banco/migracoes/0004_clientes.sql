CREATE TYPE "public"."origem_cliente" AS ENUM('indicacao', 'anuncio', 'organico', 'outro');--> statement-breakpoint
CREATE TYPE "public"."status_cliente" AS ENUM('prospecto', 'prestes_a_comecar', 'onboarding', 'implantacao', 'ativo', 'pausado', 'aviso_previo', 'cancelado');--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa" text NOT NULL,
	"documento" text,
	"responsavel" text NOT NULL,
	"whatsapp" text NOT NULL,
	"email" text,
	"cidade" text,
	"uf" text,
	"segmento" text,
	"instagram" text,
	"origem" "origem_cliente" DEFAULT 'outro' NOT NULL,
	"data_entrada" date DEFAULT now() NOT NULL,
	"status" "status_cliente" DEFAULT 'prospecto' NOT NULL,
	"observacoes" text,
	"texto_busca" text DEFAULT '' NOT NULL,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone,
	CONSTRAINT "clientes_documento_formato" CHECK ("clientes"."documento" ~ '^([0-9]{11}|[0-9]{14})$'),
	CONSTRAINT "clientes_whatsapp_formato" CHECK ("clientes"."whatsapp" ~ '^[1-9][0-9]{9,10}$'),
	CONSTRAINT "clientes_uf_valida" CHECK (uf is null or uf in ('AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO')),
	CONSTRAINT "clientes_empresa_preenchida" CHECK (length(trim("clientes"."empresa")) > 0)
);
--> statement-breakpoint
ALTER TABLE "clientes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_documento_unico" ON "clientes" USING btree ("documento") WHERE "clientes"."documento" is not null and "clientes"."excluido_em" is null;--> statement-breakpoint
CREATE INDEX "clientes_busca_idx" ON "clientes" USING gin ("texto_busca" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "clientes_status_idx" ON "clientes" USING btree ("status");--> statement-breakpoint
CREATE POLICY "clientes_ler" ON "clientes" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() is not null);--> statement-breakpoint
CREATE POLICY "clientes_cadastrar" ON "clientes" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "clientes_alterar" ON "clientes" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() in ('administrador', 'gestor')) WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));