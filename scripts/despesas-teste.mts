/**
 * Despesas FICTÍCIAS (só no banco local, `npm run banco:dados-teste`): ~10 fixas desde 5 meses
 * atrás e algumas únicas. Quase tudo que venceu está pago; uma fica atrasada. Roda uma vez só.
 */
import pg from "pg";

const url = process.env.BANCO_URL_DONO;
if (!url) throw new Error("Falta BANCO_URL_DONO no .env.local");
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname)) {
  throw new Error("Dados de teste só podem ser criados no banco local.");
}

const busca = (...p: (string | null)[]) =>
  p.filter(Boolean).join(" ").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// [descrição, categoria, fornecedor, valor em centavos, dia]
const FIXAS: [string, string, string | null, number, number][] = [
  ["CRM", "Ferramentas e sistemas", "Kommo", 29700, 10],
  ["Google Workspace", "Ferramentas e sistemas", "Google", 14000, 5],
  ["Canva Pro", "Ferramentas e sistemas", "Canva", 3500, 12],
  ["ChatGPT Plus", "Ferramentas e sistemas", "OpenAI", 11000, 18],
  ["Designer freelancer", "Equipe e freelancers", "Ana Souza (fictícia)", 180000, 5],
  ["Gestor de tráfego júnior", "Equipe e freelancers", "Bruno Lima (fictício)", 250000, 5],
  ["Simples Nacional", "Impostos e taxas", "Receita Federal", 120000, 20],
  ["Contabilidade", "Contador e serviços", "Escritório Contábil Exemplo", 45000, 10],
  ["Anúncios da própria assessoria", "Anúncios da assessoria", "Meta", 60000, 25],
  ["Internet", "Escritório e equipamentos", "Operadora Exemplo", 12000, 15],
];

// [descrição, categoria, fornecedor, valor, dias atrás do vencimento]
const UNICAS: [string, string, string | null, number, number][] = [
  ["Monitor 27 polegadas", "Escritório e equipamentos", "Loja Exemplo", 129000, 70],
  ["Curso de tráfego pago", "Outros", "Escola Exemplo", 49700, 35],
  ["Taxa de alvará", "Impostos e taxas", "Prefeitura", 23000, -12],
];

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  const { rows } = await cliente.query(
    "SELECT count(*)::int AS n FROM public.despesas_recorrentes",
  );
  if (rows[0].n > 0) {
    console.log("Já existem despesas no banco. Nada foi alterado.");
  } else {
    await cliente.query("BEGIN");
    const { rows: cats } = await cliente.query("SELECT id, nome FROM public.categorias_despesa");
    const cat = (nome: string) => cats.find((c) => c.nome === nome)!.id as string;
    for (const [descricao, categoria, fornecedor, valor, dia] of FIXAS) {
      await cliente.query(
        `INSERT INTO public.despesas_recorrentes (descricao, categoria_id, fornecedor, valor_centavos, dia_vencimento, inicio, texto_busca)
         VALUES ($1, $2, $3, $4, $5, (date_trunc('month', current_date) - interval '5 month')::date, $6)`,
        [descricao, cat(categoria), fornecedor, valor, dia, busca(descricao, fornecedor)],
      );
    }
    for (const [descricao, categoria, fornecedor, valor, dias] of UNICAS) {
      await cliente.query(
        `INSERT INTO public.despesas (categoria_id, descricao, fornecedor, vencimento, valor_centavos, texto_busca)
         VALUES ($1, $2, $3, current_date - $4::int, $5, $6)`,
        [cat(categoria), descricao, fornecedor, dias, valor, busca(descricao, fornecedor)],
      );
    }
    // Meses anteriores (5 para trás), mesma regra da geração automática; depois atual e próximo.
    await cliente.query(`
      INSERT INTO public.despesas (recorrente_id, categoria_id, descricao, fornecedor, competencia, vencimento, valor_centavos, texto_busca)
      SELECT r.id, r.categoria_id, r.descricao, r.fornecedor, m.mes,
             make_date(extract(year FROM m.mes)::int, extract(month FROM m.mes)::int, r.dia_vencimento),
             r.valor_centavos, r.texto_busca
        FROM public.despesas_recorrentes r
        CROSS JOIN LATERAL generate_series(r.inicio, date_trunc('month', current_date) - interval '1 month', interval '1 month') AS m(mes)
      ON CONFLICT DO NOTHING`);
    await cliente.query("SELECT public.gerar_despesas(current_date)");
    // Pagas: tudo que venceu (no dia ou até 2 dias antes), menos o CRM deste mês (fica atrasado).
    await cliente.query(`
      UPDATE public.despesas d
         SET pago_em = d.vencimento - (abs(hashtext(d.id::text)) % 3),
             valor_pago_centavos = d.valor_centavos,
             forma_pagamento = (ARRAY['pix','pix','boleto','cartao','transferencia'])[1 + abs(hashtext(d.id::text)) % 5]::forma_recebimento
       WHERE d.vencimento < current_date AND d.cancelada_em IS NULL
         AND NOT (d.descricao = 'CRM' AND d.competencia = date_trunc('month', current_date)::date)`);
    await cliente.query("COMMIT");
    const { rows: r } = await cliente.query(`
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE pago_em IS NOT NULL)::int AS pagas,
             count(*) FILTER (WHERE pago_em IS NULL AND cancelada_em IS NULL AND vencimento < current_date)::int AS atrasadas
        FROM public.despesas`);
    console.log(
      `${r[0].total} despesas fictícias (${r[0].pagas} pagas, ${r[0].atrasadas} atrasadas).`,
    );
  }
} catch (erro) {
  await cliente.query("ROLLBACK").catch(() => {});
  throw erro;
} finally {
  await cliente.end();
}
