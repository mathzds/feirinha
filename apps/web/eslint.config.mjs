import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const TYPES_ONLY_MESSAGE =
  'src/types/ guarda só tipos e interfaces. Código de runtime vai em features/ ou lib/.';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Tipo entra com `import type`: deixa claro o que é só tipo e some do bundle.
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'separate-type-imports' },
      ],
      // Cada componente ou módulo é uma pasta, e o index.ts dela é a API pública.
      // Dentro da pasta, imports com ./; fora dela, pela pasta via @/.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*'],
              message: 'Para importar de outra pasta, use o alias @/ (ex.: @/features/cart/store).',
            },
            {
              group: ['@/features/*/*/*', '@/components/*/*'],
              message: 'Importe a pasta (o index.ts dela), não um arquivo de dentro dela.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/types/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ExportNamedDeclaration > .declaration:not(TSTypeAliasDeclaration, TSInterfaceDeclaration)',
          message: TYPES_ONLY_MESSAGE,
        },
        { selector: 'ExportDefaultDeclaration', message: TYPES_ONLY_MESSAGE },
        {
          selector: 'ExportNamedDeclaration[exportKind="value"][source]',
          message: TYPES_ONLY_MESSAGE,
        },
        {
          selector: 'ImportDeclaration[importKind="value"]',
          message: 'Em src/types/, use `import type`.',
        },
      ],
    },
  },
  {
    // O Jest só procura testes em test/. Um teste em src/ nunca rodaria em silêncio.
    files: ['src/**/*.{test,spec}.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Program',
          message:
            'Testes ficam em test/, na pasta do módulo que testam (ex.: test/features/cart/).',
        },
      ],
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts']),
]);
