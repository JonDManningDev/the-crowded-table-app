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
type RecordPaging = { cursor?: string; limit?: string }
export type ListStaffCandidatesCommand = { kind: 'listStaffCandidates'; after?: string }
export type ListStaffCommand = { kind: 'listStaff' } & RecordPaging
export type ReadStaffCommand = { kind: 'readStaff'; userId: string }
export type ListParticipantPermissionsCommand = { kind: 'listParticipantPermissions' } & RecordPaging
export type ParticipantPermissionCommand =
  | { kind: 'readParticipantPermissions'; userId: string }
  | { kind: 'updateParticipantPermissions'; userId: string; can_post_public_events: boolean }
type NonEmptyEdit<T> = { [K in keyof T]: Pick<T, K> & Partial<Omit<T, K>> }[keyof T]
type CommunityDetailFields = { name: string; country_code: string; state_province: string | null; city: string | null; timezone: string }
type CommunitySettingFields = { auto_approve_users: boolean; pause_community_events: boolean; allow_public_directory_visibility: boolean }
type CommunityCopyKey = 'community.hero.eyebrow' | 'community.hero.heading' | 'community.hero.description'
  | 'community.welcome.eyebrow' | 'community.welcome.heading' | 'community.welcome.body' | 'community.welcome.emphasis'
type AuditCategory = 'community_account' | 'staff_account' | 'community_lifecycle' | 'community_configuration'
export type ListAccountsCommand = { kind: 'listAccounts' } & RecordPaging
export type UpdateDetailsCommand = { kind: 'updateDetails' } & NonEmptyEdit<CommunityDetailFields>
export type UpdateSettingsCommand = { kind: 'updateSettings' } & NonEmptyEdit<CommunitySettingFields>
export type CopyCommand = { kind: 'saveCopy'; contentKey: CommunityCopyKey; text_value: string } | { kind: 'deleteCopy'; contentKey: CommunityCopyKey }
export type AuditCommand = { kind: 'audit'; target?: string; category?: AuditCategory; eventId?: string } & RecordPaging
export type StaffCommand = StaffLifecycleCommand | ReviewAccountCommand | ListEntryRequestsCommand |
  ListStaffCandidatesCommand | ListStaffCommand | ReadStaffCommand | ListParticipantPermissionsCommand | ParticipantPermissionCommand
  | ListAccountsCommand | UpdateDetailsCommand | UpdateSettingsCommand | CopyCommand | AuditCommand
export type AccountReview = { standing: 'pending' | 'approved' | 'suspended' | 'inactive'; revision: string }
export type EntryRequest = {
  id: string; kind: 'join' | 'reactivation'; user_id: string; requested_at: string; revision: string;
  standing: AccountReview['standing']; first_approved_at: string | null; has_disciplinary_restriction: boolean; display_name: string | null
}
export type RecordPage<T> = { rows: T[]; next: string | null }
export type EntryRequestPage = RecordPage<EntryRequest>
export type StaffCandidate = { tenant_id: string; user_id: string; standing: 'approved'; display_name: string | null;
  staff_role: 'owner' | 'admin' | null; staff_status: 'active' | 'paused' | 'revoked' | null }
type RecordAttribution = { created_at: string; updated_at: string; created_by: string | null; updated_by: string | null }
type RecordMetadata = RecordAttribution & { tenant_id: string; user_id: string }
export type StaffRecord = RecordMetadata & StaffPermissions & { role: 'owner' | 'admin'; status: 'active' | 'paused' | 'revoked' }
export type ParticipantPermissions = RecordMetadata & { can_post_public_events: boolean }
export type CommandResult = { outcome: string; tenantId: string; revision?: string; requestId?: string }
export type AccountFacts = RecordMetadata & {
  standing: AccountReview['standing']; first_approved_at: string | null; has_disciplinary_restriction: boolean
}
export type AccountPage = RecordPage<AccountFacts>
export type CommunityDetailsRecord = CommunityDetailFields & RecordAttribution & { id: string; slug: string; operational_status: 'active' | 'archived' }
export type CommunitySettingsRecord = CommunitySettingFields & RecordAttribution & { tenant_id: string }
export type CopyCollection = { rows: (RecordAttribution & { tenant_id: string; content_key: CommunityCopyKey; text_value: string })[] }
export type AuditPage = { rows: {
  id: string; tenant_id: string; action: string; target_user_id: string | null; content_key: string | null;
  created_at: string; created_by: string | null; operation_id: string; reason: string | null; details: Record<string, unknown>;
  categories: AuditCategory[]
}[]; next: string | null }
