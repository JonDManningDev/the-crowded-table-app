import assert from 'node:assert/strict'
import test from 'node:test'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import rule from '../scripts/eslint/schema-declaration-name.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
function lint(source, name = 'json-schema.ts') {
  return new Linter({ cwd: root }).verify(source, [{
    files: ['**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    plugins: { architecture: { rules: { 'schema-declaration-name': rule } } },
    rules: { 'architecture/schema-declaration-name': 'error' },
  }], { filename: resolve(root, 'server/src/features/communities', name) })
}

test('named exported declarations and same-name export lists are allowed in schema files', () => {
  assert.deepEqual(lint(`
    export const profileSchema = 1
    const responseSchema = 2
    export { responseSchema }
    export function makeSchema(definition: unknown) { return definition }
    export type InputSchema = number
    export class OutputSchema {}
    export const { value: nestedSchema } = { value: 1 }
  `), [])
})

test('local and nested declarations cannot borrow an exported name', () => {
  const messages = lint(`
    const internalSchema = 1
    const aliasSchema = 2
    export { aliasSchema as alias }
    export const profileSchema = 3
    function helper(schema: unknown, { value: InputSchema }: any) {
      const profileSchema = 4
      try {} catch (errorSchema) {}
      return profileSchema
    }
    type schemaDefinition<TSchema> = TSchema
    interface PrivateSchema { schema: string }
  `)
  assert.equal(messages.length, 9)
  assert.ok(messages.every(message => message.messageId === 'reserved'))
})

test('only json-schema.ts may declare reserved exported names; imports and properties have documented exemptions', () => {
  const messages = lint(`
    import { type TSchema, Type as localSchema } from 'typebox'
    import * as schemas from './json-schema.ts'
    import { profileSchema, uuid as uuidSchema } from './json-schema.ts'
    import { value as dataSchema } from './types.ts'
    export const responseSchema = 1
    const route = { schema: schemas.profileSchema }
    const { schema: definition } = route
  `, 'routes.ts')
  assert.equal(messages.length, 4)
  assert.ok(messages.every(message => message.messageId === 'reserved'))
})

test('reports bindings rather than object/type property names, with case-insensitive reservation', () => {
  assert.deepEqual(lint(`
    const options = { schema: 1, SCHEMA: 2 }
    type Route = { schema: number; responseSchema: unknown }
    const { schema: definition } = options
    function helper(definition: Route) { return definition.schema }
  `), [])
  assert.equal(lint('const { schema } = options; const SCHEMA = 1;').length, 2)
  assert.deepEqual(lint(`import Schema = SomeNamespace.Schema`).map(message => message.messageId), ['reserved'])
})
