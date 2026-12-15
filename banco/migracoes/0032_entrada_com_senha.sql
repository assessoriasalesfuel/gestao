CREATE TABLE "autenticacao"."senhas" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"hash" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "autenticacao"."sessoes" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"usado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"manter_conectado" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "autenticacao"."tentativas_entrada" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"sucesso" boolean NOT NULL
);
--> statement-breakpoint
ALTER TABLE "autenticacao"."senhas" ADD CONSTRAINT "senhas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "autenticacao"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autenticacao"."sessoes" ADD CONSTRAINT "sessoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "autenticacao"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sessoes_usuario" ON "autenticacao"."sessoes" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "tentativas_entrada_criado_em" ON "autenticacao"."tentativas_entrada" USING btree ("criado_em");