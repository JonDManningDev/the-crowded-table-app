import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import factLoaderBoundary from './server/scripts/eslint/fact-loader-boundary.mjs'
import schemaDeclarationName from './server/scripts/eslint/schema-declaration-name.mjs'
import transportSchemaBoundary from './server/scripts/eslint/transport-schema-boundary.mjs'

export default defineConfig([
  globalIgnores(['**/dist/**', 'server/test-results/**', 'supabase/.temp/**']),
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      'no-undef': 'error',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
    ],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['server/src/**/*.ts'],
    plugins: { architecture: { rules: { 'schema-declaration-name': schemaDeclarationName, 'transport-schema-boundary': transportSchemaBoundary } } },
    rules: { '@typescript-eslint/no-import-type-side-effects': 'error' },
  },
  {
    files: ['server/src/**/*.ts'],
    ignores: ['server/src/database.types.ts'],
    rules: { 'architecture/schema-declaration-name': 'error' },
  },
  {
    files: ['server/src/features/**/{service,policies,types}.ts', 'server/src/health/service.ts'],
    rules: { 'architecture/transport-schema-boundary': 'error' },
  },
  {
    files: ['server/src/features/**/policies.ts'],
    languageOptions: {
      parserOptions: { project: './server/tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    plugins: { policy: { rules: { 'fact-loader-boundary': factLoaderBoundary } } },
    rules: { 'policy/fact-loader-boundary': 'error' },
  },
  {
    files: ['client/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
])
