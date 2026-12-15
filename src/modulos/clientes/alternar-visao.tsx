import { KanbanIcon, ListIcon } from "lucide-react";

import { Alternador } from "@/componentes/ui/alternador";
import { diasEntre } from "@/lib/formatacao";

/** Botões "Lista | Jornada" de Clientes (mantêm a busca e os filtros). */
export function AlternarVisao({
  atual,
  hrefLista,
  hrefQuadro,
}: {
  atual: "lista" | "quadro";
  hrefLista: string;
  hrefQuadro: string;
}) {
  return (
    <Alternador
      rotulo="Visão"
      opcoes={[
        { texto: "Lista", href: hrefLista, Icone: ListIcon, atual: atual === "lista" },
        { texto: "Jornada", href: hrefQuadro, Icone: KanbanIcon, atual: atual === "quadro" },
      ]}
    />
  );
}

/** Complemento da etiqueta no aviso prévio: "8 dias", "hoje" ou "vencido". */
export function complementoAviso(fim: string | null, hoje: string): string | undefined {
  if (!fim) return undefined;
  const d = diasEntre(hoje, fim);
  return d > 1 ? `${d} dias` : d === 1 ? "1 dia" : d === 0 ? "hoje" : "vencido";
}
