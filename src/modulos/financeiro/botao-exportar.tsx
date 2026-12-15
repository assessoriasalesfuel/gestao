import { DownloadIcon } from "lucide-react";

import { Button } from "@/componentes/ui/button";

/** Baixa a planilha do mês (.csv que abre no Excel) — Parte 19. */
export function BotaoExportar({ tipo, mes }: { tipo: "receber" | "pagar"; mes: string }) {
  return (
    <Button asChild variant="outline">
      <a href={`/financeiro/exportar?tipo=${tipo}&mes=${mes}`} download>
        <DownloadIcon aria-hidden />
        Exportar
      </a>
    </Button>
  );
}
