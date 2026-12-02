import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, cpSync, mkdtempSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { performance } from 'node:perf_hooks'
import { setTimeout as delay } from 'node:timers/promises'
import pg from 'pg'

// Use a separate, recorded source copy, with one change to the batch destination.
// The shipping application has no alternate persistence interface.
export async function experimentApplication() {
  const parent = new URL('../test-results/audit-latency/', import.meta.url)
  mkdirSync(parent, { recursive: true })
  const source = pathToFileURL(mkdtempSync(fileURLToPath(new URL('outbox-source-', parent))) + '/');
  cpSync(new URL('../src/', import.meta.url), source, { recursive: true })
  const audit = new URL('shared/audit-event-recorder.ts', source), original = readFileSync(audit, 'utf8')
  const changed = original.replace("tx.insertInto('tenant_admin_actions')", "tx.insertInto('app_private.audit_outbox')")
  assert.notEqual(changed, original)
  writeFileSync(audit, changed)
  return (await import(new URL('app.ts', source))).buildApi
}

export async function outboxChild(mode, env, work) {
  const child=fork(fileURLToPath(new URL('audit-outbox-child.mjs',import.meta.url)),[mode],{env:{...process.env,...env},stdio:['ignore','inherit','inherit','ipc'],execArgv:[]})
  const exit=once(child,'exit')
  try {
    const ready=await Promise.race([once(child,'message'),exit.then(()=>{throw Error('outbox child exited before ready')}),delay(10000,undefined,{ref:false}).then(()=>{throw Error('outbox child startup timeout')})])
    return await work(ready[0])
  } finally { child.kill(); await exit }
}

export async function prepareOutbox(admin, localUrl) {
  const endpoint = new URL(localUrl)
  assert.ok(['localhost','127.0.0.1'].includes(endpoint.hostname))
  assert.match(endpoint.pathname,/^\/audit_bench_[a-f0-9]{32}$/)
  assert.equal((await admin.query("select to_regclass('app_private.audit_outbox') is null and not exists(select from pg_roles where rolname='ct_audit_bench_worker') as clear")).rows[0].clear,true)
  const password=randomBytes(32).toString('hex')
  await admin.query('begin')
  try {
    await admin.query("create role ct_audit_bench_worker login password '"+password+"' nosuperuser nobypassrls nocreaterole nocreatedb")
    await admin.query(readFileSync(new URL('audit-outbox-experiment.sql',import.meta.url),'utf8'))
    await admin.query('commit')
  } catch(error) { await admin.query('rollback'); throw error }
  endpoint.username='ct_audit_bench_worker'; endpoint.password=password
  const pool=new pg.Pool({connectionString:endpoint.href,max:2,statement_timeout:5000,lock_timeout:2000})
  const publications=[], failures=[]
  const metrics={calls:0,idleCalls:0,clientMs:0,maxObservedQueue:0}
  let running=false, processors=[], draining
  const publish=async connection=>(await connection.query('select * from app_private.publish_audit_outbox_batch()')).rows[0]
  async function process() {
    while(running) {
      try {
        const started=performance.now(), result=await publish(pool), callMs=performance.now()-started
        metrics.calls++;metrics.clientMs+=callMs
        if(result.status==='published') publications.push({...result,callMs})
        else if(result.status==='failed') { failures.push(result); console.error('Local audit delivery failure',result.failure_code) }
        else { metrics.idleCalls++; await delay(10) }
      } catch(error) { failures.push({status:'error',failure_code:error.code}); await delay(100) }
    }
  }
  async function queued() {
    const count=Number((await admin.query('select count(*) from app_private.audit_outbox')).rows[0].count)
    metrics.maxObservedQueue=Math.max(metrics.maxObservedQueue,count)
    return count
  }
  function drain() {
    return draining??=(async()=>{
      const deadline=Date.now()+10000
      while(await queued()) { assert.ok(Date.now()<deadline,'audit queue failed to drain'); await delay(10) }
    })().finally(()=>{draining=undefined})
  }
  return {
    publish, pool, queued, publications, failures, drain, metrics,
    crashDelivery:()=>outboxChild('delivery',{CT_BENCH_WORKER_DB:endpoint.href},result=>assert.equal(result.status,'published')),
    start() { assert.equal(running,false); running=true; processors=[process(),process()] },
    async stop() { running=false; await Promise.all(processors); processors=[] },
    async cleanup() {
      running=false; await Promise.all(processors); await pool.end()
      assert.equal(await queued(),0,'experimental audit events must be delivered before removal')
      await admin.query('begin')
      try {
        await admin.query('drop table app_private.audit_outbox,app_private.audit_outbox_batches; drop function app_private.register_audit_outbox_batch(); drop function app_private.publish_audit_outbox_batch(); revoke usage on schema app_private from ct_audit_bench_worker; drop role ct_audit_bench_worker;')
        await admin.query('commit')
      } catch(error) { await admin.query('rollback'); throw error }
    },
  }
}
