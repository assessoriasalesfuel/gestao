-- Permissões do sistema (sf_app) na tabela de clientes.
-- Sem DELETE: excluir é só marcar "excluido_em" (o cadastro fica guardado).
-- O que cada pessoa pode ver ou gravar é decidido pelas regras de RLS da tabela.
GRANT SELECT, INSERT, UPDATE ON public.clientes TO sf_app;
