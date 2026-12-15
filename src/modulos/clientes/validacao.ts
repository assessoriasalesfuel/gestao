import { z } from "zod";

import { hojeIso } from "@/lib/formatacao";
import { STATUS_EM_USO } from "@/lib/status-cliente";
import {
  documentoValido,
  normalizarInstagram,
  normalizarWhatsapp,
  somenteDigitos,
  UFS,
} from "@/lib/validacao-br";

import { MOTIVOS_SAIDA, ORIGENS_CLIENTE, STATUS_DE_SAIDA } from "./opcoes";

/** Regras do formulário de cliente, conferidas no servidor. Devolve os dados já "limpos". */

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

export const esquemaCliente = z.object({
  empresa: z
    .string()
    .trim()
    .min(1, "Informe o nome da empresa.")
    .max(150, "Use no máximo 150 caracteres."),
  documento: z
    .string()
    .trim()
    .max(20)
    .transform((v) => somenteDigitos(v))
    .refine((v) => v === "" || documentoValido(v), "CNPJ ou CPF inválido. Confira os números.")
    .transform((v) => (v === "" ? null : v)),
  responsavel: z
    .string()
    .trim()
    .min(1, "Informe o nome do responsável.")
    .max(120, "Use no máximo 120 caracteres."),
  whatsapp: z
    .string()
    .trim()
    .max(25)
    .transform((v, ctx) => {
      const numero = normalizarWhatsapp(v);
      if (!numero) {
        ctx.addIssue({
          code: "custom",
          message: v ? "WhatsApp inválido. Use DDD + número." : "Informe o WhatsApp.",
        });
        return z.NEVER;
      }
      return numero;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(320)
    .refine((v) => v === "" || z.email().safeParse(v).success, "E-mail inválido.")
    .transform((v) => (v === "" ? null : v)),
  cidade: textoOpcional(80),
  uf: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || (UFS as readonly string[]).includes(v), "UF inválida."),
  segmento: textoOpcional(60),
  instagram: z
    .string()
    .trim()
    .max(120)
    .transform((v, ctx) => {
      if (v === "") return null;
      const perfil = normalizarInstagram(v);
      if (!perfil) {
        ctx.addIssue({ code: "custom", message: "Instagram inválido. Use @perfil ou o link." });
        return z.NEVER;
      }
      return perfil;
    }),
  origem: z.enum(ORIGENS_CLIENTE, "Escolha a origem."),
  dataEntrada: z.iso.date("Data inválida."),
  status: z.enum(STATUS_EM_USO, "Escolha o status.").optional(),
  observacoes: textoOpcional(2000),
});

export type DadosCliente = z.output<typeof esquemaCliente>;

/** Mudança de status: data até hoje; motivo obrigatório para pausar e para saídas. */
export const esquemaMudarStatus = z
  .object({
    clienteId: z.uuid("Cliente inválido."),
    statusNovo: z.enum(STATUS_EM_USO, "Escolha o novo status."),
    data: z.iso.date("Data inválida."),
    motivoTipo: z
      .string()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.enum(MOTIVOS_SAIDA).nullable()),
    motivo: textoOpcional(500),
  })
  .superRefine((d, ctx) => {
    if (d.data > hojeIso()) {
      ctx.addIssue({ code: "custom", path: ["data"], message: "A data não pode ser no futuro." });
    }
    const saida = (STATUS_DE_SAIDA as readonly string[]).includes(d.statusNovo);
    if (saida && !d.motivoTipo) {
      ctx.addIssue({ code: "custom", path: ["motivoTipo"], message: "Escolha o motivo." });
    }
    const precisaTexto = d.statusNovo === "pausado" || (saida && d.motivoTipo === "outro");
    if (precisaTexto && !d.motivo) {
      ctx.addIssue({ code: "custom", path: ["motivo"], message: "Escreva o motivo." });
    }
  })
  .transform((d) => ({
    ...d,
    // Motivo da lista só vale para saídas.
    motivoTipo: (STATUS_DE_SAIDA as readonly string[]).includes(d.statusNovo) ? d.motivoTipo : null,
  }));
