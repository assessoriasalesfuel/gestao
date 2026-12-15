"use server";

import { and, eq, sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import { itensChecklist, itensModelo } from "@/banco/esquema";
import { exigirUsuario } from "@/lib/dono";
import { errosDosCampos, type EstadoFormulario } from "@/lib/formulario";
import { hojeIso } from "@/lib/formatacao";
import { podeGravarClientes } from "@/modulos/clientes/opcoes";

import { ehFase, type FaseChecklist } from "./opcoes";
import { esquemaItem, esquemaItemModelo } from "./validacao";

/**
 * Ações de Acompanhamento → Onboarding e Implantação (Parte 10). Nada é apagado: itens do
 * modelo são desativados. Permissão conferida aqui e no banco (RLS).
 */

const SEM_PERMISSAO = "Você não tem permissão para alterar o acompanhamento.";
const CONFIRA = "Confira os campos marcados.";
const ehId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

const lerCampos = (dados: FormData, nomes: string[]) =>
  Object.fromEntries(nomes.map((n) => [n, String(dados.get(n) ?? "")]));

/** Marca (hoje) ou desmarca um item do checklist. */
export async function marcarItem(itemId: string, feito: boolean): Promise<{ erro?: string }> {
  const usuario = await exigirUsuario();
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO };
  if (!ehId(itemId)) return { erro: "Item inválido." };
  const linhas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(itensChecklist)
      .set({
        feitoEm: feito ? hojeIso() : null,
        atualizadoPor: usuario.id,
        atualizadoEm: new Date(),
      })
      .where(eq(itensChecklist.id, itemId))
      .returning({ id: itensChecklist.id }),
  );
  return linhas.length ? {} : { erro: "Item não encontrado. Atualize a página." };
}

/** Muda a data em que foi feito (ou desmarca) e a observação do item. */
export async function salvarItem(_: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, ["itemId", "feitoEm", "observacao"]);
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaItem.safeParse(valores);
  if (!lido.success) return { erro: CONFIRA, campos: errosDosCampos(lido.error), valores };
  const { itemId, feitoEm, observacao } = lido.data;
  const linhas = await comUsuario(usuario.id, (tx) =>
    tx
      .update(itensChecklist)
      .set({ feitoEm, observacao, atualizadoPor: usuario.id, atualizadoEm: new Date() })
      .where(eq(itensChecklist.id, itemId))
      .returning({ id: itensChecklist.id }),
  );
  if (!linhas.length) return { erro: "Item não encontrado. Atualize a página.", valores };
  return { sucesso: "Item salvo." };
}

/** Cria ou altera um item do modelo (vale para os próximos clientes). */
export async function salvarItemModelo(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, ["id", "fase", "titulo", "prazoDias"]);
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO, valores };
  const lido = esquemaItemModelo.safeParse(valores);
  if (!lido.success) return { erro: CONFIRA, campos: errosDosCampos(lido.error), valores };
  const { id, fase, titulo, prazoDias } = lido.data;
  const ok = await comUsuario(usuario.id, async (tx) => {
    if (id) {
      const linhas = await tx
        .update(itensModelo)
        .set({ titulo, prazoDias, atualizadoEm: new Date() })
        .where(and(eq(itensModelo.id, id), eq(itensModelo.fase, fase)))
        .returning({ id: itensModelo.id });
      return linhas.length > 0;
    }
    await tx.insert(itensModelo).values({
      fase,
      titulo,
      prazoDias,
      ordem: sql`(select coalesce(max(ordem), 0) + 1 from itens_modelo where fase = ${fase}::fase_checklist)`,
    });
    return true;
  });
  if (!ok) return { erro: "Item não encontrado. Atualize a página.", valores };
  return { sucesso: id ? "Item alterado." : "Item adicionado ao modelo." };
}

/** Ativa ou desativa um item do modelo. */
export async function alternarItemModelo(id: string, ativo: boolean): Promise<{ erro?: string }> {
  const usuario = await exigirUsuario();
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO };
  if (!ehId(id)) return { erro: "Item inválido." };
  await comUsuario(usuario.id, (tx) =>
    tx.update(itensModelo).set({ ativo, atualizadoEm: new Date() }).where(eq(itensModelo.id, id)),
  );
  return {};
}

/** Exclui um item do modelo. Os checklists já criados guardam cópia dos itens: nada muda neles. */
export async function excluirItemModelo(id: string): Promise<{ erro?: string }> {
  const usuario = await exigirUsuario();
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO };
  if (!ehId(id)) return { erro: "Item inválido." };
  await comUsuario(usuario.id, (tx) => tx.delete(itensModelo).where(eq(itensModelo.id, id)));
  return {};
}

/** Troca o item de lugar com o vizinho de cima ou de baixo (entre os ativos da fase). */
export async function moverItemModelo(
  fase: FaseChecklist,
  id: string,
  direcao: "subir" | "descer",
): Promise<{ erro?: string }> {
  const usuario = await exigirUsuario();
  if (!podeGravarClientes(usuario.papel)) return { erro: SEM_PERMISSAO };
  if (!ehFase(fase) || !ehId(id)) return { erro: "Item inválido." };
  await comUsuario(usuario.id, async (tx) => {
    // Renumera 1, 2, 3… e troca as posições.
    const { rows } = await tx.execute(sql`
      select id from itens_modelo where fase = ${fase}::fase_checklist and ativo
       order by ordem, criado_em for update`);
    const ids = (rows as { id: string }[]).map((r) => r.id);
    const i = ids.indexOf(id);
    const j = direcao === "subir" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    for (const [posicao, idItem] of ids.entries()) {
      await tx
        .update(itensModelo)
        .set({ ordem: posicao + 1, atualizadoEm: new Date() })
        .where(eq(itensModelo.id, idItem));
    }
  });
  return {};
}
