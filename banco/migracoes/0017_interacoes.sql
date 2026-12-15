CREATE TYPE "public"."tipo_interacao" AS ENUM('relatorio', 'reuniao', 'checagem', 'contato', 'reclamacao', 'nps');--> statement-breakpoint
CREATE TABLE "interacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"tipo" "tipo_interacao" NOT NULL,
	"data" date NOT NULL,
	"nota" smallint,
	"link" text,
	"observacao" text,
	"cancelada_em" timestamp with time zone,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "interacoes_nota_coerente" CHECK (("interacoes"."tipo" = 'nps') = ("interacoes"."nota" is not null) and ("interacoes"."nota" is null or "interacoes"."nota" between 0 and 10)),
	CONSTRAINT "interacoes_link_valido" CHECK ("interacoes"."link" is null or "interacoes"."link" ~ '^https?://')
);
--> statement-breakpoint
ALTER TABLE "interacoes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "interacoes" ADD CONSTRAINT "interacoes_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interacoes" ADD CONSTRAINT "interacoes_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interacoes" ADD CONSTRAINT "interacoes_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interacoes_cliente_idx" ON "interacoes" USING btree ("cliente_id","data");--> statement-breakpoint
CREATE POLICY "interacoes_ler" ON "interacoes" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() is not null);--> statement-breakpoint
CREATE POLICY "interacoes_cadastrar" ON "interacoes" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "interacoes_alterar" ON "interacoes" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() in ('administrador', 'gestor')) WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));