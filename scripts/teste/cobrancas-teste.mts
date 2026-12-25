/**
 * Cobranças FICTÍCIAS dos últimos meses (só no banco local, `npm run banco:dados-teste`).
 * Usa os contratos de teste: a maioria paga em dia, algumas atrasadas. Roda uma vez só.
 */
import pg from "pg";

const url = process.env.BANCO_URL_DONO;
if (!url) throw new Error("Falta BANCO_URL_DONO no .env.local");
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname)) {
  throw new Error("Dados de teste só podem ser criados no banco local.");
}

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  const { rows } = await cliente.query(
    "SELECT count(*)::int AS n FROM public.cobrancas WHERE pago_em IS NOT NULL",
  );
  if (rows[0].n > 0) {
    console.log("Já existem cobranças pagas no banco. Nada foi alterado.");
  } else {
    await cliente.query("BEGIN");
    // Meses anteriores (até 5 para trás), mesma regra da geração automática.
    await cliente.query(`
      INSERT INTO public.cobrancas (cliente_id, origem, contrato_id, descricao, competencia, vencimento, valor_centavos)
      SELECT DISTINCT ON (k.cliente_id, m.mes)
             k.cliente_id, 'contrato', k.id,
             s.nome || CASE WHEN k.usuarios_extras > 0 THEN ' + ' || k.usuarios_extras || ' usuários extras' ELSE '' END
               || ' · ' || to_char(m.mes, 'MM/YYYY'),
             m.mes,
             greatest(make_date(extract(year FROM m.mes)::int, extract(month FROM m.mes)::int, k.dia_vencimento), k.inicio),
             k.valor_centavos + k.usuarios_extras * k.valor_usuario_extra_centavos
        FROM public.contratos k
        JOIN public.servicos s ON s.id = k.plano_id
        CROSS JOIN LATERAL (
          SELECT generate_series(
                   greatest(date_trunc('month', k.inicio), date_trunc('month', current_date) - interval '5 month'),
                   date_trunc('month', current_date) - interval '1 month', interval '1 month')::date AS mes
        ) m
       WHERE k.fim IS NULL
          OR greatest(make_date(extract(year FROM m.mes)::int, extract(month FROM m.mes)::int, k.dia_vencimento), k.inicio) <= k.fim
       ORDER BY k.cliente_id, m.mes, k.inicio DESC
      ON CONFLICT DO NOTHING`);
    // Mês atual e próximo + vendas (a regra normal).
    await cliente.query("SELECT public.gerar_cobrancas(current_date)");
    // Pagas: tudo que venceu, menos ~1 em 6 clientes (ficam atrasados). Pagamento até 3 dias depois.
    await cliente.query(`
      UPDATE public.cobrancas x
         SET pago_em = least(x.vencimento + (abs(hashtext(x.id::text)) % 4), current_date),
             valor_pago_centavos = x.valor_centavos,
             forma_recebimento = (ARRAY['pix','pix','pix','boleto','transferencia','cartao'])[1 + abs(hashtext(x.id::text)) % 6]::forma_recebimento
       WHERE x.vencimento < current_date AND x.cancelada_em IS NULL
`);
    // Deixa em aberto (atrasadas) as cobranças vencidas nos últimos 40 dias de 4 clientes.
    await cliente.query(`
      UPDATE public.cobrancas x
         SET pago_em = NULL, valor_pago_centavos = NULL, forma_recebimento = NULL
       WHERE x.vencimento >= current_date - 40 AND x.vencimento < current_date
         AND x.cliente_id IN (
           SELECT k.cliente_id FROM public.contratos k JOIN public.clientes c ON c.id = k.cliente_id
            WHERE k.fim IS NULL AND c.status IN ('ativo', 'aviso_previo')
            ORDER BY c.empresa LIMIT 4)`);
    await cliente.query("COMMIT");
    const { rows: r } = await cliente.query(`
      SELECT count(*) FILTER (WHERE pago_em IS NOT NULL)::int AS pagas,
             count(*) FILTER (WHERE pago_em IS NULL AND cancelada_em IS NULL AND vencimento < current_date)::int AS atrasadas,
             count(*)::int AS total
        FROM public.cobrancas`);
    console.log(
      `${r[0].total} cobranças fictícias (${r[0].pagas} pagas, ${r[0].atrasadas} atrasadas).`,
    );
  }
} catch (erro) {
  await cliente.query("ROLLBACK").catch(() => {});
  throw erro;
} finally {
  await cliente.end();
}
