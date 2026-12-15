-- Cobranças respeitam o fim do aviso prévio (o contrato só termina quando o cancelamento é
-- confirmado; durante o aviso, nada vence depois do fim do aviso). Mesma regra, com esse ajuste.
CREATE OR REPLACE FUNCTION public.gerar_cobrancas(p_hoje date) RETURNS void
  LANGUAGE plpgsql
  SET search_path = public, pg_temp
AS $$
DECLARE
  v_mes date;
BEGIN
  FOR v_mes IN
    SELECT generate_series(date_trunc('month', p_hoje), date_trunc('month', p_hoje) + interval '1 month', interval '1 month')::date
  LOOP
    INSERT INTO cobrancas (cliente_id, origem, contrato_id, descricao, competencia, vencimento, valor_centavos)
    SELECT DISTINCT ON (k.cliente_id)
           k.cliente_id, 'contrato', k.id,
           s.nome
             || CASE WHEN k.usuarios_extras > 0
                     THEN ' + ' || k.usuarios_extras || CASE WHEN k.usuarios_extras = 1 THEN ' usuário extra' ELSE ' usuários extras' END
                     ELSE '' END
             || ' · ' || to_char(v_mes, 'MM/YYYY'),
           v_mes,
           greatest(make_date(extract(year FROM v_mes)::int, extract(month FROM v_mes)::int, k.dia_vencimento), k.inicio),
           k.valor_centavos + k.usuarios_extras * k.valor_usuario_extra_centavos
      FROM contratos k
      JOIN servicos s ON s.id = k.plano_id
      JOIN clientes c ON c.id = k.cliente_id
     WHERE c.excluido_em IS NULL
       AND date_trunc('month', k.inicio) <= v_mes
       AND (least(k.fim, CASE WHEN c.status = 'aviso_previo' THEN c.aviso_previo_fim END) IS NULL
            OR greatest(make_date(extract(year FROM v_mes)::int, extract(month FROM v_mes)::int, k.dia_vencimento), k.inicio)
               <= least(k.fim, CASE WHEN c.status = 'aviso_previo' THEN c.aviso_previo_fim END))
       AND NOT EXISTS (
             SELECT 1 FROM cobrancas x
              WHERE x.cliente_id = k.cliente_id AND x.origem = 'contrato'
                AND x.competencia = v_mes AND x.cancelada_em IS NULL)
     ORDER BY k.cliente_id, k.inicio DESC
    ON CONFLICT DO NOTHING;
  END LOOP;

  INSERT INTO cobrancas (cliente_id, origem, venda_id, descricao, vencimento, valor_centavos)
  SELECT v.cliente_id, 'venda', v.id, s.nome, v.data, v.valor_centavos
    FROM vendas_avulsas v
    JOIN servicos s ON s.id = v.servico_id
   WHERE v.cancelada_em IS NULL
     AND NOT EXISTS (SELECT 1 FROM cobrancas x WHERE x.venda_id = v.id)
  ON CONFLICT DO NOTHING;

  UPDATE cobrancas x
     SET cancelada_em = now(), motivo_cancelamento = 'Venda cancelada', atualizado_em = now()
    FROM vendas_avulsas v
   WHERE x.venda_id = v.id AND v.cancelada_em IS NOT NULL
     AND x.pago_em IS NULL AND x.cancelada_em IS NULL;

  UPDATE cobrancas x
     SET cancelada_em = now(), motivo_cancelamento = 'Depois do fim do aviso prévio', atualizado_em = now()
    FROM clientes c
   WHERE x.cliente_id = c.id AND x.origem = 'contrato' AND c.status = 'aviso_previo'
     AND c.aviso_previo_fim IS NOT NULL AND x.vencimento > c.aviso_previo_fim
     AND x.pago_em IS NULL AND x.cancelada_em IS NULL;

  UPDATE cobrancas x
     SET cancelada_em = now(), motivo_cancelamento = 'Contrato encerrado', atualizado_em = now()
    FROM contratos k
   WHERE x.contrato_id = k.id AND k.fim IS NOT NULL AND x.vencimento > k.fim
     AND x.pago_em IS NULL AND x.cancelada_em IS NULL;
END;
$$;
