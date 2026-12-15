CREATE TYPE "public"."motivo_saida" AS ENUM('preco', 'resultado', 'atendimento', 'encerrou_negocio', 'internalizou', 'outro');--> statement-breakpoint
CREATE TABLE "historico_status" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"status_anterior" "status_cliente",
	"status_novo" "status_cliente" NOT NULL,
	"data" date NOT NULL,
	"motivo_tipo" "motivo_saida",
	"motivo" text,
	"criado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "historico_status" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "aviso_previo_fim" date;--> statement-breakpoint
ALTER TABLE "historico_status" ADD CONSTRAINT "historico_status_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historico_status" ADD CONSTRAINT "historico_status_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "historico_cliente_idx" ON "historico_status" USING btree ("cliente_id","data","criado_em");--> statement-breakpoint
CREATE POLICY "historico_ler" ON "historico_status" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() is not null);--> statement-breakpoint
CREATE POLICY "historico_registrar" ON "historico_status" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() in ('administrador', 'gestor'));