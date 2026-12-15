/**
 * Busca, filtros, ordem e página ficam no endereço (ex.: /clientes?busca=ana&pagina=2), assim
 * atualizar, voltar ou guardar o link não perde nada. Estas funções leem e montam esses endereços.
 */

export type ParametrosBrutos = Record<string, string | string[] | undefined>;

/** Primeiro valor de um parâmetro, ou undefined. */
export function lerParametro(parametros: ParametrosBrutos, nome: string): string | undefined {
  const valor = parametros[nome];
  const texto = Array.isArray(valor) ? valor[0] : valor;
  return texto && texto.length <= 200 ? texto : undefined;
}

/** Valor só se estiver na lista permitida. */
export function lerOpcao<T extends string>(
  parametros: ParametrosBrutos,
  nome: string,
  opcoes: readonly T[],
): T | undefined {
  const valor = lerParametro(parametros, nome);
  return opcoes.includes(valor as T) ? (valor as T) : undefined;
}

/** Número de página (1, 2, 3…); qualquer coisa estranha vira 1. */
export function lerPagina(parametros: ParametrosBrutos): number {
  const n = Number(lerParametro(parametros, "pagina"));
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}

/** Monta o endereço mantendo os parâmetros atuais e aplicando as mudanças (null/"" apaga). */
export function enderecoCom(
  base: string,
  atuais: Record<string, string | undefined>,
  mudancas: Record<string, string | number | null | undefined>,
): string {
  const p = new URLSearchParams();
  for (const [chave, valor] of Object.entries(atuais)) if (valor) p.set(chave, valor);
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor === null || valor === undefined || valor === "") p.delete(chave);
    else p.set(chave, String(valor));
  }
  const texto = p.toString();
  return texto ? `${base}?${texto}` : base;
}
