-- Preparação para a tabela de clientes.

-- Busca rápida por "pedaço de texto" (ex.: parte do nome ou do CNPJ). Extensão oficial do PostgreSQL.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
--> statement-breakpoint

-- Papel da pessoa logada (app.usuario_id), se estiver ativa; vazio se não houver ninguém.
-- Usada pelas regras de permissão (RLS) de todas as tabelas do sistema.
CREATE FUNCTION public.papel_atual() RETURNS text
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN (
    SELECT papel::text FROM public.perfis
    WHERE usuario_id = current_setting('app.usuario_id', true) AND ativo
  );
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.papel_atual() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.papel_atual() TO sf_app;
