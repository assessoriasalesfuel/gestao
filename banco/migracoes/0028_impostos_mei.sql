ALTER TABLE "configuracao" ADD COLUMN "regime_impostos" text DEFAULT 'mei' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao" ADD COLUMN "das_mei_centavos" integer DEFAULT 8605 NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao" ADD COLUMN "limite_mei_centavos" integer DEFAULT 8100000 NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracao" ADD CONSTRAINT "configuracao_regime_valido" CHECK ("configuracao"."regime_impostos" in ('mei', 'simples'));--> statement-breakpoint
ALTER TABLE "configuracao" ADD CONSTRAINT "configuracao_valores_validos" CHECK ("configuracao"."das_mei_centavos" >= 0 and "configuracao"."limite_mei_centavos" > 0);