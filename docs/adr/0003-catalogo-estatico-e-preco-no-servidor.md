# 0003: Catálogo estático na fase 1 e preço calculado no servidor

- **Status:** Aceita. O item 1, catálogo estático, foi substituído pelo catalog-service ([ADR 0006](0006-mongodb-no-catalogo.md) e [ADR 0007](0007-web-le-o-catalogo-na-requisicao.md)). O item 2, preço calculado no servidor, continua valendo.
- **Data:** 2026-11-25

## Contexto

A fase 1 entrega o fluxo de compra (vitrine, carrinho, checkout e confirmação), mas o catalog-service só chega na fase 2. O pedido precisa de produtos com nome e preço.

Existe ainda uma regra que vale em qualquer fase: o cliente não pode definir o preço do que compra. Se o checkout aceitasse o `unitPriceCents` vindo do navegador, bastaria editar o request para comprar qualquer coisa por um centavo.

## Decisão

1. Um pacote temporário, `@feirinha/catalog-seed`, guarda os produtos da fase 1. O web lê dele para montar as páginas, e o orders lê dele através de uma interface `CatalogGateway`.
2. O `POST /orders` recebe **só `productId` e `quantity`**. O orders busca nome e preço no catálogo, calcula o total e grava uma **cópia de nome e preço em cada item do pedido**.

## Alternativas consideradas

- **Antecipar o catalog-service para a fase 1:** junta duas fases e atrasa o primeiro entregável, que é o objetivo das fases.
- **Tabela de produtos no Postgres do orders:** daria ao orders a posse de dados que são do catálogo e criaria uma migração de dados na fase 2.
- **Confiar no preço do carrinho:** é uma falha de segurança, então foi descartada.

## Consequências

- O fluxo ponta a ponta funciona já na fase 1 e é coberto pelo E2E.
- Na fase 2, a troca fica restrita a dois pontos: o `CatalogGateway` do orders ganha uma implementação HTTP, e o `features/catalog/catalog.ts` do web passa a chamar a API. O pacote seed vira o script de seed do Mongo.
- A cópia de preço no item é a modelagem correta de qualquer forma: o preço do produto muda com o tempo, o do pedido fechado não.
- O preço que aparece no carrinho (salvo no navegador) pode ficar desatualizado. A confirmação do pedido mostra sempre o valor calculado pelo servidor.
