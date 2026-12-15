/**
 * Cria o dono do sistema no banco (sem senha: o sistema abre direto, só neste computador).
 *
 *   npm run usuario:criar -- --nome "Seu Nome" [--email voce@exemplo.com]
 *
 *   npm run banco:dados-teste
 *     → cria o usuário FICTÍCIO de teste (só no banco local).
 *
 * Usa o usuário de banco "sf_dono" (BANCO_URL_DONO), porque o sistema (sf_app) não pode criar perfis.
 */
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";

import pg from "pg";

import { exigirBancoDeTeste } from "./banco-de-teste.mts";

/** Usuário fictício só para testes locais. Nunca usar em produção. */
const USUARIO_TESTE = {
  email: "teste@sfgestao.local",
  nome: "Usuário de Teste",
  papel: "administrador",
} as const;

const PAPEIS = ["administrador", "gestor", "leitura"];

async function criarUsuario(dados: { email: string; nome: string; papel: string }) {
  const url = process.env.BANCO_URL_DONO;
  if (!url) throw new Error("Falta BANCO_URL_DONO no .env.local");
  if (!PAPEIS.includes(dados.papel)) throw new Error(`Papel inválido. Use: ${PAPEIS.join(", ")}`);

  const email = dados.email.trim().toLowerCase();
  const cliente = new pg.Client({ connectionString: url });
  await cliente.connect();
  try {
    const existe = await cliente.query("SELECT 1 FROM autenticacao.usuarios WHERE email = $1", [
      email,
    ]);
    if (existe.rowCount) {
      console.log(`Já existe um usuário com o e-mail ${email}. Nada foi alterado.`);
      return false;
    }
    const id = randomUUID();
    await cliente.query("BEGIN");
    await cliente.query(
      "INSERT INTO autenticacao.usuarios (id, nome, email, email_verificado) VALUES ($1, $2, $3, true)",
      [id, dados.nome, email],
    );
    await cliente.query("INSERT INTO public.perfis (usuario_id, nome, papel) VALUES ($1, $2, $3)", [
      id,
      dados.nome,
      dados.papel,
    ]);
    await cliente.query("COMMIT");
    return true;
  } catch (erro) {
    await cliente.query("ROLLBACK").catch(() => {});
    throw erro;
  } finally {
    await cliente.end();
  }
}

const [comando, ...resto] = process.argv.slice(2);

if (comando === "dados-teste") {
  exigirBancoDeTeste(process.env.BANCO_URL_DONO);
  if (await criarUsuario(USUARIO_TESTE)) {
    console.log(`Usuário de teste criado: ${USUARIO_TESTE.email}.`);
  }
} else if (comando === "criar") {
  const { values } = parseArgs({
    args: resto,
    options: {
      email: { type: "string", default: "dono@sfgestao.local" },
      nome: { type: "string" },
      papel: { type: "string", default: "administrador" },
    },
  });
  if (!values.nome) throw new Error('Uso: npm run usuario:criar -- --nome "Seu Nome"');
  if (await criarUsuario({ email: values.email, nome: values.nome, papel: values.papel })) {
    console.log(`Usuário criado: ${values.nome}`);
  }
} else {
  throw new Error("Comando desconhecido. Use: criar | dados-teste");
}
