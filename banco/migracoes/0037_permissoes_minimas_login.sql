-- Segurança (05/12/2026): o sistema (sf_app) só lê e atualiza o e-mail do dono; criar ou apagar
-- usuários é só por script (sf_dono).
REVOKE INSERT, DELETE ON autenticacao.usuarios FROM sf_app;
