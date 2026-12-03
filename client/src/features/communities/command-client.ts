import { supabase } from '../../lib/supabase'
import type { CommandResult, StaffCommand, StaffLifecycleCommand, ReviewAccountCommand, ListEntryRequestsCommand, AccountReview, EntryRequestPage, CreateCommunityInput } from './community-commands'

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
export const submitCommunity = async (userId: string, input: CreateCommunityInput) => lifecycleResult(await post(userId, '/api/communities', input))

export function sendStaffCommand(userId: string, tenantId: string, input: StaffLifecycleCommand): Promise<CommandResult>
export function sendStaffCommand(userId: string, tenantId: string, input: ReviewAccountCommand): Promise<AccountReview>
export function sendStaffCommand(userId: string, tenantId: string, input: ListEntryRequestsCommand): Promise<EntryRequestPage>
export function sendStaffCommand(userId: string, tenantId: string, input: StaffCommand): Promise<CommandResult | AccountReview | EntryRequestPage>
export async function sendStaffCommand(userId: string, tenantId: string, input: StaffCommand) {
  const result = await post(userId, '/api/communities/' + encodeURIComponent(tenantId) + '/staff/commands', input)
  switch (input.kind) {
    case 'reviewAccount':
      if (!['pending', 'approved', 'suspended', 'inactive'].includes(result.standing) || typeof result.revision !== 'string') throw new Error('Invalid command response')
      return result as AccountReview
    case 'listEntryRequests':
      if (!Array.isArray(result.rows) || (result.next !== null && typeof result.next !== 'string')) throw new Error('Invalid command response')
      return result as EntryRequestPage
    default:
      return lifecycleResult(result)
  }
}
