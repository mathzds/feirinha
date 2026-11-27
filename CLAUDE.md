# CLAUDE.md

Contexto para agentes de IA trabalhando neste repositório. O propósito do projeto está em `docs/purpose.md`.

## Comandos

- `pnpm lint`, `pnpm typecheck`, `pnpm test`: rodar antes de dar uma tarefa por concluída.
- `pnpm test:integration`: precisa de Docker (Testcontainers).
- `pnpm --filter <pacote> <script>`: roda num pacote só (ex.: `pnpm --filter @feirinha/orders test`).
- Infra local: `pnpm infra:up`, depois `pnpm db:migrate` (orders e catalog) e `pnpm db:seed` (produtos do catalog).

## Convenções

- **Código em inglês, textos de UI e documentação em português.**
- **Serviços Node rodam `.ts` direto no Node 26** (type stripping, ver ADR 0002):
  - imports relativos com extensão `.ts`;
  - só sintaxe apagável: nada de `enum`, `namespace` ou parameter properties em construtores;
  - `import type` para tipos.
- **Pacotes internos exportam o fonte** (`"exports": "./src/index.ts"`). Não existe etapa de build em `packages/`.
- **`packages/` não tem regra de negócio.** Só contratos e infraestrutura.
- **Cada serviço é dono do seu banco.** Para dados de outro serviço, chame a API dele.
- **Serviços Fastify começam por `createService` do `@feirinha/service-kit`.** Ele já traz logs, erros em problem+json, `/healthz`, `/readyz` e request id.
- **Validação de entrada com zod** no schema da rota. Configuração via `loadConfig` com zod, que falha no boot.
- **Erros esperados são `AppError`** (com `code` e status HTTP). Qualquer outro erro vira 500 sem vazar a mensagem.
- **Dinheiro é sempre inteiro em centavos.**
- **Banco via TypeORM (ADR 0005):**
  - entidades com `EntitySchema`, nunca decorators;
  - só o repositório TypeORM e o arquivo de entidades importam `typeorm`, e o serviço depende da interface do repositório;
  - `synchronize` fica sempre desligado;
  - prefira `insert` a `save` quando o registro é novo.
- **MongoDB no catalog via driver nativo (ADR 0006):**
  - só o repositório Mongo importa `mongodb`, e o serviço depende da interface do repositório;
  - atributos por categoria num `discriminatedUnion` do zod, que é a fonte dos tipos;
  - índices em `src/db/indexes.ts`, aplicados pelo `db:migrate`;
  - o seed só insere o que falta, nunca sobrescreve.
- **Migrations do TypeORM em `services/<svc>/src/db/migrations/<timestamp>-<Nome>.ts`:**
  - SQL escrito à mão;
  - registradas na lista do `createDataSource`;
  - rodam pelo `migrate()` (com advisory lock);
  - só para frente: o `down` é só para desenvolvimento local.
- **Testes:**
  - Vitest nos serviços, com `test/unit` e `test/integration` (banco real via Testcontainers, nada de mock de banco);
  - Jest + Testing Library no web, em `apps/web/test/`, numa pasta que espelha o módulo de `src/` (ex.: `test/features/cart/CartView.test.tsx`). Testes importam pelo módulo público (`@/features/cart/CartView`), e o ESLint barra teste dentro de `src/`;
  - Playwright em `tests/e2e`.
- **Next.js 16 com Cache Components.** Leia `apps/web/node_modules/next/dist/docs/` antes de mexer em rotas. Rota dinâmica sem `generateStaticParams` lê `params` dentro de `<Suspense>`.
- **Redis é otimização, nunca dependência (ADR 0009):**
  - use o `createRedis` do service-kit (sem fila offline, timeout curto, queda logada uma vez);
  - todo uso precisa ter caminho sem Redis: cache cai no banco, idempotência segue sem garantia;
  - não entra no `/readyz`;
  - cache de produto é decorador do repositório (`cached-products.repository.ts`): escrita nova precisa invalidar as chaves que afeta.
- **`POST /orders` aceita `Idempotency-Key`.** Novo endpoint que cria algo e pode ser repetido pelo cliente deve seguir o mesmo padrão.
- **Busca no OpenSearch, só pelo catalog (ADR 0008):**
  - o dual-write em `products.service.ts` é proposital; não "corrija" sem o Outbox da fase 3;
  - mudou o mapeamento em `search.index.ts`? Rode `pnpm search:reindex`, que troca o alias sem derrubar a busca;
  - `pnpm search:check` diz se a busca diverge do Mongo (ver `docs/incidents/0001`);
  - a busca não entra no `/readyz`: fora do ar, ela responde 503 e o resto do catalog segue.
- **Dado de outro serviço no web é lido na requisição, nunca no build (ADR 0007):**
  - `connection()` seguido de uma função com `'use cache'` e `cacheLife`;
  - quem chama fica dentro de `<Suspense>`;
  - HTTP puro fica em `lib/*-client.ts` (é o que o proxy usa);
  - em `features/<domínio>/`, `data` faz I/O com cache e `model` guarda regras puras, que componentes e testes podem importar sem levar código de servidor.
- **Rota dinâmica cujo item pode não existir precisa de checagem no `src/proxy.ts`**, senão o `notFound()` sai com status 200 (ADR 0004).
- **No web, cada componente ou módulo é uma pasta** em `features/<domínio>/` ou `components/`:
  - a pasta junta `.tsx` e `.module.css`;
  - o `index.ts` dela é a API pública;
  - de fora, importe a pasta (`@/features/cart/store`), nunca um arquivo de dentro dela;
  - dentro, use `./`; entre pastas, use `@/` e nunca `../`. O ESLint barra os dois desvios.
- **Tipos do web ficam em `apps/web/src/types/<domínio>.ts`** (`catalog`, `cart`, `order`, `checkout`):
  - lá ficam tipos de domínio e contratos de API; props de componente continuam no próprio componente;
  - a pasta só aceita tipos e interfaces, e o ESLint barra código de runtime ali;
  - import sempre com `import type` e direto do módulo (`@/types/order`), sem arquivo barril.

## Decisões

Mudou algo estrutural? Escreva uma ADR em `docs/adr/` usando o `template.md`. Registre também em `docs/ai-usage.md` o que a IA fez e onde ela errou.
