/**
 * Reglas de dependencia entre capas (CLAUDE.md §3). `pnpm arch` falla si alguna se rompe.
 * Si una regla salta, se corrige el código, no la regla.
 */
const M = '^src/modules/([^/]+)';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'dominio-puro',
      comment: 'domain solo importa su propio dominio y shared/domain.',
      severity: 'error',
      from: { path: `${M}/domain/` },
      to: {
        path: '^src/',
        pathNot: ['^src/modules/$1/domain/', '^src/shared/domain/'],
      },
    },
    {
      name: 'aplicacion-pura',
      comment: 'application solo importa domain y application de su módulo, y shared/domain.',
      severity: 'error',
      from: { path: `${M}/application/` },
      to: {
        path: '^src/',
        pathNot: ['^src/modules/$1/domain/', '^src/modules/$1/application/', '^src/shared/domain/'],
      },
    },
    {
      name: 'nucleo-sin-frameworks',
      comment:
        'domain y application son TypeScript puro: ningún paquete npm (Next.js, React, Drizzle, pg, Zod…).',
      severity: 'error',
      from: { path: ['^src/modules/[^/]+/(domain|application)/', '^src/shared/domain/'] },
      to: { dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer'] },
    },
    {
      name: 'persistencia',
      comment:
        'La persistencia usa domain, shared y esquemas Drizzle (incluida la FK entre módulos).',
      severity: 'error',
      from: { path: `${M}/infrastructure/persistence/` },
      to: {
        path: '^src/',
        pathNot: [
          '^src/modules/$1/domain/',
          '^src/modules/$1/infrastructure/persistence/',
          '^src/modules/[^/]+/infrastructure/persistence/[^/]+\\.schema\\.ts$',
          '^src/shared/(domain|infrastructure)/',
        ],
      },
    },
    {
      name: 'adaptadores-de-entrada',
      comment: 'infrastructure/next y /http usan application, domain, composition y shared.',
      severity: 'error',
      from: { path: `${M}/infrastructure/(next|http)/` },
      to: {
        path: '^src/',
        pathNot: [
          '^src/modules/$1/(domain|application)/',
          '^src/modules/$1/infrastructure/(next|http)/',
          '^src/composition/',
          '^src/shared/(domain|infrastructure)/',
        ],
      },
    },
    {
      name: 'ui-del-modulo',
      comment: 'ui usa tipos y constantes de domain, las actions de su módulo y shared/ui.',
      severity: 'error',
      from: { path: `${M}/ui/` },
      to: {
        path: '^src/',
        pathNot: [
          '^src/modules/$1/domain/',
          '^src/modules/$1/application/',
          '^src/modules/$1/infrastructure/next/',
          '^src/modules/$1/ui/',
          '^src/shared/(domain|ui)/',
        ],
      },
    },
    {
      name: 'ui-solo-tipos-de-aplicacion',
      comment: 'De application, la ui solo importa tipos (los datos planos que recibe por props).',
      severity: 'error',
      from: { path: `${M}/ui/` },
      to: { path: '^src/modules/$1/application/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'ui-compartida',
      comment:
        'shared/ui no conoce los módulos ni la infraestructura (solo tipos y constantes de shared/domain).',
      severity: 'error',
      from: { path: '^src/shared/ui/' },
      to: { path: '^src/', pathNot: ['^src/shared/(ui|domain)/'] },
    },
    {
      name: 'shared-no-conoce-modulos',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: ['^src/modules/', '^src/composition/', '^src/app/'] },
    },
    {
      name: 'composicion',
      comment: 'composition une application con persistencia (y la infraestructura compartida).',
      severity: 'error',
      from: { path: '^src/composition/' },
      to: {
        path: '^src/',
        pathNot: [
          '^src/composition/',
          '^src/modules/[^/]+/(domain|application)/',
          '^src/modules/[^/]+/infrastructure/persistence/',
          '^src/shared/(domain|infrastructure)/',
        ],
      },
    },
    {
      name: 'app-solo-composition-y-ui',
      comment: 'Las páginas leen por composition y pintan con ui.',
      severity: 'error',
      from: { path: '^src/app/', pathNot: '^src/app/api/' },
      to: {
        path: '^src/',
        pathNot: ['^src/app/', '^src/composition/', '^src/modules/[^/]+/ui/', '^src/shared/ui/'],
      },
    },
    {
      name: 'app-api-solo-http',
      comment: 'Las rutas de /api solo delegan en infrastructure/http.',
      severity: 'error',
      from: { path: '^src/app/api/' },
      to: { path: '^src/', pathNot: ['^src/modules/[^/]+/infrastructure/http/'] },
    },
    {
      name: 'sin-ciclos',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['\\.test\\.ts$', '/testing/'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json'],
    },
  },
};
