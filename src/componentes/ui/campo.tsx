"use client";

import { useState } from "react";
import { cn } from "cn";

import { digitarReais } from "@/lib/dinheiro";

import { Input } from "./input";
import { Label } from "./label";

/**
 * Moldura de um campo de formulário: rótulo, o controle (input, lista, texto longo) e a
 * mensagem de erro ligada a ele. Use `ariaDoCampo(id, erro)` no controle.
 */
export function Campo({
  id,
  rotulo,
  erro,
  ajuda,
  obrigatorio,
  className,
  children,
}: {
  id: string;
  rotulo: string;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>
        {rotulo}
        {obrigatorio ? (
          <span className="text-negativo-texto" aria-hidden>
            *
          </span>
        ) : null}
      </Label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="text-xs text-negativo-texto">
          {erro}
        </p>
      ) : ajuda ? (
        <p id={`${id}-ajuda`} className="text-xs text-texto-3">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}

/** Atributos de acessibilidade do controle de um `Campo`. */
export function ariaDoCampo(id: string, erro?: string, ajuda?: string) {
  return {
    id,
    "aria-invalid": erro ? true : undefined,
    "aria-describedby": erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined,
  } as const;
}

/** Campo de texto que formata enquanto digita (CNPJ/CPF, WhatsApp…). */
export function InputComMascara({
  formatar,
  defaultValue,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "defaultValue"> & {
  formatar: (valor: string) => string;
  defaultValue?: string;
}) {
  const [valor, setValor] = useState(() => formatar(defaultValue ?? ""));
  return <Input {...props} value={valor} onChange={(e) => setValor(formatar(e.target.value))} />;
}

/** Campo de valor em reais: mostra "R$" e formata enquanto digita ("1.200,50"). */
export function InputReais({
  defaultValue,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "defaultValue" | "type"> & {
  defaultValue?: string;
}) {
  const [valor, setValor] = useState(() => digitarReais(defaultValue ?? ""));
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
      >
        R$
      </span>
      <Input
        {...props}
        inputMode="numeric"
        value={valor}
        onChange={(e) => setValor(digitarReais(e.target.value))}
        className={cn("pl-9 tabular-nums", className)}
      />
    </div>
  );
}
