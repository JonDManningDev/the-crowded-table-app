import { directoryCursors } from '../src/directory-cursors.ts'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import { staffFlags } from '../src/features/communities/types.ts'
import pg from 'pg'
import { createClient } from '@supabase/supabase-js'
import { sql } from 'kysely'
import { withEligibleActorTransaction, connectDatabase } from '../src/database.ts'
import { buildApi } from '../src/app.ts'
import { verifyBearer } from '../src/token-verifier.ts'
import { localStack } from '../../supabase/tests/local-stack.mjs'

const local = localStack()
const endpoint = new URL(process.env.DATABASE_URL)
assert.equal(endpoint.host, new URL(local.DB_URL).host)
assert.equal(endpoint.pathname, '/postgres')
const db = connectDatabase(endpoint.href)
let pauseHistoryResult
const apiDb = db.withPlugin({
  transformQuery({ node }) { return node },
  async transformResult({ result }) {
    await pauseHistoryResult?.(result.rows[0])
    return result
  },
})
const app = buildApi({ db: apiDb, verify: verifyBearer(local.API_URL, local.ANON_KEY, local.issuer), cursors: directoryCursors(randomBytes(32).toString('hex')), cleanup: () => db.destroy() })
const admin = new pg.Client({ connectionString: local.DB_URL })
const authOptions = { auth: { persistSession: false, autoRefreshToken: false } }
const authAdmin = createClient(local.API_URL, local.SERVICE_ROLE_KEY, authOptions).auth.admin
const users = [], tenants = []
async function user() {
  const email = randomUUID() + '@example.test', password = randomUUID()
  const created = await authAdmin.createUser({ email, password, email_confirm: true })
  assert.ifError(created.error)
  users.push(created.data.user.id)
  const client = createClient(local.API_URL, local.ANON_KEY, authOptions)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  assert.ifError(error)
  return { id: data.user.id, token: data.session.access_token, client }
}
let base
async function send(viewer, path, body, expected = 200, method = body ? 'POST' : 'GET') {
  const response = await fetch(base + path, { method,
    headers: { Authorization: 'Bearer ' + viewer.token, ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { body: JSON.stringify(body) }) })
  const data = await response.json()
  assert.equal(response.status, expected, JSON.stringify(data))
  return data
}
async function community(owner) {
  const data = await send(owner, '/api/communities', { slug: 'test-' + randomUUID(), name: 'API fixture',
    country: 'HN', timezone: 'UTC', region: '', city: '', profile: { displayName: 'Owner', bio: null } }, 201)
  tenants.push(data.tenantId)
  return data.tenantId
}
try {
  await admin.connect()
  base=await app.listen({host:'127.0.0.1',port:0})
  assert.equal((await fetch(base+'/health/ready')).status,200)
  const owner=await user(), cr=await user(), sr=await user(), both=await user(), manager=await user(), target=await user(), outsider=await user()
  const tenant=await community(owner), otherTenant=await community(outsider)
  const cmd=(viewer,body)=>send(viewer,'/api/communities/'+tenant+'/staff/commands',body)
  const history=(viewer,query={},scope=tenant,status=200)=>send(viewer,'/api/communities/'+scope+'/staff/commands',{kind:'audit',...query},status)
  const empty={rows:[],next:null}, exact=eventId=>({eventId})
  const noPermissions=Object.fromEntries(staffFlags.map(flag=>[flag,false]))
  const review=viewer=>send(owner,'/api/communities/'+tenant + '/staff/commands', { kind: 'reviewAccount', target: viewer.id })
  await send(owner,'/api/communities/'+tenant+'/staff/commands',{kind:'updateSettings',auto_approve_users:true},200,'POST')
  for(const viewer of [cr,sr,both,manager,target]) {
    await send(viewer, '/api/communities/'+tenant + '/accounts/me/entry-request', {profile:{displayName:'History fixture',bio:null}})
    await cmd(owner,{kind:'grantStaffAssignment',target:viewer.id})
  }
  await cmd(owner,{kind:'updateStaffPermissions',target:cr.id,permissions:{can_audit_community_accounts:true}})
  await cmd(owner,{kind:'updateStaffPermissions',target:sr.id,permissions:{can_audit_staff_accounts:true}})
  await cmd(owner,{kind:'updateStaffPermissions',target:both.id,permissions:{can_audit_community_accounts:true,can_audit_staff_accounts:true}})
  await cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_grant_staff:true,can_discipline_users:true}})
  const secret='Private suspension '+randomUUID()
  await cmd(owner,{kind:'suspendAccount',target:target.id,revision:(await review(target)).revision,reason:secret})
  const all=(await history(owner)).rows
  assert.deepEqual(all.find(r=>r.action==='tenants.insert').categories,['community_lifecycle'])
  assert.deepEqual(all.find(r=>r.action==='tenant_settings.insert').categories,['community_configuration'])
  assert.deepEqual(all.find(r=>r.action==='tenant_settings.update').categories,['community_configuration'])
  assert.ok((await history(owner,{category:'community_lifecycle'})).rows.every(r=>r.categories.includes('community_lifecycle')))
  assert.deepEqual(await history(cr,{category:'community_configuration'}),empty)
  assert.deepEqual(await history(sr,{category:'community_lifecycle'}),empty)
  const suspension=all.find(r=>r.action==='community_suspended')
  const linked=all.find(r=>r.action==='staff_revoked'&&r.operation_id===suspension.operation_id)
  assert.equal(suspension.reason,secret)
  assert.equal(linked.reason,null)
  assert.deepEqual(suspension.categories,['community_account'])
  assert.deepEqual(linked.categories,['community_account','staff_account'])
  assert.equal(linked.created_by,owner.id)
  const staffPage=await history(sr)
  assert.ok(staffPage.rows.some(r=>r.id===linked.id))
  assert.ok(!JSON.stringify(staffPage).includes(secret))
  assert.deepEqual(await history(sr,exact(suspension.id)),empty)
  assert.deepEqual(await history(sr,exact(randomUUID())),empty)
  assert.deepEqual((await history(cr,exact(suspension.id))).rows,[suspension])
  assert.deepEqual((await history(sr,exact(linked.id))).rows,[linked])
  assert.deepEqual(await history(cr,{eventId:linked.id,target:owner.id}),empty)
  assert.deepEqual(await history(cr,{eventId:suspension.id,category:'staff_account'}),empty)
  assert.deepEqual(await history(cr,{eventId:suspension.id,limit:'1',cursor:'invalid'}),{rows:[suspension],next:null})
  for(const viewer of [manager,target,outsider]) assert.deepEqual(await history(viewer),empty)
  assert.equal((await history(outsider,{cursor:'bad'},tenant,400)).code,'invalid_cursor')
  assert.deepEqual(await history(owner,{},otherTenant),empty)
  assert.deepEqual(await history(owner,{},randomUUID()),empty)
  assert.equal((await fetch(base+'/api/communities/'+tenant+'/staff/commands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'audit'})})).status,401)
  for(const query of [{limit:'0'},{limit:'101'},{category:'all'},{target:'bad'},{eventId:'bad'},{select:'*'},{actor:owner.id},{cursor:'bad'}]) await history(owner,query,tenant,400)
  const response=await fetch(base+'/api/communities/'+tenant+'/staff/commands',{method:'POST',headers:{Authorization:'Bearer '+owner.token,'Content-Type':'application/json'},body:JSON.stringify({kind:'audit'})})
  assert.equal(response.headers.get('cache-control'),'private, no-store')
  assert.deepEqual(Object.keys(suspension).sort(),['id','tenant_id','action','target_user_id','content_key','created_at','created_by','operation_id','reason','details','categories'].sort())

  // Trusted setup simulates preserved legacy records, with equal microsecond times.
  const legacy=[]
  for(const [action,categories] of [['tenant_staff_assignments.insert',['community_account','staff_account']],['tenant_staff_assignments.update',['staff_account']],['tenants.update',['community_configuration']]]) {
    const id=randomUUID(), operation=randomUUID()
    await admin.query("insert into public.tenant_admin_actions(id,tenant_id,action,target_user_id,created_by,created_at,operation_id,categories) values($1,$2,$3,$4,$5,'2020-01-02T03:04:05.123456Z',$6,$7)",[id,tenant,action,target.id,owner.id,operation,categories])
    legacy.push({id,action,categories,operation})
  }
  for(const event of legacy) {
    const row=(await history(owner,exact(event.id))).rows[0]
    assert.equal(row.action,event.action)
    assert.equal(row.created_at,'2020-01-02T03:04:05.123456Z')
    assert.equal(row.created_by,owner.id)
    assert.equal(row.operation_id,event.operation)
    assert.deepEqual(row.categories,event.categories)
    assert.equal((await history(cr,exact(event.id))).rows.length,event.categories.includes('community_account')?1:0)
    assert.equal((await history(sr,exact(event.id))).rows.length,event.categories.includes('staff_account')?1:0)
  }
  await cmd(owner,{kind:'clearAccountRestriction',target:target.id,revision:(await review(target)).revision})
  await cmd(owner,{kind:'reappointStaff',target:target.id,permissions:noPermissions})
  await send(target, '/api/communities/'+tenant + '/accounts/me/deactivate', undefined, 200, 'POST')
  await send(target, '/api/communities/'+tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  await cmd(owner,{kind:'revokeStaffAssignment',target:target.id,reason:'Independent staff revocation'})
  const paused=(await history(owner,{target:target.id})).rows.find(r=>r.action==='staff_revoked'&&r.details.before_status==='paused')
  assert.deepEqual(paused.categories,['staff_account'])
  assert.deepEqual(await history(cr,exact(paused.id)),empty)
  assert.equal((await history(sr,exact(paused.id))).rows[0].reason,'Independent staff revocation')
  assert.deepEqual(await history(sr,exact(suspension.id)),empty)

  // Filtering precedes pagination; both flags never duplicate a dual event.
  for(const viewer of [owner,cr,sr,both]) {
    for(const filters of [{},{target:target.id},{category:'community_account'},{category:'staff_account',target:target.id}]) {
      const whole=(await history(viewer,{...filters,limit:'100'})).rows
      const ids=[]
      let cursor
      do {
        const part=await history(viewer,{...filters,limit:'2',...(cursor?{cursor}:{})})
        ids.push(...part.rows.map(r=>r.id))
        cursor=part.next
      } while(cursor)
      assert.deepEqual(ids,whole.map(r=>r.id))
      assert.equal(new Set(ids).size,ids.length)
    }
  }
  const first=await history(sr,{limit:'1'})
  assert.ok(first.next)
  for(const [viewer,query,scope] of [[cr,{cursor:first.next},tenant],[sr,{cursor:first.next},otherTenant],[sr,{cursor:first.next,target:target.id},tenant],[sr,{cursor:first.next,category:'staff_account'},tenant]]) await history(viewer,query,scope,400)
  const invalidDate=JSON.parse(Buffer.from(first.next,'base64url').toString())
  for(const time of ['2026-02-31T00:00:00.000000Z','0000-01-01T00:00:00.000000Z']) {
    invalidDate[4]=time
    await history(sr,{cursor:Buffer.from(JSON.stringify(invalidDate)).toString('base64url')},tenant,400)
  }
  await cmd(owner,{kind:'updateStaffPermissions',target:sr.id,permissions:{can_audit_staff_accounts:false}})
  assert.deepEqual(await history(sr,{cursor:first.next}),empty)
  await cmd(owner,{kind:'updateStaffPermissions',target:sr.id,permissions:{can_audit_staff_accounts:true}})
  assert.ok((await history(sr,{cursor:first.next})).rows.length)

  // A larger timeline proves the default/max bounds and permits a different
  // page size after a cursor, without losing sub-millisecond ordering.
  await admin.query(`insert into public.tenant_admin_actions(tenant_id,action,target_user_id,created_by,created_at,operation_id,categories)
    select $1,'tenant_staff_assignments.update',$2,$3,
      '2019-01-01T00:00:00.000001Z'::timestamptz+n*interval '1 microsecond',gen_random_uuid(),array['staff_account']
    from generate_series(1,105) n`,[tenant,target.id,owner.id])
  const defaultPage=await history(sr)
  assert.equal(defaultPage.rows.length,50)
  assert.ok(defaultPage.next)
  const maxPage=await history(sr,{limit:'100'})
  assert.equal(maxPage.rows.length,100)
  const remainder=await history(sr,{cursor:defaultPage.next,limit:'100'})
  assert.deepEqual([...defaultPage.rows,...remainder.rows].slice(0,100),maxPage.rows)
  assert.equal(remainder.next,null)
  assert.equal(new Set([...defaultPage.rows,...remainder.rows].map(row=>row.id)).size,defaultPage.rows.length+remainder.rows.length)

  // Omit API audience predicates: runtime facts need no actor or tenant scope.
  // Semantic privacy belongs to the API; writes retain scope and provenance.
  const raw=(viewer,scope=tenant)=>db.transaction().execute(async tx=>{
    if(viewer) await sql`select set_config('request.jwt.claim.sub',${viewer.id},true)`.execute(tx)
    if(scope) await sql`select set_config('ct.tenant_id',${scope},true)`.execute(tx)
    return (await sql`select id,tenant_id,reason from public.tenant_admin_actions where tenant_id in (${tenant},${otherTenant}) order by id`.execute(tx)).rows
  })
  assert.ok((await raw(null,null)).some(r=>r.id===suspension.id&&r.reason===secret))
  assert.ok((await raw(sr,null)).some(r=>r.id===suspension.id&&r.reason===secret))
  assert.ok((await raw(manager)).some(r=>r.id===suspension.id))
  assert.ok((await raw(outsider)).some(r=>r.id===suspension.id))
  assert.ok((await raw(sr)).some(r=>r.id===suspension.id&&r.reason===secret))
  assert.ok((await raw(cr)).some(r=>r.id===suspension.id&&r.reason===secret))
  assert.ok((await raw(owner)).some(r=>r.id===legacy[2].id))
  assert.ok((await raw(owner)).some(r=>r.tenant_id===otherTenant))
  await assert.rejects(withEligibleActorTransaction(db, { actorId: owner.id, requestId: randomUUID() },async tx=>{
    await sql`select set_config('ct.tenant_id',${tenant},true)`.execute(tx)
    await sql`insert into public.tenant_admin_actions(tenant_id,target_user_id,action,details,categories)
      values(${tenant},${target.id},'staff_revoked',
        '{"before_status":"active","after_status":"revoked","report_evidence":"private"}'::jsonb,array['staff_account'])`.execute(tx)
  }),error=>error.code==='23514')
  await db.transaction().execute(async tx=>{
    await sql`select set_config('request.jwt.claim.sub',${sr.id},true),set_config('ct.tenant_id',${tenant},true)`.execute(tx)
    assert.deepEqual((await sql`select categories from public.tenant_admin_actions where id=${suspension.id}`.execute(tx)).rows[0].categories,['community_account'])
    assert.equal((await sql`select to_regprocedure('app_private.can_read_account_action(uuid,uuid)') as retired`.execute(tx)).rows[0].retired,null)
  })
  // Storage guarantees are independent of API semantic correctness. These
  // probes use the actual runtime login and never commit fixture events.
  const runtime = work => withEligibleActorTransaction(db, { actorId: owner.id, requestId: randomUUID() }, async tx => {
    await sql`select set_config('ct.tenant_id',${tenant},true)`.execute(tx)
    return work(tx)
  })
  for (const statement of [
    sql`update public.tenant_admin_actions set reason='forged' where id=${suspension.id}`,
    sql`delete from public.tenant_admin_actions where id=${suspension.id}`,
    sql`truncate public.tenant_admin_actions`,
    sql`update public.tenant_admin_actions set categories=array['staff_account'] where id=${suspension.id}`,
    sql`insert into public.tenant_admin_actions(tenant_id,action,created_by) values(${tenant},'tenants.update',${outsider.id})`,
  ]) await assert.rejects(runtime(tx=>statement.execute(tx)),error=>error.code==='42501')
  for (const [statement,code] of [
    [sql`insert into public.tenant_admin_actions(tenant_id,action,target_user_id,details,categories)
      values(${tenant},'staff_created',${randomUUID()},'{"after_status":"active"}'::jsonb,array['staff_account'])`,'23503'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action,details,categories)
      values(${tenant},'staff_created','{"after_status":true}'::jsonb,array['staff_account'])`,'23514'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action,details,categories)
      values(${tenant},'community_join_requested','{"request_id":"invalid"}'::jsonb,array['community_account'])`,'22P02'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action,categories) values(${tenant},'unknown.event',array['community_configuration'])`,'23503'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action) values(${tenant},'tenants.update')`,'23502'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action,categories) values(${tenant},'tenants.update',array[]::text[])`,'23514'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action,categories) values(${tenant},'tenants.update',array['unknown'])`,'23514'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action,categories) values(${tenant},'tenants.update',array['staff_account','staff_account'])`,'23514'],
    [sql`insert into public.tenant_admin_actions(tenant_id,action,categories) values(${tenant},'tenants.update',array['staff_account',null])`,'23514'],
  ]) await assert.rejects(runtime(tx=>statement.execute(tx)),error=>error.code===code)
  await assert.rejects(runtime(async tx=>{
    // A structurally valid but semantically wrong reason/category is possible
    // for a defective trusted writer. PostgreSQL does not certify semantics.
    const row=(await sql`insert into public.tenant_admin_actions(tenant_id,action,reason,categories)
      values(${tenant},'tenants.update','Runtime semantic probe',array['staff_account']) returning id,created_by,operation_id,categories`.execute(tx)).rows[0]
    assert.equal(row.created_by,owner.id);assert.ok(row.operation_id)
    assert.deepEqual(row.categories,['staff_account'])
    await sql`select set_config('ct.tenant_id',${otherTenant},true)`.execute(tx)
    await assert.rejects(sql`insert into public.tenant_admin_actions(tenant_id,action,categories) values(${tenant},'tenants.update',array['community_configuration'])`.execute(tx),error=>error.code==='42501')
    throw Error('rollback storage probe')
  }),/rollback storage probe/)
  for(const viewer of [owner,sr,cr]) {
    for(const select of ['*','id,reason','id,tenant_admin_action_categories(*)']) assert.ok((await viewer.client.from('tenant_admin_actions').select(select).eq('tenant_id',tenant)).error)
    assert.ok((await viewer.client.from('tenants').select('id,tenant_admin_actions(*)').eq('id',tenant)).error)
    assert.ok((await viewer.client.schema('app_private').from('tenant_admin_action_categories').select('*')).error)
  }
  assert.ok((await createClient(local.API_URL,local.ANON_KEY,authOptions).from('tenant_admin_actions').select('id')).error)
  await admin.query('begin')
  try {
    await admin.query('create extension if not exists pg_graphql')
    await admin.query('set local role authenticated')
    await admin.query("select set_config('request.jwt.claim.sub',$1,true)",[owner.id])
    const resolve=async q=>(await admin.query('select graphql.resolve($1) as result',[q])).rows[0].result
    assert.equal((await resolve('{__typename}')).data.__typename,'Query')
    assert.ok((await resolve('{community_accountsCollection{edges{node{tenant_id}}}}')).errors?.length)
    const denied=await resolve('{ tenant_admin_actionsCollection { edges { node { id reason } } } }')
    assert.ok(denied.errors?.length&&!denied.data?.tenant_admin_actionsCollection)
  } finally { await admin.query('rollback') }

  await send(sr, '/api/communities/'+tenant + '/accounts/me/deactivate', undefined, 200, 'POST')
  await send(sr, '/api/communities/'+tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  assert.deepEqual(await history(sr),empty)
  assert.ok((await raw(sr)).some(r=>r.id===suspension.id))
  await cmd(owner,{kind:'resumeStaffAssignment',target:sr.id})
  await cmd(owner,{kind:'suspendAccount',target:sr.id,revision:(await review(sr)).revision,reason:'Reader suspended'})
  assert.deepEqual(await history(sr),empty)
  assert.ok((await raw(sr)).some(r=>r.id===suspension.id))
  await cmd(owner,{kind:'clearAccountRestriction',target:sr.id,revision:(await review(sr)).revision})
  await cmd(owner,{kind:'reappointStaff',target:sr.id,permissions:{...noPermissions,can_audit_staff_accounts:true}})
  await send(sr, '/api/communities/'+tenant + '/accounts/me/deactivate', undefined, 200, 'POST')
  assert.deepEqual(await history(sr),empty)
  assert.ok((await raw(sr)).some(r=>r.id===suspension.id))
  await send(sr, '/api/communities/'+tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  await cmd(owner,{kind:'resumeStaffAssignment',target:sr.id})
  await cmd(owner,{kind:'revokeStaffAssignment',target:sr.id})
  assert.deepEqual(await history(sr),empty)
  assert.ok((await raw(sr)).some(r=>r.id===suspension.id))
  await cmd(owner,{kind:'reappointStaff',target:sr.id,permissions:{...noPermissions,can_audit_staff_accounts:true}})
  await admin.query("update auth.users set banned_until=now()+interval '1 hour' where id=$1",[sr.id])
  await history(sr,{},tenant,403)
  assert.equal((await history(sr,{cursor:'bad'},tenant,403)).code,'ineligible')
  assert.ok((await raw(sr)).some(r=>r.id===suspension.id),'runtime facts do not depend on caller eligibility; HTTP still denies the banned actor')
  await admin.query('update auth.users set banned_until=null where id=$1',[sr.id])
  // The read must complete against committed data while the change holds the root.
  async function duringLockedChange(change, read) {
    await admin.query('begin')
    let response
    try {
      await admin.query('select id from public.tenants where id=$1 for update',[tenant])
      await change()
      response=read()
      let done=false
      const finish=()=>{done=true}
      response.then(finish,finish)
      const deadline=Date.now()+4000
      while(!done) {
        const {waiting}=(await admin.query("select exists(select from pg_stat_activity where usename='ct_api' and pg_backend_pid()=any(pg_blocking_pids(pid))) as waiting")).rows[0]
        assert.equal(waiting,false,'history must complete while the community write holds the root')
        assert.ok(Date.now()<deadline,'history must complete before the change commits')
        await new Promise(resolve=>setTimeout(resolve,10))
      }
      const result=await response
      await admin.query('commit')
      return result
    } finally {
      await admin.query('rollback')
      await response?.catch(()=>{})
    }
  }

  const previousCursor=(await history(sr,{limit:'1'})).next
  assert.ok(previousCursor)
  const nextPage={cursor:previousCursor,limit:'1'}
  const permittedPage=await history(sr,nextPage)
  const permittedExact={rows:[linked],next:null}
  assert.equal(permittedPage.rows.length,1)
  // Deactivation pauses an active assignment, retaining its audit permission.
  assert.deepEqual(await duringLockedChange(async ()=>{
    await admin.query("update public.community_accounts set standing='inactive' where tenant_id=$1 and user_id=$2",[tenant,sr.id])
    await admin.query("update public.tenant_staff_assignments set status='paused' where tenant_id=$1 and user_id=$2",[tenant,sr.id])
  },
    ()=>Promise.all([history(sr,exact(linked.id)),history(sr,nextPage)])),[permittedExact,permittedPage])
  assert.deepEqual(await history(sr,exact(linked.id)),empty)
  assert.deepEqual(await history(sr,nextPage),empty)
  await send(sr, '/api/communities/'+tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  await cmd(owner,{kind:'resumeStaffAssignment',target:sr.id})
  assert.deepEqual(await duringLockedChange(
    ()=>admin.query('update public.tenant_staff_assignments set can_audit_staff_accounts=false where tenant_id=$1 and user_id=$2',[tenant,sr.id]),
    ()=>Promise.all([history(sr,exact(linked.id)),history(sr,nextPage)])),[permittedExact,permittedPage])
  assert.deepEqual(await history(sr,exact(linked.id)),empty)
  assert.deepEqual(await history(sr,nextPage),empty)
  await cmd(owner,{kind:'updateStaffPermissions',target:sr.id,permissions:{can_audit_staff_accounts:true}})
  assert.deepEqual(await duringLockedChange(
    ()=>admin.query("update public.tenants set operational_status='archived' where id=$1",[tenant]),
    ()=>history(sr,nextPage)),permittedPage)
  assert.deepEqual(await history(sr,exact(linked.id)),empty)
  assert.deepEqual(await history(sr,nextPage),empty)
  assert.deepEqual(await history(cr),empty)
  assert.ok((await raw(sr)).some(r=>r.id===suspension.id))
  assert.ok((await raw(cr)).some(r=>r.id===suspension.id))
  assert.equal((await history(owner,exact(suspension.id))).rows[0].reason,secret)
  assert.ok((await raw(owner)).some(r=>r.id===suspension.id))
  await cmd(owner,{kind: 'restoreCommunity'})

  // Hold a selected result before delivery while a real command commits.
  async function changeBeforeDelivery(change, query=exact(linked.id), expected=permittedExact) {
    const selected=Promise.withResolvers(), deliver=Promise.withResolvers()
    pauseHistoryResult=async row=>{
      if(row?.id!==expected.rows[0].id || !Array.isArray(row.categories)) return
      pauseHistoryResult=undefined
      selected.resolve()
      await deliver.promise
    }
    const reader=history(sr,query)
    try {
      await Promise.race([selected.promise,reader.then(()=>assert.fail('History ended before the result barrier'))])
      await change()
      assert.deepEqual(await history(sr,exact(linked.id)),empty)
      assert.deepEqual(await history(sr,nextPage),empty)
    } finally {
      pauseHistoryResult=undefined
      deliver.resolve()
      await reader
    }
    assert.deepEqual(await reader,expected)
  }
  await changeBeforeDelivery(()=>cmd(owner,{kind: 'archiveCommunity'}))
  await cmd(owner,{kind: 'restoreCommunity'})
  await changeBeforeDelivery(()=>cmd(owner,{kind:'updateStaffPermissions',target:sr.id,permissions:{can_audit_staff_accounts:false}}))
  await cmd(owner,{kind:'updateStaffPermissions',target:sr.id,permissions:{can_audit_staff_accounts:true}})
  await changeBeforeDelivery(()=>send(sr, '/api/communities/'+tenant + '/accounts/me/deactivate', undefined, 200, 'POST'),nextPage,permittedPage)
  console.log('PASS history categories, exact lookup and disciplinary reason isolation; legacy preservation, pagination, current eligibility, browser/GraphQL/runtime bypasses and both permission/archive/auditor-standing snapshot orders')
} finally {
  try {
    await admin.query('begin')
    await admin.query('set local session_replication_role=replica')
    await admin.query('delete from app_private.community_account_requests where tenant_id=any($1::uuid[])',[tenants])
    for (const table of ['community_account_permissions','community_account_preferences','tenant_admin_actions','community_account_profiles','community_accounts','tenant_staff_assignments','tenant_settings']) {
      await admin.query('delete from public.' + table + ' where tenant_id=any($1::uuid[])', [tenants])
    }
    await admin.query('delete from public.tenants where id=any($1::uuid[])', [tenants])
    await admin.query('delete from public.user_accounts where user_id=any($1::uuid[])', [users])
    await admin.query('commit')
    for (const id of users) assert.ifError((await authAdmin.deleteUser(id)).error)
  } finally { await app.close(); await admin.end() }
}
