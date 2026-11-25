# 0004: Status 404 real com Cache Components

- **Status:** Aceita
- **Data:** 2026-11-25

## Contexto

Com Cache Components, o Next manda primeiro o shell pré-renderizado da página, e esse envio já fixa o status HTTP em 200. Quando a página descobre depois que o produto ou o pedido não existe e chama `notFound()`, a tela de "não encontrado" aparece, mas o status continua 200. O Next ainda injeta `<meta name="robots" content="noindex">`.

Isso é um _soft 404_. Buscadores tratam como página válida e o monitoramento não enxerga o erro, porque taxa de 404 e alertas por status param de funcionar.

A antiga opção `dynamicParams = false` não existe com Cache Components.

## Decisão

A existência é checada no `src/proxy.ts`, que roda antes da renderização. Se o item não existe, o proxy faz um rewrite para um caminho que não casa com nenhuma rota, com `status: 404`, e o Next renderiza o `app/not-found.tsx` com o status certo.

- **Produto:** consulta o catálogo em memória. Não há I/O.
- **Pedido:**
  - primeiro valida o formato do UUID, e um id malformado vira 404 sem chamar ninguém;
  - depois faz `HEAD /orders/:id` no orders, com timeout de 1 s;
  - só responde 404 quando o orders confirma que o pedido não existe;
  - se o orders estiver fora ou lento, deixa a página seguir e mostrar o erro. Dizer ao cliente que o pedido não existe seria pior.

## Alternativas consideradas

- **Aceitar o soft 404:** é o comportamento padrão e o `noindex` resolve o SEO. Mas o status errado esconde erro do monitoramento, e isso pesa num projeto que quer mostrar operação.
- **Desligar Cache Components:** volta o modelo antigo, em que `notFound()` antes do primeiro Suspense dá 404. Perde-se o shell estático e o streaming nas outras páginas por causa de duas rotas.
- **Buscar o pedido inteiro no proxy e repassar por header:** evita a segunda consulta, mas o proxy não foi feito para buscar conteúdo e o header vira um canal de dados frágil.

## Consequências

- `/produto/inexistente` e `/pedido/inexistente` respondem 404 de verdade, cobertos por testes unitários do proxy e pelo E2E.
- A página de pedido faz duas consultas ao orders: o `HEAD` no proxy e o `GET` na página. As duas são por chave primária e é uma página vista poucas vezes por pedido. Se isso aparecer num perfil de carga (fase 5), o `HEAD` pode ser respondido por cache.
- Toda rota dinâmica nova cujo item pode não existir precisa de uma checagem no proxy. A regra está no `CLAUDE.md`.
- O `HEAD /orders/:id` virou parte do contrato do orders com o web e tem teste de integração.
