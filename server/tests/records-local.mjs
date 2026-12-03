import { directoryCursors } from '../src/directory-cursors.ts'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import pg from 'pg'
import { createClient } from '@supabase/supabase-js'
import { sql } from 'kysely'
import { withEligibleActorTransaction, connectDatabase } from '../src/database.ts'
import { setParticipantPermission } from '../src/features/communities/service.ts'
import { staffFlags } from '../src/features/communities/types.ts'
import { buildApi } from '../src/app.ts'
import { verifyBearer } from '../src/token-verifier.ts'
import { localStack } from '../../supabase/tests/local-stack.mjs'

const local = localStack()
const endpoint = new URL(process.env.DATABASE_URL)
assert.equal(endpoint.host, new URL(local.DB_URL).host)
assert.equal(endpoint.pathname, '/postgres')
const db = connectDatabase(endpoint.href)
let pauseRecordResult
const apiDb = db.withPlugin({
  transformQuery({ node }) { return node },
  async transformResult({ result }) {
    await pauseRecordResult?.(result.rows[0])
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
async function http(viewer,path,method='GET',body,status=200) {
  const response=await fetch(base+path,{method,headers:{...(viewer?{Authorization:'Bearer '+viewer.token}:{}),
    ...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})
  const data=await response.json()
  assert.equal(response.status,status,JSON.stringify(data))
  assert.equal(response.headers.get('cache-control'),path.startsWith('/api/public/')?'no-store':'private, no-store')
  return data
}
try {
  await admin.connect()
  base=await app.listen({host:'127.0.0.1',port:0})
  assert.equal((await fetch(base+'/health/ready')).status,200)
  const owner=await user(), grant=await user(), manager=await user(), member=await user(), pending=await user(), outsider=await user()
  const tenant=await community(owner), otherTenant=await community(outsider)
  const path='/api/communities/'+tenant
  const cmd=(actor,body,status=200)=>http(actor,path+'/staff/commands','POST',body,status)
  const staff=(actor,userId,status=200)=>cmd(actor,{kind:'readStaff',userId},status)
  const permissions=(actor,userId,value,status=200)=>cmd(actor,value===undefined?{kind:'readParticipantPermissions',userId}:{kind:'updateParticipantPermissions',userId,can_post_public_events:value},status)
  const ownPermissions=(actor,status=200)=>http(actor,path+'/accounts/me/permissions','GET',undefined,status)
  const listKind=kind=>kind==='staff'?'listStaff':'listParticipantPermissions'
  const list=(actor,kind,query='',status=200)=>cmd(actor,{kind:listKind(kind),...Object.fromEntries(new URLSearchParams(query))},status)
  const join={ profile:{displayName:'Records fixture',bio:null}}
  await http(pending, path + '/accounts/me/entry-request', 'POST', join)
  await http(owner,path+'/staff/commands','POST',{kind:'updateSettings',auto_approve_users:true})
  for(const actor of [grant,manager,member]) await http(actor, path + '/accounts/me/entry-request', 'POST', join)
  for(const actor of [grant,manager]) await cmd(owner,{kind:'grantStaffAssignment',target:actor.id})
  await cmd(owner,{kind:'updateStaffPermissions',target:grant.id,permissions:{can_grant_staff:true,can_audit_staff_accounts:true}})
  await cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_manage_community_permissions:true,can_audit_community_accounts:true}})
  const metadata=['tenant_id','user_id','created_at','updated_at','created_by','updated_by']
  const expectedStaff=[...metadata,'role','status',...staffFlags].sort()
  const expectedPermissions=[...metadata,'can_post_public_events'].sort()
  for(const actor of [owner,grant]) {
    assert.deepEqual(Object.keys(await staff(actor,manager.id)).sort(),expectedStaff)
    assert.equal((await list(actor,'staff')).rows.length,3)
  }
  for(const actor of [manager,grant]) assert.equal((await staff(actor,actor.id)).status,'active')
  if(manager.id.toUpperCase()!==manager.id) await staff(manager,manager.id.toUpperCase(),404)
  for(const actor of [manager,member,pending,outsider]) {
    await staff(actor,owner.id,404);await list(actor,'staff','',404)
  }
  await staff(member,member.id,404)
  for(const actor of [owner,manager]) {
    assert.deepEqual(Object.keys(await permissions(actor,pending.id)).sort(),expectedPermissions)
    assert.equal((await list(actor,'participant-permissions')).rows.length,5)
  }
  for(const actor of [grant,member,pending]) {
    assert.deepEqual(Object.keys(await ownPermissions(actor)).sort(),expectedPermissions)
    assert.equal((await ownPermissions(actor)).can_post_public_events,false)
    await permissions(actor,actor.id,undefined,404)
    await permissions(actor,owner.id,undefined,404)
    await permissions(actor,actor.id,true,403)
    await list(actor,'participant-permissions','',404)
  }
  if(pending.id.toUpperCase()!==pending.id) await permissions(pending,pending.id.toUpperCase(),undefined,404)
  await ownPermissions(outsider,404)
  await permissions(outsider,outsider.id,undefined,404)
  const missingPath='/api/communities/'+randomUUID()
  for(const body of [{kind:'readStaff',userId:owner.id},{kind:'listStaff'},{kind:'listParticipantPermissions'},{kind:'readParticipantPermissions',userId:member.id}]) {
    await cmd(null,body,401)
    await cmd({token:'invalid'},body,401)
    await http(owner,'/api/communities/'+otherTenant+'/staff/commands','POST',body,404)
    assert.equal((await http(owner,missingPath+'/staff/commands','POST',body,404)).code,'missing')
  }
  await ownPermissions(null,401);await ownPermissions({token:'invalid'},401)
  await http(owner,'/api/communities/'+otherTenant+'/accounts/me/permissions','GET',undefined,404)
  await http(owner,missingPath+'/accounts/me/permissions','GET',undefined,404)
  assert.equal((await http(owner,missingPath+'/staff/commands','POST',{kind:'updateParticipantPermissions',userId:member.id,can_post_public_events:true},404)).code,'missing')
  await permissions(manager,outsider.id,true,404)
  await http(owner,'/api/communities/'+otherTenant+'/staff/commands','POST',{kind:'updateParticipantPermissions',userId:outsider.id,can_post_public_events:true},403)
  for(const body of [{},{can_post_public_events:'true'},{can_post_public_events:true,user_id:outsider.id},
    {can_post_public_events:true,created_by:owner.id},{can_grant_staff:true},{can_post_public_events:true,standing:'approved'}]) {
    await cmd(manager,{kind:'updateParticipantPermissions',userId:member.id,...body},400)
  }
  await send(owner,path+'/staff/'+member.id,{status:'active'},404,'PATCH')
  await staff(owner,randomUUID(),404)
  await permissions(owner,randomUUID(),undefined,404)
  await list(owner,'staff','?limit=0',400);await list(owner,'staff','?limit=101',400)
  await list(owner,'staff','?target='+member.id,400);await list(owner,'staff','?cursor=garbage',400)
  for(const kind of ['staff','participant-permissions']) {
    const records=(await list(owner,kind)).rows
    const all=records.map(r=>r.user_id)
    for(const row of records) {
      const exact=kind==='staff'?await staff(owner,row.user_id):await permissions(owner,row.user_id)
      assert.deepEqual(row,exact)
      for(const field of ['created_at','updated_at']) assert.equal(row[field],new Date(row[field]).toISOString())
    }
    const collected=[];let next=null
    do {
      const page=await list(owner,kind,'?limit=1'+(next?'&cursor='+next:''))
      collected.push(...page.rows.map(r=>r.user_id));next=page.next
      if(next) {
        await list(kind==='staff'?grant:manager,kind,'?cursor='+next,400)
        await list(owner,kind==='staff'?'participant-permissions':'staff','?cursor='+next,400)
        await http(outsider,'/api/communities/'+otherTenant+'/staff/commands','POST',{kind:listKind(kind),cursor:next},400)
      }
    } while(next)
    assert.deepEqual(collected,all);assert.deepEqual([...all].sort(),all)
    assert.equal((await list(owner,kind,'?limit=100')).next,null)
    const afterAll=Buffer.from(JSON.stringify([owner.id,tenant,kind==='staff'?'staff':'participant','ffffffff-ffff-ffff-ffff-ffffffffffff'])).toString('base64url')
    assert.deepEqual(await list(owner,kind,'?cursor='+afterAll),{rows:[],next:null})
  }
  async function duringLockedChange(change,read) {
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
        assert.equal(waiting,false,'record reads must complete while the community write holds the root')
        assert.ok(Date.now()<deadline,'record reads must complete before the change commits')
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

  async function changeBeforeDelivery(field,read,expected,change,verify) {
    const selected=Promise.withResolvers(), deliver=Promise.withResolvers()
    let remaining=expected.length
    pauseRecordResult=async row=>{
      if(row?.tenant_id!==tenant || !Object.hasOwn(row,field)) return
      if(--remaining===0) {
        pauseRecordResult=undefined
        selected.resolve()
      }
      await deliver.promise
    }
    const reader=read()
    let mutation,timer
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Record snapshots and the overlapping command must complete before delivery')),4000)})
    try {
      await Promise.race([selected.promise,reader.then(()=>assert.fail('Record reads ended before the result barrier')),deadline])
      mutation=change()
      await Promise.race([mutation,deadline])
      await Promise.race([verify(),deadline])
    } finally {
      clearTimeout(timer)
      pauseRecordResult=undefined
      deliver.resolve()
      await Promise.allSettled([reader,mutation])
    }
    assert.deepEqual(await reader,expected)
  }

  const staffCursor=(await list(grant,'staff','?limit=1')).next
  assert.ok(staffCursor)
  const staffPage='?limit=1&cursor='+staffCursor
  const readStaff=()=>Promise.all([staff(grant,manager.id),list(grant,'staff',staffPage)])
  const verifyStaffRevocation=async()=>{
    await staff(grant,manager.id,404)
    await list(grant,'staff',staffPage,404)
    assert.equal((await list(grant,'staff','?cursor=garbage',404)).code,'missing')
    assert.equal((await staff(grant,grant.id)).can_grant_staff,false)
  }
  const permittedStaff=await readStaff()
  assert.deepEqual(await duringLockedChange(
    ()=>admin.query('update public.tenant_staff_assignments set can_grant_staff=false where tenant_id=$1 and user_id=$2',[tenant,grant.id]),
    readStaff),permittedStaff)
  await verifyStaffRevocation()
  await cmd(owner,{kind:'updateStaffPermissions',target:grant.id,permissions:{can_grant_staff:true}})
  await changeBeforeDelivery('can_grant_staff',readStaff,await readStaff(),
    ()=>cmd(owner,{kind:'updateStaffPermissions',target:grant.id,permissions:{can_grant_staff:false}}),verifyStaffRevocation)
  await cmd(owner,{kind:'updateStaffPermissions',target:grant.id,permissions:{can_grant_staff:true}})
  const priorReview=await cmd(owner, { kind: 'reviewAccount', target: grant.id })
  const changed=await permissions(manager,grant.id,true)
  assert.equal(changed.can_post_public_events,true);assert.equal(changed.updated_by,manager.id)
  assert.equal((await staff(grant,grant.id)).can_manage_community_permissions,false)
  const repeated=await permissions(manager,grant.id,true)
  assert.deepEqual(repeated,changed)
  assert.deepEqual(await cmd(owner, { kind: 'reviewAccount', target: grant.id }),priorReview,'permission writes preserve account revisions')
  await permissions(manager,randomUUID(),true,404)
  const audit=(await admin.query("select a.* from public.tenant_admin_actions a where a.tenant_id=$1 and a.action='community_permissions_changed'",[tenant])).rows
  assert.equal(audit.length,1);assert.deepEqual(audit[0].details,{before:false,after:true})
  assert.deepEqual(audit[0].categories,['community_account']);assert.equal(audit[0].created_by,manager.id)
  assert.equal(audit[0].target_user_id,grant.id);assert.equal(audit[0].reason,null);assert.ok(audit[0].operation_id)
  assert.equal((await http(grant,path+'/staff/commands','POST',{kind:'audit',eventId:audit[0].id})).rows.length,0)
  assert.equal((await http(manager,path+'/staff/commands','POST',{kind:'audit',eventId:audit[0].id})).rows.length,1)
  await assert.rejects(withEligibleActorTransaction(db, { actorId: manager.id, requestId: randomUUID() },async (tx, auditEvents)=>{
    await setParticipantPermission(tx,manager.id,tenant,grant.id,false, auditEvents);throw Error('injected rollback')
  }, { initialTenantId: tenant }),/injected rollback/)
  assert.deepEqual(await permissions(manager,grant.id),changed)
  assert.equal((await admin.query("select count(*)::int n from public.tenant_admin_actions where tenant_id=$1 and action='community_permissions_changed'",[tenant])).rows[0].n,1)
  await assert.rejects(withEligibleActorTransaction(db, { actorId: manager.id, requestId: randomUUID() },
    (tx, auditEvents) => setParticipantPermission(tx, manager.id, tenant, grant.id, false, auditEvents), { initialTenantId: otherTenant }),
    error => error.statusCode === 404 && error.message === 'missing')
  assert.deepEqual(await permissions(manager, grant.id), changed,
    'the participant-permission helper must keep the transaction in its initial tenant')
  // API policies own participant product authority. A scoped trusted runtime
  // writer retains storage access; prove that boundary and roll the probe back.
  await assert.rejects(withEligibleActorTransaction(db, { actorId: member.id, requestId: randomUUID() },async tx=>{
    await sql`select set_config('ct.tenant_id',${tenant},true)`.execute(tx)
    assert.equal((await sql`select user_id from public.community_account_permissions where tenant_id=${tenant}`.execute(tx)).rows.length,5)
    assert.equal((await sql`update public.community_account_permissions set can_post_public_events=true where tenant_id=${tenant} and user_id=${member.id}`.execute(tx)).numAffectedRows,1n)
    assert.equal((await sql`update public.community_account_permissions set can_post_public_events=true where tenant_id=${otherTenant}`.execute(tx)).numAffectedRows,0n)
    throw Error('rollback trusted-writer probe')
  }),/rollback trusted-writer probe/)
  for(const field of ['user_id','tenant_id','created_by','updated_by']) await assert.rejects(withEligibleActorTransaction(db, { actorId: manager.id, requestId: randomUUID() },async tx=>{
    await sql`select set_config('ct.tenant_id',${tenant},true)`.execute(tx)
    await sql`update public.community_account_permissions set ${sql.id(field)}=${member.id} where tenant_id=${tenant}`.execute(tx)
  }),error=>error.code==='42501')
  await assert.rejects(withEligibleActorTransaction(db, { actorId: manager.id, requestId: randomUUID() },async tx=>{
    await sql`select set_config('ct.tenant_id',${tenant},true)`.execute(tx)
    await sql`insert into public.tenant_admin_actions(tenant_id,target_user_id,action,details,reason,categories)
      values(${tenant},${member.id},'community_permissions_changed','{"before":false,"after":true}', repeat('x',2001),array['community_account'])`.execute(tx)
  }),error=>error.code==='23514')
  for(const actor of [owner,grant,manager,member]) for(const relation of ['tenant_staff_assignments','community_account_permissions']) {
    assert.equal((await actor.client.from(relation).select('*')).error?.code,'42501')
    assert.equal((await actor.client.from(relation).update(relation==='tenant_staff_assignments'?{can_grant_staff:true}:{can_post_public_events:true}).eq('tenant_id',tenant)).error?.code,'42501')
    assert.ok((await actor.client.from('community_accounts').select('tenant_id,'+relation+'(*)')).error)
  }
  assert.ok((await owner.client.schema('app_private').rpc('can_manage_account_records',{p_tenant:tenant,p_kind:'participant'})).error)
  await admin.query('begin')
  try {
    await admin.query('create extension if not exists pg_graphql');await admin.query('set local role authenticated')
    await admin.query("select set_config('request.jwt.claim.sub',$1,true)",[owner.id])
    const resolve=async q=>(await admin.query('select graphql.resolve($1) as result',[q])).rows[0].result
    assert.equal((await resolve('{__typename}')).data.__typename,'Query')
    assert.ok((await resolve('{community_accountsCollection{edges{node{tenant_id}}}}')).errors?.length)
    for(const relation of ['tenant_staff_assignments','community_account_permissions']) {
      assert.ok((await resolve('{'+relation+'Collection{edges{node{user_id}}}}')).errors?.length)
      assert.ok((await resolve('mutation { update'+relation+'Collection(set:{'+(relation==='tenant_staff_assignments'?'can_grant_staff':'can_post_public_events')+':true},atMost:1){affectedCount}}')).errors?.length)
    }
  } finally {await admin.query('rollback')}
  // Pending, suspended and inactive targets retain stored participant permissions.
  const pendingRequest=await http(pending,path+'/accounts/me/entry-request')
  for(const actor of [pending,member]) assert.equal((await permissions(manager,actor.id,true)).can_post_public_events,true)
  assert.deepEqual(await http(pending,path+'/accounts/me/entry-request'),pendingRequest,'permission writes preserve pending request identity')
  await cmd(owner,{kind:'suspendAccount',target:member.id,revision:(await http(owner,path + '/staff/commands', 'POST', { kind: 'reviewAccount', target: member.id })).revision})
  assert.equal((await ownPermissions(member)).can_post_public_events,true)
  await permissions(member,member.id,false,403)
  await http(member, path + '/accounts/me/deactivate', 'POST', undefined, 200)
  assert.equal((await ownPermissions(member)).can_post_public_events,true)
  assert.equal((await permissions(manager,member.id,false)).can_post_public_events,false)
  await http(grant, path + '/accounts/me/deactivate', 'POST', undefined, 200)
  await staff(grant,grant.id,404);assert.equal((await staff(owner,grant.id)).status,'paused');await list(grant,'staff','',404)
  await http(grant, path + '/accounts/me/reactivate', 'POST', undefined, 200)
  await list(grant,'staff','',404);await cmd(owner,{kind:'resumeStaffAssignment',target:grant.id})
  assert.equal((await list(grant,'staff')).rows.length,3)
  await cmd(owner,{kind:'revokeStaffAssignment',target:grant.id})
  await staff(grant,grant.id,404);assert.equal((await staff(owner,grant.id)).status,'revoked');await list(grant,'staff','',404)
  await admin.query("update auth.users set banned_until=now()+interval '1 hour' where id=$1",[manager.id])
  await ownPermissions(manager,403);await permissions(manager,manager.id,undefined,403);await permissions(manager,member.id,true,403)
  assert.equal((await list(manager,'participant-permissions','?cursor=garbage',403)).code,'ineligible')
  await admin.query('update auth.users set banned_until=null where id=$1',[manager.id])

  async function afterLockedChange(change,compete) {
    await admin.query('begin')
    let response
    try {
      await admin.query('select id from public.tenants where id=$1 for update',[tenant])
      await change()
      response=compete();response.catch(()=>{})
      const deadline=Date.now()+1800
      while(!(await admin.query("select exists(select from pg_stat_activity where usename='ct_api' and pg_backend_pid()=any(pg_blocking_pids(pid))) as waiting")).rows[0].waiting) {
        assert.ok(Date.now()<deadline,'participant permission write must wait for current authority')
        await new Promise(resolve=>setTimeout(resolve,10))
      }
      await admin.query('commit')
    } finally {await admin.query('rollback')}
    return response
  }

  const savedCursor=(await list(manager,'participant-permissions','?limit=1')).next
  assert.ok(savedCursor)
  const permissionPage='?limit=1&cursor='+savedCursor
  const readPermissions=()=>Promise.all([permissions(manager,member.id),list(manager,'participant-permissions',permissionPage)])
  const verifyPermissionRevocation=async()=>{
    await permissions(manager,member.id,undefined,404)
    await list(manager,'participant-permissions',permissionPage,404)
    assert.equal((await list(manager,'participant-permissions','?cursor=garbage',404)).code,'missing')
    assert.equal((await ownPermissions(manager)).user_id,manager.id)
    await permissions(manager,manager.id,undefined,404)
  }
  const permittedPermissions=await readPermissions()
  assert.deepEqual(await duringLockedChange(
    ()=>admin.query('update public.tenant_staff_assignments set can_manage_community_permissions=false where tenant_id=$1 and user_id=$2',[tenant,manager.id]),
    readPermissions),permittedPermissions)
  await verifyPermissionRevocation()
  await cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_manage_community_permissions:true}})
  await changeBeforeDelivery('can_post_public_events',readPermissions,await readPermissions(),
    ()=>cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_manage_community_permissions:false}}),verifyPermissionRevocation)
  await cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_manage_community_permissions:true}})
  await afterLockedChange(
    ()=>admin.query('update public.tenant_staff_assignments set can_manage_community_permissions=false where tenant_id=$1 and user_id=$2',[tenant,manager.id]),
    ()=>permissions(manager,member.id,true,403))
  await list(manager,'participant-permissions','?cursor='+savedCursor,404)
  await cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_manage_community_permissions:true}})
  await afterLockedChange(
    ()=>admin.query("update public.tenants set operational_status='archived' where id=$1",[tenant]),
    ()=>permissions(manager,member.id,true,403))
  for(const actor of [manager,grant,member,pending]) {
    await staff(actor,actor.id,404);await ownPermissions(actor,404);await permissions(actor,actor.id,undefined,404)
    await list(actor,'staff','',404);await list(actor,'participant-permissions','',404)
  }
  assert.equal((await staff(owner,grant.id)).status,'revoked')
  assert.deepEqual(await ownPermissions(owner),await permissions(owner,owner.id))
  assert.equal((await list(owner,'staff')).rows.length,3)
  assert.equal((await list(owner,'participant-permissions')).rows.length,5)
  assert.equal((await permissions(owner,member.id,true)).can_post_public_events,true)
  await withEligibleActorTransaction(db, { actorId: manager.id, requestId: randomUUID() },async tx=>{
    await sql`select set_config('ct.tenant_id',${tenant},true)`.execute(tx)
    for(const relation of ['public.tenant_staff_assignments','public.community_account_permissions']) {
      assert.deepEqual((await sql`select user_id from ${sql.table(relation)} where tenant_id=${tenant}`.execute(tx)).rows,[])
    }
  })
  await cmd(owner,{kind: 'restoreCommunity'})
  // An admitted permission write holds the tenant root through its effects.
  async function admittedOperation(work,compete) {
    let release,ready
    const gate=new Promise(resolve=>{release=resolve}),started=new Promise(resolve=>{ready=resolve})
    const operation=withEligibleActorTransaction(db, { actorId: manager.id, requestId: randomUUID() },async (tx, auditEvents)=>{
      const result=await work(tx, auditEvents)
      ready((await sql`select pg_backend_pid() as pid`.execute(tx)).rows[0].pid)
      await gate;return result
    }, { initialTenantId: tenant })
    const holder=await Promise.race([started,operation.then(()=>{throw Error('operation exited before barrier')})])
    const response=compete();response.catch(()=>{})
    try {
      const deadline=Date.now()+1800
      while(!(await admin.query('select exists(select from pg_stat_activity where $1=any(pg_blocking_pids(pid))) as waiting',[holder])).rows[0].waiting) {
        assert.ok(Date.now()<deadline,'permission command must wait for admitted operation')
        await new Promise(resolve=>setTimeout(resolve,10))
      }
    } finally {release()}
    const result=await operation;await response
    return result
  }
  await admittedOperation((tx, auditEvents) => setParticipantPermission(tx,manager.id,tenant,member.id,false, auditEvents),
    ()=>cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_manage_community_permissions:false}}))
  assert.equal((await permissions(owner,member.id)).can_post_public_events,false)
  await permissions(manager,member.id,true,403)
  await cmd(owner,{kind:'updateStaffPermissions',target:manager.id,permissions:{can_manage_community_permissions:true}})
  const permissionEvents=async()=>(await admin.query("select details from public.tenant_admin_actions where tenant_id=$1 and target_user_id=$2 and action='community_permissions_changed' order by created_at,id",[tenant,member.id])).rows.map(row=>row.details)
  const beforeConcurrent=await permissionEvents()
  const admitted=await admittedOperation((tx, auditEvents) => setParticipantPermission(tx,manager.id,tenant,member.id,true, auditEvents),
    ()=>permissions(manager,member.id,false))
  assert.equal(admitted.can_post_public_events,true)
  assert.equal((await permissions(owner,member.id)).can_post_public_events,false)
  assert.deepEqual((await permissionEvents()).slice(beforeConcurrent.length),[{before:false,after:true},{before:true,after:false}],
    'serialized updates derive each event from the locked committed value')
  console.log('PASS staff holder/manager reads, participant permission separation, bounded scoped pages, standing/archive/Auth boundaries, immutable attribution and community-only audit, no-op/rollback, raw bypasses, both read snapshot orders and write serialization')

} finally {
  try {
    await admin.query('begin')
    await admin.query('set local session_replication_role=replica')
    await admin.query('delete from app_private.community_account_requests where tenant_id=any($1::uuid[])',[tenants])
    for (const table of ['community_account_permissions','community_account_preferences','tenant_admin_actions','tenant_website_content_overrides','community_account_profiles','community_accounts','tenant_staff_assignments','tenant_settings']) {
      await admin.query('delete from public.' + table + ' where tenant_id=any($1::uuid[])', [tenants])
    }
    await admin.query('delete from public.tenants where id=any($1::uuid[])', [tenants])
    await admin.query('delete from public.user_accounts where user_id=any($1::uuid[])', [users])
    await admin.query('commit')
    for (const id of users) assert.ifError((await authAdmin.deleteUser(id)).error)
  } finally { await app.close(); await admin.end() }
}
