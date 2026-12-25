/**
 * Apaga TODO o banco local e deixa vazio, para ser recriado só a partir dos arquivos de
 * `banco/migracoes/`. Uso: `npm run banco:zerar` (que depois aplica as migrações e os dados de teste).
 * Só funciona no banco de TESTE (`sf_gestao`); o banco real é recusado (scripts/banco/banco-de-teste.mts).
 */
import pg from "pg";

import { exigirBancoDeTeste } from "./banco-de-teste.mts";

const url = process.env.BANCO_URL_DONO;
exigirBancoDeTeste(url);

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  await cliente.query(`
    DROP SCHEMA IF EXISTS controle_migracoes CASCADE;
    DROP SCHEMA IF EXISTS autenticacao CASCADE;
    DROP SCHEMA IF EXISTS public CASCADE;
    CREATE SCHEMA public;
  `);
  console.log("Banco local apagado. Recriando a partir dos arquivos…");
} finally {
  await cliente.end();
}
