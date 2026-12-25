ALTER TABLE "configuracao" ALTER COLUMN "multa_atraso" SET DEFAULT 5;--> statement-breakpoint
-- Multa do contrato (cláusula 10.3): 5%. Os 2% eram um palpite inicial; outro valor escolhido fica.
UPDATE public.configuracao SET multa_atraso = 5 WHERE multa_atraso = 2;
