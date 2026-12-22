"use server";

import { and, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";

import { comUsuario } from "@/banco/conexao";
import {
  categoriasDespesa,
  clientes,
  cobrancas,
  configuracao,
  contratos,
  despesas,
  despesasRecorrentes,
  servicos,
  vendasAvulsas,
} from "@/banco/esquema";
import { lerReais } from "@/lib/dinheiro";
import { exigirUsuario } from "@/lib/dono";
import { errosDosCampos, type EstadoFormulario } from "@/lib/formulario";
import { hojeIso, somarDias } from "@/lib/formatacao";
import { textoDeBusca } from "@/lib/validacao-br";

import { INICIO_DOS_DADOS, podeFinanceiro } from "./opcoes";
import { esquemaCancelarVenda, esquemaContrato, esquemaServico, esquemaVenda } from "./validacao";

/**
 * Ações do financeiro. Devolvem `{ sucesso }` (a janelinha fecha e a tela atualiza) ou os erros.
 * O banco confere de novo que só o administrador grava (RLS).
 */

const maiorMes = (a: string, b: string) => (a > b ? a : b);

const SEM_PERMISSAO = "Só o administrador pode alterar o financeiro.";

const lerCampos = (dados: FormData, nomes: string[]) =>
  Object.fromEntries(nomes.map((n) => [n, String(dados.get(n) ?? "")]));

const erroUnico = (erro: unknown, indice: string) => {
  const causa = ((erro as { cause?: unknown })?.cause ?? erro) as {
    code?: string;
    constraint?: string;
  };
  return causa.code === "23505" && causa.constraint === indice;
};

export async function salvarServico(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, ["id", "nome", "tipo", "preco", "aPartirDe", "ativo"]);
  if (!podeFinanceiro(usuario.papel)) return { erro: SEM_PERMISSAO, valores };

  const lido = esquemaServico.safeParse(valores);
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const { id, nome, tipo, preco, aPartirDe, ativo } = lido.data;
  const campos = {
    nome,
    tipo,
    precoCentavos: preco,
    aPartirDe: preco === null ? false : aPartirDe,
    ativo,
    atualizadoEm: new Date(),
  };

  try {
    await comUsuario(usuario.id, async (tx) => {
      if (id) await tx.update(servicos).set(campos).where(eq(servicos.id, id));
      else await tx.insert(servicos).values(campos);
    });
  } catch (erro) {
    if (erroUnico(erro, "servicos_nome_unico")) {
      return { campos: { nome: "Já existe um serviço com este nome." }, valores };
    }
    throw erro;
  }
  return { sucesso: id ? "Serviço atualizado." : "Serviço cadastrado." };
}

/**
 * Cria o contrato ou muda o plano. Mudança: o contrato atual termina na véspera do novo início e
 * um novo começa (fica o histórico). Mesma data de início = correção do contrato atual.
 */
export async function salvarContrato(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, [
    "clienteId", "planoId", "valor", "diaVencimento", "inicio", "usuariosExtras",
    "valorUsuarioExtra", "investimentoAnuncios", "observacoes", "modo",
  ]); // prettier-ignore
  if (!podeFinanceiro(usuario.papel)) return { erro: SEM_PERMISSAO, valores };

  const lido = esquemaContrato.safeParse(valores);
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const d = lido.data;
  const campos = {
    planoId: d.planoId,
    valorCentavos: d.valor,
    diaVencimento: d.diaVencimento,
    inicio: d.inicio,
    usuariosExtras: d.usuariosExtras,
    valorUsuarioExtraCentavos: d.valorUsuarioExtra,
    investimentoAnunciosCentavos: d.investimentoAnuncios,
    observacoes: d.observacoes,
  };

  const resultado = await comUsuario(usuario.id, async (tx) => {
    const [cliente] = await tx
      .select({ status: clientes.status, dataEntrada: clientes.dataEntrada })
      .from(clientes)
      .where(and(eq(clientes.id, d.clienteId), isNull(clientes.excluidoEm)));
    if (!cliente) return { erro: "Cliente não encontrado." };
    if (cliente.status === "cancelado") {
      return { erro: "Cliente cancelado não pode ter contrato ativo. Mude o status antes." };
    }
    // Parte 27: evita ano digitado errado (ex.: 2017 no lugar de 2027).
    if (d.inicio < cliente.dataEntrada) {
      const entrada = cliente.dataEntrada.split("-").reverse().join("/");
      return {
        campos: {
          inicio: `O início não pode ser antes da entrada do cliente (${entrada}). Confira o ano.`,
        },
      };
    }
    if (d.inicio > somarDias(hojeIso(), 730)) {
      return { campos: { inicio: "Início muito distante (mais de 2 anos). Confira o ano." } };
    }
    const [plano] = await tx
      .select({ tipo: servicos.tipo, ativo: servicos.ativo })
      .from(servicos)
      .where(eq(servicos.id, d.planoId));
    if (!plano || plano.tipo !== "plano" || !plano.ativo) {
      return { campos: { planoId: "Escolha um plano mensal ativo." } };
    }

    const [atual] = await tx
      .select({ id: contratos.id, inicio: contratos.inicio })
      .from(contratos)
      .where(and(eq(contratos.clienteId, d.clienteId), isNull(contratos.fim)))
      .for("update");

    // Corrigir (escolhido na janela, ou mesma data de início): o contrato atual muda no lugar,
    // sem histórico. Mudar a data só é possível se nenhuma cobrança dele foi paga.
    const corrigir = atual && (valores.modo !== "mudar" || d.inicio === atual.inicio);
    if (atual && corrigir) {
      const mudouInicio = d.inicio !== atual.inicio;
      if (mudouInicio) {
        const [pagas] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(cobrancas)
          .where(and(eq(cobrancas.contratoId, atual.id), isNotNull(cobrancas.pagoEm)));
        if ((pagas?.total ?? 0) > 0) {
          return {
            campos: {
              inicio:
                'Este contrato já tem pagamento. Para mudar a data, escolha "Mudar de plano".',
            },
          };
        }
      }
      await tx
        .update(contratos)
        .set({ ...campos, atualizadoEm: new Date() })
        .where(eq(contratos.id, atual.id));
      if (mudouInicio) {
        // Meses antes do novo início deixam de existir: cancela as cobranças (em aberto) deles.
        await tx.execute(sql`
          update cobrancas set cancelada_em = now(), motivo_cancelamento = 'Contrato corrigido',
                 atualizado_por = ${usuario.id}, atualizado_em = now()
           where contrato_id = ${atual.id} and pago_em is null and cancelada_em is null
             and competencia < date_trunc('month', ${d.inicio}::date)::date`);
        // Corrigiu de volta para antes: as cobranças canceladas pela correção voltam a valer.
        await tx.execute(sql`
          update cobrancas set cancelada_em = null, motivo_cancelamento = null,
                 atualizado_por = ${usuario.id}, atualizado_em = now()
           where contrato_id = ${atual.id} and pago_em is null
             and motivo_cancelamento = 'Contrato corrigido'
             and competencia >= date_trunc('month', ${d.inicio}::date)::date`);
      }
      // As cobranças desse contrato ainda em aberto passam a usar o valor e o dia novos: todas
      // (se a data mudou, não há nada pago) ou só as que vencem de hoje em diante.
      await tx.execute(sql`
        update cobrancas x
           set valor_centavos = k.valor_centavos + k.usuarios_extras * k.valor_usuario_extra_centavos,
               vencimento = greatest(make_date(extract(year from x.competencia)::int,
                 extract(month from x.competencia)::int, k.dia_vencimento), k.inicio),
               atualizado_por = ${usuario.id}, atualizado_em = now()
          from contratos k
         where x.contrato_id = k.id and k.id = ${atual.id}
           and x.pago_em is null and x.cancelada_em is null
           and (${mudouInicio} or x.vencimento >= ${hojeIso()}::date)`);
      await tx.execute(sql`select public.gerar_cobrancas(${hojeIso()}::date)`);
      return null;
    }
    if (atual) {
      if (d.inicio < atual.inicio) {
        return {
          campos: { inicio: "A mudança precisa ser depois do início do contrato atual." },
        };
      }
      await tx
        .update(contratos)
        .set({ fim: somarDias(d.inicio, -1), atualizadoEm: new Date() })
        .where(eq(contratos.id, atual.id));
    }
    await tx.insert(contratos).values({ ...campos, clienteId: d.clienteId, criadoPor: usuario.id });
    return null;
  });

  if (resultado) {
    return { erro: resultado.erro ?? "Confira os campos marcados.", ...resultado, valores };
  }
  return { sucesso: "Contrato salvo." };
}

export async function registrarVenda(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, [
    "clienteId",
    "servicoId",
    "valor",
    "parcelas",
    "data",
    "observacao",
  ]);
  if (!podeFinanceiro(usuario.papel)) return { erro: SEM_PERMISSAO, valores };

  const lido = esquemaVenda.safeParse(valores);
  if (!lido.success) {
    return { erro: "Confira os campos marcados.", campos: errosDosCampos(lido.error), valores };
  }
  const d = lido.data;

  const resultado = await comUsuario(usuario.id, async (tx) => {
    const [servico] = await tx
      .select({ tipo: servicos.tipo, ativo: servicos.ativo })
      .from(servicos)
      .where(eq(servicos.id, d.servicoId));
    if (!servico || servico.tipo !== "avulso" || !servico.ativo) {
      return { campos: { servicoId: "Escolha um serviço de pagamento único ativo." } };
    }
    const [cliente] = await tx
      .select({ id: clientes.id })
      .from(clientes)
      .where(and(eq(clientes.id, d.clienteId), isNull(clientes.excluidoEm)));
    if (!cliente) return { erro: "Cliente não encontrado." };
    await tx.insert(vendasAvulsas).values({
      clienteId: d.clienteId,
      servicoId: d.servicoId,
      valorCentavos: d.valor,
      parcelas: d.parcelas,
      data: d.data,
      observacao: d.observacao,
      criadoPor: usuario.id,
    });
    return null;
  });

  if (resultado) return { erro: "Confira os campos marcados.", ...resultado, valores };
  return { sucesso: "Venda registrada." };
}

export async function cancelarVenda(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, ["vendaId", "motivo"]);
  if (!podeFinanceiro(usuario.papel)) return { erro: SEM_PERMISSAO, valores };

  const lido = esquemaCancelarVenda.safeParse(valores);
  if (!lido.success) return { campos: errosDosCampos(lido.error), valores };

  await comUsuario(usuario.id, (tx) =>
    tx
      .update(vendasAvulsas)
      .set({ canceladaEm: new Date(), motivoCancelamento: lido.data.motivo })
      .where(and(eq(vendasAvulsas.id, lido.data.vendaId), isNull(vendasAvulsas.canceladaEm))),
  );
  return { sucesso: "Venda cancelada." };
}

/**
 * Impostos da Visão geral (Partes 24 e 25): regime MEI (DAS fixo + limite anual) ou Simples
 * Nacional (alíquota de 0 a 50% sobre o que entra).
 */
export async function salvarImpostos(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, ["regime", "aliquota", "das", "limite"]);
  if (!podeFinanceiro(usuario.papel)) return { erro: SEM_PERMISSAO, valores };
  const regime = valores.regime === "simples" ? "simples" : "mei";
  const campos: Record<string, string> = {};
  const set: Partial<typeof configuracao.$inferInsert> = { regimeImpostos: regime };

  if (regime === "simples") {
    const texto = (valores.aliquota ?? "").trim();
    const numero = Number(texto.replace("%", "").replace(",", "."));
    if (texto === "" || !Number.isFinite(numero) || numero < 0 || numero > 50) {
      campos.aliquota = "Use um número de 0 a 50 (ex.: 6 ou 6,5).";
    } else set.aliquotaImpostos = Math.round(numero * 100) / 100;
  } else {
    const das = lerReais(valores.das);
    const limite = lerReais(valores.limite);
    if (das === null || das < 0) campos.das = "Informe o valor do DAS (ex.: 86,05).";
    else set.dasMeiCentavos = das;
    if (limite === null || limite <= 0) campos.limite = "Informe o limite do ano (ex.: 81.000,00).";
    else set.limiteMeiCentavos = limite;
  }
  if (Object.keys(campos).length) return { campos, valores };

  await comUsuario(usuario.id, async (tx) => {
    const [config] = await tx
      .insert(configuracao)
      .values({ id: 1, ...set })
      .onConflictDoUpdate({ target: configuracao.id, set: { ...set, atualizadoEm: new Date() } })
      .returning();
    await sincronizarDas(tx, config!, usuario.id);
  });
  return { sucesso: "Impostos salvos." };
}

type Transacao = Parameters<Parameters<typeof comUsuario>[1]>[0];

/**
 * Parte 26: no MEI, mantém a despesa fixa "DAS do MEI" (A pagar, dia 20) com o valor certo e
 * corrige as contas do DAS ainda em aberto. Fora do MEI, o DAS para depois deste mês.
 */
async function sincronizarDas(
  tx: Transacao,
  config: typeof configuracao.$inferSelect,
  usuarioId: string,
) {
  const hoje = hojeIso();
  const mesAtual = `${hoje.slice(0, 7)}-01`;
  // O DAS entra em A pagar a partir do mês atual, mas nunca antes do início dos dados.
  const primeiroMes = `${maiorMes(hoje.slice(0, 7), INICIO_DOS_DADOS)}-01`;
  if (config.regimeImpostos !== "mei") {
    if (config.dasRecorrenteId) {
      await tx
        .update(despesasRecorrentes)
        .set({ ultimoMes: mesAtual, atualizadoPor: usuarioId, atualizadoEm: new Date() })
        .where(eq(despesasRecorrentes.id, config.dasRecorrenteId));
    }
    return;
  }
  if (config.dasRecorrenteId) {
    await tx
      .update(despesasRecorrentes)
      .set({
        valorCentavos: config.dasMeiCentavos,
        ultimoMes: null,
        atualizadoPor: usuarioId,
        atualizadoEm: new Date(),
      })
      .where(eq(despesasRecorrentes.id, config.dasRecorrenteId));
    await tx
      .update(despesas)
      .set({ valorCentavos: config.dasMeiCentavos, atualizadoEm: new Date() })
      .where(
        and(
          eq(despesas.recorrenteId, config.dasRecorrenteId),
          isNull(despesas.pagoEm),
          isNull(despesas.canceladaEm),
          gte(despesas.vencimento, hoje),
        ),
      );
    return;
  }
  let [categoria] = await tx
    .select({ id: categoriasDespesa.id })
    .from(categoriasDespesa)
    .where(sql`lower(${categoriasDespesa.nome}) = lower('Impostos e taxas')`);
  if (!categoria) {
    [categoria] = await tx
      .insert(categoriasDespesa)
      .values({ nome: "Impostos e taxas" })
      .returning({ id: categoriasDespesa.id });
  }
  const [recorrente] = await tx
    .insert(despesasRecorrentes)
    .values({
      descricao: "DAS do MEI",
      categoriaId: categoria!.id,
      fornecedor: "Receita Federal",
      valorCentavos: config.dasMeiCentavos,
      diaVencimento: 20,
      inicio: primeiroMes,
      observacao: "Criada pelo sistema (Minha empresa). O valor muda no lápis dos impostos.",
      textoBusca: textoDeBusca("DAS do MEI", "Receita Federal"),
      criadoPor: usuarioId,
    })
    .returning({ id: despesasRecorrentes.id });
  await tx
    .update(configuracao)
    .set({ dasRecorrenteId: recorrente!.id })
    .where(eq(configuracao.id, 1));
}

/**
 * Reajuste (Parte 30): novo valor do plano a partir de uma mensalidade ("AAAA-MM"). O contrato
 * atual termina no fim do mês anterior e um novo começa no mês escolhido (mesmo plano, dia e
 * extras); as mensalidades em aberto desse mês em diante passam para o contrato novo, com o
 * valor novo. Se o mês escolhido é o primeiro do contrato, só troca o valor.
 */
export async function reajustarContrato(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, ["clienteId", "valor", "aPartirDe"]);
  if (!podeFinanceiro(usuario.papel)) return { erro: SEM_PERMISSAO, valores };
  const valor = lerReais(valores.valor);
  const mes = valores.aPartirDe ?? "";
  const campos: Record<string, string> = {};
  if (valor === null || valor <= 0) campos.valor = "Informe o novo valor do plano.";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) campos.aPartirDe = "Escolha a mensalidade.";
  if (Object.keys(campos).length) return { campos, valores };
  const inicioNovo = `${mes}-01`;

  const resultado = await comUsuario(usuario.id, async (tx) => {
    const [atual] = await tx
      .select()
      .from(contratos)
      .where(and(eq(contratos.clienteId, valores.clienteId!), isNull(contratos.fim)))
      .for("update");
    if (!atual) return { erro: "Este cliente não tem contrato ativo." };
    if (mes < atual.inicio.slice(0, 7)) {
      return { campos: { aPartirDe: "O reajuste não pode ser antes do início do contrato." } };
    }
    if (valor === atual.valorCentavos) {
      return { campos: { valor: "O valor é igual ao atual." } };
    }
    const [paga] = await tx
      .select({ competencia: cobrancas.competencia })
      .from(cobrancas)
      .where(
        and(
          eq(cobrancas.contratoId, atual.id),
          isNotNull(cobrancas.pagoEm),
          gte(cobrancas.competencia, inicioNovo),
        ),
      )
      .limit(1);
    if (paga) {
      return {
        campos: { aPartirDe: "Essa mensalidade já foi paga. Escolha uma depois dela." },
      };
    }

    let contratoId = atual.id;
    if (mes === atual.inicio.slice(0, 7)) {
      await tx
        .update(contratos)
        .set({ valorCentavos: valor!, atualizadoEm: new Date() })
        .where(eq(contratos.id, atual.id));
    } else {
      await tx
        .update(contratos)
        .set({ fim: somarDias(inicioNovo, -1), atualizadoEm: new Date() })
        .where(eq(contratos.id, atual.id));
      const [novo] = await tx
        .insert(contratos)
        .values({
          clienteId: atual.clienteId,
          planoId: atual.planoId,
          valorCentavos: valor!,
          diaVencimento: atual.diaVencimento,
          inicio: inicioNovo,
          usuariosExtras: atual.usuariosExtras,
          valorUsuarioExtraCentavos: atual.valorUsuarioExtraCentavos,
          investimentoAnunciosCentavos: atual.investimentoAnunciosCentavos,
          observacoes: atual.observacoes,
          criadoPor: usuario.id,
        })
        .returning({ id: contratos.id });
      contratoId = novo!.id;
    }
    // Mensalidades em aberto do mês escolhido em diante: contrato novo e valor novo.
    await tx.execute(sql`
      update cobrancas
         set contrato_id = ${contratoId},
             valor_centavos = ${valor! + atual.usuariosExtras * atual.valorUsuarioExtraCentavos}::int,
             atualizado_por = ${usuario.id}, atualizado_em = now()
       where contrato_id = ${atual.id} and pago_em is null and cancelada_em is null
         and competencia >= ${inicioNovo}::date`);
    await tx.execute(sql`select public.gerar_cobrancas(${hojeIso()}::date)`);
    return null;
  });

  if (resultado)
    return { erro: resultado.erro ?? "Confira os campos marcados.", ...resultado, valores };
  return { sucesso: "Reajuste salvo." };
}

/** Multa e juros por atraso (Minha empresa): percentuais de 0 a 20. */
export async function salvarEncargos(
  _: EstadoFormulario,
  dados: FormData,
): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(dados, ["multa", "juros"]);
  if (!podeFinanceiro(usuario.papel)) return { erro: SEM_PERMISSAO, valores };
  const ler = (texto: string | undefined) => {
    const t = (texto ?? "").trim();
    const n = Number(t.replace("%", "").replace(",", "."));
    return t !== "" && Number.isFinite(n) && n >= 0 && n <= 20 ? Math.round(n * 100) / 100 : null;
  };
  const multa = ler(valores.multa);
  const juros = ler(valores.juros);
  const campos: Record<string, string> = {};
  if (multa === null) campos.multa = "Use um número de 0 a 20 (ex.: 2).";
  if (juros === null) campos.juros = "Use um número de 0 a 20 (ex.: 1).";
  if (multa === null || juros === null) return { campos, valores };
  const set = { multaAtraso: multa, jurosMes: juros };
  await comUsuario(usuario.id, (tx) =>
    tx
      .insert(configuracao)
      .values({ id: 1, ...set })
      .onConflictDoUpdate({ target: configuracao.id, set: { ...set, atualizadoEm: new Date() } }),
  );
  return { sucesso: "Multa e juros salvos." };
}
