@AGENTS.md

# SF Gestão — regras do projeto

Sistema de gestão interno da Assessoria Sales Fuel. O dono **não é programador**: fale em português
do Brasil, em linguagem simples.

## Início de toda conversa (economia)

1. Leia **`docs/ESTADO.md`** (onde estamos) e, se houver, o plano da parte atual em `docs/planos/`. Não explore o projeto
   nem leia o `docs/PLANO.md` inteiro: o mapa abaixo diz onde fica cada coisa.
2. Antes de pesquisar algo (ex.: docs do Next.js), veja se já há uma nota em `docs/notas/`.
3. Descobriu algo com esforço? Registre em uma linha em `docs/notas/` ou no `docs/ESTADO.md`.
4. Módulo novo: siga `docs/notas/receita-modulo.md` e reaproveite as peças genéricas.
5. Saída de comandos sempre resumida (`| tail`); conferência por texto durante a parte; build,
   Lighthouse e capturas de tela só no fechamento.

## Economia de tokens (regra do dono, 27/11/2026 — obrigatória)

Mesma qualidade, bem menos gasto. **Você (Claude) é responsável por lembrar e recomendar**, mesmo
que o dono esqueça:

1. **Mesma conversa, sem pedir conversa nova** (dono, 29/11/2026). O dono não quer abrir outro
   chat. Quando a conversa fica longa, o app resume sozinho; por isso o `docs/ESTADO.md` é a memória
   oficial: ao fechar cada parte, atualize-o (feito, decisões, próximo passo) antes de começar a
   seguinte. Depois de um resumo automático, releia só o `docs/ESTADO.md` e o plano da parte atual.
   Nunca recomende abrir conversa nova nem entregue "prompt para o próximo chat".
2. **Testar por texto, não clicando.** Regras, números e permissões: consultas no banco (`psql`)
   e `fetch`/JavaScript na página. Navegador com cliques só para o que só se vê clicando (ex.:
   janelinha abre preenchida), em lotes. Capturas de tela: no máximo 1–2 por parte, no fim.
3. **Lighthouse só no fechamento**, uma medição por tela nova; repita só se der < 95 (ou se a CPU
   estiver ocupada).
4. **`npm run verificar` 2 vezes por parte:** antes do teste do dono e no fechamento (durante a
   construção, `npx tsc --noEmit` se precisar).
5. **Respostas curtas:** o que foi feito, o que foi testado (poucas linhas), o que o dono decide.
   Sem repetir o que já está no plano. Detalhes só se ele pedir.
6. **Planos de 1 página:** o que entra, o que fica de fora, pergunta de negócio, critérios.
7. **Ler só o necessário:** trechos de arquivo (`offset/limit`, `grep`), não arquivos inteiros;
   nada de reler o que já está na conversa.
8. Recomende ao dono **juntar ajustes numa mensagem** e responder só "aprovo" quando estiver bom.
9. **Ideia grande ou nova (módulo, integração, tela nova) → rascunho de 5 linhas antes de
   construir** (o que entra, como fica, o que custa/arrisca) e esperar "aprovo" ou ajuste do
   dono (05/12/2026: Mensagens foi feita, refeita 3× e removida). Ajustes e correções seguem sem
   esperar.
10. **Ajuste pequeno → fechamento leve:** `npx tsc --noEmit` + uma conferência rápida. Build,
    Lighthouse, commit e atualizar o sistema real **uma vez por lote**, quando o dono disser
    "aprovo" (ou ao fim do lote), não a cada ajuste.
11. **Login de teste sem criar senha:** banco de teste tem senha fixa (`teste@sfgestao.local`,
    `SF_TESTE_SENHA` no `.env.local`; `npm run teste:senha` recria). Nunca no banco real.
12. **Lighthouse com o computador livre:** antes de medir, ver a CPU; se ocupada, pedir ao dono
    para fechar programas pesados ou medir depois, em vez de repetir várias vezes.

## Como trabalhar

- **Por partes, sem esperar aprovação** (dono, 29/11/2026). Para cada parte: plano de 1 página →
  construir → conferir por texto → fechamento (verificar, audit, Lighthouse, `docs/ESTADO.md`, commit)
  → próxima parte, tudo seguido. Perguntas de negócio: escolha a opção mais simples, anote no plano
  e no `docs/ESTADO.md` ("decidido por Claude, dono pode mudar") e siga. Pare e pergunte só para:
  instalar pacote, algo irreversível/fora do computador, ou dúvida que mude muito o sistema. No
  fim, um resumo curto do que testar.
- Perguntas de negócio só na parte em que forem necessárias. Pedidos fora da parte → pendências do
  `docs/ESTADO.md`.
- **Peça permissão antes de instalar qualquer pacote** fora do plano aprovado.
- **Fechamento de parte:** `npm run verificar` sem erro, `npm audit` sem falha alta/crítica,
  Lighthouse ≥ 95 (desempenho e acessibilidade), `docs/ESTADO.md` atualizado (e `docs/PLANO.md` se mudou
  alguma tela), commit no Git.
- Dados fictícios durante a construção; dados reais só depois da parte aprovada.

## Mapa do projeto

| Onde                      | O quê                                                                       |
| ------------------------- | --------------------------------------------------------------------------- |
| `docs/ESTADO.md`          | Situação atual, decisões, pendências                                        |
| `docs/PLANO.md`           | Visão do sistema (para o dono): telas, regras, ideias para depois           |
| `docs/planos/`            | Plano da parte em andamento (apagado ao fechar; resumo no ESTADO)           |
| `docs/notas/`             | Ambiente, banco e login, segurança, servidor, Next.js 16, receita de módulo |
| `copias/`                 | Cópias de segurança do banco (dados reais: fora do Git)                     |
| `atalhos/`                | Atalhos de dois cliques do dono                                             |
| `src/proxy.ts`            | Porteiro: CSP com nonce e exigência de login                                |
| `next.config.ts`          | Demais cabeçalhos de segurança                                              |
| `src/app/`                | Telas (só rotas): `(publico)/entrar` e `(sistema)/…`                        |
| `src/modulos/`            | clientes, acompanhamento, financeiro, painel (consultas, ações, UI)         |
| `src/modulos/financeiro/` | Comum na raiz; `receber/`, `pagar/`, `contratos/` e `empresa/`              |
| `src/componentes/`        | `ui/` (peças), `layout/`, `graficos/`, `marca/` (logo, etiqueta)            |
| `src/estilos/marca.css`   | **Fonte única** de cores, fontes, cantos, sombras e cores de status         |
| `src/lib/`                | Login/sessão, menu (`navegacao.ts`), período, formatação, status            |
| `src/banco/`              | Esquema (Drizzle) e conexão; migrações em `banco/migracoes/`                |
| `scripts/`                | `banco/`, `teste/` (dados fictícios, Lighthouse), `servidor/`, `local/`     |

## Padrões

- **No ar desde 15/12/2026:** o sistema em uso é o do servidor (endereço e detalhes em
  `docs/notas/servidor.md`); o banco real é o de lá. O banco real deste computador é uma cópia parada:
  não lançar nada nele. Construção e testes seguem aqui (porta 3000, banco de teste).
- **Atualizar o sistema real:** commit → `npm run publicar -- "o que mudou"` → o dono clica em
  Implantar no Easypanel. Nunca `git push` da `main` (o GitHub é público; o histórico cita clientes).
- **Só o dono usa** (sem telas de equipe e permissões). Outro serviço on-line só com o aprovo dele.
- **Simples e sem invenção:** só o que for útil; menu com poucas opções (abas dentro de
  Acompanhamento e Financeiro, lista única em `src/lib/navegacao.ts`).
- **Computador e celular** (celular desde 14/12/2026): mudanças de celular sempre com `max-md:`
  (abaixo de 768 px) para não alterar o computador; conferir os dois tamanhos.
- **Logos sempre sem fundo**; colorido em fundo claro, branco em fundo escuro/azul; nunca esticar.
- Sem cores soltas no código: crie o token em `marca.css`. Um destaque azul por tela; degradê só em
  momentos especiais (login, número principal, botão "Entrar").
- Texto colorido com contraste ≥ 4,5:1 (`positivo-texto`/`negativo-texto` para texto).
- Nomes de pastas, componentes, variáveis e textos em português.
- Segredos só em `.env.local` (fora do Git).
