import type { UsuarioLogado } from "@/lib/dono";
import { INFO_STATUS_CLIENTE, STATUS_DA_JORNADA, STATUS_EM_USO } from "@/lib/status-cliente";

/**
 * Listas e rótulos do módulo de clientes (servem na tela e no servidor).
 * Não importar nada do banco aqui: este arquivo também vai para o navegador.
 */

export const ORIGENS_CLIENTE = ["indicacao", "anuncio", "organico", "outro"] as const;
export type OrigemCliente = (typeof ORIGENS_CLIENTE)[number];

export const ROTULO_ORIGEM: Record<OrigemCliente, string> = {
  indicacao: "Indicação",
  anuncio: "Anúncio",
  organico: "Orgânico",
  outro: "Outro",
};

export const OPCOES_ORIGEM = ORIGENS_CLIENTE.map((valor) => ({
  valor,
  rotulo: ROTULO_ORIGEM[valor],
}));

/** Motivos de saída (aviso prévio e cancelamento), para o relatório de cancelamentos. */
/** Segmentos prontos para escolher (Parte 21; o dono pode mudar a lista). */
export const SEGMENTOS_PADRAO = [
  "Saúde",
  "Estética e beleza",
  "Odontologia",
  "Alimentação",
  "Fitness e academia",
  "Educação",
  "Varejo e lojas",
  "Moda",
  "Imobiliário",
  "Automotivo",
  "Pet",
  "Serviços",
  "Advocacia e contabilidade",
  "Tecnologia",
  "Turismo e eventos",
] as const;

/** Cidades sugeridas ao digitar (além das já usadas nos clientes). */
export const CIDADES_PADRAO = [
  "Recife",
  "Olinda",
  "Jaboatão dos Guararapes",
  "Paulista",
  "Camaragibe",
  "Cabo de Santo Agostinho",
  "Caruaru",
  "Petrolina",
] as const;

export const UF_PADRAO = "PE";

export const MOTIVOS_SAIDA = [
  "preco",
  "resultado",
  "atendimento",
  "encerrou_negocio",
  "internalizou",
  "outro",
] as const;
export type MotivoSaida = (typeof MOTIVOS_SAIDA)[number];

export const ROTULO_MOTIVO_SAIDA: Record<MotivoSaida, string> = {
  preco: "Preço",
  resultado: "Resultado abaixo do esperado",
  atendimento: "Atendimento",
  encerrou_negocio: "Encerrou ou pausou o negócio",
  internalizou: "Levou para dentro da empresa",
  outro: "Outro",
};

export const STATUS_DE_SAIDA = ["aviso_previo", "cancelado"] as const;

/** Duração do aviso prévio. */
export const DIAS_AVISO_PREVIO = 30;

/** Colunas da Jornada (quadro): de "Prestes a começar" até "Aviso prévio". */
export const STATUS_DO_QUADRO = STATUS_DA_JORNADA;

/** Filtro de status da lista; "Ex-cliente" mostra os cancelados (fora da lista principal). */
export const OPCOES_STATUS = STATUS_EM_USO.map((valor) => ({
  valor,
  rotulo: valor === "cancelado" ? "Ex-clientes" : INFO_STATUS_CLIENTE[valor].rotulo,
}));

/** Colunas pelas quais a lista pode ser ordenada ("-" na frente = ordem inversa). */
export const ORDENS = ["empresa", "-empresa", "status", "-status", "entrada", "-entrada"] as const;
export type Ordem = (typeof ORDENS)[number];

export const CLIENTES_POR_PAGINA = 25;

/** Quem pode cadastrar, editar e excluir (a regra de verdade está no banco, RLS). */
export const podeGravarClientes = (papel: UsuarioLogado["papel"]) =>
  papel === "administrador" || papel === "gestor";
