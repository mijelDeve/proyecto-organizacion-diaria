import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

/** `domain/` y `application/` son TypeScript puro (CLAUDE.md §3). Las demás reglas de capas viven en `pnpm arch`. */
const pureLayerRestriction = {
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          regex: '^(next|react|react-dom|drizzle-orm|pg|zod|server-only)(/.*)?$',
          message:
            'domain/ y application/ son TypeScript puro: sin Next.js, React, Drizzle, pg ni Zod.',
        },
      ],
    },
  ],
};

const config = [
  {
    ignores: [
      '.next/**',
      'dist/**',
      'node_modules/**',
      'drizzle/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: [
      'src/shared/domain/**/*.ts',
      'src/modules/*/domain/**/*.ts',
      'src/modules/*/application/**/*.ts',
    ],
    rules: pureLayerRestriction,
  },
];

export default config;
