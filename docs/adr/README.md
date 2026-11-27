# Architecture Decision Records

Cada decisão estrutural vira um arquivo curto: o contexto, o que foi decidido, as alternativas e o que se ganha e se perde. Uma ADR aceita não é editada. Se a decisão mudar, escreve-se outra que a substitui.

Para criar uma nova, copie o [template.md](template.md) como `NNNN-titulo-curto.md`.

| #                                                     | Decisão                                                   | Status |
| ----------------------------------------------------- | --------------------------------------------------------- | ------ |
| [0001](0001-monorepo-pnpm-turborepo.md)               | Monorepo com pnpm e Turborepo                             | Aceita |
| [0002](0002-typescript-sem-build-nos-servicos.md)     | Serviços rodam TypeScript sem build                       | Aceita |
| [0003](0003-catalogo-estatico-e-preco-no-servidor.md) | Catálogo estático na fase 1 e preço calculado no servidor | Aceita |
| [0004](0004-status-404-com-cache-components.md)       | Status 404 real com Cache Components                      | Aceita |
| [0005](0005-typeorm-como-adaptador-de-banco.md)       | TypeORM como adaptador de banco                           | Aceita |
| [0006](0006-mongodb-no-catalogo.md)                   | MongoDB no catálogo, com o driver nativo                  | Aceita |
| [0007](0007-web-le-o-catalogo-na-requisicao.md)       | O web lê o catálogo na requisição, não no build           | Aceita |
| [0008](0008-busca-no-opensearch-com-dual-write.md)    | Busca no OpenSearch, alimentada por dual-write proposital | Aceita |
| [0009](0009-redis-para-cache-e-idempotencia.md)       | Redis para cache do catálogo e idempotência do checkout   | Aceita |
