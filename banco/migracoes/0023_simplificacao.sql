DROP TABLE "autenticacao"."contas" CASCADE;--> statement-breakpoint
DROP POLICY "interacoes_ler" ON "interacoes" CASCADE;--> statement-breakpoint
DROP POLICY "interacoes_cadastrar" ON "interacoes" CASCADE;--> statement-breakpoint
DROP POLICY "interacoes_alterar" ON "interacoes" CASCADE;--> statement-breakpoint
DROP TABLE "interacoes" CASCADE;--> statement-breakpoint
DROP TABLE "autenticacao"."limites_requisicao" CASCADE;--> statement-breakpoint
DROP TABLE "autenticacao"."sessoes" CASCADE;--> statement-breakpoint
DROP POLICY "tarefas_ler" ON "tarefas" CASCADE;--> statement-breakpoint
DROP POLICY "tarefas_cadastrar" ON "tarefas" CASCADE;--> statement-breakpoint
DROP POLICY "tarefas_alterar" ON "tarefas" CASCADE;--> statement-breakpoint
DROP TABLE "tarefas" CASCADE;--> statement-breakpoint
DROP TABLE "tentativas_login" CASCADE;--> statement-breakpoint
DROP TABLE "autenticacao"."verificacoes" CASCADE;--> statement-breakpoint
DROP TYPE "public"."prioridade_tarefa";--> statement-breakpoint
DROP TYPE "public"."tipo_interacao";