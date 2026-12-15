import { defineConfig } from "drizzle-kit";

/**
 * Configuração das migrações do banco. Usa o usuário de banco "sf_dono" (o único que pode criar
 * e alterar tabelas). Endereço e senha vêm do .env.local.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/banco/esquema.ts",
  out: "./banco/migracoes",
  schemaFilter: ["public", "autenticacao"],
  dbCredentials: { url: process.env.BANCO_URL_DONO ?? "" },
  migrations: { schema: "controle_migracoes", table: "historico" },
  strict: true,
  verbose: true,
});
