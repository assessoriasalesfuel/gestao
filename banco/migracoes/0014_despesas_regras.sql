-- Despesas: o sistema (sf_app) lê, cria e altera. Sem DELETE (cancelar/desativar).
GRANT SELECT, INSERT, UPDATE ON public.categorias_despesa, public.despesas_recorrentes, public.despesas TO sf_app;
--> statement-breakpoint

-- Categorias iniciais (aprovadas em 27/11/2026). Dá para criar, renomear e desativar.
INSERT INTO public.categorias_despesa (nome) VALUES
  ('Ferramentas e sistemas'), ('Equipe e freelancers'), ('Impostos e taxas'),
  ('Anúncios da assessoria'), ('Escritório e equipamentos'), ('Contador e serviços'), ('Outros');
--> statement-breakpoint

-- Gera as contas das despesas recorrentes: mês de p_hoje e o seguinte, sem repetir (nem uma
-- cancelada à mão volta). Não gera depois do último mês. Cancela as em aberto depois dele.
-- Roda com os direitos de quem chama (RLS vale: só admin).
CREATE FUNCTION public.gerar_despesas(p_hoje date) RETURNS void
  LANGUAGE plpgsql
  SET search_path = public, pg_temp
AS $$
DECLARE
  v_mes date;
BEGIN
  FOR v_mes IN
    SELECT generate_series(date_trunc('month', p_hoje), date_trunc('month', p_hoje) + interval '1 month', interval '1 month')::date
  LOOP
    INSERT INTO despesas (recorrente_id, categoria_id, descricao, fornecedor, competencia, vencimento, valor_centavos, texto_busca)
    SELECT r.id, r.categoria_id, r.descricao, r.fornecedor, v_mes,
           make_date(extract(year FROM v_mes)::int, extract(month FROM v_mes)::int, r.dia_vencimento),
           r.valor_centavos, r.texto_busca
      FROM despesas_recorrentes r
     WHERE r.inicio <= v_mes AND (r.ultimo_mes IS NULL OR v_mes <= r.ultimo_mes)
    ON CONFLICT DO NOTHING;
  END LOOP;

  UPDATE despesas d
     SET cancelada_em = now(), motivo_cancelamento = 'Despesa fixa encerrada', atualizado_em = now()
    FROM despesas_recorrentes r
   WHERE d.recorrente_id = r.id AND r.ultimo_mes IS NOT NULL AND d.competencia > r.ultimo_mes
     AND d.pago_em IS NULL AND d.cancelada_em IS NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.gerar_despesas(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.gerar_despesas(date) TO sf_app;
