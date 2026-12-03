export const staffFlags = [
  'can_approve_users',
  'can_grant_staff',
  'can_modify_content',
  'can_discipline_users',
  'can_discipline_staff',
  'can_manage_community_activities',
  'can_manage_official_activities',
  'can_manage_community_permissions',
  'can_see_private_events',
  'can_manage_settings',
  'can_moderate_all_chats',
  'can_audit_community_accounts',
  'can_audit_staff_accounts',
] as const
export type StaffFlag = typeof staffFlags[number]
export type StaffPermissions = Record<StaffFlag, boolean>
export type CuratedProfile = { displayName: string; bio: string | null }
export type CreateCommunityInput = {
  name: string; slug: string; country: string; timezone: string; region: string; city: string; profile: CuratedProfile
}
type DisciplineInput = { target: string; revision: string; reason?: string }
export type StaffLifecycleCommand =
  | { kind: 'approveJoinRequest'; requestId: string; revision: string }
  | ({ kind: 'suspendAccount' } & DisciplineInput)
  | ({ kind: 'removeUserFromCommunity' } & DisciplineInput)
  | ({ kind: 'clearAccountRestriction' } & DisciplineInput)
  | { kind: 'grantStaffAssignment' | 'resumeStaffAssignment'; target: string }
  | { kind: 'revokeStaffAssignment'; target: string; reason?: string }
  | { kind: 'reappointStaff'; target: string; permissions: StaffPermissions }
  | { kind: 'updateStaffPermissions'; target: string; permissions: Partial<StaffPermissions> }
  | { kind: 'archiveCommunity' | 'restoreCommunity' }
export type ReviewAccountCommand = { kind: 'reviewAccount'; target: string }
export type ListEntryRequestsCommand = { kind: 'listEntryRequests'; after?: string }
export type StaffCommand = StaffLifecycleCommand | ReviewAccountCommand | ListEntryRequestsCommand
export type AccountReview = { standing: 'pending' | 'approved' | 'suspended' | 'inactive'; revision: string }
export type EntryRequest = {
  id: string; kind: 'join' | 'reactivation'; user_id: string; requested_at: string; revision: string;
  standing: AccountReview['standing']; first_approved_at: string | null; has_disciplinary_restriction: boolean; display_name: string | null
}
export type EntryRequestPage = { rows: EntryRequest[]; next: string | null }
export type CommandResult = { outcome: string; tenantId: string; revision?: string; requestId?: string }
