-- Preparação: função usada pelas regras de permissão (RLS).
-- Diz se a pessoa logada (app.usuario_id) é administradora e está ativa.
-- SECURITY DEFINER: roda com os direitos do dono do banco, para poder consultar "perfis"
-- sem cair nas próprias regras de permissão (evita repetição infinita).
CREATE FUNCTION public.e_administrador() RETURNS boolean
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.perfis
    WHERE usuario_id = current_setting('app.usuario_id', true)
      AND papel = 'administrador'
      AND ativo
  );
END;
$$;
