import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { Linter } from 'eslint'
import ts from 'typescript'
import tseslint from 'typescript-eslint'
import factLoaderBoundary from '../scripts/eslint/fact-loader-boundary.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const policies = resolve(root, 'server/src/features/communities/policies.ts')
const dependencies = resolve(root, 'server/src/features/user-accounts/policies.ts')
const service = resolve(root, 'server/src/features/communities/service.ts')
const sources = new Map([
  [dependencies, `
    /** @factLoader */
    export function checkForExistingRequest() { return true }
    /** @policyRequirement */
    export function requireActiveCommunity() {}
    export function buildAccountQuery() { return true }
  `],
  [policies, `
    import { buildAccountQuery, checkForExistingRequest, requireActiveCommunity as checkAuthority } from '../user-accounts/policies.ts'

    /** @factLoader */
    export function loadApplicant() { return buildAccountQuery() }

    /** @factLoader */
    export function loadApprovalFacts() {
      const findRequest = checkForExistingRequest
      findRequest()
      checkAuthority()
      return loadApplicant()
    }
  `],
  [service, `
    import { checkForExistingRequest, requireActiveCommunity } from '../user-accounts/policies.ts'
    import { loadApplicant } from './policies.ts'

    export function approve() {
      checkForExistingRequest()
      requireActiveCommunity()
      return loadApplicant()
    }
  `],
])

const options = { module: ts.ModuleKind.NodeNext, noLib: true, noEmit: true, types: [] }
const host = ts.createCompilerHost(options)
const getSourceFile = host.getSourceFile
host.getSourceFile = (path, languageVersion, ...args) => {
  const source = sources.get(resolve(path))
  if (source === undefined) return getSourceFile(path, languageVersion, ...args)
  return ts.createSourceFile(path, source, languageVersion, true)
}
const program = ts.createProgram([...sources.keys()], options, host)

function lint(filename) {
  return new Linter({ cwd: root }).verify(sources.get(filename), [{
    files: ['**/*.ts'],
    languageOptions: { parser: tseslint.parser, parserOptions: { programs: [program] } },
    plugins: { policy: { rules: { 'fact-loader-boundary': factLoaderBoundary } } },
    rules: { 'policy/fact-loader-boundary': 'error' },
  }], { filename })
}

test('fact loaders can build queries and must delegate other loaders and requirements to the service', () => {
  assert.deepEqual(lint(policies).map(message => message.messageId), ['nestedLoader', 'requirement', 'nestedLoader'])
})

test('a service may call multiple fact loaders with a requirement in between', () => {
  assert.deepEqual(lint(service), [])
})
