CREATE TABLE "mensagens_enviadas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"referencia" text NOT NULL,
	"situacao" text NOT NULL,
	"criado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mensagens_enviadas_situacao" CHECK ("mensagens_enviadas"."situacao" in ('enviada', 'dispensada'))
);
--> statement-breakpoint
ALTER TABLE "mensagens_enviadas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "modelos_mensagem" (
	"tipo" text PRIMARY KEY NOT NULL,
	"texto" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "modelos_mensagem_texto_preenchido" CHECK (length(trim("modelos_mensagem"."texto")) > 0)
);
--> statement-breakpoint
ALTER TABLE "modelos_mensagem" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "link_grupo" text;--> statement-breakpoint
ALTER TABLE "configuracao" ADD COLUMN "chave_pix" text;--> statement-breakpoint
ALTER TABLE "mensagens_enviadas" ADD CONSTRAINT "mensagens_enviadas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensagens_enviadas" ADD CONSTRAINT "mensagens_enviadas_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "autenticacao"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mensagens_enviadas_referencia" ON "mensagens_enviadas" USING btree ("tipo","referencia");--> statement-breakpoint
CREATE POLICY "mensagens_enviadas_ler" ON "mensagens_enviadas" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "mensagens_enviadas_cadastrar" ON "mensagens_enviadas" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "mensagens_enviadas_alterar" ON "mensagens_enviadas" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "modelos_mensagem_ler" ON "modelos_mensagem" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "modelos_mensagem_cadastrar" ON "modelos_mensagem" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "modelos_mensagem_alterar" ON "modelos_mensagem" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');