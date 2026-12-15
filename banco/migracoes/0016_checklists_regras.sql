-- Checklists: o sistema (sf_app) lê, cria e altera. Sem DELETE (itens do modelo são desativados).
GRANT SELECT, INSERT, UPDATE ON public.itens_modelo, public.checklists, public.itens_checklist TO sf_app;
--> statement-breakpoint

-- Modelos iniciais (aprovados em 27/11/2026): onboarding em 7 dias, implantação em 21 dias.
INSERT INTO public.itens_modelo (fase, titulo, prazo_dias, ordem) VALUES
  ('onboarding', 'Contrato assinado', 1, 1),
  ('onboarding', 'Primeiro pagamento confirmado', 2, 2),
  ('onboarding', 'Formulário de briefing enviado e respondido', 3, 3),
  ('onboarding', 'Acessos recebidos (BM, conta de anúncios, Instagram, página)', 4, 4),
  ('onboarding', 'Forma de pagamento da Meta cadastrada pelo cliente', 5, 5),
  ('onboarding', 'Grupo de WhatsApp criado', 5, 6),
  ('onboarding', 'Reunião de kickoff agendada e realizada', 7, 7),
  ('implantacao', 'CRM configurado (usuários do plano, WhatsApps conectados)', 3, 1),
  ('implantacao', 'Pixel, eventos e conversões configurados', 5, 2),
  ('implantacao', 'Públicos criados', 7, 3),
  ('implantacao', 'Criativos recebidos e aprovados', 10, 4),
  ('implantacao', 'Campanhas criadas e revisadas', 12, 5),
  ('implantacao', 'Campanhas no ar', 14, 6),
  ('implantacao', 'Treinamento do cliente no CRM', 17, 7),
  ('implantacao', 'Revisão de 7 dias', 21, 8);
--> statement-breakpoint

-- Cria o checklist do cliente na fase, copiando os itens ativos do modelo. Não repete: se o
-- cliente voltar para a fase, continua o checklist que já existe. Devolve o id do checklist.
CREATE FUNCTION public.criar_checklist(p_cliente uuid, p_fase fase_checklist, p_inicio date) RETURNS uuid
  LANGUAGE plpgsql
  SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO checklists (cliente_id, fase, inicio) VALUES (p_cliente, p_fase, p_inicio)
  ON CONFLICT (cliente_id, fase) DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM checklists WHERE cliente_id = p_cliente AND fase = p_fase;
    RETURN v_id;
  END IF;
  INSERT INTO itens_checklist (checklist_id, titulo, ordem, prazo)
  SELECT v_id, m.titulo, row_number() OVER (ORDER BY m.ordem, m.criado_em), p_inicio + m.prazo_dias
    FROM itens_modelo m
   WHERE m.fase = p_fase AND m.ativo;
  RETURN v_id;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.criar_checklist(uuid, fase_checklist, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.criar_checklist(uuid, fase_checklist, date) TO sf_app;
--> statement-breakpoint

-- Toda mudança de status grava uma linha no histórico: ao entrar em onboarding ou implantação,
-- o checklist é criado sozinho, com início na data da mudança.
CREATE FUNCTION public.checklist_ao_mudar_status() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status_novo::text IN ('onboarding', 'implantacao') THEN
    PERFORM criar_checklist(NEW.cliente_id, NEW.status_novo::text::fase_checklist, NEW.data);
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER historico_cria_checklist AFTER INSERT ON public.historico_status
  FOR EACH ROW EXECUTE FUNCTION public.checklist_ao_mudar_status();
