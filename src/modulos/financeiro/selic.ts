/**
 * Selic acumulada de cada mês (% ao mês), do Banco Central (série 4390 do SGS, pública, sem
 * cadastro; só leitura, nada do dono é enviado). Usada nos juros do DAS em atraso.
 * Guardada na memória por 12 horas. Sem internet: devolve null e quem chama usa uma estimativa.
 */

const ENDERECO = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.4390/dados";
const VALIDADE_MS = 12 * 60 * 60 * 1000;

let guardada: { em: number; porMes: Map<string, number> } | null = null;

/** "AAAA-MM" → % da Selic no mês (ex.: "2026-11" → 0.97). */
export async function selicMensal(desde: string): Promise<Map<string, number> | null> {
  if (guardada && Date.now() - guardada.em < VALIDADE_MS) return guardada.porMes;
  const [ano, mes] = desde.split("-");
  const inicio = `01/${mes}/${ano}`;
  const hoje = new Date();
  const fim = `${String(hoje.getDate()).padStart(2, "0")}/${String(hoje.getMonth() + 1).padStart(2, "0")}/${hoje.getFullYear()}`;
  try {
    const resposta = await fetch(
      `${ENDERECO}?formato=json&dataInicial=${inicio}&dataFinal=${fim}`,
      { signal: AbortSignal.timeout(4000), cache: "no-store" },
    );
    if (!resposta.ok) return guardada?.porMes ?? null;
    const linhas = (await resposta.json()) as { data: string; valor: string }[];
    const porMes = new Map<string, number>();
    for (const l of linhas) {
      const [, m, a] = l.data.split("/");
      const valor = Number(l.valor);
      if (a && m && Number.isFinite(valor)) porMes.set(`${a}-${m}`, valor);
    }
    guardada = { em: Date.now(), porMes };
    return porMes;
  } catch {
    return guardada?.porMes ?? null;
  }
}
