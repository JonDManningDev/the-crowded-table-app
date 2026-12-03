import { supabase } from '../../lib/supabase'
import { staffFlags } from './community-commands'
import type { CommandResult, StaffCommand, StaffLifecycleCommand, ReviewAccountCommand, ListEntryRequestsCommand, AccountReview, EntryRequestPage, CreateCommunityInput,
  ListStaffCandidatesCommand, ListStaffCommand, ReadStaffCommand, ListParticipantPermissionsCommand, ParticipantPermissionCommand,
  RecordPage, StaffCandidate, StaffRecord, ParticipantPermissions,
  ListAccountsCommand, UpdateDetailsCommand, UpdateSettingsCommand, CopyCommand, AuditCommand,
  AccountFacts, AccountPage, CommunityDetailsRecord, CommunitySettingsRecord, CopyCollection, AuditPage } from './community-commands'

async function post(expectedUserId: string, path: string, body: StaffCommand | CreateCommunityInput) {
  if (!supabase) throw new Error('Community services are not configured.')
  const { data, error } = await supabase.auth.getSession()
  if (error || data.session?.user.id !== expectedUserId) throw Object.assign(new Error('Verified account required'), { code: 'ineligible' })
  const response = await fetch(path, { method: 'POST', redirect: 'error', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body) })
  const result = await response.json()
  if (!response.ok) throw Object.assign(new Error('Community command failed'), { code: result.code })
  return result
}

function lifecycleResult(result: Record<string, unknown>): CommandResult {
  if (typeof result.tenantId !== 'string' || !result.tenantId || typeof result.outcome !== 'string') throw new Error('Invalid command response')
  return result as CommandResult
}
function pageResult<T>(result: Record<string, unknown>, isRecord: (row: unknown) => row is T): RecordPage<T> {
  if (!Array.isArray(result.rows) || !result.rows.every(isRecord) || (result.next !== null && typeof result.next !== 'string')) throw new Error('Invalid command response')
  return { rows: result.rows, next: result.next }
}
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
function isStaffRecord(row: unknown): row is StaffRecord {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.user_id === 'string' &&
    ['owner', 'admin'].includes(String(row.role)) && ['active', 'paused', 'revoked'].includes(String(row.status)) &&
    staffFlags.every(flag => typeof row[flag] === 'boolean')
}
function isParticipantPermissions(row: unknown): row is ParticipantPermissions {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.user_id === 'string' && typeof row.can_post_public_events === 'boolean'
}
function isStaffCandidate(row: unknown): row is StaffCandidate {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.user_id === 'string' && row.standing === 'approved' &&
    (row.display_name === null || typeof row.display_name === 'string') &&
    (row.staff_role === null || ['owner', 'admin'].includes(String(row.staff_role))) && (row.staff_status === null || ['active', 'paused', 'revoked'].includes(String(row.staff_status)))
}
function isAccountFacts(row: unknown): row is AccountFacts {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.user_id === 'string' &&
    ['pending', 'approved', 'suspended', 'inactive'].includes(String(row.standing)) &&
    typeof row.has_disciplinary_restriction === 'boolean' &&
    (row.first_approved_at === null || typeof row.first_approved_at === 'string')
}
function isCopyRecord(row: unknown): row is CopyCollection['rows'][number] {
  return isObject(row) && typeof row.tenant_id === 'string' && typeof row.content_key === 'string' && typeof row.text_value === 'string'
}
function isAuditEntry(row: unknown): row is AuditPage['rows'][number] {
  return isObject(row) && typeof row.id === 'string' && typeof row.tenant_id === 'string' &&
    typeof row.action === 'string' && typeof row.operation_id === 'string' && Array.isArray(row.categories) && isObject(row.details)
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
  switch (input.kind) {
    case 'reviewAccount':
      if (!['pending', 'approved', 'suspended', 'inactive'].includes(result.standing) || typeof result.revision !== 'string') throw new Error('Invalid command response')
      return result as AccountReview
    case 'listEntryRequests':
      if (!Array.isArray(result.rows) || (result.next !== null && typeof result.next !== 'string')) throw new Error('Invalid command response')
      return result as EntryRequestPage
    case 'listStaffCandidates':
      return pageResult(result, isStaffCandidate)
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
    case 'listAccounts':
      return pageResult(result, isAccountFacts)
    case 'updateDetails':
      if (typeof result.id !== 'string' || typeof result.name !== 'string') throw new Error('Invalid command response')
      return result as CommunityDetailsRecord
    case 'updateSettings':
      if (typeof result.tenant_id !== 'string' || typeof result.auto_approve_users !== 'boolean'
        || typeof result.pause_community_events !== 'boolean' || typeof result.allow_public_directory_visibility !== 'boolean') throw new Error('Invalid command response')
      return result as CommunitySettingsRecord
    case 'saveCopy':
    case 'deleteCopy':
      if (!Array.isArray(result.rows) || !result.rows.every(isCopyRecord)) throw new Error('Invalid command response')
      return { rows: result.rows }
    case 'audit':
      return pageResult(result, isAuditEntry)
    default:
      return lifecycleResult(result)
  }
}
