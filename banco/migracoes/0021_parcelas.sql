DROP INDEX "cobrancas_venda_unica";--> statement-breakpoint
ALTER TABLE "cobrancas" ADD COLUMN "parcela" smallint;--> statement-breakpoint
UPDATE "cobrancas" SET "parcela" = 1 WHERE "venda_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "vendas_avulsas" ADD COLUMN "parcelas" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "cobrancas_venda_parcela_unica" ON "cobrancas" USING btree ("venda_id","parcela") WHERE "cobrancas"."venda_id" is not null;--> statement-breakpoint
ALTER TABLE "vendas_avulsas" ADD CONSTRAINT "vendas_parcelas_validas" CHECK ("vendas_avulsas"."parcelas" between 1 and 24);