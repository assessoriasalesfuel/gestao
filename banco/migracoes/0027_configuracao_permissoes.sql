-- Parte 24: o sistema (sf_app) lê e altera a configuração; a linha única já nasce com 6%.
GRANT SELECT, INSERT, UPDATE ON public.configuracao TO sf_app;--> statement-breakpoint
INSERT INTO public.configuracao (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
