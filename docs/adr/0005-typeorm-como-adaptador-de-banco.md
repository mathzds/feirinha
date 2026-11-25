# 0005: TypeORM como adaptador de banco

- **Status:** Aceita
- **Data:** 2026-11-25

## Contexto

O orders falava com o Postgres pelo driver `pg`, com SQL escrito à mão, um helper de transação e um executor de migrations próprio. Isso funciona, mas cada serviço novo (o catalog na fase 2, por exemplo) teria que repetir essa infraestrutura. Também faltava um mapeamento declarado entre tabela e objeto.

Há uma restrição: os serviços rodam TypeScript direto no Node, sem build ([ADR 0002](0002-typescript-sem-build-nos-servicos.md)). O jeito mais comum de usar TypeORM, com decorators (`@Entity`, `@Column`) e `emitDecoratorMetadata`, depende de transformação pelo compilador e não roda assim.

## Decisão

O orders usa **TypeORM** como adaptador de banco, nestes termos:

- **Entidades com `EntitySchema`, sem decorators.** O mapeamento é um objeto comum, compatível com o Node sem build.
- **O TypeORM fica atrás de uma porta.** O serviço de pedidos depende da interface `OrdersRepository`. Só `typeorm-orders.repository.ts` e `orders.entities.ts` importam TypeORM. O modelo de persistência (`OrderRecord`) é separado do modelo de domínio (`Order`), e o repositório converte um no outro.
- **Migrations do TypeORM, mas com SQL escrito à mão.** Elas ficam numa lista explícita no `DataSource`, e `synchronize` está sempre desligado. O SQL que roda é o que passou por review e pode usar recursos do Postgres (`uuidv7()`, `CHECK`).
- **Advisory lock em volta do `runMigrations`.** O TypeORM não impede duas réplicas de migrarem ao mesmo tempo. Um teste de integração comprova que, sem o lock, a segunda réplica falha.
- **`insert` em vez de `save` na criação do pedido.** O `save` faz um `SELECT` antes para decidir entre `INSERT` e `UPDATE`. O `insert` gera dois comandos: o pedido com `RETURNING` dos defaults do banco e todos os itens num único `INSERT`. Os dois rodam na mesma transação.
- **Logs do TypeORM no logger do serviço.** Saem em JSON com `component: typeorm`, com warning para query acima de 500 ms. Os parâmetros das queries não vão para o log, porque carregam nome e e-mail do cliente.

## Alternativas consideradas

- **Manter `pg` com SQL à mão:** é o mais transparente e o mais rápido. Perde-se o mapeamento declarado e cada serviço repete a infraestrutura.
- **Prisma:** tem ótima experiência de desenvolvimento e tipos gerados. Exige gerar o client a partir de um schema próprio, que é justamente a etapa de build que a ADR 0002 evita, e esconde mais o SQL.
- **Drizzle:** é leve, tipado e sem decorators. Seria uma ótima escolha técnica, mas o TypeORM é o que aparece com frequência nas vagas que este projeto mira.
- **TypeORM com decorators:** exigiria build nos serviços e reverteria a ADR 0002.

## Consequências

- Um serviço novo com banco reaproveita o padrão: `createDataSource`, entidades em `EntitySchema`, migrations e repositório atrás de uma interface.
- Os testes de unidade do serviço não mudaram, porque usam um repositório em memória pela mesma interface.
- **O serviço não sobe sem banco.** O `DataSource.initialize()` conecta no boot e, se falhar, o processo sai com código 1 e o orquestrador reinicia. Antes, o pool do `pg` era preguiçoso: o serviço subia e ficava "not ready". Para quedas do banco depois do boot, o `/readyz` continua sendo quem avisa.
- **Banco de desenvolvimento antigo precisa ser recriado.** A tabela de controle de migrations mudou. Um volume criado com o executor anterior precisa de `docker compose down -v` uma vez.
- O pool de migrations precisa de pelo menos 2 conexões: uma segura o lock e a outra roda as migrations.
- `EntitySchema` é mais verboso que decorators e tem menos exemplos na documentação do TypeORM.
