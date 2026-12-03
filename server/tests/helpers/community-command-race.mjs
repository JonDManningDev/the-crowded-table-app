import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Kysely, PostgresDialect } from 'kysely'
import pg from 'pg'
import { buildApi } from '../../src/app.ts'
import { directoryCursors } from '../../src/directory-cursors.ts'
import { logLocalHttpErrors } from './local-http-diagnostics.mjs'

export function holdCommunityCommandBeforeCommit({ endpoint, verify, tenant, actor, path, body, expectedOutcome, localDiagnostics = false }) {
  const { promise: started, resolve: ready } = Promise.withResolvers()
  const { promise: gate, resolve: release } = Promise.withResolvers()
  const pool = new pg.Pool({ connectionString: endpoint, max: 1, connectionTimeoutMillis: 4000,
    statement_timeout: 5000, lock_timeout: 2000, idle_in_transaction_session_timeout: 8000 })
  pool.on('connect', client => {
    const query = client.query.bind(client)
    client.query = async (text, parameters) => {
      if (text === 'commit') {
        const { rows: [transaction] } = await query(`select pg_backend_pid() as pid, current_setting('ct.operation_id') as "operationId"`)
        ready(transaction)
        await gate
      }
      return query(text, parameters)
    }
  })
  const db = new Kysely({ dialect: new PostgresDialect({ pool }) })
  const app = buildApi({ db, verify, cursors: directoryCursors(randomBytes(32).toString('hex')), cleanup: () => db.destroy() })
  if (localDiagnostics) logLocalHttpErrors(app)
  const done = app.inject({ method: 'POST', url: `/api/communities/${tenant}${path}`,
    ...(body && { payload: body }), headers: { authorization: `Bearer ${actor.token}` } })
    .then(response => {
      assert.equal(response.statusCode, 200, response.body)
      assert.equal(response.json().outcome, expectedOutcome)
    }).finally(() => app.close())
  const beforeCommit = Promise.race([started, done.then(() => { throw Error(`${path} exited before the commit barrier`) })])
  return { beforeCommit, release, done }
}
