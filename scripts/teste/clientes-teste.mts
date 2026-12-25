/**
 * Carteira FICTÍCIA de clientes, só para testes no banco local (`npm run banco:dados-teste`).
 * Nomes, documentos e contatos são inventados. Sempre gera os mesmos 40 clientes.
 */
import pg from "pg";

import { completarCnpj, textoDeBusca } from "../../src/lib/validacao-br.ts";

const url = process.env.BANCO_URL_DONO;
if (!url) throw new Error("Falta BANCO_URL_DONO no .env.local");
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname)) {
  throw new Error("Dados de teste só podem ser criados no banco local.");
}

// Sorteio com semente fixa: os mesmos dados toda vez.
let semente = 20261122;
const sortear = () => {
  semente = (semente * 1103515245 + 12345) % 2147483648;
  return semente / 2147483648;
};
const escolher = <T,>(lista: readonly T[]) => lista[Math.floor(sortear() * lista.length)]!;

const EMPRESAS = [
  "Padaria Pão Bom", "Clínica Sorriso Leve", "Academia Corpo em Forma", "Pet Shop Amigo Fiel",
  "Imobiliária Casa Certa", "Restaurante Sabor da Terra", "Estética Bela Pele", "Autoescola Via Livre",
  "Escola de Idiomas Fala Mais", "Advocacia Lima & Rocha", "Loja Moda Viva", "Ótica Visão Clara",
  "Hamburgueria Brasa", "Studio de Pilates Equilíbrio", "Clínica Vet Patinhas", "Barbearia Navalha de Ouro",
  "Construtora Alicerce", "Doceria Açúcar Mágico", "Farmácia Bem Estar", "Floricultura Jardim Secreto",
  "Pizzaria Forno a Lenha", "Odontologia Sorrir", "Salão Beleza Pura", "Escola Infantil Pequeno Saber",
  "Contabilidade Exata", "Agência de Viagens Rota Sul", "Loja de Móveis Lar Doce", "Laboratório Vida",
  "Consultório Dra. Helena Costa", "Cervejaria Artesanal Lúpulo", "Cafeteria Grão Nobre", "Ateliê Fio de Linha",
  "Clínica de Fisioterapia Movimento", "Loja de Calçados Passo Firme", "Gráfica Impressão Rápida",
  "Oficina Mecânica Motor Forte", "Buffet Festa Feliz", "Nutricionista Ana Paula Reis",
  "Psicologia Mente Leve", "Corretora Seguro Fácil",
] as const; // prettier-ignore

const NOMES = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Felipe", "Gabriela", "Henrique", "Isabela",
  "João", "Larissa", "Marcos", "Natália", "Otávio", "Paula", "Rafael", "Sabrina", "Tiago", "Vanessa", "Wagner"]; // prettier-ignore
const SOBRENOMES = ["Souza", "Lima", "Almeida", "Ferreira", "Costa", "Barbosa", "Ribeiro", "Martins",
  "Carvalho", "Gomes", "Araújo", "Melo", "Cavalcanti", "Nascimento", "Pereira"]; // prettier-ignore
const CIDADES = [["Recife", "PE"], ["Olinda", "PE"], ["Jaboatão dos Guararapes", "PE"], ["Caruaru", "PE"],
  ["João Pessoa", "PB"], ["Maceió", "AL"], ["Natal", "RN"], ["Fortaleza", "CE"], ["Salvador", "BA"],
  ["São Paulo", "SP"]] as const; // prettier-ignore
const SEGMENTOS = ["Saúde", "Estética", "Alimentação", "Educação", "Varejo", "Serviços", "Imobiliário",
  "Pet", "Fitness"]; // prettier-ignore
const ORIGENS = ["indicacao", "indicacao", "anuncio", "anuncio", "organico", "outro"] as const;
const STATUS = ["prospecto", "prestes_a_comecar", "onboarding", "implantacao", "ativo", "ativo",
  "ativo", "ativo", "ativo", "pausado", "aviso_previo", "cancelado"] as const; // prettier-ignore

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");
const apelido = (empresa: string) =>
  semAcento(empresa)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 24);

const clientes = EMPRESAS.map((empresa, i) => {
  const responsavel = `${escolher(NOMES)} ${escolher(SOBRENOMES)}`;
  const [cidade, uf] = escolher(CIDADES);
  const base = String(10_000_000 + i * 7_919_311).slice(0, 8) + "0001";
  const documento = i % 9 === 4 ? null : completarCnpj(base);
  const ddd = uf === "PE" ? "81" : uf === "SP" ? "11" : "83";
  const whatsapp = `${ddd}9${String(81_000_000 + Math.floor(sortear() * 18_999_999))}`;
  const slug = apelido(empresa);
  const mes = 1 + Math.floor(sortear() * 22); // jan/2025 a out/2026
  const dataEntrada = `${2025 + Math.floor((mes - 1) / 12)}-${String(((mes - 1) % 12) + 1).padStart(2, "0")}-${String(1 + Math.floor(sortear() * 27)).padStart(2, "0")}`;
  const segmento = escolher(SEGMENTOS);
  const email = i % 7 === 3 ? null : `contato@${slug}.exemplo.com`;
  const instagram = i % 5 === 2 ? null : slug;
  return {
    empresa,
    documento,
    responsavel,
    whatsapp,
    email,
    cidade,
    uf,
    segmento,
    instagram,
    origem: escolher(ORIGENS),
    dataEntrada,
    status: escolher(STATUS),
    observacoes: i % 6 === 0 ? "Cliente fictício para testes." : null,
    textoBusca: textoDeBusca(
      empresa,
      responsavel,
      documento,
      whatsapp,
      email,
      instagram,
      cidade,
      segmento,
    ), // prettier-ignore,
  };
});

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  const { rows } = await cliente.query("SELECT count(*)::int AS total FROM public.clientes");
  if (rows[0].total > 0) {
    console.log("Já existem clientes no banco. Nada foi alterado.");
  } else {
    await cliente.query("BEGIN");
    // Histórico de exemplo: saídas passam antes por "ativo"; avisos prévios recentes e um vencido.
    const hoje = new Date();
    const diasAtras = (n: number) =>
      new Date(hoje.getTime() - n * 864e5).toISOString().slice(0, 10);
    const MOTIVOS = ["preco", "resultado", "encerrou_negocio", "atendimento"] as const;
    let saidas = 0;
    for (const c of clientes) {
      const saiu = ["pausado", "aviso_previo", "cancelado"].includes(c.status);
      const dataBruta =
        c.status === "aviso_previo"
          ? diasAtras([8, 22, 41][saidas % 3]!)
          : diasAtras(15 + saidas * 9);
      const dataSaida = dataBruta < c.dataEntrada ? c.dataEntrada : dataBruta;
      const fimAviso =
        c.status === "aviso_previo"
          ? new Date(new Date(dataSaida).getTime() + 30 * 864e5).toISOString().slice(0, 10)
          : null;
      const { rows: criado } = await cliente.query(
        `INSERT INTO public.clientes (empresa, documento, responsavel, whatsapp, email, cidade, uf,
           segmento, instagram, origem, data_entrada, status, observacoes, texto_busca, aviso_previo_fim)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
        [c.empresa, c.documento, c.responsavel, c.whatsapp, c.email, c.cidade, c.uf, c.segmento,
          c.instagram, c.origem, c.dataEntrada, c.status, c.observacoes, c.textoBusca, fimAviso], // prettier-ignore
      );
      const id = criado[0].id;
      await cliente.query(
        "INSERT INTO public.historico_status (cliente_id, status_novo, data) VALUES ($1, $2, $3)",
        [id, saiu ? "ativo" : c.status, c.dataEntrada],
      );
      if (saiu) {
        const tipo = c.status === "pausado" ? null : MOTIVOS[saidas % MOTIVOS.length];
        const texto = c.status === "pausado" ? "Pediu para pausar por 2 meses (fictício)." : null;
        await cliente.query(
          `INSERT INTO public.historico_status (cliente_id, status_anterior, status_novo, data, motivo_tipo, motivo)
           VALUES ($1, 'ativo', $2, $3, $4, $5)`,
          [id, c.status, dataSaida, tipo, texto],
        );
        saidas++;
      }
    }
    await cliente.query("COMMIT");
    console.log(`${clientes.length} clientes fictícios criados.`);
  }
} catch (erro) {
  await cliente.query("ROLLBACK").catch(() => {});
  throw erro;
} finally {
  await cliente.end();
}
