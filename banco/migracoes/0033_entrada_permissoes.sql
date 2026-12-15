-- Parte 28: o sistema (sf_app) usa as tabelas de entrada; elas não guardam dados de negócio.
GRANT SELECT, INSERT, UPDATE, DELETE ON autenticacao.senhas, autenticacao.sessoes,
  autenticacao.tentativas_entrada TO sf_app;
