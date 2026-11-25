# 0002: Serviços rodam TypeScript sem build

- **Status:** Aceita
- **Data:** 2026-11-25

## Contexto

Os serviços Node e os pacotes internos são escritos em TypeScript. O caminho tradicional é compilar cada pacote (`tsc` ou um bundler) para `dist/` e rodar o JavaScript gerado. Num monorepo, isso cria uma cadeia de builds: para rodar o orders é preciso buildar antes o service-kit, e mudar o service-kit no modo dev exige rebuild.

O Node 26 (LTS) remove os tipos sozinho e roda `.ts` direto (_type stripping_), desde que o código use só sintaxe que pode ser apagada sem transformar nada.

## Decisão

Os serviços e pacotes Node **rodam os arquivos `.ts` diretamente no Node**, em desenvolvimento e em produção. Não existe etapa de build para eles. O `tsc` só faz checagem de tipos (`noEmit`).

O `tsconfig` garante a compatibilidade com `erasableSyntaxOnly`, `verbatimModuleSyntax` e `allowImportingTsExtensions`. Na prática:

- imports relativos com extensão `.ts`;
- sem `enum`, `namespace` ou parameter properties;
- pacotes internos exportam o fonte (`"exports": "./src/index.ts"`).

O web continua com o build do Next, que é necessário de qualquer forma.

## Alternativas consideradas

- **Compilar cada pacote com `tsc`:** funciona em todo lugar, mas traz a cadeia de builds e o problema do modo watch entre pacotes.
- **Empacotar cada serviço com esbuild ou tsdown:** gera um artefato único e pequeno. É mais uma ferramenta para configurar e depurar, e o stack trace passa a depender de source maps.
- **tsx em produção:** é outra dependência de runtime fazendo o que o Node já faz.

## Consequências

- Não há passo de build nem `dist/` nos serviços. O dev usa `node --watch` e o código que roda é o código que está no repositório.
- O stack trace aponta para o arquivo `.ts` real, com linhas corretas.
- A imagem Docker leva o código-fonte e as dependências de produção, sem estágio de compilação.
- O Node se recusa a remover tipos de arquivos dentro de `node_modules`. Funciona porque o pnpm liga os pacotes do workspace por symlink e o Node resolve o caminho real. Se um pacote interno fosse publicado no npm, ele precisaria de build.
- Recursos que não são só apagar tipos ficam proibidos (decorators legados, `enum`). Para este código, isso não pesa.
