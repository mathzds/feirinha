Minha recomendação é fazer **um projeto principal bem feito** em vez de cinco pequenos. Essa vaga pede alguém que já operou sistema em produção, e isso se mostra com um sistema coerente, com decisões justificadas e problemas reais resolvidos. Um CRUD com cada tecnologia isolada não mostra isso.

Pelo conjunto (BFF, Server-Driven UI, OpenSearch, mensageria), parece uma empresa de e-commerce, marketplace ou delivery. Então eu iria nesse domínio.

## O projeto: um marketplace com catálogo, busca e pedidos

Um mini marketplace (pode ser de produtores locais, livros usados, o que te motivar) com estes componentes:

| Componente | Stack | Por que existe |
|---|---|---|
| **web** | Next.js (App Router), React, TypeScript | Home renderizada via SDUI, busca, carrinho e checkout, com SSR/ISR onde fizer sentido |
| **bff** | Fastify + GraphQL (Mercurius) | Junta os serviços, monta o layout SDUI por contexto (device, usuário, experimento) e usa Redis como cache |
| **catalog-service** | Fastify + **MongoDB** | Produtos têm atributos variáveis por categoria, que é onde um banco de documentos faz sentido |
| **orders-service** | Fastify + **PostgreSQL** | Pedidos e pagamentos precisam de transação e consistência. Usa o *Outbox Pattern* para publicar eventos |
| **search-indexer** | Worker + **OpenSearch** | Consome `ProductUpdated` e indexa. A busca tem facetas, autocomplete e relevância |
| **notification-worker** | Worker | Consome `OrderCreated` e `OrderPaid`, com retry, DLQ e idempotência |
| **mensageria** | RabbitMQ ou Redpanda (Kafka-compatível, mais leve) | Arquitetura orientada a eventos de verdade |
| **Redis** | — | Cache-aside no BFF, rate limiting, chaves de idempotência no checkout e lock de estoque |

## Onde cada requisito da vaga aparece

- **REST e GraphQL**: os serviços expõem REST e o BFF expõe GraphQL. Você consome e produz os dois.
- **Relacional e NoSQL**: Postgres para pedidos e Mongo para catálogo, com uma ADR explicando a escolha. Esse é exatamente o tipo de trade-off que cai em entrevista.
- **Componentização, estado e responsividade**: um design system pequeno, com estado de servidor via TanStack Query ou Apollo e estado local do carrinho com Zustand.
- **Server-Driven UI**: o BFF devolve algo como `{ type: "carousel", props: {...}, children: [...] }` e o front tem um *registry* de componentes que renderiza. Dá para mudar a home sem deploy do front, e isso impressiona.
- **Testes**:
  - Jest e React Testing Library nos componentes, inclusive no renderer SDUI.
  - Testcontainers para integração com Postgres, Mongo e Redis reais.
  - Playwright para o fluxo de compra ponta a ponta no CI.
- **CI/CD**: GitHub Actions com lint, typecheck, testes, build de imagem, push para o GHCR e deploy. O monorepo fica em pnpm com Turborepo.
- **Docker e Kubernetes**: docker-compose para desenvolvimento e k3d ou kind para rodar em K8s com Helm, probes, HPA e ConfigMaps/Secrets.
- **Observabilidade**:
  - OpenTelemetry instrumentando tudo, **propagando o trace context pelos headers das mensagens**, para que um trace atravesse o HTTP e a fila.
  - Sentry no front e no back.
  - Logs estruturados com pino indo para o OpenSearch Dashboards, que é o equivalente open source do Kibana.
  - O Datadog tem trial de 14 dias se quiser mostrar familiaridade.
- **Monitoramento e troubleshooting**: o diferencial está na próxima seção.

## O que vai te diferenciar

1. **Simule incidentes e escreva postmortems.** Injete latência no catalog-service, derrube o consumidor, gere mensagens duplicadas. Depois documente como detectou (alerta, dashboard, trace), a causa raiz e a correção. Um `docs/incidents/` com 2 ou 3 postmortems no README mostra muito mais do que qualquer stack.
2. **Mostre números.** Rode um teste de carga com k6 antes e depois do cache Redis, com p95 e throughput. Faça o mesmo com e sem índice no Postgres.
3. **Escreva ADRs.** Por que Outbox e não dual-write? Por que BFF e não o front chamando os serviços direto? Por que Mongo no catálogo?
4. **Seja honesto sobre o over-engineering.** Diga no README que microserviços ali têm propósito didático e quando você *não* usaria essa arquitetura. Para uma vaga sênior, isso pesa a favor.
5. **Registre o uso de IA.** Mantenha um `CLAUDE.md` ou `.cursorrules` no repo e uma seção curta sobre como usou IA: o que delegou, o que revisou e onde ela errou. A vaga pede isso explicitamente.

## Ordem de execução

Fazer tudo de uma vez costuma travar o projeto. Cada fase abaixo já entrega algo apresentável:

1. **Base**: Next.js, um serviço Fastify com Postgres, testes e CI. Isso já é um portfólio válido.
2. **Dados e busca**: catálogo em Mongo, OpenSearch e cache Redis.
3. **Eventos**: fila, Outbox, workers idempotentes e DLQ.
4. **BFF e SDUI**: GraphQL e home dinâmica.
5. **Produção**: Kubernetes, OpenTelemetry, Sentry, k6 e incidentes simulados.

## Alternativas, se marketplace não te animar

- **Venda de ingressos para eventos**: o problema central é concorrência (lock distribuído com Redis, fila de espera, picos de tráfego). É ótimo para falar de cache e de consistência.
- **Agregador de vagas**: é forte em busca (OpenSearch com relevância e facetas), ingestão via eventos e SDUI para os filtros. É mais fraco em transações.

Se quiser, posso montar o esqueleto do monorepo com docker-compose, a estrutura dos serviços, o pipeline do GitHub Actions e a primeira ADR, para você já começar pela fase 1.