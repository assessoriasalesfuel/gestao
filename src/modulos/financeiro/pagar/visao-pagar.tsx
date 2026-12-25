import { ListChecksIcon, RepeatIcon, TagsIcon } from "lucide-react";

import { Alternador } from "@/componentes/ui/alternador";

/** Botões "Contas | Despesas fixas | Categorias" em Financeiro → A pagar. */
export function VisaoPagar({ atual }: { atual: "contas" | "fixas" | "categorias" }) {
  return (
    <Alternador
      rotulo="Visão"
      opcoes={[
        {
          texto: "Contas",
          href: "/financeiro/pagar",
          Icone: ListChecksIcon,
          atual: atual === "contas",
        },
        {
          texto: "Despesas fixas",
          href: "/financeiro/pagar/fixas",
          Icone: RepeatIcon,
          atual: atual === "fixas",
        },
        {
          texto: "Categorias",
          href: "/financeiro/pagar/categorias",
          Icone: TagsIcon,
          atual: atual === "categorias",
        },
      ]}
    />
  );
}
