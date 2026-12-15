CREATE POLICY "cobrancas_apagar_restante" ON "cobrancas" AS PERMISSIVE FOR DELETE TO "sf_app" USING (public.papel_atual() = 'administrador' and "cobrancas"."saldo_de" is not null and "cobrancas"."pago_em" is null);--> statement-breakpoint
GRANT DELETE ON public.cobrancas TO sf_app;--> statement-breakpoint
-- Pagamento em partes (14/12/2026): o que sobrava era "Saldo de…"; agora "Restante de…".
UPDATE public.cobrancas SET descricao = 'Restante de ' || substr(descricao, 10)
 WHERE saldo_de IS NOT NULL AND descricao LIKE 'Saldo de %';--> statement-breakpoint
-- Restantes que ficaram "cancelados" por um pagamento desfeito: apagados (pedido do dono).
DELETE FROM public.cobrancas
 WHERE saldo_de IS NOT NULL AND pago_em IS NULL AND cancelada_em IS NOT NULL
   AND motivo_cancelamento = 'Pagamento desfeito';
