import { IneligibleActorError } from '../src/database.ts'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import Fastify from 'fastify'
import * as plugins from '../src/features/communities/routes.ts'
import { registerRequiredAuthentication, getAuthenticatedContext } from '../src/http-authentication.ts'
import { ApplicationError, registerHttpErrors } from '../src/http-errors.ts'
import { staffFlags } from '../src/features/communities/types.ts'
import { actorId, targetId, tenantId, authorization, createHttpHarness } from './helpers/http-harness.mjs'

const operations = [
  {"group":1,"name":"getCommunityStandingReference","method":"GET","path":"/api/public/community-standings","params":false,"query":false,"body":false,"public":true},
  {"group":1,"name":"readCommunityLanding","method":"GET","path":"/api/public/communities/:slug","params":true,"query":false,"body":false,"public":true},
  {"group":1,"name":"getPublicCommunityDirectory","method":"GET","path":"/api/public/communities/:slug/directory","params":true,"query":true,"body":false,"public":true},
  {"group":2,"name":"createCommunity","method":"POST","path":"/api/communities","params":false,"query":false,"body":true,"public":false},
  {"group":2,"name":"joinCommunity","method":"POST","path":"/api/communities/:tenantId/accounts/me/entry-request","params":true,"query":false,"body":true,"public":false},
  {"group":2,"name":"withdrawCommunityEntryRequest","method":"DELETE","path":"/api/communities/:tenantId/accounts/me/entry-request","params":true,"query":true,"body":false,"public":false},
  {"group":2,"name":"deactivateOwnCommunityAccount","method":"POST","path":"/api/communities/:tenantId/accounts/me/deactivate","params":true,"query":false,"body":false,"public":false},
  {"group":2,"name":"reactivateOwnCommunityAccount","method":"POST","path":"/api/communities/:tenantId/accounts/me/reactivate","params":true,"query":false,"body":false,"public":false},
  {"group":2,"name":"approveJoinCommunityRequest","method":"POST","path":"/api/communities/:tenantId/staff/commands","params":true,"query":false,"body":true,"public":false},
  {"group":3,"name":"readOwnCommunityEntryRequest","method":"GET","path":"/api/communities/:tenantId/accounts/me/entry-request","params":true,"query":false,"body":false,"public":false},
  {"group":4,"name":"readProfile","method":"GET","path":"/api/communities/:tenantId/accounts/:userId/profile","params":true,"query":false,"body":false,"public":false},
  {"group":4,"name":"saveOwnProfile","method":"PATCH","path":"/api/communities/:tenantId/accounts/me/profile","params":true,"query":false,"body":true,"public":false},
  {"group":4,"name":"readOwnPreferences","method":"GET","path":"/api/communities/:tenantId/accounts/me/preferences","params":true,"query":false,"body":false,"public":false},
  {"group":4,"name":"saveOwnPreferences","method":"PATCH","path":"/api/communities/:tenantId/accounts/me/preferences","params":true,"query":false,"body":true,"public":false},
  {"group":5,"name":"readDetails","method":"GET","path":"/api/communities/:tenantId/details","params":true,"query":false,"body":false,"public":false},
  {"group":5,"name":"readSettings","method":"GET","path":"/api/communities/:tenantId/settings","params":true,"query":false,"body":false,"public":false},
  {"group":5,"name":"readCopy","method":"GET","path":"/api/communities/:tenantId/copy","params":true,"query":false,"body":false,"public":false},
  {"group":6,"name":"memberDirectory","method":"GET","path":"/api/communities/:tenantId/directory","params":true,"query":true,"body":false,"public":false},
  {"group":6,"name":"accountFacts","method":"GET","path":"/api/communities/:tenantId/accounts/:userId","params":true,"query":false,"body":false,"public":false},
  {"group":7,"name":"readOwnParticipantPermissions","method":"GET","path":"/api/communities/:tenantId/accounts/me/permissions","params":true,"query":false,"body":false,"public":false},
];const baseline = JSON.parse(readFileSync(new URL('./fixtures/http-contract.json', import.meta.url), 'utf8'))

const profile = { displayName: 'Player', bio: 'b'.repeat(2000) }
const fullPermissions = Object.fromEntries(staffFlags.map(flag => [flag, false]))
const partialPermissions = { can_grant_staff: false }
const discipline = { target: targetId, revision: actorId, reason: '' }
const commandCases = [
  ['approveJoinCommunityRequest', { kind: 'approveJoinRequest', requestId: targetId, revision: actorId }, { revision: undefined }, [targetId, actorId]],
  ['suspendCommunityAccount', { kind: 'suspendAccount', ...discipline }, { reason: false }, [discipline]],
  ['removeUserFromCommunity', { kind: 'removeUserFromCommunity', target: targetId, revision: actorId }, { target: 1 }, [{ ...discipline, reason: undefined }]],
  ['clearCommunityAccountRestriction', { kind: 'clearAccountRestriction', target: targetId, revision: actorId }, { revision: undefined }, [{ ...discipline, reason: undefined }]],
  ['grantCommunityStaffAssignment', { kind: 'grantStaffAssignment', target: targetId }, { permissions: fullPermissions }, [targetId]],
  ['resumeCommunityStaffAssignment', { kind: 'resumeStaffAssignment', target: targetId }, { target: undefined }, [targetId]],
  ['revokeCommunityStaffAssignment', { kind: 'revokeStaffAssignment', target: targetId, reason: 'Reason' }, { reason: null }, [targetId, 'Reason']],
  ['reappointCommunityStaff', { kind: 'reappointStaff', target: targetId, permissions: fullPermissions }, { permissions: { can_grant_staff: true } }, [targetId, fullPermissions]],
  ['changeCommunityStaffPermissions', { kind: 'updateStaffPermissions', target: targetId, permissions: partialPermissions }, { permissions: {} }, [targetId, partialPermissions]],
  ['archiveCommunity', { kind: 'archiveCommunity' }, { archived: true }, []],
  ['restoreCommunity', { kind: 'restoreCommunity' }, { archived: false }, []],
]

function contract(operation) { return baseline.schemas[`${operation.method} ${operation.path}`] }
function sample(schema, key = '') {
  if ('const' in schema) return schema.const
  if (schema.enum) return schema.enum[0]
  if (schema.anyOf) return schema.anyOf.some(branch => branch.type === 'null') ? null : sample(schema.anyOf[0], key)
  if (Array.isArray(schema.type) && schema.type.includes('null')) return null
  if (schema.type === 'object') return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([key, value]) => [key, sample(value, key)]))
  if (schema.type === 'array') return [sample(schema.items)]
  if (schema.type === 'boolean') return false
  if (schema.format === 'uuid') return key === 'tenantId' || key === 'tenant_id' ? tenantId : targetId
  if (schema.format === 'date-time') return '2026-11-04T00:00:00.000Z'
  if (key === 'slug') return 'test-community'
  if (key === 'country' || key === 'country_code') return 'HN'
  return 'Example'
}
function input(operation, method = operation.method) {
  const schema = contract(operation), params = schema.params ? sample(schema.params) : undefined
  const url = operation.path.replace(/:(\w+)/g, (_, name) => encodeURIComponent(params[name]))
    + (operation.name === 'withdrawCommunityEntryRequest' ? '?requestId=' + targetId : '')
  return { method, url, headers: operation.public ? {} : authorization,
    ...(schema.body && { payload: sample(schema.body) }) }
}
function response(operation) {
  const schemas = contract(operation).response, status = operation.name === 'createCommunity' ? 201 : 200
  return { status, dto: sample(schemas[status]) }
}
function result(operation, dto) {
  if (operation.name === 'readProfile') {
    // Exact-profile responses use a closed union to distinguish withheld details.
    const { internal_secret: _ignored, ...profile } = dto
    return { status: 200, profile }
  }
  return dto
}
function cache(operation) { return operation.public ? operation.name === 'getCommunityStandingReference' ? undefined : 'no-store' : 'private, no-store' }
function harness(t) {
  const pending = [], calls = [], unexpected = [], verified = [], requests = [], registered = [], hits = []
  const stub = name => [name, async (...args) => {
    calls.push({ name, args })
    const next = pending.shift()
    if (!next || next.name !== name) { unexpected.push(name); throw new Error('Unexpected service operation') }
    if (next.value instanceof Error) throw next.value
    return next.value
  }]
  const publicOps = Object.fromEntries(operations.filter(operation => operation.public).map(operation => stub(operation.name)))
  const protectedNames = new Set([...operations.filter(operation => !operation.public).map(operation => operation.name),
    ...commandCases.map(([name]) => name), 'reviewAccount', 'pendingRequests', 'staffCandidates', 'listStaff', 'readStaff', 'listParticipantPermissions', 'readParticipantPermissions', 'saveParticipantPermissions', 'ownerAccounts', 'saveDetails', 'saveSettings', 'saveCopy', 'deleteCopy', 'history'])
  const protectedOps = Object.fromEntries(Array.from(protectedNames, stub))
  const verify = async header => { verified.push(header); return header === authorization.authorization ? actorId : null }
  const app = Fastify({ bodyLimit: 8192, requestIdHeader: false, genReqId: () => randomUUID(),
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false, useDefaults: false } } })
  registerHttpErrors(app)
  app.addHook('onRequest', async request => { requests.push({ id: request.id, url: request.url }) })
  app.addHook('onRegister', (instance, options) => {
    if (options.service === publicOps || options.service === protectedOps) {
      instance.decorateRequest('communityAdapterProbe', true)
      instance.addHook('onRequest', async request => { hits.push(request.url) })
    }
  })
  app.addHook('onRoute', function (route) {
    if (this.hasRequestDecorator('communityAdapterProbe')) registered.push(`${route.method} ${route.url}`)
  })
  const scope = request => ({ feature: request.server.hasRequestDecorator('communityAdapterProbe'), identity: request.server.hasRequestDecorator('authenticatedContext') })
  app.get('/health-sibling', scope)
  app.register(plugins.publicCommunityRoutes, { service: publicOps, verify })
  app.register(async parent => {
    registerRequiredAuthentication(parent, verify)
    if (operations.some(operation => !operation.public)) parent.register(plugins.communityRoutes, { service: protectedOps })
    parent.get('/account-sibling', request => ({ ...scope(request), actor: getAuthenticatedContext(request).actorId }))
  })
  t.after(async () => { try { await app.close() } finally { assert.deepEqual(unexpected, []); assert.equal(pending.length, 0) } })
  return { app, calls, verified, requests, registered, hits, queue: (name, value) => pending.push({ name, value }) }
}
function checkCall(h, operation, request, query = {}) {
  const call = h.calls.at(-1), args = []
  assert.equal(call.name, operation.name)
  if (!operation.public) args.push({ actorId, requestId: h.requests.at(-1).id })
  if (operation.name === 'joinCommunity') {
    assert.deepEqual(call.args, [...args, tenantId, request.payload.profile])
    return
  }
  if (operation.name === 'approveJoinCommunityRequest') {
    assert.deepEqual(call.args, [...args, tenantId, request.payload.requestId, request.payload.revision])
    return
  }
  if (operation.name === 'withdrawCommunityEntryRequest') {
    assert.deepEqual(call.args, [...args, tenantId, targetId])
    return
  }
  if (['deactivateOwnCommunityAccount', 'reactivateOwnCommunityAccount'].includes(operation.name)) {
    assert.deepEqual(call.args, [...args, tenantId])
    return
  }
  const schema = contract(operation)
  if (operation.params) args.push(sample(schema.params))
  if (operation.query) args.push(query)
  if (operation.body) args.push(request.payload)
  assert.deepEqual(JSON.parse(JSON.stringify(call.args)), args)
}
function error(h, operation, response, status, code, head = false) {
  assert.equal(response.statusCode, status)
  assert.equal(response.headers['cache-control'], cache(operation))
  if (head) assert.equal(response.body, '')
  else assert.deepEqual(response.json(), { code, requestId: h.requests.at(-1).id })
}

test('community plugins register each migrated operation exactly once and dispatch only service inputs', async t => {
  assert.equal(operations.length, 20)
  assert.equal(operations.filter(operation => operation.public).length, 3)
  assert.equal(operations.filter(operation => !operation.public).length, 17)
  assert.equal(operations.filter(operation => operation.method === 'GET').length, 12)
  const h = harness(t)
  await h.app.ready()
  const expected = operations.flatMap(operation => [`${operation.method} ${operation.path}`,
    ...(operation.method === 'GET' ? [`HEAD ${operation.path}`] : [])]).sort()
  assert.deepEqual(h.registered.sort(), expected)
  for (const operation of operations) {
    const expected = response(operation), request = input(operation), before = h.verified.length
    const dto = structuredClone(expected.dto)
    if (Array.isArray(dto)) for (const row of dto) row.internal_secret = 'omit'
    else dto.internal_secret = 'omit'
    h.queue(operation.name, result(operation, dto))
    const received = await h.app.inject(request)
    assert.equal(received.statusCode, expected.status, operation.name)
    assert.deepEqual(received.json(), expected.dto, operation.name)
    assert.equal(received.headers['cache-control'], cache(operation))
    assert.equal(h.verified.length - before, operation.public ? 0 : 1)
    checkCall(h, operation, request)
  }
})

test('migrated GET operations retain automatic HEAD dispatch, authentication and empty bodies', async t => {
  const h = harness(t)
  for (const operation of operations.filter(operation => operation.method === 'GET')) {
    const request = input(operation, 'HEAD'), before = h.verified.length
    h.queue(operation.name, result(operation, response(operation).dto))
    const received = await h.app.inject(request)
    assert.equal(received.statusCode, 200)
    assert.equal(received.body, '')
    assert.equal(received.headers['cache-control'], cache(operation))
    assert.equal(h.verified.length - before, operation.public ? 0 : 1)
    checkCall(h, operation, request)
  }
})

test('migrated routes validate before service calls and preserve public/protected authentication precedence', async t => {
  const h = harness(t)
  for (const operation of operations) {
    const request = input(operation), before = h.verified.length
    error(h, operation, await h.app.inject({ ...request, url: request.url + (request.url.includes('?') ? '&' : '?') + 'forged_identity=1' }), 400, 'invalid_request')
    assert.equal(h.verified.length - before, operation.public ? 0 : 1)
    error(h, operation, await h.app.inject({ ...request, headers: { authorization: 'Bearer invalid' } }), 401, 'unauthenticated')
    if (operation.body) {
      error(h, operation, await h.app.inject({ ...request, payload: { ...request.payload, actorId } }), 400, 'invalid_request')
    }
  }
  const standing = operations.find(operation => operation.name === 'getCommunityStandingReference'), before = h.verified.length
  error(h, standing, await h.app.inject({ url: '/api/public/community-standings?forged_identity=1', headers: { authorization: 'Bearer invalid' } }), 400, 'invalid_request')
  assert.equal(h.verified.length, before)
  assert.equal(h.calls.length, 0)
})

test('service denials retain operation-specific eligibility, missing and unavailable outcomes', async t => {
  const h = harness(t)
  for (const operation of operations.filter(operation => !operation.public)) {
    h.queue(operation.name, new IneligibleActorError())
    error(h, operation, await h.app.inject(input(operation)), 403, 'ineligible')
  }
  for (const operation of operations.filter(operation => ['readOwnCommunityEntryRequest', 'readProfile'].includes(operation.name))) {
    h.queue(operation.name, { status: 404 })
    error(h, operation, await h.app.inject(input(operation)), 404, 'missing')
  }
  for (const operation of operations.filter(operation => !operation.public && !['readOwnCommunityEntryRequest', 'readProfile'].includes(operation.name))) {
    h.queue(operation.name, new ApplicationError(404, 'missing'))
    error(h, operation, await h.app.inject(input(operation)), 404, 'missing')
  }
  const landing = operations.find(operation => operation.name === 'readCommunityLanding')
  h.queue(landing.name, undefined)
  error(h, landing, await h.app.inject(input(landing)), 404, 'missing')
  const directory = operations.find(operation => operation.name === 'getPublicCommunityDirectory')
  h.queue(directory.name, new ApplicationError(404, 'missing'))
  error(h, directory, await h.app.inject(input(directory)), 404, 'missing')
  const creation = operations.find(operation => operation.name === 'createCommunity')
  if (creation) {
    h.queue(creation.name, Object.assign(new Error('private constraint detail'), { code: '23505' }))
    error(h, creation, await h.app.inject(input(creation)), 409, 'handle_taken')
  }
})

test('public and protected community scopes inherit identity correctly without leaking hooks into siblings', async t => {
  const h = harness(t)
  const health = await h.app.inject({ url: '/health-sibling', headers: { authorization: 'Bearer invalid' } })
  assert.deepEqual(health.json(), { feature: false, identity: false })
  assert.equal(h.verified.length, 0)
  const account = await h.app.inject({ url: '/account-sibling', headers: authorization })
  assert.deepEqual(account.json(), { feature: false, identity: true, actor: actorId })
  assert.equal(h.verified.length, 1)
  assert.deepEqual(h.hits, [])
  for (const operation of operations.filter(operation => operation.public)) {
    const before = h.verified.length
    h.queue(operation.name, result(operation, response(operation).dto))
    assert.equal((await h.app.inject({ ...input(operation), headers: authorization })).statusCode, 200)
    assert.equal(h.verified.length - before, 1)
  }
})

test('public service retains projections and anonymous transaction scope without actor eligibility', async t => {
  const h = createHttpHarness(t)
  h.queue([])
  assert.equal((await h.app.inject('/api/public/community-standings')).statusCode, 200)
  assert.deepEqual(h.queries[0].parameters, [])
  const landing = operations.find(operation => operation.name === 'readCommunityLanding')
  const landingProjection = response(landing).dto
  h.queue([landingProjection])
  const landingResponse = await h.app.inject(input(landing))
  assert.equal(landingResponse.statusCode, 200)
  assert.deepEqual(landingResponse.json(), landingProjection)
  const directory = operations.find(operation => operation.name === 'getPublicCommunityDirectory')
  const directoryQueryStart = h.queries.length
  h.queue([{ rows: [] }])
  assert.equal((await h.app.inject(input(directory))).statusCode, 200)
  const directoryQueries = h.queries.slice(directoryQueryStart)
  assert.equal(directoryQueries.length, 1)
  assert.ok(directoryQueries[0].parameters.includes('test-community'))
  assert.ok(!directoryQueries[0].sql.includes('for share'))
  assert.ok(h.queries.every(q => !/begin_actor_context|request.jwt.claim.sub|ct.operation_id/.test(q.sql)))
})

test('configuration reads preserve row projections, dates, and empty-copy and missing outcomes', async t => {
  const h = createHttpHarness(t)
  for (const name of ['readDetails', 'readSettings', 'readCopy']) {
    const operation = operations.find(operation => operation.name === name), dto = response(operation).dto
    const projectedRows = name === 'readCopy' ? dto.rows : [dto]
    h.eligible(projectedRows.map(row => ({ ...row, created_at: new Date(row.created_at), updated_at: new Date(row.updated_at) })))
    const visible = await h.app.inject(input(operation))
    assert.equal(visible.statusCode, 200)
    assert.deepEqual(visible.json(), dto)
    h.eligible([])
    error(h, operation, await h.app.inject(input(operation)), 404, 'missing')
  }
  const copy = operations.find(operation => operation.name === 'readCopy')
  h.eligible([Object.fromEntries(Object.keys(response(copy).dto.rows[0]).map(field => [field, null]))])
  const empty = await h.app.inject(input(copy))
  assert.equal(empty.statusCode, 200)
  assert.deepEqual(empty.json(), { rows: [] })
})

test('exact community profile service returns only the blocked status when details are withheld', async t => {
  const h = createHttpHarness(t), operation = operations.find(operation => operation.name === 'readProfile')
  const dto = response(operation).dto
  h.eligible([{ ...dto, blocked: false }])
  const visible = await h.app.inject(input(operation))
  assert.equal(visible.statusCode, 200)
  assert.deepEqual(visible.json(), dto)
  h.eligible([{ blocked: true }])
  const blocked = await h.app.inject(input(operation))
  assert.equal(blocked.statusCode, 200)
  assert.deepEqual(blocked.json(), { status: 'blocked' })
})

test('directory and exact facts retain ordered projections and bound parameters', async t => {
  const h = createHttpHarness(t)
  const facts = ['tenant_id', 'user_id', 'standing', 'first_approved_at', 'has_disciplinary_restriction', 'created_at', 'updated_at', 'created_by', 'updated_by']
  for (const name of ['memberDirectory', 'accountFacts']) {
    const operation = operations.find(operation => operation.name === name), dto = response(operation).dto
    const queryStart = h.queries.length
    if (name === 'memberDirectory') h.eligible([{ rows: dto.rows }])
    else h.eligible(name === 'accountFacts' ? [dto] : dto.rows)
    const received = await h.app.inject(input(operation))
    assert.equal(received.statusCode, 200)
    const query = h.queries.at(-1)
    if (name === 'memberDirectory') {
      const [, ...featureQueries] = h.queries.slice(queryStart)
      assert.equal(featureQueries.length, 1)
      const projections = [...query.sql.matchAll(/json_build_object\((.*?)\)/g)].map(match =>
        match[1].replace(/\$(\d+)/g, (_, position) => query.parameters[Number(position) - 1]))
      assert.deepEqual(projections, [facts.map(key => `'${key}', "c"."${key}"`).join(', '),
        `'display_name', "p"."display_name"`])
      assert.ok(query.parameters.includes(actorId))
      assert.ok(query.parameters.includes(tenantId))
    } else {
      const [, ...featureQueries] = h.queries.slice(queryStart)
      assert.equal(featureQueries.length, 1)
      assert.deepEqual(received.json(), dto)
      assert.ok(query.parameters.includes(actorId))
      assert.ok(query.parameters.includes(tenantId))
      assert.ok(query.parameters.includes(name === 'accountFacts' ? targetId : 51))
    }
  }
})

test('staff and participant services retain distinct projections and read/write denial mappings', async t => {
  const h = createHttpHarness(t)
  const operation = operations.find(operation => operation.name === 'approveJoinCommunityRequest')
  const [, , , , , , , , staffPage, staffRecord, participantPage, participantRecord] = contract(operation).response[200].anyOf
  for (const [kind, schema] of [['listStaff', staffPage], ['readStaff', staffRecord], ['listParticipantPermissions', participantPage], ['readParticipantPermissions', participantRecord]]) {
    const dto = sample(schema), list = kind.startsWith('list')
    const queryStart = h.queries.length
    h.eligible(list ? dto.rows : [dto])
    const received = await h.app.inject({ ...input(operation), payload: { kind, ...(!list && { userId: targetId }) } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), dto)
    const [, ...featureQueries] = h.queries.slice(queryStart)
    assert.equal(featureQueries.length, 1)
    const { parameters } = featureQueries[0]
    assert.ok(parameters.includes(actorId))
    assert.ok(parameters.includes(tenantId))
    assert.ok(parameters.includes(list ? 51 : targetId))
  }
  const own = operations.find(operation => operation.name === 'readOwnParticipantPermissions')
  const dto = { ...response(own).dto, user_id: actorId }
  h.eligible([dto])
  assert.deepEqual((await h.app.inject(input(own))).json(), dto)
  assert.ok(h.queries.at(-1).parameters.includes(actorId))
  for (const [kind, status, code] of [['readStaff', 404, 'missing'], ['updateParticipantPermissions', 403, 'forbidden']]) {
    if (kind === 'readStaff') h.eligible([])
    else h.eligible([{ id: tenantId }], [{ operational_status: 'active', accountId: actorId, standing: 'approved', role: null }])
    error(h, operation, await h.app.inject({ ...input(operation), payload: { kind, userId: targetId, ...(kind === 'updateParticipantPermissions' && { can_post_public_events: true }) } }), status, code)
  }
})

test('all paged/selective community operations forward validated nonempty query inputs unchanged', async t => {
  const h = harness(t)
  for (const operation of operations.filter(operation => operation.query && operation.name !== 'withdrawCommunityEntryRequest')) {
    const query = Object.fromEntries(Object.keys(contract(operation).querystring.properties).map(key => [key,
      key === 'limit' ? '2' : key === 'category' ? 'community_account' : ['after', 'target', 'eventId'].includes(key) ? targetId : 'opaque-cursor']))
    const request = input(operation)
    request.url += '?' + new URLSearchParams(query)
    h.queue(operation.name, result(operation, response(operation).dto))
    assert.equal((await h.app.inject(request)).statusCode, 200, operation.name)
    checkCall(h, operation, request, query)
  }
})

test('audit keeps empty unauthorized pages; own requests keep null distinct from missing', async t => {
  const h = harness(t)
  const own = operations.find(operation => operation.name === 'readOwnCommunityEntryRequest')
  h.queue(own.name, { request: null })
  const ownResponse = await h.app.inject(input(own))
  assert.equal(ownResponse.statusCode, 200)
  assert.deepEqual(ownResponse.json(), { request: null })
  const actual = createHttpHarness(t)
  actual.eligible([])
  const empty = await actual.app.inject({ method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization, payload: { kind: 'audit' } })
  assert.equal(empty.statusCode, 200)
  assert.deepEqual(empty.json(), { rows: [], next: null })
  assert.equal(actual.queries.length, 2)
})

test('member directory preserves nullable profile and staff role and projects returned profiles', async t => {
  const h = harness(t)
  const operation = operations.find(operation => operation.name === 'memberDirectory')
  const dto = response(operation).dto
  const profile = { tenant_id: tenantId, user_id: targetId, display_name: 'Player', bio: 'Bio',
    created_at: '2026-11-04T00:00:00.000Z', updated_at: '2026-11-04T00:00:00.000Z',
    created_by: actorId, updated_by: null }
  const row = { ...dto.rows[0], profile, staff_role: 'admin' }
  h.queue(operation.name, { rows: [...dto.rows, { ...row, profile: { ...profile, internal_secret: 'omit' } }], next: null })
  const received = await h.app.inject(input(operation))
  assert.equal(received.statusCode, 200)
  assert.deepEqual(received.json(), { rows: [...dto.rows, { ...row, profile: { display_name: 'Player' } }], next: null })
})

test('community command tags accept their own fields and reject invalid variants before dispatch', async t => {
  const h = harness(t)
  const operation = operations.find(operation => operation.name === 'approveJoinCommunityRequest')
  const request = input(operation)
  for (const [name, payload, invalid, args] of commandCases) {
    const dto = { outcome: 'accepted', tenantId }
    h.queue(name, dto)
    const accepted = await h.app.inject({ ...request, payload })
    assert.equal(accepted.statusCode, 200, name)
    assert.deepEqual(accepted.json(), dto)
    assert.deepEqual(h.calls.at(-1), { name, args: [{ actorId, requestId: h.requests.at(-1).id }, tenantId, ...args] })
    error(h, operation, await h.app.inject({ ...request, payload: { ...payload, ...invalid } }), 400, 'invalid_request')
  }
  for (const payload of [
    { kind: 'unknown' },
    { kind: 'approve', requestId: targetId, revision: actorId },
    { kind: 'archive', archived: true },
    { kind: 'listEntryRequests', after: 'invalid' },
    { kind: 'reviewAccount', target: targetId, after: actorId },
    { kind: 'join', profile },
    { kind: 'withdraw', requestId: targetId },
    { kind: 'deactivate' },
    { kind: 'reactivate' },
    { kind: 'updateStaffPermissions', target: targetId, permissions: { can_grant_staff: true, unknown: false } },
    { kind: 'updateStaffPermissions', target: targetId, permissions: { can_grant_staff: 'true' } },
  ]) {
    error(h, operation, await h.app.inject({ ...request, payload }), 400, 'invalid_request')
  }
  assert.equal(h.calls.length, commandCases.length)
})

test('nullable scalars preserve valid values and reject malformed service output', async t => {
  const h = harness(t)
  t.mock.method(console, 'error', () => {})
  const facts = operations.find(operation => operation.name === 'accountFacts')
  const dto = { tenant_id: tenantId, user_id: targetId, standing: 'approved',
    first_approved_at: '2026-11-04T00:00:00.000Z', has_disciplinary_restriction: false,
    created_at: '2026-11-04T00:00:00.000Z', updated_at: '2026-11-04T00:00:00.000Z',
    created_by: actorId, updated_by: null }
  for (const [value, expected] of [[{ ...dto, first_approved_at: new Date(dto.first_approved_at) }, dto],
    [{ ...dto, first_approved_at: null }, { ...dto, first_approved_at: null }]]) {
    h.queue(facts.name, value)
    const received = await h.app.inject(input(facts))
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), expected)
  }
  for (const invalid of [{ first_approved_at: 'invalid date' }, { created_by: 'invalid UUID' }]) {
    h.queue(facts.name, { ...dto, ...invalid })
    error(h, facts, await h.app.inject(input(facts)), 503, 'unavailable')
  }
  const details = operations.find(operation => operation.name === 'approveJoinCommunityRequest')
  const request = { ...input(details), payload: { kind: 'updateDetails', city: 'c'.repeat(120), state_province: null } }
  const saved = { ...response(operations.find(operation => operation.name === 'readDetails')).dto, city: request.payload.city, state_province: null }
  h.queue('saveDetails', saved)
  const received = await h.app.inject(request)
  assert.equal(received.statusCode, 200)
  assert.deepEqual(received.json(), saved)
  error(h, details, await h.app.inject({ ...request, payload: { kind: 'updateDetails', city: 'c'.repeat(121) } }), 400, 'invalid_request')
  h.queue('saveDetails', { ...saved, city: 'c'.repeat(121) })
  error(h, details, await h.app.inject(request), 503, 'unavailable')
})

test('nullable staff fields preserve valid values, null, and legacy serializer behavior', async t => {
  const h = harness(t)
  for (const name of ['getPublicCommunityDirectory', 'memberDirectory']) {
    const operation = operations.find(operation => operation.name === name)
    const roles = ['owner', 'admin', null, 'unexpected-role']
    const dto = response(operation).dto
    dto.rows = roles.map(staff_role => ({
      ...dto.rows[0],
      staff_role,
    }))
    h.queue(name, result(operation, dto))
    const received = await h.app.inject(input(operation))
    assert.equal(received.statusCode, 200, name)
    assert.deepEqual(received.json(), dto, name)
  }
})
test('joining uses the own entry-request resource without a command tag', async t => {
  const h = harness(t)
  const url = '/api/communities/' + tenantId + '/accounts/me/entry-request'
  const dto = { outcome: 'pending', tenantId, requestId: targetId }
  h.queue('joinCommunity', dto)
  const response = await h.app.inject({ method: 'POST', url, headers: authorization, payload: { profile } })
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json(), dto)
  assert.deepEqual(h.calls.at(-1), { name: 'joinCommunity', args: [{ actorId, requestId: h.requests.at(-1).id }, tenantId, profile] })
  for (const payload of [{ kind: 'join', profile }, { profile: { ...profile, bio: 'b'.repeat(2001) } },
    { profile: { displayName: 'Player', bio: null, hidden: true } }, {}]) {
    assert.equal((await h.app.inject({ method: 'POST', url, headers: authorization, payload })).statusCode, 400)
  }
})
test('withdrawing uses a required exact request identifier and no command body', async t => {
  const h = harness(t)
  const url = '/api/communities/' + tenantId + '/accounts/me/entry-request'
  const request = { method: 'DELETE', url: url + '?requestId=' + targetId, headers: authorization }
  const dto = { outcome: 'community_join_withdrawn', tenantId }
  h.queue('withdrawCommunityEntryRequest', dto)
  const response = await h.app.inject(request)
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json(), dto)
  assert.deepEqual(h.calls.at(-1), { name: 'withdrawCommunityEntryRequest', args: [{ actorId, requestId: h.requests.at(-1).id }, tenantId, targetId] })
  for (const invalid of [{ ...request, url }, { ...request, url: url + '?requestId=invalid' },
    { ...request, url: request.url + '&requestId=' + actorId }, { ...request, payload: {} }]) {
    assert.equal((await h.app.inject(invalid)).statusCode, 400)
  }
})
test('deactivation and reactivation use dedicated bodyless POST requests', async t => {
  const h = harness(t)
  for (const [suffix, name] of [['deactivate', 'deactivateOwnCommunityAccount'], ['reactivate', 'reactivateOwnCommunityAccount']]) {
    const request = { method: 'POST', url: '/api/communities/' + tenantId + '/accounts/me/' + suffix, headers: authorization }
    const dto = { outcome: 'accepted', tenantId }
    h.queue(name, dto)
    const response = await h.app.inject(request)
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.json(), dto)
    assert.deepEqual(h.calls.at(-1), { name, args: [{ actorId, requestId: h.requests.at(-1).id }, tenantId] })
    assert.equal((await h.app.inject({ ...request, payload: {} })).statusCode, 400)
  }
})
test('own entry request read replaces the retired request route', async t => {
  const h = harness(t)
  const url = '/api/communities/' + tenantId + '/accounts/me/entry-request'
  h.queue('readOwnCommunityEntryRequest', { request: null })
  assert.deepEqual((await h.app.inject({ url, headers: authorization })).json(), { request: null })
  assert.equal((await h.app.inject({ url: '/api/communities/' + tenantId + '/me/request', headers: authorization })).statusCode, 404)
})

test('staff commands return operation-specific review and queue projections', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization }
  const review = { standing: 'pending', revision: targetId }
  h.queue('reviewAccount', { row: { ...review, request_id: actorId, outcome: 'ignored', tenantId } })
  const reviewed = await h.app.inject({ ...request, payload: { kind: 'reviewAccount', target: targetId } })
  assert.equal(reviewed.statusCode, 200)
  assert.deepEqual(reviewed.json(), review)
  assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId, target: targetId }])
  h.queue('reviewAccount', { status: 404 })
  assert.equal((await h.app.inject({ ...request, payload: { kind: 'reviewAccount', target: targetId } })).json().code, 'unavailable')
  h.queue('reviewAccount', new IneligibleActorError())
  const deniedReview = await h.app.inject({ ...request, payload: { kind: 'reviewAccount', target: targetId } })
  assert.equal(deniedReview.statusCode, 403)
  assert.equal(deniedReview.json().code, 'unavailable')
  const row = { id: targetId, kind: 'join', user_id: actorId, requested_at: '2026-11-04T00:00:00.000Z', revision: targetId, standing: 'pending', first_approved_at: null, has_disciplinary_restriction: false, display_name: 'Player' }
  for (const page of [{ rows: [row], next: targetId }, { rows: [], next: null }]) {
    h.queue('pendingRequests', { ...page, outcome: 'ignored', tenantId, revision: targetId, standing: 'pending',
      rows: page.rows.map(item => ({ ...item, internal_secret: 'omit' })) })
    const received = await h.app.inject({ ...request, payload: { kind: 'listEntryRequests', after: targetId } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), page)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId }, { after: targetId }])
  }
})

test('the replaced staff command, review and entry queue routes are not registered', async t => {
  const h = harness(t)
  const path = `/api/communities/${tenantId}`
  for (const [method, url] of [['POST', `${path}/commands`], ['GET', `${path}/activation-requests`], ['GET', `${path}/accounts/${targetId}/review`], ['GET', `${path}/staff-candidates`], ['GET', `${path}/staff`], ['GET', `${path}/staff/${targetId}`], ['GET', `${path}/participant-permissions`], ['GET', `${path}/accounts/${targetId}/permissions`], ['PATCH', `${path}/accounts/${targetId}/permissions`]]) {
    assert.equal((await h.app.inject({ method, url, headers: authorization })).statusCode, 404)
  }
  assert.equal(h.calls.length, 0)
})

test('listStaffCandidates uses its own page projection and validated body', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization }
  const row = { tenant_id: tenantId, user_id: targetId, standing: 'approved', display_name: 'Player', staff_role: 'admin', staff_status: 'paused' }
  const rows = [row, { ...row, staff_role: null, staff_status: null }, { ...row, staff_role: 'unexpected-role', staff_status: 'unexpected-status' }]
  for (const page of [{ rows, next: targetId }, { rows: [], next: null }]) {
    h.queue('staffCandidates', { ...page, outcome: 'ignored', rows: page.rows.map(item => ({ ...item, internal_secret: 'omit' })) })
    const received = await h.app.inject({ ...request, payload: { kind: 'listStaffCandidates', after: targetId } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), page)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId }, { after: targetId }])
  }
  for (const payload of [{ kind: 'listStaffCandidates', after: 'invalid' }, { kind: 'listStaffCandidates', cursor: 'invalid' }]) {
    assert.equal((await h.app.inject({ ...request, payload })).statusCode, 400)
  }
})

test('staff record commands retain distinct page and exact projections', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization }
  const metadata = { tenant_id: tenantId, user_id: targetId, created_at: '2026-11-04T00:00:00.000Z', updated_at: '2026-11-04T00:00:00.000Z', created_by: actorId, updated_by: actorId }
  const row = { ...metadata, role: 'admin', status: 'paused', ...fullPermissions }
  for (const page of [{ rows: [row], next: 'opaque-cursor' }, { rows: [], next: null }]) {
    h.queue('listStaff', { ...page, outcome: 'ignore', rows: page.rows.map(item => ({ ...item, can_post_public_events: true })) })
    const received = await h.app.inject({ ...request, payload: { kind: 'listStaff', cursor: 'opaque-cursor', limit: '2' } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), page)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId }, { cursor: 'opaque-cursor', limit: '2' }])
  }
  h.queue('readStaff', { ...row, can_post_public_events: true })
  const exact = await h.app.inject({ ...request, payload: { kind: 'readStaff', userId: targetId } })
  assert.equal(exact.statusCode, 200)
  assert.deepEqual(exact.json(), row)
  assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId, userId: targetId }])
  for (const payload of [{ kind: 'readStaff' }, { kind: 'readStaff', userId: targetId, target: actorId }, { kind: 'listStaff', limit: '0' }, { kind: 'listStaff', limit: 2 }, { kind: 'listStaff', after: targetId }]) {
    assert.equal((await h.app.inject({ ...request, payload })).statusCode, 400)
  }
})

test('participant permission management commands serialize only participant fields', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization }
  const row = { tenant_id: tenantId, user_id: targetId, created_at: '2026-11-04T00:00:00.000Z', updated_at: '2026-11-04T00:00:00.000Z', created_by: actorId, updated_by: actorId, can_post_public_events: true }
  for (const page of [{ rows: [row], next: 'opaque-cursor' }, { rows: [], next: null }]) {
    h.queue('listParticipantPermissions', { ...page, rows: page.rows.map(item => ({ ...item, ...fullPermissions, role: 'admin', status: 'active' })) })
    const received = await h.app.inject({ ...request, payload: { kind: 'listParticipantPermissions', cursor: 'opaque-cursor', limit: '1' } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), page)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId }, { cursor: 'opaque-cursor', limit: '1' }])
  }
  for (const [name, payload, args] of [
    ['readParticipantPermissions', { kind: 'readParticipantPermissions', userId: targetId }, [{ tenantId, userId: targetId }]],
    ['saveParticipantPermissions', { kind: 'updateParticipantPermissions', userId: targetId, can_post_public_events: true }, [{ tenantId, userId: targetId }, { can_post_public_events: true }]],
  ]) {
    h.queue(name, { ...row, ...fullPermissions, role: 'admin', status: 'active' })
    const received = await h.app.inject({ ...request, payload })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), row)
    assert.deepEqual(h.calls.at(-1).args.slice(1), args)
    assert.equal((await h.app.inject({ ...request, payload: { ...payload, can_grant_staff: true } })).statusCode, 400)
  }
  for (const payload of [{ kind: 'updateParticipantPermissions', userId: targetId }, { kind: 'updateParticipantPermissions', userId: targetId, can_post_public_events: 'true' }, { kind: 'readParticipantPermissions', userId: targetId, can_post_public_events: true }, { kind: 'listParticipantPermissions', limit: '101' }]) {
    assert.equal((await h.app.inject({ ...request, payload })).statusCode, 400)
  }
})

test('own participant permissions uses verified actor context and rejects additional query fields', async t => {
  const h = harness(t)
  const request = { method: 'GET', url: `/api/communities/${tenantId}/accounts/me/permissions`, headers: authorization }
  const row = { tenant_id: tenantId, user_id: actorId, created_at: '2026-11-04T00:00:00.000Z', updated_at: '2026-11-04T00:00:00.000Z', created_by: actorId, updated_by: actorId, can_post_public_events: false }
  h.queue('readOwnParticipantPermissions', { ...row, role: 'admin', ...fullPermissions })
  const received = await h.app.inject(request)
  assert.equal(received.statusCode, 200)
  assert.deepEqual(received.json(), row)
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1).args)), [{ actorId, requestId: h.requests.at(-1).id }, { tenantId }])
  assert.equal((await h.app.inject({ ...request, url: request.url + '?userId=' + targetId })).statusCode, 400)
})

test('retired configuration, roster and history routes are not registered', async t => {
  const h = harness(t), path = `/api/communities/${tenantId}`
  for (const [method, suffix] of [['GET', '/accounts'], ['HEAD', '/accounts'], ['PATCH', '/details'],
    ['PATCH', '/settings'], ['PUT', '/copy/community.hero.heading'], ['DELETE', '/copy/community.hero.heading'],
    ['GET', '/history'], ['HEAD', '/history']]) {
    assert.equal((await h.app.inject({ method, url: path + suffix, headers: authorization })).statusCode, 404)
  }
  assert.equal(h.calls.length, 0)
})

test('owner roster uses the staff command and preserves the paginated account projection', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization,
    payload: { kind: 'listAccounts', cursor: 'opaque-cursor', limit: '2' } }
  const account = { tenant_id: tenantId, user_id: targetId, standing: 'approved',
    first_approved_at: null, has_disciplinary_restriction: false, created_at: '2026-11-04T00:00:00.000Z',
    updated_at: '2026-11-04T00:00:00.000Z', created_by: actorId, updated_by: null }
  for (const page of [{ rows: [account], next: 'next-cursor' }, { rows: [], next: null }]) {
    h.queue('ownerAccounts', { ...page, outcome: 'omit', tenantId, rows: page.rows.map(row => ({ ...row, internal_secret: 'omit' })) })
    const received = await h.app.inject(request)
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), page)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId }, { cursor: 'opaque-cursor', limit: '2' }])
  }
  for (const invalid of [{ limit: '0' }, { limit: '101' }, { limit: 2 }, { cursor: '' }, { cursor: 'x'.repeat(1025) }, { after: targetId }]) {
    assert.equal((await h.app.inject({ ...request, payload: { ...request.payload, ...invalid } })).statusCode, 400)
  }
  const actual = createHttpHarness(t)
  actual.eligible([account])
  const received = await actual.app.inject({ ...request, payload: { kind: 'listAccounts' } })
  assert.deepEqual(received.json(), { rows: [account], next: null })
  assert.equal(actual.queries.length, 2)
  for (const parameter of [actorId, tenantId, 51]) assert.ok(actual.queries.at(-1).parameters.includes(parameter))
})

test('details and settings staff edits require a real field and return their respective metadata records', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization }
  for (const [kind, operationName, edits, invalid] of [
    ['updateDetails', 'saveDetails', { city: 'c'.repeat(120), state_province: null }, { city: 'c'.repeat(121) }],
    ['updateSettings', 'saveSettings', { pause_community_events: false }, { pause_community_events: 'false' }],
  ]) {
    const ordinaryRead = operations.find(operation => operation.name === operationName.replace('save', 'read'))
    const dto = { ...response(ordinaryRead).dto, ...edits }
    h.queue(operationName, { ...dto, outcome: 'omit', tenantId, internal_secret: 'omit' })
    const received = await h.app.inject({ ...request, payload: { kind, ...edits } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), dto)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId }, edits])
    for (const payload of [{ kind }, { kind, ...invalid }, { kind, ...edits, unrelated: true }]) {
      assert.equal((await h.app.inject({ ...request, payload })).statusCode, 400)
    }
  }
})

test('copy commands preserve copy-slot validation and exact copy collection results', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization }
  const contentKey = 'community.hero.heading'
  const dto = response(operations.find(operation => operation.name === 'readCopy')).dto
  for (const [kind, fields, expected] of [['saveCopy', { text_value: 'Heading' }, dto], ['deleteCopy', {}, { rows: [] }]]) {
    h.queue(kind, { ...expected, next: 'omit', rows: expected.rows.map(row => ({ ...row, internal_secret: 'omit' })) })
    const received = await h.app.inject({ ...request, payload: { kind, contentKey, ...fields } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), expected)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId, contentKey }, ...(kind === 'saveCopy' ? [fields] : [])])
    assert.equal((await h.app.inject({ ...request, payload: { kind, contentKey: 'unknown', ...fields } })).statusCode, 400)
  }
  for (const payload of [{ kind: 'deleteCopy', contentKey, text_value: 'wrong' },
    { kind: 'saveCopy', contentKey }, { kind: 'saveCopy', contentKey, text_value: 'x'.repeat(2001) }]) {
    assert.equal((await h.app.inject({ ...request, payload })).statusCode, 400)
  }
})

test('audit staff command preserves every optional filter and open audit details', async t => {
  const h = harness(t)
  const request = { method: 'POST', url: `/api/communities/${tenantId}/staff/commands`, headers: authorization }
  const filters = { target: targetId, category: 'community_account', eventId: actorId, cursor: 'opaque-cursor', limit: '2' }
  const dto = { rows: [{ id: targetId, tenant_id: tenantId, action: 'community_approved', target_user_id: null,
    content_key: null, created_at: '2026-11-04T00:00:00.000Z', created_by: actorId, operation_id: actorId,
    reason: null, details: { future: [{ subject: 'kept', count: 1 }], flag: true, 'line\nbreak': null }, categories: ['community_account'] }], next: 'opaque-next' }
  for (const page of [dto, { rows: [], next: null }]) {
    h.queue('history', { ...page, outcome: 'omit', tenantId, rows: page.rows.map(row => ({ ...row, internal_secret: 'omit' })) })
    const received = await h.app.inject({ ...request, payload: { kind: 'audit', ...filters } })
    assert.equal(received.statusCode, 200)
    assert.deepEqual(received.json(), page)
    assert.deepEqual(h.calls.at(-1).args.slice(1), [{ tenantId }, filters])
  }
  for (const invalid of [{ category: 'unknown' }, { eventId: 'not-uuid' }, { limit: 2 }, { cursor: 'x'.repeat(1025) }]) {
    assert.equal((await h.app.inject({ ...request, payload: { kind: 'audit', ...filters, ...invalid } })).statusCode, 400)
  }
})

test('configuration, roster and audit commands preserve protected denial envelopes and cache policy', async t => {
  const h = harness(t)
  const operation = operations.find(operation => operation.name === 'approveJoinCommunityRequest')
  const request = input(operation)
  for (const [name, payload, status, code] of [
    ['ownerAccounts', { kind: 'listAccounts' }, 404, 'missing'],
    ['saveDetails', { kind: 'updateDetails', name: 'Community' }, 403, 'forbidden'],
    ['saveSettings', { kind: 'updateSettings', auto_approve_users: false }, 403, 'forbidden'],
    ['saveCopy', { kind: 'saveCopy', contentKey: 'community.hero.heading', text_value: 'Heading' }, 403, 'forbidden'],
    ['deleteCopy', { kind: 'deleteCopy', contentKey: 'community.hero.heading' }, 404, 'missing'],
    ['history', { kind: 'audit', cursor: 'not-a-cursor' }, 400, 'invalid_cursor'],
  ]) {
    h.queue(name, new IneligibleActorError())
    error(h, operation, await h.app.inject({ ...request, payload }), 403, 'ineligible')
    h.queue(name, new ApplicationError(status, code))
    error(h, operation, await h.app.inject({ ...request, payload }), status, code)
  }
})
