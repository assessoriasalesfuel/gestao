/**
 * Trava de segurança: apagar o banco e criar dados de teste só no BANCO DE TESTE (`sf_gestao`).
 * O banco com os dados reais tem outro nome (`sf_gestao_real`) e nunca passa por aqui.
 */
export const NOME_BANCO_TESTE = "sf_gestao";

export function exigirBancoDeTeste(url: string | undefined): void {
  if (!url) throw new Error("Falta BANCO_URL_DONO no .env.local");
  const endereco = new URL(url);
  const nome = decodeURIComponent(endereco.pathname.replace(/^\//, ""));
  if (!["localhost", "127.0.0.1", "::1"].includes(endereco.hostname)) {
    throw new Error("Só pode ser usado no banco deste computador.");
  }
  if (nome !== NOME_BANCO_TESTE || process.env.NODE_ENV === "production") {
    throw new Error(
      `Recusado: o banco "${nome}" não é o banco de teste (${NOME_BANCO_TESTE}). ` +
        "Dados reais nunca são apagados nem misturados com dados de teste.",
    );
  }
}
