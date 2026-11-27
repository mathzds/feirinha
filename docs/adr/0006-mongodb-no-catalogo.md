# 0006: MongoDB no catálogo, com o driver nativo

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Cada categoria de produto tem atributos próprios:

- **laticínio:** tipo de leite, se é leite cru, dias de maturação;
- **bebida:** torra e altitude do café, se é alcoólica;
- **padaria:** fermentação natural, tipo de farinha, se é sem glúten.

A lista de categorias vai crescer, e cada uma traz atributos novos.

O catálogo tem outro perfil de acesso que os pedidos. Ele é muito mais lido do que escrito, quase sempre um produto inteiro por vez, e não precisa de transação entre vários registros. Pedidos têm o perfil oposto, e por isso ficaram no Postgres.

## Decisão

1. **O catalog-service guarda os produtos no MongoDB**, um documento por produto, com os atributos da categoria embutidos.
2. **O acesso é pelo driver oficial `mongodb`**, sem ODM, por trás da interface `ProductsRepository`, no mesmo padrão do orders.
3. **A regra de cada categoria fica num schema zod** do tipo `discriminatedUnion` sobre `category`. O mesmo schema valida a API e o seed, e os tipos TypeScript saem dele.
4. **Os índices são criados por um comando separado** (`db:migrate`), que roda como Job antes do deploy, igual às migrations do orders. O `createIndexes` é idempotente.

## Alternativas consideradas

- **Postgres com uma coluna `jsonb` para os atributos:** funcionaria bem. Seria a escolha certa num sistema de verdade deste tamanho, porque evita operar um segundo banco. Aqui o objetivo é mostrar o trade-off entre relacional e documento, e o catálogo é o lugar onde um banco de documentos faz mais sentido.
- **Tabela de atributos chave-valor (EAV):** é flexível, mas toda leitura vira junção e a validação por categoria sai do banco.
- **Uma coluna por atributo:** a tabela ficaria cheia de nulos, e cada categoria nova exigiria migration.
- **TypeORM com MongoDB:** manteria o mesmo ORM do orders, mas o suporte a Mongo é o ponto fraco do TypeORM (sem QueryBuilder e sem relações) e esconderia recursos do driver.
- **Mongoose:** é o ODM mais popular, mas teríamos duas fontes de validação (schema do Mongoose e zod) para a mesma regra.

## Consequências

- **Categoria nova é só um schema zod novo**, sem migration nem coluna nova.
- **A listagem pagina por cursor no `_id` em vez de `skip`**, então o custo não cresce com a página.
- **Busca por texto, facetas e relevância não ficam no Mongo.** Esse é o papel do OpenSearch, na próxima etapa.
- **Sem integridade referencial entre bancos.** O orders guarda o `productId` e uma cópia de nome e preço ([ADR 0003](0003-catalogo-estatico-e-preco-no-servidor.md)), então um produto alterado ou desativado não muda pedidos antigos.
- **A validação acontece só na escrita, pelo zod.** Um documento gravado por fora da API não é checado. Se isso virar risco, dá para adicionar um validador `$jsonSchema` na coleção.
- **O seed só insere o que falta.** Ele roda a cada subida do ambiente e não pode desfazer edições feitas pela API.
- **São dois bancos para operar**, cada um com backup, monitoramento e upgrade próprios. Num time pequeno, isso pesaria contra a decisão.
