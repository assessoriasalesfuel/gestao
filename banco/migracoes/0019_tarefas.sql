CREATE TYPE "public"."prioridade_tarefa" AS ENUM('alta', 'normal');--> statement-breakpoint
CREATE TABLE "tarefas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid,
	"titulo" text NOT NULL,
	"prazo" date,
	"prioridade" "prioridade_tarefa" DEFAULT 'normal' NOT NULL,
	"observacao" text,
	"concluida_em" date,
	"excluida_em" timestamp with time zone,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tarefas_titulo_preenchido" CHECK (length(trim("tarefas"."titulo")) > 0)
);
--> statement-breakpoint
ALTER TABLE "tarefas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tarefas_prazo_idx" ON "tarefas" USING btree ("prazo");--> statement-breakpoint
CREATE INDEX "tarefas_cliente_idx" ON "tarefas" USING btree ("cliente_id");--> statement-breakpoint
CREATE POLICY "tarefas_ler" ON "tarefas" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() is not null);--> statement-breakpoint
CREATE POLICY "tarefas_cadastrar" ON "tarefas" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));--> statement-breakpoint
CREATE POLICY "tarefas_alterar" ON "tarefas" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() in ('administrador', 'gestor')) WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));