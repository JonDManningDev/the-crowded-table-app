import { sql, type Expression } from 'kysely'
import { jsonObjectFrom } from 'kysely/helpers/postgres'
import { ApplicationError } from '../../http-errors.ts'
import { staffFlags, type CommunityTransactionContext, type ConfigurationKind, type StaffFlag, type StaffPermissions, type Tx } from './types.ts'

/*
 * Types
 */

export type Account = { standing: 'approved' | 'pending' | 'suspended' | 'inactive'; revision: string; previouslyApproved: boolean; restricted: boolean }

type CommunityManagementFacts = {
  community: { operational_status: string } | undefined
  account: { standing: string } | undefined
  assignment: Staff | undefined
}

const requirementFailureStatusCodes = {
  missing: 404,
  forbidden: 403,
  state_conflict: 409,
  unavailable: 503,
} as const

type RequirementFailure = keyof typeof requirementFailureStatusCodes

export type PendingEntryRequest = { id: string; user_id: string; kind: 'join' | 'reactivation' }

export type Staff = {
  role: 'owner' | 'admin'
  status: 'active' | 'paused' | 'revoked'
  permissions: StaffPermissions
}

/*
 * Fact Loaders
 */

/** @factLoader */
export async function loadApproveJoinCommunityFacts(tx: Tx, tenant: string, requestId: string) {
  const row = await tx.selectFrom('app_private.community_account_requests as r')
    .select(['r.id', 'r.user_id', 'r.kind'])
    .select(eb => jsonObjectFrom(buildLockedCommunityAccountQuery(tx, tenant, eb.ref('r.user_id'))).as('account'))
    .where('r.tenant_id', '=', tenant).where('r.id', '=', requestId).where('r.kind', '=', 'join')
    .$narrowType<{ kind: 'join' }>()
    .executeTakeFirst()

  if (!row) return undefined

  const { account, ...request } = row
  return { request, account }
}

/** @factLoader */
export async function loadCommunityLifecycleTargetFacts(tx: Tx, tenant: string, user: string) {
  const facts = await tx.selectNoFrom([
    jsonObjectFrom(buildLockedCommunityAccountQuery(tx, tenant, user)).as('account'),
    jsonObjectFrom(selectStaffAssignment(tx, tenant, user)).as('assignment'),
  ]).executeTakeFirstOrThrow()
  return { account: facts.account ?? undefined, assignment: composeStaff(facts.assignment) }
}

/** @factLoader */
export async function loadCommunityManagementFacts(tx: Tx, actor: string, tenant: string): Promise<CommunityManagementFacts> {
  const row = await tx.selectFrom('tenants as t')
    .leftJoin('community_accounts as c', join => join.onRef('c.tenant_id', '=', 't.id').on('c.user_id', '=', actor))
    .leftJoin('tenant_staff_assignments as s', join => join.onRef('s.tenant_id', '=', 't.id').on('s.user_id', '=', actor))
    .select(['t.operational_status', 'c.user_id as accountId', 'c.standing', 's.role', 's.status'])
    .select(staffFlags.map(key => `s.${key}` as const))
    .where('t.id', '=', tenant).executeTakeFirst()

  if (!row) return { community: undefined, account: undefined, assignment: undefined }

  return { community: { operational_status: row.operational_status },
    account: row.accountId === null ? undefined : { standing: row.standing! }, assignment: composeStaff(row) }
}

/** @factLoader */
export async function loadCommunityStaffFacts({ tx, tenant, actor }: CommunityTransactionContext) {
  return composeStaff(await selectStaffAssignment(tx, tenant, actor).executeTakeFirst())
}

/** @factLoader */
export function loadCommunityWithdrawalFacts(tx: Tx, tenant: string, actor: string, requestId: string) {
  return tx.withSchema('public').selectFrom('tenants as t')
    .leftJoin('app_private.community_account_requests as r', join => join
      .onRef('r.tenant_id', '=', 't.id').on('r.user_id', '=', actor).on('r.id', '=', requestId))
    .leftJoinLateral(eb => eb.selectFrom('community_accounts as c')
      .select('c.standing')
      .whereRef('c.tenant_id', '=', 't.id').whereRef('c.user_id', '=', 'r.user_id')
      .where('t.operational_status', '=', 'active')
      .forUpdate('c').$narrowType<{ standing: Account['standing'] }>().as('account'), join => join.onTrue())
    .select(['t.operational_status', 'r.user_id', 'account.standing'])
    .where('t.id', '=', tenant).executeTakeFirst()
}

/** @factLoader */
export async function loadCreateCommunityFacts(tx: Tx, actor: string) {
  return { account: await tx.selectFrom('user_accounts').select('user_id').where('user_id', '=', actor).executeTakeFirst() }
}

/** @factLoader */
export function loadJoinCommunityFacts(tx: Tx, tenant: string, actor: string) {
  return tx.selectFrom('tenant_settings as settings')
    .select(eb => [
      'settings.auto_approve_users as autoApproveUsers',
      eb.selectFrom('community_accounts as account').select('account.standing')
        .whereRef('account.tenant_id', '=', 'settings.tenant_id').where('account.user_id', '=', actor)
        .forUpdate().as('existingStanding'),
    ])
    .where('settings.tenant_id', '=', tenant).executeTakeFirstOrThrow()
}

/** @factLoader */
export function checkForExistingRequest({ tx, tenant, actor }: CommunityTransactionContext) {
  return tx.selectFrom('app_private.community_account_requests').select('id')
    .where('tenant_id', '=', tenant).where('user_id', '=', actor).executeTakeFirst()
}

/** @factLoader */
export async function loadReactivateCommunityAccountFacts({ tx, tenant, actor }: CommunityTransactionContext) {
  const row = await buildLockedCommunityAccountQuery(tx, tenant, actor)
    .select(eb => eb.selectFrom('tenant_settings').select('auto_approve_users')
      .where('tenant_id', '=', tenant).as('autoApproveUsers'))
    .executeTakeFirst()

  if (!row) return { account: undefined, community: undefined }

  const { autoApproveUsers, ...account } = row
  return { account, community: autoApproveUsers === null ? undefined : { autoApproveUsers } }
}

/** @factLoader */
export async function lockStaffGrantAuthEligibility(tx: Tx, target: string) {
  const { rows: [eligibility] } = await sql<{ authEligible: boolean }>`
    select app_private.auth_identity_eligible(${target},true) as "authEligible"`.execute(tx)
  return eligibility.authEligible
}

// History joins these facts into the statement that reads the audit rows.
export function selectHistoryViewerFacts(tx: Tx, actor: string) {
  return tx.selectFrom('tenants as t')
    .innerJoin('community_accounts as c', join => join.onRef('c.tenant_id', '=', 't.id').on('c.user_id', '=', actor))
    .innerJoin('tenant_staff_assignments as s', join => join.onRef('s.tenant_id', '=', 't.id').on('s.user_id', '=', actor))
    .select(['t.id as tenant_id', 't.operational_status', 'c.standing', 's.role', 's.status',
      's.can_audit_community_accounts', 's.can_audit_staff_accounts'])
}

/*
 * Helpers
 */

/** @policyRequirement */
function enforceRequirement(condition: boolean, failure: RequirementFailure): asserts condition {
  if (!condition) {
    throw new ApplicationError(requirementFailureStatusCodes[failure], failure)
  }
}

// Locks a targeted community_accounts row and allows for additional fact querying to be added to the same request.
function buildLockedCommunityAccountQuery(tx: Tx, tenant: string, user: string | Expression<string>) {
  return tx.selectFrom('community_accounts').select([
    'standing', 'revision', 'has_disciplinary_restriction as restricted',
    sql<boolean>`first_approved_at is not null`.as('previouslyApproved'),
  ]).where('tenant_id', '=', tenant).where('user_id', '=', user).forUpdate()
    .$narrowType<{ standing: Account['standing'] }>()
}

function selectStaffAssignment(tx: Tx, tenant: string, user: string | Expression<string>) {
  return tx.selectFrom('tenant_staff_assignments').select(['role', 'status', ...staffFlags])
    .where('tenant_id', '=', tenant).where('user_id', '=', user)
    .$narrowType<Pick<Staff, 'role' | 'status'>>()
}

type StaffAssignmentRow = { role: string | null; status: string | null } & Record<StaffFlag, boolean | null>

function composeStaff(row: StaffAssignmentRow | null | undefined): Staff | undefined {
  if (!row || row.role === null) return undefined
  return {
    role: row.role as Staff['role'],
    status: row.status as Staff['status'],
    permissions: Object.fromEntries(staffFlags.map(key => [key, row[key]!])) as StaffPermissions,
  }
}

/*
 * Requirements and Decisions
 */

/** @policyRequirement */
export function requireEligibleJoinRequest(
  facts: Awaited<ReturnType<typeof loadApproveJoinCommunityFacts>>, revision: string,
): asserts facts is NonNullable<typeof facts> {
  const account = facts?.account
  const isEligibleJoinRequest = facts?.request.kind === 'join' && !!account && account.revision === revision
    && account.standing === 'pending' && !account.restricted && !account.previouslyApproved
  enforceRequirement(isEligibleJoinRequest, 'state_conflict')
}

/** @policyRequirement */
export function requireActiveCommunity(operationalStatus: string | undefined) {
  const isCommunityActive = operationalStatus === 'active'
  enforceRequirement(isCommunityActive, 'missing')
}

/** @policyRequirement */
export function requireActiveStaffPermission(assignment: Staff | undefined, permission: StaffFlag): asserts assignment is Staff {
  const hasActiveStaffPermission = assignment?.status === 'active' && assignment.permissions[permission]
  enforceRequirement(hasActiveStaffPermission, 'forbidden')
}

/** @policyRequirement */
export function requireCommunityLifecycleRoot(operationalStatus: string | undefined) {
  const communityExists = operationalStatus !== undefined
  enforceRequirement(communityExists, 'missing')
}

/** @policyRequirement */
export function requireCommunityOwner(assignment: Staff | undefined): asserts assignment is Staff {
  const isActiveOwner = assignment?.status === 'active' && assignment.role === 'owner'
  enforceRequirement(isActiveOwner, 'forbidden')
}

/** @policyRequirement */
export function requireCanDisciplineStaffAccount(actor: Staff, target: Staff | undefined) {
  const isTargetNonRevokedStaff = !!target && target.status !== 'revoked'
  if (isTargetNonRevokedStaff) requireActiveStaffPermission(actor, 'can_discipline_staff')
}

/** @policyRequirement */
export function requireSuspendableCommunityAccount(standing: Account['standing']) {
  const isEligibleForSuspension = standing === 'approved' || standing === 'suspended'
  enforceRequirement(isEligibleForSuspension, 'state_conflict')
}

/** @policyRequirement */
export function requireRestrictedCommunityAccount(hasDisciplinaryRestriction: boolean) {
  enforceRequirement(hasDisciplinaryRestriction, 'state_conflict')
}

/** @policyRequirement */
export function requireCanCreateCommunity(facts: Awaited<ReturnType<typeof loadCreateCommunityFacts>>): void {
  // A verified identity without its atomically provisioned account is a storage
  // failure, matching the prior required-root/FK failure rather than a new rule.
  const hasProvisionedAccount = facts.account !== undefined
  enforceRequirement(hasProvisionedAccount, 'unavailable')
}

/** @policyRequirement */
export function requireCanEditConfiguration(facts: CommunityManagementFacts, kind: ConfigurationKind) {
  const { community, account, assignment } = facts
  const communityExists = !!community
  enforceRequirement(communityExists, 'missing')

  const isApprovedActiveStaff = account?.standing === 'approved' && assignment?.status === 'active'
  enforceRequirement(isApprovedActiveStaff, 'forbidden')

  const canManageCommunityInCurrentStatus = community.operational_status === 'active' || assignment.role === 'owner'
  enforceRequirement(canManageCommunityInCurrentStatus, 'forbidden')

  const canEditConfiguration = kind === 'details' ? assignment.role === 'owner'
    : kind === 'settings' ? assignment.permissions.can_manage_settings : assignment.permissions.can_modify_content
  enforceRequirement(canEditConfiguration, 'forbidden')
}

/** @policyRequirement */
export function requireNewStaffAssignment(standing: Account['standing'], assignment: Staff | undefined) {
  const isEligibleForNewStaffAssignment = standing === 'approved' && !assignment
  enforceRequirement(isEligibleForNewStaffAssignment, 'state_conflict')
}

/** @policyRequirement */
export function requireEligibleStaffGrantTarget(isAuthEligible: boolean) {
  enforceRequirement(isAuthEligible, 'state_conflict')
}

/** @policyRequirement */
export function requireResumableStaffAssignment(
  standing: Account['standing'], assignment: Staff | undefined, isSelf: boolean,
): asserts assignment is Staff {
  const isEligibleForStaffResumption = !isSelf && standing === 'approved' && assignment?.status === 'paused'
  enforceRequirement(isEligibleForStaffResumption, 'state_conflict')
}

/** @policyRequirement */
export function requireReappointableStaffAssignment(
  standing: Account['standing'], assignment: Staff | undefined,
): asserts assignment is Staff {
  const isEligibleForStaffReappointment = standing === 'approved' && assignment?.status === 'revoked'
  enforceRequirement(isEligibleForStaffReappointment, 'state_conflict')
}

/** @policyRequirement */
export function requireActiveOrPausedStaffAssignment(assignment: Staff | undefined): asserts assignment is Staff {
  const isActiveOrPausedAssignment = assignment?.status === 'active' || assignment?.status === 'paused'
  enforceRequirement(isActiveOrPausedAssignment, 'state_conflict')
}

/** @policyRequirement */
export function requireEditableStaffPermissions(role: Staff['role'], permissions: Partial<StaffPermissions>) {
  const areAuditPermissionsOnly = Object.keys(permissions).every(key => key === 'can_audit_community_accounts' || key === 'can_audit_staff_accounts')
  const canEditStaffPermissions = role === 'owner' || areAuditPermissionsOnly
  enforceRequirement(canEditStaffPermissions, 'forbidden')
}

/** @policyRequirement */
export function requireCanManageParticipantPermissions(facts: CommunityManagementFacts) {
  const { community, account, assignment } = facts
  const communityExists = !!community
  enforceRequirement(communityExists, 'missing')

  const isApprovedActiveStaff = account?.standing === 'approved' && assignment?.status === 'active'
  enforceRequirement(isApprovedActiveStaff, 'forbidden')

  const canManageCommunityInCurrentStatus = community.operational_status === 'active' || assignment.role === 'owner'
  enforceRequirement(canManageCommunityInCurrentStatus, 'forbidden')

  const canManageParticipantPermissions = assignment.permissions.can_manage_community_permissions
  enforceRequirement(canManageParticipantPermissions, 'forbidden')
}

/** @policyRequirement */
export function requireInactiveCommunityAccount(account: Account | undefined): asserts account is Account {
  const isAccountInactive = account?.standing === 'inactive'
  enforceRequirement(isAccountInactive, 'state_conflict')
}

/** @policyRequirement */
export function requireWithdrawableCommunityAccount(standing: Account['standing'] | null | undefined) {
  const isEligibleForWithdrawal = standing === 'pending' || standing === 'inactive'
  enforceRequirement(isEligibleForWithdrawal, 'state_conflict')
}

/** @policyRequirement */
export function requireOwnActivationRequest(requestOwner: string | null | undefined, actor: string) {
  const isOwnActivationRequest = requestOwner === actor
  enforceRequirement(isOwnActivationRequest, 'state_conflict')
}

/** @policyRequirement */
export function requireNotCommunityOwner(
  account: Account | null | undefined, assignment: Staff | null | undefined, revision?: string,
): asserts account is Account {
  const isCurrentAccount = !!account && (revision === undefined || revision === account.revision)
  enforceRequirement(isCurrentAccount, 'state_conflict')

  const isNotOwner = assignment?.role !== 'owner'
  enforceRequirement(isNotOwner, 'forbidden')
}
