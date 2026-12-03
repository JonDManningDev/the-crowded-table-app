import { directoryCursors } from '../src/directory-cursors.ts'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import pg from 'pg'
import { createClient } from '@supabase/supabase-js'
import { sql } from 'kysely'
import { withEligibleActorTransaction, connectDatabase } from '../src/database.ts'
import { buildApi } from '../src/app.ts'
import { verifyBearer } from '../src/token-verifier.ts'
import { localStack } from '../../supabase/tests/local-stack.mjs'
import { holdCommunityCommandBeforeCommit } from './helpers/community-command-race.mjs'
import { logLocalHttpErrors } from './helpers/local-http-diagnostics.mjs'

const local = localStack()
const endpoint = new URL(process.env.DATABASE_URL)
assert.equal(endpoint.host, new URL(local.DB_URL).host)
assert.equal(endpoint.pathname, '/postgres')
const db = connectDatabase(endpoint.href)
const verify = verifyBearer(local.API_URL, local.ANON_KEY, local.issuer)
const app = buildApi({ db, verify, cursors: directoryCursors(randomBytes(32).toString('hex')), cleanup: () => db.destroy() })
logLocalHttpErrors(app)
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
  base = await app.listen({ host: '127.0.0.1', port: 0 })
  const url = base + '/api/public/community-standings'
  const result = await fetch(url)
  assert.equal(result.status, 200)
  const rows = await result.json()
  assert.deepEqual(rows.map(row => row.standing), ['approved', 'inactive', 'pending', 'suspended'])
  const fields = ['enable_standard_chat_visibility', 'enable_standard_activity_visibility', 'enable_other_profile_visibility',
    'enable_own_profile_management', 'enable_standard_participation', 'enable_standard_dms']
  const bits = rows.map(row => {
    assert.deepEqual(Object.keys(row).sort(), ['standing', ...fields].sort())
    return fields.map(key => row[key])
  })
  assert.deepEqual(bits, [[true,true,true,true,true,true], [false,false,false,false,false,false],
    [false,false,false,true,false,false], [true,true,true,true,false,true]])
  assert.equal((await fetch(url, { headers: { Authorization: 'Bearer invalid' } })).status, 401)
  assert.equal((await fetch(url + '?tenant_id=unknown')).status, 400)
  assert.equal((await fetch(url, { method: 'DELETE' })).status, 404)
  const owner = await user(), member = await user(), other = await user()
  const tenant = await community(owner), another = await community(other)
  const cmd = (viewer, body, expected) => send(viewer, '/api/communities/' + tenant + '/staff/commands', body, expected)
  const review = (viewer, target, expected = 200) => send(viewer, '/api/communities/' + tenant + '/staff/commands', { kind: 'reviewAccount', target }, expected)
  const join = { profile: { displayName: 'Member', bio: null } }
  async function graph(query) {
    const response=await fetch(local.API_URL+'/graphql/v1',{method:'POST',
      headers:{apikey:local.ANON_KEY,Authorization:'Bearer '+owner.token,'Content-Type':'application/json'},
      body:JSON.stringify({query})})
    return response.json()
  }
  const graphRead = `{ community_accountsCollection(filter:{tenant_id:{eq:"${tenant}"}}){ edges { node { tenant_id } } } }`
  const graphChange = field => `mutation { updatetenantsCollection(set:{${field}},
    filter:{id:{eq:"${tenant}"}},atMost:1){affectedCount} }`
  const deniedGraph = await graph(graphChange('operational_status:"archived"'))
  assert.ok(deniedGraph.errors?.length && !deniedGraph.data?.updatetenantsCollection)
  // The local HTTP gateway can report a disabled extension. Exercise the
  // enabled resolver under the authenticated database role without activating it.
  await admin.query('begin')
  try {
    await admin.query('create extension if not exists pg_graphql')
    await admin.query('set local role authenticated')
    await admin.query("select set_config('request.jwt.claim.sub',$1,true)",[owner.id])
    const resolve = async q => (await admin.query('select graphql.resolve($1) as result',[q])).rows[0].result
    const allowed = await resolve(graphRead)
    assert.ok(allowed.errors?.length && !allowed.data?.community_accountsCollection)
    assert.equal((await resolve('{__typename}')).data.__typename,'Query')
    const change = await resolve(graphChange('name:"GraphQL fixture"'))
    assert.ok(change.errors?.length && !change.data?.updatetenantsCollection)
    const denied = await resolve(graphChange('operational_status:"archived"'))
    assert.ok(denied.errors?.length && !denied.data?.updatetenantsCollection)
  } finally { await admin.query('rollback') }
  const first = await send(member, '/api/communities/' + tenant + '/accounts/me/entry-request', join)
  assert.equal((await send(member, '/api/communities/' + tenant + '/accounts/me/entry-request', join)).outcome, 'already_applied')
  assert.equal((await send(other, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + first.requestId, undefined, 409, 'DELETE')).code, 'state_conflict')
  await send(member, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + first.requestId, undefined, 200, 'DELETE')
  assert.equal((await send(member, '/api/communities/' + tenant + '/accounts/me/entry-request', join)).outcome, 'reactivation_required')
  const second = await send(member, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  assert.notEqual(second.requestId,first.requestId)
  const readOwnCommunityEntryRequest = (viewer, scope = tenant, expected = 200) => send(viewer, '/api/communities/' + scope + '/accounts/me/entry-request', undefined, expected)
  assert.equal((await readOwnCommunityEntryRequest(member)).request.request_id, second.requestId)
  await readOwnCommunityEntryRequest(other, tenant, 404)
  await readOwnCommunityEntryRequest(member, another, 404)
  await readOwnCommunityEntryRequest(member, randomUUID(), 404)
  assert.equal((await review(member, member.id, 404)).code, 'unavailable')
  let state = await review(owner, member.id)
  assert.deepEqual(Object.keys(state).sort(), ['revision', 'standing'])
  // Tenant scope is a database write safeguard, independent of the command implementation.
  const archiveState = async () => (await admin.query(`select operational_status,
    (select count(*) from public.tenant_admin_actions where tenant_id=$1 and action='tenants.archive') as archive_events
    from public.tenants where id=$1`, [tenant])).rows[0]
  const beforeInvalidScope = await archiveState()
  for (const options of [undefined, { initialTenantId: another }]) {
    await assert.rejects(withEligibleActorTransaction(db, { actorId: owner.id, requestId: randomUUID() },
      tx => sql`update public.tenants set operational_status='archived' where id=${tenant}`.execute(tx), options), { code: '42501' })
    assert.deepEqual(await archiveState(), beforeInvalidScope)
  }
  assert.equal((await readOwnCommunityEntryRequest(member)).request.request_id, second.requestId)
  await cmd(other, { kind: 'approveJoinRequest', requestId: second.requestId, revision: state.revision }, 403)
  await cmd(owner, { kind: 'approveJoinRequest', requestId: first.requestId, revision: state.revision }, 409)
  const staleRevision = await cmd(owner, { kind: 'approveJoinRequest', requestId: second.requestId, revision: randomUUID() }, 409)
  assert.equal(staleRevision.code, 'state_conflict')
  assert.equal((await readOwnCommunityEntryRequest(member)).request.request_id, second.requestId)
  await admin.query("update auth.users set banned_until=now()+interval '1 hour' where id=$1",[member.id])
  await cmd(owner, { kind: 'approveJoinRequest', requestId: second.requestId, revision: state.revision })
  const candidates = (viewer, after) => send(viewer, '/api/communities/' + tenant + '/staff-candidates' + (after ? '?after=' + after : ''))
  assert.ok(!(await candidates(owner)).rows.some(r => r.user_id === member.id))
  await cmd(owner,{kind:'grantStaffAssignment',target:member.id},409)
  await admin.query('update auth.users set banned_until=null where id=$1',[member.id])
  assert.deepEqual((await candidates(other)).rows,[])
  const authFact=await withEligibleActorTransaction(db,{actorId:other.id,requestId:randomUUID()},
    tx=>sql`select app_private.auth_identity_eligible(${member.id},false) as eligible`.execute(tx))
  assert.equal(authFact.rows[0].eligible,true,'the private primitive supplies identity facts, not staff authority')
  await assert.rejects(withEligibleActorTransaction(db,{actorId:other.id,requestId:randomUUID()},
    tx=>sql`select email from auth.users`.execute(tx)),error=>error.code==='42501')
  await cmd(other,{kind:'grantStaffAssignment',target:member.id},403)
  const candidateIds = [owner.id, member.id].sort()
  const allCandidates = (await candidates(owner)).rows
  assert.deepEqual(allCandidates.map(row => row.user_id), candidateIds)
  assert.deepEqual((await candidates(owner, candidateIds[0])).rows.map(row => row.user_id), candidateIds.slice(1))
  assert.deepEqual((await candidates(other, candidateIds[0])).rows, [])
  const candidate = allCandidates.find(row => row.user_id === member.id)
  assert.deepEqual(candidate,{ tenant_id:tenant,user_id:member.id,standing:'approved',display_name:'Member',staff_status:null,staff_role:null })
  await cmd(owner, { kind: 'grantStaffAssignment', target: member.id })
  await cmd(owner, { kind: 'grantStaffAssignment', target: member.id }, 409)
  const grantPermission = { kind: 'updateStaffPermissions', target: member.id, permissions: { can_grant_staff: true } }
  assert.equal((await cmd(owner, grantPermission)).outcome, 'saved')
  assert.equal((await cmd(owner, grantPermission)).outcome, 'already_applied')
  await cmd(member, { kind: 'archiveCommunity' }, 403)
  await cmd(member, { kind: 'updateStaffPermissions', target: member.id, permissions: { can_manage_settings: true, can_audit_staff_accounts: true } }, 403)
  const permissionAudit = await admin.query(`select target_user_id,created_by,categories,details,reason,content_key
    from public.tenant_admin_actions where tenant_id=$1 and action='staff_permissions_changed'`, [tenant])
  assert.deepEqual(permissionAudit.rows, [{ target_user_id: member.id, created_by: owner.id,
    categories: ['staff_account'], details: { permissions: { can_grant_staff: { before: false, after: true } } },
    reason: null, content_key: null }])
  await send(member, '/api/communities/' + tenant + '/accounts/me/deactivate', undefined, 200, 'POST')
  assert.equal((await send(member, '/api/communities/' + tenant + '/accounts/me/deactivate', undefined, 200, 'POST')).outcome, 'already_applied')
  await send(member, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  await send(member, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 409, 'POST')
  await cmd(owner, { kind: 'resumeStaffAssignment', target: member.id })
  const staffTransitions = await admin.query(`select a.action,a.details,a.reason,c.category
    from public.tenant_admin_actions a cross join lateral unnest(a.categories) c(category)
    where a.tenant_id=$1 and a.target_user_id=$2 and a.action in ('staff_paused','staff_resumed') order by a.action`, [tenant, member.id])
  assert.deepEqual(staffTransitions.rows, [
    { action: 'staff_paused', details: { before_status: 'active', after_status: 'paused' }, reason: null, category: 'staff_account' },
    { action: 'staff_resumed', details: { before_status: 'paused', after_status: 'active' }, reason: null, category: 'staff_account' },
  ])
  state = await review(owner, member.id)
  await cmd(owner, { kind: 'suspendAccount', target: member.id, revision: state.revision, reason: 'Fixture reason' })
  const audit = await admin.query(`select a.action,a.created_by,a.reason,c.category from public.tenant_admin_actions a
    cross join lateral unnest(a.categories) c(category) where a.operation_id=(select operation_id
    from public.tenant_admin_actions where tenant_id=$1 and action='community_suspended')`, [tenant])
  assert.equal(audit.rowCount,3)
  assert.ok(audit.rows.every(r => r.created_by===owner.id && (r.reason===null || r.category==='community_account' && r.action==='community_suspended')))
  await cmd(owner, { kind: 'clearAccountRestriction', target: member.id, revision: state.revision }, 409)
  await cmd(owner, { kind: 'clearAccountRestriction', target: member.id, revision: (await review(owner,member.id)).revision })
  await cmd(owner, { kind: 'clearAccountRestriction', target: member.id, revision: (await review(owner, member.id)).revision }, 409)
  await cmd(owner, { kind: 'resumeStaffAssignment', target: member.id }, 409)
  const profile = (viewer, scope, target, suffix = '') => fetch(base + '/api/communities/' + scope + '/accounts/' + target + '/profile' + suffix,
    { headers: viewer ? { Authorization: 'Bearer ' + viewer.token } : {} })
  const read = async (viewer, target, name) => {
    const response = await profile(viewer, tenant, target)
    assert.equal(response.status, 200)
    const row = await response.json()
    assert.deepEqual(Object.keys(row).sort(), ['tenant_id','user_id','display_name','bio','created_at','updated_at','created_by','updated_by'].sort())
    assert.equal(row.tenant_id, tenant)
    assert.equal(row.user_id, target)
    assert.equal(row.display_name, name)
  }
  await read(member, owner.id, 'Owner')
  assert.equal((await profile(null, tenant, member.id)).status, 401)
  assert.equal((await profile(other, tenant, member.id)).status, 404)
  assert.equal((await profile(other, another, member.id)).status, 404)
  assert.equal((await profile(owner, tenant, member.id, '?select=*')).status, 400)
  for (const standing of ['pending','suspended','inactive']) {
    await admin.query("update public.community_accounts set standing=$1,has_disciplinary_restriction=($1='suspended') where tenant_id=$2 and user_id=$3", [standing,tenant,member.id])
    assert.equal((await profile(member,tenant,owner.id)).status, standing === 'suspended' ? 200 : 404)
    assert.equal((await profile(member,tenant,member.id)).status, standing === 'inactive' ? 404 : 200)
    assert.equal((await profile(owner,tenant,member.id)).status, standing === 'pending' ? 404 : 200)
  }
  await admin.query("update public.community_accounts set standing='approved' where tenant_id=$1 and user_id=$2", [tenant,member.id])
  await cmd(owner, { kind: 'archiveCommunity' })
  await cmd(member, { kind: 'restoreCommunity' }, 403)
  await read(owner, member.id, 'Member')
  for (const viewer of [member,other]) assert.equal((await profile(viewer,tenant,member.id)).status,404)
  // Omit the service predicate, as a faulty future query could. The independent
  // archive guard must still prevent a non-owner's runtime read.
  await db.transaction().execute(async tx => {
    await sql`select set_config('request.jwt.claim.sub', ${member.id}, true)`.execute(tx)
    assert.deepEqual(await tx.selectFrom('community_account_profiles').select('user_id').where('tenant_id','=',tenant).execute(), [])
  })
  await cmd(owner, { kind: 'restoreCommunity' })
  await read(member, owner.id, 'Owner')
  const queue = (viewer, after) => cmd(viewer, { kind: 'listEntryRequests', ...(after && { after }) })
  const pending = await user()
  const otherRequest = await send(other, '/api/communities/' + tenant + '/accounts/me/entry-request', join)
  const pendingRequest = await send(pending, '/api/communities/' + tenant + '/accounts/me/entry-request', join)
  const requestIds = [otherRequest.requestId, pendingRequest.requestId].sort()
  const queued = (await queue(owner)).rows
  assert.deepEqual(queued.map(row => row.id), requestIds)
  assert.deepEqual((await queue(owner, requestIds[0])).rows.map(row => row.id), requestIds.slice(1))
  assert.deepEqual((await queue(member, requestIds[0])).rows, [])
  const pendingRevision = queued.find(row => row.id === pendingRequest.requestId).revision
  await cmd(owner, { kind: 'suspendAccount', target: pending.id, revision: pendingRevision }, 409)
  await send(pending, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + pendingRequest.requestId, undefined, 200, 'DELETE')
  const selected = queued.find(row => row.id === otherRequest.requestId)
  await cmd(owner, { kind: 'approveJoinRequest', requestId: selected.id, revision: selected.revision })
  await cmd(owner,{kind:'grantStaffAssignment',target:other.id})
  await cmd(owner,{kind:'updateStaffPermissions',target:other.id,permissions:{can_discipline_users:true}})
  const { staffFlags } = await import('../src/features/communities/types.ts')
  const permissions = Object.fromEntries(staffFlags.map(flag=>[flag,false]))
  await cmd(other,{kind:'reappointStaff',target:member.id,permissions},403)
  await cmd(owner,{kind:'reappointStaff',target:member.id,permissions})
  await cmd(owner,{kind:'reappointStaff',target:member.id,permissions},409)
  await cmd(other,{kind:'revokeStaffAssignment',target:member.id},403)
  state = await review(owner,member.id)
  await cmd(other,{kind:'removeUserFromCommunity',target:member.id,revision:state.revision},403)
  await send(member,'/api/communities/'+tenant+'/accounts/me/preferences',
    {show_global_profile:true,allow_direct_messages:false,allow_private_invitations:false},200,'PATCH')
  await cmd(owner,{kind:'revokeStaffAssignment',target:member.id,reason:'Staff change'})
  await cmd(other,{kind:'removeUserFromCommunity',target:member.id,revision:(await review(other,member.id)).revision})
  assert.deepEqual((await admin.query('select show_global_profile,allow_direct_messages,allow_private_invitations from public.community_account_preferences where tenant_id=$1 and user_id=$2',[tenant,member.id])).rows[0],
    {show_global_profile:false,allow_direct_messages:false,allow_private_invitations:false})
  const restricted = await send(member, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  assert.equal((await send(member, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')).requestId,restricted.requestId)
  const requestAudits = await admin.query(`select action, details->>'request_id' as request_id
    from public.tenant_admin_actions
    where tenant_id=$1 and target_user_id=$2 and action in ('community_join_requested','community_reactivation_requested')
    order by array_position($3::text[],details->>'request_id')`, [tenant, member.id, [first.requestId, second.requestId, restricted.requestId]])
  assert.deepEqual(requestAudits.rows, [
    { action: 'community_join_requested', request_id: first.requestId },
    { action: 'community_join_requested', request_id: second.requestId },
    { action: 'community_reactivation_requested', request_id: restricted.requestId },
  ])
  assert.equal((await queue(other)).rows[0].id,restricted.requestId)
  await cmd(owner, { kind: 'approveJoinRequest', requestId: restricted.requestId, revision: (await review(owner, member.id)).revision }, 409)
  assert.equal((await readOwnCommunityEntryRequest(member)).request.request_id, restricted.requestId)
  await send(member, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + restricted.requestId, undefined, 200, 'DELETE')
  await send(member, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  await cmd(other,{kind:'clearAccountRestriction',target:member.id,revision:(await review(other,member.id)).revision})
  assert.equal((await queue(other)).rows.length,0)
  assert.equal((await send(member, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')).outcome,'approved')
  await send(owner, '/api/communities/' + tenant + '/accounts/me/deactivate', undefined, 403, 'POST')
  assert.equal((await send(owner, '/api/communities/' + tenant + '/accounts/me/entry-request', join)).outcome, 'already_applied')
  assert.equal((await send(owner, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 409, 'POST')).code, 'state_conflict')
  assert.deepEqual(await readOwnCommunityEntryRequest(owner), { request: null })
  for (const standing of ['pending', 'suspended', 'inactive']) {
    await assert.rejects(withEligibleActorTransaction(db, { actorId: owner.id, requestId: randomUUID() },
      tx => sql`update public.community_accounts set standing=${standing},has_disciplinary_restriction=${standing === 'suspended'}
        where tenant_id=${tenant} and user_id=${owner.id}`.execute(tx), { initialTenantId: tenant }), { code: '23503' })
  }
  assert.equal((await review(owner, owner.id)).standing, 'approved')
  await cmd(owner,{kind:'grantStaffAssignment',target:member.id,permissions},400)
  await send(owner,'/api/communities/'+tenant+'/settings',{auto_approve_users:true},200,'PATCH')
  const applicant = await user()
  assert.equal((await send(applicant, '/api/communities/' + tenant + '/accounts/me/entry-request', join)).outcome,'approved')

  // The private primitive locks only the protected identity. Product authority
  // and approved target standing have already been loaded under the tenant root.
  async function waitForAuthBlocker(pid) {
    const deadline=Date.now()+1800
    while (!(await admin.query('select exists(select from pg_stat_activity where $1=any(pg_blocking_pids(pid))) as waiting',[pid])).rows[0].waiting) {
      assert.ok(Date.now()<deadline,'staff appointment and Auth change must coordinate')
      await new Promise(resolve=>setTimeout(resolve,10))
    }
  }
  await admin.query('begin')
  let deniedGrant
  try {
    await admin.query("update auth.users set banned_until=now()+interval '1 hour' where id=$1",[applicant.id])
    const pid=(await admin.query('select pg_backend_pid() as pid')).rows[0].pid
    deniedGrant=cmd(owner,{kind:'grantStaffAssignment',target:applicant.id},409)
    deniedGrant.catch(()=>{})
    await waitForAuthBlocker(pid)
    await admin.query('commit')
  } finally { await admin.query('rollback') }
  await deniedGrant
  assert.ok(!(await candidates(owner)).rows.some(row=>row.user_id===applicant.id))
  await admin.query('update auth.users set banned_until=null where id=$1',[applicant.id])
  const applicantRevision = (await review(owner, applicant.id)).revision
  const authWriter=new pg.Client({connectionString:local.DB_URL})
  await authWriter.connect()
  const heldGrant = holdCommunityCommandBeforeCommit({ endpoint: endpoint.href, verify, tenant, actor: owner,
    path: '/staff/commands', body: { kind: 'grantStaffAssignment', target: applicant.id }, expectedOutcome: 'saved', localDiagnostics: true })
  let ban, grantOperation
  try {
    const { pid, operationId } = await heldGrant.beforeCommit
    grantOperation = operationId
    ban=authWriter.query("update auth.users set banned_until=now()+interval '1 hour' where id=$1",[applicant.id])
    ban.catch(()=>{})
    await waitForAuthBlocker(pid)
  } finally {
    heldGrant.release()
    await Promise.allSettled([heldGrant.done, ban])
    await authWriter.end()
  }
  await heldGrant.done
  await ban
  assert.equal((await admin.query("select count(*)::int as n from public.tenant_admin_actions where operation_id=$1 and action='staff_created'",[grantOperation])).rows[0].n,1)
  await admin.query('update auth.users set banned_until=null where id=$1',[applicant.id])
  assert.notEqual((await review(owner, applicant.id)).revision, applicantRevision)

  // Hold the serialization lock and prove that the real competing API call
  // waits before reading authority. Release only after observing the blocker.
  async function afterLockedChange(change, competing) {
    await admin.query('begin')
    let response
    try {
      await admin.query('select id from public.tenants where id=$1 for update',[tenant])
      await change()
      response = competing()
      response.catch(() => {})
      const deadline = Date.now()+1800
      let blocked = false
      while (!blocked && Date.now()<deadline) {
        blocked = (await admin.query("select exists(select from pg_stat_activity where usename='ct_api' and pg_backend_pid()=any(pg_blocking_pids(pid))) as waiting")).rows[0].waiting
        if (!blocked) await new Promise(resolve=>setTimeout(resolve,10))
      }
      assert.ok(blocked,'command must wait for the tenant lock')
      await admin.query('commit')
    } finally { await admin.query('rollback') }
    return response
  }
  const waitingMember = await user()
  const older = await afterLockedChange(
    () => admin.query('update public.tenant_settings set auto_approve_users=false where tenant_id=$1', [tenant]),
    () => send(waitingMember, '/api/communities/' + tenant + '/accounts/me/entry-request', join),
  )
  assert.equal(older.outcome, 'pending')
  const previousRevision = (await review(owner, waitingMember.id)).revision
  async function waitForBlockedCommand(blocker, deadline, message) {
    while (Date.now() < deadline) {
      await admin.query('select pg_stat_clear_snapshot()')
      const { rows } = await admin.query("select pid from pg_stat_activity where usename='ct_api' and $1=any(pg_blocking_pids(pid))", [blocker])
      if (rows.length) return rows[0].pid
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    assert.fail(message)
  }
  // The request lock pauses the first HTTP command after it locks the account.
  // Start the second command only after observing the first wait.
  async function raceEntryRequestCommands(requestId, startFirst, startSecond) {
    await admin.query('begin')
    let first, second
    try {
      const locked = await admin.query('select pg_backend_pid() as pid from app_private.community_account_requests where tenant_id=$1 and id=$2 for update',
        [tenant, requestId])
      assert.equal(locked.rowCount, 1)
      const deadline = Date.now() + 1800
      first = startFirst()
      first.catch(() => {})
      const firstPid = await waitForBlockedCommand(locked.rows[0].pid, deadline, 'the first command must wait for the request lock')
      second = startSecond()
      second.catch(() => {})
      await waitForBlockedCommand(firstPid, deadline, 'the second command must wait for the first')
      await admin.query('commit')
    } finally {
      await admin.query('rollback')
      await Promise.allSettled([first, second])
    }
    return Promise.all([first, second])
  }
  const [withdrawal, staleApproval] = await raceEntryRequestCommands(older.requestId,
    () => send(waitingMember, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + older.requestId, undefined, 200, 'DELETE'),
    () => cmd(owner, { kind: 'approveJoinRequest', requestId: older.requestId, revision: previousRevision }, 409))
  assert.equal(withdrawal.outcome, 'community_join_withdrawn')
  assert.equal(staleApproval.code, 'state_conflict')
  assert.deepEqual(await readOwnCommunityEntryRequest(waitingMember), { request: null })

  const fresh = await send(waitingMember, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  assert.notEqual(fresh.requestId, older.requestId)
  const freshReview = await review(owner, waitingMember.id)
  assert.equal((await readOwnCommunityEntryRequest(waitingMember)).request.request_id, fresh.requestId)
  assert.equal((await cmd(owner, { kind: 'approveJoinRequest', requestId: older.requestId, revision: freshReview.revision }, 409)).code, 'state_conflict')
  assert.deepEqual(await review(owner, waitingMember.id), freshReview)

  const approvedApplicant = await user()
  const pendingApproval = await send(approvedApplicant, '/api/communities/' + tenant + '/accounts/me/entry-request', join)
  const approvalReview = await review(owner, approvedApplicant.id)
  const [approval, staleWithdrawal] = await raceEntryRequestCommands(pendingApproval.requestId,
    () => cmd(owner, { kind: 'approveJoinRequest', requestId: pendingApproval.requestId, revision: approvalReview.revision }),
    () => send(approvedApplicant, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + pendingApproval.requestId, undefined, 409, 'DELETE'))
  assert.equal(approval.outcome, 'community_approved')
  assert.equal(staleWithdrawal.code, 'state_conflict')
  const approvedReview = await review(owner, approvedApplicant.id)
  assert.equal(approvedReview.standing, 'approved')

  await cmd(owner, { kind: 'removeUserFromCommunity', target: approvedApplicant.id, revision: approvedReview.revision })
  const initialReturn = await send(approvedApplicant, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST')
  const [withdrawnReturn, replacementReturn] = await raceEntryRequestCommands(initialReturn.requestId,
    () => send(approvedApplicant, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + initialReturn.requestId, undefined, 200, 'DELETE'),
    () => send(approvedApplicant, '/api/communities/' + tenant + '/accounts/me/reactivate', undefined, 200, 'POST'))
  assert.equal(withdrawnReturn.outcome, 'community_reactivation_withdrawn')
  assert.equal(replacementReturn.outcome, 'review_requested')
  assert.notEqual(replacementReturn.requestId, initialReturn.requestId)
  assert.equal((await readOwnCommunityEntryRequest(approvedApplicant)).request.request_id, replacementReturn.requestId)

  const preview = await review(other,member.id)
  await afterLockedChange(()=>admin.query('update public.tenant_staff_assignments set can_discipline_users=false where tenant_id=$1 and user_id=$2',[tenant,other.id]),
    ()=>cmd(other,{kind:'removeUserFromCommunity',target:member.id,revision:preview.revision},403))
  await afterLockedChange(()=>admin.query("update public.tenants set operational_status='archived' where id=$1",[tenant]),
    ()=>send(member, '/api/communities/' + tenant + '/accounts/me/deactivate', undefined, 404, 'POST'))
  await cmd(owner,{kind: 'restoreCommunity'})
  assert.equal((await cmd(owner,{kind: 'restoreCommunity'})).outcome,'already_applied')
  const restores = await admin.query("select count(*)::int as n from public.tenant_admin_actions where tenant_id=$1 and action='tenants.restore' and created_by=$2",[tenant,owner.id])
  assert.equal(restores.rows[0].n,2)
  assert.equal((await review(owner, member.id)).standing,'approved')

  const lateApplicant = await user()
  const late = await send(lateApplicant, '/api/communities/' + tenant + '/accounts/me/entry-request', join)
  await admin.query('begin')
  let lateWithdrawal
  try {
    const locked = await admin.query('select pg_backend_pid() as pid from app_private.community_account_requests where tenant_id=$1 and id=$2 for update',
      [tenant, late.requestId])
    assert.equal(locked.rowCount, 1)
    await admin.query("update public.tenants set operational_status='archived' where id=$1", [tenant])
    assert.equal((await send(waitingMember, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + fresh.requestId, undefined, 200, 'DELETE')).outcome, 'community_join_withdrawn')
    lateWithdrawal = send(lateApplicant, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + late.requestId, undefined, 404, 'DELETE')
    lateWithdrawal.catch(() => {})
    await waitForBlockedCommand(locked.rows[0].pid, Date.now() + 1800, 'the second withdrawal must reach its request row before archive commits')
    await admin.query('commit')
  } finally {
    await admin.query('rollback')
    await Promise.allSettled([lateWithdrawal])
  }
  assert.equal((await lateWithdrawal).code, 'missing')
  assert.equal((await send(lateApplicant, '/api/communities/' + tenant + '/accounts/me/entry-request?requestId=' + late.requestId, undefined, 404, 'DELETE')).code, 'missing')
  await cmd(owner, { kind: 'restoreCommunity' })
  assert.deepEqual(await readOwnCommunityEntryRequest(waitingMember), { request: null })
  assert.equal((await readOwnCommunityEntryRequest(lateApplicant)).request.request_id, late.requestId)

  // Invalid creation after tenant/settings insertion must roll back every root and action.
  const failedSlug = 'rollback-'+randomUUID()
  await send(owner,'/api/communities',{slug:failedSlug,name:'Rollback fixture',country:'HN',timezone:'UTC',region:'',city:'',
    profile:{displayName:'   ',bio:null}},400)
  assert.equal((await admin.query('select id from public.tenants where slug=$1',[failedSlug])).rowCount,0)
  console.log('PASS verified community writes, request identity, staff delegation and reappointment, discipline audit isolation, archive and authority races, rollback and profile reads')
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
