CREATE SCHEMA "autenticacao";
--> statement-breakpoint
CREATE TYPE "public"."papel_usuario" AS ENUM('administrador', 'gestor', 'leitura');--> statement-breakpoint
CREATE TABLE "autenticacao"."contas" (
	"id" text PRIMARY KEY NOT NULL,
	"conta_id" text NOT NULL,
	"provedor" text NOT NULL,
	"usuario_id" text NOT NULL,
	"token_acesso" text,
	"token_renovacao" text,
	"token_id" text,
	"token_acesso_expira_em" timestamp with time zone,
	"token_renovacao_expira_em" timestamp with time zone,
	"escopo" text,
	"senha_embaralhada" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "autenticacao"."limites_requisicao" (
	"id" text PRIMARY KEY NOT NULL,
	"chave" text NOT NULL,
	"contagem" integer NOT NULL,
	"ultima_requisicao" bigint NOT NULL,
	CONSTRAINT "limites_requisicao_chave_unique" UNIQUE("chave")
);
--> statement-breakpoint
CREATE TABLE "perfis" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"papel" "papel_usuario" DEFAULT 'leitura' NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "perfis" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "autenticacao"."sessoes" (
	"id" text PRIMARY KEY NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip" text,
	"navegador" text,
	"usuario_id" text NOT NULL,
	"ultima_atividade" timestamp with time zone DEFAULT now() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessoes_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "tentativas_login" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"tipo" text NOT NULL,
	"sucesso" boolean NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tentativas_login" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "autenticacao"."usuarios" (
	"id" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"email_verificado" boolean DEFAULT false NOT NULL,
	"imagem" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "autenticacao"."verificacoes" (
	"id" text PRIMARY KEY NOT NULL,
	"identificador" text NOT NULL,
	"valor" text NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "autenticacao"."contas" ADD CONSTRAINT "contas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "autenticacao"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perfis" ADD CONSTRAINT "perfis_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "autenticacao"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autenticacao"."sessoes" ADD CONSTRAINT "sessoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "autenticacao"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contas_usuario_idx" ON "autenticacao"."contas" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "sessoes_usuario_idx" ON "autenticacao"."sessoes" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "tentativas_email_idx" ON "tentativas_login" USING btree ("email","tipo","criado_em");--> statement-breakpoint
CREATE INDEX "verificacoes_identificador_idx" ON "autenticacao"."verificacoes" USING btree ("identificador");--> statement-breakpoint
CREATE POLICY "perfis_ler" ON "perfis" AS PERMISSIVE FOR SELECT TO "sf_app" USING ("perfis"."usuario_id" = current_setting('app.usuario_id', true) or public.e_administrador());