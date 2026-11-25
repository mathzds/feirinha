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
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts']),
]);
