-- Parte 27: o DAS em A pagar começa em janeiro de 2027 (início dos dados do sistema), como todo
-- o resto. Apaga as contas do DAS criadas pelo sistema antes disso que não foram pagas.
DELETE FROM public.despesas d
 USING public.configuracao c
 WHERE d.recorrente_id = c.das_recorrente_id AND d.pago_em IS NULL
   AND d.vencimento < DATE '2027-01-01';--> statement-breakpoint
UPDATE public.despesas_recorrentes r
   SET inicio = DATE '2027-01-01'
  FROM public.configuracao c
 WHERE r.id = c.das_recorrente_id AND r.inicio < DATE '2027-01-01';
