import assert from 'node:assert/strict'
import test from 'node:test'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import rule from '../scripts/eslint/transport-schema-boundary.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
function lint(source, name = 'service.ts') {
  return new Linter({ cwd: root }).verify(source, [{
    files: ['**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    plugins: { architecture: { rules: { 'transport-schema-boundary': rule } }, '@typescript-eslint': tseslint.plugin },
    rules: { 'architecture/transport-schema-boundary': 'error', '@typescript-eslint/no-import-type-side-effects': 'error' },
  }], { filename: resolve(root, 'server/src/features/communities', name) })
}

test('erased references and shared service dependencies are permitted', () => {
  assert.deepEqual(lint(`
    import type { Static } from 'typebox'
    import type * as definitions from './json-schema.ts'
    export type { Static } from 'typebox'
    export type * from './json-schema.ts'
    type Response = typeof import('./json-schema.ts').readResponseSchema
    import { ApplicationError } from '../../http-errors.ts'
    import { sql, type Expression } from 'kysely'
  `), [])
})

test('rejects runtime transport imports, re-exports and literal dynamic imports', () => {
  const messages = lint(`
    import { Type } from 'typebox'
    import 'typebox/value'
    import * as definitions from './json-schema.ts'
    import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
    export { response } from '../../shared/json-schema.ts'
    export * from 'typebox'
    export { type Result } from './json-schema.ts'
    const lazy = import('./json-schema.ts')
    const other = import(\`typebox/value\`)
  `)
  assert.equal(messages.length, 9)
  assert.ok(messages.every(message => message.messageId === 'runtimeTransport'))
})

test('inline type-only imports retain a runtime side effect and are rejected', () => {
  const messages = lint(`import { type Static } from 'typebox'`)
  assert.deepEqual(new Set(messages.map(message => message.ruleId)), new Set([
    'architecture/transport-schema-boundary', '@typescript-eslint/no-import-type-side-effects',
  ]))
  assert.deepEqual(lint(`import { type Account } from './types.ts'`).map(message => message.ruleId), [
    '@typescript-eslint/no-import-type-side-effects',
  ])
})
