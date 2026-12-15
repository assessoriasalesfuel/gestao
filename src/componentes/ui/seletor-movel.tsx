"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/componentes/ui/select";

/**
 * No celular, troca uma fileira de opções que não cabe na tela (abas, etapas) por um seletor
 * único na largura toda, com a opção atual no centro. Só aparece abaixo de 768 px.
 */
export function SeletorMovel({
  rotulo,
  valor,
  opcoes,
  aoEscolher,
}: {
  /** Nome para leitores de tela (ex.: "Seções do Financeiro"). */
  rotulo: string;
  valor: string;
  opcoes: readonly { valor: string; texto: string; extra?: React.ReactNode }[];
  aoEscolher: (valor: string) => void;
}) {
  return (
    <Select value={valor} onValueChange={aoEscolher}>
      <SelectTrigger
        aria-label={rotulo}
        className="relative h-11 w-full justify-center bg-card text-base font-semibold shadow-sm md:hidden [&>svg]:absolute [&>svg]:right-3"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="w-(--radix-select-trigger-width)">
        {opcoes.map((o) => (
          <SelectItem key={o.valor} value={o.valor} className="h-10 text-base">
            <span className="flex items-center gap-2">
              {o.texto}
              {o.extra}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
