# syntax=docker/dockerfile:1

# Sem etapa de build: o Node 26 roda o TypeScript direto (ver docs/adr/0002).
ARG NODE_VERSION=26
ARG PNPM_VERSION=12.23.0
ARG TURBO_VERSION=2.11.13

FROM node:${NODE_VERSION}-alpine AS base
ARG PNPM_VERSION
RUN npm install --global pnpm@${PNPM_VERSION}
WORKDIR /repo

# Recorta o monorepo para só o que o catalog usa. Mudança no web não invalida o cache daqui.
FROM base AS prune
ARG TURBO_VERSION
COPY . .
RUN pnpm dlx turbo@${TURBO_VERSION} prune @feirinha/catalog --docker

FROM base AS install
COPY --from=prune /repo/out/json/ .
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod
COPY --from=prune /repo/out/full/ .

FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=install --chown=node:node /repo .
WORKDIR /app/services/catalog
USER node
EXPOSE 3002
CMD ["node", "src/server.ts"]
