// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createCommunity, readCommunityCreationOptions } from './api'
import { sendStaffCommand } from './command-client'
import { staffFlags } from './community-commands'
import { validateCommunityCreation } from './creation'
import type { CommunityCreationDraft } from './types'

const db = vi.hoisted(() => ({ configured: true, auth: { getSession: vi.fn() } }))
vi.mock('../../lib/supabase', () => ({ get supabase() { return db.configured ? db : null } }))
const draft = (): CommunityCreationDraft => ({ name: '  Fictional game club  ', slug: 'fictional-game-club', country: 'HN',
  region: '  Francisco Morazan  ', city: '  Tegucigalpa  ', timezone: ' America/Tegucigalpa ', displayName: ' Player ', bio: ' ' })
const send = vi.fn()
beforeEach(() => {
  vi.resetAllMocks()
  db.configured = true
  db.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'fixture', user: { id: 'viewer' } } } })
  vi.stubGlobal('fetch', send)
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
it('posts the exact submitted owner profile and tenant fields with the session bearer', async () => {
  send.mockResolvedValue(Response.json({ tenantId: 'tenant', outcome: 'created' }, { status: 201 }))
  const input = { ...draft(), actor: 'forged' }
  const pending = createCommunity('viewer', input)
  input.city = 'Changed'
  expect(await pending).toMatchObject({ id: 'tenant', locationLabel: 'Tegucigalpa, Francisco Morazan, Honduras' })
  expect(send).toHaveBeenCalledOnce()
  const [url, init] = send.mock.calls[0]
  expect(url).toBe('/api/communities')
  expect(init.headers.Authorization).toBe('Bearer fixture')
  expect(JSON.parse(init.body)).toEqual({ name: 'Fictional game club', slug: 'fictional-game-club', country: 'HN', region: 'Francisco Morazan',
    city: 'Tegucigalpa', timezone: 'America/Tegucigalpa', profile: { displayName: 'Player', bio: null } })
})
it('does not submit a previous viewer’s form after an account switch', async () => {
  db.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'changed', user: { id: 'someone-else' } } } })
  await expect(createCommunity('viewer',draft())).rejects.toThrow('verified account')
  expect(send).not.toHaveBeenCalled()
})
it('rejects missing configuration and empty responses', async () => {
  db.configured = false
  await expect(createCommunity('viewer', draft())).rejects.toThrow('not configured')
  db.configured = true
  send.mockResolvedValue(Response.json({}))
  await expect(createCommunity('viewer', draft())).rejects.toThrow('Check Your communities')
})
it.each([['handle_taken','already in use'],['unauthenticated','verified account'],['invalid_details','check the community details']])(
  'preserves recovery for %s', async (code,message) => {
    send.mockResolvedValue(Response.json({ code }, { status: 400 }))
    await expect(createCommunity('viewer', draft())).rejects.toThrow(message)
    expect(send).toHaveBeenCalledOnce()
  })
it('supplies isolated English country labels, sorted zones and a device-based initial zone', () => {
  const options = readCommunityCreationOptions()
  expect(options.countries.find(country => country.code === 'HN')?.name).toBe('Honduras')
  expect(options.countries.map(country => country.name)).toEqual(options.countries.map(country => country.name).sort((a, b) => a.localeCompare(b)))
  expect(options.timezones).toContain(options.initialTimezone)
  expect(options.timezones).toContain('UTC')
  expect(options.timezones).toEqual([...new Set(options.timezones)].sort())
  options.countries[0].name = 'Changed'
  options.timezones.length = 0
  expect(readCommunityCreationOptions().countries[0].name).not.toBe('Changed')
  expect(readCommunityCreationOptions().timezones.length).toBeGreaterThan(0)
  expect(send).not.toHaveBeenCalled()
})
it('preserves browser timezone and zone-list fallbacks without a service request', () => {
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => { throw new Error('Unavailable') })
  vi.spyOn(Intl, 'supportedValuesOf').mockImplementation(() => { throw new Error('Unavailable') })
  expect(readCommunityCreationOptions()).toMatchObject({ initialTimezone: 'UTC', timezones: ['UTC', 'UTC', 'America/Tegucigalpa'] })
  expect(send).not.toHaveBeenCalled()
})
it('retains local validation bounds without pretending to validate recognized timezones', () => {
  expect(validateCommunityCreation({ ...draft(), name: ' ', slug: 'valid' })).toContain('community name')
  expect(validateCommunityCreation({ ...draft(), name: 'x'.repeat(121) })).toContain('1–120')
  expect(validateCommunityCreation({ ...draft(), slug: 'two--hyphens' })).toContain('single hyphens')
  expect(validateCommunityCreation({ ...draft(), city: 'x'.repeat(121) })).toContain('120 characters')
  expect(validateCommunityCreation({ ...draft(), timezone: ' ' })).toContain('time zone')
  expect(validateCommunityCreation({ ...draft(), name: 'x'.repeat(120), city: 'x'.repeat(120), timezone: 'ServerValidatesThis' })).toBeNull()
})

it('uses the staff route for each distinct command result', async () => {
  const review = { standing: 'pending', revision: 'revision' } as const
  send.mockResolvedValueOnce(Response.json(review))
  const result = await sendStaffCommand('viewer', 'tenant/id', { kind: 'reviewAccount', target: 'member' })
  expect(result.revision).toBe('revision')
  expect(result).toEqual(review)
  const page = { rows: [], next: null }
  send.mockResolvedValueOnce(Response.json(page))
  expect(await sendStaffCommand('viewer', 'tenant/id', { kind: 'listEntryRequests', after: 'request' })).toEqual(page)
  const lifecycle = { outcome: 'archived', tenantId: 'tenant/id' }
  send.mockResolvedValueOnce(Response.json(lifecycle))
  expect(await sendStaffCommand('viewer', 'tenant/id', { kind: 'archiveCommunity' })).toEqual(lifecycle)
  expect(send.mock.calls.map(([url, init]) => [url, init.method, init.headers.Authorization, JSON.parse(init.body)])).toEqual([
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'reviewAccount', target: 'member' }],
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'listEntryRequests', after: 'request' }],
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'archiveCommunity' }],
  ])
})
it('does not issue a staff command for a changed session and rejects mismatched response shapes', async () => {
  await expect(sendStaffCommand('previous', 'tenant', { kind: 'restoreCommunity' })).rejects.toMatchObject({ code: 'ineligible' })
  expect(send).not.toHaveBeenCalled()
  send.mockResolvedValueOnce(Response.json({ outcome: 'saved', tenantId: 'tenant' }))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'reviewAccount', target: 'member' })).rejects.toThrow('Invalid command response')
})

it('uses distinct record and page results for staff and participant permission operations', async () => {
  const metadata = { tenant_id: 'tenant', user_id: 'member', created_at: '2026-12-03T00:00:00Z', updated_at: '2026-12-03T00:00:00Z', created_by: null, updated_by: null }
  const participant = { ...metadata, can_post_public_events: true }
  const staff = { ...metadata, role: 'admin', status: 'active', ...Object.fromEntries(staffFlags.map(flag => [flag, false])) }
  const candidate = { tenant_id: 'tenant', user_id: 'member', standing: 'approved', display_name: 'Player', staff_role: null, staff_status: null }
  const cases = [
    [{ kind: 'listStaffCandidates', after: 'member' }, { rows: [candidate], next: null }],
    [{ kind: 'listStaff', cursor: 'opaque', limit: '2' }, { rows: [staff], next: 'next' }],
    [{ kind: 'readStaff', userId: 'member' }, staff],
    [{ kind: 'listParticipantPermissions', limit: '1' }, { rows: [], next: null }],
    [{ kind: 'readParticipantPermissions', userId: 'member' }, participant],
    [{ kind: 'updateParticipantPermissions', userId: 'member', can_post_public_events: true }, participant],
  ] as const
  for (const [input, result] of cases) {
    send.mockResolvedValueOnce(Response.json(result))
    expect(await sendStaffCommand('viewer', 'tenant/id', input)).toEqual(result)
    const [url, init] = send.mock.calls.at(-1)!
    expect([url, init.method, init.headers.Authorization, JSON.parse(init.body)]).toEqual(['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', input])
  }
  send.mockResolvedValueOnce(Response.json(participant))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'readStaff', userId: 'member' })).rejects.toThrow('Invalid command response')
})

it('sends roster, configuration and audit commands and handles their distinct results', async () => {
  const metadata = { created_at: '2026-12-03T00:00:00Z', updated_at: '2026-12-03T00:00:00Z', created_by: 'owner', updated_by: null }
  const details = { id: 'tenant', slug: 'community', name: 'Community', country_code: 'GT', state_province: null,
    city: null, timezone: 'UTC', operational_status: 'active', ...metadata } as const
  const settings = { tenant_id: 'tenant', auto_approve_users: false, pause_community_events: false, allow_public_directory_visibility: true, ...metadata }
  const copy = { rows: [{ tenant_id: 'tenant', content_key: 'community.hero.heading', text_value: 'Heading', ...metadata }] }
  const roster = { rows: [{ tenant_id: 'tenant', user_id: 'member', standing: 'approved', first_approved_at: null,
    has_disciplinary_restriction: false, ...metadata }], next: 'opaque' }
  const audit = { rows: [{ id: 'event', tenant_id: 'tenant', action: 'tenants.update', target_user_id: null, content_key: null,
    created_at: metadata.created_at, created_by: 'owner', operation_id: 'operation', reason: null, details: {}, categories: ['community_configuration'] }], next: null }
  send.mockResolvedValueOnce(Response.json(roster))
  expect(await sendStaffCommand('viewer', 'tenant/id', { kind: 'listAccounts', limit: '2', cursor: 'cursor' })).toEqual(roster)
  send.mockResolvedValueOnce(Response.json(details))
  expect((await sendStaffCommand('viewer', 'tenant/id', { kind: 'updateDetails', city: null })).city).toBeNull()
  send.mockResolvedValueOnce(Response.json(settings))
  expect((await sendStaffCommand('viewer', 'tenant/id', { kind: 'updateSettings', auto_approve_users: false })).auto_approve_users).toBe(false)
  send.mockResolvedValueOnce(Response.json(copy))
  expect(await sendStaffCommand('viewer', 'tenant/id', { kind: 'saveCopy', contentKey: 'community.hero.heading', text_value: 'Heading' })).toEqual(copy)
  send.mockResolvedValueOnce(Response.json({ rows: [] }))
  expect(await sendStaffCommand('viewer', 'tenant/id', { kind: 'deleteCopy', contentKey: 'community.hero.heading' })).toEqual({ rows: [] })
  send.mockResolvedValueOnce(Response.json(audit))
  expect(await sendStaffCommand('viewer', 'tenant/id', { kind: 'audit', target: 'member', category: 'community_configuration', eventId: 'event', cursor: 'cursor', limit: '2' })).toEqual(audit)
  expect(send.mock.calls.map(([url, init]) => [url, init.method, init.headers.Authorization, JSON.parse(init.body)])).toEqual([
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'listAccounts', limit: '2', cursor: 'cursor' }],
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'updateDetails', city: null }],
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'updateSettings', auto_approve_users: false }],
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'saveCopy', contentKey: 'community.hero.heading', text_value: 'Heading' }],
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'deleteCopy', contentKey: 'community.hero.heading' }],
    ['/api/communities/tenant%2Fid/staff/commands', 'POST', 'Bearer fixture', { kind: 'audit', target: 'member', category: 'community_configuration', eventId: 'event', cursor: 'cursor', limit: '2' }],
  ])
  send.mockResolvedValueOnce(Response.json(audit))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'listAccounts' })).rejects.toThrow('Invalid command response')
  send.mockResolvedValueOnce(Response.json(roster))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'audit' })).rejects.toThrow('Invalid command response')
  send.mockResolvedValueOnce(Response.json(roster))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'deleteCopy', contentKey: 'community.hero.heading' })).rejects.toThrow('Invalid command response')
})

it('rejects participant permission records without the required attribution', async () => {
  send.mockResolvedValueOnce(Response.json({ tenant_id: 'tenant', user_id: 'member', can_post_public_events: true }))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'readParticipantPermissions', userId: 'member' })).rejects.toThrow('Invalid command response')
})

it('validates all fields of a nonempty entry-request page', async () => {
  const request = { id: 'request', kind: 'join', user_id: 'member', requested_at: '2026-12-03T00:00:00Z', revision: 'revision',
    standing: 'pending', first_approved_at: null, has_disciplinary_restriction: false, display_name: 'Player' }
  const requestPage = { rows: [request], next: 'next' }
  send.mockResolvedValueOnce(Response.json(requestPage))
  expect(await sendStaffCommand('viewer', 'tenant', { kind: 'listEntryRequests' })).toEqual(requestPage)
  send.mockResolvedValueOnce(Response.json({ rows: [{ ...request, revision: undefined }], next: null }))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'listEntryRequests' })).rejects.toThrow('Invalid command response')
})

it('rejects invalid literal values, incomplete results, and non-object payloads', async () => {
  const metadata = { tenant_id: 'tenant', user_id: 'member', created_at: '2026-12-03T00:00:00Z', updated_at: '2026-12-03T00:00:00Z', created_by: null, updated_by: null }
  const cases = [
    [{ kind: 'readStaff', userId: 'member' }, { ...metadata, role: ['admin'], status: 'active', ...Object.fromEntries(staffFlags.map(flag => [flag, false])) }],
    [{ kind: 'listStaffCandidates' }, { rows: [{ ...metadata, standing: 'approved', display_name: null, staff_role: null, staff_status: ['active'] }], next: null }],
    [{ kind: 'listAccounts' }, { rows: [{ ...metadata, standing: 'approved', first_approved_at: null, has_disciplinary_restriction: false, updated_at: undefined }], next: null }],
    [{ kind: 'updateDetails', city: null }, { id: 'tenant', name: 'Community' }],
    [{ kind: 'updateSettings', auto_approve_users: false }, { tenant_id: 'tenant', auto_approve_users: false, pause_community_events: false, allow_public_directory_visibility: true }],
    [{ kind: 'deleteCopy', contentKey: 'community.hero.heading' }, { rows: [{ ...metadata, content_key: 'unknown', text_value: 'Heading' }] }],
    [{ kind: 'audit' }, { rows: [{ ...metadata, id: 'event', action: 'tenants.update', operation_id: 'operation', target_user_id: null,
      content_key: null, reason: null, details: {}, categories: ['unknown'] }], next: null }],
    [{ kind: 'archiveCommunity' }, { tenantId: 'tenant', outcome: 'archived', revision: 2 }],
    [{ kind: 'reviewAccount', target: 'member' }, null],
  ] as const
  for (const [input, result] of cases) {
    send.mockResolvedValueOnce(Response.json(result))
    await expect(sendStaffCommand('viewer', 'tenant', input)).rejects.toThrow('Invalid command response')
  }
  send.mockResolvedValueOnce(Response.json({ code: 'state_conflict' }, { status: 409 }))
  await expect(sendStaffCommand('viewer', 'tenant', { kind: 'restoreCommunity' })).rejects.toMatchObject({ code: 'state_conflict' })
})
