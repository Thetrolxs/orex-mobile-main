// @ts-check
import globals from 'globals';
import prettier from 'eslint-plugin-prettier/recommended';
import tseslint from 'typescript-eslint';
import eslint from '@eslint/js';
import angular from 'angular-eslint';

// Fronteras de la arquitectura (D2, ADR-01/02/19). Cada carpeta declara qué no puede importar.
const restringir = (group, message) => ({ group, message });
const CAPACITOR = restringir(
  ['@capacitor/*', '@capacitor-community/*', '@capacitor-mlkit/*', '@aparajita/*', 'capacitor-*'],
  'Solo core/native y core/db acceden a plugins de Capacitor (ADR-02).',
);
const FEATURES = restringir(['**/features/**'], 'core y shared no dependen de features.');
const API = restringir(['**/core/api', '**/core/api/**'], 'El acceso a la API pasa por core/repositories (ADR-19).');
const DB = restringir(['**/core/db', '**/core/db/**'], 'El acceso a SQLite pasa por core/repositories.');
const REPOSITORIOS = restringir(['**/core/repositories', '**/core/repositories/**'], 'Las páginas usan servicios de su feature.');
const SYNC = restringir(['**/core/sync', '**/core/sync/**'], 'Este módulo no depende del motor de sincronización.');
const NATIVE = restringir(['**/core/native', '**/core/native/**'], 'Las páginas no acceden al dispositivo directamente.');
const AUTH = restringir(['**/core/auth', '**/core/auth/**'], 'Este módulo no depende de la autenticación.');
const CORE = restringir(['**/core/**'], 'Este módulo no depende de core.');

const fronteras = (files, ...patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

export default tseslint.config(
  {
    ignores: ['www', 'dist', 'coverage', 'android', 'ios', 'projects', 'cypress', 'node_modules'],
  },
  eslint.configs.recommended,
  {
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['src/**/*.ts'],
    extends: [...tseslint.configs.recommended, ...tseslint.configs.stylistic, .../** @type {any} */ (angular.configs.tsRecommended)],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-class-suffix': ['error', { suffixes: ['Page', 'Component'] }],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: ['app', 'page'],
          style: 'kebab-case',
        },
      ],
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  fronteras(['src/**/*.ts'], CAPACITOR),
  fronteras(['src/app/features/**/*.ts'], CAPACITOR, API, DB),
  fronteras(['src/app/features/**/*.page.ts', 'src/app/features/**/*.component.ts'], CAPACITOR, API, DB, REPOSITORIOS, SYNC, NATIVE),
  fronteras(['src/app/shared/**/*.ts'], CAPACITOR, CORE, FEATURES),
  fronteras(['src/app/core/**/*.ts'], CAPACITOR, FEATURES),
  fronteras(['src/app/core/config/**/*.ts'], CAPACITOR, FEATURES, API, DB, REPOSITORIOS, SYNC, NATIVE, AUTH),
  fronteras(['src/app/core/api/**/*.ts'], CAPACITOR, FEATURES, DB, REPOSITORIOS, SYNC, AUTH),
  fronteras(['src/app/core/auth/**/*.ts'], CAPACITOR, FEATURES, DB, REPOSITORIOS, SYNC),
  fronteras(['src/app/core/repositories/**/*.ts'], CAPACITOR, FEATURES, SYNC, AUTH),
  fronteras(['src/app/core/sync/**/*.ts'], CAPACITOR, FEATURES, API, DB),
  fronteras(['src/app/core/db/**/*.ts'], FEATURES, API, REPOSITORIOS, SYNC, AUTH),
  fronteras(['src/app/core/native/**/*.ts'], FEATURES, API, DB, REPOSITORIOS, SYNC, AUTH),
  {
    files: ['src/**/*.spec.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['src/**/*.spec.ts', 'setup-jest.ts'],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
  {
    files: ['**/*.html'],
    extends: [.../** @type {any} */ (angular.configs.templateRecommended), .../** @type {any} */ (angular.configs.templateAccessibility)],
    rules: {},
  },
  {
    ignores: ['**/*.html'],
    extends: [prettier],
  },
);
