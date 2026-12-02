import assert from 'node:assert/strict'
import test from 'node:test'
import { inspect } from 'node:util'
import { interpretLocalStackStatus } from './local-stack.mjs'

const secret = 'synthetic-secret-for-redaction-test'
const config = {
  DB_URL: `postgresql://postgres:${secret}@127.0.0.1:54322/postgres`,
  API_URL: 'http://localhost:54321',
  ANON_KEY: secret,
  SERVICE_ROLE_KEY: secret,
  JWT_SECRET: secret,
}
const success = (value = config) => ({ status: 0, stdout: JSON.stringify(value), stderr: '' })

function expectSafeFailure(result, pattern) {
  assert.throws(() => interpretLocalStackStatus(result, {}), error => {
    assert.match(error.message, pattern)
    assert.ok(!inspect(error).includes(secret), 'Diagnostics must not contain subprocess secrets')
    assert.equal(error.cause, undefined)
    return true
  })
}

test('local status preserves the configuration and original Auth issuer', () => {
  assert.deepEqual(interpretLocalStackStatus(success(), {}), {
    ...config, issuer: 'http://localhost:54321/auth/v1',
  })
})

test('forwarded ports change transport but not Auth issuer', () => {
  assert.deepEqual(interpretLocalStackStatus(success(), { CT_LOCAL_DB_PORT: '15422', CT_LOCAL_API_PORT: '15421' }), {
    ...config,
    DB_URL: `postgresql://postgres:${secret}@127.0.0.1:15422/postgres`,
    API_URL: 'http://localhost:15421',
    issuer: 'http://localhost:54321/auth/v1',
  })
})

test('classifies Docker permission and connectivity failures without exposing subprocess output', () => {
  for (const stderr of ['permission denied while connecting to Docker', 'open //./pipe/docker_engine: Access is denied.']) {
    expectSafeFailure({ ...success(), status: 1, stderr: `${stderr}\n${secret}` }, /Docker access denied.*sandboxed/)
  }
  for (const stderr of ['Cannot connect to the Docker daemon', 'open //./pipe/docker_engine: The system cannot find the file specified.']) {
    expectSafeFailure({ ...success(), status: 1, stderr: `${stderr}\n${secret}` }, /Docker is unavailable/)
  }
})

test('distinguishes a stopped local stack from a generic CLI failure', () => {
  expectSafeFailure({ ...success(), status: 1, stderr: `supabase start is not running\n${secret}` }, /Local Supabase is not running/)
  expectSafeFailure({ ...success(), status: 1, stderr: `unknown CLI error\n${secret}` }, /Local Supabase CLI status failed/)
  expectSafeFailure({ ...success(), status: null, error: Object.assign(new Error(secret), { code: 'ENOENT' }) }, /Local Supabase CLI status failed/)
})

test('reports a timeout without leaking the original exception', () => {
  expectSafeFailure({ ...success(), status: null, error: Object.assign(new Error(secret), { code: 'ETIMEDOUT' }) }, /timed out after 60 seconds/)
})

test('reports malformed and incomplete configuration safely', () => {
  expectSafeFailure({ ...success(), stdout: secret }, /invalid or incomplete status/)
  expectSafeFailure(success({ ANON_KEY: secret }), /invalid or incomplete status/)
  expectSafeFailure(success({ ...config, DB_URL: secret }), /invalid or incomplete status/)
  expectSafeFailure(success({ ...config, API_URL: null }), /invalid or incomplete status/)
})

test('rejects non-local endpoints and unexpected database names without disclosing values', () => {
  expectSafeFailure(success({ ...config, DB_URL: `postgresql://postgres:${secret}@example.test/postgres` }), /non-local/)
  expectSafeFailure(success({ ...config, API_URL: `http://${secret}@example.test` }), /non-local/)
  expectSafeFailure(success({ ...config, DB_URL: `postgresql://postgres:${secret}@localhost:54322/${secret}` }), /unexpected database name/)
})
