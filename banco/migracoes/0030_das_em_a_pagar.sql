-- Parte 26: no MEI, o DAS vira uma despesa fixa em A pagar (todo dia 20, a partir deste mês).
DO $$
DECLARE
  cat uuid;
  rec uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.configuracao WHERE id = 1 AND regime_impostos = 'mei'
             AND das_recorrente_id IS NULL) THEN
    SELECT id INTO cat FROM public.categorias_despesa WHERE lower(nome) = lower('Impostos e taxas');
    IF cat IS NULL THEN
      INSERT INTO public.categorias_despesa (nome) VALUES ('Impostos e taxas') RETURNING id INTO cat;
    END IF;
    INSERT INTO public.despesas_recorrentes
      (descricao, categoria_id, fornecedor, valor_centavos, dia_vencimento, inicio, observacao, texto_busca)
    SELECT 'DAS do MEI', cat, 'Receita Federal', c.das_mei_centavos, 20,
           date_trunc('month', current_date)::date,
           'Criada pelo sistema (Minha empresa). O valor muda no lápis dos impostos.',
           'das do mei receita federal'
    FROM public.configuracao c WHERE c.id = 1
    RETURNING id INTO rec;
    UPDATE public.configuracao SET das_recorrente_id = rec WHERE id = 1;
  END IF;
END $$;
