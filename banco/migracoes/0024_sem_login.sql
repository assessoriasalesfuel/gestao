-- Parte 16: sem login. As funções de bloqueio de tentativas e de recuperação de senha saem.
DROP FUNCTION IF EXISTS public.login_bloqueado_ate(text);--> statement-breakpoint
DROP FUNCTION IF EXISTS public.recuperacoes_recentes(text);--> statement-breakpoint
DROP FUNCTION IF EXISTS public.registrar_tentativa(text, text, boolean);
