import { INICIO_DOS_DADOS, somarMeses } from "@/modulos/financeiro/opcoes";

/**
 * Período escolhido nas telas (Parte 29): um ano inteiro ("2027") ou um mês ("2027-03").
 * Fica no endereço como `?mes=2027` ou `?mes=2027-03`. Nada antes de `INICIO_DOS_DADOS`.
 */
export type Periodo = {
  /** O que vai no endereço: "2027" ou "2027-03". */
  valor: string;
  tipo: "ano" | "mes";
  ano: string;
  /** Primeiro e último mês do período ("AAAA-MM"), já sem os meses antes do início. */
  de: string;
  ate: string;
};

const maior = (a: string, b: string) => (a > b ? a : b);

const NOMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export function criarPeriodo(valor: string): Periodo {
  if (/^\d{4}$/.test(valor)) {
    return {
      valor,
      tipo: "ano",
      ano: valor,
      de: maior(`${valor}-01`, INICIO_DOS_DADOS),
      ate: `${valor}-12`,
    };
  }
  return { valor, tipo: "mes", ano: valor.slice(0, 4), de: valor, ate: valor };
}

/** Anos para escolher: do início dos dados até o ano de daqui a 6 meses. */
export function anosDisponiveis(hoje: string): string[] {
  const ultimo = maior(somarMeses(hoje.slice(0, 7), 6), INICIO_DOS_DADOS).slice(0, 4);
  const anos: string[] = [];
  for (let a = Number(INICIO_DOS_DADOS.slice(0, 4)); a <= Number(ultimo); a++) anos.push(String(a));
  return anos;
}

/** Meses que podem ser escolhidos: do início dos dados até 6 meses à frente de hoje. */
export function limitesDeMes(hoje: string) {
  return { min: INICIO_DOS_DADOS, max: maior(somarMeses(hoje.slice(0, 7), 6), INICIO_DOS_DADOS) };
}

/**
 * Lê o período do endereço; se faltar ou for inválido, usa o padrão (ano atual ou mês atual,
 * nunca antes do início).
 */
export function lerPeriodo(
  valor: string | undefined,
  hoje: string,
  padrao: "ano" | "mes",
): Periodo {
  const { min, max } = limitesDeMes(hoje);
  const atual = maior(hoje.slice(0, 7), INICIO_DOS_DADOS);
  if (valor && /^\d{4}$/.test(valor) && anosDisponiveis(hoje).includes(valor)) {
    return criarPeriodo(valor);
  }
  if (valor && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) && valor >= min && valor <= max) {
    return criarPeriodo(valor);
  }
  return criarPeriodo(padrao === "ano" ? atual.slice(0, 4) : atual);
}

/** Curto, para rótulos: "dez" ou "2026". */
export function nomeCurto(p: Periodo): string {
  if (p.tipo === "ano") return p.ano;
  return NOMES[Number(p.valor.slice(5, 7)) - 1]!.slice(0, 3);
}
