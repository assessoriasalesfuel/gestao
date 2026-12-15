"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

/**
 * Mostra um aviso rápido quando a página abre com `?aviso=…` (ex.: depois de salvar) e tira o
 * parâmetro do endereço, para o aviso não voltar ao atualizar.
 */
export function AvisoDaPagina({ mensagens }: { mensagens: Record<string, string> }) {
  const parametros = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const aviso = parametros.get("aviso");

  useEffect(() => {
    if (!aviso) return;
    const mensagem = mensagens[aviso];
    if (mensagem) toast.success(mensagem);
    const p = new URLSearchParams(parametros.toString());
    p.delete("aviso");
    const texto = p.toString();
    router.replace(texto ? `${pathname}?${texto}` : pathname, { scroll: false });
  }, [aviso, mensagens, parametros, pathname, router]);

  return null;
}
