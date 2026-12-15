CREATE TYPE "public"."fase_checklist" AS ENUM('onboarding', 'implantacao');--> statement-breakpoint
CREATE TABLE "checklists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"fase" "fase_checklist" NOT NULL,
	"inicio" date NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checklists" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "itens_checklist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"checklist_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"ordem" integer NOT NULL,
	"prazo" date NOT NULL,
	"feito_em" date,
	"observacao" text,
	"atualizado_por" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "itens_checklist_titulo_preenchido" CHECK (length(trim("itens_checklist"."titulo")) > 0)
);
--> statement-breakpoint
ALTER TABLE "itens_checklist" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "itens_modelo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fase" "fase_checklist" NOT NULL,
	"titulo" text NOT NULL,
	"prazo_dias" smallint NOT NULL,
	"ordem" integer NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "itens_modelo_prazo_valido" CHECK ("itens_modelo"."prazo_dias" between 0 and 365),
	CONSTRAINT "itens_modelo_titulo_preenchido" CHECK (length(trim("itens_modelo"."titulo")) > 0)
);
--> statement-breakpoint
ALTER TABLE "itens_modelo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itens_checklist" ADD CONSTRAINT "itens_checklist_checklist_id_checklists_id_fk" FOREIGN KEY ("checklist_id") REFERENCES "public"."checklists"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itens_checklist" ADD CONSTRAINT "itens_checklist_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "checklists_cliente_fase_unico" ON "checklists" USING btree ("cliente_id","fase");--> statement-breakpoint
CREATE INDEX "itens_checklist_checklist_idx" ON "itens_checklist" USING btree ("checklist_id","ordem");--> statement-breakpoint
CREATE INDEX "itens_modelo_fase_idx" ON "itens_modelo" USING btree ("fase","ordem");--> statement-breakpoint
CREATE POLICY "checklists_ler" ON "checklists" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() is not null);--> statement-breakpoint
CREATE POLICY "checklists_cadastrar" ON "checklists" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "checklists_alterar" ON "checklists" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() in ('administrador', 'gestor')) WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "itens_checklist_ler" ON "itens_checklist" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() is not null);--> statement-breakpoint
CREATE POLICY "itens_checklist_cadastrar" ON "itens_checklist" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "itens_checklist_alterar" ON "itens_checklist" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() in ('administrador', 'gestor')) WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "itens_modelo_ler" ON "itens_modelo" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() is not null);--> statement-breakpoint
CREATE POLICY "itens_modelo_cadastrar" ON "itens_modelo" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "itens_modelo_alterar" ON "itens_modelo" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() in ('administrador', 'gestor')) WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));