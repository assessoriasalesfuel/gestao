# SF Gestão

Sistema de gestão interno da **Assessoria Sales Fuel**: clientes, acompanhamento (onboarding e
implantação) e financeiro. Fica no ar num servidor próprio, com login, e só o dono usa.

## Como usar

- **Abrir:** pelo endereço do sistema, no computador ou no celular. O `Abrir SF Gestão.cmd` agora abre o
  sistema no ar (a cópia antiga deste computador só com `npm run usar`). Antes de 22/12, abria a
  cópia antiga deste computador (parada em 15/12/2026): não lançar nada nela.
- **Esqueceu a senha:** pedir ajuda ao Claude (o `Trocar senha do SF Gestão.cmd` só vale para a
  cópia deste computador).

## Comandos (desenvolvimento)

| Comando                | O que faz                                                          |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run dev`          | Versão de construção, com dados de teste (porta 3000)              |
| `npm run verificar`    | Confere tipos, qualidade e formatação do código                    |
| `npm run banco:gerar`  | Cria a migração do banco a partir de `src/banco/esquema.ts`        |
| `npm run banco:migrar` | Aplica as migrações no banco de teste                              |
| `npm run banco:zerar`  | Recria o banco de teste com dados fictícios (só aceita o de teste) |
| `npm run publicar`     | Envia a versão limpa ao GitHub (depois, Implantar no Easypanel)    |
| `npm run banco:copia`  | Cópia de segurança do banco deste computador                       |

## Pastas

```
banco/migracoes/      mudanças do banco, em ordem
notas/                anotações técnicas (ambiente, banco e login, segurança, Next.js)
public/marca/         logos sem fundo
scripts/              abrir o sistema, trocar senha, cópia, dados de teste, Lighthouse
src/app/              telas: (publico)/entrar e (sistema)/…
src/banco/            esquema e conexão do banco
src/componentes/      peças visuais (ui, layout, gráficos, marca)
src/estilos/          cores, fontes e formas da marca (marca.css é a fonte única)
src/lib/              regras gerais (login, sessão, menu, período, formatação)
src/modulos/          clientes, acompanhamento, financeiro e painel
src/proxy.ts          porteiro: política de segurança e exigência de login
```

## Tecnologia

Next.js 16 · React 19 · TypeScript rigoroso · Tailwind CSS 4 · shadcn/ui (Radix) ·
PostgreSQL 18 + Drizzle · ESLint · Prettier. Versões travadas no `package.json`.

Documentos: [ESTADO.md](ESTADO.md) (situação atual) · [PLANO.md](PLANO.md) (visão do sistema) ·
[notas/seguranca.md](notas/seguranca.md).
