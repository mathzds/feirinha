# Uso de IA

Este projeto é desenvolvido com Claude Code. Aqui fica o que foi delegado, o que passou por revisão humana e onde a IA errou. As convenções que o agente segue estão no [CLAUDE.md](../CLAUDE.md).

## Como eu uso

- **Delego:** esqueleto, código repetitivo (configs, Dockerfiles, CI), primeira versão de testes e textos de documentação.
- **Decido eu:** arquitetura, fronteiras entre serviços, modelo de dados e o que entra em cada fase. A IA propõe; as ADRs registram o que foi aceito.
- **Sempre reviso:** regras de negócio, SQL, tratamento de erro e tudo que toca segurança.

## Registro

### 2026-11-25 · Esqueleto da fase 1

**O que a IA fez:** montou o monorepo (pnpm + Turborepo), o `service-kit`, o orders-service com Postgres e migrations, o web em Next.js 16, os testes (Vitest, Jest + RTL, Testcontainers, Playwright), os Dockerfiles, o docker-compose, o pipeline do GitHub Actions e as ADRs 0001 a 0003.

**Onde a IA errou (e foi corrigido na mesma sessão):**

- Escolheu ESLint 9 para manter compatibilidade com os plugins do `eslint-config-next`, mas a versão 9 já estava sem suporte. Foi trocado para o 10, e os plugins funcionaram apesar dos avisos de peer dependency.
- Escreveu um type guard que estreitava o erro para `FastifyError`, onde `statusCode` é opcional. O `tsc` pegou.
- Marcou a rota `/readyz` com `logLevel: 'silent'` para não poluir o log com probes, e isso também silenciou o aviso de dependência fora do ar. Só apareceu ao subir o serviço com o banco desligado. A falha passou a ser logada no logger da aplicação.
- O store do carrinho acessava `localStorage` no servidor durante o build. O Node 26 tem um `localStorage` global experimental que emite warning. Foi resolvido com um storage vazio no servidor.
- As rotas dinâmicas respondiam 200 para produto ou pedido inexistente (soft 404), porque com Cache Components o status sai junto com o shell. Apareceu no smoke test com Docker. Foi corrigido com checagem no proxy ([ADR 0004](adr/0004-status-404-com-cache-components.md)).

**O que eu revisei:** _(preencher: o que foi lido com atenção, o que foi mudado e por quê)_
