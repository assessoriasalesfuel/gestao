import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as esquema from "./esquema";

/**
 * Conexão do sistema com o banco, usando o usuário de banco "sf_app" (sem poder mudar tabelas
 * nem desligar as permissões). Só pode ser usada no servidor.
 */

const globalParaDev = globalThis as unknown as { poolSfApp?: Pool };

function criarPool() {
  const url = process.env.BANCO_URL_APP;
  if (!url) throw new Error("Falta BANCO_URL_APP no .env.local");
  return new Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30_000 });
}

// Em desenvolvimento o Next recarrega os arquivos; reaproveita a mesma conexão.
const pool = globalParaDev.poolSfApp ?? criarPool();
if (process.env.NODE_ENV !== "production") globalParaDev.poolSfApp = pool;

export const banco = drizzle(pool, { schema: esquema });

export type Transacao = Parameters<Parameters<NodePgDatabase<typeof esquema>["transaction"]>[0]>[0];

/**
 * Roda consultas em nome da pessoa logada: avisa ao banco quem ela é ("app.usuario_id"), e as
 * regras de permissão (RLS) passam a valer para ela. Vale só dentro desta transação.
 */
export function comUsuario<T>(usuarioId: string, tarefa: (tx: Transacao) => Promise<T>) {
  return banco.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.usuario_id', ${usuarioId}, true)`);
    return tarefa(tx);
  });
}
