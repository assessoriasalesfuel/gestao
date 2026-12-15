-- Histórico de status: só se acrescenta. Este gatilho recusa qualquer alteração ou exclusão,
-- venha de onde vier (sistema, painel do banco, comando manual).
CREATE FUNCTION public.historico_somente_acrescentar() RETURNS trigger
  LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'O histórico de status não pode ser alterado nem apagado.';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER historico_status_imutavel
  BEFORE UPDATE OR DELETE ON public.historico_status
  FOR EACH ROW EXECUTE FUNCTION public.historico_somente_acrescentar();
--> statement-breakpoint

-- O sistema (sf_app) só lê e acrescenta.
GRANT SELECT, INSERT ON public.historico_status TO sf_app;
--> statement-breakpoint

-- Clientes que já existiam ganham a primeira linha do histórico ("cadastrado como …").
INSERT INTO public.historico_status (cliente_id, status_anterior, status_novo, data, criado_por, criado_em)
SELECT c.id, NULL, c.status, c.data_entrada, c.criado_por, c.criado_em
  FROM public.clientes c
 WHERE NOT EXISTS (SELECT 1 FROM public.historico_status h WHERE h.cliente_id = c.id);
