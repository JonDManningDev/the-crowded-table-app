import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID, randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { createClient } from '@supabase/supabase-js'
import { Kysely, PostgresDialect } from 'kysely'
import pg from 'pg'
import { buildApi } from '../src/app.ts'
import { directoryCursors } from '../src/directory-cursors.ts'
import { verifyBearer } from '../src/token-verifier.ts'
import { localStack } from '../../supabase/tests/local-stack.mjs'
import { experimentApplication, prepareOutbox, outboxChild } from './audit-outbox-experiment.mjs'
import { baselineApplication, replayBenchmarkDatabase } from './audit-benchmark-fixture.mjs'

const variant = process.argv[2]
assert.ok(['baseline','synchronous','asynchronous'].includes(variant))
const local = localStack(), endpoint = new URL(process.env.DATABASE_URL)
assert.equal(endpoint.host, new URL(local.DB_URL).host)
assert.equal(endpoint.pathname, '/postgres')
assert.equal(endpoint.username, 'ct_api')
const fixture=replayBenchmarkDatabase(variant,local.DB_URL)
endpoint.pathname=fixture.endpoint.pathname
const measurements = new AsyncLocalStorage(), completed = new Map(), samples = []
class DiagnosticPool extends pg.Pool {
  patched = new WeakSet()
  async connect() {
    const before = performance.now(), client = await super.connect(), record = measurements.getStore()
    if (record) record.poolWait += performance.now() - before
    if (!this.patched.has(client)) {
      this.patched.add(client)
      const query = client.query.bind(client)
      client.query = async (...args) => {
        const record = measurements.getStore(), start = performance.now()
        const text = typeof args[0] === 'string' ? args[0] : args[0].text
        try { return await query(...args) }
        finally { record?.queries.push({ text, start, ms: performance.now()-start }) }
      }
    }
    return client
  }
}
const pool = new DiagnosticPool({ connectionString: endpoint.href, max: 4, statement_timeout: 5000, lock_timeout: 2000 })
const db = new Kysely({ dialect: new PostgresDialect({ pool }) })
const build = variant==='asynchronous' ? await experimentApplication() : variant==='baseline' ? await baselineApplication() : buildApi
const app = build({ db, verify: verifyBearer(local.API_URL, local.ANON_KEY, local.issuer),
  cursors: directoryCursors(randomBytes(32).toString('hex')), cleanup: () => db.destroy() })
const listener = app.server.listeners('request')[0]
app.server.removeListener('request', listener)
app.server.on('request', function (...args) {
  measurements.run({ queries: [], poolWait: 0 }, () => listener.apply(this, args))
})
app.addHook('onSend', async (request, reply, payload) => {
  const id = request.headers['x-benchmark-id']
  if (id) completed.set(id, measurements.getStore())
  return payload
})
const admin = new pg.Client({ connectionString: fixture.endpoint.href })
const seedPool = new pg.Pool({ connectionString: fixture.endpoint.href, max: 4 })
const localAdmin = new pg.Client({ connectionString: local.DB_URL })
const authOptions = { auth: { persistSession: false, autoRefreshToken: false } }
const authAdmin = createClient(local.API_URL, local.SERVICE_ROLE_KEY, authOptions).auth.admin
const users = []
const historyVolume=Number(process.argv[3]??0)
assert.ok([0,1000].includes(historyVolume))
async function user() {
  const email = randomUUID()+'@example.test', password = randomUUID()
  const created = await authAdmin.createUser({ email, password, email_confirm: true })
  assert.ifError(created.error)
  users.push(created.data.user.id)
  const { data, error } = await createClient(local.API_URL, local.ANON_KEY, authOptions).auth.signInWithPassword({ email, password })
  assert.ifError(error)
  const authRow=(await localAdmin.query('select id,email,email_confirmed_at,is_anonymous,banned_until from auth.users where id=$1',[data.user.id])).rows[0]
  await admin.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous,banned_until) values($1,$2,$3,$4,$5)',Object.values(authRow))
  return { id: data.user.id, token: data.session.access_token }
}
let base, recordSamples = false, concurrency = 1, outbox
const deliveryChecks=[]
async function send(actor, path, body, expected = 200, method = body ? 'POST' : 'GET', workload) {
  const id = randomUUID(), start = performance.now()
  const response = await fetch(base + path, { method, headers: { Authorization: 'Bearer '+actor.token,
    'Content-Type': 'application/json', 'x-benchmark-id': id }, ...(body && { body: JSON.stringify(body) }) })
  const data = await response.json(), ms = performance.now()-start, record = completed.get(id)
  completed.delete(id)
  assert.equal(response.status, expected, JSON.stringify(data))
  if (workload && recordSamples) {
    assert.ok(record)
    assert.ok(record.queries.length)
    const txStart=record.queries.find(q=>q.text==='begin')?.start
    const commit=record.queries.findLast(q=>q.text==='commit'||q.text==='rollback')
    const firstExplicitLock=record.queries.find(q=>/for (?:no key )?update/i.test(q.text))
    samples.push({ workload, concurrency, ms, poolWait: record.poolWait, status: response.status,
      transactionMs:commit&&txStart!==undefined?commit.start+commit.ms-txStart:null,
      explicitLockWindowMs:firstExplicitLock&&commit?commit.start+commit.ms-firstExplicitLock.start:null,
      submissions: record.queries.length, auditSubmissions: record.queries.filter(q=>/insert into .*tenant_admin_action|insert into .*audit_outbox/i.test(q.text)).length,
      dbMs: record.queries.reduce((sum,q)=>sum+q.ms,0), queries: record.queries })
  }
  return data
}
async function create(owner, workload) {
  const created = await send(owner, '/api/communities', { slug: 'audit-bench-'+randomUUID(), name: 'Audit benchmark',
    country: 'HN', timezone: 'UTC', region: '', city: '', profile: {displayName:'Owner',bio:null} },201,'POST',workload)
  return created.tenantId
}
async function seedHistory(tenant, owner, member) {
  if(!historyVolume) return
  const rows=`select $1::uuid,case when n%2=0 then 'tenants.update' else 'community_accounts.update' end,
    case when n%2=0 then null else $3::uuid end,$2::uuid,'2020-01-01'::timestamptz+n*interval '1 microsecond',gen_random_uuid()`
  const fields='tenant_id,action,target_user_id,created_by,created_at,operation_id'
  const args=[tenant,owner.id,member.id,historyVolume]
  if(variant==='baseline') {
    await seedPool.query(`with added as (insert into public.tenant_admin_actions(${fields}) ${rows} from generate_series(1,$4::int) n returning id,action)
      insert into app_private.tenant_admin_action_categories select id,'community_account' from added where action='community_accounts.update'`,args)
  } else await seedPool.query(`insert into public.tenant_admin_actions(${fields},categories) ${rows},
    case when n%2=0 then array['community_configuration'] else array['community_account'] end from generate_series(1,$4::int) n`,args)
}
async function cycle(owner, member) {
  const tenant=await create(owner,'create'), path='/api/communities/'+tenant
  const cmd=(actor,body,workload)=>send(actor,path+'/commands',body,200,'POST',workload)
  const join=await cmd(member,{kind:'join',profile:{displayName:'Member',bio:null}})
  const revision=(await send(owner,path+'/accounts/'+member.id+'/review')).revision
  await cmd(owner,{kind:'approve',requestId:join.requestId,revision},'approval')
  await cmd(owner,{kind:'grant',target:member.id})
  await cmd(owner,{kind:'permissions',target:member.id,permissions:{can_audit_community_accounts:true}})
  await seedHistory(tenant,owner,member)
  if(outbox) await outbox.drain()
  assert.ok((await send(member,path+'/history?category=community_account',undefined,200,'GET','history-filtered')).rows.length)
  const suspendedRevision=(await send(owner,path+'/accounts/'+member.id+'/review')).revision
  await cmd(owner,{kind:'suspend',target:member.id,revision:suspendedRevision,reason:'Benchmark'},'suspension')
  await send(owner,path+'/settings',{pause_community_events:true},200,'PATCH','settings')
  await send(owner,path+'/settings',{pause_community_events:true},200,'PATCH','noop')
  await send(member,path+'/settings',{pause_community_events:false},403,'PATCH','denied')
  assert.deepEqual((await send(member,path+'/history?category=community_account',undefined,200,'GET','history-denied')).rows,[])
  for(let index=0;index<20;index++) await send(owner,path+'/details',{name:'Seed '+index},200,'PATCH')
  if(outbox) await outbox.drain()
  await send(owner,path+'/history',undefined,200,'GET','history')
  return path
}
try {
  await admin.connect()
  await localAdmin.connect()
  await admin.query('create extension if not exists pg_stat_statements with schema extensions')
  if(variant==='asynchronous') outbox=await prepareOutbox(admin,fixture.endpoint.href)
  base=await app.listen({host:'127.0.0.1',port:0})
  const lanes=[]
  for(let lane=0;lane<4;lane++) lanes.push([await user(),await user()])
  if(outbox) {
    await assert.rejects(outbox.pool.query('select * from app_private.audit_outbox'),error=>error.code==='42501')
    const runtime=await pool.connect()
    try {
      await assert.rejects(runtime.query('select app_private.publish_audit_outbox_batch()'),error=>error.code==='42501')
      await assert.rejects(runtime.query('select * from app_private.audit_outbox'),error=>error.code==='42501')
    } finally { runtime.release() }
    deliveryChecks.push('separate worker cannot read queue directly; request role cannot publish or read queue')
    const actor=lanes[0][0], apiBase=base
    const tenant=await outboxChild('api',{CT_BENCH_DB:endpoint.href,CT_BENCH_AUTH_URL:local.API_URL,
      CT_BENCH_AUTH_KEY:local.ANON_KEY,CT_BENCH_ISSUER:local.issuer},async childBase=>{
      base=childBase
      try { return await create(actor) } finally { base=apiBase }
    }), path='/api/communities/'+tenant
    assert.equal(await outbox.queued(),4)
    assert.equal((await send(actor,path+'/history')).rows.length,0)
    await send(actor,path+'/commands',{kind:'archive',archived:true})
    const snapshot=async relation=>(await admin.query(`select to_jsonb(a) as event from ${relation} a where tenant_id=$1 order by id`,[tenant])).rows
    const queued=await snapshot('app_private.audit_outbox')
    assert.equal(queued.length,5)
    const worker=await outbox.pool.connect()
    try {
      await worker.query('begin')
      assert.equal((await outbox.publish(worker)).status,'published')
      await worker.query('rollback')
    } finally { worker.release() }
    assert.deepEqual(await snapshot('app_private.audit_outbox'),queued)
    assert.deepEqual(await snapshot('public.tenant_admin_actions'),[])
    await outbox.crashDelivery()
    assert.deepEqual(await snapshot('app_private.audit_outbox'),queued)
    assert.deepEqual(await snapshot('public.tenant_admin_actions'),[])
    deliveryChecks.push('source process exit after commit, delivery process exit before commit, atomic rollback, original archive status')
    await admin.query("update auth.users set banned_until=clock_timestamp()+interval '1 hour' where id=$1",[actor.id])
    try {
      const workers=await Promise.all([outbox.publish(outbox.pool),outbox.publish(outbox.pool)])
      assert.equal(workers.filter(row=>row.status==='published').reduce((sum,row)=>sum+row.event_count,0),5)
      assert.deepEqual(await snapshot('public.tenant_admin_actions'),queued)
      assert.equal(await outbox.queued(),0)
      assert.equal((await outbox.publish(outbox.pool)).status,'idle')
    } finally { await admin.query('update auth.users set banned_until=null where id=$1',[actor.id]) }
    deliveryChecks.push('two processors, no replay duplicates, original actor/time/details despite later actor ban')
    const failedTenant=await create(actor), validTenant=await create(lanes[1][0])
    await admin.query(`create function app_private.audit_bench_delivery_fault() returns trigger language plpgsql as $$
      begin if new.tenant_id='${failedTenant}'::uuid then raise exception 'local delivery fixture'; end if; return new; end $$;
      create trigger audit_bench_delivery_fault before insert on public.tenant_admin_actions for each row execute function app_private.audit_bench_delivery_fault()`)
    try {
      const outcomes=await Promise.all([outbox.publish(outbox.pool),outbox.publish(outbox.pool)])
      assert.ok(outcomes.some(row=>row.status==='failed'))
      assert.ok(outcomes.some(row=>row.status==='published'))
      assert.equal((await admin.query('select count(*) from public.tenant_admin_actions where tenant_id=$1',[validTenant])).rows[0].count,'4')
      assert.equal(await outbox.queued(),4)
    } finally { await admin.query('drop trigger audit_bench_delivery_fault on public.tenant_admin_actions; drop function app_private.audit_bench_delivery_fault()') }
    outbox.start()
    await outbox.drain()
    assert.equal((await admin.query('select count(*) from public.tenant_admin_actions where tenant_id=$1',[failedTenant])).rows[0].count,'4')
    deliveryChecks.push('failed delivery retained, independent batch progressed, retry recovered')
    await outbox.stop()
    outbox.publications.length=0
    outbox.failures.length=0
    outbox.start()
  }
  await cycle(...lanes[0])
  recordSamples=true
  const measuredStart=performance.now()
  for(let repeat=0;repeat<4;repeat++) {
    concurrency=repeat%2 ? 4 : 1
    const paths=await Promise.all(lanes.slice(0,concurrency).map(([owner,member])=>cycle(owner,member)))
    if(concurrency===4) await Promise.all(Array.from({length:4},(_,lane)=>send(lanes[0][0],paths[0]+'/details',
      {name:`Contended ${repeat}-${lane}`},200,'PATCH','contended')))
  }
  const output=new URL('../test-results/audit-latency/',import.meta.url)
  mkdirSync(output,{recursive:true})
  if(outbox) await outbox.drain()
  const serverStatements=(await admin.query(`select query,calls::int,total_exec_time as execution_ms
    from extensions.pg_stat_statements where dbid=(select oid from pg_database where datname=current_database())
    and (query ~* '^(insert into|select).*tenant_admin_action' or query ~* '^(insert into|select).*audit_outbox') order by query`)).rows
  const report={variant,historyVolume,migrationHashes:fixture.hashes,samples,deliveryChecks,measuredWindowMs:performance.now()-measuredStart,serverStatements,
    ...(outbox && {publications:outbox.publications,failures:outbox.failures,workerMetrics:outbox.metrics})}
  writeFileSync(new URL(`${variant}-${Date.now()}.json`,output),JSON.stringify(report,null,2)+'\n')
  for(const workload of new Set(samples.map(s=>s.workload))) {
    const group=samples.filter(s=>s.workload===workload)
    console.log(workload,group.length,'submissions', [...new Set(group.map(s=>s.submissions))], 'audit', [...new Set(group.map(s=>s.auditSubmissions))],
      'mean ms', (group.reduce((sum,s)=>sum+s.ms,0)/group.length).toFixed(2))
  }
  if(outbox) console.log('delivery checks',deliveryChecks,'batches',outbox.publications.length,'max lag ms',Math.max(...outbox.publications.map(row=>row.lag_ms)), 'failures',outbox.failures.length)
} finally {
  try {
    if(outbox) await outbox.cleanup()
  } finally {
    try {
      await app.close(); await seedPool.end(); await admin.end(); fixture.cleanup()
      if(outbox) await localAdmin.query('drop role if exists ct_audit_bench_worker')
      await localAdmin.query('delete from public.user_accounts where user_id=any($1::uuid[])',[users])
      for(const id of users) assert.ifError((await authAdmin.deleteUser(id)).error)
    } finally { await localAdmin.end() }
  }
}
