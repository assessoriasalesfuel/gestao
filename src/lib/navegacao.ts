import {
  HeartHandshakeIcon,
  LayoutDashboardIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";

import type { UsuarioLogado } from "@/lib/dono";

/**
 * Lista ÚNICA do menu. Mudar nome, ordem, ícone ou endereço é aqui.
 * Opções com várias telas (Acompanhamento, Financeiro) têm abas dentro.
 */

type Papel = UsuarioLogado["papel"];

export type Aba = {
  titulo: string;
  endereco: string;
};

export type ItemMenu = {
  titulo: string;
  endereco: string;
  Icone: LucideIcon;
  /** Quem pode ver (hoje só o dono usa, como administrador). */
  papeis: readonly Papel[];
  /** Nome curto para o menu de baixo do celular (cabe em ¼ da tela). */
  curto?: string;
  abas?: readonly Aba[];
};

export type GrupoMenu = { rotulo?: string; itens: readonly ItemMenu[] };

const TODOS = ["administrador", "gestor", "leitura"] as const;

export const MENU_PRINCIPAL: readonly GrupoMenu[] = [
  {
    itens: [
      {
        titulo: "Painel",
        endereco: "/",
        Icone: LayoutDashboardIcon,
        papeis: TODOS,
      },
      {
        titulo: "Clientes",
        endereco: "/clientes",
        Icone: UsersIcon,
        papeis: TODOS,
      },
      {
        titulo: "Acompanhamento",
        curto: "Acompanhar",
        endereco: "/acompanhamento",
        Icone: HeartHandshakeIcon,
        papeis: TODOS,
        abas: [
          { titulo: "Tarefas", endereco: "/acompanhamento/tarefas" },
          { titulo: "Clientes", endereco: "/acompanhamento/clientes" },
          { titulo: "Modelos", endereco: "/acompanhamento/modelos" },
        ],
      },
      {
        titulo: "Financeiro",
        endereco: "/financeiro",
        Icone: WalletIcon,
        papeis: TODOS,
        abas: [
          { titulo: "Visão geral", endereco: "/financeiro/visao-geral" },
          { titulo: "A receber", endereco: "/financeiro/receber" },
          { titulo: "A pagar", endereco: "/financeiro/pagar" },
          { titulo: "Serviços", endereco: "/financeiro/servicos" },
          { titulo: "Minha empresa", endereco: "/financeiro/empresa" },
        ],
      },
    ],
  },
];

const TODOS_OS_ITENS = MENU_PRINCIPAL.flatMap((g) => g.itens);

/** Item do menu pelo endereço (aceita o endereço de uma aba: devolve o item "pai"). */
export function itemDoMenu(endereco: string): ItemMenu {
  const item = TODOS_OS_ITENS.find(
    (i) => i.endereco === endereco || i.abas?.some((a) => a.endereco === endereco),
  );
  if (!item) throw new Error(`Endereço fora do menu: ${endereco}`);
  return item;
}

/** O item está ativo quando é a página atual ou uma página "dentro" dele (ex.: /clientes/123). */
export function itemAtivo(endereco: string, atual: string): boolean {
  return endereco === "/" ? atual === "/" : atual === endereco || atual.startsWith(`${endereco}/`);
}

export function podeVer(item: ItemMenu, papel: Papel): boolean {
  return item.papeis.includes(papel);
}
