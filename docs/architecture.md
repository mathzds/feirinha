# Arquitetura

## Hoje (fase 1)

```mermaid
flowchart LR
  browser[Navegador] --> web[web · Next.js 16]
  web -- "REST (server-side)" --> orders[orders-service · Fastify + TypeORM]
  orders --> pg[(PostgreSQL)]
  seed[[catalog-seed]] -.-> web
  seed -.-> orders
```

- **web**: as páginas de produto são estáticas, geradas no build. O carrinho fica no navegador (Zustand + localStorage). O checkout é uma Server Action que chama o orders do lado do servidor, então o orders nunca fica exposto ao navegador.
- **orders-service**: recebe `productId` e `quantity`, reprecifica pelo catálogo e grava pedido e itens numa transação. O acesso ao banco é feito com TypeORM, por trás da interface `OrdersRepository` ([ADR 0005](adr/0005-typeorm-como-adaptador-de-banco.md)).

### Fluxo de compra

```mermaid
sequenceDiagram
  actor C as Cliente
  participant W as web (Server Action)
  participant O as orders-service
  participant P as PostgreSQL
  C->>W: Confirmar pedido (nome, e-mail, itens)
  W->>W: valida com zod
  W->>O: POST /orders {customer, items[productId, quantity]}
  O->>O: busca preços no catálogo e calcula o total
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
