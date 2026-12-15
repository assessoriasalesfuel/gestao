-- Financeiro: o sistema (sf_app) lê, cadastra e altera. Sem DELETE: contrato termina (data de
-- fim), venda errada é cancelada, serviço é desativado. O que cada um vê/grava: RLS (só admin).
GRANT SELECT, INSERT, UPDATE ON public.servicos, public.contratos, public.vendas_avulsas TO sf_app;
--> statement-breakpoint

-- Catálogo inicial (dados reais do dono, 26/11/2026). Preço vazio = sob orçamento/consulta.
INSERT INTO public.servicos (nome, tipo, preco_centavos, a_partir_de) VALUES
  ('Start', 'plano', 60000, false),
  ('Growth', 'plano', 90000, false),
  ('Scale', 'plano', 120000, false),
  ('Sob consulta', 'plano', NULL, false),
  ('Usuário extra no CRM', 'adicional', 4000, false),
  ('Site', 'avulso', 50000, true),
  ('Google Meu Negócio (criação ou atualização)', 'avulso', 30000, false),
  ('Automação', 'avulso', NULL, false),
  ('Sistemas', 'avulso', NULL, false)
ON CONFLICT DO NOTHING;
