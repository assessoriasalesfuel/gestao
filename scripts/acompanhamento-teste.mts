/**
 * Checklists FICTÍCIOS (só no banco local, `npm run banco:dados-teste`): clientes que já estão em
 * onboarding ou implantação ganham o checklist da fase (início dentro do prazo da fase), com
 * parte dos itens feitos; um ou outro fica atrasado. Quem está em implantação também ganha o de
 * onboarding completo. Roda uma vez só (não repete checklists que já existem).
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
  await cliente.query("begin");
  const { rows } = await cliente.query<{ id: string; status: "onboarding" | "implantacao" }>(
    `select c.id, c.status::text as status from clientes c
      where c.excluido_em is null and c.status in ('onboarding', 'implantacao')
        and not exists (select 1 from checklists k where k.cliente_id = c.id and k.fase::text = c.status::text)
      order by c.empresa`,
  );
  let n = 0;
  for (const [i, c] of rows.entries()) {
    // Onboarding: 1 a 6 dias atrás; implantação: 2 a 19 dias atrás (prazos de 7 e 21 dias).
    const diasAtras = c.status === "onboarding" ? 1 + ((i * 2) % 6) : 2 + ((i * 5) % 18);
    if (c.status === "implantacao") {
      const { rows: on } = await cliente.query<{ id: string }>(
        "select public.criar_checklist($1, 'onboarding', current_date - $2::int) as id",
        [c.id, diasAtras + 8],
      );
      await cliente.query(
        "update itens_checklist set feito_em = least(prazo, current_date) where checklist_id = $1",
        [on[0]!.id],
      );
    }
    const { rows: k } = await cliente.query<{ id: string }>(
      "select public.criar_checklist($1, $2::fase_checklist, current_date - $3::int) as id",
      [c.id, c.status, diasAtras],
    );
    // Itens com prazo já passado ficam feitos, menos o último deles em clientes alternados
    // (esse fica atrasado).
    await cliente.query(
      `update itens_checklist set feito_em = prazo - 1
        where checklist_id = $1 and prazo < current_date
          and ($2 or ordem < (select max(ordem) from itens_checklist
                               where checklist_id = $1 and prazo < current_date))`,
      [k[0]!.id, i % 2 === 0],
    );
    n++;
  }
  await cliente.query("commit");
  console.log(`Checklists fictícios: ${n} clientes.`);
} catch (erro) {
  await cliente.query("rollback");
  throw erro;
} finally {
  await cliente.end();
}
