DROP POLICY "mensagens_enviadas_ler" ON "mensagens_enviadas" CASCADE;--> statement-breakpoint
DROP POLICY "mensagens_enviadas_cadastrar" ON "mensagens_enviadas" CASCADE;--> statement-breakpoint
DROP POLICY "mensagens_enviadas_alterar" ON "mensagens_enviadas" CASCADE;--> statement-breakpoint
DROP TABLE "mensagens_enviadas" CASCADE;--> statement-breakpoint
DROP POLICY "modelos_mensagem_ler" ON "modelos_mensagem" CASCADE;--> statement-breakpoint
DROP POLICY "modelos_mensagem_cadastrar" ON "modelos_mensagem" CASCADE;--> statement-breakpoint
DROP POLICY "modelos_mensagem_alterar" ON "modelos_mensagem" CASCADE;--> statement-breakpoint
DROP TABLE "modelos_mensagem" CASCADE;--> statement-breakpoint
ALTER TABLE "clientes" DROP COLUMN "link_grupo";--> statement-breakpoint
ALTER TABLE "configuracao" DROP COLUMN "chave_pix";