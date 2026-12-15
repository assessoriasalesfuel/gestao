import { z } from "zod";

import { hojeIso } from "@/lib/formatacao";

import { FASES_CHECKLIST } from "./opcoes";

/** Regras dos formulários do acompanhamento, conferidas no servidor. */

export const esquemaItem = z.object({
  itemId: z.uuid("Item inválido."),
  feitoEm: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(
      z.iso
        .date("Data inválida.")
        .refine((d) => d <= hojeIso(), "A data não pode ser no futuro.")
        .nullable(),
    ),
  observacao: z
    .string()
    .trim()
    .max(300, "Use no máximo 300 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

export const esquemaItemModelo = z.object({
  id: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable()),
  fase: z.enum(FASES_CHECKLIST, "Fase inválida."),
  titulo: z.string().trim().min(1, "Informe o item.").max(120, "Use no máximo 120 caracteres."),
  prazoDias: z.coerce
    .number("Informe os dias.")
    .int("Use um número inteiro.")
    .min(0, "Use de 0 a 365 dias.")
    .max(365, "Use de 0 a 365 dias."),
});
