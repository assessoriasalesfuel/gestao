import { MenuLateral } from "@/componentes/layout/menu-lateral";
import { BarraTopoMovel, MenuInferior, PuxarParaAtualizar } from "@/componentes/layout/menu-movel";
import { exigirUsuario } from "@/lib/dono";

/**
 * Moldura de todas as páginas depois do login: menu lateral parado à esquerda e a área de
 * conteúdo à direita, que rola sozinha só quando o conteúdo não cabe. No celular (< 768 px):
 * barra no topo, menu fixo embaixo e "puxar para atualizar".
 * (Cada página também confere o login: a moldura não é recarregada a cada troca de página.)
 */
export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>
      <MenuLateral papel={usuario.papel} />
      <main
        id="conteudo"
        className="relative flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]"
      >
        <BarraTopoMovel />
        {children}
      </main>
      <MenuInferior papel={usuario.papel} />
      <PuxarParaAtualizar alvo="conteudo" />
    </div>
  );
}
