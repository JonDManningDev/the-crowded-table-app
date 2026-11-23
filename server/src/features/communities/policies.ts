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

type Decision = 'allowed' | 'missing' | 'forbidden' | 'stale'

export type PendingEntryRequest = { id: string; user_id: string; kind: 'join' | 'reactivation' }

export type Staff = StaffPermissions & { role: 'owner' | 'admin'; status: 'active' | 'paused' | 'revoked' }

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
  return { account: facts.account ?? undefined, assignment: facts.assignment ?? undefined }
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

  const assignment: Staff | undefined = row.role === null ? undefined : {
    role: row.role as Staff['role'], status: row.status as Staff['status'],
    ...Object.fromEntries(staffFlags.map(key => [key, row[key]!])) as StaffPermissions,
  }
  return { community: { operational_status: row.operational_status },
    account: row.accountId === null ? undefined : { standing: row.standing! }, assignment }
}

/** @factLoader */
export function loadCommunityStaffFacts({ tx, tenant, actor }: CommunityTransactionContext) {
  return selectStaffAssignment(tx, tenant, actor).executeTakeFirst()
}

/** @factLoader */
export async function loadCommunityWithdrawalFacts(tx: Tx, tenant: string, actor: string, requestId: string) {
  return (await sql<{ operational_status: string; user_id: string | null; standing: Account['standing'] | null }>`
    select t.operational_status,r.user_id,account.standing
    from public.tenants t
    left join app_private.community_account_requests r
      on r.tenant_id=t.id and r.user_id=${actor} and r.id=${requestId}
    left join lateral (
      select c.standing from public.community_accounts c
      where c.tenant_id=t.id and c.user_id=r.user_id and t.operational_status='active'
      for update of c
    ) account on true
    where t.id=${tenant}`.execute(tx)).rows[0]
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
function requireDecision(decision: Decision): void {
  if (decision === 'missing') throw new ApplicationError(404, 'missing')
  if (decision === 'forbidden') throw new ApplicationError(403, 'forbidden')
  if (decision === 'stale') throw new ApplicationError(409, 'stale_state')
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

/*
 * Requirements and Decisions
 */

/** @policyRequirement */
export function requireEligibleJoinRequest(
  facts: Awaited<ReturnType<typeof loadApproveJoinCommunityFacts>>, revision: string,
): asserts facts is NonNullable<typeof facts> {
  const account = facts?.account
  if (facts?.request.kind !== 'join' || !account || account.revision !== revision || account.standing !== 'pending'
    || account.restricted || account.previouslyApproved) {
    requireDecision('stale')
  }
}

/** @policyRequirement */
export function requireActiveCommunity(operationalStatus: string | undefined) {
  requireDecision(operationalStatus === 'active' ? 'allowed' : 'missing')
}

/** @policyRequirement */
export function requireActiveStaffPermission(assignment: Staff | undefined, permission: StaffFlag): asserts assignment is Staff {
  requireDecision(assignment?.status === 'active' && assignment[permission] ? 'allowed' : 'forbidden')
}

/** @policyRequirement */
export function requireCommunityLifecycleRoot(operationalStatus: string | undefined) {
  requireDecision(operationalStatus === undefined ? 'missing' : 'allowed')
}

/** @policyRequirement */
export function requireCommunityOwner(assignment: Staff | undefined): asserts assignment is Staff {
  requireDecision(assignment?.status === 'active' && assignment.role === 'owner' ? 'allowed' : 'forbidden')
}

/** @policyRequirement */
export function requireCanDisciplineStaffAccount(actor: Staff, target: Staff | undefined) {
  if (target && target.status !== 'revoked') requireActiveStaffPermission(actor, 'can_discipline_staff')
}

/** @policyRequirement */
export function requireSuspendableCommunityAccount(standing: Account['standing']) {
  requireDecision(standing === 'approved' || standing === 'suspended' ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireRestrictedCommunityAccount(restricted: boolean) {
  requireDecision(restricted ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireCanCreateCommunity(facts: Awaited<ReturnType<typeof loadCreateCommunityFacts>>): void {
  // A verified identity without its atomically provisioned account is a storage
  // failure, matching the prior required-root/FK failure rather than a new rule.
  if (!canCreateCommunity(facts)) throw new ApplicationError(503, 'unavailable')
}

export function canCreateCommunity(facts: Awaited<ReturnType<typeof loadCreateCommunityFacts>>): boolean {
  return facts.account !== undefined
}

/** @policyRequirement */
export function requireCanEditConfiguration(facts: CommunityManagementFacts, kind: ConfigurationKind) { requireDecision(canEditConfiguration(facts, kind)) }

export function canEditConfiguration(facts: CommunityManagementFacts, kind: ConfigurationKind): Decision {
  if (!facts.community) return 'missing'
  const staff = facts.account?.standing === 'approved' && facts.assignment?.status === 'active' ? facts.assignment : undefined
  if (!staff || (facts.community.operational_status !== 'active' && staff.role !== 'owner')) return 'forbidden'
  return (kind === 'details' ? staff.role === 'owner' : kind === 'settings' ? staff.can_manage_settings : staff.can_modify_content)
    ? 'allowed' : 'forbidden'
}

/** @policyRequirement */
export function requireNewStaffAssignment(standing: Account['standing'], assignment: Staff | undefined) {
  requireDecision(standing === 'approved' && !assignment ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireEligibleStaffGrantTarget(eligible: boolean) {
  requireDecision(eligible ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireResumableStaffAssignment(
  standing: Account['standing'], assignment: Staff | undefined, isSelf: boolean,
): asserts assignment is Staff {
  requireDecision(!isSelf && standing === 'approved' && assignment?.status === 'paused' ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireReappointableStaffAssignment(
  standing: Account['standing'], assignment: Staff | undefined,
): asserts assignment is Staff {
  requireDecision(standing === 'approved' && assignment?.status === 'revoked' ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireActiveOrPausedStaffAssignment(assignment: Staff | undefined): asserts assignment is Staff {
  requireDecision(assignment?.status === 'active' || assignment?.status === 'paused' ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireEditableStaffPermissions(role: Staff['role'], permissions: Partial<StaffPermissions>) {
  const auditOnly = Object.keys(permissions).every(key => key === 'can_audit_community_accounts' || key === 'can_audit_staff_accounts')
  requireDecision(role === 'owner' || auditOnly ? 'allowed' : 'forbidden')
}

/** @policyRequirement */
export function requireCanManageParticipantPermissions(facts: CommunityManagementFacts) {
  requireDecision(canManageParticipantPermissions(facts))
}

export function canManageParticipantPermissions(facts: CommunityManagementFacts): Decision {
  if (!facts.community) return 'missing'
  const staff = facts.account?.standing === 'approved' && facts.assignment?.status === 'active' ? facts.assignment : undefined
  if (!staff || (facts.community.operational_status !== 'active' && staff.role !== 'owner')) return 'forbidden'
  return staff.can_manage_community_permissions ? 'allowed' : 'forbidden'
}

/** @policyRequirement */
export function requireInactiveCommunityAccount(account: Account | undefined): asserts account is Account {
  requireDecision(account?.standing === 'inactive' ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireWithdrawableCommunityAccount(standing: Account['standing'] | null | undefined) {
  requireDecision(standing === 'pending' || standing === 'inactive' ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireOwnActivationRequest(requestOwner: string | null | undefined, actor: string) {
  requireDecision(requestOwner === actor ? 'allowed' : 'stale')
}

/** @policyRequirement */
export function requireNotCommunityOwner(
  account: Account | null | undefined, assignment: Staff | null | undefined, revision?: string,
): asserts account is Account {
  if (!account || (revision !== undefined && revision !== account.revision)) requireDecision('stale')
  requireDecision(assignment?.role === 'owner' ? 'forbidden' : 'allowed')
}
