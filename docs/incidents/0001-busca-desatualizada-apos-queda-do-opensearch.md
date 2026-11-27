# 0001: Busca desatualizada depois de uma queda do OpenSearch

- **Data:** 2026-11-27
- **Tipo:** simulado. A queda foi provocada de propósito para medir o efeito do dual-write ([ADR 0008](../adr/0008-busca-no-opensearch-com-dual-write.md)), num ambiente isolado com o catalog em container.
- **Severidade:** média. Nenhum dado foi perdido e nenhuma compra saiu com valor errado, mas a busca mostrou informação errada.
- **Status:** resolvido. A causa raiz tem correção planejada para a fase 3.

## Resumo

O OpenSearch ficou fora do ar por 8 segundos. Nesse intervalo, três alterações no catálogo foram gravadas no MongoDB e não chegaram ao índice de busca. A API respondeu sucesso para todas. Quando o OpenSearch voltou, a busca passou a divergir do catálogo e assim ficaria até alguém reindexar.

## Impacto

| Alteração feita durante a queda        | O que a busca mostrou depois                                                                               |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Preço do mel de R$ 35,00 para R$ 39,90 | O preço antigo, R$ 35,00                                                                                   |
| Produto novo: goiabada cascão          | Nada: buscar "goiabada" não trazia resultado                                                               |
| Rapadura desativada                    | A rapadura continuou nos resultados. A página dela respondia 404, e no web o proxy transforma isso em 404. |

O que **não** aconteceu:

- **Ninguém pagou o preço errado.** O orders pergunta o preço ao catalog na hora do pedido, nunca usa o que a busca mostrou ([ADR 0003](../adr/0003-catalogo-estatico-e-preco-no-servidor.md)).
- **Ninguém comprou a rapadura desativada.** O lookup do catalog ignora produto inativo, e o checkout recusaria com "produto não está mais disponível".

## Linha do tempo (UTC)

| Hora     | Evento                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| 18:04:44 | Ambiente de pé. `search:check`: consistente, 12 produtos conferidos.                                              |
| 18:04:45 | OpenSearch parado.                                                                                                |
| 18:04:45 | `PUT` no mel com o preço novo: **200**.                                                                           |
| 18:04:45 | `POST` da goiabada cascão: **201**.                                                                               |
| 18:04:45 | `PUT` desativando a rapadura: **200**.                                                                            |
| 18:04:45 | O catalog registra três erros `search sync failed`, um por alteração. Nenhum alerta é disparado.                  |
| 18:04:53 | OpenSearch de volta. A busca responde 200, mas com os dados de antes das alterações.                              |
| 18:04:53 | Sintomas confirmados: goiabada ausente, mel a R$ 35,00, rapadura nos resultados.                                  |
| 18:04:54 | `pnpm search:reindex`: 12 produtos num índice novo, alias trocado, índice antigo apagado, sem a busca ficar fora. |
| 18:04:55 | `search:check`: consistente. Goiabada aparece, rapadura some.                                                     |

Numa segunda rodada da mesma simulação, o `search:check` rodou antes da correção e acusou a divergência:

```json
{
  "msg": "search drift detected",
  "drift": 3,
  "checked": 12,
  "missing": ["goiabada-cascao"],
  "stale": ["mel-silvestre"],
  "orphaned": ["rapadura-de-cana"]
}
```

O comando saiu com código 1.

## Detecção

**A detecção foi manual.** Os três erros estavam no log, em nível `error` e com o `productId` e o slug de cada produto:

```json
{
  "level": 50,
  "service": "catalog",
  "err": {
    "type": "SearchUnavailableError",
    "message": "Search is temporarily unavailable: getaddrinfo ENOTFOUND opensearch"
  },
  "productId": "…",
  "slug": "mel-silvestre",
  "msg": "search sync failed: product is out of date in search until the next reindex"
}
```

Mas nada olha esse log. Fora de uma simulação, quem perceberia primeiro seria um cliente ("o produto novo não aparece na busca") ou um produtor ("o preço está errado no site"). Isso poderia levar dias.

O `pnpm search:check`, criado a partir deste incidente, compara o Mongo com o índice e acusa os três tipos de divergência: produto faltando, dado desatualizado e produto que não está mais à venda.

## Causa raiz

O catalog grava cada produto em dois bancos que não compartilham transação: primeiro no MongoDB, depois no OpenSearch. Esse é o dual-write descrito na ADR 0008.

Quando a segunda escrita falha, o erro é logado e descartado:

- não há retry;
- não fica registro de que aquele produto precisa ser reindexado;
- a resposta para quem chamou é de sucesso.

**Fatores que contribuíram:**

- **O OpenSearch não entra no readiness do catalog.** Isso é correto para a disponibilidade: o checkout não pode cair por causa da busca. O efeito colateral é que o catalog continua "saudável" enquanto a busca diverge.
- **Não existe métrica de falhas de sincronização.** Sem número, não há alerta.

## Resolução

Rodar `pnpm search:reindex`, que reconstrói o índice a partir do Mongo e troca o alias numa operação atômica. Levou cerca de 1 segundo para 12 produtos, sem a busca ficar fora.

## O que funcionou

- **As escritas continuaram funcionando** com a busca fora, e o resto do catalog seguiu respondendo.
- **Os dados que importam para dinheiro estavam certos.** Preço e disponibilidade vêm do catalog no checkout, não da busca.
- **O log tinha o suficiente para saber o que reindexar:** o `productId`, o slug e a causa.
- **A reindexação não derruba a busca,** porque troca o alias de uma vez.

## O que não funcionou

- **Nenhum alerta.** A divergência só seria notada por quem usa o site.
- **A recuperação é refazer o índice inteiro, à mão.** Com milhões de produtos, isso deixa de ser trivial.
- **Escritas que chegarem durante a reindexação vão para o índice antigo e se perdem na troca.** É uma janela pequena, mas existe.

## Ações

| #   | Ação                                                                                                                                            | Tipo     | Status                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------- |
| 1   | `pnpm search:check`: compara Mongo e índice e sai com código 1 se houver divergência                                                            | Detecção | ✅ Feito, com teste de integração |
| 2   | Rodar o `search:check` agendado (CronJob) e alertar quando sair com 1                                                                           | Detecção | Fase 5, com Kubernetes            |
| 3   | Contar as falhas de `search sync` como métrica e alertar acima de zero                                                                          | Detecção | Fase 5, com OpenTelemetry         |
| 4   | Trocar o dual-write por Outbox: o evento `ProductUpdated` é gravado na mesma transação do produto, e o `search-indexer` consome com retry e DLQ | Correção | Fase 3                            |
| 5   | Reindexar a partir dos eventos também, para não perder escritas feitas durante a troca do alias                                                 | Correção | Fase 3                            |

## Lições

- **Uma resposta de sucesso não quer dizer que o sistema inteiro está consistente.** Com dual-write, ela só garante a primeira escrita.
- **Tirar uma dependência do readiness preserva a disponibilidade, mas esconde a degradação.** Quem faz essa troca precisa colocar outra forma de enxergar o problema.
- **Separar os dados de exibição (busca) dos dados de decisão (preço e estoque no catalog) limitou o estrago** a uma experiência ruim, sem prejuízo para ninguém.
