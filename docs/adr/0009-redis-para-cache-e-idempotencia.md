# 0009: Redis para cache do catálogo e idempotência do checkout

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Dois problemas diferentes pedem um armazenamento rápido de chave e valor:

1. **Leitura do catálogo.** Toda página de produto, todo `HEAD` do proxy do web e todo pedido (que pergunta o preço ao catalog) viram consultas ao Mongo. O cache do Next ([ADR 0007](0007-web-le-o-catalogo-na-requisicao.md)) ajuda, mas é por instância do web e não cobre o orders.
2. **Pedido duplicado.** Um clique duplo no "Confirmar pedido", ou um retry de rede, criava dois pedidos. O botão desabilitado reduz o problema, mas não protege contra retry nem contra uma segunda aba.

## Decisão

Redis, usado nos dois casos como **otimização, nunca como dependência**: se ele cair, o sistema continua funcionando sem ele.

### Client comum (`createRedis` no service-kit)

- **Sem fila offline:** sem conexão, o comando falha na hora em vez de esperar.
- **Timeout de 200 ms por comando.**
- **Reconexão automática.**
- **A queda e a volta são logadas uma vez cada,** não a cada requisição.
- **Não entra no `/readyz`.**

### Cache-aside no catalog

- **É um decorador do `ProductsRepository`,** com a mesma interface. O serviço não sabe que o cache existe.
- **Cacheia a leitura por slug** (página de produto e `HEAD` do proxy) e **por id** (lookup do orders).
- **TTL de 5 minutos,** com ±10% de variação para as chaves não expirarem juntas.
- **Guarda também o "não existe" por slug, por 30 segundos.** O proxy consulta qualquer slug digitado na URL; sem isso, cada slug inventado viraria uma consulta ao Mongo.
- **Toda escrita grava no Mongo e depois apaga as chaves afetadas.** Quando o slug muda, o slug antigo também é apagado; por isso o `replace` do repositório passou a devolver o produto de antes.
- **Se um comando do Redis falhar,** a leitura vai ao Mongo e a requisição segue.

### `Idempotency-Key` no `POST /orders`

O desenho segue o rascunho da IETF para o header `Idempotency-Key`:

- **O web gera uma chave por tentativa de compra,** no primeiro envio do formulário. Reenvios da mesma tentativa usam a mesma chave.
- **O orders reserva a chave com `SET NX`,** que é atômico: entre duas requisições simultâneas, só uma reserva. O valor guarda o hash do corpo e, ao terminar, a resposta. A chave dura 24 horas.

| Caso                                        | Resposta                                         |
| ------------------------------------------- | ------------------------------------------------ |
| Mesma chave, mesmo corpo, já terminou       | O mesmo pedido, com `Idempotent-Replayed: true`  |
| Mesma chave, mesmo corpo, ainda processando | 409 `IDEMPOTENCY_IN_PROGRESS`, com `Retry-After` |
| Mesma chave, corpo diferente                | 422 `IDEMPOTENCY_KEY_REUSED`                     |
| O pedido falhou                             | A chave é liberada e a nova tentativa passa      |
| Sem chave                                   | Cada requisição cria um pedido                   |

**Com o Redis fora, o checkout segue sem a garantia (fail-open).** Hoje o pedido só fica pendente e não cobra nada, então um duplicado raro custa menos do que derrubar o checkout. Quando houver cobrança no pedido (fase 3), essa escolha precisa ser revista: fail-closed com 503 passa a ser o mais seguro.

## Alternativas consideradas

- **Cache só no Next:** já existe, mas é por instância, some a cada deploy e não protege o Mongo do tráfego do orders.
- **Cache dentro do serviço, sem decorador:** espalharia lógica de cache pelas regras de negócio.
- **Idempotência por restrição única no Postgres:** uma coluna `idempotency_key UNIQUE` em `orders` seria transacional e sem dependência nova. Não responde "ainda em andamento" nem guarda a resposta para repetir, e a chave ficaria para sempre na tabela.
- **Memcached:** serviria para o cache, mas não tem `SET NX` com expiração tão direto e não aparece na vaga.

## Consequências

- **O catálogo pode servir um dado com até 5 minutos de atraso** se alguém alterar o Mongo por fora da API. Pela API, a invalidação é imediata.
- **Há uma corrida conhecida no cache-aside:** uma leitura que comece antes da escrita pode guardar o valor antigo logo depois da invalidação. O TTL limita o estrago.
- **Não há proteção contra estouro quando uma chave popular expira** (single-flight). Fica para quando o k6 mostrar que isso importa (fase 5).
- **Os testes provam que o cache está no caminho:** alterando o Mongo por fora da API, a leitura ainda vem do cache.
- **Os testes provam também que o `NX` é o que segura a corrida:** sem ele, duas requisições simultâneas criam dois pedidos.
- **O Redis roda sem persistência.** Perder o cache ou as chaves num restart é aceitável: o cache se refaz, e uma chave perdida só reabre a janela de duplicata.
