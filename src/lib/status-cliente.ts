/**
 * Ciclo de vida do cliente na assessoria.
 * A ordem aqui é a ordem em que aparecem em listas e no quadro (Kanban).
 */
export const STATUS_CLIENTE = [
  "prospecto",
  "prestes_a_comecar",
  "onboarding",
  "implantacao",
  "ativo",
  "pausado",
  "aviso_previo",
  "cancelado",
] as const;

export type StatusCliente = (typeof STATUS_CLIENTE)[number];

/**
 * Clientes = só empresas que fecharam (05/12/2026). "Prospecto" fica guardado no banco, sem uso,
 * para um CRM no futuro; não aparece em telas, filtros nem cadastro.
 */
export const STATUS_EM_USO = STATUS_CLIENTE.filter(
  (s): s is Exclude<StatusCliente, "prospecto"> => s !== "prospecto",
);

/** Jornada do cliente (colunas do quadro e lista principal): sem prospecto e sem ex-clientes. */
export const STATUS_DA_JORNADA = STATUS_EM_USO.filter((s) => s !== "cancelado");

export const INFO_STATUS_CLIENTE: Record<
  StatusCliente,
  { rotulo: string; descricao: string; cor: string }
> = {
  prospecto: {
    rotulo: "Prospecto",
    descricao: "Em negociação, ainda não fechou.",
    cor: "prospecto",
  },
  prestes_a_comecar: {
    rotulo: "Prestes a começar",
    descricao: "Fechou contrato, ainda não iniciou o onboarding.",
    cor: "prestes",
  },
  onboarding: {
    rotulo: "Onboarding",
    descricao: "Recebendo acessos, briefing e kickoff.",
    cor: "onboarding",
  },
  implantacao: {
    rotulo: "Implantação",
    descricao: "Configurando CRM, campanhas e criativos.",
    cor: "implantacao",
  },
  ativo: {
    rotulo: "Ativo",
    descricao: "Campanhas no ar, em acompanhamento.",
    cor: "ativo",
  },
  pausado: {
    rotulo: "Pausado",
    descricao: "Serviço temporariamente parado.",
    cor: "pausado",
  },
  aviso_previo: {
    rotulo: "Aviso prévio",
    descricao: "Pediu cancelamento; cumprindo os 30 dias.",
    cor: "aviso",
  },
  cancelado: {
    rotulo: "Cancelado",
    descricao: "Contrato encerrado.",
    cor: "cancelado",
  },
};
