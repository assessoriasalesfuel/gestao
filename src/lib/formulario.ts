import type { z } from "zod";

/** Resposta das ações de formulário (erro geral, erros por campo, sucesso e o que foi digitado). */
export type EstadoFormulario = {
  erro?: string;
  sucesso?: string;
  campos?: Partial<Record<string, string>>;
  valores?: Record<string, string>;
};

export function errosDosCampos(erro: z.ZodError): Partial<Record<string, string>> {
  const campos: Partial<Record<string, string>> = {};
  for (const problema of erro.issues) {
    const chave = String(problema.path[0] ?? "geral");
    campos[chave] ??= problema.message;
  }
  return campos;
}
