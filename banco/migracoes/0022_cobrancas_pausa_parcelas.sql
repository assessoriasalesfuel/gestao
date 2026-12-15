-- Parte 15 — correções graves.

-- Status do cliente num dia (pelo histórico). Antes do cadastro, vale o status inicial.
CREATE FUNCTION public.status_em(p_cliente uuid, p_data date) RETURNS public.status_cliente
  LANGUAGE sql STABLE
  SET search_path = public, pg_temp
AS $$
  SELECT h.status_novo FROM historico_status h
   WHERE h.cliente_id = p_cliente
   ORDER BY (h.data <= p_data) DESC,
            CASE WHEN h.data <= p_data THEN h.data END DESC NULLS LAST,
            CASE WHEN h.data <= p_data THEN h.criado_em END DESC NULLS LAST,
            h.data, h.criado_em
   LIMIT 1
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.status_em(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.status_em(uuid, date) TO sf_app;--> statement-breakpoint

-- O cliente paga contrato nesse dia? Pausado e prospecto não pagam. Sem histórico: paga.
CREATE FUNCTION public.paga_em(p_cliente uuid, p_data date) RETURNS boolean
  LANGUAGE sql STABLE
  SET search_path = public, pg_temp
AS $$
  SELECT coalesce(public.status_em(p_cliente, p_data)::text, 'ativo') NOT IN ('pausado', 'prospecto')
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.paga_em(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.paga_em(uuid, date) TO sf_app;--> statement-breakpoint

-- Gera o que falta, sem nunca repetir:
--  1. Contratos: todos os meses desde o mês em que o contrato foi cadastrado (ou o início, se
--     depois) até o mês seguinte a p_hoje. Mês passado sem abrir o sistema não se perde; contrato
--     antigo cadastrado hoje não cria dívidas passadas. Nada para pausado/prospecto (status no dia
--     do vencimento; para o futuro, o de hoje). Cobrança já existente do contrato no mês (mesmo
--     cancelada) não é recriada. Respeita fim do contrato e do aviso prévio.
--  2. Vendas: uma cobrança por parcela, uma por mês a partir da data da venda; os centavos que
--     sobram vão na última.
--  3. Cancela: em aberto de venda cancelada, de cliente pausado/prospecto, depois do aviso prévio
--     e depois do fim do contrato.
CREATE OR REPLACE FUNCTION public.gerar_cobrancas(p_hoje date) RETURNS void
  LANGUAGE plpgsql
  SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO cobrancas (cliente_id, origem, contrato_id, descricao, competencia, vencimento, valor_centavos)
  SELECT DISTINCT ON (k.cliente_id, m.mes)
         k.cliente_id, 'contrato', k.id,
         s.nome
           || CASE WHEN k.usuarios_extras > 0
                   THEN ' + ' || k.usuarios_extras || CASE WHEN k.usuarios_extras = 1 THEN ' usuário extra' ELSE ' usuários extras' END
                   ELSE '' END
           || ' · ' || to_char(m.mes, 'MM/YYYY'),
         m.mes, v.venc,
         k.valor_centavos + k.usuarios_extras * k.valor_usuario_extra_centavos
    FROM contratos k
    JOIN servicos s ON s.id = k.plano_id
    JOIN clientes c ON c.id = k.cliente_id
    CROSS JOIN LATERAL generate_series(
           greatest(date_trunc('month', k.inicio),
                    date_trunc('month', (k.criado_em AT TIME ZONE 'America/Sao_Paulo')::date)),
           date_trunc('month', p_hoje) + interval '1 month',
           interval '1 month') AS m0(d)
    CROSS JOIN LATERAL (SELECT m0.d::date AS mes) m
    CROSS JOIN LATERAL (
           SELECT greatest(make_date(extract(year FROM m.mes)::int, extract(month FROM m.mes)::int, k.dia_vencimento), k.inicio) AS venc
         ) v
   WHERE c.excluido_em IS NULL
     AND (least(k.fim, CASE WHEN c.status = 'aviso_previo' THEN c.aviso_previo_fim END) IS NULL
          OR v.venc <= least(k.fim, CASE WHEN c.status = 'aviso_previo' THEN c.aviso_previo_fim END))
     AND public.paga_em(c.id, least(v.venc, p_hoje))
     AND NOT EXISTS (SELECT 1 FROM cobrancas x WHERE x.contrato_id = k.id AND x.competencia = m.mes)
     AND NOT EXISTS (
           SELECT 1 FROM cobrancas x
            WHERE x.cliente_id = k.cliente_id AND x.origem = 'contrato'
              AND x.competencia = m.mes AND x.cancelada_em IS NULL)
   ORDER BY k.cliente_id, m.mes, k.inicio DESC
  ON CONFLICT DO NOTHING;

  INSERT INTO cobrancas (cliente_id, origem, venda_id, parcela, descricao, vencimento, valor_centavos)
  SELECT v.cliente_id, 'venda', v.id, p.n,
         s.nome || CASE WHEN v.parcelas > 1 THEN ' · parcela ' || p.n || '/' || v.parcelas ELSE '' END,
         (v.data + (p.n - 1) * interval '1 month')::date,
         v.valor_centavos / v.parcelas
           + CASE WHEN p.n = v.parcelas THEN v.valor_centavos % v.parcelas ELSE 0 END
    FROM vendas_avulsas v
    JOIN servicos s ON s.id = v.servico_id
    CROSS JOIN LATERAL generate_series(1, v.parcelas) AS p(n)
   WHERE v.cancelada_em IS NULL
     AND NOT EXISTS (SELECT 1 FROM cobrancas x WHERE x.venda_id = v.id AND x.parcela = p.n)
  ON CONFLICT DO NOTHING;

  UPDATE cobrancas x
     SET cancelada_em = now(), motivo_cancelamento = 'Venda cancelada', atualizado_em = now()
    FROM vendas_avulsas v
   WHERE x.venda_id = v.id AND v.cancelada_em IS NOT NULL
     AND x.pago_em IS NULL AND x.cancelada_em IS NULL;

  UPDATE cobrancas x
     SET cancelada_em = now(), motivo_cancelamento = 'Cliente pausado ou ainda não fechou',
         atualizado_em = now()
   WHERE x.origem = 'contrato' AND x.pago_em IS NULL AND x.cancelada_em IS NULL
     AND NOT public.paga_em(x.cliente_id, least(x.vencimento, p_hoje));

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
