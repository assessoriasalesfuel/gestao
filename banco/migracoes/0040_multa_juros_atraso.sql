ALTER TABLE "configuracao" ADD COLUMN "multa_atraso" numeric(5, 2) DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao" ADD COLUMN "juros_mes" numeric(5, 2) DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao" ADD CONSTRAINT "configuracao_encargos_validos" CHECK ("configuracao"."multa_atraso" between 0 and 20 and "configuracao"."juros_mes" between 0 and 20);