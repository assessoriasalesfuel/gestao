import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";

import { banco, comUsuario } from "@/banco/conexao";
import { perfis, usuarios } from "@/banco/esquema";
import { usuarioDaSessao } from "@/lib/sessao";

export type UsuarioLogado = {
  id: string;
  email: string;
  nome: string;
  papel: (typeof perfis.$inferSelect)["papel"];
};

/**
 * Quem está usando o sistema (Parte 28): o usuário da sessão válida, ou null se ninguém entrou.
 * `cache`: dentro do mesmo pedido, consulta uma vez só.
 */
export const obterUsuario = cache(async (): Promise<{ usuario: UsuarioLogado | null }> => {
  const usuarioId = await usuarioDaSessao();
  if (!usuarioId) return { usuario: null };
  const [dono] = await banco
    .select({ id: usuarios.id, email: usuarios.email })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId));
  if (!dono) return { usuario: null };
  const perfil = await comUsuario(dono.id, (tx) =>
    tx.query.perfis.findFirst({ where: eq(perfis.usuarioId, dono.id) }),
  );
  if (!perfil) return { usuario: null };
  return { usuario: { id: dono.id, email: dono.email, nome: perfil.nome, papel: perfil.papel } };
});

/**
 * Usado no começo de toda página, ação e rota: sem sessão válida, vai para a tela Entrar.
 */
export async function exigirUsuario(): Promise<UsuarioLogado> {
  const { usuario } = await obterUsuario();
  if (!usuario) redirect("/entrar");
  return usuario;
}
