/**
 * Contratos e vendas avulsas FICTÍCIOS, só no banco local (`npm run banco:dados-teste`).
 * Usa os clientes fictícios e o catálogo real. Sempre gera os mesmos dados.
 */
import pg from "pg";

const url = process.env.BANCO_URL_DONO;
if (!url) throw new Error("Falta BANCO_URL_DONO no .env.local");
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname)) {
  throw new Error("Dados de teste só podem ser criados no banco local.");
}

const somarDias = (iso: string, dias: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + dias * 864e5).toISOString().slice(0, 10);

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  const { rows: existe } = await cliente.query("SELECT count(*)::int AS n FROM public.contratos");
  if (existe[0].n > 0) {
    console.log("Já existem contratos no banco. Nada foi alterado.");
  } else {
    const { rows: serv } = await cliente.query(
      "SELECT id, nome, tipo, preco_centavos FROM public.servicos",
    );
    const porNome = (nome: string) => serv.find((s) => s.nome === nome)!;
    const planos = [porNome("Start"), porNome("Growth"), porNome("Scale")];
    const extra = porNome("Usuário extra no CRM");

    // Clientes que já fecharam (todos menos prospecto), com a data de cancelamento, se houver.
    const { rows: lista } = await cliente.query(`
      SELECT c.id, c.empresa, c.status, c.data_entrada::text AS entrada,
             (SELECT max(h.data)::text FROM public.historico_status h
               WHERE h.cliente_id = c.id AND h.status_novo = 'cancelado') AS cancelado_em
        FROM public.clientes c
       WHERE c.status <> 'prospecto' AND c.excluido_em IS NULL
       ORDER BY c.empresa`);

    await cliente.query("BEGIN");
    let n = 0;
    for (const c of lista) {
      const plano = planos[n % 3]!;
      const desconto = n % 4 === 1 ? 10000 : 0; // R$ 100 de desconto em alguns
      const extras = n % 5 === 0 ? 2 : 0;
      const dia = [5, 10, 15, 20][n % 4];
      const inicio = c.entrada as string;
      const fimFinal = c.cancelado_em ? (c.cancelado_em < inicio ? inicio : c.cancelado_em) : null;
      const inserir = (planoId: string, valor: number, ini: string, fim: string | null) =>
        cliente.query(
          `INSERT INTO public.contratos (cliente_id, plano_id, valor_centavos, dia_vencimento,
             inicio, fim, usuarios_extras, valor_usuario_extra_centavos, investimento_anuncios_centavos)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            c.id,
            planoId,
            valor,
            dia,
            ini,
            fim,
            extras,
            extra.preco_centavos,
            150000 + (n % 4) * 50000,
          ],
        );
      // Alguns fizeram upgrade: começaram no Start e passaram para o plano atual depois de 90 dias.
      const mudanca = somarDias(inicio, 90);
      if (n % 6 === 2 && plano.nome !== "Start" && (!fimFinal || mudanca < fimFinal)) {
        await inserir(planos[0]!.id, planos[0]!.preco_centavos, inicio, somarDias(mudanca, -1));
        await inserir(plano.id, plano.preco_centavos - desconto, mudanca, fimFinal);
      } else {
        await inserir(plano.id, plano.preco_centavos - desconto, inicio, fimFinal);
      }
      n++;
    }

    const vendas = [
      ["Site", 80000, "Site institucional com 5 páginas (fictício)"],
      ["Google Meu Negócio (criação ou atualização)", 30000, "Criação do perfil (fictício)"],
      ["Automação", 150000, "Automação de mensagens (fictício)"],
      ["Site", 50000, "Página única (fictício)"],
    ] as const;
    for (const [i, [nome, valor, obs]] of vendas.entries()) {
      const c = lista[i * 3]!;
      await cliente.query(
        `INSERT INTO public.vendas_avulsas (cliente_id, servico_id, valor_centavos, data, observacao)
         VALUES ($1, $2, $3, $4, $5)`,
        [c.id, porNome(nome).id, valor, somarDias(c.entrada, 20), obs],
      );
    }
    await cliente.query("COMMIT");
    console.log(`${n} clientes com contrato e ${vendas.length} vendas avulsas fictícias criadas.`);
  }
} catch (erro) {
  await cliente.query("ROLLBACK").catch(() => {});
  throw erro;
} finally {
  await cliente.end();
}
