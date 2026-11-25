# 0001: Monorepo com pnpm e Turborepo

- **Status:** Aceita
- **Data:** 2026-11-25

## Contexto

O sistema vai ter um front, um BFF, quatro serviços ou workers e pacotes compartilhados (contratos de eventos, tipos do SDUI, base dos serviços Fastify). Quem desenvolve é uma pessoa só. Mudanças que cruzam fronteiras serão comuns: um evento novo mexe no produtor, no consumidor e no contrato ao mesmo tempo.

## Decisão

Um único repositório com **pnpm workspaces** para dependências e **Turborepo** para orquestrar tarefas (lint, typecheck, test, build) com cache e ordem por dependência.

## Alternativas consideradas

- **Um repositório por serviço:** é o que daria autonomia de deploy para times diferentes, mas aqui só adicionaria atrito. Uma mudança de contrato viraria três PRs e uma publicação de pacote.
- **Nx:** resolve o mesmo problema com mais recursos (geradores, grafo visual, regras de fronteira). Para este tamanho, a configuração extra não se paga. O Turborepo faz o essencial com um `turbo.json`.
- **npm ou Yarn workspaces:** o pnpm isola as dependências de cada pacote (um pacote não importa o que não declarou), é mais rápido e tem `catalog:` para alinhar versões entre pacotes.

## Consequências

- Uma mudança de contrato entre serviços vira um único PR atômico, e o CI testa tudo junto.
- `turbo prune` gera um recorte do monorepo por serviço, então a imagem Docker de um serviço não invalida o cache quando outro muda.
- Fica fácil acoplar por acidente. A regra "`packages/` não tem regra de negócio" (no README) existe por isso, e vale revisar em code review.
- Se o projeto ganhasse vários times com ritmos de deploy diferentes, a decisão seria revista.
