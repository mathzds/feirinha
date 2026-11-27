# 0007: O web lê o catálogo na requisição, não no build

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Com o catalog-service no ar, o web deixou de ter os produtos dentro do código ([ADR 0003](0003-catalogo-estatico-e-preco-no-servidor.md)) e passou a buscá-los por HTTP.

O jeito mais rápido de servir uma vitrine em Next.js é gerar as páginas no build, com `generateStaticParams` buscando a lista de produtos. Mas isso faz o `next build` depender do catalog estar no ar e com dados. Quebraria o build da imagem Docker, que não tem acesso a outros serviços, e o job de E2E do CI, que builda o web antes de subir o catalog. A imagem também ficaria com os dados do momento do build embutidos, e a mesma imagem não poderia ir para outro ambiente.

## Decisão

**O web nunca lê o catálogo no build.** Os dados de produto são buscados na requisição e guardados em cache no servidor do Next:

- **As funções de `features/catalog/data` chamam `connection()` e depois uma função com `'use cache'` e `cacheLife('minutes')`.** O `connection()` tira a leitura do prerender. O cache serve as próximas requisições por alguns minutos sem ir ao catalog.
- **Quem lê o catálogo fica dentro de `<Suspense>`.** O que não depende de dado sai pronto do build e chega na hora: cabeçalho, título da vitrine, link de volta. A grade e os detalhes do produto chegam por streaming.
- **O HTTP puro fica em `lib/catalog-client.ts`, sem cache.** O proxy usa esse client para responder 404 de produto inexistente com um `HEAD` ([ADR 0004](0004-status-404-com-cache-components.md)).
- **Regras puras de apresentação ficam em `features/catalog/model`.** Rótulo de categoria e conversão para item de carrinho não precisam de I/O e podem ser usadas em qualquer lugar.

## Alternativas consideradas

- **Gerar as páginas no build com `generateStaticParams`:** daria o melhor tempo de resposta, mas cria a dependência de build descrita acima.
- **Buscar no build com fallback para uma lista vazia:** o build passaria, mas a vitrine sairia vazia sem ninguém perceber.
- **Sem cache, toda requisição indo ao catalog:** é o mais simples e sempre atual, mas o catalog passaria a receber todo o tráfego da vitrine.
- **`'use cache: remote'`, com cache compartilhado entre instâncias:** faz sentido com várias réplicas do web. Ainda não é necessário, e o Redis entra antes no catalog.

## Consequências

- **O build não depende de nenhum serviço.** A mesma imagem do web serve qualquer ambiente, e o E2E roda sem ordenar a subida dos serviços.
- **A vitrine aguenta uma queda curta do catalog.** Testado com o catalog desligado: a home continuou mostrando os produtos do cache, e o checkout respondeu 503 com uma mensagem clara.
- **Com o cache frio e o catalog fora, a página cai no `error.tsx`,** com um botão para tentar de novo. O HTTP continua 200, porque o erro acontece depois do início do streaming.
- **O preço exibido pode ficar até cerca de um minuto atrasado** em relação ao catalog. O valor cobrado continua vindo do orders, que pergunta ao catalog na hora do pedido.
- **O cache é por instância e fica em memória.** Cada réplica nova do web começa com o cache vazio. Com várias réplicas, vale avaliar o `'use cache: remote'`.
- **A primeira visita a cada página depois de um deploy vai ao catalog**, porque não há HTML de produto pronto.
