import { supabase } from '../../lib/supabase'
import { staffFlags } from './community-commands'
import type { CommandResult, StaffCommand, StaffLifecycleCommand, ReviewAccountCommand, ListEntryRequestsCommand, AccountReview, EntryRequest, EntryRequestPage, CreateCommunityInput,
  ListStaffCandidatesCommand, ListStaffCommand, ReadStaffCommand, ListParticipantPermissionsCommand, ParticipantPermissionCommand,
  RecordPage, StaffCandidate, StaffRecord, ParticipantPermissions,
  ListAccountsCommand, UpdateDetailsCommand, UpdateSettingsCommand, CopyCommand, AuditCommand,
  AccountFacts, AccountPage, CommunityDetailsRecord, CommunitySettingsRecord, CopyCollection, AuditPage } from './community-commands'

async function post(expectedUserId: string, path: string, body: StaffCommand | CreateCommunityInput): Promise<unknown> {
  if (!supabase) throw new Error('Community services are not configured.')
  const { data, error } = await supabase.auth.getSession()
  if (error || data.session?.user.id !== expectedUserId) throw Object.assign(new Error('Verified account required'), { code: 'ineligible' })
  const response = await fetch(path, { method: 'POST', redirect: 'error', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body) })
  const result: unknown = await response.json()
  if (!response.ok) throw Object.assign(new Error('Community command failed'), { code: isObject(result) ? result.code : undefined })
  return result
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}
function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return values.some(option => option === value)
}
function isStanding(value: unknown): value is AccountReview['standing'] {
  return isOneOf(value, ['pending', 'approved', 'suspended', 'inactive'])
}
function hasRecordAttribution(row: Record<string, unknown>) {
  return typeof row.created_at === 'string' && typeof row.updated_at === 'string' &&
    isNullableString(row.created_by) && isNullableString(row.updated_by)
}
function hasAccountMetadata(row: Record<string, unknown>) {
  return typeof row.tenant_id === 'string' && typeof row.user_id === 'string' && hasRecordAttribution(row)
}
function isLifecycleResult(result: unknown): result is CommandResult {
  return isObject(result) && typeof result.tenantId === 'string' && result.tenantId.length > 0 && typeof result.outcome === 'string' &&
    (result.revision === undefined || typeof result.revision === 'string') &&
    (result.requestId === undefined || typeof result.requestId === 'string')
}
function lifecycleResult(result: unknown): CommandResult {
  if (!isLifecycleResult(result)) throw new Error('Invalid command response')
  return result
}
function pageResult<T>(result: Record<string, unknown>, isRecord: (row: unknown) => row is T): RecordPage<T> {
  if (!Array.isArray(result.rows) || !result.rows.every(isRecord) || !isNullableString(result.next)) throw new Error('Invalid command response')
  return { rows: result.rows, next: result.next }
}
function isAccountReview(row: unknown): row is AccountReview {
  return isObject(row) && isStanding(row.standing) && typeof row.revision === 'string'
}
function isEntryRequest(row: unknown): row is EntryRequest {
  return isObject(row) && typeof row.id === 'string' && isOneOf(row.kind, ['join', 'reactivation']) &&
    typeof row.user_id === 'string' && typeof row.requested_at === 'string' && typeof row.revision === 'string' &&
    isStanding(row.standing) && isNullableString(row.first_approved_at) && typeof row.has_disciplinary_restriction === 'boolean' &&
    isNullableString(row.display_name)
}
function isStaffCandidate(row: unknown): row is StaffCandidate {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.user_id === 'string' && row.standing === 'approved' &&
    isNullableString(row.display_name) && (row.staff_role === null || isOneOf(row.staff_role, ['owner', 'admin'])) &&
    (row.staff_status === null || isOneOf(row.staff_status, ['active', 'paused', 'revoked']))
}
function isCommunityDetails(row: unknown): row is CommunityDetailsRecord {
  return isObject(row) && typeof row.id === 'string' && typeof row.slug === 'string' && typeof row.name === 'string' &&
    typeof row.country_code === 'string' && isNullableString(row.state_province) && isNullableString(row.city) &&
    typeof row.timezone === 'string' && isOneOf(row.operational_status, ['active', 'archived']) && hasRecordAttribution(row)
}
function isCommunitySettings(row: unknown): row is CommunitySettingsRecord {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.auto_approve_users === 'boolean' &&
    typeof row.pause_community_events === 'boolean' && typeof row.allow_public_directory_visibility === 'boolean' && hasRecordAttribution(row)
}
function isCopyRecord(row: unknown): row is CopyCollection['rows'][number] {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.text_value === 'string' && hasRecordAttribution(row) &&
    isOneOf(row.content_key, ['community.hero.eyebrow', 'community.hero.heading', 'community.hero.description',
      'community.welcome.eyebrow', 'community.welcome.heading', 'community.welcome.body', 'community.welcome.emphasis'])
}
function isAccountFacts(row: unknown): row is AccountFacts {
  return isObject(row) && hasAccountMetadata(row) && isStanding(row.standing) &&
    typeof row.has_disciplinary_restriction === 'boolean' && isNullableString(row.first_approved_at)
}
function isStaffRecord(row: unknown): row is StaffRecord {
  return isObject(row) && hasAccountMetadata(row) &&
    isOneOf(row.role, ['owner', 'admin']) && isOneOf(row.status, ['active', 'paused', 'revoked']) &&
    staffFlags.every(flag => typeof row[flag] === 'boolean')
}
function isParticipantPermissions(row: unknown): row is ParticipantPermissions {
  return isObject(row) && hasAccountMetadata(row) && typeof row.can_post_public_events === 'boolean'
}
function isAuditEntry(row: unknown): row is AuditPage['rows'][number] {
  return isObject(row) && typeof row.id === 'string' && typeof row.tenant_id === 'string' &&
    typeof row.action === 'string' && isNullableString(row.target_user_id) && isNullableString(row.content_key) &&
    typeof row.created_at === 'string' && isNullableString(row.created_by) && typeof row.operation_id === 'string' &&
    isNullableString(row.reason) && isObject(row.details) && Array.isArray(row.categories) &&
    row.categories.every(category => isOneOf(category, ['community_account', 'staff_account', 'community_lifecycle', 'community_configuration']))
}
export const submitCommunity = async (userId: string, input: CreateCommunityInput) => lifecycleResult(await post(userId, '/api/communities', input))

export function sendStaffCommand(userId: string, tenantId: string, input: StaffLifecycleCommand): Promise<CommandResult>
export function sendStaffCommand(userId: string, tenantId: string, input: ReviewAccountCommand): Promise<AccountReview>
export function sendStaffCommand(userId: string, tenantId: string, input: ListEntryRequestsCommand): Promise<EntryRequestPage>
export function sendStaffCommand(userId: string, tenantId: string, input: ListStaffCandidatesCommand): Promise<RecordPage<StaffCandidate>>
export function sendStaffCommand(userId: string, tenantId: string, input: ListStaffCommand): Promise<RecordPage<StaffRecord>>
export function sendStaffCommand(userId: string, tenantId: string, input: ReadStaffCommand): Promise<StaffRecord>
export function sendStaffCommand(userId: string, tenantId: string, input: ListParticipantPermissionsCommand): Promise<RecordPage<ParticipantPermissions>>
export function sendStaffCommand(userId: string, tenantId: string, input: ParticipantPermissionCommand): Promise<ParticipantPermissions>
export function sendStaffCommand(userId: string, tenantId: string, input: ListAccountsCommand): Promise<AccountPage>
export function sendStaffCommand(userId: string, tenantId: string, input: UpdateDetailsCommand): Promise<CommunityDetailsRecord>
export function sendStaffCommand(userId: string, tenantId: string, input: UpdateSettingsCommand): Promise<CommunitySettingsRecord>
export function sendStaffCommand(userId: string, tenantId: string, input: CopyCommand): Promise<CopyCollection>
export function sendStaffCommand(userId: string, tenantId: string, input: AuditCommand): Promise<AuditPage>
export function sendStaffCommand(userId: string, tenantId: string, input: StaffCommand): Promise<CommandResult | AccountReview | EntryRequestPage | RecordPage<StaffCandidate> | RecordPage<StaffRecord> | RecordPage<ParticipantPermissions> | StaffRecord | ParticipantPermissions | AccountPage | CommunityDetailsRecord | CommunitySettingsRecord | CopyCollection | AuditPage>
export async function sendStaffCommand(userId: string, tenantId: string, input: StaffCommand) {
  const result = await post(userId, '/api/communities/' + encodeURIComponent(tenantId) + '/staff/commands', input)
  if (!isObject(result)) throw new Error('Invalid command response')
  switch (input.kind) {
    case 'approveJoinRequest':
    case 'suspendAccount':
    case 'removeUserFromCommunity':
    case 'clearAccountRestriction':
    case 'grantStaffAssignment':
    case 'resumeStaffAssignment':
    case 'revokeStaffAssignment':
    case 'reappointStaff':
    case 'updateStaffPermissions':
    case 'archiveCommunity':
    case 'restoreCommunity':
      return lifecycleResult(result)
    case 'reviewAccount':
      if (!isAccountReview(result)) throw new Error('Invalid command response')
      return result
    case 'listStaffCandidates':
      return pageResult(result, isStaffCandidate)
    case 'listEntryRequests':
      return pageResult(result, isEntryRequest)
    case 'updateDetails':
      if (!isCommunityDetails(result)) throw new Error('Invalid command response')
      return result
    case 'updateSettings':
      if (!isCommunitySettings(result)) throw new Error('Invalid command response')
      return result
    case 'saveCopy':
    case 'deleteCopy':
      if (!Array.isArray(result.rows) || !result.rows.every(isCopyRecord)) throw new Error('Invalid command response')
      return { rows: result.rows }
    case 'listAccounts':
      return pageResult(result, isAccountFacts)
    case 'listStaff':
      return pageResult(result, isStaffRecord)
    case 'readStaff':
      if (!isStaffRecord(result)) throw new Error('Invalid command response')
      return result
    case 'listParticipantPermissions':
      return pageResult(result, isParticipantPermissions)
    case 'readParticipantPermissions':
    case 'updateParticipantPermissions':
      if (!isParticipantPermissions(result)) throw new Error('Invalid command response')
      return result
    case 'audit':
      return pageResult(result, isAuditEntry)
    default: {
      const unexpectedCommand: never = input
      throw new Error('Unsupported staff command', { cause: unexpectedCommand })
    }
  }
}
