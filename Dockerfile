# SF Gestão no servidor (Easypanel). Constrói o sistema e, ao ligar, atualiza o banco
# (migrações) e abre o site na porta 3000. Senhas e endereços do banco vêm das variáveis de
# ambiente configuradas no Easypanel (nunca deste arquivo).
FROM node:26-slim

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY . .
# Na construção não há banco: o endereço falso só permite montar as telas (nada conecta).
RUN BANCO_URL_APP=postgres://construcao@localhost/construcao npm run build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "node node_modules/drizzle-kit/bin.cjs migrate && exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000"]
