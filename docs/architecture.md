# Arquitetura

## Hoje (fase 2, em andamento)

```mermaid
flowchart LR
  browser[Navegador] --> web[web · Next.js 16]
  web -- "REST (server-side, com cache)" --> catalog[catalog-service · Fastify + MongoDB]
  web -- "REST (server-side)" --> orders[orders-service · Fastify + TypeORM]
  orders -- "POST /products/lookup" --> catalog
  orders --> pg[(PostgreSQL)]
  catalog --> mongo[(MongoDB)]
```

- **web**: o shell das páginas sai pronto do build, e os produtos são lidos do catalog na hora da requisição, com cache de alguns minutos no servidor do Next ([ADR 0007](adr/0007-web-le-o-catalogo-na-requisicao.md)). O carrinho fica no navegador (Zustand + localStorage). O checkout é uma Server Action que chama o orders do lado do servidor, então nenhum serviço fica exposto ao navegador.
- **catalog-service**: produtos no MongoDB, cada categoria com seus próprios atributos ([ADR 0006](adr/0006-mongodb-no-catalogo.md)).
- **orders-service**: recebe `productId` e `quantity`, busca nome e preço no catalog e grava pedido e itens numa transação. O acesso ao banco é feito com TypeORM, por trás da interface `OrdersRepository` ([ADR 0005](adr/0005-typeorm-como-adaptador-de-banco.md)).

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
  bff --> redis[(Redis)]
  bff -- REST --> catalog[catalog-service]
  bff -- REST --> orders[orders-service]
  bff -- busca --> os[(OpenSearch)]
  catalog --> mongo[(MongoDB)]
  orders --> pg[(PostgreSQL)]
  catalog -- ProductUpdated --> mq{{fila}}
  orders -- "OrderCreated / OrderPaid (Outbox)" --> mq
  mq --> indexer[search-indexer] --> os
  mq --> notif[notification-worker]
```
