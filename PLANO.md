# SF Gestão — visão do sistema

> Sistema de gestão interno da Assessoria Sales Fuel (MEI). Um lugar só para clientes,
> acompanhamento e dinheiro. Roda só no computador do dono, só o dono usa.
> Atualizado em 05/12/2026. Situação do dia a dia: [ESTADO.md](ESTADO.md).

## 1. O que o sistema resolve

| Dor                                                     | Como o sistema resolve                                      |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| Não saber quem está ativo, pausado, saindo ou começando | Carteira com status, Jornada e histórico de cada mudança    |
| Mensalidades, usuários extras do CRM e serviços avulsos | Catálogo de serviços, contrato por cliente e vendas avulsas |
| Quanto entra, quanto sai, quem está atrasado            | A receber, A pagar e Visão geral com previsão de 6 meses    |
| Cliente novo sem passo a passo                          | Checklists de onboarding e implantação a partir de modelos  |
| Impostos e limite do MEI                                | Minha empresa: CNPJ, DAS do ano e limite de faturamento     |

## 2. Telas (menu)

- **Painel (abre sempre no mês atual):** saúde da carteira (clientes, receita recorrente,
  entradas e saídas, comparadas ao mês anterior), **Precisa de atenção** (cobranças e contas
  atrasadas, tarefas atrasadas, aviso prévio vencido, clientes parados), **Próximos 7 dias** e
  origem dos clientes; filtro por janela (mês, 3, 6, 12 meses ou tudo).
- **Clientes (só empresas que fecharam):** Lista e Jornada (Prestes a começar → Onboarding →
  Implantação → Ativo → Pausado → Aviso prévio; colunas com contagem e soma mensal); Ex-clientes e Excluídos à parte; ficha com
  contrato, vendas avulsas, histórico, contato e checklists; cadastro em janela.
- **Acompanhamento:** Tarefas (tudo o que falta, de todos os clientes, por prazo; marca ali
  mesmo), Clientes (cartões com progresso e próximo passo) e Modelos (itens de cada fase).
- **Financeiro:**
  - Visão geral: entradas, saídas, lucro previsto, em atraso; gráfico dos últimos e próximos
    6 meses; métricas (MRR, ticket médio, churn, permanência, LTV, CAC); custos e limite do MEI.
  - A receber e A pagar: por mês ou ano, pagar (inclusive em partes)/desfazer/editar/cancelar,
    exportar para o Excel;
    despesas fixas e categorias.
  - Serviços: catálogo de planos, adicionais e serviços avulsos (os contratos ficam na ficha do
    cliente: corrigir, mudar de plano, reajustar a partir da próxima mensalidade).
  - Minha empresa: dados do CNPJ (BrasilAPI), DAS e obrigações do MEI.
- **Entrar:** e-mail e senha; "Trocar senha" por atalho na pasta do sistema.

## 3. Regras de negócio principais

- Dados contam a partir de dezembro de 2026. Dinheiro sempre em centavos.
- Cobranças geradas pelo banco a partir dos contratos (mês a mês, respeitando pausa, aviso
  prévio e fim do contrato); pagamento em partes gera "Restante de…" até quitar.
- MRR e métricas sem clientes pausados ou prospectos; pausar é redução, não churn.
- MEI: o DAS é uma despesa fixa (dia 20) em A pagar; **conferir o valor todo janeiro**.

## 4. Identidade visual

- Fonte única de cores, fontes, cantos e sombras: `src/estilos/marca.css`.
- Outfit nos títulos, Inter no texto; logos sempre sem fundo; um destaque azul por tela; degradê
  só em momentos especiais; contraste de texto ≥ 4,5:1.
- Computador e celular: no celular, menu embaixo, listas em cartões, janelas que sobem de baixo
  e puxar para atualizar.

## 5. Tecnologia e segurança

Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, PostgreSQL 18 + Drizzle. Login próprio
(scrypt, sessão no banco), RLS no banco, CSP com nonce, servidor e banco presos ao próprio
computador. Detalhes: [notas/seguranca.md](notas/seguranca.md).

## 6. Ideias para depois (só se o dono pedir)

- Notas fiscais (NFS-e) pelo sistema e imposto por faixa do Simples / fator R.
- Ligação com a Receita (Integra Contador do SERPRO: pago e exige certificado digital).
- Mensagens para os grupos de WhatsApp (feito e removido em 05/12/2026; código no histórico do
  Git, commits 2771e7e a ce8fafb).
- Cobrança automática por Pix/boleto.
- CRM (prospecção e negociação antes de fechar); o status "prospecto" já existe no banco.
