CREATE TABLE "configuracao" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"aliquota_impostos" numeric(5, 2) DEFAULT 6 NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configuracao_linha_unica" CHECK ("configuracao"."id" = 1),
	CONSTRAINT "configuracao_aliquota_valida" CHECK ("configuracao"."aliquota_impostos" >= 0 and "configuracao"."aliquota_impostos" <= 50)
);
--> statement-breakpoint
ALTER TABLE "configuracao" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "configuracao_ler" ON "configuracao" AS PERMISSIVE FOR SELECT TO "sf_app" USING (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "configuracao_cadastrar" ON "configuracao" AS PERMISSIVE FOR INSERT TO "sf_app" WITH CHECK (public.papel_atual() = 'administrador');--> statement-breakpoint
CREATE POLICY "configuracao_alterar" ON "configuracao" AS PERMISSIVE FOR UPDATE TO "sf_app" USING (public.papel_atual() = 'administrador') WITH CHECK (public.papel_atual() = 'administrador');