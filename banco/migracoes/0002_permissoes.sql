-- Permissões do usuário de banco "sf_app" (o que o sistema usa no dia a dia).
-- Regra: ele só recebe o mínimo necessário. Não pode criar nem alterar tabelas.

REVOKE ALL ON SCHEMA public FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO sf_app;
--> statement-breakpoint

-- Login (Better Auth): o sistema precisa ler e gravar usuários, sessões etc.
GRANT USAGE ON SCHEMA autenticacao TO sf_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA autenticacao TO sf_app;
--> statement-breakpoint

-- Perfis: só leitura, e só o que a regra "perfis_ler" (RLS) permitir.
GRANT SELECT ON public.perfis TO sf_app;
--> statement-breakpoint

-- Funções: ninguém usa, a não ser o sistema.
REVOKE EXECUTE ON FUNCTION public.e_administrador() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.e_administrador() TO sf_app;
--> statement-breakpoint

-- Limite de tentativas. O sistema não lê nem grava a tabela direto: só por estas funções.

-- Quando o e-mail está bloqueado, devolve até quando; se não está, devolve vazio.
-- Bloqueia depois de 5 senhas erradas em 15 minutos (contando desde o último acerto).
CREATE FUNCTION public.login_bloqueado_ate(p_email text) RETURNS timestamptz
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(trim(p_email));
  v_ultimo_acerto timestamptz;
  v_erros int;
  v_ultimo_erro timestamptz;
BEGIN
  SELECT max(criado_em) INTO v_ultimo_acerto
    FROM tentativas_login WHERE email = v_email AND tipo = 'senha' AND sucesso;

  SELECT count(*), max(criado_em) INTO v_erros, v_ultimo_erro
    FROM tentativas_login
   WHERE email = v_email AND tipo = 'senha' AND NOT sucesso
     AND criado_em > now() - interval '15 minutes'
     AND (v_ultimo_acerto IS NULL OR criado_em > v_ultimo_acerto);

  IF v_erros >= 5 THEN
    RETURN v_ultimo_erro + interval '15 minutes';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint

-- Quantos pedidos de nova senha esse e-mail fez nos últimos 15 minutos.
CREATE FUNCTION public.recuperacoes_recentes(p_email text) RETURNS int
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
  SELECT count(*)::int FROM tentativas_login
   WHERE email = lower(trim(p_email)) AND tipo = 'recuperacao'
     AND criado_em > now() - interval '15 minutes';
$$;
--> statement-breakpoint

-- Registra uma tentativa e apaga registros com mais de 30 dias.
CREATE FUNCTION public.registrar_tentativa(p_email text, p_tipo text, p_sucesso boolean)
  RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_tipo NOT IN ('senha', 'recuperacao') THEN
    RAISE EXCEPTION 'tipo de tentativa inválido';
  END IF;
  INSERT INTO tentativas_login (email, tipo, sucesso)
    VALUES (left(lower(trim(p_email)), 320), p_tipo, p_sucesso);
  DELETE FROM tentativas_login WHERE criado_em < now() - interval '30 days';
END;
$$;
--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION public.login_bloqueado_ate(text) FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.recuperacoes_recentes(text) FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.registrar_tentativa(text, text, boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.login_bloqueado_ate(text) TO sf_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.recuperacoes_recentes(text) TO sf_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.registrar_tentativa(text, text, boolean) TO sf_app;
