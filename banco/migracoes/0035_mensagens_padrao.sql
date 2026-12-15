-- Parte 32: o sistema usa as tabelas de mensagens; modelos padrão (o dono pode editar na tela).
GRANT SELECT, INSERT, UPDATE ON public.modelos_mensagem, public.mensagens_enviadas TO sf_app;--> statement-breakpoint
INSERT INTO public.modelos_mensagem (tipo, texto) VALUES
  ('cobranca_antes', E'Olá, {cliente}! Passando para lembrar que a mensalidade de *{mes}* ({valor}) vence em *{vencimento}*.\nPix: {pix}\nQualquer dúvida, estou à disposição.'),
  ('cobranca_dia', E'Olá, {cliente}! A mensalidade de *{mes}* ({valor}) vence *hoje*, {vencimento}.\nPix: {pix}\nSe já pagou, pode desconsiderar. Obrigado!'),
  ('cobranca_atraso', E'Olá, {cliente}! Consta em aberto a mensalidade de *{mes}* ({valor}), vencida em {vencimento} ({dias} de atraso).\nPix: {pix}\nSe já pagou, me avise por aqui que eu dou baixa. Obrigado!'),
  ('pagamento_recebido', E'Olá, {cliente}! Recebemos o pagamento de *{valor}* referente a *{descricao}*, em {data_pagamento}. Obrigado!'),
  ('reajuste', E'Olá, {cliente}! Informamos que, a partir da mensalidade de *{a_partir_de}*, o valor do seu plano passa a ser *{novo_valor}*. Qualquer dúvida, estou à disposição.'),
  ('relatorio_mes', E'Olá, {cliente}! Segue o resumo financeiro de *{mes}*:\n• Pago: {pago}\n• Em aberto: {em_aberto}\nObrigado pela parceria!')
ON CONFLICT (tipo) DO NOTHING;
