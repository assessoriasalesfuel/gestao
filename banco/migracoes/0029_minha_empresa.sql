ALTER TABLE "configuracao" ADD COLUMN "cnpj" text;--> statement-breakpoint
ALTER TABLE "configuracao" ADD COLUMN "dados_cnpj" jsonb;--> statement-breakpoint
ALTER TABLE "configuracao" ADD COLUMN "cnpj_consultado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "configuracao" ADD COLUMN "das_recorrente_id" uuid;