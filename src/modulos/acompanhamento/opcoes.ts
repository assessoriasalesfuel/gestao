/** Listas do Acompanhamento (vão para o navegador: não importar nada do banco aqui). */

export const FASES_CHECKLIST = ["onboarding", "implantacao"] as const;
export type FaseChecklist = (typeof FASES_CHECKLIST)[number];

export const INFO_FASE: Record<
  FaseChecklist,
  { rotulo: string; endereco: string; emFase: string; proximo: "implantacao" | "ativo" }
> = {
  onboarding: {
    rotulo: "Onboarding",
    endereco: "/acompanhamento/onboarding",
    emFase: "Em onboarding",
    proximo: "implantacao",
  },
  implantacao: {
    rotulo: "Implantação",
    endereco: "/acompanhamento/implantacao",
    emFase: "Em implantação",
    proximo: "ativo",
  },
};

export const ehFase = (valor: string): valor is FaseChecklist =>
  (FASES_CHECKLIST as readonly string[]).includes(valor);
