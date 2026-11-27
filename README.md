# feirinha

Um mini marketplace de pequenos produtores (queijo, mel, café), feito para praticar e mostrar arquitetura de sistemas em produção: BFF, Server-Driven UI, mensageria, busca e observabilidade.

O plano completo e o motivo de cada peça estão em [docs/purpose.md](docs/purpose.md).

## Status

| Fase             | Entrega                                                     | Status |
| ---------------- | ----------------------------------------------------------- | ------ |
| 1. Base          | Next.js, orders-service com Postgres, testes, CI            | ✅     |
| 2. Dados e busca | catalog-service (Mongo), OpenSearch, cache Redis            | ✅     |
| 3. Eventos       | fila, Outbox, workers idempotentes, DLQ                     | —      |
| 4. BFF e SDUI    | GraphQL e home dinâmica                                     | —      |
| 5. Produção      | Kubernetes, OpenTelemetry, Sentry, k6, incidentes simulados | —      |

## Arquitetura hoje

```mermaid
flowchart LR
  browser[Navegador] --> web[web<br/>Next.js]
  web -- "RSC + cache<br/>REST" --> catalog[catalog-service<br/>Fastify + MongoDB]
  web -- "Server Action<br/>REST" --> orders[orders-service<br/>Fastify + TypeORM]
  orders -- "preço na hora do pedido" --> catalog
  orders --> pg[(PostgreSQL)]
  catalog --> mongo[(MongoDB)]
  catalog -- "busca e autocomplete<br/>(dual-write)" --> os[(OpenSearch)]
  catalog -- cache --> redis[(Redis)]
  orders -- "Idempotency-Key" --> redis
```

O web lê o catálogo na hora da requisição, com cache de alguns minutos ([ADR 0007](docs/adr/0007-web-le-o-catalogo-na-requisicao.md)). O orders pergunta o preço ao catalog na hora do pedido e nunca confia no que vem do navegador. A busca fica no OpenSearch, alimentada por um dual-write proposital que sai na fase 3 ([ADR 0008](docs/adr/0008-busca-no-opensearch-com-dual-write.md)). O Redis guarda o cache do catálogo e as chaves de idempotência do checkout; se ele cair, tudo segue funcionando sem ele ([ADR 0009](docs/adr/0009-redis-para-cache-e-idempotencia.md)). Mais detalhes em [docs/architecture.md](docs/architecture.md).

## Rodando local

Pré-requisitos: Node 26 (`.nvmrc`), pnpm 12 e Docker.

```bash
pnpm install
pnpm infra:up        # Postgres, MongoDB, OpenSearch e Redis via docker compose
pnpm db:migrate      # migrations do orders e índices do catalog
pnpm db:seed         # produtos do catalog (só insere o que falta) e reindexa a busca
pnpm dev             # web em :3000, orders em :3001, catalog em :3002
```

Para subir tudo em container, como em produção:

```bash
docker compose --profile apps up --build
```

## Comandos

| Comando                        | O que faz                                                                                |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `pnpm dev`                     | Sobe todos os apps em modo watch                                                         |
| `pnpm lint` / `pnpm typecheck` | ESLint e TypeScript em todos os pacotes                                                  |
| `pnpm test`                    | Testes unitários (Vitest nos serviços, Jest + RTL no web)                                |
| `pnpm test:integration`        | Integração com Postgres real via Testcontainers (precisa de Docker)                      |
| `pnpm test:e2e`                | Fluxo de compra no Playwright (precisa de Postgres migrado)                              |
| `pnpm build`                   | Build de produção                                                                        |
| `pnpm format`                  | Prettier                                                                                 |
| `pnpm verify`                  | O que o CI roda: formatação, lint, tipos, testes, build e integração (precisa de Docker) |
| `pnpm verify:e2e`              | Sobe a infraestrutura, migra, faz o seed e roda o E2E                                    |
| `pnpm search:reindex`          | Refaz o índice de busca a partir do Mongo, sem derrubar a busca                          |
| `pnpm search:check`            | Compara a busca com o Mongo e sai com erro se houver divergência                         |

O pipeline do GitHub Actions ([ci.yml](.github/workflows/ci.yml)) só roda quando disparado à mão, na aba Actions, para não gastar minutos a cada push. No dia a dia, `pnpm verify` e `pnpm verify:e2e` rodam as mesmas checagens localmente.

## Estrutura

```
apps/          o que o usuário acessa (web; na fase 4, o BFF)
services/      serviços de domínio e workers, nunca expostos direto
packages/      código compartilhado: só contratos e infraestrutura, nunca regra de negócio
tests/e2e/     Playwright
docs/          propósito, arquitetura, ADRs e registro de uso de IA
```

Regras que mantêm isso coerente:

- **Cada serviço é dono do seu banco.** Ninguém lê o Postgres do orders além do orders.
- **`packages/` não tem regra de negócio.** Compartilhar o modelo de domínio acopla os serviços.
- **Erros saem em `application/problem+json`** (RFC 9457) com um `code` estável.
- **`/healthz` não olha dependências e `/readyz` olha.** Liveness e readiness têm papéis diferentes no Kubernetes.
- **Migrations só vão para frente.** Para corrigir, escreve-se outra migration.

## Decisões

As decisões de arquitetura ficam em [docs/adr/](docs/adr/):

- [0001: Monorepo com pnpm e Turborepo](docs/adr/0001-monorepo-pnpm-turborepo.md)
- [0002: Serviços rodam TypeScript sem build](docs/adr/0002-typescript-sem-build-nos-servicos.md)
- [0003: Catálogo estático na fase 1 e preço calculado no servidor](docs/adr/0003-catalogo-estatico-e-preco-no-servidor.md)
- [0004: Status 404 real com Cache Components](docs/adr/0004-status-404-com-cache-components.md)
- [0005: TypeORM como adaptador de banco](docs/adr/0005-typeorm-como-adaptador-de-banco.md)
- [0006: MongoDB no catálogo, com o driver nativo](docs/adr/0006-mongodb-no-catalogo.md)
- [0007: O web lê o catálogo na requisição, não no build](docs/adr/0007-web-le-o-catalogo-na-requisicao.md)
- [0008: Busca no OpenSearch, alimentada por dual-write proposital](docs/adr/0008-busca-no-opensearch-com-dual-write.md)
- [0009: Redis para cache do catálogo e idempotência do checkout](docs/adr/0009-redis-para-cache-e-idempotencia.md)

## Incidentes

Incidentes reais ou simulados de propósito ficam em [docs/incidents/](docs/incidents/), com linha do tempo, causa raiz e ações:

- [0001: Busca desatualizada depois de uma queda do OpenSearch](docs/incidents/0001-busca-desatualizada-apos-queda-do-opensearch.md), sobre o dual-write da ADR 0008

## Sobre o tamanho da arquitetura

Microserviços, fila e BFF aqui têm propósito didático. Um marketplace deste tamanho, com um time pequeno, funcionaria melhor como **um monolito modular**: um deploy, um banco e transações locais em vez de eventos. Eu só partiria para serviços separados com sinais concretos, como times diferentes travando o deploy um do outro, partes do sistema que precisam escalar de forma muito diferente, ou requisitos de disponibilidade isolada (o checkout não pode cair porque a busca caiu).

## Uso de IA

O projeto é desenvolvido com Claude Code. As convenções que o agente segue estão em [CLAUDE.md](CLAUDE.md), e o que foi delegado, revisado e onde a IA errou fica em [docs/ai-usage.md](docs/ai-usage.md).
