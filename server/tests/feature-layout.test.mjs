import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { checkFeatureLayout } from '../scripts/check-feature-layout.mjs'

const required = ['routes.ts', 'json-schema.ts', 'types.ts', 'policies.ts', 'service.ts']

function fixture(t) {
  const parent = realpathSync(tmpdir())
  const root = mkdtempSync(join(parent, 'ct-feature-layout-'))
  t.after(() => {
    const resolved = realpathSync(root)
    assert.equal(dirname(resolved), parent)
    assert.ok(basename(resolved).startsWith('ct-feature-layout-'))
    rmSync(resolved, { recursive: true, force: true })
  })
  const makeDir = path => mkdirSync(join(root, path), { recursive: true })
  const write = (path, content) => {
    makeDir(dirname(path))
    writeFileSync(join(root, path), content)
  }
  for (const feature of ['communities', 'user-accounts']) {
    makeDir(`client/src/features/${feature}`)
    for (const file of required) write(`server/src/features/${feature}/${file}`, 'export const implementation = true')
  }
  return { root, makeDir, write, check: () => checkFeatureLayout(root) }
}

test('only implemented counterparts are needed and health may have any internal structure', t => {
  const { makeDir, write, check } = fixture(t)
  makeDir('client/src/features/auth')
  makeDir('server/src/health')
  write('server/src/health/custom.ts', 'export const health = true')
  write('server/src/health/deeper/other.ts', 'export const other = true')
  write('server/src/shared/helper.ts', 'export const helper = true')
  assert.deepEqual(check(), [])
})

test('future counterpart needs implementation, not all five established file names', t => {
  const { makeDir, write, check } = fixture(t)
  makeDir('client/src/features/events')
  write('server/src/features/events/implementation/actual.ts', 'export function run() { return true }')
  assert.deepEqual(check(), [])
})

test('rejects missing and case-mismatched counterparts, misplaced features and infrastructure', t => {
  const { makeDir, write, check } = fixture(t)
  makeDir('client/src/features/events')
  makeDir('client/src/features/discussion')
  makeDir('client/src/features/health')
  write('server/src/features/Events/routes.ts', 'export const value = true')
  write('server/src/features/unknown/routes.ts', 'export const value = true')
  write('server/src/discussion/routes.ts', 'export const value = true')
  write('server/src/features/health/routes.ts', 'export const value = true')
  write('server/src/features/shared/helper.ts', 'export const value = true')
  write('server/src/features/loose.ts', 'export const value = true')
  assert.deepEqual(check(), [
    'server/src/discussion: place product features under server/src/features/.',
    'server/src/features/Events: no matching client/src/features/Events directory (case-sensitive).',
    'server/src/features/health: keep infrastructure outside the feature folder.',
    'server/src/features/loose.ts: place source inside its owning feature folder.',
    'server/src/features/shared: keep infrastructure outside the feature folder.',
    'server/src/features/unknown: no matching client/src/features/unknown directory (case-sensitive).',
  ])
})

test('empty, test-only, type-only and comment-only counterparts are not implemented', t => {
  const { makeDir, write, check } = fixture(t)
  for (const name of ['auth', 'events', 'discussion', 'notifications']) {
    makeDir(`client/src/features/${name}`)
    makeDir(`server/src/features/${name}`)
  }
  write('server/src/features/events/fixture.test.ts', 'export const test = true')
  write('server/src/features/events/fixture.spec.ts', 'export const test = true')
  write('server/src/features/events/__tests__/fixture.ts', 'export const test = true')
  write('server/src/features/events/declarations.d.ts', 'export declare const value: number')
  write('server/src/features/discussion/types.ts', 'import type { A } from "./another"; export interface Item {}; export type B = A; export { type C } from "./another"')
  write('server/src/features/notifications/routes.ts', '// To be implemented later')
  assert.deepEqual(check(), ['auth', 'discussion', 'events', 'notifications'].map(name =>
    `server/src/features/${name}: feature folder has no implementation-bearing TypeScript source.`))
})

test('established features must retain their required files', t => {
  const { root, check } = fixture(t)
  unlinkSync(join(root, 'server/src/features/communities/policies.ts'))
  assert.deepEqual(check(), ['server/src/features/communities/policies.ts: missing required feature file.'])
})
