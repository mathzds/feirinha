# 0008: Busca no OpenSearch, alimentada por dual-write proposital

- **Status:** Aceita. O dual-write é temporário e sai na fase 3, substituído por eventos com Outbox.
- **Data:** 2026-11-27

## Contexto

A vitrine precisa de uma busca de verdade:

- texto em português que ignora acento e plural ("cafe" acha "Café", "queijos" acha "queijo");
- tolerância a erro de digitação;
- filtros com contagem (facetas) por categoria, estado e faixa de preço;
- autocomplete no campo de busca.

O MongoDB tem busca por texto, mas não traz analisador de português com redução de raiz, autocomplete por prefixo nem facetas com contagem de forma simples.

A fila de mensagens só chega na fase 3. Até lá não existe um jeito confiável de avisar a busca quando um produto muda.

## Decisão

1. **O índice de busca fica no OpenSearch e pertence ao catalog-service.** O catalog expõe `GET /search` e `GET /search/suggest`. Ninguém mais fala com o OpenSearch: o web chama o catalog, e na fase 4 o BFF também.
2. **Analisadores próprios.** O `pt_text` faz minúsculas, remove palavras vazias, tira acento e reduz a raiz; é usado na relevância. O `pt_folded` só tira acento e é usado no autocomplete (`search_as_you_type`). O mapeamento é `dynamic: strict`.
3. **Facetas disjuntivas.** Os filtros vão no `post_filter`, e cada faceta conta com os filtros das outras, menos o dela. Marcar "Laticínios" não faz as outras categorias sumirem da lista.
4. **Alias com troca atômica.** O nome `products` é um alias. A reindexação monta um índice novo ao lado, troca o alias numa única operação e apaga o antigo, então a busca nunca fica vazia no meio do processo. A escrita usa `require_alias`, para o OpenSearch não criar sozinho um índice com mapeamento adivinhado.
5. **Dual-write proposital.** Ao criar ou alterar um produto, o catalog grava no Mongo e em seguida no OpenSearch. Se o OpenSearch falhar, a escrita responde sucesso, o erro vai para o log e a busca fica desatualizada até a próxima reindexação (`pnpm search:reindex`).
6. **A busca não é dependência crítica.** O `/readyz` do catalog olha só o Mongo. Com o OpenSearch fora, a busca responde 503 e produtos, lookup e checkout continuam funcionando.

## Por que dual-write, sabendo do problema

Não existe transação entre o Mongo e o OpenSearch. Qualquer ordem de escrita deixa uma janela de inconsistência:

- **Mongo primeiro:** se a busca falha, ela fica desatualizada. Foi a escolha.
- **OpenSearch primeiro:** se o Mongo falha, a busca mostra um produto que não existe.
- **Falhar a requisição quando a busca falha:** o Mongo já gravou, o cliente acha que deu erro e tenta de novo.

A correção é o Outbox na fase 3: o evento é gravado na mesma transação do produto e um worker indexa a partir dele, com retry. O dual-write ficou aqui de propósito, para medir o problema antes de resolver:

- **Um teste de integração reproduz a inconsistência.** Com o OpenSearch fora, o produto é criado no Mongo e a API responde 201. Quando a busca volta, o produto não aparece nela, e a reindexação corrige.
- **O incidente simulado virou o postmortem [0001](../incidents/0001-busca-desatualizada-apos-queda-do-opensearch.md),** que criou o `pnpm search:check` para detectar a divergência.

## Alternativas consideradas

- **Busca por texto do MongoDB:** já está no banco, mas não tem analisador de português nem autocomplete. As facetas exigiriam um pipeline de agregação por página.
- **Full-text search do Postgres:** bom para casos simples, mas o catálogo não está no Postgres.
- **Meilisearch ou Typesense:** são mais simples de operar e têm ótimo autocomplete. O OpenSearch é o que a vaga pede e é a base do OpenSearch Dashboards, que entra na fase 5 para os logs.
- **Indexar por eventos já agora:** é o desenho certo, mas depende da fila da fase 3.

## Consequências

- **A busca pode ficar desatualizada.** Isso acontece sempre que o OpenSearch falhar durante uma escrita. O log tem o `productId`, e `pnpm search:reindex` resolve.
- **Escritas feitas durante uma reindexação se perdem.** Elas vão para o índice antigo, que é apagado na troca do alias. Hoje, com 12 produtos, a janela é de milissegundos.
- **Mudar o mapeamento exige reindexar.** O índice novo nasce com a definição atual, então basta rodar o comando.
- **Mais um componente para operar.** O OpenSearch roda numa JVM, aqui limitada a 512 MB. Ele entra no `pnpm infra:up`.
