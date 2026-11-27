# Arquitetura

## Hoje (fase 2)

```mermaid
flowchart LR
  browser[Navegador] --> web[web · Next.js 16]
  web -- "REST (server-side, com cache)" --> catalog[catalog-service · Fastify + MongoDB]
  web -- "REST (server-side)" --> orders[orders-service · Fastify + TypeORM]
  orders -- "POST /products/lookup" --> catalog
  orders --> pg[(PostgreSQL)]
  catalog --> mongo[(MongoDB)]
  catalog -- "dual-write" --> os[(OpenSearch)]
  catalog -- "cache-aside" --> redis[(Redis)]
  orders -- "Idempotency-Key" --> redis
```

- **web**: o shell das páginas sai pronto do build, e os produtos são lidos do catalog na hora da requisição, com cache de alguns minutos no servidor do Next ([ADR 0007](adr/0007-web-le-o-catalogo-na-requisicao.md)). O carrinho fica no navegador (Zustand + localStorage). O checkout é uma Server Action que chama o orders do lado do servidor, então nenhum serviço fica exposto ao navegador.
- **catalog-service**: produtos no MongoDB, cada categoria com seus próprios atributos ([ADR 0006](adr/0006-mongodb-no-catalogo.md)). Também é dono da busca. Ele expõe `/search` e `/search/suggest` sobre o OpenSearch e grava nos dois bancos a cada escrita. Esse dual-write é proposital e sai na fase 3 ([ADR 0008](adr/0008-busca-no-opensearch-com-dual-write.md)). O autocomplete do web passa por um Route Handler do Next, para o navegador nunca falar direto com o catalog. As leituras por slug e por id passam por um cache no Redis, que é um decorador do repositório ([ADR 0009](adr/0009-redis-para-cache-e-idempotencia.md)).
- **orders-service**: recebe `productId` e `quantity`, busca nome e preço no catalog e grava pedido e itens numa transação. O acesso ao banco é feito com TypeORM, por trás da interface `OrdersRepository` ([ADR 0005](adr/0005-typeorm-como-adaptador-de-banco.md)). O `POST /orders` aceita `Idempotency-Key`: a mesma chave devolve o mesmo pedido, e o web manda uma chave por tentativa de compra ([ADR 0009](adr/0009-redis-para-cache-e-idempotencia.md)).

### Fluxo de compra

```mermaid
sequenceDiagram
  actor C as Cliente
  participant W as web (Server Action)
  participant O as orders-service
  participant K as catalog-service
  participant P as PostgreSQL
  C->>W: Confirmar pedido (nome, e-mail, itens)
  W->>W: valida com zod
  W->>O: POST /orders {customer, items[productId, quantity]}
  O->>K: POST /products/lookup {ids}
  K-->>O: nome e preço de cada produto ativo
  O->>O: calcula o total (catalog fora: 503)
  O->>P: BEGIN · INSERT orders · INSERT order_items · COMMIT
  O-->>W: 201 + pedido
  W-->>C: limpa o carrinho e redireciona para /pedido/:id
```

## Onde vai chegar (fase 5)

```mermaid
flowchart LR
  browser[Navegador] --> web[web · Next.js]
  web -- GraphQL --> bff[bff · Fastify + Mercurius]
  bff -- "cache, rate limiting" --> redis[(Redis)]
  bff -- "REST (produtos e busca)" --> catalog[catalog-service]
  catalog -- cache --> redis
  orders -- idempotência --> redis
  bff -- REST --> orders[orders-service]
  catalog --> mongo[(MongoDB)]
  catalog -- consulta --> os[(OpenSearch)]
  orders --> pg[(PostgreSQL)]
  catalog -- ProductUpdated --> mq{{fila}}
  orders -- "OrderCreated / OrderPaid (Outbox)" --> mq
  mq --> indexer[search-indexer] --> os
  mq --> notif[notification-worker]
```
